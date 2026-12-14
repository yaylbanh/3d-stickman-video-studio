import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createStickmanRig,setExpression,setMouthOpen,setViseme} from './character/stickmanRig.js';
import {getCharacterPreset} from './character/characterLibrary.js';
import {applyMotion} from './character/motionLibrary.js';
import './director.css';import './renderer.css';
document.body.classList.add('render-page');
// ?render=1 is used by scripts/render-scene-plan.mjs: the canvas fills the whole viewport (= export resolution), no UI overlays.
const RENDER_MODE=new URLSearchParams(location.search).has('render');
if(RENDER_MODE)document.body.classList.add('render-mode');
const $=s=>document.querySelector(s),stage=$('#stage');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
const qualitySettings={performance:{pixelRatio:1,shadow:1024},balanced:{pixelRatio:1.35,shadow:1536},quality:{pixelRatio:Math.min(devicePixelRatio,1.75),shadow:2048}};
let quality='balanced';
renderer.setPixelRatio(RENDER_MODE?1:qualitySettings[quality].pixelRatio);renderer.setSize(stage.clientWidth,stage.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;stage.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#d8e7f2');scene.fog=new THREE.Fog('#d8e7f2',28,75);
const camera=new THREE.PerspectiveCamera(38,stage.clientWidth/stage.clientHeight,.1,150);camera.position.set(7,6,13);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.2,0);controls.enableDamping=!RENDER_MODE;controls.maxPolarAngle=Math.PI*.48;
scene.add(new THREE.HemisphereLight('#fff', '#74829a',2));const sun=new THREE.DirectionalLight('#fff0d7',3);sun.position.set(-5,12,7);sun.castShadow=true;sun.shadow.mapSize.set(qualitySettings[quality].shadow,qualitySettings[quality].shadow);scene.add(sun);
const stageGroup=new THREE.Group();scene.add(stageGroup);
const characterGroup=new THREE.Group();scene.add(characterGroup);
let persistentHero=null; let heldObject=null; let partner=null; let projectile=null;
let voiceBuffer=null,voiceEnvelope=[],voiceDuration=0,voicePlaying=false;
const voiceAudio=$('#voice-audio');
// The stickman rig's face points to -Z, but every camera preset here sits on the +Z side of the set.
// FACE_CAMERA turns a character towards the viewer; FACE_TRAVEL faces +X, the direction characters walk in.
const FACE_CAMERA=Math.PI,FACE_TRAVEL=-Math.PI/2,UP=new THREE.Vector3(0,1,0);
window.lipSyncReady=Promise.resolve(); let continuityState={held:null,position:[-.8,0,1.2],facing:FACE_CAMERA};
const mat=(c,r=.8)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
function box(parent,name,pos,size,color){const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat(color));m.name=name;m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(parent,pos,r,color){const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),mat(color));m.position.set(...pos);m.castShadow=true;parent.add(m);return m;}
function disposeObject(o){o?.traverse?.(n=>{n.geometry?.dispose();if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material?.dispose?.();});}
function disposeGroup(group){while(group.children.length){const o=group.children[0];group.remove(o);disposeObject(o);}}
function clearStage(){disposeGroup(stageGroup);}
function resetContinuity(){continuityState={held:null,position:[-.8,0,1.2],facing:FACE_CAMERA};heldObject=null;}
function updateContinuity(sceneIndex){
 continuityState={held:null,position:[-.8,0,1.2],facing:FACE_CAMERA};
 for(let i=0;i<sceneIndex;i++){
  const s=plan.scenes[i],action=(s.action||'').toLowerCase(),narration=(s.narration||'').toLowerCase();
  const words=action+' '+narration;
  const grab=/grab|pick.?up|take|hold|carry/.test(words),release=/drop|put.?down|release|throw/.test(words);
  if(grab)continuityState.held=(s.props||[])[0]||continuityState.held||'wooden_crate';
  else if(release)continuityState.held=null;
  if(action==='walk'||action==='run'||action==='stiltWalk')continuityState.position[0]+=action==='run'?.7:.35;
  if(action==='fall')continuityState.position[1]=0;
  if(action==='jump')continuityState.position[1]=.25;
 }
 const current=plan.scenes[sceneIndex],currentWords=((current?.action||'')+' '+(current?.narration||'')).toLowerCase();
 if(/grab|pick.?up|take|hold|carry/.test(currentWords))continuityState.held=(current?.props||[])[0]||continuityState.held||'wooden_crate';
 if(continuityState.held){
  if(!heldObject||heldObject.userData.propId!==continuityState.held){
   if(heldObject)characterGroup.remove(heldObject);
   heldObject=makeHeldProp(continuityState.held);heldObject.userData.propId=continuityState.held;hero.userData.rig.arms.right.handAnchor.add(heldObject);
  }
  heldObject.visible=true;
 }else if(heldObject)heldObject.visible=false;
}

