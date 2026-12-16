'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {matchTaps}=require('../src/metrics');

const pairsOf=r=>r.pairs.map(p=>[p.referenceIndex,p.detectedIndex,p.deltaMs]);

test('TT-01 fixture: three close matches with signed deltas', () => {
  const r=matchTaps([100,300,500],[101,299,504]);
  assert.deepEqual(pairsOf(r),[[0,0,1],[1,1,-1],[2,2,4]]);
  assert.deepEqual([r.tp,r.fp,r.fn],[3,0,0]);
  assert.deepEqual(r.missedIndices,[]);
  assert.deepEqual(r.extraIndices,[]);
  assert.equal(r.precision,1);assert.equal(r.recall,1);assert.equal(r.f1,1);
});

test('TT-01 fixture: one extra and one missed', () => {
  const r=matchTaps([100,300,500],[103,170,505]);
  assert.deepEqual(pairsOf(r),[[0,0,3],[2,2,5]]);
  assert.deepEqual(r.extraIndices,[1]);
  assert.deepEqual(r.missedIndices,[1]);
  assert.equal(r.precision,2/3);assert.equal(r.recall,2/3);assert.equal(r.f1,2/3);
});

test('TT-01 fixture: the closer of two detections wins', () => {
  const r=matchTaps([100],[90,105]);
  assert.deepEqual(pairsOf(r),[[0,1,5]]);
  assert.deepEqual(r.extraIndices,[0]);
});

test('TT-01 fixture: maximise matches before minimising error', () => {
  // Nearest-first would pair 100 with 110 and leave 150 unmatched.
  const r=matchTaps([100,150],[40,110]);
  assert.deepEqual(pairsOf(r),[[0,0,-60],[1,1,-40]]);
  assert.equal(r.tp,2);
});

test('TT-01 fixture: exactly at the tolerance is accepted', () => {
  assert.equal(matchTaps([100],[167]).tp,1);
});

test('TT-01 fixture: just beyond the tolerance is rejected', () => {
  const r=matchTaps([100],[168]);
  assert.deepEqual([r.tp,r.fp,r.fn],[0,1,1]);
  assert.equal(r.precision,0);assert.equal(r.recall,0);assert.equal(r.f1,0);
});

test('TT-01 fixture: no events leaves every rate undefined', () => {
  const r=matchTaps([],[]);
  assert.deepEqual([r.tp,r.fp,r.fn],[0,0,0]);
  assert.equal(r.precision,null);assert.equal(r.recall,null);assert.equal(r.f1,null);
});

test('TT-01 fixture: one missed tap and no detections', () => {
  const r=matchTaps([100],[]);
  assert.deepEqual(r.missedIndices,[0]);
  assert.equal(r.precision,null);assert.equal(r.recall,0);assert.equal(r.f1,0);
});

test('TT-01 fixture: one extra detection and no taps', () => {
  const r=matchTaps([],[100]);
  assert.deepEqual(r.extraIndices,[0]);
  assert.equal(r.precision,0);assert.equal(r.recall,null);assert.equal(r.f1,0);
});

test('TT-01 fixture: equal timestamps are separate events at zero tolerance', () => {
  const r=matchTaps([100,100],[100,100],0);
  assert.deepEqual(pairsOf(r),[[0,0,0],[1,1,0]]);
});

test('one detection cannot explain two taps, and pairs never cross', () => {
  const r=matchTaps([100,110],[105]);
  assert.equal(r.tp,1);assert.equal(r.fn,1);
  const s=matchTaps([100,200],[210,90]
    .sort((a,b)=>a-b));
  for(let k=1;k<s.pairs.length;k++){
    assert.ok(s.pairs[k].referenceIndex>s.pairs[k-1].referenceIndex);
    assert.ok(s.pairs[k].detectedIndex>s.pairs[k-1].detectedIndex);
  }
});

test('equal-cost ties use the documented rule: earliest pair first', () => {
  // 90 and 110 are both 10 ms from 100.
  assert.deepEqual(pairsOf(matchTaps([100],[90,110])),[[0,0,-10]]);
  // 150 is 50 ms from both reference taps.
  const r=matchTaps([100,200],[150]);
  assert.deepEqual(pairsOf(r),[[0,0,50]]);
  assert.deepEqual(r.missedIndices,[1]);
  // Deterministic across repeated calls.
  assert.deepEqual(matchTaps([100,200],[150]),r);
});

