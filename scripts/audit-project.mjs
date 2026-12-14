import { access, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const checks=[];
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8'});return {...r,stdout:r.stdout||'',stderr:r.stderr||(r.error?r.error.message:'')};};
const node=run(process.execPath,['--version']);checks.push(['Node.js',node.status===0,node.stdout.trim()||node.stderr.trim()]);
const ff=run('ffmpeg',['-version']);checks.push(['FFmpeg',ff.status===0,(ff.stdout||ff.stderr).split('\n')[0]]);
const enc=run('ffmpeg',['-hide_banner','-encoders']);checks.push(['NVENC encoder',enc.status===0&&/h264_nvenc/.test(enc.stdout||''),/h264_nvenc/.test(enc.stdout||'')?'h264_nvenc listed':'Not listed; CPU x264 fallback will be used']);
try{await access(join(root,'node_modules','vite'));checks.push(['Vite installed',true,'node_modules/vite exists']);}catch{checks.push(['Vite installed',false,'Run npm install']);}
try{await access(join(root,'node_modules','three'));checks.push(['Three.js installed',true,'node_modules/three exists']);}catch{checks.push(['Three.js installed',false,'Run npm install']);}
try{await access(join(root,'node_modules','playwright'));checks.push(['Playwright installed',true,'node_modules/playwright exists']);}catch{checks.push(['Playwright installed',false,'Run npm install']);}
for(const [name,ok,detail] of checks)console.log(`${ok?'PASS':'BLOCKED'} | ${name} | ${detail}`);
if(checks.some(x=>!x[1]))process.exitCode=1;
