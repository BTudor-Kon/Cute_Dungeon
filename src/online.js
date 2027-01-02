// Online co-op (22 Dec). Gazda (cel care invită) rulează jocul în browserul lui; ceilalți se conectează direct la el
// (WebRTC prin PeerJS: serverul gratuit PeerJS doar face legătura la început, mutările merg direct între browsere).
// În lobby: gazda alege câți jucători, harta și apasă Start; fiecare invitat își alege eroul pe calculatorul lui.
// În joc: gazda trimite ce se vede pe ecran (HTML-ul jocului), invitații îl văd la fel, iar click-urile lor (doar când
// e tura lor) ajung la gazdă și se apasă acolo. Așa jocul de pe un calculator rămâne neatins.
import morphdom from './vendor/morphdom-esm.js';

const PREFIX = 'cute-dungeon-room-';
const qs = new URLSearchParams(location.search);
// Pentru teste pe un singur calculator: ?net=bc folosește BroadcastChannel în loc de PeerJS.
const LOCAL = qs.get('net') === 'bc';

export const NET = { role: null, code: null, mySlot: 0, conns: [], ready: false, status: '', onMsg: null, onPeers: null, note: '' };
// 23 Dec: fiecare invitat are un cod al lui, păstrat la refresh (sessionStorage), ca gazda să-l pună înapoi pe locul lui.
export function clientId(code) {
  const k = 'cd_cid_' + code;
  let v = null;
  try { v = sessionStorage.getItem(k); } catch (e) { /* fără sessionStorage */ }
  if (!v) { v = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem(k, v); } catch (e) { /* gata */ } }
  return v;
}

// ---------- Transportul ----------
let peerLib = null;
function loadPeer() {
  if (peerLib) return peerLib;
  peerLib = new Promise((res, rej) => {
    if (window.Peer) return res(window.Peer);
    const s = document.createElement('script');
    s.src = 'src/vendor/peerjs.min.js';
    s.onload = () => res(window.Peer);
    s.onerror = () => rej(new Error('PeerJS did not load'));
    document.head.appendChild(s);
  });
  return peerLib;
}
const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

// O conexiune, la fel pentru PeerJS și BroadcastChannel: { id, send(obj), close() }.
function bcLink(code, me, onData, onOpen) {
  const ch = new BroadcastChannel(PREFIX + code);
  const links = new Map();
  ch.onmessage = (e) => {
    const m = e.data;
    if (m.to && m.to !== me) return;
    if (m.kind === 'hello' && NET.role === 'host') {
      const link = { id: m.from, send: (d) => ch.postMessage({ kind: 'data', from: me, to: m.from, d }), close() {} };
      links.set(m.from, link);
      ch.postMessage({ kind: 'welcome', from: me, to: m.from });
      onOpen(link);
    } else if (m.kind === 'welcome' && NET.role === 'guest') {
      const link = { id: m.from, send: (d) => ch.postMessage({ kind: 'data', from: me, to: m.from, d }), close() {} };
      links.set(m.from, link);
      onOpen(link);
    } else if (m.kind === 'data') {
      const link = links.get(m.from);
      if (link) onData(link, m.d);
    } else if (m.kind === 'bye') {
      const link = links.get(m.from);
      if (link) { links.delete(m.from); onData(link, { t: '_closed' }); }
    }
  };
  addEventListener('pagehide', () => { try { ch.postMessage({ kind: 'bye', from: me }); } catch (e) { /* închis */ } });
  return ch;
}

