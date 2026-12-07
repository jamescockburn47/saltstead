// Assemble the 90-second gameplay master. Requires completed capture-trailer takes.
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const dir='media/trailer-90';
const names=['01-ocean','02-water','03-broadside','04-cannons','05-grapples','06-musket','07-pistol','08-sword','09-hong-kong','10-japan','11-trade','12-upgrade','13-finale'];
const times=[8,6,10,6,6,8,6,8,7,6,7,5,7];
function run(command,args){const r=spawnSync(command,args,{encoding:'utf8',maxBuffer:8e6,windowsHide:true});if(r.status!==0)throw new Error(r.stderr);return r.stdout;}
function probe(path){return JSON.parse(run('ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames','-of','json',path]));}
names.forEach((name,i)=>{
  const p=probe(`${dir}/${name}.mp4`),s=p.streams[0];
  if(Math.abs(Number(p.format.duration)-times[i])>.01||s.width!==1920||s.height!==1080||s.r_frame_rate!=='30/1')throw new Error(`Invalid take ${name}`);
});
writeFileSync(`${dir}/concat.txt`,names.map(n=>`file '${n}.mp4'`).join('\n'));
const master='saltstead-gameplay-90s.mp4';
run('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',`${dir}/concat.txt`,
  '-vf','fade=t=in:st=0:d=0.4,fade=t=out:st=89.1:d=0.9','-c:v','libx264','-preset','slow','-crf','18',
  '-pix_fmt','yuv420p','-an','-movflags','+faststart',`${dir}/${master}`]);
run('ffmpeg',['-hide_banner','-v','error','-i',`${dir}/${master}`,'-f','null','-']);
const info=probe(`${dir}/${master}`);
if(Number(info.format.duration)!==90||Number(info.streams[0].nb_frames)!==2700)throw new Error('Master must be exactly 90 seconds / 2700 frames');
writeFileSync(`${dir}/master-probe.json`,JSON.stringify(info,null,2));
run('ffmpeg',['-y','-hide_banner','-loglevel','error','-ss','3','-i',`${dir}/${master}`,'-frames:v','1',`${dir}/poster.jpg`]);
writeFileSync(`${dir}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Saltstead — 90-second gameplay film</title><style>body{margin:0;background:#091419;color:#eee2c6;font:16px/1.6 system-ui}main{max-width:1440px;margin:30px auto;padding:20px}h1{font:32px Georgia;letter-spacing:5px}video{width:100%;display:block;border:1px solid #746444}a{color:#e3bc6c}</style><main><h1>SALTSTEAD</h1><video controls playsinline preload="metadata" poster="poster.jpg" src="${master}"></video><p>90 seconds · 1080p · 30 fps · actual game footage with text overlays</p><p><a href="${master}" download>Download the MP4</a></p></main></html>`);
writeFileSync(`${dir}/README.md`, `# Saltstead gameplay film\n\n90 seconds, 1920×1080, H.264, 30 fps, silent (matching the final Marsstead film).\n\nAll pictures are captured from Saltstead's current game renderer and UI. Locations, available ships, inventories and camera positions are staged in an isolated guest browser. Sailing, cannon attacks, five-second grapple contact, focus, firearm reloads, melee movement/damage and shop transactions run through game code. The film edits together separate encounters; it is not one continuous progression run. No generated frames or external graphics.\n\nCapture: node scripts/capture-trailer.mjs\nEdit/verify: node scripts/edit-trailer.mjs\n\nShot durations: ${times.join(', ')} seconds.\n`);
console.log(JSON.stringify(info,null,2));
