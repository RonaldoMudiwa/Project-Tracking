(function(root){
  'use strict';

  // TT-01: score detected tap times against reference tap times.
  //
  // matchTaps(referenceMs, detectedMs, toleranceMs = 67)
  //
  // Finds an order-preserving, one-to-one matching in which every pair differs
  // by at most toleranceMs. Among all such matchings it chooses, in order:
  //   1. the most matched pairs;
  //   2. then the smallest total absolute time difference;
  //   3. then (tie rule) the lexicographically smallest list of pairs, compared
  //      by referenceIndex and then detectedIndex: the earliest reference tap
  //      that can be matched is matched, to the earliest detection that keeps
  //      1 and 2 optimal.
  //
  // Order-preserving means that if reference a < b are matched to detections
  // c and d, then c < d. Pairs can never cross, so one physical tap can never
  // be counted twice and one detection can never explain two taps.
  //
  // Dynamic programming over suffixes: O(n*m) time and memory for the optimum,
  // where n and m are the reference and detected counts. Rebuilding the
  // tie-ruled pairs costs at most O(n*m*min(n,m)). A 30-tap practice clip
  // needs about 1,000 table cells and well under a millisecond.

  const EPS=1e-9;

  function checkTimes(name,values){
    if(!Array.isArray(values))throw new TypeError(name+' must be an array of milliseconds.');
    for(let i=0;i<values.length;i++){
      const v=values[i];
      if(typeof v!=='number'||!Number.isFinite(v))throw new TypeError(name+'['+i+'] must be a finite number.');
      if(v<0)throw new RangeError(name+'['+i+'] must not be negative.');
      if(i&&v<values[i-1])throw new RangeError(name+' must be in nondecreasing order (index '+i+').');
    }
  }

  function sameCost(a,b){return Math.abs(a-b)<=EPS*Math.max(1,Math.abs(a),Math.abs(b));}

  // Is (count1,cost1) strictly better than (count2,cost2)?
  function better(count1,cost1,count2,cost2){
    if(count1!==count2)return count1>count2;
    return cost1<cost2&&!sameCost(cost1,cost2);
  }

  function ratio(num,den){return den===0?null:num/den;}

  function matchTaps(referenceMs,detectedMs,toleranceMs=67){
    checkTimes('referenceMs',referenceMs);
    checkTimes('detectedMs',detectedMs);
    if(typeof toleranceMs!=='number'||!Number.isFinite(toleranceMs))throw new TypeError('toleranceMs must be a finite number.');
    if(toleranceMs<0)throw new RangeError('toleranceMs must not be negative.');

    const ref=referenceMs.slice(),det=detectedMs.slice();
    const n=ref.length,m=det.length,w=m+1;
    // Suffix tables: best result using ref[i..] and det[j..].
    const count=new Int32Array((n+1)*w);
    const cost=new Float64Array((n+1)*w);
    const within=(i,j)=>Math.abs(det[j]-ref[i])<=toleranceMs;

    for(let i=n-1;i>=0;i--){
      for(let j=m-1;j>=0;j--){
        const k=i*w+j;
        // Skip the detection, then skip the reference tap.
        let bc=count[k+1],bs=cost[k+1];
        const rc=count[k+w],rs=cost[k+w];
        if(better(rc,rs,bc,bs)){bc=rc;bs=rs;}
        if(within(i,j)){
          const mc=count[k+w+1]+1,ms=cost[k+w+1]+Math.abs(det[j]-ref[i]);
          if(better(mc,ms,bc,bs)){bc=mc;bs=ms;}
        }
        count[k]=bc;cost[k]=bs;
      }
    }

    // Rebuild the pairs one at a time. At each step take the smallest
    // (referenceIndex, detectedIndex) that still allows an optimal result.
    // This yields the lexicographically smallest pair list: the tie rule.
    const pairs=[];
    let i=0,j=0;
    while(count[i*w+j]>0){
      const needC=count[i*w+j],needS=cost[i*w+j];
      let found=false;
      for(let a=i;a<n&&!found;a++){
        for(let b=j;b<m;b++){
          if(!within(a,b))continue;
          const d=Math.abs(det[b]-ref[a]),k=(a+1)*w+b+1;
          if(count[k]+1===needC&&sameCost(cost[k]+d,needS)){
            pairs.push({referenceIndex:a,detectedIndex:b,deltaMs:det[b]-ref[a]});
            i=a+1;j=b+1;found=true;break;
          }
        }
      }
      if(!found)throw new Error('Internal error: matching could not be rebuilt.');
    }

    const usedRef=new Set(pairs.map(p=>p.referenceIndex));
    const usedDet=new Set(pairs.map(p=>p.detectedIndex));
    const missedIndices=ref.map((_,x)=>x).filter(x=>!usedRef.has(x));
    const extraIndices=det.map((_,x)=>x).filter(x=>!usedDet.has(x));
    const tp=pairs.length,fp=extraIndices.length,fn=missedIndices.length;
    return {
      toleranceMs,pairs,missedIndices,extraIndices,tp,fp,fn,
      precision:ratio(tp,tp+fp),
      recall:ratio(tp,tp+fn),
      f1:ratio(2*tp,2*tp+fp+fn),
    };
  }

  const api={matchTaps};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ThumbMetrics=api;
})(globalThis);
