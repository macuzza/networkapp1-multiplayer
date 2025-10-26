const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const app = express();
const server = http.createServer(app);

const PUBLIC_DIR = path.join(__dirname, 'public');
app.use(express.static(PUBLIC_DIR));

const wss = new WebSocketServer({ server, path: '/ws' });

const playersById = new Map();

function nowMs() {
  return Date.now();
}

function randomId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

wss.on('connection', (ws) => {
  const playerId = randomId();
  playersById.set(playerId, {
    id: playerId,
    x: 0,
    y: 0,
    angle: 0,
    updatedAt: nowMs(),
  });

  ws.send(JSON.stringify({ type: 'welcome', id: playerId }));

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'state' && typeof msg.id === 'string') {
        const p = playersById.get(msg.id);
        if (p) {
          if (Number.isFinite(msg.x)) p.x = msg.x;
          if (Number.isFinite(msg.y)) p.y = msg.y;
          if (Number.isFinite(msg.angle)) p.angle = msg.angle;
          p.updatedAt = nowMs();
        }
      }
    } catch (_) {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    playersById.delete(playerId);
  });
});

function broadcastWorld() {
  const world = { type: 'world', players: Array.from(playersById.values()) };
  const payload = JSON.stringify(world);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(payload);
    }
  }
}

setInterval(broadcastWorld, 1000 / 15);

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});


