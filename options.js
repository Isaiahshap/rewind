'use strict';
// TiVo Central, viewing modes and saved recording rules.
function shows(ids,title){return ()=>collection(title,ids)}
function central(){
 list('TiVo Central',()=>[
 row('Watch Live TV',()=>play()),row('Pick Programs to Record',pick),row('Now Playing',nowPlaying),
 row('Browse Channels',browse,numString(originalCount)),row('Showcases',showcases),row('Messages & Setup',setup,db.read.length<notes.length?'✉':''),
 row('Standby',turnOff)],'','<button data-k="book">Full channel guide</button>   •   <button data-k="shortcuts">Shortcuts</button>','home',true)
}
function showcases(){
 const highlights=['Modern Marvels','The Simpsons','MythBusters','Cartoon Network','Nickelodeon','TechTV','Food Network','Friends','NOVA','FOX Kids','Disney Channel','The Weather Channel','The Office'];
 list('Showcases',()=>[
 ...highlights.map(name=>{const ids=matches(name);return ids.length?row(name,()=>shelf(name,ids),ids.length):null}).filter(Boolean),
 row('Longest recordings',()=>shelf('Marathons',all().filter(i=>tapes[i].seconds>=10800).sort((a,b)=>tapes[b].seconds-tapes[a].seconds))),
 row('Original commercial breaks',()=>{let ads=[];tapes.forEach((t,i)=>t.chapters.forEach(([s,title])=>{if(/commercial|advert/i.test(title))ads.push(row(t.title,()=>tune(i,s),hms(s)))}));list('Commercial Breaks',ads)}),
 row('Surprise me',()=>tune(mix(filtered())[0]))
 ],'','<button data-k="book">Search all tapes</button>')
}
function passIDs(s){return all().filter(i=>i<originalCount&&tapes[i].series===s)}
function passes(){
 list('Season Pass Manager',()=>[
 ...db.passes.map(s=>row(s,()=>pass(tapes.findIndex(t=>t.series===s)),passIDs(s).length)),
 row('Add a Season Pass',()=>list('Choose a series',groups('series',all().slice(0,originalCount)).map(([s,ids])=>row(s,()=>pass(ids[0]),ids.length)))),
 row('Recording History',recordHistory)])
}
function pass(i){
 if(i<0)return;let series=tapes[i].series,ids=passIDs(series);
 list('Season Pass',()=>[row(db.passes.includes(series)?'Cancel Season Pass':'Get a Season Pass',()=>{
  toggleIn('passes',series);
  if(db.passes.includes(series)){db.gone=db.gone.filter(j=>!ids.includes(j));history(i,'Season Pass')}else history(i,'Pass canceled');
  back();notify(db.passes.includes(series)?'Season Pass saved':'Season Pass canceled')
 }),row('View matching episodes',()=>shelf(series,ids)),row('Play all in order',()=>startShelf(ids,series)),backRow()],'<strong>'+esc(series)+'</strong>Keep all '+ids.length+' matching archive recordings together in Now Playing.')
}
function guideOptions(){list('Guide Options',()=>[
 row('Full channel guide',()=>openBook()),row('Network surfing',stationGuide),
 row('Channel lineup',browse,temporaryList?temporaryList.name:db.dial?'Networks':'All'),
 choice('Channels','filter',['All received','Thumbs Up','Now Playing','With ads','Long tapes']),
 choice('Guide style','guide',['Live Guide','List']),
 row('Clear channel filters',clearShelf),row('Customize channels',channels),row('Done',back)
 ],'','Empty filters fall back to all received channels')}
function setup(){list('Messages & Setup',[
 row('Read New Messages',messages),row('Settings',prefs),row('System Information',system),row('Troubleshooting',help),row('Restart or Reset System',resetMenu),row('Open a local recording',()=>by('local').click()),row('Download channel list',exportPlayer)
 ])}
