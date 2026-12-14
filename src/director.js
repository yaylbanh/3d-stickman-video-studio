import './director.css';
const $=s=>document.querySelector(s);
let plan=null,selected=0,voiceDuration=null,loadedSrtCues=null;
const ACTIONS=[
 {keys:['run','sprint','chase','escape'],action:'run',camera:'Low tracking shot',environment:'street'},
 {keys:['jump','leap','hop'],action:'jump',camera:'Wide shot with slight camera tilt',environment:'open yard'},
 {keys:['fall','crash','trip','collapse'],action:'fall',camera:'Quick push-in with impact shake',environment:'open yard'},
 {keys:['climb','ladder','scale'],action:'climb',camera:'Side medium shot',environment:'building exterior'},
 {keys:['wave','hello','greet'],action:'wave',camera:'Medium front shot',environment:'village street'},
 {keys:['point','show','discover','notice'],action:'point',camera:'Over-the-shoulder reveal',environment:'story location'},
 {keys:['panic','afraid','scared','terrified'],action:'panic',camera:'Handheld close-up',environment:'story location'},
 {keys:['sit','rest','tired'],action:'sit',camera:'Static medium shot',environment:'rest area'},
 {keys:['walk','step','move'],action:'walk',camera:'Side tracking shot',environment:'street'}
];

