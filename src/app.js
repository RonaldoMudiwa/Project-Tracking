'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const A=window.ThumbAnalysis, T=window.ThumbTracker;
  const video=$('video'), screen=$('screen'), ctx=screen.getContext('2d');
  const sampler=document.createElement('canvas');
  const raw=sampler.getContext('2d',{willReadFrequently:true});
  const photo=document.createElement('canvas');
  photo.width=640;photo.height=274;
  const colours={R:'#6de8cc',L:'#ffb374'};
  let session,events=[],frames=[],photos=[],index=0,timer,edge=[],url=null,setting=false,busy=false,run=0;
  function note(message=''){$('notice').textContent=message;$('notice').hidden=!message;}
  function stop(){clearInterval(timer);timer=null;$('play').textContent='Play';}
  const time=t=>t.toFixed(3)+' s';
  function demo(){
    const pulses={R:[11,35,49,78,101],L:[23,61,90,113]};
    const demoFrames=Array.from({length:126},(_,i)=>{
      const f={time:+(i/30).toFixed(6),edge:[80,164,320,164],error:0};
      for(const key of ['R','L']){
        const dir=key==='R'?-1:1;
        const distance=Math.min(...pulses[key].map(n=>Math.abs(i-n)));
        const depth=+(2+40*(1-Math.exp(-distance*distance/15))).toFixed(2);
        const tip=Math.round(dir*(46+26*Math.sin(i/9+dir)));
        f[key]={height:depth+49,depth,tip,x:200+tip,y:164-depth};
      }
      return f;
    });
    load({format:'thumbtrace-1',frames:demoFrames,fps:30,source:'demo',mode:'tips',level:5,mirror:false},
         'Motion review','Synthetic example',[],35);
  }

  function load(s,title,kind,pics=[],start=0){
    A.validateTrace(s);
    stop();session=s;frames=s.frames;photos=pics;
    const level=Number.isFinite(s.level)&&s.level>0&&s.level<=100?s.level:5;
    events=A.findEvents(frames,{mode:s.mode,fps:s.fps,level}).map(e=>({...e,keep:e.status==='candidate'}));
    if(Array.isArray(s.review)){
      for(const r of s.review.slice(0,frames.length*2)){
        if(!r||!['R','L'].includes(r.hand)||!Number.isInteger(r.frame)||r.frame<1||r.frame>frames.length)continue;
        const event=events.find(e=>e.hand===r.hand&&e.frame===r.frame);
        if(event)event.keep=Boolean(r.keep);
        else if(r.manual)mark(r.hand,r.frame,Boolean(r.keep));
      }
    }
    $('title').textContent=title;
    $('kind').textContent=kind;
    $('viewtitle').textContent=photos.length?'Recorded frames':'Thumb positions';
    $('guess').value=$('truth').value='';
    $('position').max=frames.length;
    $('end').textContent=time(frames.at(-1).time);
    $('rate').textContent=+s.fps.toFixed(2);
    displaySetup(false);note();buildTable();seek(start);
    const dropped=frames.filter(f=>!f.L&&!f.R).length;
    if(dropped>frames.length*.15)note('Both thumbs were lost in '+dropped+' samples. Check the edge and lighting before using these results.');
  }

  function marker(x,y,hand){
    ctx.save();ctx.translate(x,y);
    ctx.strokeStyle='#09151e';ctx.fillStyle=colours[hand];ctx.lineWidth=3;
    ctx.beginPath();
    if(hand==='R')ctx.arc(0,0,11,0,2*Math.PI);else ctx.rect(-10,-10,20,20);
    ctx.fill();ctx.stroke();ctx.restore();
  }
  function crop(f){
    const p=T.pose(f.edge);
    const w=400*p.scale,h=w*screen.height/screen.width;
    return {x:p.x-w/2,y:p.y-h*.70,w,h};
  }
  function drawStage(){
    const f=frames[index],w=screen.width,h=screen.height;
    const box=crop(f);
    const X=x=>(x-box.x)/box.w*w,Y=y=>(y-box.y)/box.h*h;
    const [x1,y1,x2,y2]=f.edge;
    const overlay=()=>{
      ctx.beginPath();ctx.strokeStyle='#e1f2ff';ctx.lineWidth=2;
      ctx.moveTo(X(x1),Y(y1));ctx.lineTo(X(x2),Y(y2));ctx.stroke();
      for(const k of ['R','L'])if(f[k])marker(X(f[k].x),Y(f[k].y),k);
    };
    if(photos.length){
      const img=new Image(),n=index,oldSession=session;
      img.onload=()=>{if(index===n&&oldSession===session&&!setting){
        ctx.drawImage(img,0,0,w,h);overlay();
      }};
      img.src=photos[n];
      return;
    }
    ctx.fillStyle='#0b1219';ctx.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=32)for(let y=0;y<h;y+=32){
      ctx.fillStyle='#22303a';ctx.fillRect(x,y,2,2);
    }
    ctx.save();ctx.translate(w/2,h*.7);ctx.rotate(Math.atan2(y2-y1,x2-x1));
    ctx.fillStyle='#27333e';ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-w*.3,0,.6*w,79,18);else ctx.rect(-w*.3,0,.6*w,79);
    ctx.fill();
    ctx.fillStyle='#0e161e';ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-30,34,60,12,5);else ctx.rect(-30,34,60,12);
    ctx.fill();ctx.restore();
    for(const k of ['R','L']){
      if(!f[k])continue;
      const x=X(f[k].x),y=Y(f[k].y),sign=k==='R'?-1:1;
      ctx.save();ctx.translate(x,y);
      ctx.strokeStyle=colours[k];ctx.globalAlpha=.32;ctx.lineWidth=2.5;ctx.setLineDash([6,8]);
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,Y(y1+(f[k].x-x1)*(y2-y1)/(x2-x1))-y);ctx.stroke();
      ctx.setLineDash([]);ctx.globalAlpha=1;
      ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(sign*58,-127,sign*199,-148,sign*420,12);
      ctx.lineCap='round';ctx.lineWidth=95;ctx.globalAlpha=.14;ctx.stroke();
      ctx.lineWidth=2;ctx.globalAlpha=.7;ctx.stroke();ctx.restore();
      for(let a=Math.max(1,index-20);a<=index;a++){
        const v=frames[a-1][k],u=frames[a][k];if(!v||!u) continue;
        const b=crop(frames[a-1]),c=crop(frames[a]);
        ctx.strokeStyle=colours[k];ctx.lineWidth=4;ctx.globalAlpha=1-(index-a)/21;
        ctx.beginPath();ctx.moveTo((v.x-b.x)/b.w*w,(v.y-b.y)/b.h*h);
        ctx.lineTo((u.x-c.x)/c.w*w,(u.y-c.y)/c.h*h);ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    overlay();
  }
  function graph(){
    const canvas=$('chart'),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const tx=f=>f.time/Math.max(frames.at(-1).time,.0001)*(w-8)+4;
    g.clearRect(0,0,w,h);g.strokeStyle='#26313a';g.lineWidth=1;
    for(let y=20;y<h;y+=40){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
    for(const k of ['R','L']){
      g.beginPath();g.strokeStyle=colours[k];g.lineWidth=3.5;
      let connected=false;
      for(const f of frames){
        if(!f[k]){connected=false;continue;}
        const x=tx(f),y=h-8-(h-16)*f[k].height/110;
        if(connected)g.lineTo(x,y);else g.moveTo(x,y);
        connected=true;
      }
      g.stroke();
    }
    for(const e of events.filter(e=>e.keep)){
      g.fillStyle=colours[e.hand];g.fillRect(tx(frames[e.frame-1])-2,h-9,4,9);
    }
    g.fillStyle='#f4fff7';g.fillRect(tx(frames[index])-1.5,0,3,h);
  }
  function seek(n){
    index=Math.min(frames.length-1,Math.max(0,n));
    const f=frames[index];
    $('count').textContent=(session.source==='browser'?'Sample ':'Frame ')+(index+1)+' of '+frames.length;
    $('clock').textContent=time(f.time);
    $('position').value=index+1;
    $('prev').disabled=index===0;$('next').disabled=index===frames.length-1;
    const active=[];
    for(const row of $('events').children){
      const selected=Number(row.dataset.frame)===index+1;
      row.classList.toggle('active',selected);
      if(selected)active.push(row);
    }
    if(active.length){
      const box=$('events').closest('.list'),row=active[0];
      const offset=row.getBoundingClientRect().top-box.getBoundingClientRect().top;
      if(offset<38||offset>box.clientHeight-45)box.scrollTop+=offset-box.clientHeight*.5;
    }
    const hit=events.find(e=>e.frame===index+1);
    const label={paired:'Both thumbs dipped. Check for phone tilt.',hover:'Possible hover. The tip stayed above the edge.',
      manual:'Manually marked movement.',candidate:'Possible tap.'};
    $('focus').textContent=hit?label[hit.status]+(session.mode==='tips'&&Number.isFinite(hit.tip)?
        ' Approximate QWERTY column · '+A.keyBand(hit.tip):''):
        'Select a dip or step through the frames to mark a movement.';
    drawStage();graph();
  }
  function score(){
    $('match').textContent='';
    const truth=$('truth').value,guess=$('guess').value;
    if(!truth.length)return;
    const n=Array.from(truth).length;
    $('match').textContent=n+' characters including spaces · '+events.filter(e=>e.keep).length+
      ' included dips'+(guess?' · '+A.editDistance(guess,truth)+' edits from the confirmed phrase':'');
  }
  function updateTotals(){
    const n=events.filter(e=>e.keep).length;
    $('total').textContent=n;$('flagged').textContent=events.length-n;
    $('tally').textContent=events.length+' movements';
    score();
  }
  function buildTable(){
    const table=$('events');table.replaceChildren();
    events.sort((a,b)=>a.frame-b.frame);
    for(const e of events){
      const row=table.insertRow();row.dataset.frame=e.frame;
      row.classList.toggle('excluded',!e.keep);
      const name=e.hand==='R'?'Right':'Left';
      const input=document.createElement('input');input.type='checkbox';input.checked=e.keep;
      input.setAttribute('aria-label','Include '+name+' at frame '+e.frame);
      input.onchange=()=>{e.keep=input.checked;row.classList.toggle('excluded',!e.keep);updateTotals();};
      row.insertCell().append(input);
      const jump=document.createElement('button');jump.textContent=e.frame;
      jump.setAttribute('aria-label','Frame '+e.frame+' at '+time(e.t));
      row.insertCell().append(jump);
      const cell=row.insertCell();cell.textContent=name;cell.className=name.toLowerCase();
      row.insertCell().textContent=e.status==='hover'?'Hover?':e.status==='paired'?'Paired':e.status==='manual'?'Manual':
        session.mode==='tops'?'Obscured':A.region(e.tip);
      row.onclick=()=>{stop();seek(e.frame-1);};
    }
    $('empty').hidden=events.length>0;updateTotals();
  }
  function mark(hand,frame=index+1,keep=true){
    const item=events.find(e=>e.frame===frame&&e.hand===hand);
    if(item){item.keep=keep;return;}
    const f=frames[frame-1];
    events.push({hand,frame,t:f.time,status:'manual',tip:f[hand]?.tip??null,
      start:frame,end:frame,low:f[hand]?.height??null,score:null,keep});
  }

  // Calibration and camera decoding. Native seeks sample a declared time grid.
  // The FFmpeg path in scripts/analyse.js is the exact-frame option.
  function displaySetup(on){
    setting=on;
    for(const id of ['controls','results','compare','exports','legend'])$(id).hidden=on;
    $('setup').hidden=!on;screen.classList.toggle('setting',on);
    if(!on){screen.width=1120;screen.height=478;}
  }
  function release(){
    if(url){video.removeAttribute('src');video.load();URL.revokeObjectURL(url);url=null;}
  }
  function firstFrame(){
    ctx.drawImage(video,0,0,screen.width,screen.height);
    if(edge.length===4){
      ctx.strokeStyle='#c6f789';ctx.lineWidth=3;ctx.beginPath();
      ctx.moveTo(edge[0],edge[1]);ctx.lineTo(edge[2],edge[3]);ctx.stroke();
    }
    for(let i=0;i<edge.length;i+=2){
      ctx.fillStyle='#c6f789';ctx.beginPath();ctx.arc(edge[i],edge[i+1],6,0,Math.PI*2);ctx.fill();
    }
    $('edgeText').textContent=edge.length?'Edge · '+edge.join(', '):'No points selected';
    $('analyse').disabled=edge.length!==4;
  }
  function onceMedia(event){
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(fail,12000);
      function clear(){clearTimeout(timeout);video.removeEventListener(event,ok);video.removeEventListener('error',fail);}
      function ok(){clear();resolve();}
      function fail(){clear();reject(Error('Video could not be decoded. Try an H.264 MP4 file or the FFmpeg command.'));}
      video.addEventListener(event,ok);video.addEventListener('error',fail);
    });
  }
  function lock(on){
    busy=on;
    for(const id of ['demo','open','load','reset','mode','fps','mirror','analyse'])$(id).disabled=on;
    $('progress').hidden=!on;
  }
  async function prepare(file){
    stop();release();note();
    const token=++run;
    url=URL.createObjectURL(file);
    const ready=onceMedia('loadeddata');video.src=url;
    try{
      await ready;if(token!==run)return;
      if(!Number.isFinite(video.duration)||!video.videoWidth||!video.videoHeight)throw Error('Could not read the video duration.');
      const scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
      displaySetup(true);
      screen.width=sampler.width=Math.round(video.videoWidth*scale);
      screen.height=sampler.height=Math.round(video.videoHeight*scale);
      $('kind').textContent='Local recording · '+time(video.duration);
      $('title').textContent=file.name;$('viewtitle').textContent='First frame';
      $('status').textContent='Use your own practice clips. The browser samples at the selected rate. Use the CLI for exact frame times.';
      edge=[];firstFrame();
    }catch(err){if(token===run){release();if(setting)demo();note(err.message);}}
  }
  screen.onclick=e=>{
    if(!setting||busy)return;
    const rect=screen.getBoundingClientRect();
    const scale=Math.min(rect.width/screen.width,rect.height/screen.height);
    const x=(e.clientX-rect.left-rect.width/2)/scale+screen.width/2;
    const y=(e.clientY-rect.top-rect.height/2)/scale+screen.height/2;
    if(x<0||y<0||x>=screen.width||y>=screen.height)return;
    if(edge.length===4)edge=[];
    edge.push(Math.floor(x),Math.floor(y));firstFrame();
  };
  $('reset').onclick=()=>{edge=[];firstFrame();note();};
  $('cancel').onclick=()=>{run++;release();lock(false);demo();};
  async function goTo(t){
    if(Math.abs(video.currentTime-t)<.00001 && video.readyState>=2)return;
    const ready=onceMedia('seeked');video.currentTime=t;await ready;
  }
  $('analyse').onclick=async()=>{
    const token=++run;note();
    const fps=Number($('fps').value),mode=$('mode').value,mirror=$('mirror').checked;
    const count=Math.round(video.duration*fps);
    if(count<4||count>1800){note('Use 4–1,800 samples in the browser. Use the CLI for longer recordings.');return;}
    const width=sampler.width,height=sampler.height;
    const s={format:'thumbtrace-1',source:'browser',fps,mode,mirror,level:5,width,height,frames:[]};
    const pics=[];
    try{
      const track=T.createTracker(edge,s);lock(true);$('progress').value=0;
      for(let i=0;i<count;i++){
        await goTo(Math.min((i+.25)/fps,video.duration-.001));
        if(token!==run)return;
        raw.drawImage(video,0,0,width,height);
        const f=track(raw.getImageData(0,0,width,height),i/fps);
        s.frames.push(f);
        const p=T.pose(f.edge),w=p.scale*400,h=w*478/1120;
        const g=photo.getContext('2d');g.fillStyle='#0b1015';g.fillRect(0,0,640,274);
        g.drawImage(sampler,p.x-w/2,p.y-h*.7,w,h,0,0,640,274);
        pics.push(photo.toDataURL('image/jpeg',.87));
        if(i%3===0||i===count-1){
          $('progress').value=(i+1)/count;
          $('status').textContent='Sampling '+(i+1)+' of '+count;
          ctx.drawImage(video,0,0,width,height);
        }
      }
      const name=$('title').textContent;
      release();lock(false);load(s,name,'Browser samples · '+(mirror?'mirrored':'unmirrored'),pics);
    }catch(err){
      if(token!==run)return;
      try{await goTo(0);}catch{/* keep original decoding error */}
      if(token!==run)return;
      lock(false);firstFrame();note(err.message);$('status').textContent='Check your points or choose a different recording.';
    }
  };
  function download(name,body,type){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  $('save').onclick=()=>{
    const {fps,mode,source,width,height,mirror,level}=session;
    const review=events.map(e=>({frame:e.frame,hand:e.hand,keep:e.keep,manual:e.status==='manual'}));
    download('session.trace.json',JSON.stringify({format:'thumbtrace-1',fps,mode,source,width,height,
      mirror,level,frames,review})+'\n','application/json');
  };
  $('csv').onclick=()=>download('included.csv',A.toCSV(events.filter(e=>e.keep)),'text/csv');
  $('open').onclick=()=>$('json').click();
  $('json').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>30*1024*1024)throw Error('Trace exceeds 30 MB.');
      const s=A.validateTrace(JSON.parse(await file.text()));
      run++;release();load(s,file.name,'Saved measurements · diagram');
    }catch(err){note(err.message);}
  };
  $('load').onclick=()=>$('media').click();
  $('media').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)return prepare(file);};
  $('demo').onclick=()=>{run++;release();demo();};
  $('prev').onclick=()=>{stop();seek(index-1);};
  $('next').onclick=()=>{stop();seek(index+1);};
  $('position').oninput=e=>{stop();seek(e.target.valueAsNumber-1);};
  $('chart').onclick=e=>{
    stop();const box=$('chart').getBoundingClientRect();
    const t=frames.at(-1).time*(e.clientX-box.left)/box.width;
    const next=frames.findIndex(f=>f.time>=t);
    seek(next<0?frames.length-1:next);
  };
  $('play').onclick=()=>{
    if(timer){stop();return;}
    if(index===frames.length-1)seek(0);
    $('play').textContent='Pause';
    const start=performance.now(),t=frames[index].time;
    timer=setInterval(()=>{
      const now=t+(performance.now()-start)/1000;
      let i=index;
      while(i+1<frames.length&&frames[i+1].time<=now)i++;
      if(i!==index)seek(i);
      if(index>=frames.length-1)stop();
    },16);
  };
  for(const k of ['R','L'])$('add'+k).onclick=()=>{stop();mark(k);buildTable();seek(index);};
  $('truth').oninput=$('guess').oninput=score;
  document.addEventListener('keydown',e=>{
    if(setting||e.target.closest('input,textarea,button,select')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stop();seek(index+(e.key==='ArrowRight'?1:-1));}
  });
  demo();
})();
