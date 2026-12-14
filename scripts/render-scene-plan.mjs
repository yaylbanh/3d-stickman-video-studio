import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, rm, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const plan=resolve(process.argv[2]||'storyboard/renderer-demo-plan.json');
const audio=process.argv[3]?resolve(process.argv[3]):null;
const out=resolve(process.argv[4]||'outputs/scene-plan-render.mp4');
await access(plan);if(audio)await access(audio);
const frames=join(root,'outputs','plan-frames');await mkdir(frames,{recursive:true});await rm(frames,{recursive:true,force:true});await mkdir(frames,{recursive:true});
const server=spawn(process.platform==='win32'?'npm.cmd':'npm',['run','dev','--','--host','127.0.0.1'],{cwd:root,stdio:'ignore',shell:process.platform==='win32'});
let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{const r=await fetch('http://127.0.0.1:5173/scene-renderer.html');if(r.ok){ready=true;break;}}catch{}await delay(250);}
 if(!ready)throw Error('Vite server did not start.');
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error('[page]',e.message));
 await page.goto('http://127.0.0.1:5173/scene-renderer.html',{waitUntil:'networkidle'});
 await page.locator('#plan-file').setInputFiles(plan);if(audio)await page.locator('#voice-file').setInputFiles(audio);
 await page.waitForFunction(()=>typeof window.renderSceneAt==='function');await page.evaluate(()=>window.lipSyncReady);
 const meta=JSON.parse(await (await import('node:fs/promises')).readFile(plan,'utf8'));
 const fps=Math.min(30,Math.max(1,Number(meta.fps)||30)),duration=Number(meta.duration)||meta.scenes.at(-1).end,total=Math.ceil(fps*duration);
 const canvas=page.locator('#stage canvas');
 for(let i=0;i<total;i++){await page.evaluate(t=>window.renderSceneAt(t),i/fps);await canvas.screenshot({path:join(frames,`frame_${String(i).padStart(6,'0')}.png`)});if(i%150===0)console.log(`Rendered ${i}/${total}`);}
 await browser.close();browser=null;
 const args=['-y','-framerate',String(fps),'-i',join(frames,'frame_%06d.png'),'-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart'];
 if(audio)args.push('-i',audio,'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','192k','-shortest');
 args.push(out);
 const encProbe=spawn('ffmpeg',['-hide_banner','-encoders'],{stdio:['ignore','pipe','ignore']});
 let encText='';for await (const chunk of encProbe.stdout)encText+=chunk.toString();
 await new Promise(res=>encProbe.on('close',res));
 const hasNvenc=/\\bh264_nvenc\\b/.test(encText);
 const common=['-y','-framerate',String(fps),'-i',join(frames,'frame_%06d.png')];
 if(audio)common.push('-i',audio,'-map','0:v:0','-map','1:a:0');
 const encode=(useNvenc)=>new Promise((resolve,reject)=>{
  const encArgs=[...common];
  if(useNvenc)encArgs.push('-c:v','h264_nvenc','-preset','p5','-tune','hq','-rc','vbr','-cq','19','-b:v','0');
  else encArgs.push('-c:v','libx264','-preset','medium','-crf','18');
  if(audio)encArgs.push('-c:a','aac','-b:a','192k','-shortest');
  encArgs.push('-pix_fmt','yuv420p','-movflags','+faststart',out);
  const proc=spawn('ffmpeg',encArgs,{stdio:'inherit'});
  proc.on('error',reject);proc.on('close',code=>resolve(code));
 });
 let code=hasNvenc?await encode(true):await encode(false);
 if(code!==0&&hasNvenc){console.warn('NVENC failed on this FFmpeg/driver build; retrying with CPU x264.');code=await encode(false);}
 if(code!==0)throw Error(`ffmpeg exited ${code}`);
 console.log(`Created ${out} using ${hasNvenc?'NVENC (if supported)':'libx264'} encoder`);
}finally{if(browser)await browser.close();server.kill('SIGTERM');await rm(frames,{recursive:true,force:true});}
