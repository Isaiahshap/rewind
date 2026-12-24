// Exercise both copies of the actual client logic against a single live relay.
// Only the TV, media and DOM adapters are stubbed.
import { test } from 'node:test';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createRoomServer } from '../api/room.js';
const js=readFileSync(new URL('../phone.js',import.meta.url),'utf8');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){
 for(let i=0;i<180;i++){if(f())return;await delay(25)}
 throw Error('Timed out waiting for '+f.toString())
}
function createDevice(origin,mobile=false){
 const no=()=>{}, actions=[],links=[],nodes={}, timers=[];
 const by=id=>nodes[id]??={
  classList:{contains:()=>false,add:no,remove:no},open:false,hidden:true,
  showModal(){this.open=true},close(){this.open=false},
  querySelectorAll(){return [{dataset:{send:'pause'}}]},
  addEventListener(key,fn){this[key]=fn}
 };
 class Client extends WebSocket{ constructor(url){super(url,{origin});this.on('error',no);links.push(this)} }
 const ctx={location:new URL(origin),window:{scrollTo:no},document:{body:by('body')},
  WebSocket:Client,addEventListener:no,library:by('book'),originalCount:100,
  crypto:webcrypto,by,$:by,setTimeout:(f,t)=>{const id=setTimeout(f,t);timers.push(id);return id},
  clearTimeout,setInterval,clearInterval,URL,matchMedia:()=>({matches:mobile}),
  notify:no,esc:String,sfx:no,ix:0,power:true,blocked:()=>false,mode:0,scan:0,
  tape:()=>({station:'History',series:'Modern Marvels',title:'Concept Cars'}),
  ch:()=>21,digits:'',failed:false,active:null,pos:5,db:{volume:.75},hms:String,
  duration:()=>1212,freeze:no,closeBook:no,temporaryList:null,phoneCommand:false,
  keyAction:k=>actions.push(k),tune:i=>actions.push(i),timers:{}};
 const api=runInNewContext(js+'\n;Remote',ctx);
 return {api,by,actions,links,stop(){by('endCall').onclick();links.forEach(x=>x.terminate());timers.forEach(clearTimeout)}}
}
test('Phone pairing, TV approval, playback status, tuning and reconnection',{timeout:12000},async t=>{
 const server=createRoomServer();
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const address='http://127.0.0.1:'+server.address().port;
 const tv=createDevice(address),phone=createDevice(address,true);
 t.after(()=>{tv.stop();phone.stop();server.close()});
 tv.api.open();phone.api.open();
 const code=tv.by('pairView').innerHTML.match(/(\d{4} \d{4})/)[0];
 phone.by('pairInput').value=code;
 phone.by('joinForm').onsubmit({preventDefault(){}});
 await until(()=>phone.by('pairTitle').textContent==='Confirm on the TV');
 assert.equal(phone.by('pairView').innerHTML.match(/>\d{4}</)[0],tv.by('pairView').innerHTML.match(/>\d{4}</)[0]);
 phone.links.at(-1).send(JSON.stringify({type:'key',key:'pause'}));await delay(60);
 assert.deepEqual(tv.actions,[]);
 tv.by('consent').onclick();
 await until(()=>phone.by('phoneTitle').textContent==='Modern Marvels');
 const pause=()=>phone.by('handset').click({target:{closest:()=>({dataset:{send:'pause'}})}});
 pause();phone.api.watch(23);
 await until(()=>tv.actions.length===2);
 assert.deepEqual(tv.actions,['pause',23]);
 tv.links[0].terminate();
 await until(()=>phone.links.length>1&&tv.links.length>1&&phone.by('phoneState').textContent==='Paused');
 pause();await until(()=>tv.actions.length===3);
 assert.equal(tv.actions[2],'pause');
 phone.by('endCall').onclick();await until(()=>tv.by('phoneLabel').textContent==='Pair phone');
});

