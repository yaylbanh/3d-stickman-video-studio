import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
const [video,audio,out='outputs/final-with-voiceover.mp4']=process.argv.slice(2);
if(!video||!audio){console.error('Usage: node scripts/mux-voiceover.mjs <silent-video.mp4> <voiceover.wav|mp3> [output.mp4]');process.exit(2);}
for(const f of [video,audio])await access(f);
const args=['-y','-i',video,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out];
const p=spawn('ffmpeg',args,{stdio:'inherit'});
p.on('close',code=>{if(code!==0)process.exit(code??1);console.log(`Created ${out}`);});