function addPartnerIfNeeded(s){
 if(partner){characterGroup.remove(partner);disposeObject(partner);partner=null;}
 const words=((s.narration||'')+' '+(s.action||'')).toLowerCase();
 // partnerCharacter only picks WHICH preset the partner uses; it must not force a partner into solo scenes.
 const partnerSpeaks=s.speaker==='partner'||(Array.isArray(s.speakers)&&s.speakers.length>1)||(s.speechWindows||[]).some(w=>w.speaker==='partner');
 if(partnerSpeaks||/friend|partner|together|another person|two people|argue|talks? to|helps him|helps her/.test(words)){
  const partnerPreset=getCharacterPreset(s.partnerCharacter||'friend_red_jacket');
  partner=createStickmanRig(partnerPreset);partner.userData.characterId=s.partnerCharacter||'friend_red_jacket';
  partner.position.set(2.2,0,1.4);partner.rotation.y=FACE_CAMERA-.3;characterGroup.add(partner);
 }
}
function directInteraction(s,local){
 const words=((s.narration||'')+' '+(s.action||'')).toLowerCase(),a=hero?.userData?.rig?.arms?.right;
 if(!a)return;
 if(/grab|pick.?up|take|hold|carry/.test(words)){a.shoulder.rotation.x=-1;a.shoulder.rotation.z=-.18;a.elbow.rotation.x=-.85;}
 else if(/throw/.test(words)){const p=Math.min(1,local/.65);a.shoulder.rotation.x=-1.9+1.5*p;a.shoulder.rotation.z=-.15;a.elbow.rotation.x=-.25;}
 else if(/push/.test(words)){a.shoulder.rotation.x=-1.25;a.elbow.rotation.x=-.2;}
 else if(/point/.test(words)){a.shoulder.rotation.x=-1.35;a.elbow.rotation.x=-.05;}
}
function applyExpression(ch,expression){setExpression(ch,expression);}

function applyGesture(ch,gesture,local,speaking=false){
 const r=ch?.userData?.rig;if(!r)return;
 const wave=Math.sin(local*5.5),a=r.arms;
 switch(gesture){
  case 'talk':a.left.shoulder.rotation.x=-.45+wave*.12;a.right.shoulder.rotation.x=-.55-wave*.12;a.left.elbow.rotation.x=-.45;a.right.elbow.rotation.x=-.45;break;
  case 'nod':r.neck.rotation.x=Math.sin(local*7)*.12;break;
  case 'shake':r.neck.rotation.y=Math.sin(local*8)*.22;break;
  case 'point':a.right.shoulder.rotation.x=-1.3;a.right.elbow.rotation.x=-.05;break;
  case 'shrug':a.left.shoulder.rotation.z=.65;a.right.shoulder.rotation.z=-.65;a.left.shoulder.rotation.x=-.4;a.right.shoulder.rotation.x=-.4;break;
  case 'listen':r.neck.rotation.y=.16;r.torso.rotation.z=.035;break;
  case 'auto':default:if(speaking){a.left.shoulder.rotation.x=-.25+wave*.08;a.right.shoulder.rotation.x=-.3-wave*.08;}
 }
}


function makeHeldProp(name){
 const g=new THREE.Group();
 if(name.includes('ball')){const m=new THREE.Mesh(new THREE.SphereGeometry(.22,18,14),mat('#e5a13b'));g.add(m);}
 else {const m=new THREE.Mesh(new THREE.BoxGeometry(.42,.42,.42),mat('#9b6b3e'));m.castShadow=true;g.add(m);}
 g.position.set(0,-.03,-.25);g.rotation.set(.2,0,.15);g.name='persistent-held-prop';return g;
}

