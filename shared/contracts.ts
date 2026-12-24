import { z } from 'zod';
export const roles = ['reliability', 'data', 'release'] as const;
export const telemetrySchema = z.object({
  id: z.string().min(1).max(40), tenant: z.string().min(1).max(50),
  time: z.iso.datetime(), kind: z.enum(['metric','log','deployment']),
  detail: z.string().min(1).max(300)
});
export const requestSchema = z.object({
  tenant: z.string().min(1).max(50),
  events: z.array(telemetrySchema).min(1).max(30)
}).superRefine(({tenant,events},ctx)=>{
  if(events.some(e=>e.tenant!==tenant)) ctx.addIssue({code:'custom',message:'Cross-tenant event rejected'});
  if(new Set(events.map(e=>e.id)).size!==events.length) ctx.addIssue({code:'custom',message:'Duplicate evidence ID'});
});
export const findingSchema = z.object({
  observation: z.string().min(1).max(600),
  severity: z.enum(['low','medium','high','unknown']),
  evidenceIds: z.array(z.string()).max(10),
  suggestedCheck: z.string().min(1).max(300)
}).superRefine(({severity,evidenceIds},ctx)=>{
  if(severity!=='unknown' && evidenceIds.length===0) ctx.addIssue({code:'custom',path:['evidenceIds'],message:'A severity assessment requires cited evidence'});
  if(new Set(evidenceIds).size!==evidenceIds.length) ctx.addIssue({code:'custom',path:['evidenceIds'],message:'Duplicate evidence citation'});
});
export type Role = typeof roles[number];
export type Event = z.infer<typeof telemetrySchema>;
export type Finding = z.infer<typeof findingSchema>;
export type TriageRequest = z.infer<typeof requestSchema>;
export type RoleResult = {role:Role; finding:Finding}|{role:Role;error:string};
export type TriageResult = {mode:'demo'|'live'; findings:RoleResult[]; needsReview:true};
