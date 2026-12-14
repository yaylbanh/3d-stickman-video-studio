import { readFile } from 'node:fs/promises';
const file=process.argv[2];
if(!file){console.error('Usage: node scripts/validate-scene-plan.mjs <scene-plan.json>');process.exit(2);}
const plan=JSON.parse(await readFile(file,'utf8'));
const errors=[];
if(!Array.isArray(plan.scenes)||!plan.scenes.length)errors.push('scenes must be a non-empty array');
if(!(plan.duration>0))errors.push('duration must be greater than zero');
if(!(plan.fps>=1&&plan.fps<=60))errors.push('fps must be between 1 and 60');
let previousEnd=0;
for(let i=0;i<(plan.scenes||[]).length;i++){
 const s=plan.scenes[i],label=`scenes[${i}]`;
 for(const k of ['id','start','end','duration','narration','character','action','camera','environment','props'])if(s[k]===undefined)errors.push(`${label}.${k} is required`);
 if(typeof s.start==='number'&&s.start<previousEnd-.03)errors.push(`${label} overlaps the previous scene`);
 if(typeof s.end==='number'&&typeof s.start==='number'&&s.end<=s.start)errors.push(`${label}.end must be after start`);
 if(typeof s.duration==='number'&&typeof s.start==='number'&&typeof s.end==='number'&&Math.abs((s.end-s.start)-s.duration)>.08)errors.push(`${label} duration does not match start/end`);
 previousEnd=s.end??previousEnd;
}
if(previousEnd>plan.duration+.1)errors.push('last scene ends after project duration');
if(errors.length){console.error('Scene plan validation failed:\\n- '+errors.join('\\n- '));process.exit(1);}
console.log(`Scene plan OK: ${plan.scenes.length} scenes · ${plan.duration.toFixed(2)}s · ${plan.fps} FPS`);
