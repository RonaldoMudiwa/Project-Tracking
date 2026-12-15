#!/usr/bin/env node
// Rebuild the two original, self-contained controls from private local data.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
function replay(folder,type,dest){
  if(!['first','second'].includes(type)) throw Error('Use first or second.');
  const first=type==='first';
  const measurements=JSON.parse(fs.readFileSync(path.join(folder,first?'tracking.json':'coords.json'),'utf8'));
  const points=first?measurements.points:measurements;
  if(!Array.isArray(points)||points.length!==(first?182:154))throw Error('Wrong set of frames.');
  const frames=points.map((_,i)=>fs.readFileSync(path.join(folder,'frame'+String(i+1).padStart(3,'0')+'.webp')).toString('base64'));
  const source=fs.readFileSync(path.join(__dirname,'../reference',type+'.fragment'),'utf8');
  const html=source.replace('__FRAME_IMAGES__',JSON.stringify(frames))
    .replace('__FRAME_NUMBERS__',JSON.stringify(points).replaceAll('<','\\u003c'))
    .replace('<i data-lucide="chevron-left" aria-hidden="true"></i>','&#8592;')
    .replace('<i data-lucide="chevron-right" aria-hidden="true"></i>','&#8594;');
  const shell=fs.readFileSync(path.join(__dirname,'../reference/replay-shell.html'),'utf8');
  fs.writeFileSync(dest,shell.replace('<!-- REPLAY -->',()=>html),{flag:'wx'});
}
if(require.main===module){
  if(process.argv.length!==5){console.error('node scripts/replay.js first|second FRAME_DIRECTORY OUTPUT.html');process.exitCode=1;}
  else replay(process.argv[3],process.argv[2],process.argv[4]);
}
module.exports=replay;
