import {createApp} from './app.ts';
const app=createApp({apiKey:process.env.OPENAI_API_KEY,model:process.env.OPENAI_MODEL});
app.listen(Number(process.env.PORT??3000),'127.0.0.1',()=>console.log('OpsSignal API and UI: http://127.0.0.1:'+ (process.env.PORT??3000)));
