#!/usr/bin/env node
// Optional, local regression check against the two private pilot recordings.
// The input videos are never downloaded. Phrase labels are not read here.
'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {analyse}=require('./analyse');
async function verify(input){
  if(!input) throw Error('node scripts/verify.js PATH_TO_PRIVATE_CASES');
  for(const name of ['first','second']){
    const dir=path.resolve(input,name);
    const {edge,mode,review,frames}=JSON.parse(fs.readFileSync(path.join(dir,'calibration.json'),'utf8'));
    const session=await analyse({input:path.join(dir,'recording.mp4'),edge,mode,level:5,mirror:false});
    const actual=session.events.filter(e=>e.status==='candidate');
    if(session.frames.length!==frames)throw Error(name+': unexpected frame count');
    if(actual.length!==review.length) throw Error(name+': expected '+review.length+' candidates, found '+actual.length);
    const drift=actual.map((e,i)=>{
      const [frame,hand]=review[i];
      if(hand!==e.hand)throw Error(name+': different thumb at '+frame);
      return Math.abs(e.frame-frame);
    });
    console.log(name+' · '+frames+' frames · '+actual.length+' candidates · max shift '+Math.max(...drift)+' frame(s)');
    if(Math.max(...drift)>1)throw Error(name+': movement timing shifted by more than one frame');
  }
}
verify(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
