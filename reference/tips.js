// The contour scan from the second experiment, reformatted as a module.
// Input is 352 x 196 RGB, cropped at (36, 250) in the 512 x 910 picture.
// It needs the old per-frame phone pose. The portable replacement in
// src/tracker.js uses a line on the case instead of the notch locator.
'use strict';
function extract(data,phone,threshold=40){
  const {cx,cy,slope,intercept}=phone;
  const c=1/Math.hypot(1,slope),s=c*slope;
  const top=cy+intercept-27.3;
  const skin=(x,y)=>{
    const a=Math.round(cx+c*(x+45)+s*y), b=Math.round(top+s*(x+45)-c*y);
    const i=3*((b-250)*352+a-36);
    return a>=36 && a<388 && b>=250 && b<446 &&
      data[i]>165 && data[i+1]>=86 && data[i]-data[i+2]>threshold;
  };
  const low=[];
  let gap=null;
  for(let x=-70;x<=70;x++){
    let hmin=null;
    for(let y=2;y<98;y++)if(skin(x,y)&&hmin===null)hmin=y;
    low.push(hmin);
  }
  let score=-1e3;
  for(let x=-44;x<=44;x++){
    const nearby=low.slice(x+68,x+73).map(v=>v??98);
    const value=nearby.reduce((a,b)=>a+b,0)-Math.abs(x)*1.5;
    if(value>score){score=value;gap=x;}
  }
  const result={gap};
  for(const d of [-1,1]){
    const surface=[];
    let endPt=null,endY=null,height=0,xPeak=null;
    for(let x=gap;Math.abs(x)<137;x+=d){
      let ymin=null,ymax=null;
      for(let y=2;y<108;y++){
        if(skin(x,y)){
          if(ymin===null)ymin=y;
          ymax=y;
        }
      }
      if(ymin!=null&&ymax-ymin>1&&ymin<76){
        if(endPt===null){endPt=x;endY=ymin;}
        if(Math.abs(x-endPt)<26)surface.push([ymin,x]);
      }
      if(ymax!==null&&height<ymax){height=ymax;xPeak=x;}
    }
    surface.sort((a,b)=>a[0]-b[0]);
    if(!surface.length){result[d<0?'right':'left']={};continue;}
    const bottom=surface.slice(0,5);
    const minY=bottom.reduce((a,b)=>a+b[0],0)/bottom.length;
    const lowRange=surface.filter(item=>item[0]<=minY+2);
    const xBottom=lowRange.reduce((a,b)=>a+b[1],0)/lowRange.length;
    const estX=endPt+15*d;
    const pt=(x,y)=>[Math.round(cx+c*(x+45)+s*y),Math.round(top+s*(x+45)-c*y)];
    result[d<0?'right':'left']={edge:endPt,edgeY:endY,tip:estX,depth:+minY.toFixed(2),
      bottomX:+xBottom.toFixed(1),height,xPeak,pt:pt(estX,minY)};
  }
  return result;
}
module.exports=extract;
