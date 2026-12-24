'use strict';

const logo=`<button class="mascot" data-k="tivo" aria-label="TiVo Central"><svg viewBox="-38 -45 76 90"><g fill="#070809" stroke="#06080b" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"><path d="M-3-16Q-8-36-19-35Q-27-29-25-38T-19-39Q-4-30-3-16M1-16Q4-34 18-41Q22-44 23-39T17-36Q7-35 1-16M-5 16V31Q-24 31-19 36Q-14 39-5 33V17M5 16V31Q19 31 20 36Q16 39 5 33V16"/><path d="M-27-10Q-28-16-22-16Q0-20 22-16Q28-16 27-10L21 14Q21 19 15 19Q0 21-15 19Q-20 19-21 14Z"/></g><g stroke="#fff" stroke-width="3.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#ff5d43" d="M-21-8L-11-10M-16-9L-14 2"/><path stroke="#99dcaa" d="M-8-4L-8 1M-8-10v.5"/><path stroke="#ffab2f" d="M-3-10L2 1 10-11"/><ellipse stroke="#ffdb5d" cx="15" cy="-3" rx="4.4" ry="4.8"/><path d="M-12 9Q0 16 12 7"/></g></svg></button>`;
const row=(label,run,value='',i=null)=>({label,run,value,i});
const item=(i,fn=()=>details(i),tag=numeric(tapes[i]))=>row(channelTitle(tapes[i]),fn,tag,i);
const outside=(label,url)=>row(label,()=>window.open(url,'_blank','noopener,noreferrer'),'↗');
const backRow=()=>row('Go back',back);
function push(a,root=false){
 if(!active){menuPlay=!!(mode||scan);freeze();remember();hideAll()}
 if(root)stack=[];else if(active)stack.push(active);
 active=Object.assign({idx:0,side:0,j:0},a);menu.hidden=false;by('osd').hidden=true;render();showFS()
}
function list(title,rows,lead='',help='Use SELECT to choose',kind='list',root=false){
 push({title,rows,lead,help,kind},root)
}
function layout(title,body,help='',nav=''){
 menu.innerHTML=`<div class="field"></div>${logo}${db.clock?'<span id="clock">'+clockTime()+'</span>':''}<h1 class="${title.length>30?'longer':title.length>20?'long':''}">${esc(title.length>35?title.slice(0,33)+'…':title)}</h1>${body}<div class="foot"><button data-k="back">◀ Back</button><div class="help">${help}</div>${nav||'<button data-k="live">Live TV ▸</button>'}</div>`
}
function render(){
 let a=active;if(!a)return;
 if(a.kind==='guide')return renderGuide(a);
 if(a.kind==='search')return renderSearch(a);
 let rows=typeof a.rows==='function'?a.rows():a.rows;
 if(!rows.length)rows=[backRow()];
 a.items=rows;a.idx=clamp(a.idx,0,rows.length-1);
 let per=a.lead?5:7;a.per=per;
 let start=Math.floor(a.idx/per)*per;
 let desc=typeof a.lead==='function'?a.lead():a.lead;
 let body=desc?'<div class="lead">'+desc+'</div>':'';
 body+='<div class="rows '+(desc?'hasNote':'')+'">'+rows.slice(start,start+per).map((r,j)=>{
 const i=r.i;let icon=i===null?'':'<i class="dot '+(db.ratings[i]<0?'minus':db.keep.includes(i)||db.ratings[i]>0?'plus':'')+'"></i>';
 return `<button data-row="${start+j}" ${i!==null?'data-tape="'+i+'"':''} class="row ${start+j===a.idx?'on':''}"><span>${icon}${esc(r.label)}</span><small>${esc(r.value)}</small></button>`
 }).join('')+'</div>';
 layout(a.title,body,a.help,rows.length>per?pager(a.idx,rows.length):'')
}
function pager(idx,n){return `<div><button data-k="chdown">▲</button> ${idx+1}/${n} <button data-k="chup">▼</button></div>`}
function exitMenu(resume=true){
 if(!active)return;
 stack=[];active=null;by('osd').hidden=false;menu.hidden=true;menu.innerHTML='';
 if(resume&&menuPlay)play();else showBar()
}
function back(){if(stack.length){active=stack.pop();render()}else exitMenu()}
function allSaved(){let ids=all().filter(i=>!db.gone.includes(i));
 if(db.sort===1)ids.sort((a,b)=>tapes[a].title.localeCompare(tapes[b].title));
 if(db.sort===2)ids.sort((a,b)=>tapes[b].date.localeCompare(tapes[a].date));
 return ids.sort((a,b)=>Number(db.keep.includes(b))-Number(db.keep.includes(a)))}
