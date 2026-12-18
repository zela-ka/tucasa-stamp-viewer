import { z } from 'zod';

const coordinate = z.number().finite().min(0).max(2400);
const layerBase = { id: z.string().min(1).max(100), x: coordinate, y: coordinate, width: coordinate.min(1), height: coordinate.min(1) };
export const templateSchema = z.object({
  version: z.literal(1), width: z.number().int().min(100).max(2400), height: z.number().int().min(100).max(2400),
  backgroundColor: z.string().regex(/^#[\da-f]{6}$/i),
  layers: z.array(z.discriminatedUnion('kind', [
    z.object({ ...layerBase, kind: z.literal('text'), text: z.string().max(2000), fontSize: z.number().min(8).max(200), color: z.string().regex(/^#[\da-f]{6}$/i), bold: z.boolean() }),
    z.object({ ...layerBase, kind: z.literal('image'), src: z.string().min(1).max(500) }),
  ])).max(100),
});
export type SummitTemplate = z.infer<typeof templateSchema>;
export type TemplateLayer = SummitTemplate['layers'][number];
export type TicketValues = { title: string; participant_name: string; registration_id: string; location: string; start_date: string; end_date: string };
export function fillTemplateText(text: string, values: TicketValues) {
  return text.replace(/\{\{(title|participant_name|registration_id|location|start_date|end_date)\}\}/g, (_, key: keyof TicketValues) => values[key]);
}
export function defaultSummitTemplate(): SummitTemplate {
  return { version: 1, width: 1000, height: 600, backgroundColor: '#102d54', layers: [
    { id: 'brand', kind: 'text', x: 60, y: 45, width: 880, height: 40, text: 'TUCASA · SUMMIT TICKET', fontSize: 24, color: '#9bc8ff', bold: true },
    { id: 'title', kind: 'text', x: 60, y: 110, width: 880, height: 100, text: '{{title}}', fontSize: 48, color: '#ffffff', bold: true },
    { id: 'name', kind: 'text', x: 60, y: 260, width: 880, height: 90, text: '{{participant_name}}', fontSize: 36, color: '#ffffff', bold: true },
    { id: 'venue', kind: 'text', x: 60, y: 370, width: 880, height: 75, text: '{{location}}\n{{start_date}}', fontSize: 24, color: '#c9dfff', bold: false },
    { id: 'id', kind: 'text', x: 60, y: 510, width: 880, height: 50, text: 'Registration: {{registration_id}}', fontSize: 18, color: '#c9dfff', bold: false },
  ] };
}
export function readSummitTemplate(value: unknown): SummitTemplate {
  const parsed = templateSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultSummitTemplate();
}
export function ticketAllowed(status: string | null | undefined) { return status === 'approved'; }
export function imagePathAllowed(path: string, summitId: string) {
  return path.startsWith(`${summitId}/backgrounds/`) && !path.includes('..') && !path.includes('://');
}