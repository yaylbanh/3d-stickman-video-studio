import { createServer } from 'node:http';

const MAX_BODY=2*1024*1024;
const SYSTEM_PROMPT=`You are a professional 3D animation director. Convert the user's narration and character cast into a practical, internally consistent scene plan for a stylized 3D stickman explainer video.
Return ONLY valid JSON, no markdown. Required shape:
{"schemaVersion":"1.8","project":"...","generator":"ai-scene-director","duration":number,"fps":30,"resolution":{"width":1920,"height":1080},"audio":null,"scenes":[
{"id":"scene_001","title":"short title","start":0,"end":5,"duration":5,"narration":"exact narration excerpt","character":"hero_blue_hoodie","action":"idle|walk|run|jump|fall|wave|point|panic|sit|climb|stiltWalk","camera":"Wide establishing shot|Close-up reaction shot|Side tracking shot|Over-the-shoulder shot|Low angle shot|High angle shot|Medium two shot","environment":"village house|street|school|house interior|forest|office|open yard","props":[],"speaker":"hero|partner","speakers":["hero","partner"],"partnerCharacter":"friend_red_jacket","gesture":"auto|talk|nod|shake|point|shrug|listen","emotion":"neutral|happy|sad|angry|surprised|scared|confused"}
]}
Rules: preserve all narration content, divide into visually meaningful scenes, do not invent plot facts, keep character IDs from the supplied cast, use one main action per scene, keep timeline contiguous from zero, durations positive and proportional to spoken text. Infer only props from explicit objects in narration. Speaker is hero unless a named/labelled character clearly speaks. Keep the same character identity consistent across scenes.`;

function readBody(req){return new Promise((resolve,reject)=>{let data='';req.on('data',chunk=>{data+=chunk;if(data.length>MAX_BODY){reject(new Error('Request too large'));req.destroy();}});req.on('end',()=>{try{resolve(JSON.parse(data||'{}'));}catch{reject(new Error('Invalid JSON body'));}});req.on('error',reject);});}
function send(res,status,obj){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(obj));}
function extractOpenAI(data){
 if(typeof data.output_text==='string')return data.output_text;
 return (data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text'||x.type==='text').map(x=>x.text||'').join('\n');
}
function extractAnthropic(data){return (data.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n');}
function parseJsonText(text){
 const clean=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 const start=clean.indexOf('{'),end=clean.lastIndexOf('}');
 if(start<0||end<=start)throw new Error('AI response did not contain a JSON object.');
 return JSON.parse(clean.slice(start,end+1));
}
function validatePlan(p){
 if(!p||!Array.isArray(p.scenes)||!p.scenes.length)throw new Error('AI returned no scenes.');
 const actions=new Set(['idle','walk','run','jump','fall','wave','point','panic','sit','climb','stiltWalk']);
 let cursor=0;
 p.scenes=p.scenes.map((s,i)=>{
  const start=Number(s.start??cursor),duration=Number(s.duration??(Number(s.end)-start));
  if(!(duration>0))throw new Error(`Scene ${i+1} has invalid duration.`);
  const end=Number((start+duration).toFixed(3));
  const narration=String(s.narration||'');
  // AI responses do not always include a title; derive one so the Director can list the scene.
  const title=String(s.title||'').trim()||narration.split(/\s+/).filter(Boolean).slice(0,6).join(' ')||`Scene ${i+1}`;
  const scene={...s,id:`scene_${String(i+1).padStart(3,'0')}`,title,start:Number(start.toFixed(3)),end,duration:Number(duration.toFixed(3)),
   narration,character:String(s.character||'hero_blue_hoodie'),
   action:actions.has(s.action)?s.action:'idle',camera:String(s.camera||'Wide establishing shot'),
   environment:String(s.environment||'open yard'),props:Array.isArray(s.props)?s.props.map(String):[],
   speaker:s.speaker==='partner'?'partner':'hero',speakers:Array.isArray(s.speakers)?s.speakers:['hero'],
   partnerCharacter:String(s.partnerCharacter||'friend_red_jacket'),
   gesture:['auto','talk','nod','shake','point','shrug','listen'].includes(s.gesture)?s.gesture:'auto',
   emotion:['neutral','happy','sad','angry','surprised','scared','confused'].includes(s.emotion)?s.emotion:'neutral'};
  cursor=end;return scene;
 });
 p.schemaVersion='1.8';p.generator='ai-scene-director';p.fps=30;p.resolution={width:1920,height:1080};p.duration=Number(cursor.toFixed(3));
 return p;
}

export async function handleScenePlan(req,res){
 try{
  const remote=req.socket?.remoteAddress||'';
  if(remote&&!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote))return send(res,403,{error:'AI key endpoint is restricted to localhost. Open the Studio on this computer.'});
  const body=await readBody(req);
  const {provider,apiKey,model,script,cast,tone,targetDuration}=body;
  if(!['openai','anthropic'].includes(provider))return send(res,400,{error:'Unsupported provider.'});
  if(typeof apiKey!=='string'||!apiKey.trim())return send(res,400,{error:'Enter an API key.'});
  if(typeof model!=='string'||!model.trim())return send(res,400,{error:'Enter the model ID for your provider.'});
  if(typeof script!=='string'||!script.trim())return send(res,400,{error:'Enter a script first.'});
  const user=`TARGET LENGTH: ${Number(targetDuration)||60} seconds\nVISUAL TONE: ${tone||'documentary'}\nCHARACTER CAST:\n${String(cast||'hero_blue_hoodie, Hero\\nfriend_red_jacket, Friend')}\n\nNARRATION:\n${script}`;
  let url,headers,payload;
  if(provider==='openai'){
   url='https://api.openai.com/v1/responses';
   headers={'Authorization':`Bearer ${apiKey.trim()}`,'Content-Type':'application/json'};
   payload={model:model.trim(),instructions:SYSTEM_PROMPT,input:user};
  }else{
   url='https://api.anthropic.com/v1/messages';
   headers={'x-api-key':apiKey.trim(),'anthropic-version':'2023-06-01','content-type':'application/json'};
   payload={model:model.trim(),max_tokens:8000,system:SYSTEM_PROMPT,messages:[{role:'user',content:user}]};
  }
  const upstream=await fetch(url,{method:'POST',headers,body:JSON.stringify(payload)});
  const raw=await upstream.json().catch(()=>({}));
  if(!upstream.ok)return send(res,upstream.status,{error:raw.error?.message||raw.message||`Provider request failed (${upstream.status}).`});
  const text=provider==='openai'?extractOpenAI(raw):extractAnthropic(raw);
  const plan=validatePlan(parseJsonText(text));
  return send(res,200,{plan,provider,model:model.trim()});
 }catch(error){return send(res,400,{error:error.message||'Scene generation failed.'});}
}

export function sceneDirectorPlugin(){
 return {name:'stickman-local-ai-director',configureServer(server){
  server.middlewares.use('/api/scene-plan',async(req,res)=>{
   if(req.method!=='POST'){res.statusCode=405;res.end('Method Not Allowed');return;}
   await handleScenePlan(req,res);
  });
 }};
}
