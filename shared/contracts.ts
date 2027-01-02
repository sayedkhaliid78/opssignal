import { z } from 'zod';
// Reject whitespace-only values without normalizing identifiers or altering text.
const nonBlank=(max:number)=>z.string().min(1).max(max).refine(value=>value.trim().length>0,'Expected non-blank text');
export const roles = ['reliability', 'data', 'release'] as const;
export const telemetrySchema = z.object({
  id: nonBlank(40), tenant: nonBlank(50),
  time: z.iso.datetime(), kind: z.enum(['metric','log','deployment']),
  detail: nonBlank(300)
});
export const requestSchema = z.object({
  tenant: nonBlank(50),
  events: z.array(telemetrySchema).min(1).max(30)
}).superRefine(({tenant,events},ctx)=>{
  if(events.some(e=>e.tenant!==tenant)) ctx.addIssue({code:'custom',message:'Cross-tenant event rejected'});
  if(new Set(events.map(e=>e.id)).size!==events.length) ctx.addIssue({code:'custom',message:'Duplicate evidence ID'});
});
export const findingSchema = z.object({
  observation: nonBlank(600),
  severity: z.enum(['low','medium','high','unknown']),
  evidenceIds: z.array(nonBlank(40)).max(10),
  suggestedCheck: nonBlank(300)
}).superRefine(({severity,evidenceIds},ctx)=>{
  if(severity!=='unknown' && evidenceIds.length===0) ctx.addIssue({code:'custom',path:['evidenceIds'],message:'A severity assessment requires cited evidence'});
  if(new Set(evidenceIds).size!==evidenceIds.length) ctx.addIssue({code:'custom',path:['evidenceIds'],message:'Duplicate evidence citation'});
});
export const roleResultSchema=z.union([
  z.strictObject({role:z.enum(roles),finding:findingSchema}),
  z.strictObject({role:z.enum(roles),error:nonBlank(300)})
]);
export const triageResultSchema=z.object({
  mode:z.enum(['demo','live']),
  findings:z.array(roleResultSchema).length(roles.length),
  needsReview:z.literal(true)
}).superRefine(({findings},ctx)=>{
  if(new Set(findings.map(f=>f.role)).size!==roles.length) ctx.addIssue({code:'custom',path:['findings'],message:'Each specialist must appear exactly once'});
});
export type Role = typeof roles[number];
export type Event = z.infer<typeof telemetrySchema>;
export type Finding = z.infer<typeof findingSchema>;
export type TriageRequest = z.infer<typeof requestSchema>;
export type RoleResult = z.infer<typeof roleResultSchema>;
export type TriageResult = z.infer<typeof triageResultSchema>;

// The HTTP response is untrusted until its shape, mode and citations are checked.
export function validateTriageResult(raw:unknown,mode:TriageResult['mode'],input:TriageRequest):TriageResult{
  const parsed=triageResultSchema.safeParse(raw);
  if(!parsed.success || parsed.data.mode!==mode) throw new Error('Invalid analysis response.');
  const evidence=new Set(input.events.filter(e=>e.tenant===input.tenant).map(e=>e.id));
  if(parsed.data.findings.some(f=>'finding' in f && f.finding.evidenceIds.some(id=>!evidence.has(id)))) throw new Error('Analysis response references unknown evidence.');
  return parsed.data;
}
