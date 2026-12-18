'use strict';

const REMOTE_FEED = 'https://raw.githubusercontent.com/ZDMChetson/polymarket-bots-live-/live-data/state.json';
const LOCAL_FEED = './data/state.json';
const PRODUCTS = ['BTC-USD', 'XRP-USD'];
const ORDER = ['pm-btc-5m', 'pm-btc-15m', 'pm-xrp-5m', 'pm-xrp-15m'];
const BOTS = {
  'pm-btc-5m': { id: 'willy', color: '#3ecbff', patrol: '6.4s', delay: '-1.2s' },
  'pm-btc-15m': { id: 'walker', color: '#ffb020', patrol: '9.2s', delay: '-4.4s' },
  'pm-xrp-5m': { id: 'rosito', color: '#ff4f9a', patrol: '7.1s', delay: '-2.6s' },
  'pm-xrp-15m': { id: 'neo', color: '#c6f54e', patrol: '8.3s', delay: '-5.5s' }
};
const ACTION_LABEL = {
  no_edge: 'NO EDGE',
  window_guard: 'WINDOW GUARD',
  scanning: 'SCANNING',
  backoff: 'COOLDOWN',
  holding: 'HOLDING'
};

const $ = (id) => document.getElementById(id);

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else node.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const kid of kids) {
    if (kid == null || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function setAttr(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function money(n, signed) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const body = Math.abs(v).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  if (!signed) return v < 0 ? `-${body}` : body;
  if (v > 0) return `+${body}`;
  if (v < 0) return `−${body}`;
  return body;
}

function fmtAxis(asset, n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  if (String(asset).toUpperCase() === 'XRP' || Math.abs(v) < 20) return v.toFixed(4);
  return Math.round(v).toLocaleString('en-US');
}

function fmtSpot(asset, n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const xrp = String(asset || '').toUpperCase() === 'XRP' || v < 20;
  const digits = xrp ? 4 : 2;
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtLeft(sec) {
  if (!Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtAge(sec) {
  sec = Math.max(0, Math.floor(sec));
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  return `${Math.floor(sec / 3600)}h`;
}

function fmtEt(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: '2-digit'
  }).format(ms);
}

function unitProb(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  const p = v > 1 && v <= 100 ? v / 100 : v;
  return Math.min(1, Math.max(0, p));
}

function sideKey(side) {
  const s = String(side || '').toLowerCase();
  if (s === 'up' || s === 'yes') return 'up';
  if (s === 'down' || s === 'no') return 'down';
  return '';
}

function sideWord(side) {
  if (side === 'up') return 'Up';
  if (side === 'down') return 'Down';
  return '';
}

function toneOf(n) {
  if (!Number.isFinite(n) || n === 0) return '';
  return n > 0 ? 'up' : 'down';
}

function metaFor(bot) {
  return BOTS[bot.source] || { id: 'generic', color: '#d5dbe6', patrol: '8s', delay: '-1s' };
}

function assetOf(bot) {
  return String(bot.asset || '').toUpperCase() === 'XRP' ? 'XRP' : 'BTC';
}

function productOf(asset) {
  return asset === 'XRP' ? 'XRP-USD' : 'BTC-USD';
}

const SPRITES = {
  willy: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <g class="flames">
      <path d="M30 64c0 6 4 8 3 12-2-4-6-4-3-12z" fill="#ffb020"/>
      <path d="M50 64c0 8 5 8 4 14-3-5-8-5-4-14z" fill="currentColor"/>
    </g>
    <path d="M28 26 18 12" stroke="currentColor" stroke-width="2" fill="none"/>
    <circle class="tip" cx="16" cy="10" r="3" fill="currentColor"/>
    <path d="M52 26 62 12" stroke="currentColor" stroke-width="2" fill="none"/>
    <circle class="tip" cx="64" cy="10" r="3" fill="currentColor"/>
    <ellipse cx="40" cy="44" rx="24" ry="20" fill="#071018" stroke="currentColor" stroke-width="2.5"/>
    <circle cx="40" cy="44" r="12" fill="#e7fbff"/>
    <circle class="pupil" cx="40" cy="44" r="6" fill="#061016"/>
    <circle cx="42.2" cy="41.6" r="2" fill="#fff"/>
    <path d="M16 46h8M56 46h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  walker: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <rect x="22" y="8" width="36" height="20" rx="4" fill="#14110c" stroke="currentColor" stroke-width="2.5"/>
    <rect class="visor" x="28" y="15" width="24" height="6" rx="1" fill="currentColor"/>
    <rect x="6" y="32" width="16" height="10" rx="2" fill="currentColor"/>
    <rect x="58" y="32" width="16" height="10" rx="2" fill="currentColor"/>
    <rect x="20" y="30" width="40" height="24" rx="3" fill="#14110c" stroke="currentColor" stroke-width="2.5"/>
    <path d="M40 36v12M34 42h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    <g class="leg leg-l">
      <rect x="26" y="54" width="10" height="16" rx="2" fill="#14110c" stroke="currentColor" stroke-width="2"/>
      <rect x="24" y="68" width="14" height="5" rx="1.5" fill="currentColor"/>
    </g>
    <g class="leg leg-r">
      <rect x="44" y="54" width="10" height="16" rx="2" fill="#14110c" stroke="currentColor" stroke-width="2"/>
      <rect x="42" y="68" width="14" height="5" rx="1.5" fill="currentColor"/>
    </g>
  </svg>`,
  rosito: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <circle class="ring" cx="40" cy="44" r="16" fill="none" stroke="currentColor" stroke-width="1.4"/>
    <circle class="ring ring-2" cx="40" cy="44" r="16" fill="none" stroke="currentColor" stroke-width="1.4"/>
    <path d="M12 44c6-10 10-6 12 0-2 6-6 10-12 0z" fill="currentColor"/>
    <path d="M68 44c-6-10-10-6-12 0 2 6 6 10 12 0z" fill="currentColor"/>
    <ellipse cx="40" cy="44" rx="18" ry="16" fill="#1a0b14" stroke="currentColor" stroke-width="2.5"/>
    <circle cx="33" cy="42" r="3.2" fill="#fff"/>
    <circle cx="47" cy="42" r="3.2" fill="#fff"/>
    <circle class="pupil" cx="33" cy="42" r="1.5" fill="#1a0b14"/>
    <circle class="pupil" cx="47" cy="42" r="1.5" fill="#1a0b14"/>
    <path d="M34 49q6 4 12 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,
  neo: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <g class="bits">
      <rect x="14" y="18" width="3" height="3" fill="currentColor"/>
      <rect x="63" y="22" width="3" height="3" fill="currentColor"/>
      <rect x="12" y="50" width="2" height="2" fill="currentColor"/>
      <rect x="66" y="54" width="2" height="2" fill="currentColor"/>
    </g>
    <polygon points="40,6 60,28 40,40 20,28" fill="#061208" stroke="currentColor" stroke-width="2.5"/>
    <rect class="visor" x="28" y="26" width="24" height="3.5" fill="currentColor"/>
    <polygon points="24,40 56,40 66,74 14,74" fill="#061208" stroke="currentColor" stroke-width="2.5"/>
    <path d="M40 42v28" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  </svg>`,
  generic: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <polygon points="40,10 66,26 66,54 40,70 14,54 14,26" fill="#10141c" stroke="currentColor" stroke-width="2.5"/>
    <circle class="pupil" cx="40" cy="40" r="6" fill="currentColor"/>
  </svg>`
};

let latest = null;
let feedKind = null;
let feedUrl = '';
let feedDown = false;
let focusSource = null;
let asset = 'BTC';
let tapeSig = '';
const baselines = new Map();
const celebrations = new Map();
const seenTrades = new Set();
let seededTrades = false;
const laneNodes = new Map();
const cardNodes = new Map();
const statNodes = {};
const lastCross = new Map();

const minuteSeries = { 'BTC-USD': [], 'XRP-USD': [] };
const liveTail = { 'BTC-USD': [], 'XRP-USD': [] };
const lastPrice = { 'BTC-USD': null, 'XRP-USD': null };
const prevDir = { 'BTC-USD': 0, 'XRP-USD': 0 };
let mktState = 'connecting';
let ws;
let wsBackoff = 1000;
let wsRetry = null;
let pricePoll = null;
let chartLoop = true;
let chartRaf = 0;
let view = { w: 10, h: 10, dpr: 1 };

function bust(url) {
  const join = url.includes('?') ? '&' : '?';
  return `${url}${join}t=${Date.now()}`;
}

async function tryFetch(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.bots) || !data.ledger) return null;
    return data;
  } catch {
    return null;
  }
}

function normalize(data) {
  if (!Number.isFinite(Number(data.updated_epoch)) && data.updated_at) {
    const ms = Date.parse(data.updated_at);
    if (Number.isFinite(ms)) data.updated_epoch = ms / 1000;
  }
  for (const bot of data.bots) {
    if (!Number.isFinite(Number(bot.last_heartbeat_epoch)) && bot.last_heartbeat) {
      const ms = Date.parse(bot.last_heartbeat);
      if (Number.isFinite(ms)) bot.last_heartbeat_epoch = ms / 1000;
    }
  }
  return data;
}

function noteTrades(data) {
  const now = Date.now();
  const trades = Array.isArray(data.recent_trades) ? data.recent_trades : [];
  const feedMs = Number(data.updated_epoch) * 1000;
  for (const trade of trades) {
    if (!trade || trade.id == null || !trade.source) continue;
    const id = String(trade.id);
    const isNew = !seenTrades.has(id);
    seenTrades.add(id);
    const closedMs = Date.parse(trade.closed_at);
    const justClosed = Number.isFinite(closedMs) && Number.isFinite(feedMs)
      && feedMs - closedMs >= 0
      && feedMs - closedMs < 20000;
    const pnl = Number(trade.pnl_usd);
    if (pnl > 0 && ((seededTrades && isNew) || (!seededTrades && justClosed))) {
      celebrations.set(trade.source, { until: now + 12000, pnl, side: sideKey(trade.side) });
    }
  }
  seededTrades = true;
}

function syncBaselines(data) {
  for (const bot of data.bots) {
    const sig = `${bot.window_start}|${bot.time_left_sec}`;
    const prev = baselines.get(bot.source);
    if (!prev || prev.sig !== sig) {
      baselines.set(bot.source, {
        sig,
        left: Number(bot.time_left_sec) || 0,
        at: performance.now()
      });
    }
  }
}

function liveLeft(bot) {
  const base = baselines.get(bot.source);
  if (!base) return Math.max(0, Number(bot.time_left_sec) || 0);
  return Math.max(0, base.left - (performance.now() - base.at) / 1000);
}

function orderedBots() {
  const bots = latest?.bots || [];
  return [...bots].sort((a, b) => {
    const ia = ORDER.indexOf(a.source);
    const ib = ORDER.indexOf(b.source);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

function positionOf(bot) {
  const pos = bot.open_position;
  if (!pos || typeof pos !== 'object') return null;
  const side = sideKey(pos.side);
  if (!side) return null;
  const entry = Number(pos.entry_price);
  const shares = Number(pos.shares);
  const bookBid = side === 'down' ? Number(bot.down_bid) : Number(bot.up_bid);
  const bid = Number.isFinite(bookBid) ? bookBid : Number(pos.current_bid);
  let pnl = Number(pos.unrealized_pnl_usd);
  if (Number.isFinite(entry) && Number.isFinite(shares) && Number.isFinite(bid)) {
    pnl = (bid - entry) * shares;
  }
  if (!Number.isFinite(pnl)) return null;
  return { side, entry, bid, shares, pnl, cost: Number(pos.cost_usd) };
}

function derive(bot, nowMs) {
  const nowSec = nowMs / 1000;
  const feedEpoch = Number(latest?.updated_epoch);
  const hb = Number(bot.last_heartbeat_epoch);
  let stale = !Number.isFinite(hb);
  if (!stale && Number.isFinite(feedEpoch) && feedEpoch - hb > 20) stale = true;
  if (!stale && feedKind === 'live' && nowSec - hb > 30) stale = true;

  const pos = positionOf(bot);
  const cele = celebrations.get(bot.source);
  const celebrating = !!(cele && nowMs < cele.until && cele.pnl > 0);
  let mode = 'scanning';
  if (stale || bot.running === false) mode = 'idle';
  else if (pos) mode = 'holding';
  else if (celebrating) mode = 'win';
  else if (bot.last_action === 'backoff') mode = 'idle';

  const pnl = pos ? pos.pnl : celebrating ? cele.pnl : 0;
  const pnlState = !Number.isFinite(pnl) || pnl === 0 ? 'flat' : pnl > 0 ? 'profit' : 'loss';
  let label = 'SCANNING';
  if (mode === 'holding') label = `HOLDING ${sideWord(pos.side).toUpperCase()}`;
  else if (mode === 'win') label = 'WIN';
  else if (mode === 'idle' && stale) label = 'STALE';
  else if (mode === 'idle' && bot.running === false) label = 'OFFLINE';
  else if (mode === 'idle') label = 'COOLDOWN';
  else if (bot.last_action && ACTION_LABEL[bot.last_action]) label = ACTION_LABEL[bot.last_action];
  else if (bot.last_action) label = String(bot.last_action).replaceAll('_', ' ').toUpperCase();

  return {
    mode,
    stale,
    pnlState,
    side: pos ? pos.side : celebrating ? cele.side : '',
    label,
    pos,
    cele: celebrating ? cele : null
  };
}

function applyFeed(data, kind, url) {
  normalize(data);
  noteTrades(data);
  latest = data;
  feedKind = kind;
  feedUrl = url;
  feedDown = false;
  syncBaselines(data);
  const pill = $('pillFeed');
  pill.title = url;
  renderHud();
  renderBots();
  renderTape();
  renderLegend();
  updateFeedPill();
}

let feedBusy = false;
async function pollFeed() {
  if (feedBusy) return;
  feedBusy = true;
  try {
    const override = new URLSearchParams(location.search).get('feed');
    if (override) {
      const custom = await tryFetch(bust(override));
      if (custom) applyFeed(custom, 'custom', override);
      else {
        const local = await tryFetch(bust(LOCAL_FEED));
        if (local) applyFeed(local, 'snapshot', LOCAL_FEED);
        else { feedDown = true; updateFeedPill(); }
      }
      return;
    }
    const remoteP = tryFetch(bust(REMOTE_FEED));
    const localP = tryFetch(bust(LOCAL_FEED));
    const local = await localP;
    if (local && feedKind !== 'live' && feedKind !== 'custom') applyFeed(local, 'snapshot', LOCAL_FEED);
    const remote = await remoteP;
    if (remote) applyFeed(remote, 'live', REMOTE_FEED);
    else if (!local && !latest) { feedDown = true; updateFeedPill(); }
    else if (!remote && feedKind === 'live' && local) applyFeed(local, 'snapshot', LOCAL_FEED);
  } finally {
    feedBusy = false;
  }
}

function updateFeedPill() {
  const pill = $('pillFeed');
  const em = pill.querySelector('em');
  if (!latest || feedKind == null) {
    pill.dataset.state = feedDown ? 'down' : 'connecting';
    em.textContent = feedDown ? 'offline' : 'connecting';
    return;
  }
  const age = Number.isFinite(Number(latest.updated_epoch))
    ? Date.now() / 1000 - Number(latest.updated_epoch)
    : 0;
  const label = fmtAge(age);
  if (feedKind === 'live') {
    pill.dataset.state = age > 20 ? 'lag' : 'live';
    em.textContent = age > 20 ? `lag ${label}` : `live · ${label}`;
  } else if (feedKind === 'custom') {
    pill.dataset.state = 'live';
    em.textContent = `custom · ${label}`;
  } else {
    pill.dataset.state = 'snapshot';
    em.textContent = `snapshot · ${label}`;
  }
}

function buildStats() {
  const root = $('stats');
  const defs = [
    ['equity', 'Equity', true],
    ['total', 'Total P&L', false],
    ['realized', 'Realized', false],
    ['unrealized', 'Unrealized', false],
    ['cash', 'Cash', false],
    ['win', 'Win rate', false]
  ];
  for (const [id, label, hero] of defs) {
    const v = h('strong', { class: 'v' }, '—');
    const s = h('span', { class: 'sub' }, '');
    const card = h('div', { class: hero ? 'stat stat-equity' : 'stat' },
      h('span', { class: 'k' }, label), v, s);
    statNodes[id] = { v, s };
    root.append(card);
  }
}

function renderHud() {
  const ledger = latest?.ledger || {};
  const start = Number(ledger.starting_cash_usd);
  const equity = Number(ledger.equity_usd);
  const total = Number(ledger.total_pnl_usd);
  const realized = Number(ledger.realized_pnl_usd);
  const unreal = Number(ledger.unrealized_pnl_usd);
  const cash = Number(ledger.cash_usd);
  const wins = Number(ledger.win_count);
  const closed = Number(ledger.closed_count);
  const pct = Number(ledger.total_pnl_pct);
  const delta = Number.isFinite(equity) && Number.isFinite(start) ? equity - start : total;

  statNodes.equity.v.textContent = money(equity);
  statNodes.equity.s.textContent = Number.isFinite(delta) && Number.isFinite(start)
    ? `${money(delta, true)} vs ${money(start)}`
    : '';
  statNodes.equity.s.className = `sub ${toneOf(delta)}`;

  statNodes.total.v.textContent = money(total, true);
  statNodes.total.v.className = `v ${toneOf(total)}`;
  statNodes.total.s.textContent = Number.isFinite(pct) ? `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%` : '';
  statNodes.total.s.className = `sub ${toneOf(total)}`;

  statNodes.realized.v.textContent = money(realized, true);
  statNodes.realized.v.className = `v ${toneOf(realized)}`;
  statNodes.realized.s.textContent = Number.isFinite(closed) ? `${closed} closed` : '';

  statNodes.unrealized.v.textContent = money(unreal, true);
  statNodes.unrealized.v.className = `v ${toneOf(unreal)}`;
  statNodes.unrealized.s.textContent = 'open marks';

  statNodes.cash.v.textContent = money(cash);
  statNodes.cash.v.className = 'v';
  const openCost = Number(ledger.open_cost_usd);
  statNodes.cash.s.textContent = Number.isFinite(openCost) ? `open cost ${money(openCost)}` : '';

  const rate = closed > 0 ? (wins / closed) * 100 : null;
  statNodes.win.v.textContent = rate == null ? '—' : `${rate.toFixed(1)}%`;
  statNodes.win.s.textContent = Number.isFinite(wins) && Number.isFinite(closed) ? `${wins} / ${closed}` : '';
}

function buildLane(bot) {
  const meta = metaFor(bot);
  const sprite = h('div', { class: 'sprite' });
  const bob = h('div', { class: 'bob' });
  bob.innerHTML = SPRITES[meta.id] || SPRITES.generic;
  sprite.append(bob);
  const lane = h('article', {
    class: 'lane',
    id: `lane-${bot.source}`,
    tabindex: '0',
    role: 'button',
    onclick: () => toggleFocus(bot.source),
    onkeydown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFocus(bot.source);
      }
    }
  },
    h('div', { class: 'lane-id' },
      h('span', { class: 'lane-name' }),
      h('span', { class: 'lane-market' })),
    h('div', { class: 'track' },
      h('div', { class: 'reticle', 'aria-hidden': 'true' }),
      h('div', { class: 'actor' },
        h('div', { class: 'radar', 'aria-hidden': 'true' }),
        h('div', { class: 'ping', 'aria-hidden': 'true' }),
        h('div', { class: 'aura', 'aria-hidden': 'true' }),
        h('div', { class: 'arrow', 'aria-hidden': 'true' }),
        sprite,
        h('div', { class: 'hold-readout' },
          h('div', { class: 'hr-side' }),
          h('div', { class: 'hr-px' }),
          h('div', { class: 'hr-pnl' })),
        h('div', { class: 'float-pnl' }))),
    h('div', { class: 'lane-meta' },
      h('span', { class: 'lane-status' }),
      h('span', { class: 'lane-left', 'data-left-for': bot.source }))
  );
  lane.style.setProperty('--bot', meta.color);
  lane.style.setProperty('--patrol', meta.patrol);
  lane.style.setProperty('--patrol-delay', meta.delay);
  lane.dataset.bot = meta.id;
  return lane;
}

function updateLane(lane, bot, visual) {
  lane.querySelector('.lane-name').textContent = bot.bot_name || metaFor(bot).id;
  lane.querySelector('.lane-market').textContent = `${assetOf(bot)} · ${bot.timeframe || ''}`.trim();
  lane.querySelector('.lane-status').textContent = visual.label;
  setAttr(lane, 'data-mode', visual.mode);
  setAttr(lane, 'data-side', visual.side || 'none');
  setAttr(lane, 'data-pnl', visual.mode === 'holding' ? visual.pnlState : 'flat');
  const pos = visual.pos;
  const sideEl = lane.querySelector('.hr-side');
  const pxEl = lane.querySelector('.hr-px');
  const pnlEl = lane.querySelector('.hr-pnl');
  if (pos) {
    sideEl.textContent = sideWord(pos.side).toUpperCase();
    pxEl.textContent = `${pos.entry.toFixed(2)} → ${Number.isFinite(pos.bid) ? pos.bid.toFixed(2) : '—'}`;
    pnlEl.textContent = money(pos.pnl, true);
    pnlEl.className = `hr-pnl ${toneOf(pos.pnl)}`;
  }
  const badge = lane.querySelector('.float-pnl');
  badge.textContent = visual.cele ? money(visual.cele.pnl, true) : '';
  lane.setAttribute('aria-label', `${bot.bot_name || 'Bot'}, ${assetOf(bot)} ${bot.timeframe || ''}, ${visual.label}`);
}

function buildCard(bot) {
  const meta = metaFor(bot);
  const refs = {};
  const slot = (name, tag, className, attrs) => {
    const node = h(tag, Object.assign({ class: className }, attrs || {}));
    refs[name] = node;
    return node;
  };
  const fair = slot('fairMark', 'i', 'fairbar-fair');
  const book = slot('bookMark', 'i', 'fairbar-book');
  const open = slot('open', 'div', 'open-row');
  const btn = h('button', {
    class: 'card',
    type: 'button',
    onclick: () => toggleFocus(bot.source)
  },
    h('div', { class: 'card-top' },
      h('div', null, slot('name', 'div', 'card-name'), slot('tf', 'div', 'card-tf')),
      h('div', null, slot('label', 'div', 'card-label'), slot('left', 'div', 'count', { 'data-left-for': bot.source }))),
    slot('title', 'div', 'card-title'),
    h('div', { class: 'card-spot' },
      h('div', { class: 'spot-col' }, h('span', { class: 'k' }, 'Spot'), slot('spot', 'b')),
      h('div', { class: 'spot-col' }, h('span', { class: 'k' }, 'Price to beat'), slot('beat', 'b'))),
    slot('delta', 'div', 'delta'),
    h('div', null,
      h('div', { class: 'prob-row' }, slot('fair', 'span'), slot('edge', 'span', 'edge')),
      h('div', { class: 'fairbar' }, h('div', { class: 'fairbar-track' }), fair, book),
      h('div', { class: 'book-row' }, slot('up', 'span'), slot('down', 'span'))),
    h('div', { class: 'card-foot' }, slot('record', 'span', 'record'), slot('pnl', 'span', 'pnl-fig')),
    open
  );
  btn.style.setProperty('--bot', meta.color);
  btn._refs = refs;
  return btn;
}

function updateCard(card, bot, visual) {
  const refs = card._refs;
  const assetName = assetOf(bot);
  refs.name.textContent = bot.bot_name || 'Bot';
  refs.tf.textContent = `${assetName} ${bot.timeframe || ''}`.trim();
  refs.label.textContent = visual.label;
  refs.title.textContent = bot.title || bot.slug || 'Window';
  const spot = Number(bot.spot);
  const ref = Number(bot.ref_price);
  refs.spot.textContent = fmtSpot(assetName, spot);
  refs.beat.textContent = fmtSpot(assetName, ref);
  if (Number.isFinite(spot) && Number.isFinite(ref)) {
    const d = spot - ref;
    const pct = ref ? (d / ref) * 100 : 0;
    const digits = assetName === 'XRP' ? 4 : 2;
    const sign = d > 0 ? '+' : d < 0 ? '−' : '';
    const dir = d > 0 ? 'ABOVE' : d < 0 ? 'BELOW' : 'AT BEAT';
    refs.delta.textContent = `${sign}${Math.abs(d).toFixed(digits)} · ${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct).toFixed(2)}% · ${dir}`;
    refs.delta.className = `delta ${d > 0 ? 'above' : d < 0 ? 'below' : ''}`;
  } else {
    refs.delta.textContent = '—';
    refs.delta.className = 'delta';
  }
  const fair = unitProb(bot.fair_p_up);
  const bid = Number(bot.up_bid);
  const ask = Number(bot.up_ask);
  const mid = Number.isFinite(bid) && Number.isFinite(ask) ? (bid + ask) / 2 : null;
  refs.fair.textContent = fair == null ? 'Fair —' : `Fair ${(fair * 100).toFixed(1)}%`;
  if (fair != null && mid != null) {
    const edge = (fair - mid) * 100;
    refs.edge.textContent = `Edge ${edge > 0 ? '+' : edge < 0 ? '−' : ''}${Math.abs(edge).toFixed(1)}¢`;
    refs.edge.className = `edge ${toneOf(edge)}`;
  } else {
    refs.edge.textContent = '';
    refs.edge.className = 'edge';
  }
  refs.fairMark.style.left = fair == null ? '0%' : `${fair * 100}%`;
  refs.fairMark.style.display = fair == null ? 'none' : '';
  refs.bookMark.style.left = mid == null ? '0%' : `${Math.min(1, Math.max(0, mid)) * 100}%`;
  refs.bookMark.style.display = mid == null ? 'none' : '';
  const upBid = Number(bot.up_bid);
  const upAsk = Number(bot.up_ask);
  const dnBid = Number(bot.down_bid);
  const dnAsk = Number(bot.down_ask);
  refs.up.textContent = `UP ${num2(upBid)} / ${num2(upAsk)}`;
  refs.down.textContent = `DN ${num2(dnBid)} / ${num2(dnAsk)}`;
  const closed = Number(bot.closed_trades) || 0;
  const wins = Number(bot.wins) || 0;
  refs.record.textContent = `${wins}W–${Math.max(0, closed - wins)}L`;
  const realized = Number(bot.realized_pnl_usd);
  refs.pnl.textContent = money(realized, true);
  refs.pnl.className = `pnl-fig ${toneOf(realized)}`;
  if (visual.pos) {
    const p = visual.pos;
    refs.open.hidden = false;
    refs.open.textContent = `Open ${sideWord(p.side)} · in ${num2(p.entry)} · bid ${num2(p.bid)} · ${money(p.pnl, true)}`;
  } else refs.open.hidden = true;
  card.setAttribute('aria-pressed', focusSource === bot.source ? 'true' : 'false');
  card.setAttribute('aria-label', `${bot.bot_name} details, ${visual.label}`);
}

function num2(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(2) : '—';
}

function placeInOrder(parent, nodes) {
  const current = [...parent.children];
  if (current.length === nodes.length && current.every((node, i) => node === nodes[i])) return;
  for (const node of nodes) parent.appendChild(node);
}

function renderBots() {
  const bots = orderedBots();
  const lanes = $('lanes');
  const cards = $('cards');
  const seen = new Set();
  const now = Date.now();
  const laneOrder = [];
  const cardOrder = [];
  for (const bot of bots) {
    if (!bot.source) continue;
    seen.add(bot.source);
    let lane = laneNodes.get(bot.source);
    if (!lane) {
      lane = buildLane(bot);
      laneNodes.set(bot.source, lane);
    }
    let card = cardNodes.get(bot.source);
    if (!card) {
      card = buildCard(bot);
      cardNodes.set(bot.source, card);
    }
    const visual = derive(bot, now);
    updateLane(lane, bot, visual);
    updateCard(card, bot, visual);
    laneOrder.push(lane);
    cardOrder.push(card);
  }
  placeInOrder(lanes, laneOrder);
  placeInOrder(cards, cardOrder);
  for (const [source, node] of laneNodes) {
    if (!seen.has(source)) {
      node.remove();
      laneNodes.delete(source);
    }
  }
  for (const [source, node] of cardNodes) {
    if (!seen.has(source)) {
      node.remove();
      cardNodes.delete(source);
    }
  }
  paintFocus();
  paintCountdown();
}

function paintFocus() {
  for (const [source, lane] of laneNodes) lane.classList.toggle('is-on', source === focusSource);
  for (const [source, card] of cardNodes) {
    card.classList.toggle('is-on', source === focusSource);
    card.setAttribute('aria-pressed', source === focusSource ? 'true' : 'false');
  }
}

function toggleFocus(source) {
  focusSource = focusSource === source ? null : source;
  const bot = (latest?.bots || []).find((b) => b.source === source);
  if (focusSource && bot) setAsset(assetOf(bot));
  else paintFocus();
}

function paintCountdown() {
  if (!latest) return;
  const now = Date.now();
  for (const bot of orderedBots()) {
    const left = liveLeft(bot);
    const text = fmtLeft(left);
    const cls = left <= 0 ? 'zero' : left < 30 ? 'urgent' : '';
    document.querySelectorAll(`[data-left-for="${CSS.escape(bot.source)}"]`).forEach((el) => {
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('urgent', cls === 'urgent');
      el.classList.toggle('zero', cls === 'zero');
      if (el.classList.contains('count')) el.classList.add('count');
      if (el.classList.contains('lane-left')) el.classList.add('lane-left');
    });
    const lane = laneNodes.get(bot.source);
    const card = cardNodes.get(bot.source);
    const visual = derive(bot, now);
    if (lane) updateLane(lane, bot, visual);
    if (card) {
      const label = card._refs.label;
      if (label.textContent !== visual.label) label.textContent = visual.label;
      if (visual.pos) {
        card._refs.open.hidden = false;
        card._refs.open.textContent = `Open ${sideWord(visual.pos.side)} · in ${num2(visual.pos.entry)} · bid ${num2(visual.pos.bid)} · ${money(visual.pos.pnl, true)}`;
      }
    }
  }
}

function renderTape() {
  const trades = [...(latest?.recent_trades || [])].filter(Boolean);
  trades.sort((a, b) => (Date.parse(b.closed_at) || 0) - (Date.parse(a.closed_at) || 0));
  const sig = trades.map((t) => t.id).join('|');
  if (sig === tapeSig) return;
  tapeSig = sig;
  const track = $('tapeTrack');
  track.replaceChildren();
  const announce = $('tapeAnnouncer');
  if (!trades.length) {
    track.classList.remove('is-run');
    track.append(h('div', { class: 'tape-empty' }, 'Waiting for the first close'));
    return;
  }
  const seq = () => {
    const row = h('div', { class: 'tape-seq' });
    for (const trade of trades) row.append(tradeChip(trade));
    return row;
  };
  track.append(seq(), seq());
  track.classList.add('is-run');
  const top = trades[0];
  announce.textContent = `${top.bot_name || 'Bot'} closed ${top.side || ''} ${money(top.pnl_usd, true)}`;
}

function tradeChip(trade) {
  const pnl = Number(trade.pnl_usd);
  const klass = pnl > 0 ? 'win' : pnl < 0 ? 'loss' : '';
  return h('span', {
    class: `chip ${klass}`,
    title: `${trade.shares ?? '—'} shares · cost ${money(trade.cost_usd)}`
  },
    h('b', null, trade.bot_name || trade.source || 'Bot'),
    h('i', null, trade.side || ''),
    h('span', null, `${num2(trade.entry_price)}→${num2(trade.exit_price)}`),
    h('strong', null, money(pnl, true)),
    h('time', null, fmtEt(trade.closed_at)));
}

function setAsset(next) {
  asset = next === 'XRP' ? 'XRP' : 'BTC';
  $('btnBTC').setAttribute('aria-pressed', asset === 'BTC' ? 'true' : 'false');
  $('btnXRP').setAttribute('aria-pressed', asset === 'XRP' ? 'true' : 'false');
  $('chart-title').textContent = asset === 'BTC' ? 'Bitcoin' : 'XRP';
  $('chart-sub').textContent = `${productOf(asset)} · 1 minute · Price to Beat`;
  $('miniLabel').textContent = asset === 'BTC' ? 'XRP' : 'BTC';
  paintQuotes();
  renderLegend();
  paintFocus();
}

function renderLegend() {
  const root = $('refLegend');
  root.replaceChildren();
  if (!latest) return;
  for (const bot of orderedBots()) {
    if (assetOf(bot) !== asset) continue;
    const ref = Number(bot.ref_price);
    if (!Number.isFinite(ref)) continue;
    const spot = lastPrice[productOf(asset)];
    const dir = Number.isFinite(spot) ? (spot >= ref ? 'above' : 'below') : '';
    const item = h('span', null,
      h('i'),
      `${bot.bot_name || 'Bot'} ${bot.timeframe || ''}  ${fmtSpot(asset, ref)}${dir ? ` · spot ${dir}` : ''}`);
    item.style.color = metaFor(bot).color;
    if (focusSource && focusSource !== bot.source) item.style.opacity = '0.45';
    root.append(item);
  }
}

function setMkt(state) {
  mktState = state;
  const pill = $('pillMkt');
  pill.dataset.state = state;
  const labels = { connecting: 'connecting', live: 'live', polling: 'polling', down: 'offline' };
  pill.querySelector('em').textContent = labels[state] || state;
}

function parseTime(value) {
  if (value == null) return Date.now();
  const cleaned = String(value).replace(/(\.\d{3})\d+/, '$1');
  const ms = Date.parse(cleaned);
  return Number.isFinite(ms) ? ms : Date.now();
}

function seriesOf(product) {
  const minutes = minuteSeries[product];
  const tail = liveTail[product];
  if (!tail.length) return minutes;
  const bucket = Math.floor(tail[0].t / 60000) * 60000;
  return minutes.filter((p) => p.t < bucket).concat(tail);
}

function ingestTick(product, price, timeMs) {
  if (!Number.isFinite(price)) return;
  const prev = lastPrice[product];
  lastPrice[product] = price;
  prevDir[product] = prev == null || price === prev ? prevDir[product] : price > prev ? 1 : -1;
  const tail = liveTail[product];
  const last = tail[tail.length - 1];
  if (last && timeMs - last.t < 100) {
    last.p = price;
    last.t = timeMs;
  } else tail.push({ t: timeMs, p: price });
  const cutoff = timeMs - 4 * 60 * 1000;
  while (tail.length && tail[0].t < cutoff) tail.shift();
  const bucket = Math.floor(timeMs / 60000) * 60000;
  const minutes = minuteSeries[product];
  const bar = minutes[minutes.length - 1];
  if (!bar || bar.t < bucket) minutes.push({ t: bucket, p: price });
  else if (bar.t === bucket) bar.p = price;
  if (minutes.length > 420) minutes.splice(0, minutes.length - 420);
  if (prev != null && prev !== price) detectCross(product, prev, price);
  paintQuotes();
}

async function loadHistory(product, attempt = 0) {
  try {
    const res = await fetch(`https://api.exchange.coinbase.com/products/${product}/candles?granularity=60`, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('shape');
    const points = data.slice(0, 180).reverse().map((row) => ({
      t: Number(row[0]) * 1000,
      p: Number(row[4])
    })).filter((p) => Number.isFinite(p.t) && Number.isFinite(p.p));
    if (points.length < 2) throw new Error('short');
    const tail = liveTail[product];
    const tailStart = tail.length ? tail[0].t : Infinity;
    minuteSeries[product] = points.filter((p) => p.t < tailStart);
    if (lastPrice[product] == null) lastPrice[product] = points[points.length - 1].p;
    paintQuotes();
  } catch {
    if (attempt < 2) setTimeout(() => loadHistory(product, attempt + 1), 1200 * (attempt + 1));
  }
}

function paintQuotes() {
  const btc = lastPrice['BTC-USD'];
  const xrp = lastPrice['XRP-USD'];
  $('btnBTC').querySelector('em').textContent = btc == null ? '—' : fmtSpot('BTC', btc);
  $('btnXRP').querySelector('em').textContent = xrp == null ? '—' : fmtSpot('XRP', xrp);
  const selected = lastPrice[productOf(asset)];
  const other = lastPrice[productOf(asset === 'BTC' ? 'XRP' : 'BTC')];
  const px = $('quotePx');
  px.textContent = selected == null ? '—' : `$${fmtSpot(asset, selected)}`;
  const dir = prevDir[productOf(asset)];
  const meta = $('quoteMeta');
  if (mktState === 'live') meta.textContent = dir > 0 ? 'tick up' : dir < 0 ? 'tick down' : 'tick';
  else if (mktState === 'polling') meta.textContent = 'rest poll';
  else meta.textContent = 'waiting';
  meta.className = dir > 0 ? 'up' : dir < 0 ? 'down' : '';
  $('miniPx').textContent = other == null ? '—' : fmtSpot(asset === 'BTC' ? 'XRP' : 'BTC', other);
}

function botsForAsset(name) {
  return orderedBots().filter((bot) => assetOf(bot) === name);
}

function detectCross(product, prev, price) {
  const name = product.startsWith('XRP') ? 'XRP' : 'BTC';
  const now = Date.now();
  for (const bot of botsForAsset(name)) {
    const ref = Number(bot.ref_price);
    if (!Number.isFinite(ref)) continue;
    if ((prev - ref) === 0 || (price - ref) === 0) continue;
    if ((prev - ref) * (price - ref) > 0) continue;
    if (now - (lastCross.get(bot.source) || 0) < 8000) continue;
    lastCross.set(bot.source, now);
    const dir = price > ref ? 'above' : 'below';
    const flash = $('crossFlash');
    flash.hidden = false;
    flash.style.color = metaFor(bot).color;
    flash.textContent = `${bot.bot_name || 'Bot'} · spot crossed ${dir} Price to Beat`;
    const lane = laneNodes.get(bot.source);
    if (lane) {
      lane.classList.remove('crossed');
      void lane.offsetWidth;
      lane.classList.add('crossed');
    }
    clearTimeout(detectCross._t);
    detectCross._t = setTimeout(() => { flash.hidden = true; }, 2800);
  }
}

function connectWS() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  let socket;
  try {
    socket = new WebSocket('wss://ws-feed.exchange.coinbase.com');
  } catch {
    setMkt(anyPrice() ? 'polling' : 'down');
    startPricePolling();
    scheduleReconnect();
    return;
  }
  ws = socket;
  socket.onopen = () => {
    wsBackoff = 1000;
    setMkt('live');
    stopPricePolling();
    socket.send(JSON.stringify({
      type: 'subscribe',
      product_ids: PRODUCTS,
      channels: ['ticker', 'heartbeat']
    }));
  };
  socket.onmessage = (event) => {
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    if (!msg || msg.type !== 'ticker') return;
    if (!PRODUCTS.includes(msg.product_id)) return;
    ingestTick(msg.product_id, Number(msg.price), parseTime(msg.time));
    if (mktState !== 'live') {
      setMkt('live');
      stopPricePolling();
    }
  };
  socket.onerror = () => {};
  socket.onclose = () => {
    if (!anyPrice()) setMkt('down');
    else if (mktState === 'live') setMkt('polling');
    startPricePolling();
    scheduleReconnect();
  };
}

