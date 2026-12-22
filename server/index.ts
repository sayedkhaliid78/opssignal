import express from 'express';
import { ZodError } from 'zod';
import { demoProvider,openAIProvider,triage } from './triage.ts';
const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'24kb'}));
app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');next()});
app.get('/api/status',(_req,res)=>res.json({liveEnabled:!!process.env.OPENAI_API_KEY}));
app.post('/api/triage',async(req,res)=>{
 try{
   const live=req.body?.mode==='live';
   if(live&&!process.env.OPENAI_API_KEY){res.status(503).json({error:'Live analysis requires OPENAI_API_KEY on the local server.'});return}
   const result=await triage(req.body?.input,live?openAIProvider(process.env.OPENAI_API_KEY!,process.env.OPENAI_MODEL??'gpt-4.1-mini'):demoProvider,live?'live':'demo');
   res.json(result);
 }catch(e){
   res.status(e instanceof ZodError?400:500).json({error:e instanceof ZodError?'Invalid, duplicate or cross-tenant input.':'Analysis failed.'});
 }
});
app.use(express.static('dist'));
app.listen(Number(process.env.PORT??3000),'127.0.0.1',()=>console.log('OpsSignal API and UI: http://127.0.0.1:'+ (process.env.PORT??3000)));
