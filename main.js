'use strict';

const $=s=>document.querySelector(s), by=id=>document.getElementById(id);
const v=by("video"),menu=by("menu"),bar=by("bar"),screenEl=by("screen"),poster=by("poster");
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v)),pad=n=>String(n).padStart(2,'0');
const stamp=s=>Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60),hms=s=>stamp(s)+':'+pad(Math.floor(s)%60);
const ch=i=>pad(i+3),all=()=>tapes.map((_,i)=>i);
const pretty=t=>t.date.length===10?new Date(t.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):t.date;
const numeric=t=>t.date.length===10?t.date.slice(5).replace('-','/')+'/'+t.date.slice(2,4):t.date;
const channelURL=t=>t.url||'https://archive.org/download/'+t.id+'/'+t.file.split('/').map(encodeURIComponent).join('/').replace(/[()']/g,c=>'%'+c.charCodeAt(0).toString(16));
const source=t=>'https://archive.org/details/'+t.id;
const defaults=()=>({last:0,pos:{},ratings:{},gone:[],keep:[],jobs:[],history:[],wishes:[],passes:[],hide:[],sort:0,group:false,filter:0,guide:0,volume:0.75,mute:false,fx:2,lines:true,shape:0,auto:true,banner:1,first:0,seen:[],recent:[],dial:0,clock:true,snow:true,artwork:true,resume:true,suggest:true,pin:'',locked:[],advance:0,compensate:true,read:[]});
let db=defaults(),localOK=true;
const key='rewindTV.fox.v1';
try{Object.assign(db,JSON.parse(localStorage.getItem(key)||'{}'))}catch{localOK=false}
const saved=()=>{try{localStorage.setItem(key,JSON.stringify(db))}catch{localOK=false}};
const originalCount=tapes.length;
let ix=clamp(db.last,0,tapes.length-1),pos=0,mode=0,scan=0,ready=false,loaded=-1,failed=false,initial=true,power=true,prior=-1,menuPlay=false,stack=[],active=null,wait=0,started=0,origin=0,lastSeek=0,basePos=0,retrying=0;
const tape=()=>tapes[ix], duration=()=>ready&&isFinite(v.duration)?v.duration:tape().seconds||1;
const resumeAt=i=>(db.resume?db.pos[i]:null)??(db.first?0:tapes[i].cue);
const timers={};
function later(name,fn,t=0){clearTimeout(timers[name]);timers[name]=setTimeout(fn,t)}
function notify(txt,t=1800){by('tip').textContent=txt;later('tip',()=>by('tip').textContent='',t)}
const audio={};
function sfx(n){
 if(!db.fx||!sounds[n])return;
 try{
  const a=audio[n]||(audio[n]=new Audio(sounds[n]));a.volume=[0,.19,.48,.94][db.fx];a.currentTime=0;a.play().catch(()=>{})
 }catch{}
}
function volume(){v.muted=db.mute||scan!==0||mode===.25;v.volume=db.volume}
function settings(){
 $('.film').hidden=!db.lines; v.style.objectFit=poster.style.objectFit=['fill','contain','cover'][db.shape];volume()
}
function remember(){
 if(ix<originalCount&&loaded===ix){
 db.last=ix;
 if(db.resume&&loaded===ix&&(ready||pos>0))db.pos[ix]=Math.floor(pos*100)/100;
 saved()
 }
}
function showChannel(digits=''){
 by('banner').innerHTML='';
 by('channel').innerHTML='CH '+esc(digits||ch(ix))+(digits?'':'<small>'+esc(tape().station)+'</small>');
 if(!initial||digits)later('channel',()=>{by('channel').innerHTML=''},2400)
}
function label(){
 by('showname').textContent=tape().series;
 by('tapeid').textContent=tape().station+'   •   '+numeric(tape());
 const t=tape(),preview=by('loadingArt');
 preview.hidden=!!t.url;
 preview.innerHTML='<b>'+esc(t.series)+'</b><small>'+esc(t.title)+'</small>';
 poster.classList.remove('show');
 poster.onload=()=>{if(db.artwork&&!preview.hidden)poster.classList.add('show')};
 poster.onerror=()=>poster.classList.remove('show');
 if(db.artwork&&t.art)poster.src=t.art;else poster.removeAttribute('src');
}
function marks(){
 const dur=duration(),step=dur<=7205?900:dur<=14405?1800:3600;
 by('ticks').innerHTML=Array.from({length:Math.floor(dur/step)},(_,i)=>(i+1)*step<dur-5?'<i style="left:'+((i+1)*step/dur*100)+'%"></i>':'').join('');
 by('length').textContent=stamp(Math.round(dur/60)*60);bar.setAttribute('aria-valuemax',Math.floor(dur));
}
function position(){
 const pc=clamp(pos/duration(),0,1);
 by('pin').style.left=(100*pc)+'%';by('head').style.left=(9.4+81.2*pc)+'%';
 by('elapsed').textContent=stamp(pos);bar.setAttribute('aria-valuenow',Math.floor(pos));bar.setAttribute('aria-valuetext',hms(pos));bar.title=hms(pos)+' / '+hms(duration());
}
function showBar(ms=3000){
 position();let sym=by('symbol');sym.style.transform=scan<0?'scaleX(-1)':'none';
 sym.innerHTML=scan?[1,2,3].map(j=>'<span class="'+(j>Math.abs(scan)?'hollow':'')+'"></span>').join(''):mode===.25?'<span></span><i></i>':mode===1?'<span style="background:#64ff26"></span>':'<i></i><i></i>';
 bar.classList.add('show');clearTimeout(timers.bar);
 if(!scan&&mode)later('bar',()=>bar.classList.remove('show'),ms);
}
function hideAll(){['channel','banner','tip'].forEach(id=>by(id).innerHTML='');bar.classList.remove('show');infoLevel=0}
let infoLevel=0;
function info(level){
 if(!level){by('banner').innerHTML='';infoLevel=0;return}
 const t=tape();by('channel').innerHTML='';infoLevel=level;
 by('banner').innerHTML=`<em>${ch(ix)} &nbsp; ${esc(t.station)}</em>${esc(t.series)} <small>${esc(t.title)} • ${pretty(t)}</small>${level>1?'<small>'+esc(t.note)+'</small>':''}${level>2?'<small>'+esc(t.town||t.station)+' &nbsp; '+hms(pos)+' / '+hms(duration())+' &nbsp; Select for options ›</small>':''}`;
 later('banner',()=>info(0),level>1?6500:3500);
}
function snow(){
 let c=by('noise'),ctx=c.getContext('2d');c.style.display='block';
 let buf=ctx.createImageData(c.width,c.height),d=new Uint32Array(buf.data.buffer);
 let until=performance.now()+148;function draw(){
 for(let i=0;i<d.length;i++)d[i]=0xff000000+(Math.random()*200|0)*65793;
 ctx.putImageData(buf,0,0);if(performance.now()<until)requestAnimationFrame(draw);else c.style.display='none'
 }draw()
}
function buffering(on){
 clearTimeout(timers.wait);clearTimeout(timers.delay);by('buffer').innerHTML='';
 if(!on||failed)return;
 later('wait',()=>{by('buffer').innerHTML='<button data-k="helpstream">Tuning in…</button>'},740);
 later('delay',()=>{by('buffer').innerHTML='<button data-k="helpstream">Still loading. Try another source ›</button>'},10500);
}
function fail(){
 if(loaded!==ix)return;
 mode=scan=0;failed=true;buffering(false);showBar();label();
 by('buffer').innerHTML='<button data-k="helpstream">Tape unavailable. Playback options ›</button>';
}
function connect(alt=0){
 loaded=ix;ready=false;failed=false;initial=false;retrying=alt;
 buffering(true);v.src=(alt&&tape().mirror?tape().mirror:channelURL(tape()))+(pos>.5?'#t='+pos.toFixed(2):'');v.load()
}
v.onloadedmetadata=()=>{
 if(loaded!==ix)return;ready=true;
 if(isFinite(v.duration))tape().seconds=v.duration;
 pos=clamp(pos,0,duration()-.04);
 if(Math.abs(pos-v.currentTime)>.12)v.currentTime=pos;
 marks();position()
};
v.onloadeddata=()=>{if(!v.seeking){by('loadingArt').hidden=true;poster.classList.remove('show');buffering(false)}};
v.onplaying=()=>{by('loadingArt').hidden=true;if(ix<originalCount&&db.recent[0]!==ix){db.recent=[ix,...db.recent.filter(i=>i!==ix)].slice(0,50);saved()}buffering(false);poster.classList.remove('show');if(!db.seen.includes(ix)&&ix<originalCount){db.seen.push(ix);saved()}};
v.onseeked=()=>{if(ready&&v.readyState>=2){by('loadingArt').hidden=true;buffering(false);poster.classList.remove('show')}};
v.onwaiting=()=>{if(!scan&&mode)buffering(true)};
v.onerror=()=>{
 if(loaded!==ix||!v.getAttribute('src'))return;
 if(!retrying&&tape().mirror){connect(1);if(mode&&!active&&!library.open)runVideo();return}
 fail()
};
v.ontimeupdate=()=>{if(ready&&!scan&&!v.seeking&&!dragging&&loaded===ix&&v.readyState>0){pos=v.currentTime;position()}};
v.onended=()=>{if(scan||!ready)return;pos=0;remember();if(db.auto)channelFlip(1,true);else{freeze();showBar();details(ix)}};
function runVideo(){
 volume();v.playbackRate=mode||1; const at=ix;
 v.play().catch(e=>{
 if(at!==ix||e.name==='AbortError'||!mode)return;
 if(e.name==='NotAllowedError'){freeze();buffering(false);notify('Press PLAY to start');showBar()}
 else if(e.name!=='NotSupportedError')fail()
 })
}
function ensure(){
 if(initial){initial=false;later('channel',()=>by('channel').innerHTML='',2100)}
 if(loaded!==ix||failed)connect();
}
function setPos(s,force=false){
 pos=clamp(s,0,Math.max(duration()-.06,0));
 if(ready&&loaded===ix&&(force||!v.seeking)){try{v.currentTime=pos}catch{}}
 position()
}
function play(rate=1,correct=false){if(blocked(ix))return checkPin(()=>{unlocked=true;by('tube').style.visibility='';play(rate,correct)});
 if(active)exitMenu(false);
 ensure();
 if(scan){let delta=correct&&db.compensate?[0,0,4,9][Math.abs(scan)]*Math.sign(scan):0;
 setPos(scan>0?Math.max(origin,pos-delta):Math.min(origin,pos-delta),true)}
 scan=0;mode=rate;runVideo();showBar()
}
function freeze(){
 if(scan)setPos(pos,true);scan=mode=0;v.pause();volume();buffering(false);
}
function pause(){
 freeze();remember();showBar()
}
function seek(s,keep=true){
 const was=!!(mode||scan);
 ensure();freeze();setPos(s,true);
 if(keep&&was)play();else showBar()
}
function shuttle(dir){
 ensure();
 if(dir*scan===3){sfx('poguck');play(1,true);return}
 if(dir*scan<=0)origin=pos;
 scan=dir*scan>0?scan+dir:dir;mode=0;v.pause();volume();buffering(false);
 started=performance.now();basePos=pos;lastSeek=0;showBar();
 sfx(dir>0?'ff'+Math.abs(scan):'gabock')
}
setInterval(()=>{
 if(!scan||!power||active||library.open)return;
 let now=performance.now(),p=basePos+(now-started)*Math.sign(scan)*[0,3,18,60][Math.abs(scan)]/1000;
 pos=clamp(p,0,duration()-.06);position();
 if(!v.seeking&&now-lastSeek>110){setPos(pos);lastSeek=now}
 if(p<0||p>=duration()-.06)pause()
},45);
function tune(i,start,auto=true){
 if(!tapes[i])return;
 if(blocked(i))return checkPin(()=>{unlocked=true;tune(i,start,auto)});
 by('tube').style.visibility='';
 if(active)exitMenu(false);
 if(ix!==i){remember();prior=ix;if(db.snow&&!matchMedia("(prefers-reduced-motion: reduce)").matches)snow()}
 freeze();loaded=-1;ready=false;failed=false;initial=false;
 v.removeAttribute('src');v.load();ix=i;pos=start??resumeAt(i);label();marks();hideAll();
 if(db.banner===0)showChannel();else info(db.banner);
 if(auto)play();else showBar();
 remember()
}
function filtered(){
 if(temporaryList?.ids.length)return temporaryList.ids;
 let a=all().filter(i=>!db.hide.includes(i));
 if(db.filter===1)a=a.filter(i=>db.ratings[i]>0);
 if(db.filter===2)a=a.filter(i=>!db.gone.includes(i));
 if(db.filter===3)a=a.filter(i=>tapes[i].ads);
 if(db.filter===4)a=a.filter(i=>tapes[i].seconds>=10800);
 return a.length?a:all().filter(i=>!db.hide.includes(i)).length?all().filter(i=>!db.hide.includes(i)):all()
}
function flip(d,reset=false){
 const list=filtered(),j=list.indexOf(ix);let n=list[(j+d+list.length)%list.length];
 if(j<0)n=list[d<0?list.length-1:0];
 tune(n,reset?(db.first?0:tapes[n].cue):undefined)
}
let dragging=false,wasRunning=false;
function drag(e){
 let b=by('track').getBoundingClientRect();
 setPos((e.clientX-b.left)*duration()/b.width);showBar()
}
bar.onpointerdown=e=>{if(!bar.classList.contains('show'))return;bar.setPointerCapture(e.pointerId);dragging=true;wasRunning=!!(mode||scan);ensure();freeze();drag(e)};
bar.onpointermove=e=>{if(dragging)drag(e)};
bar.onpointerup=bar.onpointercancel=e=>{if(!dragging)return;dragging=false;setPos(pos,true);if(wasRunning)play();else showBar();remember()};
function showFS(){
 by('fsControls').classList.remove('quiet');
 later('fs',()=>{if(!active&&mode)by('fsControls').classList.add('quiet')},3100)
}
function full(){
 const on=document.body.classList.toggle('cinema');
 if(on){document.documentElement.requestFullscreen?.().catch(()=>{});showFS()}
 else if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('cinema')});
screenEl.addEventListener('pointermove',()=>{if(document.body.classList.contains('cinema'))showFS()});
setInterval(()=>{if(!by('handset').hidden)return;if(power&&!active&&loaded===ix)remember();processJobs()},5000);
window.addEventListener('pagehide',remember);