export async function hostRoom(onMsg, onPeers) {
  NET.role = 'host'; NET.mySlot = 0; NET.onMsg = onMsg; NET.onPeers = onPeers; NET.conns = [];
  NET.code = newCode();
  NET.status = 'Opening the room…';
  const opened = (link) => {
    NET.conns.push(link);
    onPeers();
  };
  const data = (link, d) => {
    if (d && d.t === '_closed') { NET.conns = NET.conns.filter((c) => c !== link); onPeers(); return; }
    onMsg(d, link);
  };
  if (LOCAL) {
    bcLink(NET.code, 'host', data, opened);
    NET.ready = true; NET.status = ''; onPeers();
    return;
  }
  try {
    const Peer = await loadPeer();
    const peer = new Peer(PREFIX + NET.code);
    NET.peer = peer;
    peer.on('open', () => { NET.ready = true; NET.status = ''; onPeers(); });
    peer.on('error', (e) => { NET.status = `Connection problem: ${e.type || e.message}`; onPeers(); });
    peer.on('connection', (c) => {
      const link = { id: c.peer, send: (d) => { try { c.send(d); } catch (e) { /* închisă */ } }, close: () => c.close(), raw: c };
      c.on('open', () => opened(link));
      c.on('data', (d) => data(link, d));
      c.on('close', () => data(link, { t: '_closed' }));
    });
  } catch (e) { NET.status = 'Could not start online play (PeerJS did not load).'; onPeers(); }
}

// Invitatul: se conectează (și din nou, după ce a căzut netul). Trimite la 2 secunde un „ping”, ca gazda să știe că e acolo.
let pingT = 0;
export async function joinRoom(code, onMsg, onState) {
  NET.role = 'guest'; NET.code = code; NET.onMsg = onMsg; NET.status = 'Connecting to the host…'; onState();
  leaveLink();
  const cid = clientId(code);
  const opened = (link) => {
    NET.host = link; NET.ready = true; NET.status = ''; NET.lastHost = Date.now();
    link.send({ t: 'hello', name: '', cid });
    clearInterval(pingT); pingT = setInterval(() => { if (NET.host === link) link.send({ t: 'ping' }); }, 2000);
    onState();
  };
  const data = (link, d) => {
    if (link !== NET.host && NET.host) return; // o conexiune veche
    if (d && d.t === '_closed') { NET.ready = false; NET.host = null; NET.status = 'lost'; clearInterval(pingT); onState(); return; }
    NET.lastHost = Date.now();
    if (d && d.t === 'ping') return;
    onMsg(d);
  };
  if (LOCAL) {
    const me = 'g' + Math.random().toString(36).slice(2, 8);
    const ch = bcLink(code, me, data, opened);
    NET.ch = ch; NET.me = me;
    ch.postMessage({ kind: 'hello', from: me });
    return;
  }
  try {
    const Peer = await loadPeer();
    const peer = new Peer();
    NET.peer = peer;
    peer.on('open', () => {
      const c = peer.connect(PREFIX + code, { reliable: true });
      const link = { id: code, send: (d) => { try { c.send(d); } catch (e) { /* închisă */ } }, close: () => c.close(), raw: c };
      c.on('open', () => opened(link));
      c.on('data', (d) => data(link, d));
      c.on('close', () => data(link, { t: '_closed' }));
    });
    peer.on('error', (e) => {
      NET.status = e.type === 'peer-unavailable' ? 'Room not found. Ask the host for a new link.' : `Connection problem: ${e.type || e.message}`;
      onState();
    });
  } catch (e) { NET.status = 'Could not start online play (PeerJS did not load).'; onState(); }
}

// Închide legătura veche a invitatului (înainte de o reconectare sau când pleacă).
export function leaveLink() {
  clearInterval(pingT);
  if (NET.ch) { try { NET.ch.postMessage({ kind: 'bye', from: NET.me }); NET.ch.close(); } catch (e) { /* gata */ } NET.ch = null; }
  if (NET.peer && NET.role === 'guest') { try { NET.peer.destroy(); } catch (e) { /* gata */ } NET.peer = null; }
  NET.host = null; NET.ready = false;
}
export const toHost = (d) => { if (NET.host) NET.host.send(d); };
export const toAll = (d) => NET.conns.forEach((c) => c.send(d));
export const roomLink = () => `${location.origin}${location.pathname}?room=${NET.code}${LOCAL ? '&net=bc' : ''}`;

