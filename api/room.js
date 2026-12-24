import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

const LIMIT = 40 * 1024;
const OPEN = WebSocket.OPEN;
const other = role => role === 'tv' ? 'phone' : 'tv';

function sameOrigin(req) {
  const host = req.headers.host;
  const protocol = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  if (!host || !['http', 'https'].includes(protocol)) return false;
  return req.headers.origin === protocol + '://' + host;
}

// Rooms live only on this function instance. The browser handles reconnects
// and falls back to its other transport if the two peers land on different ones.
export function createRoomServer(waitMs = 300_000) {
  const rooms = new Map();
  const sockets = new WebSocketServer({
    noServer: true, maxPayload: LIMIT, perMessageDeflate: false
  });
  const server = http.createServer((_req, res) => {
    res.writeHead(426, { Upgrade: 'websocket' });
    res.end('WebSocket upgrade required');
  });

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const deny = status => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if (req.url !== '/api/room') return deny('404 Not Found');
    if (!sameOrigin(req)) return deny('403 Forbidden');
    if (sockets.clients.size >= 512) return deny('503 Service Unavailable');
    sockets.handleUpgrade(req, socket, head, connect);
  });

  function connect(ws) {
    let membership;
    let wait;
    let tokens = 60;
    let previous = performance.now();
    const stopWaiting = () => clearTimeout(wait);
    const startWaiting = ms => {
      stopWaiting();
      wait = setTimeout(() => ws.close(1008, 'Pairing expired'), ms);
      wait.unref();
    };
    startWaiting(Math.min(10_000, waitMs));

    function disconnect() {
      stopWaiting();
      if (!membership) return;
      const { id, role, room } = membership;
      membership = undefined;
      delete room[role];
      const peer = room[other(role)];
      if (!peer) rooms.delete(id);
      else if (peer.ws.readyState === OPEN) {
        peer.ws.send('away');
        peer.startWaiting(waitMs);
      }
    }

    ws.once('close', disconnect);
    ws.on('error', () => ws.terminate());
    ws.on('message', (data, binary) => {
      if (ws.readyState !== OPEN) return;
      if (binary) return ws.close(1003, 'Text only');
      const now = performance.now();
      tokens = Math.min(60, tokens + (now - previous) * 0.03);
      previous = now;
      if (--tokens < 0) return ws.close(1008, 'Too many messages');

      const raw = data.toString('utf8');
      let msg;
      try { msg = JSON.parse(raw); }
      catch { return ws.close(1007, 'Invalid JSON'); }
      if (!msg || typeof msg !== 'object' || Array.isArray(msg))
        return ws.close(1008, 'Expected an object');

      if (!membership) {
        const { join: role, room: id } = msg;
        if (Object.keys(msg).length !== 2 || (role !== 'tv' && role !== 'phone') ||
            typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id))
          return ws.close(1008, 'Invalid join');
        const room = rooms.get(id) || {};
        if (room[role]) return ws.close(1008, 'Role already connected');
        rooms.set(id, room);
        membership = { id, role, room };
        room[role] = { ws, startWaiting, stopWaiting };
        const peer = room[other(role)];
        if (peer?.ws.readyState === OPEN) {
          stopWaiting();
          peer.stopWaiting();
          ws.send('paired');
          peer.ws.send('paired');
        } else {
          startWaiting(waitMs);
          ws.send('waiting');
        }
        return;
      }

      if (Object.hasOwn(msg, 'join')) return ws.close(1008, 'Already joined');
      const peer = membership.room[other(membership.role)]?.ws;
      if (peer?.readyState !== OPEN) return;
      if (peer.bufferedAmount > LIMIT * 8) return ws.close(1013, 'Receiver is busy');
      peer.send(raw);
    });
  }
  return server;
}

export default createRoomServer();
