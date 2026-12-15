(function(root){
  'use strict';

  // The original moving-average valley detector. h=0 means the left thumb.
  // Preserve one-based frame numbers so the results line up with the replays.
  function detect(features,{band=1,level=5,span=10,kernel=[1,2,1]}={}){
    const dips=[];
    for(let h=0;h<2;h++){
      const series=features.map(f=>f[band][h].h);
      const half=Math.floor(kernel.length/2);
      const smoothed=series.map((v,i)=>{
        if(v==null)return null;
        let total=0,denom=0;
        for(let j=0;j<kernel.length;j++){
          const x=series[i+j-half];
          if(x!=null){total+=kernel[j]*x;denom+=kernel[j];}
        }
        return total/denom;
      });
      for(let i=1;i<smoothed.length-1;i++){
        const mid=smoothed[i];
        if(mid==null||smoothed[i-1]==null||smoothed[i+1]==null||
           mid>=smoothed[i-1]||mid>smoothed[i+1]) continue;
        let a=i,b=i;
        for(let j=i-1;j>=Math.max(0,i-span);j--){
          if(smoothed[j]==null||smoothed[j]<mid)break;
          if(smoothed[j]>smoothed[a])a=j;
        }
        for(let j=i+1;j<=Math.min(smoothed.length-1,i+span);j++){
          if(smoothed[j]==null||smoothed[j]<mid)break;
          if(smoothed[j]>smoothed[b])b=j;
        }
        const drop=smoothed[a]-mid, rise=smoothed[b]-mid, prominence=Math.min(drop,rise);
        if(prominence>=level)dips.push({hand:h?'R':'L',frame:i+1,t:+(i/30).toFixed(3),
          start:a+1,end:b+1,low:+mid.toFixed(1),down:+drop.toFixed(1),
          up:+rise.toFixed(1),score:+prominence.toFixed(1)});
      }
    }
    return dips.sort((a,b)=>a.frame-b.frame);
  }

  function findEvents(frames, {mode='tips',fps=30,level=5,span,near=3.2}={}) {
    const features=frames.map(f=>[['L','R'].map(key=>({h:f[key]?.height??null}))]);
    const window=span??Math.max(3,Math.round((mode==='tops'?10:7)*fps/30));
    const dips=detect(features,{band:0,level,span:window});
    return dips.map(d=>{
      const f=frames[d.frame-1];
      const neighbours=frames.slice(Math.max(0,d.frame-2),d.frame+1);
      const close=neighbours.some(n=>n[d.hand] && n[d.hand].depth<=near);
      const both=dips.some(other=>d.hand!==other.hand&&Math.abs(other.frame-d.frame)<=1);
      const status=both?'paired':mode!=='tops'&&!close?'hover':'candidate';
      return {...d,t:f.time,tip:f[d.hand].tip,status};
    });
  }

  // Describe the lateral position only. No row or spacebar can be observed.
  function region(tip) {
    const side = tip>0?'Left':'Right';
    return Math.abs(tip)<17?'Centre':side+(Math.abs(tip)>47?' outer':' inner');
  }
  function keyBand(tip) {
    // Unmirrored image coordinates run in the opposite direction to the typist.
    const centre = 4.5-tip/19.2;
    return ['qwertyuiop','asdfghjkl','zxcvbnm'].map((row,i)=>{
      const offset=[0,.5,1.5][i];
      const idx=Math.round(centre-offset);
      return idx>=0&&idx<row.length?row[idx].toUpperCase():'';
    }).filter(Boolean).join(' / ') || 'Edge';
  }
  function editDistance(guess,truth){
    const a=Array.from(guess), b=Array.from(truth);
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=0;i<a.length;i++){
      const next=[i+1];
      for(let j=0;j<b.length;j++)next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+(a[i]===b[j]?0:1)));
      row=next;
    }
    return row[b.length];
  }

  function toCSV(events){
    const columns=['frame','t','hand','status','tip','low','score','start','end'];
    return [columns.join(','),...events.map(d=>columns.map(k=>d[k]).join(','))].join('\r\n')+'\r\n';
  }
  // Interchange a data-only session between CLI and browser. Never execute
  // markup or accept a video path from a loaded session.
  function validateTrace(o){
    if(!o || o.format!=='thumbtrace-1'||!Array.isArray(o.frames)||!o.frames.length||
       o.frames.length>50000||!['tips','tops'].includes(o.mode)||
       !(Number.isFinite(o.fps)&&o.fps>=1&&o.fps<=240)) throw Error('Invalid ThumbTrace session.');
    let last=-1;
    for(const f of o.frames){
      if(!f || !Number.isFinite(f.time)||f.time<0||f.time<last|| !Array.isArray(f.edge)||
        f.edge.length!==4||!f.edge.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6))
        throw Error('Invalid frame in session.');
      for(const k of ['R','L'])if(f[k]!==null&&(!f[k]||
        !['x','y','tip','height','depth'].every(p=>Number.isFinite(f[k][p])&&Math.abs(f[k][p])<1e6)))
        throw Error('Invalid thumb coordinates.');
      const dx=Math.abs(f.edge[2]-f.edge[0]),dy=Math.abs(f.edge[3]-f.edge[1]);
      if(dx<30||dy>dx*.55)throw Error('Invalid phone edge in session.');
      last=f.time;
    }
    return o;
  }
  const api={detect,findEvents,region,keyBand,editDistance,toCSV,validateTrace};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ThumbAnalysis=api;
})(globalThis);