function displays(){list('Displays',()=>[toggle('CRT scan lines','lines'),choice('Channel banner','banner',['Channel only','Medium','Large']),choice('Picture','shape',['4:3','Original','Fill screen']),toggle('Show menu clock','clock'),toggle('Channel change static','snow'),toggle('Show tape previews','artwork'),backRow()])}
function recordSettings(){list('Recording',()=>[choice('Start new tapes','first',['At the show','At the beginning']),toggle('Auto-play next tape','auto'),toggle('Fast-forward correction','compensate'),choice('Advance button','advance',['End / start','30 seconds','Next chapter']),toggle('Remember positions','resume'),toggle('Suggest unwatched shows','suggest'),backRow()])}
function prefs(){list('Settings',[
 row('Audio',()=>list('Audio',()=>[choice('Sound effects volume','fx',['Off','Low','Medium','High']),toggle('Mute TV','mute'),row('TV volume',()=>{db.volume=(Math.round(db.volume*10)+1)%11/10;volume();saved();render()},Math.round(db.volume*100)+'%'),backRow()])),
 row('Channels',()=>list('Channels',[row('Channels You Receive',channels),row('Favorite Channels',()=>shelf('Favorite Channels',all().filter(i=>db.ratings[i]>0))),row('Guide Options',guideOptions),row('Network surfing',stationGuide)])),
 row('Displays',displays),row('Recording',recordSettings),row('Parental Controls',parental),
 row('Phone & Network',connectionPage),row('Remote Control',controls),row('Guided Setup',guidedSetup),row('Standby',turnOff)
 ])}
function connectionPage(){
 list('Phone & Network',()=>[
 row('Network status',()=>notify(navigator.onLine?'Browser is online':'Browser is offline'),navigator.onLine?'Online':'Offline'),
 row('Test connection',()=>{notify('Testing connection…');const test=new Image();test.onload=()=>notify('Archive preview received');test.onerror=()=>notify('Could not reach the preview');test.src='https://archive.org/services/img/'+(tape().url?tapes[0].id:tape().id)}),
 row('Playback options',streamHelp),backRow()
 ],'This DVR uses your browser’s connection. Recordings stream from archive.org. Dial-up service is unavailable.')
}
function guidedSetup(){
 list('Guided Setup',()=>[row('Choose channels',channels),row('Set video display',displays),row('Set recording options',recordSettings),row('Review remote controls',controls),row('Finish setup',central)],'Customize your channel guide and playback. Changes stay in this browser.')
}
let unlocked=false;
const blocked=i=>db.pin&&!unlocked&&db.locked.includes(tapes[i]?.station);
function pinDialog(label,fn){
 let box=by('passBox');by('passLabel').textContent=label;by('pinEntry').value='';box.showModal();by('pinEntry').focus();
 by('pinForm').onsubmit=e=>{e.preventDefault();let val=by('pinEntry').value;if(/^[0-9]{4}$/.test(val)){box.close();fn(val)}};
}
function checkPin(fn){pinDialog('Enter your 4-digit PIN',code=>{if(code===db.pin){fn()}else{notify('Incorrect PIN');sfx('whomp')}})}
function setPin(){
 pinDialog('Choose a 4-digit PIN',first=>pinDialog('Confirm your PIN',v=>{
 if(v!==first)return notify('PINs did not match');
 db.pin=v;unlocked=false;saved();notify('PIN saved');if(active?.kind==='parents')back();parentalPage()
 }))
}
function parental(){if(!db.pin||unlocked)parentalPage();else checkPin(parentalPage)}
function parentalPage(){
 list('Parental Controls',()=>db.pin?[
 row('Lock networks',()=>list('Channel Locks',()=>groups('station').map(([station])=>row(station,()=>{toggleIn('locked',station);render()},db.locked.includes(station)?'Locked':'Open')))),
 row(unlocked?'Re-enable locks':'Temporarily turn off',()=>{unlocked=!unlocked;render();if(blocked(ix)){menuPlay=false;freeze();by('tube').style.visibility='hidden'}}),
 row('Change PIN',setPin),row('Turn off Parental Controls',()=>{db.pin='';db.locked=[];unlocked=false;saved();render();by('tube').style.visibility=''}),backRow()
 ]:[row('Turn on Parental Controls',setPin),backRow()],
 'Local viewing locks only. The PIN is stored in this browser and can be reset by clearing its data. Use a PIN you do not use elsewhere.','Standby restores temporary locks.','parents')
}
function system(){list('System Information',[
 row('Recordings',nowPlaying,numString(originalCount)+' tapes'),row('Playback',prefs,'Series2 replica'),row('Storage',messages,localOK?'This browser':'Session only'),row('Sources and sounds',credits),row('Download channel list',exportPlayer)
 ],'<strong>Rewind TV  •  Series2</strong>'+numString(countTime(all().slice(0,originalCount)))+' hours of archival TV. Network Surfing runs a simulated lineup. No live tuner is connected.')}
function clockTime(){return new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}
setInterval(()=>{if(by('clock'))by('clock').textContent=clockTime()},15000);

