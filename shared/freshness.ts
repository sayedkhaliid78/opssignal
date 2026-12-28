import type {Event} from './contracts.ts';

export const demoObservationTime='2026-01-01T09:17:00Z';
export const freshnessLimitMs=10*60*1000;
export type Freshness=
 | {status:'unknown';reason:'invalid clock'|'no metric'|'invalid metric timestamp'|'future metric timestamp'}
 | {status:'current'|'delayed';evidenceId:string;ageMs:number};

// This is a deterministic freshness check, not a service availability diagnosis.
export function metricFreshness(events:readonly Event[],tenant:string,asOf:string):Freshness{
 const now=Date.parse(asOf);
 if(!Number.isFinite(now))return {status:'unknown',reason:'invalid clock'};
 const metrics=events.filter(e=>e.tenant===tenant&&e.kind==='metric').map(e=>({e,time:Date.parse(e.time)}));
 if(!metrics.length)return {status:'unknown',reason:'no metric'};
 if(metrics.some(m=>!Number.isFinite(m.time)))return {status:'unknown',reason:'invalid metric timestamp'};
 if(metrics.some(m=>m.time>now))return {status:'unknown',reason:'future metric timestamp'};
 const latest=metrics.reduce((a,b)=>b.time>a.time?b:a);
 const ageMs=now-latest.time;
 return {status:ageMs>freshnessLimitMs?'delayed':'current',evidenceId:latest.e.id,ageMs};
}
