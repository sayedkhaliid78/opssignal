import {createElement} from 'react';
import type {TriageResult} from '../shared/contracts.ts';

type StatusProps={busy:boolean;error:string;result?:TriageResult;reviewed:boolean};

// Keep the status region mounted so completion and review changes are announced.
export function AnalysisStatus({busy,error,result,reviewed}:StatusProps){
 let message:string;
 if(busy) message='Checking evidence with three specialists…';
 else if(error) message='Analysis did not complete.';
 else if(!result) message='Run triage to view the findings.';
 else {
   const total=result.findings.length;
   const unavailable=result.findings.filter(f=>'error' in f).length;
   const findings=total-unavailable;
   message=unavailable===total
     ? 'No specialist findings available. Inspect the evidence manually.'
     : findings+' of '+total+' specialists returned findings.'
       +(unavailable?' '+unavailable+' unavailable; inspect the missing analysis manually.':' Review the cited evidence before drawing conclusions.');
   if(reviewed) message='Marked reviewed. '+message;
 }
 return createElement('p',{className:'muted',role:'status','aria-atomic':true},message);
}
