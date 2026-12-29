import type { Event, Finding, Role, TriageRequest } from './contracts.ts';
export const events: Event[] = [
  {id:'E01',tenant:'northwind-demo',time:'2026-01-01T09:00:00Z',kind:'deployment',detail:'Version 1.7.2 released on API gateway.'},
  {id:'E02',tenant:'northwind-demo',time:'2026-01-01T09:03:00Z',kind:'metric',detail:'HTTP error rate rises from 0.2% to 6.1%.'},
  {id:'E03',tenant:'northwind-demo',time:'2026-01-01T09:04:00Z',kind:'metric',detail:'p95 API latency rises from 160ms to 880ms.'},
  {id:'E04',tenant:'northwind-demo',time:'2026-01-01T09:05:00Z',kind:'log',detail:'Database connection pool waiting; timeout after 5 seconds.'},
  {id:'E05',tenant:'northwind-demo',time:'2026-01-01T09:08:00Z',kind:'metric',detail:'DB active connections reach 95% of configured pool limit.'},
  {id:'E06',tenant:'contoso-demo',time:'2026-01-01T09:06:00Z',kind:'metric',detail:'HTTP error rate remains 0.1%.'}
];
export const demoFindings:Record<Role,Finding> = {
 reliability:{observation:'Error rate and tail latency increased. The impact warrants investigation.',severity:'high',evidenceIds:['E02','E03'],suggestedCheck:'Check service-level error and latency trends over the same window.'},
 data:{observation:'Pool timeouts and high active connections suggest contention; cause is not confirmed.',severity:'high',evidenceIds:['E04','E05'],suggestedCheck:'Inspect pool wait time and slow queries before changing connection limits.'},
 release:{observation:'The timing follows a gateway release; correlation is not proof of causation.',severity:'medium',evidenceIds:['E01','E02'],suggestedCheck:'Review release diffs and compare pre/post-release telemetry.'}
};
export function fixture(role:Role, request:TriageRequest):Finding {
 const expected = events.filter(e=>e.tenant===request.tenant);
 // Fixtures describe this exact evidence snapshot, not just matching identifiers.
 const exactSnapshot = expected.length>0 && request.events.length===expected.length &&
    expected.every(e=>request.events.some(x=>
      x.id===e.id && x.tenant===e.tenant && x.time===e.time &&
      x.kind===e.kind && x.detail===e.detail));
 if(exactSnapshot && request.tenant==='northwind-demo') return demoFindings[role];
 if(exactSnapshot && request.tenant==='contoso-demo' && role==='reliability'){
   return {
     observation:'The sampled HTTP error rate is 0.1%. One metric cannot establish service availability or overall health.',
     severity:'unknown',evidenceIds:['E06'],
     suggestedCheck:'Inspect a newer error-rate sample and corroborate with latency and availability checks.'
   };
 }
 return {observation:'No predefined finding for this selection. Live mode can evaluate supplied events.',severity:'unknown',evidenceIds:[],suggestedCheck:'Review the selected evidence manually.'};
}