function scheduleReconnect() {
  if (wsRetry) return;
  const wait = wsBackoff;
  wsBackoff = Math.min(wsBackoff * 2, 30000);
  wsRetry = setTimeout(() => {
    wsRetry = null;
    connectWS();
  }, wait);
}

function anyPrice() {
  return lastPrice['BTC-USD'] != null || lastPrice['XRP-USD'] != null;
}

function startPricePolling() {
  if (pricePoll) return;
  pollPrices();
  pricePoll = setInterval(pollPrices, 5000);
}

function stopPricePolling() {
  clearInterval(pricePoll);
  pricePoll = null;
}

async function pollPrices() {
  if (mktState === 'live') return;
  let ok = false;
  for (const product of PRODUCTS) {
    try {
      const res = await fetch(`https://api.exchange.coinbase.com/products/${product}/ticker`, { cache: 'no-store' });
      if (!res.ok) continue;
      const data = await res.json();
      const price = Number(data.price);
      if (!Number.isFinite(price)) continue;
      ingestTick(product, price, parseTime(data.time));
      ok = true;
    } catch { /* next poll */ }
  }
  if (mktState === 'live') return;
  setMkt(ok ? 'polling' : (anyPrice() ? 'polling' : 'down'));
}

function resize() {
  const stage = $('chartStage');
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view = { w: Math.max(10, rect.width), h: Math.max(10, rect.height), dpr };
  const canvas = $('chart');
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  const mini = $('mini');
  const box = mini.getBoundingClientRect();
  mini._view = { w: Math.max(10, box.width), h: Math.max(10, box.height), dpr };
  mini.width = Math.round(mini._view.w * dpr);
  mini.height = Math.round(mini._view.h * dpr);
}