function releaseHeldObject(sceneDef, local){
 if(!heldObject||projectile)return;
 const action=(sceneDef.action||'').toLowerCase(),words=(sceneDef.narration||'').toLowerCase();
 if(!/throw|drop|put.?down|release/.test(action+' '+words))return;
 const worldPos=new THREE.Vector3();heldObject.getWorldPosition(worldPos);
 const prop=heldObject;prop.parent.remove(prop);stageGroup.add(prop);prop.position.copy(worldPos);
 projectile={object:prop,velocity:new THREE.Vector3(action.includes('throw')||words.includes('throw')?3.6:0,action.includes('throw')||words.includes('throw')?4.2:0,action.includes('throw')||words.includes('throw')?-1.5:0),spin:4};
 // The throw vector is defined for an unrotated hero; turn it with the hero so props leave from the throwing side.
 projectile.velocity.applyAxisAngle(UP,hero.rotation.y);
 heldObject=null;continuityState.held=null;
}
function stepProjectile(dt){
 if(!projectile)return;
 const p=projectile.object;p.position.addScaledVector(projectile.velocity,dt);
 projectile.velocity.y-=9.8*dt;p.rotation.x+=projectile.spin*dt;p.rotation.z+=projectile.spin*.7*dt;
 if(p.position.y<.35){p.position.y=.35;projectile.velocity.y=Math.abs(projectile.velocity.y)*.28;projectile.velocity.x*=.78;projectile.velocity.z*=.78;
  if(Math.abs(projectile.velocity.y)<.65){projectile.velocity.y=0;projectile.velocity.x*=.9;projectile.velocity.z*=.9;}
 }
}


function buildVoiceEnvelope(buffer, step=.04){
 const channel=buffer.getChannelData(0),sampleRate=buffer.sampleRate,hop=Math.max(1,Math.floor(sampleRate*step)),env=[];
 for(let start=0;start<channel.length;start+=hop){
  let sum=0,n=0,zc=0,low=0,mid=0,high=0,prev=channel[start]||0;
  const count=Math.min(hop,channel.length-start);
  for(let j=0;j<count;j++){
   const x=channel[start+j];sum+=x*x;if(j&&((x>=0)!==(prev>=0)))zc++;prev=x;
   if(j%4===0){const w=Math.sin(Math.PI*j/Math.max(1,count-1));const v=x*w;
    low+=v*v*(j%16<5?1:0);mid+=v*v*(j%16>=5&&j%16<10?1:0);high+=v*v*(j%16>=10?1:0);}
  }
  const rms=Math.sqrt(sum/Math.max(1,count)),total=low+mid+high+1e-9;
  const z=zc/Math.max(1,count);
  // Lightweight acoustic-shape estimate. This is a viseme approximation, not phoneme recognition.
  let viseme='rest';
  if(rms<.012)viseme='closed';
  else if(z>.19||high/total>.48)viseme='E';
  else if(low/total>.48)viseme='O';
  else if(mid/total>.42)viseme='A';
  else if(z<.055)viseme='M';
  else if(high/total>.3)viseme='F';
  env.push({open:Math.min(1,Math.max(0,(rms-.008)*8)),viseme});
 }
 return env;
}
function mouthAt(t){
 if(!voiceEnvelope.length)return {open:0,viseme:'closed'};
 const idx=Math.max(0,Math.min(voiceEnvelope.length-1,Math.floor(t/.04)));
 return voiceEnvelope[idx]||{open:0,viseme:'closed'};
}
$('#voice-file').addEventListener('change',e=>{
 const file=e.target.files[0];if(!file)return;
 $('#voice-status').textContent='Analyzing voice-over audio…';
 window.lipSyncReady=(async()=>{
  const bytes=await file.arrayBuffer(),ctx=new (window.AudioContext||window.webkitAudioContext)();
  voiceBuffer=await ctx.decodeAudioData(bytes.slice(0));voiceEnvelope=buildVoiceEnvelope(voiceBuffer);voiceDuration=voiceBuffer.duration;
  const url=URL.createObjectURL(file);voiceAudio.src=url;voiceAudio.load();
  $('#voice-status').textContent=`${file.name} · ${voiceDuration.toFixed(1)}s · acoustic viseme approximation ready`;
  await ctx.close();
 })();
 // Keep the stored promise rejected on failure so the export script stops instead of rendering without lip-sync.
 window.lipSyncReady.catch(err=>{$('#voice-status').textContent='Audio analysis failed: '+err.message;});
});