test('invalid inputs are rejected', () => {
  assert.throws(()=>matchTaps([300,100],[]),RangeError);
  assert.throws(()=>matchTaps([],[5,4]),RangeError);
  assert.throws(()=>matchTaps([-1],[]),RangeError);
  assert.throws(()=>matchTaps([NaN],[]),TypeError);
  assert.throws(()=>matchTaps([],[Infinity]),TypeError);
  assert.throws(()=>matchTaps(['100'],[]),TypeError);
  assert.throws(()=>matchTaps(null,[]),TypeError);
  assert.throws(()=>matchTaps([],[],-1),RangeError);
  assert.throws(()=>matchTaps([],[],NaN),TypeError);
  assert.doesNotThrow(()=>matchTaps([],[],0));
});

test('inputs are not modified', () => {
  const ref=Object.freeze([100,300,500]),det=Object.freeze([103,170,505]);
  matchTaps(ref,det);
  const a=[100,150],b=[40,110];
  matchTaps(a,b);
  assert.deepEqual(a,[100,150]);assert.deepEqual(b,[40,110]);
});

// Independent check: enumerate every order-preserving matching of short
// sequences and confirm count, cost and the tie rule.
function bruteForce(ref,det,tol){
  let best=null;
  const visit=(i,j,pairs,cost)=>{
    const cand={pairs:pairs.slice(),cost};
    if(!best||cand.pairs.length>best.pairs.length||
      (cand.pairs.length===best.pairs.length&&(cost<best.cost-1e-9||
        (Math.abs(cost-best.cost)<=1e-9&&lexLess(cand.pairs,best.pairs)))))best=cand;
    for(let a=i;a<ref.length;a++)for(let b=j;b<det.length;b++){
      if(Math.abs(det[b]-ref[a])<=tol){
        pairs.push([a,b]);visit(a+1,b+1,pairs,cost+Math.abs(det[b]-ref[a]));pairs.pop();
      }
    }
  };
  visit(0,0,[],0);
  return best;
}
function lexLess(p,q){
  for(let k=0;k<Math.min(p.length,q.length);k++){
    if(p[k][0]!==q[k][0])return p[k][0]<q[k][0];
    if(p[k][1]!==q[k][1])return p[k][1]<q[k][1];
  }
  return p.length<q.length;
}

test('matches an exhaustive search on 3,000 short random sequences', () => {
  let seed=12345;
  const rand=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  const series=()=>Array.from({length:Math.floor(rand()*6)},()=>Math.floor(rand()*40)*10).sort((a,b)=>a-b);
  for(let t=0;t<3000;t++){
    const ref=series(),det=series(),tol=[0,33,67,100][t%4];
    const got=matchTaps(ref,det,tol),want=bruteForce(ref,det,tol);
    assert.equal(got.tp,want.pairs.length,JSON.stringify({ref,det,tol}));
    const cost=got.pairs.reduce((s,p)=>s+Math.abs(p.deltaMs),0);
    assert.ok(Math.abs(cost-want.cost)<=1e-9,JSON.stringify({ref,det,tol}));
    assert.deepEqual(got.pairs.map(p=>[p.referenceIndex,p.detectedIndex]),want.pairs,JSON.stringify({ref,det,tol}));
    assert.equal(got.tp+got.fn,ref.length);assert.equal(got.tp+got.fp,det.length);
  }
});

test('the scorer runs in a browser global without Node modules', () => {
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const ctx={};ctx.globalThis=ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/metrics.js'),'utf8'),ctx);
  assert.equal(typeof ctx.ThumbMetrics.matchTaps,'function');
  assert.equal(ctx.ThumbMetrics.matchTaps([100],[101]).tp,1);
});

test('tolerance sensitivity at 33, 67 and 100 ms is reported per call', () => {
  const ref=[100,300,500],det=[140,360,590];
  assert.deepEqual([33,67,100].map(t=>matchTaps(ref,det,t).tp),[0,2,3]);
  assert.equal(matchTaps(ref,det,33).toleranceMs,33);
});
