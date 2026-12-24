'use strict';
// Phone Link. PeerServer is used for discovery only. All commands require local TV approval.
const phonePair = () => Remote.open();
const sendTape = i => Remote.watch(i);
const sendShelf = () => Remote.watch(results[0],results);
const Remote=(()=>{
 const box=by('pair'),panel=by('pairView'),hand=by('handset'),seekbar=by('phoneSeek');
 const commands=new Set([...hand.querySelectorAll('[data-send]')].map(el=>el.dataset.send).concat('0 1 2 3 4 5 6 7 8 9 clear enter'.split(' ')));
 const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x%10).join('');
 const endpoint='rewindtv-s2-'+location.hostname.replace(/[^a-z0-9]/gi,'-').slice(0,42)+'-';
 const ttl=300000;
 let live=null,scrubbing=false,originalTitle=document.title;
 function view(title,html,msg=''){
  by('pairTitle').textContent=title;panel.innerHTML=html;status(msg);
  if(!box.open)box.showModal()
 }
 function status(text){by('pairMsg').textContent=text}
 function button(id,title,ok=false){return '<button type="button" id="'+id+'" class="'+(ok?'accept':'')+'">'+title+'</button>'}
 function clearURL(){if(location.hash.startsWith('#remote'))try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
 function stop(tell=true){
  let s=live;live=null;
  if(s){
   if(tell&&s.send)try{s.send({type:'end'})}catch{}
   clearTimeout(s.retryTimer);s.ws?.close();s.bus?.close();clearInterval(s.ticker);clearTimeout(s.timer);
   s.conn?.close();s.peer?.destroy()
  }
  if(!hand.hidden){
   if(library.open)closeBook(false);
   hand.hidden=true;document.body.classList.remove('phoneMode');document.title=originalTitle
  }
  by('pairPhone').classList.remove('linked');by('phoneLabel').textContent='Pair phone';
  clearURL();if(box.open)box.close();scrubbing=false
 }
 function ended(s,reason){
  if(live!==s)return;
  const paired=s.approved;
  stop(false);
  if(s.tv&&paired){notify('Phone disconnected');return}
  view('Phone remote','<p>'+esc(reason)+'</p>'+button('again',s.tv?'New pairing code':'Enter TV code',true)+button('returnTV','Return to TV'));
  by('again').onclick=s.tv?host:()=>join(s.code);
  by('returnTV').onclick=()=>stop()
 }
 function state(s){
  if(live!==s||!s.approved||!s.tv)return;
  const tvTape=tape(),privateShow=blocked(ix)||tvTape.url;
  const display=by('passBox').open?'Enter PIN on TV':!power?'Standby':library.open?'TV Listings':active?menu.querySelector('h1')?.textContent||'TiVo':failed?'Unavailable':scan?(scan>0?'FF ':'REW ')+[0,3,18,60][Math.abs(scan)]+'×':mode===.25?'Slow':mode?(v.readyState<3?'Loading':'Playing'):'Paused';
  transmit(s,{type:'state',ch:digits||ch(ix),station:tvTape.station,title:privateShow?'Private recording':tvTape.series,sub:privateShow?'':tvTape.title,elapsed:Math.floor(pos),end:Math.floor(duration()),volume:db.mute?'Muted':'Vol '+Math.round(db.volume*100),display,seekable:!active&&power&&!library.open&&!privateShow&&!by('passBox').open})
 }
 function updateScreen(d){
  by('phoneCh').textContent='CH '+d.ch+'   '+d.station;
  by('phoneTitle').textContent=d.title;by('phoneVol').textContent=d.volume;
  by('phoneSub').textContent=d.sub;by('phoneState').textContent=d.display;
  by('phoneEnd').textContent=hms(d.end);seekbar.disabled=!d.seekable;seekbar.max=d.end;
  if(!scrubbing){by('phoneTime').textContent=hms(d.elapsed);seekbar.value=d.elapsed}
 }
 function transmit(s,data){
  if(!s||live!==s||!s.send)return;
  try{s.send(data)}catch{ended(s,'Connection lost. Pair again on the TV.')}
 }
 function act(d){
  if(box.open||by('passBox').open)return;
  if(library.open){if(d.type==='key'&&['back','clear'].includes(d.key)){closeBook();return}closeBook(false)}
  if(d.type==='tune'&&Number.isInteger(d.i)&&d.i>=0&&d.i<originalCount){
   if(!power)turnOn();digits='';temporaryList=null;clearTimeout(timers.digit);
   if(Array.isArray(d.ids)&&d.ids.length<=originalCount&&d.ids.includes(d.i)&&d.ids.every(i=>Number.isInteger(i)&&i>=0&&i<originalCount)){
    startShelf(d.ids,'Phone listings',d.i)
   }else tune(d.i);
  }else if(d.type==='seek'&&!active&&power&&!blocked(ix)&&Number.isFinite(d.pos)){
   seek(clamp(d.pos,0,duration()))
  }else if(d.type==='key'&&commands.has(d.key)){
   if(active?.title==='Restart or Reset System')return;
   if(!power&&d.key!=='power')turnOn();
   if(/^\d$/.test(d.key)&&active)exitMenu(false);
   phoneCommand=true;
   try{keyAction(d.key)}finally{phoneCommand=false}
  }
 }
 function start(s){
  clearTimeout(s.timer);s.approved=true;s.last=Date.now();
  if(box.open)box.close();
  if(s.tv){
   by('pairPhone').classList.add('linked');by('phoneLabel').textContent='Phone linked';
   notify('Phone remote connected');sfx('plwing');
   s.secret=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
   transmit(s,{type:'ready',secret:s.secret});state(s)
  }else{
   clearURL();freeze();if(active)exitMenu(false);
   if(document.body.classList.contains('cinema'))full();
   document.body.classList.add('phoneMode');hand.hidden=false;
   document.title='Remote • Rewind TV';window.scrollTo(0,0)
  }
  s.ticker=setInterval(()=>{
   if(s!==live)return;
   if(Date.now()-s.last>150000){ended(s,'The link timed out. Pair your phone again.');return}
   if(s.tv)state(s);else transmit(s,{type:'ping'})
  },s.tv?950:5000)
 }
 function receive(s,d){
  if(s!==live||!d||typeof d!=='object')return;
  s.last=Date.now();
  if(d.type==='end')return ended(s,'Remote disconnected. You can pair again from the TV.');
  if(!s.approved){
   if(!s.tv&&s.verified&&d.type==='ready'&&/^[0-9a-f]{32}$/.test(d.secret)){s.secret=d.secret;start(s)}
   if(!s.tv&&d.type==='verify'&&/^\d{4}$/.test(d.num)){
    s.verified=true;clearTimeout(s.timer);s.timer=setTimeout(()=>ended(s,'The TV didn’t confirm in time.'),75000);
    view('Confirm on the TV','<p>Check that this number matches, then select <strong>Allow</strong> on your TV.</p><b class="pairCode">'+d.num+'</b>'+button('cancelLink','Cancel'));
    by('cancelLink').onclick=()=>stop()
   }
   return
  }
  if(s.tv&&d.type!=='ping'){act(d);state(s)}
  else if(!s.tv&&d.type==='state')updateScreen(d)
 }
 function linked(s,send){
  if(s!==live||s.send)return;
  s.send=send;
  clearTimeout(s.timer);s.timer=setTimeout(()=>ended(s,'Pairing expired. Please try again.'),75000);
  if(!s.tv){status('Waiting for TV approval…');return}
  const check=random(4);
  view('Allow this remote?','<p>Only allow a phone showing this number.</p><b class="pairCode">'+check+'</b>'+button('consent','Allow',true)+button('deny','Decline'));
  by('consent').onclick=()=>start(s);by('deny').onclick=()=>stop();
  transmit(s,{type:'verify',num:check})
 }
 function cloud(s){
  if(s!==live||s.send||s.peer)return;
  const offline=()=>{
   if(s!==live||s.send||s.ws?.readyState===1)return;
   status(s.tv?'Pairing service unreachable. Check your connection or try a new code.':'Could not reach the TV. Check the code and make sure both devices are online.')
  };
  if(!window.Peer||!window.RTCPeerConnection)return offline();
  let p;
  try{
   p=s.peer=new Peer(s.tv?endpoint+s.code:'rewind-phone-'+random(30),{secure:true,debug:1})
  }catch{return offline()}
  function attach(c){
   if(!c)return offline();
   if(live!==s||s.send){c.close();return}
   status('Connecting to the other screen…');
   c.on('open',()=>{
    if(live!==s||s.send){c.close();return}
    s.conn=c;linked(s,d=>c.send(d));s.ws?.close()
   });
   c.on('data',d=>{if(c===s.conn)receive(s,d)});
   const drop=()=>{if(c===s.conn)ended(s,'Connection lost. Pair again on the TV.');else if(!s.tv)offline()};
   c.on('close',drop);c.on('error',drop)
  }
  p.on('open',()=>{
   if(live!==s||s.send)return;
   if(s.tv)status('Ready for one remote. This code expires in 5 minutes.');
   else attach(p.connect(endpoint+s.code,{reliable:true,serialization:'json'}))
  });
  p.on('connection',c=>s.tv?attach(c):c.close());
  p.on('disconnected',()=>{if(s===live&&!s.send)offline()});
  p.on('error',e=>{if(s===live&&!s.send){if(e.type==='unavailable-id'&&s.tv)ended(s,'This code is in use. Choose another.');else offline()}})
 }
 // A Vercel project includes a same-origin WebSocket relay. Direct connections
 // are kept as a fallback for static hosting or separate function instances.
 function relay(s,room,resume=false){
  if(s!==live||(!resume&&s.send))return;
  let ws;
  try{
   const url=new URL('/api/room',location.href);
   url.protocol=location.protocol==='https:'?'wss:':'ws:';
   ws=s.ws=new WebSocket(url)
  }catch{if(!resume)cloud(s);return}
  const send=d=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(d))};
  const current=()=>s===live&&ws===s.ws;
  ws.onopen=()=>{if(current())send({join:s.tv?'tv':'phone',room});else ws.close()};
  ws.onmessage=({data})=>{
   if(!current())return;
   if(data==='waiting'){
    if(!resume&&s.tv)status('Ready for one remote. This code expires in 5 minutes.');
    if(resume) s.retryTimer=setTimeout(()=>{if(current()&&s.recovering)ws.close()},3200);
    return
   }
   if(data==='paired'){
    if(resume){
     clearTimeout(s.retryTimer);s.send=send;s.recovering=false;s.last=Date.now();
     if(s.tv){notify('Phone reconnected');state(s)}else transmit(s,{type:'ping'});
    }else{
     if(s.send)return ws.close();
     s.relay=true;linked(s,send);
     s.peer?.destroy()
    }
    return
   }
   if(data==='away'){s.send=null;ws.close();return}
   if(!s.relay||!s.send)return;
   let d;try{d=JSON.parse(data)}catch{return}
   receive(s,d)
  };
  ws.onclose=()=>{
   if(!current())return;
   if(!s.relay){
    if(!s.send)cloud(s);
    return
   }
   s.send=null;
   if(!s.approved||!s.secret)return ended(s,'The connection closed. Pair again on the TV.');
   clearTimeout(s.retryTimer);
   if(!s.recovering){
    s.recovering=true;s.since=Date.now();
    if(s.tv)notify('Reconnecting phone…');else by('phoneState').textContent='Reconnecting…'
   }
   if(Date.now()-s.since>24000)return ended(s,'Connection lost. Pair again on the TV.');
   s.retryTimer=setTimeout(()=>relay(s,s.secret,true),550+Math.random()*350)
  }
 }
 // Two tabs on one device also work without an external network connection.
 function sameDevice(s){
  if(!window.BroadcastChannel)return;
  try{
   const bus=s.bus=new BroadcastChannel(endpoint+s.code);
   const token=random(30);
   bus.onmessage=({data:m})=>{
    if(s!==live||!m)return;
    if(s.tv&&!s.send&&m.hello&&/^\d{30}$/.test(m.hello)){
     s.token=m.hello;s.local=true;
     bus.postMessage({welcome:s.token});
     linked(s,data=>bus.postMessage({to:s.token,data}));s.peer?.destroy()
    }else if(!s.tv&&!s.send&&m.welcome===token){
     s.local=true;linked(s,data=>bus.postMessage({from:token,data}));s.peer?.destroy()
    }else if(s.local&&(s.tv?m.from===s.token:m.to===token))receive(s,m.data)
   };
   if(!s.tv)bus.postMessage({hello:token})
  }catch{}
 }

 const hasServer=true;
 function connectPair(tv,code){
  const s=live={tv,code,send:null,approved:false};
  s.timer=setTimeout(()=>ended(s,tv?'That TV code expired.':'Could not reach this TV. Verify the code and try the same Wi-Fi network.'),tv?ttl:23000);
  if(hasServer&&/^https?:$/.test(location.protocol)){
   relay(s,'0'.repeat(24)+code);
   setTimeout(()=>{if(live===s&&!s.send)cloud(s)},tv?1200:2900)
  }else{
   sameDevice(s);
   if(tv)cloud(s);else setTimeout(()=>cloud(s),200)
  }
 }
 function host(){
  stop();const code=random(8);
  const publicURL=location.protocol.startsWith('http')&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const address=location.origin+location.pathname+'#remote='+code;
  view('Pair phone','<p>'+(publicURL?'Scan with your camera, or open this website on your phone and enter the TV code.':'Open the hosted site on your phone. Choose <b>Pair phone</b> and enter this TV code.')+'</p><div id="pairQR"></div><b class="pairCode">'+code.slice(0,4)+' '+code.slice(4)+'</b>'+button('useRemote','Use this device as remote',true)+button('newCode','New TV code'),'Connecting to the pairing service…');
  if(publicURL)try{const qr=qrcode(0,'M');qr.addData(address);qr.make();by('pairQR').innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true,alt:'Scan to pair your phone'})}catch{}
  by('useRemote').onclick=()=>join();by('newCode').onclick=host;connectPair(true,code)
 }
 function join(code=''){
  stop();
  view('Use as remote','<p>Choose <b>Pair phone</b> on your TV, then enter the eight digits shown there.</p><form id="joinForm"><input id="pairInput" inputmode="numeric" type="text" autocomplete="off" aria-label="TV code" placeholder="0000 0000" maxlength="9" required><button class="accept">Connect to TV</button></form>'+button('useTV','Use this device as TV'));
  const input=by('pairInput');input.value=code;
  by('useTV').onclick=host;
  by('joinForm').onsubmit=e=>{
   e.preventDefault();
   const val=input.value.replace(/\s/g,'');
   if(!/^[0-9]{8}$/.test(val)){status('Enter all eight digits.');return}
   dial(val)
  }
 }
 function dial(code){
  stop();
  view('Connecting to TV','<p>Keep both screens open.</p>'+button('returnForm','Change TV code'),'Looking for the TV…');
  by('returnForm').onclick=()=>join(code);connectPair(false,code)
 }
 function open(){
  if(phoneCommand)return;
  if(live?.approved){
   view('Phone connected','<p>Your phone is controlling this TV.</p>'+button('continueTV','Keep watching',true)+button('unpair','Disconnect phone'));
   by('continueTV').onclick=()=>box.close();by('unpair').onclick=()=>stop();return
  }
  if(matchMedia('(pointer:coarse) and (max-width: 950px), (max-width:700px)').matches)join();else host()
 }
 function dismiss(){if(live?.approved)box.close();else stop()}
 by('pairPhone').onclick=open;by('pairClose').onclick=dismiss;
 box.oncancel=e=>{e.preventDefault();dismiss()};
 $('[data-pair]').onclick=open;
 by('endCall').onclick=()=>stop();
 by('padNumbers').innerHTML='1 2 3 4 5 6 7 8 9 Clear 0 Enter'.split(' ').map(k=>'<button data-send="'+k.toLowerCase()+'">'+k+'</button>').join('');
 by('phoneNum').onclick=()=>{
  const show=by('padNumbers').hidden;
  by('padNumbers').hidden=!show;by('padKeys').hidden=show;by('phoneNum').textContent=show?'Arrows':'123'
 };
 by('phoneFind').onclick=()=>{by('favs').checked=false;openBook()};
 hand.addEventListener('click',e=>{
  const b=e.target.closest('[data-send]');if(!b)return;
  transmit(live,{type:'key',key:b.dataset.send})
 });
 seekbar.oninput=()=>{scrubbing=true;by('phoneTime').textContent=hms(+seekbar.value)};
 seekbar.onchange=()=>{scrubbing=false;transmit(live,{type:'seek',pos:+seekbar.value})};
 seekbar.onpointercancel=()=>scrubbing=false;
 function watch(i,ids){
  closeBook(false);transmit(live,{type:'tune',i,ids})
 }
 library.addEventListener('click',e=>{
  if(hand.hidden)return;
  const target=e.target.closest('[data-quick],[data-watch]');if(!target)return;
  if(target.dataset.quick)setQuery(target.dataset.quick);else watch(+target.dataset.watch)
 });
 addEventListener('pagehide',()=>stop());
 function deepLink(){const match=location.hash.match(/^#remote=(\d{8})$/);if(match)dial(match[1]);else if(location.hash==='#remote')join()}
 addEventListener('hashchange',deepLink);deepLink();
 return {open,watch}
})();

