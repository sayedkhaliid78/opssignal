import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {roles, validateTriageResult, type TriageResult} from '../shared/contracts.ts';
import {events,fixture} from '../shared/demo.ts';
import {createLatestRequest} from './latestRequest.ts';
import {demoObservationTime,metricFreshness} from '../shared/freshness.ts';
import './styles.css';
const labels={reliability:'Reliability',data:'Database',release:'Release'};
function App(){
 const [tenant,setTenant]=useState('northwind-demo'),[live,setLive]=useState(false),[enabled,setEnabled]=useState(false),[result,setResult]=useState<TriageResult>(),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[review,setReview]=useState(false);
 const [requests]=useState(createLatestRequest);
 const selection=events.filter(e=>e.tenant===tenant);
 const freshness=metricFreshness(selection,tenant,demoObservationTime);
 function resetAnalysis(){requests.invalidate();setBusy(false);setResult(undefined);setReview(false);setErr('')}
 useEffect(()=>{fetch('/api/status').then(r=>r.ok?r.json():null).then(s=>setEnabled(!!s?.liveEnabled)).catch(()=>{});},[]);
 async function run(){
  const request=requests.start();
  setBusy(true);setErr('');setResult(undefined);setReview(false);
  try{
    const input={tenant,events:selection};
    if(live){
     const r=await fetch('/api/triage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'live',input}),signal:request.signal});
     const j=await r.json();if(!r.ok)throw Error(typeof j?.error==='string'?j.error:'Analysis failed');if(requests.isCurrent(request))setResult(validateTriageResult(j,'live',input));
    }else{
     if(requests.isCurrent(request))setResult({mode:'demo',findings:roles.map(role=>({role,finding:fixture(role,input)})),needsReview:true});
    }
  }catch(e){if(requests.isCurrent(request))setErr(e instanceof Error?e.message:'Analysis failed')}finally{if(requests.finish(request))setBusy(false)}
 }
 return <main>
   <header><div className="brand"><span className="mark">◈</span> OPS<span>SIGNAL</span></div><span className="pill">PORTFOLIO · SYNTHETIC DATA</span></header>
   <section className="hero"><p className="eyebrow">INCIDENT INTELLIGENCE / WORKBENCH</p><h1>From noisy telemetry<br/>to actionable checks.</h1><p>Three independent specialists analyze reliability, database pressure and release context. Every finding references the selected tenant's evidence.</p></section>
   <section className="controls"><label>Workspace<select value={tenant} onChange={e=>{resetAnalysis();setTenant(e.target.value)}}><option value="northwind-demo">Northwind Demo</option><option value="contoso-demo">Contoso Demo</option></select></label>
    <label>Analysis mode<select value={live?'live':'demo'} onChange={e=>{resetAnalysis();setLive(e.target.value==='live')}}><option value="demo">Offline demo (fixtures)</option><option disabled={!enabled} value="live">Live LLM (local server)</option></select></label>
    <button disabled={busy} onClick={run}>{busy?'Analyzing…':'Run triage →'}</button></section>
   <div className="notice">{live?'Live requests use the server-configured LLM.':'Demo mode uses predefined findings, not live AI.'} Suggestions are read-only; operator approval is required.</div>
   <section className="grid"><article className="panel"><div className="sectionhead"><h2>Evidence timeline</h2><span>{selection.length} events</span></div><p className="notice" role="status">Sample freshness at {demoObservationTime.slice(11,16)} UTC (10-minute threshold): <strong>{freshness.status==='unknown'?'Unknown: '+freshness.reason:`${freshness.status==='delayed'?'Delayed telemetry':'Current telemetry'} · ${freshness.evidenceId}, ${Math.floor(freshness.ageMs/60000)}m ${Math.floor(freshness.ageMs%60000/1000)}s old`}</strong>. Not a service availability check.</p>{selection.map(e=><div key={e.id} className="event"><span className="id">{e.id}</span><div><small>{e.kind.toUpperCase()} · {e.time.slice(11,16)} UTC</small><p>{e.detail}</p></div></div>)}</article>
   <article className="panel"><div className="sectionhead"><h2>Specialist findings</h2><span>{result?.mode.toUpperCase()??'STANDBY'}</span></div>
    {err&&<p role="alert">{err}</p>}{!result&&!busy&&<p className="muted">Run triage to view the findings.</p>}{busy&&<p className="muted">Checking evidence with three specialists…</p>}
    {result?.findings.map(x=><div className="finding" key={x.role}><h3>{labels[x.role]} {'finding' in x&&<span className={'severity '+x.finding.severity}>{x.finding.severity}</span>}</h3>{'finding' in x?<><p>{x.finding.observation}</p><small>Evidence: {x.finding.evidenceIds.join(', ')||'None'}</small><p className="check">Next check: {x.finding.suggestedCheck}</p></>:<p>{x.error}</p>}</div>)}
    {result&&<button className="secondary" onClick={()=>setReview(true)} disabled={review}>{review?'Reviewed ✓':'Mark findings reviewed'}</button>}
   </article></section><footer>OpsSignal · local educational prototype · No automated remediation or actual customer data.</footer>
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>);
