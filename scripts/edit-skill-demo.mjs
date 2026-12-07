// Assemble the seven-shot Saltstead skills demo from explicit owned capture runs.
// Usage: node scripts/edit-skill-demo.mjs <video-take-dir> <audio-take-dir>
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {promisify} from 'node:util';

const runFile=promisify(execFile),ROOT=process.cwd();
const SHOTS=[
  ['01-underway',7],['02-cabin',7],['03-watch',10],['04-provisions',10],
  ['05-broadside',8],['06-command',8],['07-horizon',6],
];
const TOTAL=SHOTS.reduce((sum,[,seconds])=>sum+seconds,0);
const [videoArg,audioArg,replacementsArg,...extra]=process.argv.slice(2);
if(!videoArg||!audioArg||extra.length)fail('Usage: node scripts/edit-skill-demo.mjs <video-take-dir> <audio-take-dir> [replacement-map-json]');
const editName=process.env.DEMO_EDIT||'edit';
if(!/^[a-zA-Z0-9_-]+$/.test(editName))fail('DEMO_EDIT must be a simple folder name using letters, numbers, _ or -.');
const videoDir=resolve(videoArg),audioDir=resolve(audioArg),editDir=join(videoDir,editName);
directory(videoDir,'video take directory');directory(audioDir,'audio take directory');
if(videoDir===audioDir)fail('Video and audio must be separate owned capture runs.');
if(existsSync(editDir))fail(`Fresh output required; edit directory already exists: ${editDir}`);
const replacements=replacementMap(replacementsArg);

const videoManifestPath=join(videoDir,'manifest.json'),audioManifestPath=join(audioDir,'manifest.json');
const videoManifest=jsonFile(videoManifestPath,'video manifest');
const audioManifest=jsonFile(audioManifestPath,'audio manifest');
validateVideoManifest(videoManifest);
validateAudioManifest(audioManifest,videoManifest.sourceHash);

const manifestCache=new Map([[videoManifestPath,videoManifest]]);
const clips=SHOTS.map(([id,seconds])=>{
  const captureDir=replacements[id]||videoDir;directory(captureDir,`${id} capture directory`);
  const manifestPath=join(captureDir,'manifest.json');
  const manifest=manifestCache.get(manifestPath)||jsonFile(manifestPath,`${id} capture manifest`);
  manifestCache.set(manifestPath,manifest);
  const shot=manifest.shots?.find(item=>item.id===id);
  if(captureDir!==videoDir)validateReplacementManifest(manifest,shot,id,seconds,videoManifest.sourceHash);
  return {id,seconds,path:join(captureDir,`${id}.mp4`),manifestPath,manifest,shot};
});
for(const clip of clips)file(clip.path,`${clip.id} take`);
const audioPath=join(audioDir,'game-band.webm');file(audioPath,'game band');

const toolVersions={ffmpeg:await version('ffmpeg'),ffprobe:await version('ffprobe')};
for(const clip of clips){
  clip.probe=await probe(clip.path);
  validateClip(clip);
  clip.sha256=sha256(clip.path);
}
const audioProbe=await probe(audioPath);validateAudio(audioProbe);
const audioHash=sha256(audioPath);

mkdirSync(editDir);
const concatPath=join(editDir,'concat.txt');
writeFileSync(concatPath,clips.map(({path})=>`file '${concatEscape(path)}'`).join('\n')+'\n');
const masterPath=join(editDir,'saltstead-skills-demo.mp4');
await command('ffmpeg',['-n','-hide_banner','-loglevel','error',
  '-f','concat','-safe','0','-i',concatPath,'-i',audioPath,
  '-filter_complex',`[1:a]volume=3.0,afade=t=in:st=0:d=1.5,afade=t=out:st=${TOTAL-1.5}:d=1.5,atrim=0:${TOTAL},asetpts=PTS-STARTPTS[a]`,
  '-map','0:v:0','-map','[a]','-vf','fps=30,scale=in_range=pc:out_range=tv,format=yuv420p','-t',String(TOTAL),
  '-c:v','libx264','-preset','slow','-crf','18','-pix_fmt','yuv420p','-color_range','tv',
  '-c:a','aac','-b:a','160k','-ar','48000','-ac','2','-movflags','+faststart',masterPath],600000);

