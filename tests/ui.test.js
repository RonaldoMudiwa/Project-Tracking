'use strict';
// Exercise the offline controller without a DOM dependency. This verifies
// state changes, not CSS, browser media seeking or pointer placement.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const noOp=()=>{};
class Element{
  constructor(){this.children=[];this.classList={toggle:noOp};this.width=1120;this.height=478;
    this.value='';this.dataset={};this.textContent='';this.style={};this.clientHeight=240;this.scrollTop=0;}
  getContext(){return new Proxy({
    drawImage:(...args)=>{this.lastDraw=args;},
    getImageData:(x,y,width,height)=>({width,height,data:new Uint8Array(width*height*4)})
  },{get:(o,k)=>o[k]??noOp});}
  toDataURL(){return 'data:image/jpeg;base64,';}
  load(){}
  removeAttribute(){}
  addEventListener(key,handler){this[key]=handler;}
  removeEventListener(key){delete this[key];}
  set src(v){this.loadeddata?.();}
  set currentTime(v){this.secs=v;this.seeked?.();}
  get currentTime(){return this.secs||0;}
  insertRow(){const row=new Element();this.children.push(row);return row;}
  insertCell(){return this.insertRow();}
  append(node){this.children.push(node);}
  setAttribute(key,v){this[key]=v;}
  replaceChildren(){this.children=[];}
  getBoundingClientRect(){return {top:0,left:0,width:1120,height:478};}
  closest(){return this;}
  click(){this.onclick?.();}
}
function app(){
  const nodes={},downloads=[],canvases=[];
  const html=read('index.html');
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    assert.equal(nodes[id],undefined,'duplicate id '+id);
    nodes[id]=new Element();
  }
  const sandbox={document:{createElement:tag=>{const el=new Element();if(tag==='canvas')canvases.push(el);return el;},getElementById:id=>{
    assert.ok(nodes[id],'missing element '+id);return nodes[id];
  },addEventListener:noOp},Blob,URL:{createObjectURL:blob=>downloads.push(blob),revokeObjectURL:noOp},
    Image:class {set src(_){this.onload?.();}},setTimeout:noOp,clearTimeout:noOp,setInterval:noOp,clearInterval:noOp};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  for(const [,script] of html.matchAll(/<script src="([^"]+)"/g))vm.runInContext(read(script),sandbox);
  return {nodes,downloads,canvases};
}
test('offline controls seek, mark and export, keeping typed text private',async()=>{
  const {nodes:n,downloads}=app();
  assert.equal(n.total.textContent,9);assert.equal(n.count.textContent,'Frame 36 of 126');
  n.next.click();assert.equal(n.count.textContent,'Frame 37 of 126');
  n.addL.click();assert.equal(n.total.textContent,10);
  n.addL.click();assert.equal(n.total.textContent,10);
  n.guess.value='exclusive guess';n.truth.value='exclusive correction';n.truth.oninput();
  assert.match(n.match.textContent,/10 included dips/);
  n.save.click();n.csv.click();
  const text=await downloads[0].text();
  assert.ok(!text.includes('exclusive'));assert.equal(JSON.parse(text).review.length,10);
  const csv=await downloads[1].text();
  assert.equal(csv.trim().split('\r\n').length,11);
  n.demo.click();assert.equal(n.total.textContent,9);
  await n.json.onchange({target:{files:[{size:text.length,text:async()=>text,name:'reloaded'}]}});
  assert.equal(n.title.textContent,'reloaded');assert.equal(n.total.textContent,10);
  assert.equal(n.match.textContent,'');assert.equal(n.prev.disabled,true);
  assert.equal(n.guess.value,'');assert.equal(n.truth.value,'');
});
test('bad sessions do not displace an open review',async()=>{
  const {nodes:n}=app();
  await n.json.onchange({target:{files:[{size:2,text:async()=>'{}',name:'bad'}]}});
  assert.match(n.notice.textContent,/Invalid/);assert.equal(n.title.textContent,'Motion review');
});
test('high-resolution inputs use the same downscaled dimensions for calibration and sampling',async()=>{
  const {nodes:n,canvases}=app();
  Object.assign(n.video,{duration:.2,videoWidth:1280,videoHeight:960,readyState:4});
  await n.media.onchange({target:{files:[{name:'simulated.mp4'}]}});
  assert.equal(n.screen.width,960);assert.equal(n.screen.height,720);
  n.screen.onclick({clientX:420,clientY:250});
  n.screen.onclick({clientX:650,clientY:251});
  assert.equal(n.analyse.disabled,false);
  n.fps.value='30';n.mode.value='tips';
  await n.analyse.onclick();
  assert.deepEqual(canvases[0].lastDraw.slice(1),[0,0,960,720]);
  assert.equal(n.count.textContent,'Sample 1 of 6');
  assert.equal(n.total.textContent,0);
  assert.match(n.notice.textContent,/lost/);
});
