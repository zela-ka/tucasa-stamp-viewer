import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { normalizeSmsPhone, smsSender } from '../_shared/sms-routing.ts';
import { legacyUnknownDetail, smsResult, unknownDetail } from './result.ts';
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preview'), level: z.enum(['union','conference']), target: z.string().uuid() }),
  z.object({ action: z.literal('create'), level: z.enum(['union','conference']), target: z.string().uuid(), message: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal('send'), campaign: z.string().uuid() }),
  z.object({ action: z.literal('history') }),
]);
const json = (data: unknown, status=200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type':'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const header=req.headers.get('Authorization');
    if (!header?.startsWith('Bearer ')) return json({error:'Ingia kwanza'},401);
    const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:header}}});
    const {data:{user},error:authError}=await caller.auth.getUser();
    if(authError||!user) return json({error:'Ingia kwanza'},401);
    const {data:allowed,error:roleError}=await caller.rpc('is_tims_admin');
    if(roleError||!allowed) return json({error:'Super Admin pekee'},403);
    const parsed=schema.safeParse(await req.json());
    if(!parsed.success) return json({error:'Taarifa si sahihi'},400);
    const input=parsed.data;
    const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const checked=async(q: any)=> { const result=await q; if(result.error) throw result.error; return result.data; };
    if(input.action==='history') {
      const campaigns=await checked(db.from('sms_campaigns').select('*').order('created_at',{ascending:false}).limit(10));
      for(const campaign of campaigns){
        campaign.counts={};
        for(const status of ['pending','sending','accepted','failed']) { const {count,error}=await db.from('sms_deliveries').select('id',{count:'exact',head:true}).eq('campaign_id',campaign.id).eq('status',status); if(error) throw error; campaign.counts[status]=count; }
        const countDetail=async(detail: string)=> { const {count,error}=await db.from('sms_deliveries').select('id',{count:'exact',head:true}).eq('campaign_id',campaign.id).eq('status','failed').eq('detail',detail); if(error) throw error; return count || 0; };
        const unknown=await countDetail(legacyUnknownDetail);
        campaign.counts.failed-=unknown;
        campaign.counts.sending+=unknown;
        const credits=await countDetail('Not enough credits');
        campaign.issues=[];
        if(credits) campaign.issues.push(`${credits} messages rejected: insufficient NextSMS balance. Top up your NextSMS account before sending again.`);
        if(campaign.counts.sending) campaign.issues.push(`${campaign.counts.sending} messages have no confirmed outcome. Check NextSMS delivery reports before sending them again.`);
      }
      return json({campaigns});
    }
    if(input.action==='preview'||input.action==='create') {
      const target=await checked(db.from(input.level==='union'?'unions':'conferences').select('id').eq('id',input.target).single());
      if(!target) return json({error:'Eneo halipo'},400);
      const phones=new Set<string>(); let offset=0, skipped=0;
      while(true) {
        let q=db.from('profiles').select('id,phone,branch:branches!inner(zone:zones!inner(conference:conferences!inner(id,union_id)))').order('id').range(offset,offset+499);
        q=input.level==='union'?q.eq('branch.zone.conference.union_id',input.target):q.eq('branch.zone.conference.id',input.target);
        const rows=await checked(q); if(!rows.length) break;
        for(const row of rows) { const phone=normalizeSmsPhone(row.phone||''); if(phone) phones.add(phone); else skipped++; }
        offset+=rows.length;
      }
      const halotel=[...phones].filter(p=>/^255(61|62)/.test(p)).length;
      if(input.action==='preview') return json({total:phones.size,halotel,other:phones.size-halotel,skipped});
      if(!phones.size) return json({error:'Hakuna namba sahihi kwenye eneo hili'},400);
      const defaultSender=Deno.env.get('NEXTSMS_SENDER_ID');
      if(!defaultSender||!Deno.env.get('NEXTSMS_USERNAME')||!Deno.env.get('NEXTSMS_PASSWORD')) return json({error:'Huduma ya SMS haijakamilika'},503);
      const campaign=await checked(db.from('sms_campaigns').insert({actor_id:user.id,target_level:input.level,target_id:input.target,message:input.message}).select('id').single());
      const list=[...phones];
      for(let i=0;i<list.length;i+=500) await checked(db.from('sms_deliveries').insert(list.slice(i,i+500).map(phone=>({campaign_id:campaign.id,phone,sender_id:smsSender(phone,defaultSender)}))));
      return json({campaign:campaign.id,total:phones.size});
    }
    const campaign=await checked(db.from('sms_campaigns').select('message').eq('id',input.campaign).single());
    const pending=await checked(db.from('sms_deliveries').select('id,phone,sender_id').eq('campaign_id',input.campaign).eq('status','pending').order('id').limit(5));
    const username=Deno.env.get('NEXTSMS_USERNAME'),password=Deno.env.get('NEXTSMS_PASSWORD');
    if(!username||!password) return json({error:'Huduma ya SMS haijakamilika'},503);
    let insufficientCredits=false;
    for(const row of pending) {
      const claim=await checked(db.from('sms_deliveries').update({status:'sending'}).eq('id',row.id).eq('status','pending').select('id'));
      if(!claim.length) continue;
      let status='sending',detail=unknownDetail;
      try {
        const res=await fetch('https://messaging-service.co.tz/api/sms/v1/text/single',{method:'POST',headers:{Authorization:`Basic ${btoa(`${username}:${password}`)}`,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({from:row.sender_id,to:row.phone,text:campaign.message}),signal:AbortSignal.timeout(15000)});
        const result=smsResult(res.ok,await res.json());
        status=result.status; detail=result.insufficientCredits?'Not enough credits':result.detail;
        insufficientCredits=result.insufficientCredits;
      } catch {detail=unknownDetail;}
      await checked(db.from('sms_deliveries').update({status,detail}).eq('id',row.id));
      if(insufficientCredits) break;
    }
    const {count,error}=await db.from('sms_deliveries').select('id',{count:'exact',head:true}).eq('campaign_id',input.campaign).eq('status','pending');
    if(error) throw error;
    if(insufficientCredits) return json({remaining:count,error:'NextSMS balance is insufficient. Sending stopped. Top up your NextSMS account before continuing.'});
    return json({remaining:count});
  } catch { return json({error:'Imeshindikana. Angalia historia kabla ya kujaribu tena.'},500); }
});