const masterProbe=await probe(masterPath);validateMaster(masterProbe);
const inspection={file:'saltstead-skills-demo.mp4',probe:masterProbe,
  checks:{duration56:true,width1920:true,height1080:true,fps30:true,h264:true,yuv420p:true,aac:true,audio48kStereo:true},
  limits:['Metadata and stream properties checked.','Full decode, motion review and listening are pending outside this editor.']};
writeFileSync(join(editDir,'inspection.json'),JSON.stringify(inspection,null,2));

await command('ffmpeg',['-n','-hide_banner','-loglevel','error','-ss','2.5','-i',masterPath,
  '-frames:v','1','-q:v','2',join(editDir,'poster.jpg')],120000);
await command('ffmpeg',['-n','-hide_banner','-loglevel','error','-i',masterPath,
  '-vf','select=eq(n\\,105)+eq(n\\,315)+eq(n\\,570)+eq(n\\,870)+eq(n\\,1140)+eq(n\\,1380)+eq(n\\,1590),scale=640:-1,tile=4x2:nb_frames=7:padding=8:margin=8:color=0x071116',
  '-frames:v','1','-q:v','2',join(editDir,'contact-sheet.jpg')],180000);

const editManifest={
  schemaVersion:1,created:new Date().toISOString(),sourceHash:videoManifest.sourceHash,
  revision:videoManifest.revision,toolVersions,timelineSeconds:TOTAL,
  videoCapture:{manifest:pathRecord(videoManifestPath),manifestSha256:sha256(videoManifestPath),
    disclosure:videoManifest.capture,shots:clips.map(clip=>({id:clip.id,expectedSeconds:clip.seconds,
      actualSeconds:Number(clip.probe.format.duration),frames:Number(videoStream(clip.probe).nb_frames),
      inputVideo:{codec:videoStream(clip.probe).codec_name,pixelFormat:videoStream(clip.probe).pix_fmt,
        width:videoStream(clip.probe).width,height:videoStream(clip.probe).height,fps:videoStream(clip.probe).r_frame_rate},
      file:pathRecord(clip.path),sha256:clip.sha256,captureManifest:pathRecord(clip.manifestPath),
      captureManifestSha256:sha256(clip.manifestPath),sourceHash:clip.manifest.sourceHash,
      revision:clip.manifest.revision,helpers:clip.manifest.helpers||null,...evidencePurpose(clip.shot)}))},
  audioCapture:{manifest:pathRecord(audioManifestPath),manifestSha256:sha256(audioManifestPath),
    file:pathRecord(audioPath),sha256:audioHash,actualSeconds:Number(audioProbe.format.duration),
    sourceHash:audioManifest.sourceHash,revision:audioManifest.revision,helpers:audioManifest.helpers||null,
    disclosure:'Actual procedural Saltstead band, recorded separately. It is continuous score, not synchronized cannon, impact, sea or interface effects.'},
  edit:{file:'saltstead-skills-demo.mp4',sha256:sha256(masterPath),durationSeconds:Number(masterProbe.format.duration),
    video:'H.264, yuv420p, 1920x1080, 30 fps',audio:'AAC, 48 kHz, stereo; gain 3.0 (+9.54 dB); 1.5 s fade in and out',
    audioBasis:'The raw band measured -30.4 dBFS mean and -15.5 dBFS peak before editing. Gain 3.0 targets an anticipated peak near -6 dBFS. This is a level measurement, not a listening verdict.',
    order:SHOTS.map(([id,seconds])=>({id,seconds})),transitions:'Straight cuts'},
  staging:'Each shot starts from a disclosed staged setup and then uses real game updates and consequences. The montage is not one continuous earned voyage.',
  recordingControls:{common:['Isolated guest browser; no owner profile or save.','Captain and ship names, brig hull and ten-hand company arranged for presentation; the larger hull was not earned.','Sea position, checked course, daylight and clear weather forced for repeatable framing.','Persistence, ambient encounters, adaptive quality and procedural band disabled during picture capture.','Cinematic camera used for exterior shots; it is not the ordinary player camera.'],
    shots:{
      '01-underway':'Brig with ten hands at 23.5 N, 83 W; course forced toward 23.8 N, 83.5 W; stores set to food 15, water 15 and repair 24.',
      '02-cabin':'Same arranged brig and course; captain placed below near the chart station with the interior camera aimed for a clear view.',
      '03-watch':'Same arranged passage; hull 65%, rig 55%, two tired and one wounded hand, repair stores 24.',
      '04-provisions':'Original chosen home berth restored; gold set to 200; food and water begin at 15, while repair stores are already full at 24. The next-leg purchase increases food and water only.',
      '05-broadside':'Brig with eight hands at 20 N, 40 W; both hulls hove to at arranged range and bearing under fixed daylight/weather; opponent movement paused. Gunnery and damage remain live.',
      '06-command':'Original chosen pirate home and actual career requirements shown; the brig remains an unearned recording fixture. This is an orientation shot, not a demonstrated consequence.',
      '07-horizon':'Arranged brig, checked course, daylight/weather and exterior cinematic camera reused for the closing orientation shot.'}},
  clarification:'The raw 04-provisions capture caption mentions repair stores, but the desk covers that caption for the entire take and repair is already full. The visible transaction buys food and water; this edit makes no repair-purchase claim.',
  performance:'Footage was captured as deterministic offline frames. It does not demonstrate real-time browser performance.',
  reviewStatus:'Stream metadata checked by this editor. The editor has not watched motion, listened to sound or performed the final full decode.'
};
writeFileSync(join(editDir,'edit-manifest.json'),JSON.stringify(editManifest,null,2));
writeFileSync(join(editDir,'index.html'),indexHtml(audioManifestPath));
console.log(JSON.stringify({output:masterPath,editDir,duration:TOTAL,inspection:join(editDir,'inspection.json')},null,2));