// ---------- Oglinda jocului (gazda → invitați) ----------
// Ce NU se trimite: lucrurile locale ale fiecăruia (sunet, setări, consola de admin, ecranul de start).
const SKIP = new Set(['music-box', 'settings-win', 'admin-box', 'bots-box', 'select-screen', 'net-mirror', 'net-banner', 'cd-notice']);
const mirrorRoots = () => [...document.body.children].filter((e) => !SKIP.has(e.id) && !['SCRIPT', 'CANVAS', 'STYLE', 'LINK'].includes(e.tagName) && !e.classList.contains('net-skip'));
const pathOf = (el, roots) => {
  const path = [];
  let x = el;
  while (x && !roots.includes(x)) { const p = x.parentElement; if (!p) return null; path.unshift([...p.children].indexOf(x)); x = p; }
  if (!x) return null;
  path.unshift(roots.indexOf(x));
  return path;
};
const byPath = (path, roots) => {
  if (!path) return null;
  let x = roots[path[0]];
  for (let i = 1; x && i < path.length; i++) x = x.children[path[i]];
  return x || null;
};

let hostObs = null, hostTimer = null, lastHtml = '';
// Gazda: la fiecare schimbare din pagină (cel mult o dată la 90 ms) trimite HTML-ul jocului.
export function startHostMirror(getTurnSlot, names = []) {
  stopHostMirror();
  // La gazdă: o bandă sus care spune cine e la rând (nu se trimite invitaților, ei au banda lor).
  let ban = document.getElementById('net-banner');
  if (!ban) { ban = document.createElement('div'); ban.id = 'net-banner'; document.body.appendChild(ban); }
  ban.classList.remove('hidden');
  const banner = (t) => {
    const sec = NET.left != null ? ` · ${NET.left}s` : '';
    const mine = t === 0, txt = t == null || t < 0 ? '' : mine ? `Your turn!${sec}` : `${names[t] || 'Player ' + (t + 1)} is playing…${sec}`;
    if (ban.classList.contains('my-turn') !== mine) ban.classList.toggle('my-turn', mine);
    setFill(ban, NET.frac);
    if (ban.textContent !== txt) ban.textContent = txt; // doar dacă s-a schimbat (altfel observatorul ar porni iar)
  };
  const push = () => {
    hostTimer = null;
    // 28 Dec: pozele făcute în browserul gazdei (blob:) și canvas-urile nu merg la invitat: el le face singur (Demo Test).
    const html = mirrorRoots().map((e) => e.outerHTML).join('').replace(/<canvas\b[^>]*><\/canvas>/g, '').replace(/src="blob:[^"]*"/g, 'src="data:image/gif;base64,R0lGODlhAQABAAAAACw="');
    const panel = document.getElementById('panel');
    const msg = { t: 'dom', w: innerWidth, h: innerHeight, turn: getTurnSlot(), sp: panel ? panel.scrollTop : 0, bc: document.body.className.replace(/\bnet-\S+/g, '').trim() };
    banner(msg.turn);
    if (html !== lastHtml) { msg.html = html; lastHtml = html; }
    toAll(msg);
  };
  NET.pushNow = () => { lastHtml = ''; push(); };
  NET.flush = () => { clearTimeout(hostTimer); push(); };
  NET.banner = () => banner(getTurnSlot());
  hostObs = new MutationObserver(() => { if (!hostTimer) hostTimer = setTimeout(push, 90); });
  hostObs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  push();
}
export function stopHostMirror() {
  const ban = document.getElementById('net-banner'); if (ban) ban.classList.add('hidden'); if (hostObs) hostObs.disconnect(); hostObs = null; clearTimeout(hostTimer); hostTimer = null; lastHtml = ''; }

// Gazda: apasă în pagina ei ce a apăsat invitatul.
let hovEl = null;
export function applyRemote(d) {
  if (globalThis.__cdPaused && d.t !== 'hover') return; // 28 Dec: pauză de la gazdă
  const roots = mirrorRoots();
  if (d.t === 'key') { document.dispatchEvent(new KeyboardEvent('keydown', { key: d.key, code: d.code, bubbles: true })); return; }
  const el = byPath(d.path, roots);
  if (d.t === 'hover') {
    if (hovEl && hovEl !== el) {
      hovEl.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: el }));
      for (let x = hovEl; x && !(el && x.contains(el)); x = x.parentElement) x.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
    }
    if (el && hovEl !== el) {
      const prev = hovEl;
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: prev }));
      const chain = [];
      for (let x = el; x && !(prev && x.contains(prev)); x = x.parentElement) chain.unshift(x);
      chain.forEach((x) => x.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false })));
    }
    hovEl = el;
    return;
  }
  if (!el) return;
  if (d.t === 'click') el.click();
  else if (d.t === 'ctx') el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  else if (d.t === 'wheel') el.dispatchEvent(new WheelEvent('wheel', { deltaY: d.dy, bubbles: true, cancelable: true }));
  else if (d.t === 'input') { el.value = d.v; el.dispatchEvent(new Event('input', { bubbles: true })); }
}