const KNOWN_CHARACTERS=new Set(['hero_blue_hoodie','friend_red_jacket','mentor_green','rival_dark','worker_yellow']);
function readCast(){
 return $('#cast-list').value.split(/\n+/).map(line=>line.split(',').map(x=>x.trim())).filter(x=>x.length>=2&&x[0]&&x[1]).map(([id,name])=>({id,name}));
}
// The first cast row is the main character ("hero"); any other cast member is staged as the "partner".
// Returns who speaks this beat ('hero' | 'partner') and, when known, which cast member the partner is.
// An explicit "Name:" / "[Name]" label decides the speaker; a mere mention only brings that character on stage.
function heroIdOf(cast){return cast[0]?.id||'hero_blue_hoodie';}
function matchSpeaker(text,cast){
 const heroId=heroIdOf(cast);
 const explicit=text.match(/^\s*(?:\[([^\]]+)\]|([A-Za-z][\w -]{1,24}):)\s*/);
 if(explicit){
  const label=(explicit[1]||explicit[2]).trim().toLowerCase();
  const found=cast.find(c=>c.name.toLowerCase()===label||c.id.toLowerCase()===label);
  if(found)return found.id===heroId?{speaker:'hero',partnerId:null}:{speaker:'partner',partnerId:found.id};
  return {speaker:/partner|friend|mentor|rival|worker/.test(label)?'partner':'hero',partnerId:null};
 }
 const low=text.toLowerCase();
 const named=cast.find(c=>c.id!==heroId&&low.includes(c.name.toLowerCase()));
 return {speaker:'hero',partnerId:named?.id||null};
}
function inferEmotion(text){
 const t=text.toLowerCase();
 if(/terrified|scared|afraid|panic|fear/.test(t))return 'scared';
 if(/angry|furious|rage|hate/.test(t))return 'angry';
 if(/sad|cry|grief|heartbroken/.test(t))return 'sad';
 if(/surpris|shocked|astonish|unbelievable/.test(t))return 'surprised';
 if(/happy|smile|laugh|joy|excited/.test(t))return 'happy';
 if(/confus|wonder|puzzl|what happened/.test(t))return 'confused';
 return 'neutral';
}
function inferGesture(text,action){
 const t=text.toLowerCase();
 if(/shrug|don't know|not sure/.test(t))return 'shrug';
 if(/listen|hear|pay attention/.test(t))return 'listen';
 if(/nod|agree|yes/.test(t))return 'nod';
 if(/shake.*head|disagree|no,/.test(t))return 'shake';
 if(/point|look at|show/.test(t)||action==='point')return 'point';
 if(/say|said|asked|replied|whisper|shout|told/.test(t))return 'talk';
 return 'auto';
}
function analyzeBeat(text,tone,cast){
 const direction=chooseDirection(text,tone),low=text.toLowerCase();
 const heroId=heroIdOf(cast),who=matchSpeaker(text,cast);
 const partnerId=who.partnerId||cast.find(c=>c.id!==heroId)?.id||'friend_red_jacket';
 let camera=direction.camera;
 if(/face|expression|reaction|shocked|surprised/.test(low))camera='Close-up reaction shot';
 if(/from above|overhead|look down/.test(low))camera='High angle shot';
 if(/approach|walk toward|runs toward|chase/.test(low))camera='Side tracking shot';
 let environment=direction.environment;
 if(/school|classroom/.test(low))environment='school';
 else if(/kitchen|living room|bedroom|house|home/.test(low))environment='house interior';
 else if(/forest|woods|tree/.test(low))environment='forest';
 else if(/street|road|crosswalk/.test(low))environment='street';
 else if(/office|workplace/.test(low))environment='office';
 const interaction=who.speaker==='partner'||!!who.partnerId||/friend|partner|mentor|rival|together|talks? to|speaks? to|replies|answers/.test(low);
 return {action:direction.action,camera,environment,props:inferProps(text),character:heroId,
  speaker:who.speaker,speakers:interaction?['hero','partner']:['hero'],
  partnerCharacter:partnerId,gesture:inferGesture(text,direction.action),emotion:inferEmotion(text)};
}

function chooseDirection(text,tone){
 const low=text.toLowerCase();
 const hit=ACTIONS.find(a=>a.keys.some(k=>low.includes(k)));
 if(hit)return hit;
 if(/house|home|room|door|window|roof/.test(low))return {action:'point',camera:'Wide establishing shot',environment:'house exterior'};
 if(/idea|realize|understand|learn|discover/.test(low))return {action:'point',camera:'Slow push-in',environment:'story location'};
 if(tone==='dramatic')return {action:'idle',camera:'Slow cinematic dolly',environment:'cinematic location'};
 if(tone==='documentary')return {action:'walk',camera:'Clean explanatory wide shot',environment:'minimal explainer set'};
 return {action:'idle',camera:'Wide shot with gentle camera drift',environment:'story location'};
}
function splitScript(text){
 const paras=text.split(/\n+/).map(s=>s.trim()).filter(Boolean);
 if(paras.length>1)return paras;
 return (text.match(/[^.!?]+[.!?]*/g)||[text]).map(s=>s.trim()).filter(Boolean);
}

function parseSrt(text){
 const normalized=text.replace(/\r/g,'').trim();
 const blocks=normalized.split(/\n{2,}/).filter(Boolean),cues=[];
 for(const block of blocks){
  const lines=block.split('\n').map(x=>x.trim()).filter(Boolean);
  const ti=lines.findIndex(x=>x.includes('-->'));if(ti<0)continue;
  const m=lines[ti].match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
  if(!m)continue;
  const sec=(h,mi,se,ms)=>Number(h)*3600+Number(mi)*60+Number(se)+Number(ms)/1000;
  let textLine=lines.slice(ti+1).join(' ').replace(/<[^>]*>/g,'').trim();
  let speaker='hero';
  const label=textLine.match(/^\[([^\]]+)\]\s*|^([A-Za-z][A-Za-z0-9 _-]{1,20}):\s*/);
  if(label){const raw=(label[1]||label[2]).toLowerCase();speaker=/friend|partner|woman|female|girl|speaker ?(?:2|b)\b|^b$/.test(raw)?'partner':'hero';textLine=textLine.slice(label[0].length).trim();}
  else speaker=cues.length%2===0?'hero':'partner';
  if(textLine)cues.push({start:sec(...m.slice(1,5)),end:sec(...m.slice(5,9)),text:textLine,speaker});
 }
 return cues.sort((a,b)=>a.start-b.start);
}