function nowPlaying(){
 list('Now Playing',()=>{
 const ids=allSaved();
 const rows=db.group?[...new Set(ids.map(i=>tapes[i].station))].map(s=>{
 const set=ids.filter(i=>tapes[i].station===s);return row('▰  '+s,()=>collection(s,set),set.length+' tapes')
 }):ids.map(i=>item(i));
 return [...db.passes.map(s=>row('▰  '+s,()=>shelf(s,passIDs(s)),passIDs(s).length)),...rows,row('Recently Deleted',()=>collection('Recently Deleted',db.gone),db.gone.length),row('Now Playing Options',sortOptions)]
 },'','<button data-k="enter">ENTER for sorting and groups</button>','now')
}
function sortOptions(){list('Now Playing Options',()=>[choice('Sort by','sort',['Channel','Title','Date recorded']),toggle('Group by station','group'),row('Done',back)])}
function collection(title,ids){
 list(title,()=>ids.length?ids.map(i=>item(i)):[row('No recordings here',back)],'','SELECT for options    •    PLAY to watch','collection')
}
function tapeText(i){let t=tapes[i];return `<strong>${esc(t.title)} · ${numeric(t)} · ${esc(t.station)}</strong>${t.ads?'With ads · ':''}${esc(t.note)}`}
function details(i){
 let t=tapes[i];
 list(t.series,()=>{
 let list=[row(db.pos[i]?'Resume playing':'Play',()=>tune(i),hms(resumeAt(i)))];
 if(t.cue||db.pos[i])list.push(row(t.cue?'Start at show':'Play from beginning',()=>tune(i,t.cue),hms(t.cue)));
 if(t.cue)list.push(row('Play tape from beginning',()=>tune(i,0),'0:00'));
 if(t.chapters.length>1)list.push(row('Jump to a chapter',()=>chapters(i),t.chapters.length));
 if(!t.url)list.push(row('More from this series',()=>shelf(t.series,passIDs(t.series)),passIDs(t.series).length),row(db.gone.includes(i)?'Restore to Now Playing':'Recording Options',()=>db.gone.includes(i)?restore(i):recordMenu(i)),row('Rate this program',()=>ratings(i),ratingText(i)),outside('View original on Internet Archive',source(t)),row('Delete',()=>remove(i)));
 return list
 },()=>tapeText(i),'PLAY to watch   •   RECORD for options','details');active.tape=i
}
function chapters(i){list('On This Tape',tapes[i].chapters.map(([s,title])=>row(title,()=>tune(i,s),hms(s))),'','Chapter times are approximate')}
function confirmPage(title,msg,ok,fn){list(title,[row('Cancel',back),row(ok,()=>{back();fn()})],esc(msg))}
function history(i,str){db.history.unshift({i,str,time:Date.now()});db.history.length=Math.min(db.history.length,80);saved()}
function restore(i,quiet=false){db.gone=db.gone.filter(x=>x!==i);history(i,'Saved');if(!quiet){render();notify('Saved in Now Playing')}}
function remove(i){
 if(i>=originalCount)return notify('Local tapes close with this tab');
 confirmPage('Delete Recording?',tapes[i].title+' will move to Recently Deleted. You can restore it from the guide.','Delete now',()=>{
 if(!db.gone.includes(i))db.gone.push(i);db.keep=db.keep.filter(x=>x!==i);history(i,'Deleted');
 if(active?.kind==='details')back();else render();notify('Moved to Recently Deleted')
 })
}
function recordMenu(i){
 if(tapes[i].url)return notify('Local video is already in Now Playing');
 list('Recording Options',()=>[
 row(db.gone.includes(i)?'Record this showing':'Save this showing',()=>{restore(i);back()}),
 row(db.keep.includes(i)?'Remove from Keep Until I Delete':'Keep until I delete',()=>{toggleIn('keep',i);if(db.keep.includes(i))restore(i,true);render();notify(db.keep.includes(i)?'Marked to keep':'Keep removed')}),
 row('Get a Season Pass',()=>pass(i)),row('Manually record',()=>schedule(i)),row('View upcoming saves',toDo)
 ],'<strong>'+esc(tapes[i].title)+'</strong>Record saves the tape link and playback position in this browser.','Select a recording option','record');active.tape=i
}
function toggleIn(field,val){db[field]=db[field].includes(val)?db[field].filter(x=>x!==val):[...db[field],val];saved()}
function adjustRating(i,d){db.ratings[i]=clamp((db.ratings[i]||0)+d,-3,3);saved();notify(ratingText(i));if(active)render()}
const ratingText=i=>db.ratings[i]?Math.abs(db.ratings[i])+' Thumbs '+(db.ratings[i]>0?'Up':'Down'):'No rating';
function ratings(i){list('Rate this program',()=>[row('Thumbs Up',()=>adjustRating(i,1)),row('Thumbs Down',()=>adjustRating(i,-1)),row('Clear rating',()=>{db.ratings[i]=0;saved();render()}),row('Done',back)],()=>'<strong>'+esc(tapes[i].title)+'</strong>'+ratingText(i));active.tape=i}
function pick(){list('Pick Programs to Record',[
 row('Search by Title',()=>search()),row('Search Using a WishList',wishes),row('TiVo Suggestions',suggestions),row('Record by Time or Channel',byTime),row('Season Pass Manager',passes),row('To Do List',toDo),row('Recording History',recordHistory)
 ])}
