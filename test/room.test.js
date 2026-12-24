import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { createRoomServer } from '../api/room.js';

const id = '0123456789abcdef'.repeat(2);
const next = async socket => (await once(socket,'message'))[0].toString();
const sendJoin = (socket, join, room = id) => socket.send(JSON.stringify({join,room}));
const timeout = { timeout: 4000 };

async function setup(t, wait) {
  const server = createRoomServer(wait);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  const clients = [];
  t.after(async () => {
    for (const client of clients) client.terminate();
    await new Promise(resolve => server.close(resolve));
  });
  return async (origin = 'http://' + host, path = '/api/room') => {
    const ws = new WebSocket('ws://' + host + path, { origin });
    clients.push(ws);
    await once(ws, 'open');
    return ws;
  };
}

for (const first of ['tv','phone']) test('Bidirectional messages, '+first+' joins first',timeout,async t=>{
  const connect = await setup(t);
  const a = await connect(), b = await connect();
  const second = first === 'tv' ? 'phone' : 'tv';
  sendJoin(a,first);
  assert.equal(await next(a),'waiting');
  a.send('{"ignored":true}');
  const seen = [];
  b.on('message', m=>seen.push(m.toString()));
  const paired = Promise.all([next(a),next(b)]);
  sendJoin(b,second);
  assert.deepEqual(await paired,['paired','paired']);
  const raw = '{ "key": "ff" }';
  a.send(raw);
  assert.equal(await next(b),raw);
  b.send('{"channel":3}');
  assert.equal(await next(a),'{"channel":3}');
  assert.deepEqual(seen,['paired',raw]);
  b.close();
  assert.equal(await next(a),'away');
  const replacement = await connect();
  const again = Promise.all([next(a),next(replacement)]);
  sendJoin(replacement,second);
  assert.deepEqual(await again,['paired','paired']);
});

test('Reject duplicate roles and isolate rooms',timeout,async t=>{
  const connect = await setup(t);
  const a = await connect(), b = await connect(), c = await connect();
  sendJoin(a,'tv');
  assert.equal(await next(a),'waiting');
  sendJoin(b,'phone','a'.repeat(32));
  assert.equal(await next(b),'waiting');
  sendJoin(c,'tv');
  assert.equal((await once(c,'close'))[0],1008);
  a.send('{"notForB":true}');
  const d = await connect();
  sendJoin(d,'tv','a'.repeat(32));
  assert.equal(await next(b),'paired');
});

test('Require same origin and the correct endpoint',timeout,async t=>{
  const connect = await setup(t);
  await assert.rejects(connect('https://other.example'),/403/);
  await assert.rejects(connect(''),/403/);
  await assert.rejects(connect(undefined,'/api/other'),/404/);
});

test('Validate room, role, packet format and size',timeout,async t=>{
  const connect = await setup(t);
  for (const [data,status] of [
    [JSON.stringify({join:'phone',room:'bad'}),1008],
    [JSON.stringify({join:'other',room:id}),1008],
    ['{"key":"pause"}',1008], ['{',1007], [Buffer.from('bad'),1003],
    ['x'.repeat(40 * 1024 + 1),1009]
  ]) {
    const ws = await connect();
    ws.send(data);
    assert.equal((await once(ws,'close'))[0],status);
  }
});

test('Expire an unpaired room and allow reuse',timeout,async t=>{
  const connect = await setup(t,80);
  const ws = await connect();
  sendJoin(ws,'tv');
  assert.equal(await next(ws),'waiting');
  assert.equal((await once(ws,'close'))[0],1008);
  const fresh = await connect();
  sendJoin(fresh,'tv');
  assert.equal(await next(fresh),'waiting');
});

test('Limit bursts of remote commands',timeout,async t=>{
  const connect = await setup(t);
  const ws = await connect();
  sendJoin(ws,'phone');
  assert.equal(await next(ws),'waiting');
  for (let i=0;i<100;i++) ws.send('{"key":"up"}');
  assert.equal((await once(ws,'close'))[0],1008);
});