function environment(name){
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,90),mat(name.includes('house')?'#8eae78':'#9bbd8c'));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;stageGroup.add(ground);
 if(/house|village|home|building/.test(name)){
  box(stageGroup,'house-body',[0,1.55,-3],[6,3.1,4.5],'#f1d9ad');const roof=new THREE.Mesh(new THREE.ConeGeometry(4.5,2.5,4),mat('#a84f3b'));roof.rotation.y=Math.PI/4;roof.position.set(0,4.25,-3);roof.scale.set(1,.65,.8);roof.castShadow=true;stageGroup.add(roof);
  box(stageGroup,'door',[0,.95,-.72],[.95,1.9,.12],'#704a37');
  for(const x of [-1.8,1.8]){box(stageGroup,'window',[x,2.1,-.68],[1.1,.9,.1],'#76a9c3');box(stageGroup,'shutter-left',[x-.65,2.1,-.65],[.18,1.05,.16],'#477b55');box(stageGroup,'shutter-right',[x+.65,2.1,-.65],[.18,1.05,.16],'#477b55');}
 }else if(/street|road/.test(name)){box(stageGroup,'road',[0,.015,0],[8,.03,65],'#777e83');for(let z=-25;z<30;z+=5)box(stageGroup,'road-mark',[0,.04,z],[.15,.025,2],'#f3e6b2');}
 else if(/school/.test(name)){box(stageGroup,'school',[0,1.8,-3],[8,3.6,4],'#e7c58e');box(stageGroup,'school-roof',[0,4,-3],[8.8,.35,4.8],'#a64e3c');}
 else {for(let i=0;i<5;i++){const x=(i-2)*3;sphere(stageGroup,[x,1.2,-5-Math.abs(i-2)],1.2,['#6d9d69','#78a86f','#739c68'][i%3]);}}
}
function addProp(name,x=2,z=0){
 if(name.includes('ball'))sphere(stageGroup,[x,.45,z],.45,'#e6a33b');
 else if(name.includes('crate')||name.includes('box'))box(stageGroup,name,[x,.55,z],[1,1,1],'#9b6b3e');
 else if(name.includes('ladder')){for(let i=0;i<7;i++)box(stageGroup,'ladder-rung',[x,.35+i*.48,z],[.9,.07,.08],'#b8874c');for(const dx of [-.42,.42])box(stageGroup,'ladder-rail',[x+dx,1.8,z],[.09,3.4,.1],'#b8874c');}
 else if(name.includes('car')){box(stageGroup,'car-body',[x,.65,z],[2.4,.75,1.2],'#d34e42');for(const dx of [-.75,.75])for(const dz of [-.55,.55]){const w=sphere(stageGroup,[x+dx,.25,z+dz],.27,'#293747');w.scale.set(1,1,.45);}}
 else if(name.includes('phone'))box(stageGroup,'phone',[x,.5,z],[.28,.5,.06],'#263a53');
}
let plan={duration:15,fps:30,scenes:[{id:'scene_001',title:'Village opening',start:0,end:5,duration:5,narration:'The hero stands in the village.',character:'hero_blue_hoodie',action:'idle',camera:'Wide establishing shot',environment:'village house',props:[]},{id:'scene_002',title:'A careful walk',start:5,end:10,duration:5,narration:'The hero walks along the street.',character:'hero_blue_hoodie',action:'walk',camera:'Side tracking shot',environment:'street',props:['wooden_crate']},{id:'scene_003',title:'A sudden fall',start:10,end:15,duration:5,narration:'The hero loses balance and falls.',character:'hero_blue_hoodie',action:'fall',camera:'Quick push-in',environment:'open yard',props:['ball']}]};
let current=0,playing=false,last=performance.now(),activeScene=-1,hero=null;
const motions=new Set(['idle','walk','run','jump','fall','wave','point','panic','sit','climb','stiltWalk']);
function cameraFor(s){
 const cam=(s.camera||'').toLowerCase();
 let pos=[6,5.2,11],target=[0,1.35,0];
 if(/close|push|reaction/.test(cam)){pos=[3.2,2.8,6.2];target=[0,1.65,0];}
 else if(/side|tracking/.test(cam)){pos=[8.5,3.6,5.2];target=[.4,1.2,0];}
 else if(/over.?the.?shoulder/.test(cam)){pos=[-4.5,3.3,6.5];target=[1,1.5,-1];}
 else if(/low/.test(cam)){pos=[5,2.2,10];target=[0,1.1,0];}
 else if(/high|overhead/.test(cam)){pos=[1,11,7];target=[0,0,0];}
 camera.position.set(...pos);controls.target.set(...target);controls.update();
}
function buildScene(index){const s=plan.scenes[index];if(!s)return;clearStage();if(projectile){projectile.object.parent?.remove(projectile.object);projectile=null;}environment(s.environment||'open yard');for(const p of s.props||[])addProp(p);
 const preset=getCharacterPreset(s.character||'hero_blue_hoodie');
 if(!persistentHero||persistentHero.userData.characterId!==(s.character||'hero_blue_hoodie')){
  if(persistentHero){characterGroup.remove(persistentHero);disposeObject(persistentHero);}
  if(heldObject){heldObject.parent?.remove(heldObject);heldObject=null;}
  persistentHero=createStickmanRig(preset);persistentHero.userData.characterId=s.character||'hero_blue_hoodie';characterGroup.add(persistentHero);
 }hero=persistentHero;
 updateContinuity(index);hero.position.set(...continuityState.position);hero.rotation.y=continuityState.facing;addPartnerIfNeeded(s);cameraFor(s);activeScene=index;renderButtons();$('#scene-label').textContent=`${index+1}/${plan.scenes.length} · ${s.title||s.id}`;$('#scene-info').textContent=`${s.id}\n${s.start.toFixed(2)}s → ${s.end.toFixed(2)}s\nACTION: ${s.action}\nSPEAKER: ${s.speaker||'hero'}\nCAMERA: ${s.camera}\nENVIRONMENT: ${s.environment}\nSPEAKER: ${s.speaker||'hero'}\nPROPS: ${(s.props||[]).join(', ')||'none'}\nNARRATION: ${s.narration}`;}
