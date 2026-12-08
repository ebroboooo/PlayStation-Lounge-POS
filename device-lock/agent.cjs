#!/usr/bin/env node
/*
 * LoungeLink POS - device lock agent
 * ----------------------------------
 * Runs on ONE gaming PC (one copy per room) and keeps that PC honest:
 *
 *   - no session for this room yet        -> the screen is locked, waiting for the cashier
 *   - session running                     -> the lock screen closes, the player has the PC
 *   - session paused by the cashier       -> locked again, with the time left on the screen
 *   - session time is over                -> locked again, "time is up, call the cashier"
 *   - cannot reach the POS for a while    -> locked (fail-safe), with a clear message
 *
 * The lock screen is a full-screen local page (http://127.0.0.1:8099) shown by Edge/Chrome
 * in kiosk mode. The agent relaunches it if somebody closes it while the room is locked.
 * A manager PIN on the lock screen releases the PC for a few minutes (maintenance, or a
 * customer who wants extra time before the cashier extends the session).
 *
 * Everything runs on the local network. No internet, no accounts, no cloud.
 *
 *   node agent.js                 start with config.json next to this file
 *   node agent.js --config room-3.json
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DEFAULTS = {
  // Which room this PC is. Must match a room id in the POS ("room-1", "room-2", ...).
  roomId: '',
  // The bridge on the POS PC, exactly as the bridge printed it.
  bridgeUrl: 'http://192.168.1.10:8098/state',
  // Local port for the lock screen page.
  lockPort: 8099,
  // Manager PIN that unlocks the lock screen for pinUnlockMinutes. Empty disables it.
  adminPin: '',
  pinUnlockMinutes: 15,
  // How often to ask the bridge, in seconds.
  pollSeconds: 2,
  // How long to keep playing when the bridge stops answering, in seconds. After that the
  // PC locks with a "no connection to the cashier" message.
  graceSeconds: 120,
  // Show the lock screen when the room is idle (no session). Turn off for a PC that is
  // not in a room, for example the cashier's own PC.
  lockWhenIdle: true,
  // Optional: full path to msedge.exe or chrome.exe. Empty means "find it".
  browserPath: '',
  // Set to false to run without opening any browser (used for testing).
  openBrowser: true
};

function loadConfig() {
  const argIndex = process.argv.indexOf('--config');
  const file = argIndex > -1 ? process.argv[argIndex + 1] : path.join(__dirname, 'config.json');
  let cfg = { ...DEFAULTS };
  try {
    if (fs.existsSync(file)) Object.assign(cfg, JSON.parse(fs.readFileSync(file, 'utf8')));
    else console.log('No config file at ' + file + ' - using defaults.');
  } catch (err) {
    console.error('Could not read ' + file + ': ' + err.message);
    process.exit(1);
  }
  cfg.roomId = String(cfg.roomId || '').trim();
  cfg.bridgeUrl = String(cfg.bridgeUrl || '').trim();
  return cfg;
}

const config = loadConfig();
if (!config.roomId) {
  console.error('config.json needs a roomId (for example "room-1"). Copy the id from the POS.');
  process.exit(1);
}

const LOG_FILE = path.join(__dirname, 'agent-log.txt');
function log(message) {
  const line = new Date().toISOString() + '  ' + message;
  console.log(line);
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) fs.writeFileSync(LOG_FILE, '');
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch {}
}

// ---------------------------------------------------------------------------
// What the POS says about this room, and what we decide to do about it
// ---------------------------------------------------------------------------
let room = null;            // last room snapshot from the bridge
let lastSyncAt = 0;         // when the POS last published a NEW state (local clock)
let lastPayloadStamp = 0;   // the POS's updatedAt for that state
let lastBridgeOkAt = Date.now();
let mode = 'idle';          // idle | active | paused | timeup | offline
let overrideUntil = 0;      // manager PIN released the PC until this timestamp
let kiosk = null;           // child process of the lock browser
let kioskStartedAt = 0;
let lastKioskAttemptAt = 0;
let wasLocked = null;

function remainingNow() {
  if (!room) return null;
  if (room.remainingSeconds === null || room.remainingSeconds === undefined) return null;
  const drift = room.status === 'active' ? Math.floor((Date.now() - lastSyncAt) / 1000) : 0;
  return Math.max(0, room.remainingSeconds - drift);
}

function elapsedNow() {
  if (!room) return 0;
  const drift = room.status === 'active' ? Math.floor((Date.now() - lastSyncAt) / 1000) : 0;
  return Math.max(0, (room.elapsedSeconds || 0) + drift);
}

function decideMode() {
  const offlineFor = (Date.now() - lastBridgeOkAt) / 1000;
  if (!room) return 'offline';
  if (offlineFor > config.graceSeconds) return 'offline';
  if (room.status === 'paused') return 'paused';
  if (room.status === 'active') {
    const left = remainingNow();
    if (left !== null && left <= 0) return 'timeup';
    return 'active';
  }
  return 'idle';
}

function isReleased() {
  return overrideUntil > Date.now();
}

function shouldLock() {
  if (isReleased()) return false;
  const next = decideMode();
  if (next === 'active') return false;
  if (next === 'idle' && !config.lockWhenIdle) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Polling the bridge
// ---------------------------------------------------------------------------
async function poll() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const response = await fetch(config.bridgeUrl, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    lastBridgeOkAt = Date.now();
    const found = (data.rooms || []).find((entry) => entry.roomId === config.roomId);
    if (found) {
      room = found;
      // The countdown runs on our own clock, so it only resets when the POS publishes a
      // new state - not on every poll, or a stale "2 seconds left" would never run out.
      const stamp = Number(data.updatedAt) || 0;
      if (stamp !== lastPayloadStamp) {
        lastPayloadStamp = stamp;
        lastSyncAt = Date.now();
      }
      if (!lastSyncAt) lastSyncAt = Date.now();
    } else if (data.rooms && data.rooms.length) {
      // The POS answered but this room is not in the list: the room was deleted or the
      // id is wrong. Treat as no session, but keep the last known name.
      room = { roomId: config.roomId, roomName: room ? room.roomName : config.roomId, status: 'idle', limitMinutes: null, remainingSeconds: null, elapsedSeconds: 0 };
      lastSyncAt = Date.now();
    }
    if (data.businessName) businessName = data.businessName;
  } catch (err) {
    // Keep the last snapshot; decideMode() locks the PC once the grace period passes.
  }
  const next = decideMode();
  if (next !== mode) {
    log('room ' + config.roomId + ': ' + mode + ' -> ' + next);
    mode = next;
  }
  applyLockState();
}

let businessName = '';

// ---------------------------------------------------------------------------
// The lock browser (kiosk)
// ---------------------------------------------------------------------------
function findBrowser() {
  if (config.browserPath && fs.existsSync(config.browserPath)) return config.browserPath;
  if (process.platform !== 'win32') return '';
  const roots = [process.env['ProgramFiles(x86)'], process.env['ProgramFiles'], process.env['LocalAppData']].filter(Boolean);
  const candidates = [
    'Microsoft\\Edge\\Application\\msedge.exe',
    'Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const root of roots) {
    for (const candidate of candidates) {
      const full = path.join(root, candidate);
      if (fs.existsSync(full)) return full;
    }
  }
  return '';
}

function startKiosk() {
  if (!config.openBrowser) return;
  if (kiosk) return;
  if (Date.now() - lastKioskAttemptAt < 5000) return;
  lastKioskAttemptAt = Date.now();
  const browser = findBrowser();
  if (!browser) {
    log('no Edge or Chrome found; set browserPath in config.json. The lock page still runs on http://127.0.0.1:' + config.lockPort);
    return;
  }
  const url = 'http://127.0.0.1:' + config.lockPort + '/lock';
  const args = ['--kiosk', url, '--no-first-run', '--no-default-browser-check', '--disable-features=Translate', '--edge-kiosk-type=fullscreen', '--user-data-dir=' + path.join(__dirname, '.kiosk-profile')];
  try {
    kiosk = spawn(browser, args, { detached: false, stdio: 'ignore' });
    kioskStartedAt = Date.now();
    log('lock screen opened (' + path.basename(browser) + ')');
    kiosk.on('exit', () => {
      log('lock screen closed');
      kiosk = null;
    });
  } catch (err) {
    log('could not open the lock screen: ' + err.message);
    kiosk = null;
  }
}

function stopKiosk() {
  if (!kiosk) return;
  const pid = kiosk.pid;
  kiosk = null;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGTERM');
    }
    log('lock screen closed, the player has the PC');
  } catch {}
}

function applyLockState() {
  const locked = shouldLock();
  if (locked === wasLocked) {
    if (locked && !kiosk && Date.now() - kioskStartedAt > 8000) startKiosk();
    return;
  }
  wasLocked = locked;
  if (locked) startKiosk();
  else stopKiosk();
}

// ---------------------------------------------------------------------------
// The lock page
// ---------------------------------------------------------------------------
function lockPageHtml() {
  return `<!doctype html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LoungeLink - شاشة القفل</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin:0; height:100vh; background:#08080b; color:#fff; font-family:"Segoe UI",Tahoma,Arial,sans-serif;
         display:flex; align-items:center; justify-content:center; overflow:hidden; cursor:none; }
  .wrap { text-align:center; padding:40px; max-width:1100px; }
  .badge { display:inline-flex; align-items:center; gap:10px; border:1px solid #2a2a35; background:#101018;
           border-radius:999px; padding:10px 22px; font-size:18px; color:#a1a1aa; }
  .dot { width:10px;height:10px;border-radius:999px;background:#a855f7; box-shadow:0 0 12px #a855f7; }
  h1 { font-size:34px; margin:26px 0 6px; font-weight:800; }
  .room { font-size:20px; color:#71717a; }
  .clock { font-size:132px; font-weight:800; letter-spacing:2px; margin:18px 0 4px; font-variant-numeric:tabular-nums; }
  .clock.small { font-size:64px; }
  .hint { font-size:22px; color:#d4d4d8; line-height:1.7; max-width:760px; margin:0 auto; }
  .warn { color:#fbbf24; }
  .ok { color:#34d399; }
  .bar { height:10px; border-radius:999px; background:#18181f; overflow:hidden; margin:34px auto 0; max-width:720px; }
  .bar > i { display:block; height:100%; background:linear-gradient(90deg,#7c3aed,#a855f7); width:0%; transition:width .6s linear; }
  .foot { position:fixed; bottom:26px; left:0; right:0; text-align:center; color:#3f3f46; font-size:14px; }
  .pin { position:fixed; bottom:70px; left:0; right:0; text-align:center; opacity:0; transition:opacity .2s; }
  .pin.show { opacity:1; }
  .pin input { width:220px; text-align:center; font-size:26px; letter-spacing:8px; padding:12px; border-radius:14px;
               border:1px solid #3f3f46; background:#0e0e14; color:#fff; outline:none; }
  .pin .err { color:#f87171; font-size:16px; margin-top:8px; height:20px; }
  body.released .clock { color:#34d399; }
</style></head>
<body>
  <div class="wrap">
    <div class="badge"><span class="dot"></span><span id="business">LoungeLink POS</span></div>
    <h1 id="title">الشاشة مقفولة</h1>
    <div class="room" id="room"></div>
    <div class="clock" id="clock">--:--</div>
    <div class="hint" id="hint">استنى الكاشير يبدأ الجلسة.</div>
    <div class="bar"><i id="bar"></i></div>
  </div>
  <div class="pin" id="pinbox">
    <input id="pin" inputmode="numeric" autocomplete="off" placeholder="PIN">
    <div class="err" id="pinerr"></div>
  </div>
  <div class="foot" id="foot"></div>
<script>
  const clock = document.getElementById('clock');
  const title = document.getElementById('title');
  const hint = document.getElementById('hint');
  const bar = document.getElementById('bar');
  const roomEl = document.getElementById('room');
  const foot = document.getElementById('foot');
  const pinbox = document.getElementById('pinbox');
  const pin = document.getElementById('pin');
  const pinerr = document.getElementById('pinerr');
  let pinOpen = false;

  function two(n) { return String(n).padStart(2, '0'); }
  function format(total) {
    const s = Math.max(0, Math.floor(total));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? h + ':' + two(m) + ':' + two(sec) : two(m) + ':' + two(sec);
  }

  async function refresh() {
    try {
      const res = await fetch('/status', { cache: 'no-store' });
      const s = await res.json();
      document.getElementById('business').textContent = s.businessName || 'LoungeLink POS';
      roomEl.textContent = s.roomName || '';
      title.textContent = s.title;
      hint.innerHTML = s.hint;
      document.body.classList.toggle('released', !!s.released);
      if (s.remaining !== null && s.remaining !== undefined) {
        clock.style.display = '';
        clock.className = 'clock' + (s.remaining >= 3600 ? '' : ' small');
        clock.textContent = format(s.remaining);
        if (s.limitSeconds) bar.style.width = Math.min(100, Math.max(0, (100 * (s.limitSeconds - s.remaining)) / s.limitSeconds)) + '%';
      } else {
        clock.style.display = 'none';
      }
      foot.textContent = s.foot;
      pinbox.dataset.available = s.pinEnabled ? '1' : '';
      cursor(s.mode);
    } catch (e) {}
  }

  let hideTimer = null;
  function cursor(mode) {
    // A locked room should not show the mouse; a released one must.
    document.body.style.cursor = mode === 'released' ? 'default' : 'none';
  }

  pin.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    const res = await fetch('/pin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: pin.value }) });
    const out = await res.json();
    pin.value = '';
    pinerr.textContent = out.ok ? '' : 'PIN غلط';
    refresh();
  });

  function togglePin() {
    if (!pinbox.dataset.available) return;
    pinOpen = !pinOpen;
    pinbox.classList.toggle('show', pinOpen);
    if (pinOpen) pin.focus();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'p' && e.ctrlKey && e.shiftKey) togglePin();
  });
  foot.addEventListener('click', togglePin);

  refresh();
  setInterval(refresh, 1000);
</script>
</body></html>`;
}

function statusPayload() {
  const next = decideMode();
  const released = isReleased();
  const left = remainingNow();
  const elapsed = elapsedNow();
  const roomName = (room && room.roomName) || config.roomId;
  const limitSeconds = room && room.limitMinutes ? room.limitMinutes * 60 : null;

  let title = 'الشاشة مقفولة';
  let hint = 'استنى الكاشير يبدأ الجلسة.';
  let remaining = null;

  if (released) {
    title = 'الجهاز مفتوح';
    hint = 'فتحه المدير مؤقتاً. هيتقفل لوحده بعد ' + Math.max(0, Math.ceil((overrideUntil - Date.now()) / 60000)) + ' دقيقة، أو أول ما الكاشير يبدأ جلسة.';
    remaining = Math.max(0, Math.floor((overrideUntil - Date.now()) / 1000));
  } else if (next === 'active') {
    title = 'الجلسة شغالة';
    hint = 'الوقت الباقي في الجلسة.';
    remaining = left;
  } else if (next === 'paused') {
    title = 'الجلسة متوقفة مؤقتاً';
    hint = 'الكاشير وقف الوقت. <span class="warn">الوقت الباقي ' + (left === null ? 'مفتوح' : formatText(left)) + '</span>، والشاشة هتفتح أول ما الجلسة تكمل.';
    remaining = left;
  } else if (next === 'timeup') {
    title = 'خلص الوقت';
    hint = '<span class="warn">الوقت خلص.</span> كلم الكاشير لو عايز تزوّد وقت.';
    remaining = 0;
  } else if (next === 'offline') {
    title = 'مش قادر أوصل للكاشير';
    hint = 'الجهاز مش واصل بجهاز الكاشير على الشبكة. <span class="warn">كلم الكاشير.</span>';
    remaining = left;
  } else {
    title = 'الشاشة مقفولة';
    hint = 'استنى الكاشير يبدأ الجلسة.';
    remaining = null;
  }

  return {
    mode: released ? 'released' : next,
    title,
    hint,
    roomName,
    businessName: businessName || 'LoungeLink POS',
    remaining,
    limitSeconds,
    released,
    pinEnabled: !!config.adminPin,
    foot: 'LoungeLink · ' + roomName + ' · ' + (next === 'offline' ? 'مش متصل بجهاز الكاشير' : 'متصل بجهاز الكاشير')
  };
}

function formatText(total) {
  const s = Math.max(0, Math.floor(total));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? h + ' ساعة و' + m + ' دقيقة' : m + ' دقيقة';
}

const pageServer = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && (url.pathname === '/lock' || url.pathname === '/')) {
    const html = lockPageHtml();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (req.method === 'GET' && url.pathname === '/status') {
    const body = JSON.stringify(statusPayload());
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/pin') {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      let ok = false;
      try {
        const posted = JSON.parse(raw);
        if (config.adminPin && String(posted.pin) === String(config.adminPin)) {
          overrideUntil = Date.now() + config.pinUnlockMinutes * 60000;
          ok = true;
          log('manager PIN accepted: the PC is released for ' + config.pinUnlockMinutes + ' minutes');
          applyLockState();
        } else {
          log('manager PIN refused');
        }
      } catch {}
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok }));
    });
    return;
  }
  res.writeHead(404);
  res.end('not found');
});

pageServer.listen(config.lockPort, '127.0.0.1', () => {
  log('device lock agent started for room "' + config.roomId + '"');
  log('lock screen page: http://127.0.0.1:' + config.lockPort + '/lock');
  log('reading the POS from: ' + config.bridgeUrl);
  if (!config.adminPin) log('no adminPin set: the lock screen cannot be released with a PIN');
});

poll();
setInterval(poll, Math.max(1, config.pollSeconds) * 1000);
setInterval(() => {
  // Keep the override and the countdown honest even when nothing changes.
  applyLockState();
}, 1000);
