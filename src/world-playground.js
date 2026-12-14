import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStickmanRig } from './character/stickmanRig.js';
import { applyMotion } from './character/motionLibrary.js';
import './styles.css';
import './world-playground.css';

const stage=document.querySelector('#stage');
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(stage.clientWidth,stage.clientHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;stage.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#c8dce8');scene.fog=new THREE.Fog('#c8dce8',35,95);
const camera=new THREE.PerspectiveCamera(38,stage.clientWidth/stage.clientHeight,.1,150);camera.position.set(11,9,16);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,2,0);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;
scene.add(new THREE.HemisphereLight('#fff7e9','#70805f',2));
const sun=new THREE.DirectionalLight('#fff0d4',3.3);sun.position.set(-10,18,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const mat=(c,r=.8)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
function box(name,size,pos,color,opts={}){const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat(color));m.name=name;m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
function roof(x,z,w,d){const g=new THREE.Group();g.position.set(x,4.3,z);scene.add(g);const a=new THREE.Mesh(new THREE.BoxGeometry(w,.25,d/2),mat('#b94d2f'));a.position.set(0,.85,-d/4);a.rotation.z=-.42;a.castShadow=true;g.add(a);const b=a.clone();b.position.set(0,.85,d/4);b.rotation.z=.42;g.add(b);}
// Garden ground and path.
const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),mat('#5f9a49'));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
box('garden-path',[3,.08,25],[0,.05,1],'#c7b58d');
// Main stylized house.
box('yellow-house',[14,6,1],[0,3,-8],'#f1d17b');
box('foundation',[14,.55,1.15],[0,.3,-8],'#b8a58a');
const roofBase=new THREE.Mesh(new THREE.ConeGeometry(9.3,3.5,4),mat('#c44d31'));roofBase.rotation.y=Math.PI/4;roofBase.position.set(0,7.6,-8);roofBase.scale.set(1,.62,.55);roofBase.castShadow=true;scene.add(roofBase);
// windows and shutters on front face
for(const x of [-4.5,0,4.5]){box('window-frame',[1.55,1.6,.16],[x,3.8,-7.42],'#f6ead0');box('window-glass',[1.27,1.32,.08],[x,3.8,-7.31],'#6b9ab0');box('window-mullion-v',[.07,1.32,.1],[x,3.8,-7.23],'#f5e9d1');box('window-mullion-h',[1.27,.07,.1],[x,3.8,-7.23],'#f5e9d1');box('left-shutter',[.35,1.7,.12],[x-1.05,3.8,-7.36],'#66866b');box('right-shutter',[.35,1.7,.12],[x+1.05,3.8,-7.36],'#66866b');}
box('front-door',[1.4,2.6,.18],[-5.7,1.6,-7.35],'#244e48');
// Balcony rails and platform.
box('balcony-floor',[2.5,.16,1.2],[-6.2,2.4,-6.5],'#9b7048');
for(let x of [-7.3,-5.1])box('balcony-post',[.09,1.1,.09],[x,2.95,-6.5],'#252a28');
box('balcony-rail',[2.3,.08,.08],[-6.2,3.48,-6.5],'#252a28');
// Trees and shrubs.
function tree(x,z,s=1){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22*s,.32*s,2.3*s,10),mat('#80512e'));trunk.position.set(x,1.15*s,z);trunk.castShadow=true;scene.add(trunk);for(const [y,r] of [[2.5,1.15],[3.3,.9],[4,.65]]){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(r*s,1),mat(y===3.3?'#438447':'#55994b'));crown.position.set(x,y*s,z);crown.castShadow=true;scene.add(crown);}}
tree(-10,-3,1.3);tree(10,-6,1.5);tree(11,5,1);tree(-12,8,1.1);
// Interactive objects with simple rigid-body state.
const objects=[];
function addProp(id,label,mesh,mass=1){mesh.userData={id,label,mass,velocity:new THREE.Vector3(),held:false};objects.push(mesh);return mesh;}
const crate=addProp('crate','Wooden crate',box('interactive-crate',[1.25,1.1,1.1],[4,.58,1],'#9a6538'),2);
const ball=addProp('ball','Red ball',new THREE.Mesh(new THREE.SphereGeometry(.52,28,20),mat('#d84b3f')),.35);ball.position.set(2,.55,4);ball.castShadow=true;scene.add(ball);
const barrel=addProp('barrel','Blue barrel',new THREE.Mesh(new THREE.CylinderGeometry(.52,.58,1.35,20),mat('#397ca7')),.9);barrel.position.set(-4,.68,3);barrel.castShadow=true;scene.add(barrel);
const bench=box('bench-seat',[2.4,.2,.65],[7,.65,-1],'#9b7048');box('bench-leg',[.16,.65,.16],[6.1,.32,-1],'#574331');box('bench-leg',[.16,.65,.16],[7.9,.32,-1],'#574331');
// Character.
const hero=createStickmanRig({name:'Blue hoodie hero'});hero.position.set(0,0,2);scene.add(hero);
const pickRay=new THREE.Raycaster(),pointer=new THREE.Vector2();let selected=null,mode='push',motion='idle',motionTime=0,actionState=null;
const status=document.querySelector('#status');
function setStatus(s){status.textContent=s;}
function selectObject(obj){if(selected?.material?.emissive)selected.material.emissive.set('#000000');selected=obj;if(obj?.material?.emissive)obj.material.emissive.set('#334422');document.querySelector('#selected').textContent=obj?obj.userData.label:'None';setStatus(obj?`Selected ${obj.userData.label}`:'Select an object in the scene');}
renderer.domElement.addEventListener('pointerdown',e=>{const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;pickRay.setFromCamera(pointer,camera);const hits=pickRay.intersectObjects(objects,false);if(hits.length)selectObject(hits[0].object);});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x===b));setStatus(`Action: ${mode}. Select an object, then press Perform.`);}));
function perform(){if(!selected){setStatus('Choose an object first.');return;}const obj=selected;const target=new THREE.Vector3(obj.position.x,0,obj.position.z);const direction=new THREE.Vector3().subVectors(target,hero.position);if(direction.length()>1.5)hero.position.add(direction.normalize().multiplyScalar(Math.min(1.25,direction.length()-.8)));hero.rotation.y=Math.atan2(direction.x,direction.z);motionTime=0;
 if(mode==='grab'){actionState={type:'grab',obj,start:obj.position.clone(),elapsed:0};motion='point';setStatus(`Picking up ${obj.userData.label}…`);}
 else if(mode==='throw'){obj.userData.velocity.set(direction.x*.0+2.6,4.8,4.2);motion='wave';setStatus(`Threw ${obj.userData.label}!`);}
 else if(mode==='push'){obj.userData.velocity.set(direction.x*2.4,1.1,direction.z*2.4);motion='point';setStatus(`Pushed ${obj.userData.label}.`);}
 else if(mode==='pull'){obj.userData.velocity.set(-direction.x*2.0,1.0,-direction.z*2.0);motion='point';setStatus(`Pulled ${obj.userData.label}.`);}
 else if(mode==='kick'){obj.userData.velocity.set(direction.x*4.2,2.5,direction.z*4.2);motion='run';setStatus(`Kicked ${obj.userData.label}!`);}
}
document.querySelector('#perform').addEventListener('click',perform);
document.querySelector('#reset-world').addEventListener('click',()=>{for(const o of objects){o.position.copy(o.userData.id==='crate'?new THREE.Vector3(4,.58,1):o.userData.id==='ball'?new THREE.Vector3(2,.55,4):new THREE.Vector3(-4,.68,3));o.userData.velocity.set(0,0,0);}hero.position.set(0,0,2);hero.rotation.set(0,0,0);motion='idle';actionState=null;setStatus('World reset. Select an object to interact.');});
function updatePhysics(dt){for(const o of objects){if(actionState?.obj===o&&actionState.type==='grab'){actionState.elapsed+=dt;const hand=hero.position.clone().add(new THREE.Vector3(.55,2.15,.2));o.position.lerp(hand,Math.min(1,dt*8));if(actionState.elapsed>0.7){actionState=null;setStatus('Object picked up (demo interaction).');}continue;}const v=o.userData.velocity;if(v.lengthSq()>.0005){v.y-=9.8*dt;o.position.addScaledVector(v,dt);if(o.position.y<.55){o.position.y=.55;v.y=Math.abs(v.y)*.42;v.x*=.82;v.z*=.82;}v.multiplyScalar(Math.pow(.985,dt*60));if(v.length()<.08)v.set(0,0,0);}}}
let last=performance.now();function tick(now){const dt=Math.min((now-last)/1000,.04);last=now;motionTime+=dt;applyMotion(hero,motion,motionTime);updatePhysics(dt);controls.update();renderer.render(scene,camera);requestAnimationFrame(tick);}requestAnimationFrame(tick);
window.addEventListener('resize',()=>{camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();renderer.setSize(stage.clientWidth,stage.clientHeight);});
setStatus('Ready. Click a crate, ball or barrel, choose an action and press Perform.');