function sceneAt(t){let i=plan.scenes.findIndex((s,j)=>t>=s.start&&(t<s.end||j===plan.scenes.length-1));return Math.max(0,i);}
function renderButtons(){const holder=$('#scene-buttons');holder.innerHTML=plan.scenes.map((s,i)=>`<button data-scene="${i}" class="${i===activeScene?'active':''}">${i+1}. ${String(s.title||s.id).replace(/[<>&"]/g,'')}</button>`).join('');holder.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.scene);current=plan.scenes[i].start;buildScene(i);renderAt(current);}));}
function renderAt(t){current=Math.max(0,Math.min(plan.duration,t));const i=sceneAt(current);if(i!==activeScene)buildScene(i);const s=plan.scenes[i],local=current-s.start;applyMotion(hero,motions.has(s.action)?s.action:'idle',local);const moving=['walk','run','stiltWalk'].includes(s.action);hero.rotation.y=moving?FACE_TRAVEL:FACE_CAMERA;hero.position.x=continuityState.position[0]+(['walk','run','stiltWalk'].includes(s.action)?Math.min(local*(s.action==='run'?.8:.45),2):0);directInteraction(s,local);if(partner){applyMotion(partner,/talk|argue|help/.test((s.narration||'').toLowerCase())?'idle':'idle',local);partner.position.x=2.2+Math.sin(local*1.4)*.12;}releaseHeldObject(s,local);applyExpression(hero,s.emotion||(/panic|afraid|scared|terrified/.test((s.narration||'').toLowerCase())?'surprised':/sad|cry|upset/.test((s.narration||'').toLowerCase())?'sad':/happy|smile|laugh/.test((s.narration||'').toLowerCase())?'happy':'neutral'));const speech=mouthAt(current),activeWindow=(s.speechWindows||[]).find(w=>current>=w.start&&current<=w.end),speaker=(activeWindow?.speaker||s.speaker||'hero').toLowerCase();
 if(speaker==='partner'&&partner){setViseme(partner,speech.viseme,speech.open);setViseme(hero,'closed',0);applyGesture(partner,s.gesture||'auto',local,true);applyGesture(hero,'listen',local,false);partner.rotation.y=FACE_CAMERA-.15;if(!moving)hero.rotation.y=FACE_CAMERA+.25;}
 else {setViseme(hero,speech.viseme,speech.open);if(partner){setViseme(partner,'closed',0);applyGesture(partner,'listen',local,false);partner.rotation.y=FACE_CAMERA-.3;if(!moving)hero.rotation.y=FACE_CAMERA+.12;}applyGesture(hero,s.gesture||'auto',local,true);}
 $('#speaker-status').textContent=`Speaker: ${speaker} · Viseme: ${speech.viseme}`;$('#scrub').value=current;$('#time-label').textContent=`${current.toFixed(2)}s / ${plan.duration.toFixed(2)}s`;if(i!==activeScene)buildScene(i);}
