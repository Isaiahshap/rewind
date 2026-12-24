'use strict';
// Indexed once so text search stays responsive even on large collections.
const library=by('book'),PAGE=32;
let results=[],sheet=0,wasPlaying=false,temporaryList=null;
function channelTitle(t){
 if(t.url)return t.title;
 if(t.title===t.series||t.title.toLowerCase().includes(t.series.toLowerCase()))return t.title;
 return t.series+' · '+t.title
}
function spanTime(t){const n=Math.round(t.seconds/60);return n<60?n+' min':Math.floor(n/60)+'h '+pad(n%60)+'m'}
const normal=s=>String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
const searchIndex=[];
function indexFor(i){
 const t=tapes[i];
 return searchIndex[i]??=normal([ch(i),t.series,t.title,t.station,t.town,t.category,t.date,pretty(t),t.note,...t.chapters.map(c=>c[1]),t.tags||''].join(' '))
}
function matches(q){
 const words=normal(q).split(' ').filter(Boolean);
 if(/^#\d+$/.test(q.trim())){const i=+q.trim().slice(1)-3;return tapes[i]?[i]:[]}
 return all().filter(i=>words.every(word=>indexFor(i).includes(word)))
}
const numString=n=>n.toLocaleString('en-US');
const countTime=list=>Math.round(list.reduce((a,i)=>a+tapes[i].seconds,0)/3600);
function groups(field,ids=all()){
 let map=new Map();
 for(let i of ids){let tag=field==='year'?tapes[i].date.slice(0,4):tapes[i][field];if(!tag)continue;
 if(!map.has(tag))map.set(tag,[]);map.get(tag).push(i)}
 return [...map].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}))
}
function setupBook(){
 for(let [key,field,label] of [['network','station','All networks'],['genre','category','All genres'],['year','year','All years']]){
  let old=by(key).value;by(key).innerHTML='<option value="">'+label+'</option>'+groups(field).map(([v,ids])=>'<option value="'+esc(v)+'">'+esc(v)+' ('+ids.length+')</option>').join('');
  by(key).value=old
 }
 by('totals').textContent=numString(originalCount)+' recordings  /  '+numString(countTime(all().slice(0,originalCount)))+' hours';
 by('paperCount').textContent=numString(originalCount)+' recordings';
 by('shortcuts').innerHTML=['Modern Marvels','The Simpsons','MythBusters','Cartoon Network','Nickelodeon','TechTV','Friends','The Weather Channel','Food Network','ESPN','NOVA','Discovery','The Office','Adult Swim','Disney Channel','X-Play'].map(s=>'<button data-quick="'+esc(s)+'">'+esc(s)+'</button>').join('')
}
function setQuery(q=''){
 by('find').value=q;
 for(let k of ['network','genre','year'])by(k).value='';
 for(let k of ['hasAds','longTapes','favs'])by(k).checked=false;
 refreshBook()
}
function refreshBook(){
 const query=by('find').value,network=by('network').value,genre=by('genre').value,year=by('year').value;
 const ads=by('hasAds').checked,long=by('longTapes').checked,fav=by('favs').checked;
 results=matches(query).filter(i=>{
  let t=tapes[i];return (!network||t.station===network)&&(!genre||t.category===genre)&&(!year||t.date.startsWith(year))&&(!ads||t.ads)&&(!long||t.seconds>=10800)&&(!fav||db.ratings[i]>0)
 });
 document.querySelectorAll('[data-quick]').forEach(b=>b.classList.toggle('chosen',b.dataset.quick===query));
 sheet=0;renderBook()
}
function renderBook(){
 let count=results.length;
 sheet=clamp(sheet,0,Math.max(0,Math.ceil(count/PAGE)-1));
 const from=sheet*PAGE,to=Math.min(count,from+PAGE);
 by('resCount').textContent=numString(count)+(count===1?' tape':' tapes');
 by('prev').disabled=!sheet;by('next').disabled=to===count;
 by('sheet').textContent=count?numString(from+1)+' – '+numString(to)+' of '+numString(count):'0 results';
 by('shuffle').disabled=by('surf').disabled=!count;
 by('entries').innerHTML=results.slice(from,to).map(i=>{
  let t=tapes[i],f=db.ratings[i]>0;
  return `<div class="listing ${ix===i?'current':''}"><button class="num" data-watch="${i}" aria-label="Watch channel ${ch(i)}"><b>${ch(i)}</b><span>${esc(t.station)}</span></button><button class="name" data-watch="${i}">${t.ads?'<em>ADS</em> ':''}<b>${esc(t.series)}</b> ${t.title===t.series?'':' · '+esc(t.title)}<small>${esc(t.category)} · ${spanTime(t)}${t.chapters.length>1?' · '+t.chapters.length+' chapters':''}${db.pos[i]?' · Resume '+hms(db.pos[i]):''}</small></button><time>${esc(pretty(t))}</time><button data-fav="${i}" class="fav" aria-pressed="${f}" aria-label="Favorite ${esc(t.title)}">${f?'★':'☆'}</button><button class="about" data-about="${i}">Info</button></div>`
 }).join('')||'<p>No matching tapes. Try a shorter search or clear the filters.</p>';
 by('entries').scrollTop=0
}
function openBook(q){
 if(library.open)return;
 wasPlaying=!!(mode||scan);
 if(!active)freeze();
 if(typeof q==='string')setQuery(q);else refreshBook();
 library.showModal();by('closeBook').focus({preventScroll:true})
}
function closeBook(resume=true){
 if(library.open)library.close();
 if(resume&&wasPlaying&&!active)play();
 wasPlaying=false
}
function startShelf(ids,name,first){
 if(!ids.length)return notify('No channels in this list');
 temporaryList={ids:[...ids],name};db.dial=0;saved();tune(first??ids[0])
}
function clearShelf(){temporaryList=null;db.dial=0;db.filter=0;saved();if(active)render();notify('All channels')}
by('closeBook').onclick=()=>closeBook();
library.oncancel=e=>{e.preventDefault();closeBook()};
by('find').oninput=refreshBook;
for(let k of ['network','genre','year','hasAds','longTapes','favs'])by(k).onchange=refreshBook;
by('resetBook').onclick=()=>setQuery();
by('prev').onclick=()=>{sheet--;renderBook()};
by('next').onclick=()=>{sheet++;renderBook()};
by('shuffle').onclick=()=>{if(!by('handset').hidden)return sendTape(results[Math.floor(Math.random()*results.length)]);closeBook(false);temporaryList=null;tune(results[Math.floor(Math.random()*results.length)])};
by('surf').onclick=()=>{if(!by('handset').hidden)return sendShelf();closeBook(false);startShelf(results,'Channel guide');notify('CH + / −  ·  '+results.length+' tapes',2200)};
library.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b||!by('handset').hidden)return;
 const d=b.dataset;
 if(d.quick){setQuery(d.quick);return}
 if(d.watch!=null){closeBook(false);temporaryList=null;tune(+d.watch);return}
 if(d.about!=null){const resume=wasPlaying;closeBook(false);details(+d.about);if(resume)menuPlay=true;return}
 if(d.fav!=null){let i=+d.fav;db.ratings[i]=db.ratings[i]>0?0:1;saved();sfx(db.ratings[i]?'upper':'pock');if(by('favs').checked)refreshBook();else{b.textContent=db.ratings[i]?'★':'☆';b.setAttribute('aria-pressed',String(!!db.ratings[i]))}}
});
function lineup(field,title){
 let li=groups(field);
 list(title,li.map(([key,ids])=>row(key,()=>shelf(key,ids),ids.length)), '', '<button data-k="book">Open full channel guide</button>')
}
function shelf(name,ids){
 list(name,()=>[row('Watch this lineup',()=>startShelf(ids,name),ids.length),row('Shuffle this lineup',()=>startShelf(mix(ids),name)),...ids.map(i=>item(i))],'','PLAY to watch   •   CH to page')
}
function mix(ids){
 let copy=[...ids];
 for(let j=copy.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[copy[j],copy[k]]=[copy[k],copy[j]]}
 return copy
}
function browse(){
 list('Browse Channels',()=>[
 row('Open channel guide',()=>openBook(),numString(originalCount)),row('Network Surfing',stationGuide),row('Browse by network',()=>lineup('station','Networks')),
 row('Browse by genre',()=>lineup('category','Genres')),row('Browse by year',()=>lineup('year','Years')),
 row('Browse by series',()=>lineup('series','Series')),row('Search by Title',()=>search()),row('Favorite channels',()=>shelf('Favorites',all().filter(i=>db.ratings[i]>0))),
 row('Channels with commercials',()=>shelf('With Commercials',all().filter(i=>tapes[i].ads))),
 row('Continue watching',()=>collection('Recently Watched',db.recent)),row('Return to all channels',clearShelf)
 ],'','<button data-k="book">Find a recording</button>')
}
function networkLineup(){
 const map=new Map();
 for(let i of filtered()){const s=tapes[i].station;if(!map.has(s))map.set(s,[]);map.get(s).push(i)}
 return [...map.values()]
}
function playingNow(ids){
 let run=ids.reduce((s,i)=>s+tapes[i].seconds,0);
 let elapsed=(Math.floor(Date.now()/1000)+ids[0]*277)%run;
 for(let i of ids){if(elapsed<tapes[i].seconds)return [i,elapsed];elapsed-=tapes[i].seconds}
 return [ids[0],0]
}
function stationGuide(){
 list('Network Surfing',()=>networkLineup().map(ids=>{
 let [i,start]=playingNow(ids);return row(tapes[i].station+'  ·  '+tapes[i].series,()=>{db.dial=1;temporaryList=null;saved();tune(...playingNow(ids))},stamp(start),i)
 }),'Channel Up and Down switch networks here. Tapes run on a simulated 24-hour schedule. Choose All Channels to go back.','<button data-k="allchannels">All Channels</button>')
}
function channelFlip(d,reset=false){
 if(db.dial&&!temporaryList){
  let nets=networkLineup();if(!nets.length)return;
  let n=nets.findIndex(ids=>ids.includes(ix));
  if(reset&&n>=0){let group=nets[n];tune(group[(group.indexOf(ix)+1)%group.length],0);return}
  tune(...playingNow(nets[(n+d+nets.length)%nets.length]));return
 }
 flip(d,reset)
}
function shortcuts(){
 list('TiVo Shortcuts',[
 row('Channel guide',()=>openBook(),'B'),row('Search for a title',()=>search(),'/'),row('Now Playing',nowPlaying,'N'),
 row('Network surfing',stationGuide),row('Clear channel filters',clearShelf),row('Play a random tape',()=>tune(mix(filtered())[0]),'X'),row('Pair phone',phonePair),row('Remote Control',controls)
 ])
}

