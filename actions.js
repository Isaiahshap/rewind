'use strict';

let phoneCommand=false,usingTab=false;document.addEventListener('pointerdown',()=>usingTab=false);
let digits='',touchStart=null;
function turnOff(){
 if(active)exitMenu(false);remember();freeze();hideAll();power=false;unlocked=false;document.body.classList.add('off');
}
function turnOn(){power=true;by('tube').style.visibility=blocked(ix)?'hidden':'';document.body.classList.remove('off');showChannel();showBar()}
function focusTape(){return active?.tape??active?.items?.[active.idx]?.i??ix}
function numericKey(k){
 digits=(digits+k).slice(-Math.max(2,String(tapes.length+2).length));showChannel(digits);
 later('digit',applyDigits,Number(digits)*10>tapes.length+2||digits.length>=String(tapes.length+2).length?150:1150)
}
function applyDigits(){
 if(!digits)return;
 clearTimeout(timers.digit);let p=Number(digits)-3;digits='';
 if(tapes[p]){temporaryList=null;tune(p)}else{sfx('whomp');notify('Channels 03 through '+ch(tapes.length-1));showChannel()}
}
function nav(k){
 let a=active;
 const step=k==='up'?-1:k==='down'?1:k==='chup'?a.per:k==='chdown'?-a.per:0;
 if(k==='clear'||k==='back'){back();return}
 if(k==='details'||k==='info'){if(a.kind==='details')back();else details(focusTape());return}
 if(k==='play'){let i=focusTape();if(a.kind==='guide'&&a.side)return tune(i,tapes[i].chapters[a.j][0]);tune(i);return}
 if(k==='enter'&&a.kind==='guide'){guideOptions();return}
 if(k==='enter'&&a.kind==='now'){sortOptions();return}
 if(a.kind==='now'&&['1','2'].includes(k)){if(k==='1')db.sort=(db.sort+1)%3;else db.group=!db.group;saved();render();return}
 if(a.kind==='search'){
  if(k==='savewish')return saveWish();
  if(k==='enter'&&a.wish)return saveWish();
  if(/^\d$/.test(k))return letter(k);
  if(k==='chup'||k==='chdown')a.side=1;
  if(a.side){
   if(k==='left'){a.side=0}
   else if(step)a.j=clamp(a.j+step,0,Math.max(0,a.ids.length-1));
   else if(['select','enter','right'].includes(k)&&a.ids.length)return details(a.ids[a.j])
  }else{
   if(k==='left'&&a.idx%5===0)return back();
   if(k==='right'&&a.idx%5===4)a.side=1;
   else if(step)a.idx=(a.idx+step*5+40)%40;
   else if(k==='left'||k==='right')a.idx+=k==='left'?-1:1;
   else if(k==='select'||k==='enter')return letter(keys[a.idx])
  }
 }else if(a.kind==='guide'){
  if(k==='left'){if(a.side)a.side=0;else return back()}
  else if(k==='right'){if(db.guide)return details(a.tape);a.side=1}
  else if(step){
   if(a.side)a.j=clamp(a.j+step,0,tapes[a.tape].chapters.length-1);
   else{a.idx=clamp(a.idx+step,0,a.ids.length-1);a.j=0}
  }
  else if(k==='select')return tune(a.tape,a.side?tapes[a.tape].chapters[a.j][0]:undefined)
 }else{
  if(k==='left')return back();
  if(step)a.idx=clamp(a.idx+step,0,a.items.length-1);
  if(['select','right','enter'].includes(k))return a.items[a.idx]?.run()
 }
 render()
}
function keyAction(k){
 if(!k)return;
 if(k==='book'){if(!power)turnOn();openBook();return}
 if(k==='allchannels'){clearShelf();return}
 if(k==='shortcuts'){shortcuts();return}
 if(k==='now'){nowPlaying();return}
 if(k==='find'){search();return}
 if(k==='shuffle'){tune(mix(filtered())[0]);return}
 if(k==='full'){full();return}
 if(k==='power'){sfx('plwing');if(power)turnOff();else turnOn();return}
 if(!power){turnOn();return}
 showFS();
 if(blocked(ix)&&['ff','rew','replay','slow','advance','pause','play','toggle','live','helpstream'].includes(k))return checkPin(()=>{unlocked=true;by('tube').style.visibility='';keyAction(k)});
 if(k==='input'){by('local').click();return}
 if(k==='mute'||k==='volup'||k==='voldown'){
  if(k==='mute')db.mute=!db.mute;
  else{db.volume=clamp(db.volume+(k==='volup'?.05:-.05),0,1);db.mute=false}
  volume();saved();notify(db.mute?'MUTING':'VOLUME  '+Math.round(db.volume*100),1050);return
 }
 if(k.startsWith('thumb')){sfx(k==='thumbup'?'upper':'downer');adjustRating(focusTape(),k==='thumbup'?1:-1);return}
 if(!['ff','rew','play','toggle','pause','slow','advance','replay'].includes(k))sfx(k==='tivo'?'plwing':['back','clear','left'].includes(k)?'gabock':['select','right','live'].includes(k)?'poguck':'pock');
 if(k==='tivo'){if(active?.kind==='home')nowPlaying();else central();return}
 if(k==='guide'){if(active?.kind==='guide')back();else guide();return}
 if(k==='live'){play();return}
 if(k==='record'){recordMenu(focusTape());return}
 if(k==='helpstream'){streamHelp();return}
 if(active){
 if(active.kind==='home'&&/^\d$/.test(k)){[guidedSetup,passes,toDo,wishes,()=>search(),browse,recordHistory,suggestions,messages,turnOff][Number(k)]();return}
 if(active.kind==='guide'&&/^\d$/.test(k)){exitMenu(false);numericKey(k);return}
 nav(k);return}
 if(/^\d$/.test(k)){numericKey(k);return}
 if(k==='enter'&&digits){applyDigits();return}
 if(k==='clear'||k==='back'){hideAll();digits='';return}
 if(k==='chup'||k==='up'||k==='chdown'||k==='down'){channelFlip(['chup','up'].includes(k)?1:-1);return}
 if(k==='info'||k==='right'){info((infoLevel+1)%4);return}
 if(k==='left'){if(infoLevel)info(0);else central();return}
 if(k==='details'||(k==='select'&&infoLevel)){details(ix);return}
 if(k==='enter'){if(prior>=0)tune(prior);else guide();return}
 if(k==='select'||k==='toggle')k=mode===1?'pause':'play';
 if(k==='play'){sfx('poguck');play(1,true)}
 if(k==='pause'){sfx('pock');if(!mode&&!scan&&!initial)play();else pause()}
 if(k==='ff'||k==='rew')shuttle(k==='ff'?1:-1);
 if(k==='slow'){sfx('pock');if(mode===.25)play();else play(.25)}
 if(k==='replay'){sfx('gabock');seek(pos-8,false);play()}
 if(k==='advance'){
  sfx('poguck');
  if(scan){const stride=duration()<=7200?900:1800;seek(scan>0?(Math.floor(pos/stride)+1)*stride:(Math.ceil(pos/stride)-1)*stride);return}
  if(db.advance===1)seek(pos+30);
  else if(db.advance===2)seek(tape().chapters.find(c=>c[0]>pos+1)?.[0]??0);
  else{const end=pos<duration()-3;seek(end?duration()-.5:0,false);if(!end)play()}
 }
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-k],[data-row],[data-guide],[data-chapter],[data-letter],[data-result]');
 if(!target)return;
 let x=target.dataset;
 if(x.k)return keyAction(x.k);
 let a=active;if(!a)return;
 sfx('poguck');
 if(x.row!==undefined){a.idx=+x.row;a.items[a.idx]?.run()}
 else if(x.guide!==undefined){
  if(+x.guide===a.idx||db.guide)tune(a.ids[+x.guide]);
  else{a.idx=+x.guide;a.j=0;a.side=0;render()}
 }
 else if(x.chapter!==undefined)tune(a.tape,tapes[a.tape].chapters[+x.chapter][0]);
 else if(x.letter!==undefined){a.idx=+x.letter;letter(keys[a.idx])}
 else if(x.result!==undefined)details(+x.result)
});
document.addEventListener('keydown',e=>{
 if(by('pair').open||!by('handset').hidden||library.open||by('passBox').open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Tab'){usingTab=true;return}
 let k=e.key.toLowerCase();
 if(k==='escape'&&document.body.classList.contains('cinema')){full();return}
 if(active?.kind==='search'&&(/^[a-z0-9 ]$/.test(k)||k==='backspace')){
  e.preventDefault();sfx('pock');letter(k==='backspace'?'DEL':k.toUpperCase());return
 }
 if(usingTab&&(k==='enter'||k===' ')&&document.activeElement?.matches('button:focus-visible,[role="button"]:focus-visible')&&document.activeElement!==by('playArea')){
 e.preventDefault();document.activeElement.dispatchEvent(new MouseEvent('click',{bubbles:true}));return
 }
 usingTab=false;let command={b:'book',n:'now','/':'find',x:'shuffle',arrowup:'up',arrowdown:'down',arrowleft:active?'left':'rew',arrowright:active?'right':'ff',enter:'select',escape:'back',backspace:'back',' ':'toggle',t:'tivo',g:'guide',m:'mute',i:'info',f:'full',r:'replay',s:'slow',p:'pause',a:'advance',l:'live',c:'clear','+':'volup','=':'volup','-':'voldown',pageup:'chup',pagedown:'chdown','[':'thumbdown',']':'thumbup'}[k]||(/^\d$/.test(k)?k:'');
 if(!command)return;e.preventDefault();
 if(e.repeat&&!['up','down','volup','voldown'].includes(command))return;
 const b=$('.remote [data-k="'+command+'"]');if(b){b.classList.add('lit');setTimeout(()=>b.classList.remove('lit'),130)}
 keyAction(command)
});
menu.addEventListener('wheel',e=>{if(!active)return;e.preventDefault();if(performance.now()-wait>145){wait=performance.now();nav(e.deltaY>0?'down':'up')}},{passive:false});
menu.addEventListener('touchstart',e=>touchStart=e.touches[0].clientY,{passive:true});
menu.addEventListener('touchend',e=>{const dist=touchStart-e.changedTouches[0].clientY;if(active&&Math.abs(dist)>35){e.preventDefault();nav(dist>0?'chup':'chdown')}},{passive:false});
by('local').onchange=e=>{
 const files=Array.from(e.target.files);if(!files.length)return;
 let to=tapes.length;
 files.forEach(file=>tapes.push({url:URL.createObjectURL(file),id:'local',series:'Home Video',category:'Local',file:file.name,title:file.name.replace(/\.[^.]+$/,''),station:'INPUT',town:'',date:new Date(file.lastModified).toISOString().slice(0,10),cue:0,art:null,seconds:1,note:'Local recording. Available in this tab until you reload or close it.',chapters:[[0,'Start of tape']]}));
 e.target.value='';setupBook();tune(to,0)
};
const mobile=[
 ['power','⏻','r'],['tivo','TiVo','mainkey'],['live','Live TV'],['guide','Guide'],['full','⛶'],
 ['volup','Vol +'],['back','Back'],['up','▲','center'],['info','Info'],['chup','Ch +'],
 ['mute','Mute'],['left','◀','center'],['select','Select','center'],['right','▶','center'],['record','● Rec','r'],
 ['voldown','Vol −'],['thumbdown','− Thumb'],['down','▼','center'],['thumbup','+ Thumb'],['chdown','Ch −'],
 ['replay','↶ 8s'],['rew','◀◀','y'],['play','▶ Play','g'],['ff','▶▶','y'],['advance','▶▏'],
 ['clear','Clear'],['slow','Slow'],['pause','Ⅱ','y'],['input','Input'],['enter','Enter']
];
by('smallRemote').innerHTML=mobile.map(([k,label,c])=>`<button data-k="${k}" class="${c||''}">${label}</button>`).join('');
by('noPIN').onclick=()=>by('passBox').close();
db.passes=db.passes.filter(p=>tapes.some(t=>t.series===p));
if(blocked(ix))by('tube').style.visibility='hidden';
setupBook();processJobs();pos=resumeAt(ix);settings();label();marks();showChannel();showBar();