function buildPlan(){
 const text=$('#script').value.trim();if(!text){alert('Paste a script first.');return;}
 const parts=splitScript(text),target=voiceDuration||Number($('#target-duration').value);
 if(loadedSrtCues?.length){
  const cast=readCast();
  const scenes=loadedSrtCues.map((cue,i)=>{const d=Math.max(.15,cue.end-cue.start),analysis=analyzeBeat(cue.text,$('#tone').value,cast);return {
   id:`scene_${String(i+1).padStart(3,'0')}`,title:cue.text.split(/\s+/).slice(0,6).join(' '),start:cue.start,end:cue.end,duration:Number(d.toFixed(3)),
   narration:cue.text,...analysis,speaker:cue.speaker,speakers:['hero','partner'],partnerCharacter:analysis.partnerCharacter,gesture:analysis.gesture,
   speechWindows:[{start:cue.start,end:cue.end,speaker:cue.speaker,text:cue.text}]
  };});
  plan={schemaVersion:'1.5',project:'3D Stickman Video Studio',generator:'srt-timed-dialogue-import',duration:Math.max(...scenes.map(x=>x.end)),fps:30,resolution:{width:1920,height:1080},audio:$('#voice-file').files[0]?.name||null,scenes};
  selected=0;render();return;
 }
 const weights=parts.map(p=>Math.max(1,p.split(/\s+/).length));
 const total=weights.reduce((a,b)=>a+b,0);
 let cursor=0;
 const tone=$('#tone').value;
 const cast=readCast();
 const scenes=parts.map((narration,i)=>{
  const duration=target*weights[i]/total,analysis=analyzeBeat(narration,tone,cast);
  const title=narration.split(/\s+/).slice(0,6).join(' ').replace(/[.,!?]$/,'');
  const scene={id:`scene_${String(i+1).padStart(3,'0')}`,title,duration:Number(duration.toFixed(2)),start:Number(cursor.toFixed(2)),end:Number((cursor+duration).toFixed(2)),narration,...analysis,tone};
  cursor+=duration;return scene;
 });
 scenes.forEach((s,i)=>{s.start=i===0?0:scenes[i-1].end;s.end=Number((s.start+s.duration).toFixed(2));});
 plan={schemaVersion:'0.5',project:'3D Stickman Video Studio',generator:'rule-assisted-storyboard-draft',duration:Number(cursor.toFixed(2)),fps:30,resolution:{width:1920,height:1080},audio:$('#voice-file').files[0]?.name||null,scenes};
 selected=0;render();
}
function inferProps(text){
 const t=text.toLowerCase(),p=[];
 for(const [keys,name] of [[['box','crate','package'],'wooden_crate'],[['ball'],'ball'],[['ladder'],'ladder'],[['phone'],'smartphone'],[['car','vehicle'],'car'],[['book'],'book'],[['rope'],'rope'],[['stilts'],'stilts'],[['tree'],'tree'],[['house','home'],'house']])if(keys.some(k=>t.includes(k)))p.push(name);
 return p;
}
function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}
function render(){
 if(!plan)return;
 $('#scene-count').textContent=`${plan.scenes.length} scenes`;$('#total-time').textContent=fmt(plan.duration);
 $('#scene-list').innerHTML=plan.scenes.map((s,i)=>`<div class="scene-item ${i===selected?'active':''}" data-i="${i}"><div class="scene-top"><span class="scene-title">${i+1}. ${esc(s.title)}</span><span class="scene-time">${fmt(s.start)}–${fmt(s.end)}</span></div><div class="scene-summary">${esc(s.narration)}</div><div class="scene-tags"><span>${s.action}</span><span>${s.emotion||'neutral'}</span><span>${esc(s.camera)}</span><span>${esc(s.environment)}</span></div></div>`).join('');
 $('#timeline').innerHTML=plan.scenes.map((s,i)=>`<button class="timeline-block ${i===selected?'active':''}" data-i="${i}" style="flex:${Math.max(.5,s.duration)}"><strong>SCENE ${i+1}</strong><small>${fmt(s.start)} · ${s.duration.toFixed(1)}s</small></button>`).join('');
 document.querySelectorAll('[data-i]').forEach(el=>el.addEventListener('click',()=>{selected=Number(el.dataset.i);render();}));
 const s=plan.scenes[selected];
 $('#edit-speaker').value=s.speaker||'hero';$('#edit-gesture').value=s.gesture||'auto';$('#edit-emotion').value=s.emotion||'neutral';
 $('#scene-detail').textContent=`${s.id}\nTIME: ${s.start.toFixed(2)}s → ${s.end.toFixed(2)}s (${s.duration.toFixed(2)}s)\nCHARACTER: ${s.character}\nACTION: ${s.action}\nCAMERA: ${s.camera}\nENVIRONMENT: ${s.environment}\nPROPS: ${s.props.join(', ')||'none inferred'}\nNARRATION:\n${s.narration}`;
 $('#download-json').disabled=false;$('#copy-json').disabled=false;$('#download-srt').disabled=false;
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('#generate').addEventListener('click',buildPlan);
$('#script-file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const text=await f.text();$('#script').value=text;loadedSrtCues=/-->/.test(text)?parseSrt(text):null;if(loadedSrtCues?.length)$('#voice-status').textContent=`SRT detected · ${loadedSrtCues.length} timed dialogue cues · speaker turns inferred or read from labels`;});
$('#voice-file').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f),audio=new Audio(url);audio.addEventListener('loadedmetadata',()=>{$('#voice-status').textContent=`${f.name} · ${audio.duration.toFixed(1)} seconds detected`;voiceDuration=audio.duration;});});
$('#download-json').addEventListener('click',()=>{if(!plan)return;const a=document.createElement('a'),blob=new Blob([JSON.stringify(plan,null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='stickman-scene-plan.json';a.click();URL.revokeObjectURL(a.href);});
$('#copy-json').addEventListener('click',async()=>{if(!plan)return;await navigator.clipboard.writeText(JSON.stringify(plan,null,2));$('#copy-json').textContent='Copied!';setTimeout(()=>$('#copy-json').textContent='Copy JSON',1200);});

$('#apply-scene-edit').addEventListener('click',()=>{
 if(!plan)return;const s=plan.scenes[selected];s.speaker=$('#edit-speaker').value;s.gesture=$('#edit-gesture').value;s.emotion=$('#edit-emotion').value;
 // Keep the cast member already chosen as partner; only make sure a partner is on stage when they speak.
 if(s.speaker==='partner')s.speakers=['hero','partner'];else if(!s.speakers?.length)s.speakers=['hero'];
 s.partnerCharacter=s.partnerCharacter||'friend_red_jacket';
 if(s.speechWindows?.length)s.speechWindows=s.speechWindows.map(w=>({...w,speaker:s.speaker}));
 render();
});

function srtTime(t){const ms=Math.max(0,Math.round(t*1000)),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000),milli=ms%1000;return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')},${String(milli).padStart(3,'0')}`;}
$('#download-srt').addEventListener('click',()=>{
 if(!plan)return;const text=plan.scenes.map((s,i)=>`${i+1}\n${srtTime(s.start)} --> ${srtTime(s.end)}\n[${(s.speaker||'hero').toUpperCase()}] ${s.narration}`).join('\n\n')+'\n';
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.href=url;a.download='stickman-dialogue.srt';a.click();URL.revokeObjectURL(url);
});

$('#ai-generate').addEventListener('click',async()=>{
 const script=$('#script').value.trim(),apiKey=$('#ai-key').value.trim(),provider=$('#ai-provider').value,model=$('#ai-model').value.trim();
 if(!script){$('#ai-status').textContent='Add a script first.';return;}
 if(!apiKey||!model){$('#ai-status').textContent='Enter the provider API key and model ID. The local rules generator remains available without a key.';return;}
 const btn=$('#ai-generate');btn.disabled=true;btn.textContent='Analyzing story…';$('#ai-status').textContent='Sending the script to the selected AI provider…';
 try{
  const response=await fetch('/api/scene-plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   provider,apiKey,model,script,cast:$('#cast-list').value,tone:$('#tone').value,targetDuration:voiceDuration||Number($('#target-duration').value)
  })});
  const data=await response.json();if(!response.ok)throw new Error(data.error||`Request failed (${response.status})`);
  plan=data.plan;selected=0;render();$('#ai-status').textContent=`AI storyboard created with ${data.provider} · ${data.model} · ${plan.scenes.length} scenes. Review before rendering.`;
 }catch(err){$('#ai-status').textContent=`AI generation failed: ${err.message}`;}
 finally{btn.disabled=false;btn.textContent='Analyze with AI →';}
});
