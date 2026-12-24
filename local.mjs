// Optional home-network server. Serve only player files and the WS endpoint.
import server from './api/room.js';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname } from 'node:path';
const port = Number(process.env.PORT || 8030);
const publicFiles = new Set(['index.html','styles.css','catalog.js','sounds.js','phone-libs.js','main.js','menu.js','library.js','options.js','actions.js','phone.js','channels.csv']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.wav':'audio/wav','.csv':'text/csv','.txt':'text/plain'};
server.removeAllListeners('request');
server.on('request',async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method))throw Error();
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!publicFiles.has(file)&&!/^assets\/(covers\/[\w-]+\.jpg|sounds\/[\w-]+\.wav|handwriting\.ttf|OFL\.txt)$/.test(file))throw Error();
  const bytes=await readFile(new URL(file, import.meta.url));
  res.writeHead(200,{'Content-Type':types[extname(file)],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Length':bytes.length});
  res.end(req.method==='HEAD'?undefined:bytes)
 }catch{res.writeHead(404);res.end('File unavailable')}
});
server.listen(port,'0.0.0.0',()=>{
 console.log('Open the same address on both devices. Use only on your trusted home network.');
 for(const net of Object.values(networkInterfaces()).flat()){
  if(net.family==='IPv4'&&!net.internal)console.log('http://'+net.address+':'+port+'/')
 }
});

