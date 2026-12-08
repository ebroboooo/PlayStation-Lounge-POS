#!/usr/bin/env node
/*
 * LoungeLink POS - device lock bridge
 * -----------------------------------
 * Runs on the POS PC (the one with the cashier screen) and answers one question for
 * every gaming PC on the same network: "what is happening in room X right now?"
 *
 * The POS page posts its session state here; the agents on the gaming PCs read it.
 * Everything stays on the local network. No internet, no accounts, no cloud.
 *
 *   node bridge.js                 start with config.json next to this file
 *   node bridge.js --config my.json
 *   node bridge.js --port 8098     override the port
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULTS = {
  port: 8098,
  bind: '0.0.0.0',
  // Shared secret. When set, the POS must send the same value and unknown callers are
  // refused. Leave empty on a trusted private network.
  token: '',
  // How long the last known state is considered fresh by the agents (seconds).
  staleAfterSeconds: 90
};

function loadConfig() {
  const argIndex = process.argv.indexOf('--config');
  const file = argIndex > -1 ? process.argv[argIndex + 1] : path.join(__dirname, 'config.json');
  let cfg = { ...DEFAULTS };
  try {
    if (fs.existsSync(file)) {
      Object.assign(cfg, JSON.parse(fs.readFileSync(file, 'utf8')));
    } else {
      console.log('No config file at ' + file + ' - using defaults.');
    }
  } catch (err) {
    console.error('Could not read ' + file + ': ' + err.message);
    process.exit(1);
  }
  const portArg = process.argv.indexOf('--port');
  if (portArg > -1) cfg.port = Number(process.argv[portArg + 1]);
  return cfg;
}

const config = loadConfig();

// The whole state the agents need, replaced on every POS update.
let state = {
  app: 'LoungeLink POS',
  version: 1,
  updatedAt: 0,
  businessName: '',
  rooms: []
};
let lastSeenAt = 0;
let updates = 0;

const STATE_FILE = path.join(__dirname, 'state.json');
let saveTimer = null;

function saveStateSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.writeFileSync(STATE_FILE, JSON.stringify({ ...state, savedAt: Date.now() }));
    } catch (err) {
      console.error('Could not write state.json: ' + err.message);
    }
  }, 2000);
}

function loadSavedState() {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (saved && Array.isArray(saved.rooms)) {
      state = { ...state, ...saved };
      lastSeenAt = saved.savedAt || 0;
      console.log('Loaded the last saved state (' + state.rooms.length + ' rooms) so agents are not left blank after a restart.');
    }
  } catch (err) {
    console.error('Could not read state.json: ' + err.message);
  }
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-POS-Token');
  res.setHeader('Access-Control-Max-Age', '600');
}

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) });
  res.end(text);
}

function tokenOk(req) {
  if (!config.token) return true;
  return req.headers['x-pos-token'] === config.token;
}

function cleanRooms(rooms) {
  if (!Array.isArray(rooms)) return [];
  return rooms.map((room) => ({
    roomId: String(room.roomId || ''),
    roomName: String(room.roomName || ''),
    status: ['idle', 'active', 'paused'].includes(room.status) ? room.status : 'idle',
    limitMinutes: typeof room.limitMinutes === 'number' ? room.limitMinutes : null,
    remainingSeconds: typeof room.remainingSeconds === 'number' ? Math.max(0, Math.round(room.remainingSeconds)) : null,
    elapsedSeconds: typeof room.elapsedSeconds === 'number' ? Math.max(0, Math.round(room.elapsedSeconds)) : 0
  })).filter((room) => room.roomId);
}

const server = http.createServer((req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'GET' && (url.pathname === '/state' || url.pathname === '/')) {
    send(res, 200, {
      ...state,
      bridgeNow: Date.now(),
      ageSeconds: lastSeenAt ? Math.round((Date.now() - lastSeenAt) / 1000) : null,
      stale: !lastSeenAt || Date.now() - lastSeenAt > config.staleAfterSeconds * 1000
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    send(res, 200, {
      ok: true,
      updates,
      rooms: state.rooms.length,
      lastUpdateSecondsAgo: lastSeenAt ? Math.round((Date.now() - lastSeenAt) / 1000) : null
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/state') {
    if (!tokenOk(req)) {
      send(res, 401, { ok: false, error: 'BAD_TOKEN' });
      return;
    }
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 512 * 1024) req.destroy();
    });
    req.on('end', () => {
      try {
        const posted = JSON.parse(body);
        state = {
          app: 'LoungeLink POS',
          version: 1,
          updatedAt: Number(posted.updatedAt) || Date.now(),
          businessName: String(posted.businessName || ''),
          rooms: cleanRooms(posted.rooms)
        };
        lastSeenAt = Date.now();
        updates += 1;
        saveStateSoon();
        send(res, 200, { ok: true, rooms: state.rooms.length });
      } catch (err) {
        send(res, 400, { ok: false, error: 'BAD_JSON' });
      }
    });
    return;
  }

  send(res, 404, { ok: false, error: 'NOT_FOUND' });
});

function localAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

loadSavedState();

server.listen(config.port, config.bind, () => {
  const addresses = localAddresses();
  console.log('');
  console.log('LoungeLink POS - device lock bridge is running.');
  console.log('');
  console.log('  On this PC:            http://localhost:' + config.port + '/state');
  for (const address of addresses) {
    console.log('  On the gaming PCs:     http://' + address + ':' + config.port + '/state');
  }
  console.log('');
  console.log('Type one of the "gaming PCs" addresses into config.json of every agent, as bridgeUrl.');
  console.log('Keep this window open while the lounge is working. Close it to stop.');
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('Port ' + config.port + ' is already used. Close the other copy or start with --port 8099.');
  } else {
    console.error('Bridge error: ' + err.message);
  }
  process.exit(1);
});