// ---------- Invitatul: vede oglinda și trimite ce apasă ----------
// Copia stă într-un iframe cât ecranul gazdei (așa vh / vw și ferestrele „fixed” se potrivesc), micșorat să încapă.
let wrapEl = null, frame = null, fdoc = null, hostSize = { w: 1600, h: 900 }, myTurn = false, lastHover = null, pending = null;
function fit() {
  if (!frame) return;
  const k = Math.min(innerWidth / hostSize.w, innerHeight / hostSize.h);
  frame.style.width = hostSize.w + 'px'; frame.style.height = hostSize.h + 'px';
  frame.style.transform = `translate(${(innerWidth - hostSize.w * k) / 2}px, ${(innerHeight - hostSize.h * k) / 2}px) scale(${k})`;
}
export function showGuestMirror(on) {
  if (!on) { if (wrapEl) wrapEl.remove(); wrapEl = null; frame = null; fdoc = null; document.body.classList.remove('net-watching'); return; }
  if (wrapEl) return;
  document.body.classList.add('net-watching');
  wrapEl = document.createElement('div');
  wrapEl.id = 'net-mirror';
  wrapEl.innerHTML = '<iframe class="nm-frame" title="Game"></iframe><div class="nm-wait"></div>';
  document.body.appendChild(wrapEl);
  frame = wrapEl.querySelector('iframe');
  const base = location.href.replace(/[^/]*$/, '');
  const css = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => `<link rel="stylesheet" href="${l.href}">`).join('');
  // 24 Dec: copia are și efectele (src/fx.js), fără sunet (sunetele vin separat). Stratul efectelor stă în afara <body>.
  const stub = 'data:text/javascript,' + encodeURIComponent('export const sfx = () => ({ fade() {} });');
  frame.srcdoc = `<!DOCTYPE html><html><head><base href="${base}">${css}<script type="importmap">${JSON.stringify({ imports: { [base + 'src/music.js']: stub } })}</script></head><body></body>
    <script type="module">
      const L = document.createElement('div'); L.id = 'fx-layer'; document.documentElement.appendChild(L); globalThis.__CD_FXROOT = L;
      const FX = await import('${base}src/fx.js');
      // 2 Jan 2027: cărțile 3D (Pixelated): copia le desenează singură când gazda are clasa „pix” pe body.
      import('${base}src/card3d.js').then((C) => C.boot(document)).catch(() => {});
      const roots = () => [...document.body.children].filter((e) => !['SCRIPT', 'CANVAS', 'STYLE', 'LINK'].includes(e.tagName) && !e.classList.contains('net-skip'));
      const un = (v) => {
        if (Array.isArray(v)) return v.map(un);
        if (v && typeof v === 'object') {
          if (v.$p) { let x = roots()[v.$p[0]]; for (let i = 1; x && i < v.$p.length; i++) x = x.children[v.$p[i]]; return x || null; }
          if (v.$r) { const [l, t, w, h] = v.$r; return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t }; }
          const o = {}; for (const k in v) o[k] = un(v[k]); return o;
        }
        return v;
      };
      // 28 Dec: Demo Test: copia desenează singură pământul tile-urilor și obiectele (src/demo/demo.js), după datele gazdei.
      let DEMO = null; const G = { board: new Map() }; let lastDemo = null;
      globalThis.__cdDemoRedo = () => { if (DEMO && lastDemo && !lastDemo.off) { const b = document.getElementById('board'); if (b) DEMO.decorate(b, G, lastDemo.tokens, () => {}); } };
      addEventListener('message', async (e) => {
        const d0 = e.data;
        if (d0 && d0.t === 'demo') {
          const v = JSON.parse(d0.s); lastDemo = v;
          if (v.off) { if (DEMO) DEMO.off(); return; }
          if (!DEMO) DEMO = await import('${base}src/demo/demo.js');
          G.board = new Map(v.board); Object.assign(G, { cam: v.cam, sun: v.sun, fog: v.fog, fogShape: v.fogShape, curSz: v.curSz });
          globalThis.__cdDemoRedo();
          return;
        }
      });
      addEventListener('message', (e) => {
        const d = e.data; if (!d || d.t !== 'fx' || !FX[d.name]) return;
        const a = un(d.args);
        if (a.some((x, i) => x === null && d.args[i] && d.args[i].$p)) return; // elementul nu e (încă) în copie
        try { const r = FX[d.name](...a); if (r && r.catch) r.catch(() => {}); } catch (err) { /* un efect ratat nu oprește jocul */ }
      });
    </script></html>`;
  frame.onload = () => {
    fdoc = frame.contentDocument;
    const send = (d) => { if (myTurn) toHost(d); };
    const roots = () => [...fdoc.body.children].filter((e) => !LOCAL_TAGS.includes(e.tagName) && !e.classList.contains('net-skip'));
    // 23 Dec: invitatul poate trage harta în tura lui (ca gazda). Clicul de după o tragere nu se trimite.
    let dr = null, dragged = false, dq = { x: 0, y: 0 }, dt = 0;
    const flushPan = () => { dt = 0; if (dq.x || dq.y) { send({ t: 'pan', dx: dq.x, dy: dq.y }); dq = { x: 0, y: 0 }; } };
    fdoc.addEventListener('mousedown', (e) => {
      dragged = false;
      dr = e.button === 0 && e.target.closest && e.target.closest('#board-wrap') && !e.target.closest('button, #step-bar') ? { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY } : null;
    }, true);
    fdoc.addEventListener('mousemove', (e) => {
      if (!dr || !(e.buttons & 1)) { dr = null; return; }
      if (!dragged && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 5) return;
      dragged = true;
      dq.x += e.clientX - dr.x; dq.y += e.clientY - dr.y; dr.x = e.clientX; dr.y = e.clientY;
      if (!dt) dt = setTimeout(flushPan, 40);
    }, true);
    fdoc.addEventListener('mouseup', () => { dr = null; if (dragged) flushPan(); }, true);
    fdoc.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (dragged) { dragged = false; return; } send({ t: 'click', path: pathOf(e.target, roots()) }); }, true);
    fdoc.addEventListener('contextmenu', (e) => { e.preventDefault(); send({ t: 'ctx', path: pathOf(e.target, roots()) }); }, true);
    // 24 Dec: rotița peste panoul din dreapta derulează panoul la invitat (local), nu se mai trimite la gazdă.
    fdoc.addEventListener('wheel', (e) => {
      if (e.target.closest && e.target.closest('#panel') && !e.target.closest('#hand')) return;
      e.preventDefault(); send({ t: 'wheel', dy: e.deltaY, path: pathOf(e.target, roots()) });
    }, { passive: false, capture: true });
    fdoc.addEventListener('mouseover', (e) => {
      const p = pathOf(e.target, roots());
      const s = JSON.stringify(p);
      if (s === lastHover) return;
      lastHover = s;
      send({ t: 'hover', path: p });
    }, true);
    fdoc.addEventListener('mousedown', (e) => e.preventDefault(), true); // fără selectare de text / tragere
    fdoc.addEventListener('keydown', guestKey);
    fit();
    if (pending) { const d = pending; pending = null; guestDom(d, ...pendingArgs); }
  };
  addEventListener('resize', fit);
  addEventListener('keydown', guestKey);
}
const KEYS = ['r', 'R', '1', '2', '3', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
function guestKey(e) { if (wrapEl && myTurn && KEYS.includes(e.key)) { e.preventDefault(); toHost({ t: 'key', key: e.key, code: e.code }); } }
let pendingArgs = [], spTurn = null;
const LOCAL_TAGS = ['SCRIPT', 'CANVAS', 'STYLE', 'LINK'];

// ---------- Efectele (24 Dec): gazda trimite ce efect a pornit, cu elementele ca „drum” în pagină ----------
const ser = (v, roots) => {
  if (v == null || typeof v === 'function') return null;
  if (v instanceof Element) return { $p: pathOf(v, roots) };
  if (typeof DOMRect !== 'undefined' && v instanceof DOMRect) return { $r: [v.left, v.top, v.width, v.height] };
  if (Array.isArray(v)) return v.map((x) => ser(x, roots));
  if (typeof v === 'object') { const o = {}; for (const k in v) o[k] = ser(v[k], roots); return o; }
  return v;
};
export function sendFx(name, args) {
  if (!NET.conns.length) return;
  const roots = mirrorRoots();
  // Copia invitatului trebuie să aibă deja elementul: trimitem întâi pagina, apoi efectul.
  if (NET.flush) NET.flush();
  toAll({ t: 'fx', name, args: ser(args, roots) });
}
export function guestFx(d) {
  if (frame && frame.contentWindow) frame.contentWindow.postMessage(d, '*');
}
export function guestDom(d, mySlot, names) {
  if (!wrapEl) return;
  if (!fdoc) { // iframe-ul încă se încarcă: păstrăm ultima stare (cu tot HTML-ul)
    pending = pending && d.html == null ? { ...d, html: pending.html } : d; pendingArgs = [mySlot, names]; return;
  }
  if (d.w && (d.w !== hostSize.w || d.h !== hostSize.h)) { hostSize = { w: d.w, h: d.h }; fit(); }
  if (d.html != null) {
    const next = fdoc.createElement('body');
    next.innerHTML = d.html;
    morphdom(fdoc.body, next, { onBeforeElUpdated: (a, b) => !a.isEqualNode(b) && !(a.tagName === 'IMG' && a.classList.contains('dg') && b.classList.contains('dg') && (b.getAttribute('src') || '').startsWith('data:image/gif')), onBeforeNodeDiscarded: (n) => !(n.nodeType === 1 && (LOCAL_TAGS.includes(n.tagName) || n.classList.contains('net-skip'))) });
  }
  if (d.bc != null && fdoc.body.className !== d.bc) fdoc.body.className = d.bc;
  if (d.html != null && frame.contentWindow.__cdDemoRedo) frame.contentWindow.__cdDemoRedo(); // celule noi: pozele lor din Demo Test
  // 24 Dec: panoul din dreapta îl derulează fiecare invitat cum vrea (scroll-ul gazdei nu-l mai mută înapoi sus).
  // Doar când se schimbă tura (alt jucător în panou) urmăm scroll-ul gazdei.
  const panel = fdoc.getElementById('panel');
  if (panel && d.sp != null && d.turn !== spTurn) { panel.scrollTop = d.sp; spTurn = d.turn; }
  myTurn = d.turn === mySlot;
  wrapEl.classList.toggle('my-turn', myTurn);
  const w = wrapEl.querySelector('.nm-wait');
  if (w.classList.contains('gone')) return;
  lastTurn = d.turn; lastNames = names;
  guestNote();
}
// 24 Dec: bara de timp: --f = cât a mai rămas din tură (1 = plină, 0 = goală).
function setFill(el, f) {
  const v = f == null ? '1' : Math.max(0, Math.min(1, f)).toFixed(3);
  if (el.style.getPropertyValue('--f') !== v) el.style.setProperty('--f', v);
}
// Textul de sus la invitat: a cui e tura + secundele rămase (vin de la gazdă), sau o notă (ex. „așteaptă să te primească gazda”).
let lastTurn = null, lastNames = [];
export function guestNote() {
  if (!wrapEl) return;
  const w = wrapEl.querySelector('.nm-wait');
  if (w.classList.contains('gone')) return;
  const sec = NET.left != null ? ` · ${NET.left}s` : '';
  const d = lastTurn;
  const txt = NET.note || (myTurn ? `Your turn!${sec}` : d == null || d < 0 ? '' : `${lastNames[d] || 'Player ' + (d + 1)} is playing…${sec}`);
  if (w.textContent !== txt) w.textContent = txt;
  wrapEl.classList.toggle('note', !!NET.note);
  setFill(w, NET.note ? null : NET.frac);
}
