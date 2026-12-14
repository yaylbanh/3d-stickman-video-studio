import * as THREE from 'three';
const mat=(c,r=.72)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
function sphere(p,r,pos,m,scale=[1,1,1]){const o=new THREE.Mesh(new THREE.SphereGeometry(r,24,18),m);o.position.set(...pos);o.scale.set(...scale);o.castShadow=true;p.add(o);return o;}
function capsule(p,r,l,pos,m){const o=new THREE.Mesh(new THREE.CapsuleGeometry(r,l,6,16),m);o.position.set(...pos);o.castShadow=true;p.add(o);return o;}
function segment(p,name,l,r,m){const g=new THREE.Group();g.name=name;p.add(g);const o=new THREE.Mesh(new THREE.CylinderGeometry(r*.82,r,l,16),m);o.position.y=-l/2;o.castShadow=true;g.add(o);sphere(g,r*.82,[0,-l,0],m,[1,1,.92]);return g;}
export function createStickmanRig(options={}){const root=new THREE.Group();root.name=options.name||'Hero';const c={jacket:options.jacket||'#1678e8',pants:options.pants||'#202d48',head:options.head||'#fffdf7',hands:'#f0c8c2',shoes:'#26364f'};const m=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,mat(v)]));const hips=new THREE.Group();hips.name='hips';root.add(hips);capsule(hips,.29,.28,[0,.91,0],m.pants);const torso=new THREE.Group();torso.name='torso';torso.position.y=1.04;hips.add(torso);capsule(torso,.37,.55,[0,.48,0],m.jacket);const neck=new THREE.Group();neck.name='neck';neck.position.y=.91;torso.add(neck);sphere(neck,.405,[0,.39,0],m.head,[1,1.04,.94]);const eye=mat('#28313d');const leftEye=sphere(neck,.027,[-.12,.43,-.38],eye,[1,1,.45]),rightEye=sphere(neck,.027,[.12,.43,-.38],eye,[1,1,.45]);
const browMat=mat('#4b3a35'),mouthMat=mat('#8e5960');
const leftBrow=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.075,3,8),browMat);leftBrow.position.set(-.12,.49,-.382);leftBrow.rotation.z=-.12;neck.add(leftBrow);
const rightBrow=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.075,3,8),browMat);rightBrow.position.set(.12,.49,-.382);rightBrow.rotation.z=.12;neck.add(rightBrow);
const mouth=new THREE.Mesh(new THREE.TorusGeometry(.055,.009,6,16,Math.PI),mouthMat);mouth.position.set(0,.29,-.392);mouth.rotation.z=Math.PI;neck.add(mouth);
const arms={},legs={};for(const [side,label] of [[-1,'left'],[1,'right']]){const sh=new THREE.Group();sh.position.set(side*.4,.76,0);torso.add(sh);segment(sh,label+'UpperArm',.43,.105,m.jacket);const el=new THREE.Group();el.position.y=-.43;sh.add(el);segment(el,label+'Forearm',.4,.078,m.jacket);const handAnchor=new THREE.Group();handAnchor.name=label+'HandAnchor';handAnchor.position.set(0,-.43,-.015);el.add(handAnchor);
sphere(handAnchor,.095,[0,0,0],m.hands,[.9,1,.85]);
for(let f=0;f<3;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.075,3,8),m.hands);finger.position.set((f-1)*.038,-.075,-.015);finger.rotation.x=-.25;handAnchor.add(finger);}
arms[label]={shoulder:sh,elbow:el,handAnchor};const hip=new THREE.Group();hip.position.set(side*.17,.78,0);hips.add(hip);segment(hip,label+'Thigh',.48,.125,m.pants);const knee=new THREE.Group();knee.position.y=-.48;hip.add(knee);segment(knee,label+'Shin',.48,.09,m.pants);const foot=new THREE.Group();foot.position.set(0,-.49,-.08);knee.add(foot);const shoe=new THREE.Mesh(new THREE.BoxGeometry(.22,.11,.34),m.shoes);shoe.position.set(0,-.015,-.06);shoe.castShadow=true;foot.add(shoe);legs[label]={hip,knee,foot};}root.userData.rig={hips,torso,neck,arms,legs,face:{leftEye,rightEye,leftBrow,rightBrow,mouth}};return root;}
export function resetPose(ch){const r=ch.userData.rig;if(!r)return;r.hips.position.set(0,0,0);r.hips.rotation.set(0,0,0);r.torso.rotation.set(0,0,0);r.neck.rotation.set(0,0,0);for(const s of ['left','right']){r.arms[s].shoulder.rotation.set(0,0,0);r.arms[s].elbow.rotation.set(0,0,0);r.legs[s].hip.rotation.set(0,0,0);r.legs[s].knee.rotation.set(0,0,0);r.legs[s].foot.rotation.set(0,0,0);}}

export function setExpression(character, expression='neutral', intensity=1){
 const face=character?.userData?.rig?.face;if(!face)return;
 const {leftEye,rightEye,leftBrow,rightBrow,mouth}=face;
 leftEye.scale.y=rightEye.scale.y=1;
 leftBrow.rotation.z=-.12;rightBrow.rotation.z=.12;
 mouth.scale.set(1,1,1);mouth.rotation.z=Math.PI;
 switch(expression){
  case 'happy': mouth.scale.set(1.35,1.25,1);leftBrow.position.y=rightBrow.position.y=.50;break;
  case 'sad': leftEye.scale.y=rightEye.scale.y=.72;leftBrow.rotation.z=-.55;rightBrow.rotation.z=.55;mouth.scale.y=.55;break;
  case 'angry': leftBrow.rotation.z=.48;rightBrow.rotation.z=-.48;leftEye.scale.y=rightEye.scale.y=.8;mouth.scale.x=1.3;break;
  case 'surprised': leftEye.scale.y=rightEye.scale.y=1.55;mouth.scale.set(.7,1.7,1);break;
  case 'scared': leftEye.scale.y=rightEye.scale.y=1.45;leftBrow.rotation.z=-.4;rightBrow.rotation.z=.4;mouth.scale.set(.8,1.35,1);break;
  case 'confused': leftBrow.rotation.z=-.5;rightBrow.rotation.z=.05;mouth.scale.x=.65;break;
  case 'neutral': default: break;
 }
}

export function setMouthOpen(character, amount=0){
 const mouth=character?.userData?.rig?.face?.mouth;if(!mouth)return;
 const v=Math.max(0,Math.min(1,amount));
 mouth.scale.y=.25+v*1.8;
 mouth.scale.x=.65+v*.55;
}

export function setViseme(character, viseme='closed', openness=0){
 const mouth=character?.userData?.rig?.face?.mouth;if(!mouth)return;
 const o=Math.max(0,Math.min(1,openness));
 const shapes={
  closed:[.45,.25],A:[1.15,1.75],E:[1.25,.75],O:[.72,1.45],
  U:[.62,1.05],F:[.95,.5],M:[.4,.22],rest:[.8,.65]
 };
 const shape=shapes[viseme]||shapes.rest;
 mouth.scale.set(shape[0]*(.65+o*.35),shape[1]*(.25+o*.75),1);
}