function fail(message){throw new Error(message);}
function directory(path,label){if(!existsSync(path)||!statSync(path).isDirectory())fail(`Missing ${label}: ${path}`);}
function file(path,label){if(!existsSync(path)||!statSync(path).isFile())fail(`Missing ${label}: ${path}`);}
function jsonFile(path,label){file(path,label);try{return JSON.parse(readFileSync(path,'utf8'));}catch(error){fail(`Invalid ${label}: ${error.message}`);}}
function replacementMap(raw){
  if(!raw)return {};
  let parsed;try{parsed=JSON.parse(raw);}catch(error){fail(`Invalid replacement-map JSON: ${error.message}`);}
  if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')fail('Replacement map must be a JSON object.');
  const allowed=new Set(SHOTS.map(([id])=>id)),result={};
  for(const [id,path]of Object.entries(parsed)){
    if(!allowed.has(id)||typeof path!=='string'||!path.trim())fail(`Invalid replacement entry: ${id}`);
    result[id]=resolve(path);
  }
  return result;
}
function validateVideoManifest(manifest){
  if(manifest.mode!=='capture'||manifest.pass!==true)fail('Video manifest must be a passing capture run.');
  if(!/^[a-f0-9]{64}$/i.test(manifest.sourceHash||''))fail('Video manifest has no valid sourceHash.');
  if(!Array.isArray(manifest.shots)||manifest.shots.length!==SHOTS.length)fail('Video manifest must contain seven demonstrated shots.');
  manifest.shots.forEach((shot,index)=>{
    const [id,seconds]=SHOTS[index];
    if(shot.id!==id||shot.seconds!==seconds||shot.frames!==seconds*30||shot.pass!==true)
      fail(`Video manifest does not demonstrate exact shot ${id}.`);
    const checks=Array.isArray(shot.checks)?shot.checks:[];
    const demonstrated=checks.length>0&&checks.every(check=>Array.isArray(check)&&check[1]===true);
    if(index<5&&!demonstrated)fail(`Video manifest has no passing consequence evidence for ${id}.`);
  });
}
function validateReplacementManifest(manifest,shot,id,seconds,sourceHash){
  if(manifest.mode!=='capture'||manifest.pass!==true||manifest.sourceHash!==sourceHash)
    fail(`${id} replacement must be a passing capture run from the same game sourceHash.`);
  if(!shot||shot.seconds!==seconds||shot.frames!==seconds*30||shot.pass!==true)
    fail(`${id} replacement manifest does not contain the exact passing shot.`);
  const checks=Array.isArray(shot.checks)?shot.checks:[];
  if(id!=='06-command'&&(!checks.length||!checks.every(check=>Array.isArray(check)&&check[1]===true)))
    fail(`${id} replacement has no passing consequence evidence.`);
  if(id==='06-command'&&(shot.purpose!=='orientation'||shot.consequenceAssessed!==false
    ||!checks.length||!checks.every(check=>Array.isArray(check)&&check[1]===true)))
    fail('06-command replacement must carry a passing visible-state check and remain explicitly orientation-only.');
}
function validateAudioManifest(manifest,sourceHash){
  if(manifest.mode!=='audio'||manifest.pass!==true||manifest.sourceHash!==sourceHash)
    fail('Audio manifest must be a passing separate run from the same sourceHash.');
  if(!manifest.audioResult||Number(manifest.audioResult.seconds)<TOTAL)fail(`Audio capture must request at least ${TOTAL} seconds.`);
}
function concatEscape(path){return resolve(path).replaceAll('\\','/').replaceAll("'","'\\''");}
function sha256(path){return createHash('sha256').update(readFileSync(path)).digest('hex');}
function pathRecord(path){return relative(ROOT,path).replaceAll('\\','/');}
async function command(bin,args,timeout){
  try{return await runFile(bin,args,{windowsHide:true,timeout,maxBuffer:16*1024*1024,encoding:'utf8'});}
  catch(error){fail(`${bin} failed: ${(error.stderr||error.message).trim()}`);}
}
async function version(bin){const {stdout}=await command(bin,['-version'],30000);return stdout.split(/\r?\n/,1)[0];}
async function probe(path){
  const {stdout}=await command('ffprobe',['-v','error','-show_entries',
    'format=duration,size,format_name:stream=index,codec_type,codec_name,pix_fmt,width,height,r_frame_rate,avg_frame_rate,nb_frames,sample_rate,channels,channel_layout',
    '-of','json',path],30000);
  try{return JSON.parse(stdout);}catch(error){fail(`Invalid ffprobe JSON for ${path}: ${error.message}`);}
}
function videoStream(probeResult){return probeResult.streams?.find(stream=>stream.codec_type==='video');}
function audioStream(probeResult){return probeResult.streams?.find(stream=>stream.codec_type==='audio');}
function close(actual,wanted,tolerance=.04){return Number.isFinite(actual)&&Math.abs(actual-wanted)<=tolerance;}
function validateClip(clip){
  const stream=videoStream(clip.probe),aud=audioStream(clip.probe);
  if(!stream||aud||stream.codec_name!=='h264'||!['yuv420p','yuvj420p'].includes(stream.pix_fmt)||stream.width!==1920||stream.height!==1080
    ||stream.r_frame_rate!=='30/1'||Number(stream.nb_frames)!==clip.seconds*30
    ||!close(Number(clip.probe.format.duration),clip.seconds))fail(`Invalid exact take: ${clip.path}`);
}
function validateAudio(result){
  const stream=audioStream(result);
  if(!stream||videoStream(result)||Number(result.format.duration)<TOTAL-.04||Number(stream.channels)!==2)
    fail(`Game band must be audio-only, stereo and at least ${TOTAL} seconds.`);
}
function validateMaster(result){
  const video=videoStream(result),audio=audioStream(result);
  if(!video||!audio||video.codec_name!=='h264'||video.pix_fmt!=='yuv420p'||video.width!==1920||video.height!==1080
    ||video.r_frame_rate!=='30/1'||Number(video.nb_frames)!==TOTAL*30||audio.codec_name!=='aac'
    ||Number(audio.sample_rate)!==48000||Number(audio.channels)!==2||!close(Number(result.format.duration),TOTAL,.08))
    fail('Edited master does not meet the required 56-second video/audio contract.');
}
function evidencePurpose(shot){
  const checks=Array.isArray(shot?.checks)?shot.checks:[];
  const demonstrated=checks.length>0&&checks.every(check=>Array.isArray(check)&&check[1]===true);
  const orientation=shot?.purpose==='orientation'||shot?.consequenceAssessed===false;
  return demonstrated&&!orientation?{purpose:'action-and-consequence',demonstratedConsequence:true,checks}
    :{purpose:'orientation',demonstratedConsequence:false,checks};
}
function href(from,to){return encodeURI(relative(from,to).replaceAll('\\','/'));}
function indexHtml(audioManifest){
  const source=resolve('scripts/capture-skill-demo.mjs'),scenes=resolve('scripts/skill-demo-scenes.mjs');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Saltstead skills demo</title><style>
  :root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#071116;color:#ebdfc2;font:16px/1.55 system-ui,sans-serif}main{max-width:1240px;margin:auto;padding:32px}h1{font:42px Georgia,serif;letter-spacing:.04em;margin:.15em 0}h2{font:25px Georgia,serif;color:#dfbd75}p{max-width:78ch}.kicker{color:#d7b36b;letter-spacing:.22em;font-size:12px}.notice{margin:18px 0;padding:12px 16px;background:#d7b36b;color:#071116;font-weight:700}video,.sheet{display:block;width:100%;background:#020708;border:1px solid #7d6741;box-shadow:0 18px 60px #0008}section{margin:30px 0;padding:22px;background:#10232a;border-left:3px solid #b99554}a{color:#f0ca7d}.links{display:flex;flex-wrap:wrap;gap:14px}.links a{padding:8px 11px;background:#18323a;border:1px solid #52666a;text-decoration:none}@media(max-width:600px){main{padding:18px}h1{font-size:31px}section{padding:16px}}
  </style><main><div class="kicker">SALTSTEAD · SEPTEMBER 2026</div><h1>A captain’s work at sea</h1><p>Seven short scenes from the current game build: a real course, the captain’s cabin, competing work aboard, provisions, a broadside, faction command and the open horizon.</p><div class="notice">Staged-start gameplay montage · larger hull, starting state, locations and cameras arranged for filming</div>
  <video controls playsinline preload="metadata" poster="poster.jpg" src="saltstead-skills-demo.mp4"></video>
  <section><h2>What this film shows</h2><p>Each scene begins from a disclosed staged setup. The action shots then run the game’s actual updates and consequences; the command and horizon shots orient the viewer without claiming a completed action. The scenes form a montage rather than one continuously earned voyage. The provisions scene buys food and water; repair stores were already full. The procedural ship’s band was recorded separately and runs as a continuous score; it is not synchronized combat or interface sound.</p><p>The picture was captured frame by frame for a stable export. It does not measure live browser performance. Stream checks are recorded below; motion, appearance and audible quality still require human review, and this page does not claim they have been watched or heard.</p></section>
  <img class="sheet" src="contact-sheet.jpg" alt="Contact sheet from the seven-shot Saltstead gameplay film">
  <section><h2>Source and evidence</h2><div class="links"><a href="saltstead-skills-demo.mp4">Download MP4</a><a href="edit-manifest.json">Edit manifest</a><a href="inspection.json">Stream inspection</a><a href="${href(editDir,videoManifestPath)}">Video capture manifest</a><a href="${href(editDir,audioManifest)}">Audio capture manifest</a><a href="${href(editDir,source)}">Capture source</a><a href="${href(editDir,scenes)}">Scene source</a></div></section></main></html>`;
}
