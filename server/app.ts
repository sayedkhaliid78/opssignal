import express from 'express';
import type {ErrorRequestHandler} from 'express';
import {ZodError} from 'zod';
import {demoProvider,openAIProvider,triage} from './triage.ts';

export function createApp(config:{apiKey?:string;model?:string}={}){
 const app=express();
 app.disable('x-powered-by');
 app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');next()});
 // The backend is local-only. Reject non-local Host values (including DNS rebinding)
 // and mismatched browser origins before parsing a body or invoking a provider.
 app.use((req,res,next)=>{
   const host=req.get('host')??'';
   if(!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(host)){
     res.status(403).json({error:'Only local requests are allowed.'});return
   }
   let localOrigin:string;
   try{localOrigin=new URL('http://'+host).origin}
   catch{res.status(403).json({error:'Only local requests are allowed.'});return}
   const origin=req.get('origin');
   if(origin!==undefined&&origin!==localOrigin){
     res.status(403).json({error:'Only same-origin browser requests are allowed.'});return
   }
   next();
 });
 app.use(express.json({limit:'24kb'}));
 app.get('/api/status',(_req,res)=>res.json({liveEnabled:!!config.apiKey}));
 app.post('/api/triage',async(req,res)=>{
  try{
    const mode=req.body?.mode;
    if(mode!=='demo'&&mode!=='live'){res.status(400).json({error:'Analysis mode must be demo or live.'});return}
    const live=mode==='live';
    if(live&&!config.apiKey){res.status(503).json({error:'Live analysis requires OPENAI_API_KEY on the local server.'});return}
    const result=await triage(req.body?.input,live?openAIProvider(config.apiKey!,config.model??'gpt-4.1-mini'):demoProvider,mode);
    res.json(result);
  }catch(e){
    res.status(e instanceof ZodError?400:500).json({error:e instanceof ZodError?'Invalid, duplicate or cross-tenant input.':'Analysis failed.'});
  }
 });
 app.use(express.static('dist'));
 const handleError:ErrorRequestHandler=(err,_req,res,next)=>{
   if(res.headersSent){next(err);return}
   if(err.type==='entity.parse.failed'){res.status(400).json({error:'Malformed JSON request.'});return}
   if(err.type==='entity.too.large'){res.status(413).json({error:'Request body exceeds 24 KB.'});return}
   const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:500;
   res.status(status).json({error:status===500?'Request failed.':'Invalid request.'});
 };
 app.use(handleError);
 return app;
}
