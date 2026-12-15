'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createTracker,pose,point,edgeOf}=require('../src/tracker');
const {findEvents,detect,keyBand,region,toCSV,editDistance,validateTrace}=require('../src/analysis');
const {options}=require('../scripts/analyse');
const legacy=require('../reference/tips');

function frames(right,left=[]){
  const hand=(h,tip)=>h==null?null:{x:200+tip,y:100,height:h,depth:2,tip};
  return right.map((h,i)=>({edge:[60,100,300,100],time:i/24,R:hand(h,-30),L:hand(left[i],60)}));
}
const series=[80,80,80,69,54,50,53,68,80,80,80];
test('valley timing follows source timestamps and uses one-based frames',()=>{
  const f=frames(series);
  const d=findEvents(f,{fps:24});
  assert.equal(d.length,1);assert.equal(d[0].frame,6);assert.equal(d[0].hand,'R');
  assert.equal(d[0].t,5/24);assert.equal(d[0].status,'candidate');
  assert.ok(d[0].score>26);
});
test('paired movement and hover remain available for manual review',()=>{
  const both=findEvents(frames(series,series));
  assert.deepEqual(both.map(d=>d.status),['paired','paired']);
  const f=frames(series);for(const x of f)x.R.depth=6;
  assert.equal(findEvents(f)[0].status,'hover');
  assert.equal(findEvents(f,{mode:'tops'})[0].status,'candidate');
});
test('flat, interrupted or one-direction movement is not counted as a dip',()=>{
  for(const s of [[3,3,3,3],[80,66,50,40,35,30],[70,65,60,null,45,40,30],[80,80,79,80,80]])
    assert.deepEqual(findEvents(frames(s)),[]);
  assert.deepEqual(detect([]),[]);
});
test('coordinate conventions are reversible for tilted and reversed edges',()=>{
  const p=pose([300,117,60,100]);
  assert.deepEqual(edgeOf(p),[60,100,300,117]);
  assert.deepEqual(point(p,0,0),[180,108.5]);
  assert.throws(()=>pose([1,2,2,5]));
});
test('QWERTY hints come from columns alone',()=>{
  assert.equal(region(-60),'Right outer');assert.equal(region(0),'Centre');
  assert.ok(keyBand(-67).startsWith('O'));assert.ok(keyBand(48).startsWith('E'));
});
test('edit distance includes case, spaces and Unicode code points',()=>{
  assert.equal(editDistance('ab','a b'),1);assert.equal(editDistance('Test','test'),1);
  assert.equal(editDistance('','👋'),1);assert.equal(editDistance('',''),0);
});
test('session format and CSV preserve timing, reject bad coordinates',()=>{
  const session={format:'thumbtrace-1',frames:frames(series),fps:24,mode:'tips'};
  assert.equal(validateTrace(session),session);
  assert.match(toCSV(findEvents(session.frames)),/6,0.20833[0-9]+,R,candidate/);
  session.frames[1].time=-1;assert.throws(()=>validateTrace(session));
  session.frames[1].time=.04;session.frames[2].R.height=Infinity;assert.throws(()=>validateTrace(session));
});
test('CLI options validate mode, filenames and user-supplied numbers',()=>{
  const opts=options(['clip with spaces.mp4','--edge','23,5,80,6','--mode','tops','--mirror']);
  assert.equal(opts.mirror,true);assert.equal(opts.mode,'tops');assert.deepEqual(opts.edge,[23,5,80,6]);
  assert.throws(()=>options(['clip.mp4','--level','NaN','--edge','1,2,3,4']));
  assert.throws(()=>options(['clip.mp4','--mode','wrong']));
});
function picture(dy=0){
  const width=400,height=235,data=new Uint8Array(width*height*4);
  function rect(x0,y0,w,h,colour){
    for(let x=x0;x<x0+w;x++)for(let y=y0;y<y0+h;y++)data.set([...colour,255],((y+dy)*width+x)*4);
  }
  rect(80,150,240,30,[130,132,128]);rect(136,162,24,8,[15,15,15]);
  rect(80,84,95,66,[230,130,83]);rect(240,65,90,73,[220,145,92]);
  return {width,height,data};
}
test('track translates with the case while preserving thumb-relative heights',()=>{
  const track=createTracker([80,150,320,150]);
  const a=track(picture(),0), b=track(picture(7),.04);
  assert.equal(a.R.height,66);assert.equal(a.L.height,85);
  assert.ok(Math.abs(b.edge[1]-157)<=1);
  assert.ok(Math.abs(b.R.height-a.R.height)<=1);
  assert.equal(a.R.depth,2);assert.equal(a.L.depth,13);
  const mirrored=createTracker([80,150,320,150],{mirror:true})(picture(),0);
  assert.equal(mirrored.R.height,a.L.height);assert.equal(mirrored.R.tip,-a.L.tip);
});
test('unseen thumbs are missing values in both contour implementations',()=>{
  const img=picture();img.data.fill(0);
  const f=createTracker([80,150,320,150])(img,0);
  assert.equal(f.L,null);assert.equal(f.R,null);
  const result=legacy(new Uint8Array(352*196*3),{cx:168,cy:382,slope:-.03,intercept:11});
  assert.deepEqual(result.right,{});assert.deepEqual(result.left,{});
});
test('rejects a corrupt calibration before a review is replaced',()=>{
  const session={format:'thumbtrace-1',frames:frames(series),fps:24,mode:'tips'};
  session.frames[0].edge=[0,0,0,0];
  assert.throws(()=>validateTrace(session),/phone edge/);
});
