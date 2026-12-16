import { describe,it,expect } from 'vitest';
import { registrationAvailable, summitDatesValid } from './summit-rules';
import { normalizeSmsPhone,smsSender } from '../../supabase/functions/_shared/sms-routing';
describe('Summit rules',()=>{
 it('closed registration cannot accept members',()=>expect(registrationAvailable(false,0,null)).toBe(false));
 it('capacity blocks a full summit',()=>{expect(registrationAvailable(true,10,10)).toBe(false);expect(registrationAvailable(true,9,10)).toBe(true);});
 it('unlimited capacity accepts members',()=>expect(registrationAvailable(true,1000,null)).toBe(true));
 it('end date cannot precede start',()=>expect(summitDatesValid('2027-01-02','2027-01-01')).toBe(false));
});
describe('SMS routing',()=>{
 it('061 Halotel uses its approved sender',()=>expect(smsSender(normalizeSmsPhone('0616426839')!,'DEFAULT')).toBe('TUCASAADCOM'));
 it('062 Halotel uses its approved sender',()=>expect(smsSender(normalizeSmsPhone('+255 629 318 898')!,'DEFAULT')).toBe('TUCASAADCOM'));
 it('other networks preserve existing sender',()=>expect(smsSender(normalizeSmsPhone('0752519974')!,'DEFAULT')).toBe('DEFAULT'));
 it('rejects invalid phones',()=>expect(normalizeSmsPhone('123')).toBe(null));
});
