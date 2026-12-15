// Both the offline page and the Node CLI call the same functions.
// Camera coordinates: x right, y down. Phone coordinates: u right, h up.
// A unit is 1/240 of the width of the near edge of the phone.
(function (root) {
  'use strict';
  const WIDTH = 240;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function pose(edge) {
    if (!Array.isArray(edge) || edge.length !== 4 || !edge.every(Number.isFinite))
      throw Error('Mark the two ends of the near edge of the phone.');
    let [x1,y1,x2,y2] = edge;
    if (x2 < x1) [x1,y1,x2,y2] = [x2,y2,x1,y1];
    if (x2-x1 < 30 || Math.abs(y2-y1) > (x2-x1)*0.55)
      throw Error('Choose a wider, nearly horizontal phone edge.');
    const a = (x2-x1)/WIDTH, b = (y2-y1)/WIDTH;
    return {x:(x1+x2)/2, y:(y1+y2)/2, a, b, scale:Math.hypot(a,b)};
  }
  const point = (p,u,h) => [p.x+p.a*u+p.b*h, p.y+p.b*u-p.a*h];
  const edgeOf = p => [...point(p,-120,0), ...point(p,120,0)].map(n=>+n.toFixed(2));
  function validate(img) {
    if (!img || !Number.isInteger(img.width) || !Number.isInteger(img.height)
        || img.data?.length !== img.width*img.height*4) throw Error('Expected RGBA pixels.');
  }
  // Lock to the phone case, not the thumbs. Sample the first frame only for
  // the template, then search around the previous pose to limit drift.
  function template(img, p) {
    const {data,width,height} = img;
    const samples=[];
    for (const h of [-2,-6,-12,-18,-24,-29,-33]) {
      for (let u=-120;u<=120;u+=4) {
        const [x,y]=point(p,u,h).map(Math.round);
        if(x<0 || x>=width || y<0 || y>=height) continue;
        const i=(y*width+x)*4;
        samples.push([u,h,(data[i]+2*data[i+1]+data[i+2])/4]);
      }
    }
    if(samples.length<145) throw Error('Keep the phone case inside the picture.');
    return samples;
  }

  function follow(img, prev, samples) {
    const {width,height,data}=img;
    const scale=prev.scale;
    const baseAngle=Math.atan2(prev.b,prev.a);
    function cost(p,step) {
      let err=0, count=0;
      for(let k=0;k<samples.length;k+=step) {
        const [u,h,v]=samples[k];
        const x=Math.round(p.x+p.a*u+p.b*h);
        const y=Math.round(p.y+p.b*u-p.a*h);
        count++;
        if (x<0||y<0||x>=width||y>=height) {err+=60;continue;}
        const i=(y*width+x)*4;
        const lum=(data[i]+2*data[i+1]+data[i+2])/4;
        err+=Math.min(Math.abs(v-lum),60);
      }
      return err/count;
    }
    function search(seed,radius,step,angles,stride) {
      let best=Infinity, result;
      for(const da of angles) {
        const angle=seed.angle+da;
        if(Math.abs(Math.tan(angle))>.55) continue;
        const a=scale*Math.cos(angle), b=scale*Math.sin(angle);
        for(let dy=-radius;dy<=radius;dy+=step) {
          for(let dx=-radius;dx<=radius;dx+=step) {
            const x=seed.x+dx*scale, y=seed.y+dy*scale;
            const p={x,y,a,b,scale,angle};
            const err=cost(p,stride);
            const score=err+0.085*Math.abs(x-prev.x)/scale+0.018*Math.abs(y-prev.y)/scale
                         +2*Math.abs(angle-baseAngle);
            if(score<best){best=score;result={...p,error:err};}
          }
        }
      }
      return result;
    }
    const coarse=search({...prev,angle:baseAngle},12,4,[-.055,0,.055],4);
    const fine=search(coarse,3,1,[-.028,-.014,0,.014,.028],2);
    return search(fine,.5,.5,[-.006,0,.006],1);
  }

  // Visible warm-coloured contours. These thresholds are lighting dependent.
  // Empty columns remain empty, so a missing hand cannot create a zero dip.
  function contours(img,p,{minRed=115,minGreen=55,warmth=40,mode='tips'}={}) {
    const {data,width,height}=img;
    const low=new Int16Array(321).fill(120);
    const high=new Int16Array(321).fill(-1);
    for(let u=-160;u<=160;u++){
      const x0=p.x+p.a*u, y0=p.y+p.b*u;
      for(let h=2;h<109;h++){
        const x=Math.round(x0+p.b*h),y=Math.round(y0-p.a*h);
        if(x<0||y<0||x>=width||y>=height) continue;
        const idx=4*(y*width+x);
        if(data[idx]>minRed && data[idx+1]>=minGreen && data[idx]-data[idx+2]>warmth){
          if(low[u+160]===120) low[u+160]=h;
          high[u+160]=h;
        }
      }
    }
    let gap=0, best=-Infinity;
    for(let u=-44;u<=44;u++){
      let score=-Math.abs(u)*1.5;
      for(let k=u-2;k<=u+2;k++) score+=Math.min(98,low[k+160]);
      if(score>best){best=score;gap=u;}
    }
    function side(d){
      let edge=null,peak=0,apex=0,area=0;
      const band=[];
      const limit=mode==='tops'?154:137;
      for(let u=gap;Math.abs(u)<limit;u+=d){
        const k=u+160;
        if(high[k]-low[k]<2 || low[k]>=76) continue;
        // Ignore isolated bright specks such as zipper teeth in the background.
        if(high[k+d]-low[k+d]<2 || high[k+2*d]-low[k+2*d]<2) continue;
        if(edge===null) edge=u;
        if(Math.abs(u-edge)<26) band.push(low[k]);
        if(high[k]>peak){peak=high[k];apex=u;}
        area+=high[k]-low[k];
      }
      if(edge===null||area<85||band.length<4) return null;
      const front=band.sort((a,b)=>a-b).slice(0,5);
      const depth=front.reduce((a,b)=>a+b,0)/front.length;
      const tip=edge+15*d;
      const [x,y]=mode==='tops'?point(p,apex,peak):point(p,tip,depth);
      return {x:+x.toFixed(1),y:+y.toFixed(1),height:peak,depth:+depth.toFixed(1),tip};
    }
    return [side(-1),side(1)];
  }

  function createTracker(edge,options={}) {
    let p=pose(edge), samples=null, size=null;
    return function track(img,time) {
      validate(img);
      if(!samples){
        if(edge.some((n,i)=>n<0||n>=(i%2?img.height:img.width))) throw Error('Phone edge outside picture.');
        samples=template(img,p);
        size=[img.width,img.height];
      } else {
        if(size[0]!==img.width||size[1]!==img.height) throw Error('Frame size changed.');
        p=follow(img,p,samples);
      }
      const error=+(p.error||0).toFixed(2);
      const [a,b]=error>30?[null,null]:contours(img,p,options);
      const [R,L]=options.mirror?[b,a]:[a,b];
      if(options.mirror) for(const hand of [L,R]) if(hand) hand.tip=-hand.tip;
      return {time:+time.toFixed(6),edge:edgeOf(p),error,R,L};
    };
  }
  const api={pose,point,edgeOf,createTracker,contours};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.ThumbTracker=api;
})(globalThis);