function draw() {
  drawChart($('chart'), productOf(asset), view, true);
  const other = asset === 'BTC' ? 'XRP' : 'BTC';
  drawChart($('mini'), productOf(other), $('mini')._view || { w: 112, h: 42, dpr: 1 }, false);
}

function drawChart(canvas, product, box, full) {
  if (!canvas || !box) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { w, h, dpr } = box;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = full ? '#090b10' : 'transparent';
  if (full) ctx.fillRect(0, 0, w, h);
  const points = seriesOf(product);
  const name = product.startsWith('XRP') ? 'XRP' : 'BTC';
  const refs = full && latest ? botsForAsset(name).map((bot) => ({
    bot,
    ref: Number(bot.ref_price),
    color: metaFor(bot).color
  })).filter((r) => Number.isFinite(r.ref)) : [];
  if (points.length < 2) {
    if (full) {
      ctx.fillStyle = '#8e9bb0';
      ctx.font = '12px IBM Plex Mono, ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(mktState === 'down' ? 'Coinbase unreachable — retrying' : 'Loading Coinbase history…', w / 2, h / 2);
    }
    return;
  }
  const padL = full ? 68 : 2;
  const padR = full ? 86 : 4;
  const padT = full ? 16 : 4;
  const padB = full ? 22 : 4;
  const plotL = padL;
  const plotR = w - padR;
  const plotT = padT;
  const plotB = h - padB;
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (p.p < min) min = p.p;
    if (p.p > max) max = p.p;
  }
  for (const r of refs) {
    if (r.ref < min) min = r.ref;
    if (r.ref > max) max = r.ref;
  }
  if (!(max > min)) {
    min *= 0.999;
    max *= 1.001;
  }
  const pad = (max - min) * (full ? 0.14 : 0.2) || Math.abs(min) * 0.002 || 1;
  min -= pad;
  max += pad;
  const t0 = points[0].t;
  const t1 = Math.max(points[points.length - 1].t, Date.now());
  const span = Math.max(1, t1 - t0);
  const xOf = (t) => plotL + ((t - t0) / span) * (plotR - plotL);
  const yOf = (p) => plotT + ((max - p) / (max - min)) * (plotB - plotT);
  const line = name === 'XRP' ? '#7af0e0' : '#f3efe4';

  if (full) {
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.font = '11px IBM Plex Mono, ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const p = min + ((max - min) * i) / 3;
      const y = yOf(p);
      ctx.beginPath();
      ctx.moveTo(plotL, y);
      ctx.lineTo(plotR, y);
      ctx.stroke();
      if (y > plotB - 16 || y < plotT + 10) continue;
      ctx.fillStyle = '#8e9bb0';
      ctx.fillText(fmtAxis(name, p), plotL - 8, y + 4);
    }
    ctx.fillStyle = '#8e9bb0';
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    const plotW = plotR - plotL;
    const ticks = plotW < 420 ? 2 : plotW < 680 ? 3 : 4;
    for (let i = 0; i < ticks; i++) {
      const t = t0 + (span * i) / Math.max(1, ticks - 1);
      const x = xOf(Math.min(t, points[points.length - 1].t));
      ctx.textAlign = i === 0 ? 'left' : i === ticks - 1 ? 'right' : 'center';
      ctx.fillText(fmt.format(t), i === 0 ? plotL : i === ticks - 1 ? plotR : x, h - 7);
    }
  }

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(xOf(points[0].t), yOf(points[0].p));
    for (let i = 1; i < points.length; i++) ctx.lineTo(xOf(points[i].t), yOf(points[i].p));
  };
  if (full) {
    trace();
    ctx.lineTo(xOf(points[points.length - 1].t), plotB);
    ctx.lineTo(xOf(points[0].t), plotB);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, plotT, 0, plotB);
    grad.addColorStop(0, name === 'XRP' ? 'rgba(122,240,224,0.28)' : 'rgba(255,176,32,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }

  if (full) {
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.25;
    ctx.font = '11px IBM Plex Mono, ui-monospace, monospace';
    const labels = [];
    for (const r of refs) {
      const y = yOf(r.ref);
      const dim = focusSource && focusSource !== r.bot.source;
      ctx.globalAlpha = dim ? 0.28 : 0.95;
      ctx.strokeStyle = r.color;
      ctx.beginPath();
      ctx.moveTo(plotL, y);
      ctx.lineTo(plotR, y);
      ctx.stroke();
      labels.push({ y, text: `${r.bot.bot_name || ''} ${r.bot.timeframe || ''}`.trim(), color: r.color, dim });
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    labels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) {
      if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
    }
    for (const label of labels) {
      const y = Math.min(plotB - 2, Math.max(plotT + 10, label.y));
      ctx.globalAlpha = label.dim ? 0.35 : 1;
      ctx.fillStyle = label.color;
      ctx.textAlign = 'left';
      ctx.fillText(label.text, plotR + 6, y + 3);
    }
    ctx.globalAlpha = 1;
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = name === 'XRP' ? 'rgba(122,240,224,0.35)' : 'rgba(255,176,32,0.35)';
  ctx.lineWidth = full ? 5 : 3;
  trace();
  ctx.stroke();
  ctx.strokeStyle = line;
  ctx.lineWidth = full ? 1.7 : 1.4;
  trace();
  ctx.stroke();

  const last = points[points.length - 1];
  const x = xOf(last.t);
  const y = yOf(last.p);
  const pulse = 3.2 + Math.sin(performance.now() / 180) * 1.3;
  ctx.beginPath();
  ctx.fillStyle = name === 'XRP' ? 'rgba(122,240,224,0.25)' : 'rgba(243,239,228,0.22)';
  ctx.arc(x, y, pulse + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = line;
  ctx.arc(x, y, full ? pulse : 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (full && w >= 680 && x > plotL + 90) {
    const tag = `$${fmtSpot(name, last.p)}`;
    ctx.font = '12px IBM Plex Mono, ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4f6fb';
    ctx.fillText(tag, x - 10, Math.max(plotT + 12, y - 10));
  }
}

function loop() {
  if (!chartLoop) return;
  draw();
  chartRaf = requestAnimationFrame(loop);
}

function bindControls() {
  $('btnBTC').addEventListener('click', () => setAsset('BTC'));
  $('btnXRP').addEventListener('click', () => setAsset('XRP'));
  $('miniSwitch').addEventListener('click', () => setAsset(asset === 'BTC' ? 'XRP' : 'BTC'));
}

function boot() {
  buildStats();
  bindControls();
  setAsset('BTC');
  resize();
  new ResizeObserver(() => resize()).observe($('chartStage'));
  loop();
  loadHistory('BTC-USD');
  loadHistory('XRP-USD');
  connectWS();
  pollFeed();
  setInterval(pollFeed, 4000);
  setInterval(() => {
    paintCountdown();
    updateFeedPill();
    renderLegend();
  }, 250);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      chartLoop = false;
      cancelAnimationFrame(chartRaf);
    } else if (!chartLoop) {
      chartLoop = true;
      loop();
    }
  });
}

boot();