function suggestions(){if(!db.suggest)return list('TiVo Suggestions',[row('Turn on suggestions',()=>{db.suggest=true;saved();back();suggestions()}),backRow()]);let liked=all().filter(i=>db.ratings[i]>0);
 const score=i=>liked.reduce((n,j)=>n+(tapes[i].station===tapes[j].station?3:0)+(tapes[i].date.slice(0,3)===tapes[j].date.slice(0,3)?1:0),0);
 const ids=all().filter(i=>!(db.ratings[i]||db.seen.includes(i))).sort((a,b)=>score(b)-score(a));collection('TiVo Suggestions',ids)}
function byTime(){list('Record by Time or Channel',[row('Browse by Time',()=>collection('Browse by Time',all().sort((a,b)=>tapes[a].date.localeCompare(tapes[b].date)))),row('Browse by Channel',guide),row('Manually Record Time/Channel',()=>schedule(ix)),row('Recording History',recordHistory)])}
function schedule(i){
 let selection=i%originalCount,delay=0,minutes=[1,5,15,30,60,120,1440],offset=0;
 list('Manually Record',()=>[
 row('Channel',()=>{list('Select a Channel',all().slice(0,originalCount).map(j=>row(ch(j)+'  '+tapes[j].series,()=>{selection=j;offset=0;back()},numeric(tapes[j]))));active.idx=selection;render()},ch(selection)+'  '+tapes[selection].station),
 row('Save in',()=>{delay=(delay+1)%minutes.length;render()},minutes[delay]+' min'),
 row('Start at',()=>{offset=(offset+1)%tapes[selection].chapters.length;render()},hms(tapes[selection].chapters[offset][0])),
 row('Schedule recording',()=>{db.jobs.push({i:selection,time:Date.now()+minutes[delay]*60000,pos:tapes[selection].chapters[offset][0]});saved();back();toDo()}),backRow()
 ],()=>'<strong>'+esc(tapes[selection].title)+'</strong>Saves a bookmark when due, or the next time you open this player.')
}
const when=time=>new Date(time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function toDo(){
 list('To Do List',()=>[...db.jobs.sort((a,b)=>a.time-b.time).map(j=>row(tapes[j.i].title,()=>confirmPage('Cancel Recording?',when(j.time)+' • '+tapes[j.i].title,'Cancel recording',()=>{db.jobs=db.jobs.filter(job=>job!==j);history(j.i,'Canceled');render()}),when(j.time))),row('Schedule a recording',()=>schedule(ix)),row('Recording History',recordHistory)],'','SELECT a scheduled recording to cancel')
}
function recordHistory(){list('Recording History',()=>db.history.length?db.history.map(h=>row(h.str+' · '+tapes[h.i].title,()=>details(h.i),when(h.time))):[row('No recording activity yet',back)])}
function processJobs(){
 let due=db.jobs.filter(j=>j.time<=Date.now());if(!due.length)return;
 db.jobs=db.jobs.filter(j=>j.time>Date.now());for(let j of due){db.pos[j.i]=j.pos;restore(j.i,true)}saved();if(power)notify('Recording saved in Now Playing');if(active)render()
}
function guide(){
 const ids=filtered();
 push({kind:'guide',idx:Math.max(ids.indexOf(ix),0)})
}
function renderGuide(a){
 if(db.guide)a.side=0;const ids=filtered();a.ids=ids;a.idx=clamp(a.idx,0,ids.length-1);const i=ids[a.idx],t=tapes[i];a.per=6;a.tape=i;
 const start=Math.floor(a.idx/6)*6;
 const left=ids.slice(start,start+6).map((n,j)=>`<button data-guide="${j+start}" class="cell ${j+start===a.idx?(a.side?'soft':'on'):''}"><b>${ch(n)}</b>  ${db.guide?esc(tapes[n].station)+' &nbsp; '+numeric(tapes[n])+' &nbsp; ':''}${esc(channelTitle(tapes[n]))}</button>`).join('');
 const list=t.chapters;a.j=clamp(a.j,0,list.length-1);const start2=Math.floor(a.j/6)*6;
 let right=list.slice(start2,start2+6).map(([s,label],j)=>`<button data-chapter="${j+start2}" class="cell ${a.side&&a.j===j+start2?'on':''}"><b>${stamp(s)}</b> ${esc(label)}</button>`).join('');
 let top=`<div class="guideDesc"><strong>${esc(t.title)} · ${numeric(t)} · ${esc(t.station)}</strong>${t.ads?'With ads · ':''}${esc(t.note)}</div>`;
 layout('TiVo Live Guide',top+`<div class="guides ${db.guide?'grid':''}"><div>${left}</div>${db.guide?'':'<div>'+right+'</div>'}</div>`,'<button data-k="book">Listings</button> &nbsp; <button data-k="enter">Options</button> &nbsp; <button data-k="details">Info</button>',pager(a.side?a.j:a.idx,a.side?list.length:ids.length))
}
function search(wish=false,q=''){push({kind:'search',wish,q})}
function wishes(){list('Search Using a WishList',()=>[row('Create a new WishList',()=>search(true)),...db.wishes.map(q=>row(q,()=>list(q,[row('View upcoming episodes',()=>collection(q,matches(q))),row('Save matching shows',()=>{matches(q).filter(i=>i<originalCount).forEach(i=>restore(i,true));notify('Saved to Now Playing')}),row('Delete this WishList',()=>{toggleIn('wishes',q);back()})]),matches(q).length))])}
const keys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','SP','DEL','CLR','OK'];
function renderSearch(a){
 const ids=matches(a.q);a.ids=ids;a.j=clamp(a.j,0,Math.max(0,ids.length-1));
 a.tape=a.side?ids[a.j]:null;a.per=8;const start=Math.floor(a.j/8)*8;
 let html=`<div class="query">${esc(a.q)||'Enter a title, station or year'} ▏</div><div class="keys">${keys.map((c,i)=>`<button class="${!a.side&&i===a.idx?'on ':''}${c.length>1?'word':''}" data-letter="${i}">${c}</button>`).join('')}</div><div class="found">${ids.slice(start,start+8).map((i,j)=>`<button class="cell ${a.side&&a.j===j+start?'on':''}" data-result="${i}">${esc(channelTitle(tapes[i]))}</button>`).join('')||'No matching titles'}</div>`;
 layout(a.wish?'Create a WishList':'Search By Title',html,a.wish?'<button data-k="savewish">Save this WishList</button>':'Type or select letters',ids.length?pager(a.j,ids.length):'')
}
function letter(c){
 let a=active;if(c==='OK'){if(a.wish)return saveWish();a.side=1;render();return}
 if(c==='CLR')a.q='';else if(c==='DEL')a.q=a.q.slice(0,-1);else if(a.q.length<30)a.q+=c==='SP'?' ':c;
 a.j=0;a.side=0;render()
}
function saveWish(){const q=active.q.trim();if(!q)return notify('Enter a keyword');if(!db.wishes.includes(q))toggleIn('wishes',q);back();notify('WishList saved')}


function choice(name,key,values){return row(name,()=>{db[key]=(db[key]+1)%values.length;saved();settings();render();if(key==='fx')sfx('poguck')},values[db[key]])}
function toggle(name,key){return row(name,()=>{db[key]=!db[key];saved();settings();render()},db[key]?'On':'Off')}
function channels(){list('Channels You Receive',()=>all().map(i=>row(ch(i)+'  '+tapes[i].title,()=>{toggleIn('hide',i);render()},db.hide.includes(i)?'Hidden':'✓')),'','SELECT to show or hide a channel')}
const notes=[
 ['What’s new in the guide','Press B or tap TV Listings below the screen. Search by show, network or #channel. Choose Surf these channels to filter CH up and down.'],
 ['Welcome to TiVo!','Click the TV to play. Use CH to flip through the tapes. GUIDE lists recordings on the left and chapters on the right.'],
 ['About your recordings','The archive includes partial tapes and other shows. Dates follow tape labels. Commercial breaks and program starts are approximate.'],
 ['How saving works','This player stores tape links, ratings, and resume positions in this browser. Scheduled saves run here when the player is open.']
];
function messages(){list('TiVo Messages',()=>notes.map(([name,body],i)=>row(name,()=>{if(!db.read.includes(i))toggleIn('read',i);list('Message',[backRow()],esc(body))},db.read.includes(i)?'':'NEW')))}
function controls(){list('Remote Control',[row('Pair phone',phonePair),
 row('Channel guide',()=>openBook(),'B'),row('TiVo Central',central,'T'),row('Live Guide',guide,'G'),row('Play or Pause',()=>{exitMenu(false);play()},'Space'),
 row('Change channels',()=>{exitMenu(false);channelFlip(1)},'↑  ↓'),row('Rewind / Fast Forward',()=>{exitMenu();notify('Use ◀ or ▶ up to three times')},'←  →'),
 row('Program information',()=>details(ix),'I'),row('Full screen',full,'F'),
 row('Mute',()=>keyAction('mute'),'M'),row('Instant Replay',()=>{exitMenu(false);seek(pos-8);play()},'R'),
 row('Return to TV',()=>exitMenu(),'Esc')
 ])}
function credits(){list('Sources and Sounds',[
 outside('Series2 Viewer’s Guide','https://manuals.plus/wp-content/sideloads/tivo-series-2-viewer-s-guide-optimized.pdf'),
 outside('Fast forward · cognito perceptu','https://freesound.org/people/cognito%20perceptu/sounds/19044/'),
 outside('TiVo button recordings','https://interglacial.com/~sburke/pub/sound/Tivo_sounds/'),
 row('Original tape pages',()=>list('Internet Archive',tapes.slice(0,originalCount).map(t=>outside(t.title,source(t))))),
 backRow()
 ],'Recordings stream from the Internet Archive. Artwork comes from tape previews. Fast-forward sounds were trimmed and filtered.')}
function resetMenu(){if(phoneCommand)return notify('Use the TV to reset');list('Restart or Reset System',[row('Restart the DVR',()=>{remember();location.reload()}),row('Clear playback positions',()=>confirmPage('Clear playback positions?','This resets resume points on all tapes.','Clear positions',()=>{db.pos={};pos=0;ready=false;loaded=-1;saved();location.reload()})),row('Clear and delete everything',()=>confirmPage('Reset the DVR?','Erase preferences, ratings, schedules, and saved positions in this browser.','Reset everything',()=>{loaded=-1;db=defaults();ix=0;saved();location.reload()}))])}
function help(){list('Troubleshooting',[row('Playback problems',streamHelp),row('Remote controls',controls),row('Open a local recording',()=>by('local').click()),row('Sources and sounds',credits),row('Restart or reset',resetMenu)])}
function streamHelp(){
 let t=tape();
 list('Playback Options',()=>{
 let opts=[row('Try again',()=>tune(ix,pos))];
 if(!t.url){if(t.mirror)opts.push(row('Try alternate server',()=>{exitMenu(false);connect(1);play()}));opts.push(outside('Open on Internet Archive',source(t)))}
 opts.push(row('View other channels',guide),row('Choose a local video',()=>by('local').click()));return opts
 },t.url?'Try a browser-compatible MP4 file.':'Large archive tapes can take time to load or seek. If a tape stalls, try another server or open the original recording.')
}

function exportPlayer(){const a=document.createElement('a');a.href='channels.csv';a.download='channels.csv';a.click()}
