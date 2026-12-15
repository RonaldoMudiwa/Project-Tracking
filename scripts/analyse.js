#!/usr/bin/env node
'use strict';
// Decode each frame once. Never invoke a shell with a filename supplied by a user.
const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const {createTracker}=require('../src/tracker');
const {findEvents,toCSV,validateTrace}=require('../src/analysis');

const help='node scripts/analyse.js INPUT --edge x1,y1,x2,y2 [--mode tips|tops] [--mirror] [--level 5] [--out private/run-01]';
function options(args){
  const [input,...rest]=args, opts={mode:'tips',mirror:false,level:5,out:'private/run-01'};
  for(let i=0;i<rest.length;i++){
    const key=rest[i];
    if(key==='--mirror') opts.mirror=true;
    else if(['--edge','--mode','--out','--level'].includes(key)&&i+1<rest.length)
      opts[key.slice(2)]=rest[++i];
    else throw Error(help);
  }
  if(!input||!opts.edge||!['tips','tops'].includes(opts.mode))throw Error(help);
  opts.edge=opts.edge.split(',').map(n=>n.trim()===''?NaN:Number(n));
  opts.level=Number(opts.level);
  if(!(opts.level>0&&opts.level<=100)) throw Error('Level must be between 0 and 100, excluding 0.');
  return {...opts,input:path.resolve(input)};
}
function inspect(file){
  const proc=spawnSync('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-select_streams','v:0',
    '-show_entries','stream=width,height,avg_frame_rate:stream_side_data=rotation:frame=best_effort_timestamp_time',
    '-of','json',file],{encoding:'utf8',maxBuffer:32*1024*1024});
  if(proc.error)throw Error('Install FFmpeg and ffprobe, then try again. '+proc.error.message);
  if(proc.status)throw Error(proc.stderr||'Could not read the recording.');
  const meta=JSON.parse(proc.stdout);
  const s=meta.streams?.[0];
  if(!s||!meta.frames?.length) throw Error('No frames found.');
  const rotated=Math.abs(Number(s.side_data_list?.find(x=>x.rotation!=null)?.rotation||0))%180===90;
  const [width,height]=rotated?[s.height,s.width]:[s.width,s.height];
  const [n,d]=s.avg_frame_rate.split('/').map(Number);
  const fps=n/d;
  if(!(fps>=1&&fps<=240)||width*height>34000000||meta.frames.length>50000)
    throw Error('Use a short recording at 1–240 fps, up to 50,000 frames and 34 MP.');
  const times=meta.frames.map(f=>Number(f.best_effort_timestamp_time));
  if(!times.every(Number.isFinite)) throw Error('The recording has missing timestamps. Remux it first.');
  return {width,height,fps,times:times.map(t=>t-times[0])};
}
async function analyse(opts){
  const {width,height,fps,times}=inspect(opts.input);
  const tracker=createTracker(opts.edge,opts);
  const child=spawn('ffmpeg',['-nostdin','-v','error','-protocol_whitelist','file,pipe','-i',opts.input,
    '-map','0:v:0','-an','-sn','-dn','-fps_mode','passthrough','-pix_fmt','rgba','-f','rawvideo','pipe:1'],
    {stdio:['ignore','pipe','inherit']});
  const ended=once(child,'close').catch(error=>[error.message]);
  const data=Buffer.alloc(width*height*4);
  const frames=[];
  let filled=0;
  try{
    for await(const chunk of child.stdout){
      for(let offset=0;offset<chunk.length;){
        const amount=Math.min(data.length-filled,chunk.length-offset);
        chunk.copy(data,filled,offset,offset+amount);
        offset+=amount;filled+=amount;
        if(filled===data.length){
          if(frames.length>=times.length)throw Error('Decoded extra frames. Check the recording geometry.');
          frames.push(tracker({width,height,data},times[frames.length]));
          filled=0;
        }
      }
    }
    const [status]=await ended;
    if(status!==0||filled||frames.length!==times.length)
      throw Error('FFmpeg output incomplete. Decoded '+frames.length+' of '+times.length+' frames.');
  }finally{if(child.exitCode===null)child.kill();}
  const session=validateTrace({format:'thumbtrace-1',source:'ffmpeg',width,height,fps,mode:opts.mode,mirror:opts.mirror,
    level:opts.level,frames});
  session.events=findEvents(frames,session);
  return session;
}
async function main(args){
  if(args.includes('--help')){console.log(help);return;}
  const opts=options(args);
  if(!fs.statSync(opts.input).isFile()) throw Error('Expected a local video file.');
  const json=opts.out+'.trace.json', csv=opts.out+'.csv';
  if(fs.existsSync(json)||fs.existsSync(csv))throw Error('Output already exists. Choose another --out name.');
  const session=await analyse(opts);
  fs.mkdirSync(path.dirname(json),{recursive:true});
  fs.writeFileSync(json,JSON.stringify(session)+'\n',{flag:'wx'});
  fs.writeFileSync(csv,toCSV(session.events),{flag:'wx'});
  const n=session.events.filter(e=>e.status==='candidate').length;
  console.log(session.frames.length+' frames, '+n+' candidate dips, '+(session.events.length-n)+' flagged for review.');
  console.log(json+'\n'+csv);
}
if(require.main===module)main(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
module.exports={analyse,options};