window.planReady=Promise.resolve();
$('#plan-file').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;window.planReady=loadPlanFile(f);window.planReady.catch(()=>{});});
async function loadPlanFile(f){try{const p=JSON.parse(await f.text());if(!Array.isArray(p.scenes)||!p.scenes.length)throw Error('JSON has no scenes array');plan=p;resetContinuity();if(persistentHero){characterGroup.remove(persistentHero);disposeObject(persistentHero);persistentHero=null;hero=null;}plan.scenes=plan.scenes.map((s,i)=>({...s,start:Number(s.start??0),end:Number(s.end??(Number(s.start??0)+Number(s.duration??3))),duration:Number(s.duration??3),props:s.props||[]}));plan.duration=Number(plan.duration||plan.scenes.at(-1).end);current=0;activeScene=-1;$('#plan-status').textContent=`Loaded ${plan.scenes.length} scenes · ${plan.duration.toFixed(1)} seconds`;lastFrameTime=null;renderButtons();renderAt(0);return plan.scenes.length;}catch(err){$('#plan-status').textContent='Could not load plan: '+err.message;throw err;}}
$('#play').addEventListener('click',()=>{playing=!playing;$('#play').textContent=playing?'Ⅱ Pause':'▶ Play';last=performance.now();if(voiceAudio.src){if(playing){voiceAudio.currentTime=current;voiceAudio.play().catch(()=>{});}else voiceAudio.pause();}});
$('#prev').addEventListener('click',()=>{const i=Math.max(0,sceneAt(current)-1);renderAt(plan.scenes[i].start);});
$('#next').addEventListener('click',()=>{const i=Math.min(plan.scenes.length-1,sceneAt(current)+1);renderAt(plan.scenes[i].start);});
$('#scrub').addEventListener('input',e=>{playing=false;voiceAudio.pause();$('#play').textContent='▶ Play';renderAt(Number(e.target.value));if(voiceAudio.src)voiceAudio.currentTime=Math.min(current,voiceDuration);});
$('#camera-reset').addEventListener('click',()=>cameraFor(plan.scenes[sceneAt(current)]));
$('#quality').addEventListener('change',e=>{quality=e.target.value;const q=qualitySettings[quality];renderer.setPixelRatio(q.pixelRatio);renderer.setSize(stage.clientWidth,stage.clientHeight);sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.needsUpdate=true;});
let fpsFrames=0,fpsStart=performance.now(),displayFps=0;
function updatePerf(now){fpsFrames++;if(now-fpsStart>=1000){displayFps=Math.round(fpsFrames*1000/(now-fpsStart));fpsFrames=0;fpsStart=now;
 let gpu='WebGL';try{const ext=renderer.getContext().getExtension('WEBGL_debug_renderer_info');if(ext)gpu=renderer.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE /,'').slice(0,38);}catch{}
 const info=renderer.info;$('#perf-hud').textContent=`${gpu} · ${displayFps} FPS · Draws ${info.render.calls} · Tri ${info.render.triangles.toLocaleString()}`;
 }}
function tick(now){const dt=Math.min((now-last)/1000,.05);last=now;if(playing){let n=current+dt;if(n>=plan.duration){n=0;if(voiceAudio.src){voiceAudio.currentTime=0;voiceAudio.play().catch(()=>{});}}renderAt(n);if(voiceAudio.src&&Math.abs(voiceAudio.currentTime-current)>.18)voiceAudio.currentTime=Math.min(current,voiceDuration);}stepProjectile(dt);controls.update();renderer.render(scene,camera);updatePerf(now);requestAnimationFrame(tick);}
window.addEventListener('resize',()=>{camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();renderer.setSize(stage.clientWidth,stage.clientHeight);});
// Export entry point: poses the timeline at t AND draws it immediately, so a screenshot right after always shows frame t.
// Thrown/dropped props advance by timeline time (not wall-clock), so repeated exports produce identical frames.
let lastFrameTime=null;
function renderFrameAt(t){const prev=lastFrameTime;renderAt(t);if(projectile&&prev!==null&&current>prev)stepProjectile(Math.min(current-prev,.1));lastFrameTime=current;controls.update();renderer.render(scene,camera);return current;}
renderAt(0);window.renderSceneAt=renderFrameAt;window.sceneRenderer={scene,camera,renderer};
if(RENDER_MODE)renderer.render(scene,camera);else requestAnimationFrame(tick);
