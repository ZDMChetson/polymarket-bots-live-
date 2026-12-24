'use strict';

const REMOTE_FEED = 'https://raw.githubusercontent.com/ZDMChetson/polymarket-bots-live-/live-data/state.json';
const LOCAL_FEED = './data/state.json';
const FEED_RELAYS = ['wss://relay.primal.net', 'wss://nos.lol'];
const FEED_PUBKEY = '8fb3f323c0e7165f35d3b037e3d54b74a8f50964c6666a9b5dd417993a2fc025';
const FEED_D_TAG = 'pm-paper-floor-live-state';
const FEED_STALE_SEC = 20;
const RELAY_RECONNECT_MS = 3000;
const PM_EVENT = 'https://web.polymarket.us/gateway.events.v1.EventsService/GetEventBySlug';
const PM_HISTORY = 'https://web.polymarket.us/gateway.asset_prices.v1.AssetPricesService/GetAssetPriceHistory';
const PRODUCTS = ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD'];
const ASSETS = ['BTC', 'ETH', 'SOL', 'XRP'];
const PM_ASSETS = ['crypto:btc', 'crypto:eth', 'crypto:sol', 'crypto:xrp'];
const ORDER = ['pm-btc-5m', 'pm-btc-15m', 'pm-eth-5m', 'pm-eth-15m', 'pm-sol-5m', 'pm-xrp-5m', 'pm-xrp-15m'];
const ROUND_SPECS = {
  'pm-btc-5m': { asset: 'BTC', interval: 300, prefix: 'btc-updown-5m' },
  'pm-btc-15m': { asset: 'BTC', interval: 900, prefix: 'btc-updown-15m' },
  'pm-eth-5m': { asset: 'ETH', interval: 300, prefix: 'eth-updown-5m' },
  'pm-eth-15m': { asset: 'ETH', interval: 900, prefix: 'eth-updown-15m' },
  'pm-sol-5m': { asset: 'SOL', interval: 300, prefix: 'sol-updown-5m' },
  'pm-xrp-5m': { asset: 'XRP', interval: 300, prefix: 'xrp-updown-5m' },
  'pm-xrp-15m': { asset: 'XRP', interval: 900, prefix: 'xrp-updown-15m' }
};
const BOTS = {
  'pm-btc-5m': { id: 'jackson', name: 'Jackson', color: '#ff7a3c', patrol: '6.0s', delay: '-0.4s', strategy: 'Multi-Indicator', blurb: 'Multi-Indicator + Whipsaw + Smart Reversal, 60¢–95¢ entries' },
  'pm-btc-15m': { id: 'julie', name: 'Julie', color: '#8b7cff', patrol: '5.6s', delay: '-0.8s', strategy: 'Scalper', blurb: '42¢–66¢ entries, +14¢ take-profit pop / trailing profit lock, no early stop-loss' },
  'pm-eth-5m': { id: 'papa', name: 'Papa', color: '#60a5fa', patrol: '7.6s', delay: '-3.1s', strategy: 'Multi-Indicator', blurb: 'Multi-Indicator + Whipsaw + Smart Reversal, 60¢–95¢ entries' },
  'pm-eth-15m': { id: 'willy', name: 'Willy', color: '#3ecbff', patrol: '6.4s', delay: '-1.2s', strategy: 'Two-Tier', blurb: 'Hold-to-expiry: 50¢–62¢ value band + 63¢–84¢ late high-conviction lock' },
  'pm-sol-5m': { id: 'walker', name: 'Walker', color: '#ffb020', patrol: '9.2s', delay: '-4.4s', strategy: 'Two-Tier', blurb: 'Hold-to-expiry: 50¢–62¢ value band + 63¢–84¢ late high-conviction lock' },
  'pm-xrp-5m': { id: 'rosito', name: 'Rosito', color: '#ff4f9a', patrol: '7.1s', delay: '-2.6s', strategy: 'Two-Tier', blurb: 'Hold-to-expiry: 50¢–62¢ value band + 63¢–84¢ late high-conviction lock' },
  'pm-xrp-15m': { id: 'neo', name: 'Neo', color: '#c6f54e', patrol: '8.3s', delay: '-5.5s', strategy: 'Two-Tier', blurb: 'Hold-to-expiry: 50¢–62¢ value band + 63¢–84¢ late high-conviction lock' }
};
const HISTORICAL_SOURCES = {
  'pm-btc-5m': { name: 'Willy', market: 'BTC 5m' },
  'pm-btc-15m': { name: 'Walker', market: 'BTC 15m' }
};
const ASSET_INFO = {
  BTC: { name: 'Bitcoin', product: 'BTC-USD', index: 'BRTI', digits: 2, line: '#f3efe4', glow: 'rgba(243,239,228,0.22)', fill: 'rgba(255,176,32,0.22)', stroke: 'rgba(255,176,32,0.35)' },
  ETH: { name: 'Ethereum', product: 'ETH-USD', index: 'ETHUSD_RTI', digits: 2, line: '#9db4ff', glow: 'rgba(157,180,255,0.25)', fill: 'rgba(98,126,234,0.26)', stroke: 'rgba(98,126,234,0.4)' },
  SOL: { name: 'Solana', product: 'SOL-USD', index: 'SOLUSD_RTI', digits: 4, line: '#c4b5fd', glow: 'rgba(196,181,253,0.25)', fill: 'rgba(153,69,255,0.24)', stroke: 'rgba(153,69,255,0.38)' },
  XRP: { name: 'XRP', product: 'XRP-USD', index: 'XRPUSD_RTI', digits: 5, line: '#7af0e0', glow: 'rgba(122,240,224,0.25)', fill: 'rgba(122,240,224,0.28)', stroke: 'rgba(122,240,224,0.35)' }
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

function knownAsset(name) {
  const key = String(name || '').toUpperCase();
  return ASSET_INFO[key] ? key : null;
}

function digitsOf(assetName) {
  return (ASSET_INFO[knownAsset(assetName) || 'BTC'] || ASSET_INFO.BTC).digits;
}

function nextAsset(name) {
  const i = ASSETS.indexOf(knownAsset(name) || 'BTC');
  return ASSETS[(i + 1) % ASSETS.length];
}

function assetFromProduct(product) {
  const p = String(product || '');
  if (p.startsWith('ETH')) return 'ETH';
  if (p.startsWith('SOL')) return 'SOL';
  if (p.startsWith('XRP')) return 'XRP';
  return 'BTC';
}

function fmtAxis(asset, n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  const digits = digitsOf(asset);
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtSpot(asset, n, digits) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const d = Number.isFinite(digits) ? digits : digitsOf(asset);
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function fmtPx(asset, n, digits) {
  const body = fmtSpot(asset, n, digits);
  return body === '—' ? body : `$${body}`;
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

// Share prices are 0–1 dollars. Cents keep a locked buy exact (0.86 → 86¢, 0.865 → 86.5¢).
function fmtCents(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const scaled = Math.round(v * 10000);
  const neg = scaled < 0;
  const abs = Math.abs(scaled);
  const whole = Math.trunc(abs / 100);
  const frac = abs % 100;
  const body = frac === 0
    ? String(whole)
    : frac % 10 === 0
      ? `${whole}.${frac / 10}`
      : `${whole}.${String(frac).padStart(2, '0')}`;
  return `${neg ? '−' : ''}${body}¢`;
}

function fmtShareUsd(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const scaled = Math.round(v * 10000);
  const neg = scaled < 0;
  const abs = Math.abs(scaled);
  const whole = Math.trunc(abs / 10000);
  const frac = abs % 10000;
  let digits;
  if (frac % 100 === 0) digits = String(Math.trunc(frac / 100)).padStart(2, '0');
  else if (frac % 10 === 0) digits = String(Math.trunc(frac / 10)).padStart(3, '0');
  else digits = String(frac).padStart(4, '0');
  return `${neg ? '−' : ''}$${whole}.${digits}`;
}

function lockPhrase(side, entry) {
  const word = sideWord(side).toUpperCase();
  const px = fmtCents(entry);
  return word ? `LOCK ${word} @ ${px}` : `LOCK @ ${px}`;
}

function stakeOf(pos) {
  if (Number.isFinite(pos.cost)) return pos.cost;
  if (Number.isFinite(pos.entry) && Number.isFinite(pos.shares)) return pos.entry * pos.shares;
  return NaN;
}

function latestClosed(bot) {
  const trades = latest?.recent_trades;
  if (!bot || !Array.isArray(trades)) return null;
  let best = null;
  let bestMs = null;
  for (const trade of trades) {
    if (!trade || trade.source !== bot.source) continue;
    if (trade.bot_name && bot.bot_name && trade.bot_name !== bot.bot_name) continue;
    const ms = Date.parse(trade.closed_at);
    if (!best) {
      best = trade;
      bestMs = Number.isFinite(ms) ? ms : null;
      continue;
    }
    if (!Number.isFinite(ms)) continue;
    if (bestMs == null || ms >= bestMs) {
      best = trade;
      bestMs = ms;
    }
  }
  return best;
}

function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

function metaFor(bot) {
  return BOTS[bot && bot.source] || { id: 'generic', name: (bot && bot.bot_name) || 'Bot', color: '#d5dbe6', patrol: '8s', delay: '-1s', strategy: '', blurb: '' };
}

function assetOf(bot) {
  const fromField = knownAsset(bot && bot.asset);
  if (fromField) return fromField;
  const spec = bot && ROUND_SPECS[bot.source];
  if (spec) return spec.asset;
  const historical = bot && HISTORICAL_SOURCES[bot.source];
  if (historical && historical.market) return historical.market.split(' ')[0];
  return 'BTC';
}

function timeframeOf(bot) {
  if (bot && bot.timeframe) return String(bot.timeframe);
  const spec = bot && ROUND_SPECS[bot.source];
  if (spec) return spec.interval === 900 ? '15m' : '5m';
  const historical = bot && HISTORICAL_SOURCES[bot.source];
  if (historical && historical.market) return historical.market.split(' ')[1] || '';
  return '';
}

function marketLabel(bot) {
  return `${assetOf(bot)} ${timeframeOf(bot)}`.trim();
}

function strategyOf(bot) {
  return metaFor(bot).strategy || '';
}

function strategyTitle(bot) {
  const meta = metaFor(bot);
  if (!meta.strategy) return '';
  return meta.blurb ? `${meta.strategy}: ${meta.blurb}` : meta.strategy;
}

function placeholderBot(source) {
  const meta = BOTS[source] || {};
  const spec = ROUND_SPECS[source] || {};
  return {
    source,
    bot_name: meta.name || 'Bot',
    asset: spec.asset || 'BTC',
    timeframe: spec.interval === 900 ? '15m' : '5m',
    running: false,
    last_action: 'scanning',
    closed_trades: 0,
    wins: 0,
    realized_pnl_usd: 0,
    open_position: null
  };
}

function productOf(assetName) {
  return (ASSET_INFO[knownAsset(assetName) || 'BTC'] || ASSET_INFO.BTC).product;
}

function utcSlug(prefix, startSec) {
  const d = new Date(startSec * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${prefix}-${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}z`;
}

function localWindow(spec, nowSec) {
  const start = Math.floor(nowSec / spec.interval) * spec.interval;
  return { start, end: start + spec.interval, slug: utcSlug(spec.prefix, start) };
}

function etRange(startSec, endSec) {
  const partsOf = (sec) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).formatToParts(new Date(sec * 1000));
    const get = (type) => parts.find((part) => part.type === type)?.value || '';
    return { month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), dayPeriod: get('dayPeriod') };
  };
  const clock = (part) => `${part.hour}:${part.minute}${part.dayPeriod}`;
  const a = partsOf(startSec);
  const b = partsOf(endSec);
  return `${a.month} ${a.day}, ${clock(a)} - ${clock(b)}`;
}

function epochSec(value) {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms / 1000 : null;
}

const SPRITES = {
  jackson: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <path d="M40 8v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <circle class="tip" cx="40" cy="7" r="2.8" fill="currentColor"/>
    <rect x="18" y="18" width="44" height="30" rx="8" fill="#1a100c" stroke="currentColor" stroke-width="2.5"/>
    <rect class="visor" x="26" y="28" width="28" height="8" rx="2" fill="currentColor"/>
    <path d="M30 40h20" stroke="#1a100c" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="24" y="50" width="32" height="12" rx="3" fill="#1a100c" stroke="currentColor" stroke-width="2.2"/>
    <path d="M28 68h24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="32" cy="68" r="4" fill="#1a100c" stroke="currentColor" stroke-width="2"/>
    <circle cx="48" cy="68" r="4" fill="#1a100c" stroke="currentColor" stroke-width="2"/>
  </svg>`,
  julie: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <path d="M24 30 40 12 56 30" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M58 22h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <circle class="tip" cx="70" cy="22" r="2.6" fill="currentColor"/>
    <rect x="18" y="28" width="44" height="28" rx="9" fill="#100e1c" stroke="currentColor" stroke-width="2.5"/>
    <rect class="visor" x="26" y="38" width="28" height="7" rx="2" fill="currentColor"/>
    <path d="M28 64h24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="32" cy="64" r="4.2" fill="#100e1c" stroke="currentColor" stroke-width="2"/>
    <circle cx="48" cy="64" r="4.2" fill="#100e1c" stroke="currentColor" stroke-width="2"/>
  </svg>`,
  papa: `<svg viewBox="0 0 80 80" aria-hidden="true">
    <polygon points="40,8 58,24 40,40 22,24" fill="#0b1220" stroke="currentColor" stroke-width="2.5"/>
    <circle class="pupil" cx="40" cy="24" r="4.2" fill="currentColor"/>
    <rect x="20" y="38" width="40" height="24" rx="10" fill="#0b1220" stroke="currentColor" stroke-width="2.5"/>
    <rect class="visor" x="28" y="46" width="24" height="7" rx="2" fill="currentColor"/>
    <path d="M26 68h10M44 68h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="30" cy="68" r="3.6" fill="#0b1220" stroke="currentColor" stroke-width="2"/>
    <circle cx="50" cy="68" r="3.6" fill="#0b1220" stroke="currentColor" stroke-width="2"/>
  </svg>`,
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
let lastAppliedEpoch = -Infinity;
let lastRelayAt = 0;
const relaySlots = new Map();
let focusSource = null;
let asset = 'BTC';
let tapeSig = '';
const baselines = new Map();
const celebrations = new Map();
const seenTrades = new Set();
const CELEBRATED_KEY = 'paperFloorCelebratedWins';
function loadCelebrated() {
  try {
    const raw = JSON.parse(localStorage.getItem(CELEBRATED_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}
const celebratedIds = loadCelebrated();
function saveCelebrated() {
  try {
    localStorage.setItem(CELEBRATED_KEY, JSON.stringify([...celebratedIds].slice(-200)));
  } catch {
    /* storage unavailable: in-memory set still prevents repeats this session */
  }
}
let seededTrades = false;
const laneNodes = new Map();
const cardNodes = new Map();
const statNodes = {};
const lastCross = new Map();

const minuteSeries = { 'BTC-USD': [], 'ETH-USD': [], 'SOL-USD': [], 'XRP-USD': [] };
const liveTail = { 'BTC-USD': [], 'ETH-USD': [], 'SOL-USD': [], 'XRP-USD': [] };
const pmSeries = { BTC: [], ETH: [], SOL: [], XRP: [] };
const pmLastSec = { BTC: 0, ETH: 0, SOL: 0, XRP: 0 };
const lastPrice = { 'BTC-USD': null, 'ETH-USD': null, 'SOL-USD': null, 'XRP-USD': null };
const prevDir = { 'BTC-USD': 0, 'ETH-USD': 0, 'SOL-USD': 0, 'XRP-USD': 0 };
const priceOrigin = { 'BTC-USD': '', 'ETH-USD': '', 'SOL-USD': '', 'XRP-USD': '' };
const rounds = new Map();
let priceSource = 'connecting';
let pmPriceFails = 0;
let pmPollTimer = null;
let pmPollBusy = false;
let pmHistoryLoading = false;
let coinbaseOn = false;
let cbWsLive = false;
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

function noteTrades(data, kind) {
  const now = Date.now();
  const trades = Array.isArray(data.recent_trades) ? data.recent_trades : [];
  // The bundled ./data/state.json snapshot is never a source of win celebrations.
  const celebratable = kind !== 'snapshot';
  // Only wins that closed recently in real wall-clock time may celebrate.
  const feedMs = Number(data.updated_epoch) * 1000;
  const feedFresh = Number.isFinite(feedMs) && Math.abs(now - feedMs) < 120000;
  for (const trade of trades) {
    if (!trade || trade.id == null || !trade.source) continue;
    const id = String(trade.id);
    const isNew = !seenTrades.has(id);
    seenTrades.add(id);
    if (!seededTrades || !isNew || !celebratable || !feedFresh) continue;
    const closedMs = Date.parse(trade.closed_at);
    const justClosed = Number.isFinite(closedMs) && now - closedMs > -60000 && now - closedMs < 120000;
    const pnl = Number(trade.pnl_usd);
    if (pnl > 0 && justClosed && !celebratedIds.has(id)) {
      celebratedIds.add(id);
      saveCelebrated();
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
  const spec = ROUND_SPECS[bot.source];
  if (spec) {
    const nowSec = Date.now() / 1000;
    const local = localWindow(spec, nowSec);
    const round = rounds.get(bot.source);
    const end = round && round.slug === local.slug && Number.isFinite(round.windowEndSec)
      ? round.windowEndSec
      : local.end;
    return Math.max(0, end - nowSec);
  }
  const base = baselines.get(bot.source);
  if (!base) return Math.max(0, Number(bot.time_left_sec) || 0);
  return Math.max(0, base.left - (performance.now() - base.at) / 1000);
}

// Round clock, Price to Beat, and the index print come from polymarket.us.
// A cached state.json must not overwrite them for the seven live windows.
function alignedRound(bot) {
  const spec = ROUND_SPECS[bot.source];
  if (!spec) return null;
  const local = localWindow(spec, Date.now() / 1000);
  const round = rounds.get(bot.source);
  if (!round || round.slug !== local.slug) return { spec, local, round: null };
  return { spec, local, round };
}

function digitsFor(bot) {
  const assetName = assetOf(bot);
  const fallback = digitsOf(assetName);
  const aligned = alignedRound(bot);
  if (aligned && aligned.round && Number.isFinite(aligned.round.priceDecimals)) return aligned.round.priceDecimals;
  return fallback;
}

function liveBeat(bot) {
  const aligned = alignedRound(bot);
  if (aligned) {
    const beat = aligned.round ? Number(aligned.round.priceToBeat) : NaN;
    return Number.isFinite(beat) ? beat : null;
  }
  const ref = Number(bot.ref_price);
  return Number.isFinite(ref) ? ref : null;
}

function liveSpot(bot) {
  if (ROUND_SPECS[bot.source]) {
    const px = lastPrice[productOf(assetOf(bot))];
    return Number.isFinite(px) ? px : null;
  }
  const spot = Number(bot.spot);
  return Number.isFinite(spot) ? spot : null;
}

function windowLabel(bot) {
  const aligned = alignedRound(bot);
  if (!aligned) return bot.title || bot.slug || 'Window';
  if (aligned.round && aligned.round.subtitle) return aligned.round.subtitle;
  return etRange(aligned.local.start, aligned.local.end);
}

function indexFor(assetName) {
  for (const [source, spec] of Object.entries(ROUND_SPECS)) {
    if (spec.asset !== assetName) continue;
    const symbol = rounds.get(source)?.indexSymbol;
    if (symbol) return symbol;
  }
  return (ASSET_INFO[knownAsset(assetName) || 'BTC'] || ASSET_INFO.BTC).index;
}

function orderedBots() {
  if (!latest) return [];
  const bySource = new Map();
  for (const bot of latest.bots || []) {
    if (bot && bot.source && ORDER.includes(bot.source)) bySource.set(bot.source, bot);
  }
  return ORDER.map((source) => bySource.get(source) || placeholderBot(source));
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

function applyFeed(data, kind, url, bundledSnapshot = false) {
  if (!data || !Array.isArray(data.bots) || !data.ledger) return false;
  normalize(data);
  if (bundledSnapshot) {
    const snapMs = Number(data.updated_epoch) * 1000;
    if (!Number.isFinite(snapMs) || Date.now() - snapMs > 120000) return false;
  }
  const epoch = Number(data.updated_epoch);
  if (!Number.isFinite(epoch) || epoch <= lastAppliedEpoch) return false;
  lastAppliedEpoch = epoch;
  noteTrades(data, kind);
  latest = data;
  feedKind = kind;
  feedUrl = url;
  feedDown = false;
  syncBaselines(data);
  const pill = $('pillFeed');
  if (kind === 'live') pill.title = `Nostr ${url}`;
  else if (kind === 'github') pill.title = `GitHub fallback ${url}`;
  else pill.title = url;
  renderHud();
  renderBots();
  renderTape();
  renderLegend();
  updateFeedPill();
  return true;
}

function relayIsFresh() {
  return lastRelayAt > 0 && Date.now() - lastRelayAt < FEED_STALE_SEC * 1000;
}

function handleRelayMessage(raw, relayUrl) {
  let frame;
  try { frame = JSON.parse(raw); } catch { return; }
  if (!Array.isArray(frame) || frame[0] !== 'EVENT' || !frame[2] || frame[2].pubkey !== FEED_PUBKEY) return;
  let state;
  try { state = JSON.parse(frame[2].content); } catch { return; }
  if (!state || typeof state !== 'object' || !Array.isArray(state.bots) || !state.ledger) return;
  lastRelayAt = Date.now();
  applyFeed(state, 'live', relayUrl);
}

function scheduleFeedRelay(url) {
  const slot = relaySlots.get(url);
  if (!slot || slot.retry) return;
  slot.retry = setTimeout(() => {
    slot.retry = null;
    connectFeedRelay(url);
  }, RELAY_RECONNECT_MS);
}

function connectFeedRelay(url) {
  let slot = relaySlots.get(url);
  if (!slot) {
    slot = { ws: null, retry: null };
    relaySlots.set(url, slot);
  }
  const current = slot.ws;
  if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) return;
  if (current && current.readyState === WebSocket.CLOSING) {
    scheduleFeedRelay(url);
    return;
  }
  if (slot.retry) {
    clearTimeout(slot.retry);
    slot.retry = null;
  }
  let socket;
  try {
    socket = new WebSocket(url);
  } catch {
    scheduleFeedRelay(url);
    return;
  }
  slot.ws = socket;
  socket.onopen = () => {
    if (slot.ws !== socket) return;
    try {
      socket.send(JSON.stringify(['REQ', 'feed', {
        kinds: [30078],
        authors: [FEED_PUBKEY],
        '#d': [FEED_D_TAG]
      }]));
    } catch { /* close handler reconnects */ }
  };
  socket.onmessage = (message) => {
    if (slot.ws !== socket) return;
    handleRelayMessage(message.data, url);
  };
  socket.onerror = () => {
    try { socket.close(); } catch { /* already closing */ }
    scheduleFeedRelay(url);
  };
  socket.onclose = () => {
    if (slot.ws === socket) slot.ws = null;
    scheduleFeedRelay(url);
  };
}

function connectFeedRelays() {
  for (const url of FEED_RELAYS) connectFeedRelay(url);
}

let feedBusy = false;
async function pollFeed() {
  if (feedBusy) return;
  const override = new URLSearchParams(location.search).get('feed');
  // Relay events arrive about every 4s. Skip GitHub while one landed in the last 20s.
  if (!override && relayIsFresh()) return;
  feedBusy = true;
  try {
    if (override) {
      const custom = await tryFetch(bust(override));
      if (custom) applyFeed(custom, 'custom', override);
      else {
        const local = await tryFetch(bust(LOCAL_FEED));
        if (local) applyFeed(local, 'snapshot', LOCAL_FEED, true);
        else if (!latest) { feedDown = true; updateFeedPill(); }
      }
      return;
    }
    const remoteP = tryFetch(bust(REMOTE_FEED));
    const localP = tryFetch(bust(LOCAL_FEED));
    const local = await localP;
    if (local) applyFeed(local, 'snapshot', LOCAL_FEED, true);
    const remote = await remoteP;
    if (remote) applyFeed(remote, 'github', REMOTE_FEED);
    else if (!local && !latest) { feedDown = true; updateFeedPill(); }
  } finally {
    feedBusy = false;
  }
}

function setFeedEm(em, modeText, ageText) {
  let mode = em.querySelector('.feed-mode');
  let age = em.querySelector('.feed-age');
  if (!mode || !age) {
    mode = h('span', { class: 'feed-mode' });
    age = h('span', { class: 'feed-age', 'aria-hidden': 'true' });
    em.replaceChildren(mode, age);
  }
  if (mode.textContent !== modeText) mode.textContent = modeText;
  if (age.textContent !== ageText) age.textContent = ageText;
}

function updateFeedPill() {
  const pill = $('pillFeed');
  const em = pill.querySelector('em');
  if (!latest || feedKind == null) {
    pill.dataset.state = feedDown ? 'down' : 'connecting';
    setFeedEm(em, feedDown ? 'offline' : 'connecting', '');
    return;
  }
  const epoch = Number.isFinite(lastAppliedEpoch) ? lastAppliedEpoch : Number(latest.updated_epoch);
  const age = Number.isFinite(epoch) ? Math.max(0, Date.now() / 1000 - epoch) : 0;
  const label = fmtAge(age);
  const stale = age > FEED_STALE_SEC;
  if (feedKind === 'live') {
    pill.dataset.state = stale ? 'lag' : 'live';
    setFeedEm(em, stale ? 'lag' : 'live', stale ? ` ${label}` : ` · ${label}`);
  } else if (feedKind === 'github') {
    pill.dataset.state = 'lag';
    setFeedEm(em, stale ? 'lag' : 'github', stale ? ` ${label}` : ` · ${label}`);
  } else if (feedKind === 'custom') {
    pill.dataset.state = stale ? 'lag' : 'live';
    setFeedEm(em, stale ? 'lag' : 'custom', stale ? ` ${label}` : ` · ${label}`);
  } else {
    pill.dataset.state = 'snapshot';
    setFeedEm(em, 'snapshot', ` · ${label}`);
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
  renderWinRates();
}

function winRateView(bucket) {
  if (!bucket || typeof bucket !== 'object') return { rate: '—', rec: '—' };
  const wins = Number(bucket.wins);
  const closed = Number(bucket.closed);
  let pct = bucket.win_rate_pct == null || bucket.win_rate_pct === '' ? NaN : Number(bucket.win_rate_pct);
  if (!Number.isFinite(pct) && Number.isFinite(wins) && Number.isFinite(closed) && closed > 0) {
    pct = (wins / closed) * 100;
  }
  const rate = Number.isFinite(pct) && Number.isFinite(closed) && closed > 0 ? `${pct.toFixed(1)}%` : '—';
  const rec = Number.isFinite(wins) && Number.isFinite(closed) ? `${wins}W / ${closed}` : '—';
  return { rate, rec };
}

function renderWinRates() {
  const rates = latest && latest.win_rates && typeof latest.win_rates === 'object' ? latest.win_rates : null;
  const live = winRateView(rates && rates.live);
  const paper = winRateView(rates && rates.paper);
  setText($('winLiveRate'), live.rate);
  setText($('winLiveRec'), live.rec);
  setText($('winPaperRate'), paper.rate);
  setText($('winPaperRec'), paper.rec);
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
      h('span', { class: 'lane-market' }),
      h('span', { class: 'lane-strategy' })),
    h('div', { class: 'track' },
      h('div', { class: 'reticle', 'aria-hidden': 'true' }),
      h('div', { class: 'actor' },
        h('div', { class: 'radar', 'aria-hidden': 'true' }),
        h('div', { class: 'ping', 'aria-hidden': 'true' }),
        h('div', { class: 'aura', 'aria-hidden': 'true' }),
        h('div', { class: 'arrow', 'aria-hidden': 'true' }),
        sprite,
        h('div', { class: 'hold-readout' }, h('span', { class: 'hr-lock' })),
        h('div', { class: 'float-pnl' }))),
    h('div', { class: 'lane-meta' },
      h('span', { class: 'lane-status' }),
      h('div', { class: 'time-block' },
        h('span', { class: 'k' }, 'Round timer'),
        h('b', { class: 'lane-time', 'data-left-for': bot.source }, '—')))
  );
  lane.style.setProperty('--bot', meta.color);
  lane.style.setProperty('--patrol', meta.patrol);
  lane.style.setProperty('--patrol-delay', meta.delay);
  lane.dataset.bot = meta.id;
  return lane;
}

function updateLane(lane, bot, visual) {
  lane.querySelector('.lane-name').textContent = bot.bot_name || metaFor(bot).name || metaFor(bot).id;
  lane.querySelector('.lane-market').textContent = marketLabel(bot);
  const strategyEl = lane.querySelector('.lane-strategy');
  const strategy = strategyOf(bot);
  strategyEl.textContent = strategy;
  strategyEl.hidden = !strategy;
  if (strategy) strategyEl.title = strategyTitle(bot);
  else strategyEl.removeAttribute('title');
  const pos = visual.pos;
  const lockText = pos ? lockPhrase(pos.side, pos.entry) : '';
  const status = lane.querySelector('.lane-status');
  status.textContent = lockText || visual.label;
  status.classList.toggle('is-lock', !!lockText);
  const detail = pos
    ? `${lockText} · bid ${fmtCents(pos.bid)} · stake ${money(stakeOf(pos))} · unrealized ${money(pos.pnl, true)}`
    : '';
  if (detail) status.title = detail;
  else status.removeAttribute('title');
  setAttr(lane, 'data-mode', visual.mode);
  setAttr(lane, 'data-side', visual.side || 'none');
  setAttr(lane, 'data-pnl', visual.mode === 'holding' ? visual.pnlState : 'flat');
  const readout = lane.querySelector('.hold-readout');
  const lockEl = lane.querySelector('.hr-lock');
  if (lockText) {
    setText(lockEl, lockText);
    readout.title = detail;
  } else {
    setText(lockEl, '');
    readout.removeAttribute('title');
  }
  const badge = lane.querySelector('.float-pnl');
  badge.textContent = visual.cele ? money(visual.cele.pnl, true) : '';
  const leftEl = lane.querySelector('[data-left-for]');
  const left = leftEl ? leftEl.textContent : '';
  const aria = lockText
    ? `${lockText}, bid ${fmtCents(pos.bid)}, stake ${money(stakeOf(pos))}, unrealized ${money(pos.pnl, true)}`
    : visual.label;
  lane.setAttribute('aria-label', `${bot.bot_name || 'Bot'}, ${marketLabel(bot)}${strategyOf(bot) ? `, ${strategyOf(bot)}` : ''}, ${aria}, round timer ${left}`);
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
  open.hidden = true;
  open.append(
    h('div', { class: 'lock-main' },
      h('span', { class: 'k' }, 'Locked buy'),
      slot('lockPx', 'b', 'lock-px')),
    h('div', { class: 'lock-pnl-wrap' },
      h('span', { class: 'k' }, 'Unrealized'),
      slot('lockPnl', 'b', 'lock-pnl')),
    slot('lockSub', 'p', 'lock-sub')
  );
  const last = slot('last', 'div', 'last-buy');
  last.hidden = true;
  last.append(h('span', null, 'Last buy:'), slot('lastPx', 'b', 'last-px'));
  const btn = h('button', {
    class: 'card',
    type: 'button',
    onclick: () => toggleFocus(bot.source)
  },
    h('div', { class: 'card-top' },
      h('div', null, slot('name', 'div', 'card-name'), slot('tf', 'div', 'card-tf'), slot('strategy', 'div', 'card-strategy')),
      h('div', { class: 'time-block' },
        slot('label', 'div', 'card-label'),
        h('span', { class: 'k' }, 'Round timer'),
        slot('left', 'div', 'count', { 'data-left-for': bot.source }))),
    open,
    last,
    slot('title', 'div', 'card-title'),
    h('div', { class: 'card-spot' },
      h('div', { class: 'spot-col' }, h('span', { class: 'k' }, 'Current price'), slot('spot', 'b')),
      h('div', { class: 'spot-col' }, h('span', { class: 'k' }, 'Price to Beat'), slot('beat', 'b'))),
    slot('delta', 'div', 'delta'),
    h('div', null,
      h('div', { class: 'prob-row' }, slot('fair', 'span'), slot('edge', 'span', 'edge')),
      h('div', { class: 'fairbar' }, h('div', { class: 'fairbar-track' }), fair, book),
      h('div', { class: 'book-row' }, slot('up', 'span'), slot('down', 'span'))),
    h('div', { class: 'card-foot' }, slot('record', 'span', 'record'), slot('pnl', 'span', 'pnl-fig'))
  );
  btn.style.setProperty('--bot', meta.color);
  btn._refs = refs;
  return btn;
}

function updateCard(card, bot, visual) {
  const refs = card._refs;
  refs.name.textContent = bot.bot_name || metaFor(bot).name || 'Bot';
  refs.tf.textContent = marketLabel(bot);
  const strategy = strategyOf(bot);
  refs.strategy.textContent = strategy;
  refs.strategy.hidden = !strategy;
  if (strategy) refs.strategy.title = strategyTitle(bot);
  else refs.strategy.removeAttribute('title');
  refs.label.textContent = visual.label;
  paintMarket(card, bot);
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
  paintLock(card, bot, visual);
  card.setAttribute('aria-pressed', focusSource === bot.source ? 'true' : 'false');
  card.setAttribute('aria-label', `${bot.bot_name} details, ${positionAria(bot, visual)}`);
}

function paintLock(card, bot, visual) {
  const refs = card._refs;
  const pos = visual.pos;
  if (pos) {
    refs.open.hidden = false;
    const phrase = lockPhrase(pos.side, pos.entry);
    setText(refs.lockPx, phrase);
    const sideClass = pos.side === 'down' ? 'down' : pos.side === 'up' ? 'up' : '';
    const pxClass = `lock-px ${sideClass}`.trim();
    if (refs.lockPx.className !== pxClass) refs.lockPx.className = pxClass;
    setText(refs.lockSub, `Bid ${fmtCents(pos.bid)} · Stake ${money(stakeOf(pos))}`);
    setText(refs.lockPnl, money(pos.pnl, true));
    const pnlClass = `lock-pnl ${toneOf(pos.pnl)}`.trim();
    if (refs.lockPnl.className !== pnlClass) refs.lockPnl.className = pnlClass;
    refs.open.title = `Locked buy ${fmtShareUsd(pos.entry)} · bid ${fmtShareUsd(pos.bid)} · stake ${money(stakeOf(pos))} · unrealized ${money(pos.pnl, true)}`;
    refs.last.hidden = true;
    return;
  }
  refs.open.hidden = true;
  refs.open.removeAttribute('title');
  const trade = latestClosed(bot);
  const entry = trade ? Number(trade.entry_price) : NaN;
  if (trade && Number.isFinite(entry)) {
    refs.last.hidden = false;
    const side = sideWord(sideKey(trade.side));
    setText(refs.lastPx, side ? `${side} @ ${fmtCents(entry)}` : fmtCents(entry));
    refs.last.title = `Last locked buy ${fmtShareUsd(entry)}`;
  } else {
    refs.last.hidden = true;
    refs.last.removeAttribute('title');
  }
}

function positionAria(bot, visual) {
  const pos = visual.pos;
  if (pos) {
    return `${lockPhrase(pos.side, pos.entry)}, bid ${fmtCents(pos.bid)}, stake ${money(stakeOf(pos))}, unrealized ${money(pos.pnl, true)}`;
  }
  const trade = latestClosed(bot);
  const entry = trade ? Number(trade.entry_price) : NaN;
  if (trade && Number.isFinite(entry)) {
    const side = sideWord(sideKey(trade.side));
    return side ? `last buy ${side} at ${fmtCents(entry)}` : `last buy at ${fmtCents(entry)}`;
  }
  return visual.label;
}

function paintMarket(card, bot) {
  const refs = card._refs;
  const assetName = assetOf(bot);
  const digits = digitsFor(bot);
  const spot = liveSpot(bot);
  const beat = liveBeat(bot);
  refs.title.textContent = windowLabel(bot);
  refs.spot.textContent = fmtPx(assetName, spot, digits);
  refs.beat.textContent = fmtPx(assetName, beat, digits);
  if (Number.isFinite(spot) && Number.isFinite(beat)) {
    const d = spot - beat;
    const pct = beat ? (d / beat) * 100 : 0;
    const sign = d > 0 ? '+' : d < 0 ? '−' : '';
    const dir = d > 0 ? 'ABOVE' : d < 0 ? 'BELOW' : 'AT BEAT';
    refs.delta.textContent = `${sign}$${Math.abs(d).toFixed(digits)} · ${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct).toFixed(2)}% · ${dir}`;
    refs.delta.className = `delta ${d > 0 ? 'above' : d < 0 ? 'below' : ''}`;
  } else if (beat == null) {
    refs.delta.textContent = 'Price to Beat syncing';
    refs.delta.className = 'delta';
  } else {
    refs.delta.textContent = 'Current price syncing';
    refs.delta.className = 'delta';
  }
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
    });
    const lane = laneNodes.get(bot.source);
    const card = cardNodes.get(bot.source);
    const visual = derive(bot, now);
    if (lane) updateLane(lane, bot, visual);
    if (card) {
      paintMarket(card, bot);
      const label = card._refs.label;
      if (label.textContent !== visual.label) label.textContent = visual.label;
      paintLock(card, bot, visual);
      const beat = card._refs.beat.textContent;
      const spot = card._refs.spot.textContent;
      card.setAttribute('aria-label', `${bot.bot_name} details, ${positionAria(bot, visual)}, round timer ${text}, current price ${spot}, price to beat ${beat}`);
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
  announce.textContent = `${tradeBotLabel(top)} closed ${top.side || ''} buy ${fmtCents(top.entry_price)}, exit ${fmtShareUsd(top.exit_price)}, ${money(top.pnl_usd, true)}`;
}

function tradeMarketLabel(trade) {
  if (!trade) return '';
  const spec = ROUND_SPECS[trade.source];
  if (spec) return `${spec.asset} ${spec.interval === 900 ? '15m' : '5m'}`;
  const historical = HISTORICAL_SOURCES[trade.source];
  if (historical && historical.market) return historical.market;
  const asset = knownAsset(trade.asset);
  if (asset && trade.timeframe) return `${asset} ${trade.timeframe}`;
  if (asset) return asset;
  return '';
}

function tradeBotLabel(trade) {
  if (!trade) return 'Bot';
  const live = BOTS[trade.source];
  const historical = HISTORICAL_SOURCES[trade.source];
  let name = '';
  if (trade.bot_name && trade.bot_name !== trade.source) name = trade.bot_name;
  else if (live && live.name) name = live.name;
  else if (historical && historical.name) name = historical.name;
  else name = trade.bot_name || trade.source || 'Bot';
  const market = tradeMarketLabel(trade);
  return market ? `${name} · ${market}` : name;
}

function tradeChip(trade) {
  const pnl = Number(trade && trade.pnl_usd);
  const klass = pnl > 0 ? 'win' : pnl < 0 ? 'loss' : '';
  return h('span', {
    class: `chip ${klass}`,
    title: `Locked buy ${fmtShareUsd(trade.entry_price)} · exit ${fmtShareUsd(trade.exit_price)} · ${trade.shares ?? '—'} shares · cost ${money(trade.cost_usd)}`
  },
    h('b', null, tradeBotLabel(trade)),
    h('i', null, trade.side || ''),
    h('span', { class: 'tape-px' },
      'Buy ',
      h('b', null, fmtCents(trade.entry_price)),
      ' · Exit ',
      fmtShareUsd(trade.exit_price)),
    h('strong', null, money(pnl, true)),
    h('time', null, fmtEt(trade.closed_at)));
}

function setAsset(next) {
  asset = knownAsset(next) || 'BTC';
  for (const name of ASSETS) {
    const btn = $(`btn${name}`);
    if (btn) btn.setAttribute('aria-pressed', asset === name ? 'true' : 'false');
  }
  $('chart-title').textContent = (ASSET_INFO[asset] || ASSET_INFO.BTC).name;
  const other = nextAsset(asset);
  $('miniLabel').textContent = other;
  $('miniSwitch').setAttribute('aria-label', `Show ${other}`);
  refreshChartSub();
  paintQuotes();
  renderLegend();
  renderOverlay();
  paintFocus();
}

function refreshChartSub() {
  const idx = indexFor(asset);
  const sub = $('chart-sub');
  if (!sub) return;
  if (priceSource === 'polymarket') sub.textContent = `polymarket.us · ${idx} · 1 second`;
  else if (priceSource === 'coinbase') sub.textContent = `${productOf(asset)} · Coinbase fallback`;
  else sub.textContent = `polymarket.us · ${idx} · connecting`;
}

function renderLegend() {
  const root = $('refLegend');
  root.replaceChildren();
  if (!latest) return;
  for (const bot of orderedBots()) {
    if (assetOf(bot) !== asset) continue;
    const beat = liveBeat(bot);
    if (!Number.isFinite(beat)) continue;
    const spot = liveSpot(bot);
    const dir = Number.isFinite(spot) ? (spot > beat ? 'above' : spot < beat ? 'below' : 'at') : '';
    const item = h('span', null,
      h('i'),
      `${bot.bot_name || 'Bot'} ${marketLabel(bot)} · Price to Beat ${fmtPx(asset, beat, digitsFor(bot))}${dir ? ` · Current ${dir}` : ''}`);
    item.style.color = metaFor(bot).color;
    if (focusSource && focusSource !== bot.source) item.style.opacity = '0.45';
    root.append(item);
  }
}

function renderOverlay() {
  const px = lastPrice[productOf(asset)];
  const priceEl = $('ovPx');
  const idxEl = $('ovIdx');
  if (priceEl) priceEl.textContent = fmtPx(asset, px);
  if (idxEl) idxEl.textContent = indexFor(asset);
  const root = $('ovRounds');
  if (!root) return;
  const bots = latest ? botsForAsset(asset) : [];
  const sig = bots.map((bot) => bot.source).join('|');
  if (root.dataset.sig !== sig) {
    root.dataset.sig = sig;
    root.replaceChildren();
    for (const bot of bots) {
      const chip = h('div', { class: 'ov-round', dataset: { source: bot.source } },
        h('b', { class: 'ov-name' }),
        h('span', { class: 'k' }, 'Round timer'),
        h('em', { class: 'ov-left', 'data-left-for': bot.source }, '—'),
        h('span', { class: 'k' }, 'Price to Beat'),
        h('strong', { class: 'ov-beat' }, '—'));
      chip.style.setProperty('--bot', metaFor(bot).color);
      root.append(chip);
    }
  }
  for (const bot of bots) {
    const chip = root.querySelector(`[data-source="${bot.source}"]`);
    if (!chip) continue;
    chip.querySelector('.ov-name').textContent = `${bot.bot_name || 'Bot'} ${marketLabel(bot)}`.trim();
    chip.querySelector('.ov-name').style.color = metaFor(bot).color;
    const beat = liveBeat(bot);
    chip.querySelector('.ov-beat').textContent = fmtPx(assetOf(bot), beat, digitsFor(bot));
    chip.style.opacity = focusSource && focusSource !== bot.source ? '0.45' : '1';
  }
}

function setMktPill() {
  const pill = $('pillMkt');
  const name = pill.querySelector('b');
  const em = pill.querySelector('em');
  if (priceSource === 'polymarket') {
    name.textContent = 'polymarket.us';
    em.textContent = 'LIVE';
    pill.dataset.state = 'live';
    pill.title = 'Round windows, Price to Beat, and CF Benchmarks prices from polymarket.us';
  } else if (priceSource === 'coinbase') {
    name.textContent = 'Coinbase';
    em.textContent = cbWsLive ? 'fallback' : 'fallback poll';
    pill.dataset.state = 'polling';
    pill.title = 'polymarket.us price stream failed — showing Coinbase public prices';
  } else {
    name.textContent = 'polymarket.us';
    em.textContent = pmPriceFails > 0 ? 'retrying' : 'connecting';
    pill.dataset.state = 'connecting';
    pill.title = 'Connecting to polymarket.us';
  }
  refreshChartSub();
}

function parseTime(value) {
  if (value == null) return Date.now();
  const cleaned = String(value).replace(/(\.\d{3})\d+/, '$1');
  const ms = Date.parse(cleaned);
  return Number.isFinite(ms) ? ms : Date.now();
}

function coinbaseSeries(product) {
  const minutes = minuteSeries[product] || [];
  const tail = liveTail[product] || [];
  if (!tail.length) return minutes;
  const bucket = Math.floor(tail[0].t / 60000) * 60000;
  return minutes.filter((p) => p.t < bucket).concat(tail);
}

function seriesOf(product) {
  const pm = pmSeries[assetFromProduct(product)] || [];
  if (priceSource !== 'coinbase') return pm;
  const coinbase = coinbaseSeries(product);
  if (coinbase.length >= 2) return coinbase;
  return pm.length >= 2 ? pm : coinbase;
}

function publishPrice(product, price, origin) {
  if (!Number.isFinite(price)) return;
  const prev = lastPrice[product];
  const same = priceOrigin[product] === origin;
  lastPrice[product] = price;
  priceOrigin[product] = origin;
  if (prev != null && price !== prev) {
    prevDir[product] = price > prev ? 1 : -1;
    if (same) detectCross(product, prev, price);
  }
}

function ingestTick(product, price, timeMs) {
  if (priceSource === 'polymarket') return;
  if (!Number.isFinite(price)) return;
  publishPrice(product, price, 'coinbase');
  const tail = liveTail[product];
  if (!tail) return;
  const last = tail[tail.length - 1];
  if (last && timeMs - last.t < 100) {
    last.p = price;
    last.t = timeMs;
  } else tail.push({ t: timeMs, p: price });
  const cutoff = timeMs - 4 * 60 * 1000;
  while (tail.length && tail[0].t < cutoff) tail.shift();
  const bucket = Math.floor(timeMs / 60000) * 60000;
  const minutes = minuteSeries[product];
  if (!minutes) return;
  const bar = minutes[minutes.length - 1];
  if (!bar || bar.t < bucket) minutes.push({ t: bucket, p: price });
  else if (bar.t === bucket) bar.p = price;
  if (minutes.length > 420) minutes.splice(0, minutes.length - 420);
  paintQuotes();
}

async function loadHistory(product, attempt = 0) {
  if (priceSource === 'polymarket') return;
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
    if (priceSource === 'polymarket') return;
    const tail = liveTail[product];
    const tailStart = tail.length ? tail[0].t : Infinity;
    minuteSeries[product] = points.filter((p) => p.t < tailStart);
    if (lastPrice[product] == null) publishPrice(product, points[points.length - 1].p, 'coinbase');
    paintQuotes();
  } catch {
    if (attempt < 2) setTimeout(() => loadHistory(product, attempt + 1), 1200 * (attempt + 1));
  }
}

function paintQuotes() {
  for (const name of ASSETS) {
    const btn = $(`btn${name}`);
    if (btn) btn.querySelector('em').textContent = fmtPx(name, lastPrice[productOf(name)]);
  }
  const selected = lastPrice[productOf(asset)];
  const otherName = nextAsset(asset);
  const other = lastPrice[productOf(otherName)];
  $('quotePx').textContent = fmtPx(asset, selected);
  const dir = prevDir[productOf(asset)];
  const meta = $('quoteMeta');
  if (priceSource === 'polymarket') meta.textContent = `Current price · ${indexFor(asset)}`;
  else if (priceSource === 'coinbase') meta.textContent = 'Current price · Coinbase';
  else meta.textContent = 'Current price';
  meta.className = dir > 0 ? 'up' : dir < 0 ? 'down' : '';
  $('miniPx').textContent = fmtPx(otherName, other);
}

function botsForAsset(name) {
  return orderedBots().filter((bot) => assetOf(bot) === name);
}

function detectCross(product, prev, price) {
  const name = assetFromProduct(product);
  const now = Date.now();
  for (const bot of botsForAsset(name)) {
    const ref = liveBeat(bot);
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
  if (priceSource === 'polymarket') return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  let socket;
  try {
    socket = new WebSocket('wss://ws-feed.exchange.coinbase.com');
  } catch {
    cbWsLive = false;
    setMktPill();
    startPricePolling();
    scheduleReconnect();
    return;
  }
  ws = socket;
  socket.onopen = () => {
    if (priceSource === 'polymarket') {
      try { socket.close(); } catch { /* recovered */ }
      return;
    }
    wsBackoff = 1000;
    cbWsLive = true;
    priceSource = 'coinbase';
    setMktPill();
    stopPricePolling();
    socket.send(JSON.stringify({
      type: 'subscribe',
      product_ids: PRODUCTS,
      channels: ['ticker', 'heartbeat']
    }));
  };
  socket.onmessage = (event) => {
    if (priceSource === 'polymarket') return;
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    if (!msg || msg.type !== 'ticker') return;
    if (!PRODUCTS.includes(msg.product_id)) return;
    ingestTick(msg.product_id, Number(msg.price), parseTime(msg.time));
    if (!cbWsLive) {
      cbWsLive = true;
      priceSource = 'coinbase';
      setMktPill();
      stopPricePolling();
    }
  };
  socket.onerror = () => {};
  socket.onclose = () => {
    if (ws === socket) ws = null;
    cbWsLive = false;
    if (priceSource === 'polymarket') return;
    priceSource = 'coinbase';
    setMktPill();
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
  if (priceSource === 'polymarket' || cbWsLive) return;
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
  if (priceSource === 'polymarket' || cbWsLive) return;
  if (ok) {
    priceSource = 'coinbase';
    setMktPill();
  }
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
  const other = nextAsset(asset);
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
  const name = assetFromProduct(product);
  const palette = ASSET_INFO[name] || ASSET_INFO.BTC;
  const refs = full && latest ? botsForAsset(name).map((bot) => ({
    bot,
    ref: liveBeat(bot),
    color: metaFor(bot).color
  })).filter((r) => Number.isFinite(r.ref)) : [];
  if (points.length < 2) {
    if (full) {
      ctx.fillStyle = '#8e9bb0';
      ctx.font = '12px IBM Plex Mono, ui-monospace, monospace';
      ctx.textAlign = 'center';
      const msg = priceSource === 'coinbase'
        ? 'Loading Coinbase fallback…'
        : (pmPriceFails > 0 ? 'Reconnecting to polymarket.us…' : 'Loading polymarket.us prices…');
      ctx.fillText(msg, w / 2, h / 2);
    }
    return;
  }
  const overlayH = full && $('chartOverlay') ? $('chartOverlay').offsetHeight : 0;
  ctx.font = '11px IBM Plex Mono, ui-monospace, monospace';
  const sideSample = refs.reduce((widest, r) => {
    const text = `${r.bot.bot_name || ''} ${marketLabel(r.bot)} PTB`.trim();
    return text.length > widest.length ? text : widest;
  }, '');
  const sideW = sideSample ? Math.ceil(ctx.measureText(sideSample).width) + 18 : 0;
  const showSide = full && sideW > 0 && w >= 640;
  const padL = full ? Math.max(74, Math.ceil(ctx.measureText(fmtAxis(name, points[points.length - 1].p)).width) + 16) : 2;
  const padR = full ? (showSide ? sideW : 12) : 4;
  const padT = full ? Math.max(18, overlayH + 16) : 4;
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
  const line = palette.line;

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
    grad.addColorStop(0, palette.fill);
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
      labels.push({ y, text: `${r.bot.bot_name || ''} ${marketLabel(r.bot)} PTB`.trim(), color: r.color, dim });
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    labels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) {
      if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
    }
    if (showSide) {
      for (const label of labels) {
        const y = Math.min(plotB - 2, Math.max(plotT + 10, label.y));
        ctx.globalAlpha = label.dim ? 0.35 : 1;
        ctx.fillStyle = label.color;
        ctx.textAlign = 'left';
        ctx.fillText(label.text, plotR + 6, y + 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.stroke;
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
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pulse = reduceMotion ? 3.4 : 3.2 + Math.sin(performance.now() / 180) * 1.3;
  ctx.beginPath();
  ctx.fillStyle = palette.glow;
  ctx.arc(x, y, pulse + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = line;
  ctx.arc(x, y, full ? pulse : 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (full && w >= 680 && x > plotL + 90) {
    const tag = fmtPx(name, last.p);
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
  for (const name of ASSETS) {
    const btn = $(`btn${name}`);
    if (btn) btn.addEventListener('click', () => setAsset(name));
  }
  $('miniSwitch').addEventListener('click', () => setAsset(nextAsset(asset)));
}

function assetKey(assetField) {
  const symbol = String(assetField && (assetField.symbol || (assetField.asset && assetField.asset.symbol)) || '').toLowerCase();
  if (symbol === 'xrp') return 'XRP';
  if (symbol === 'sol') return 'SOL';
  if (symbol === 'eth') return 'ETH';
  if (symbol === 'btc') return 'BTC';
  return null;
}

function appendCandles(assetName, candles) {
  const series = pmSeries[assetName];
  if (!series) return false;
  let touched = false;
  for (const candle of candles) {
    const sec = Number(candle.timestamp);
    const price = Number(candle.close);
    if (!Number.isFinite(sec) || !Number.isFinite(price)) continue;
    const t = sec * 1000;
    const last = series[series.length - 1];
    if (!last || t > last.t) series.push({ t, p: price });
    else if (t === last.t) last.p = price;
    else {
      let i = series.length - 1;
      while (i >= 0 && series[i].t > t) i--;
      if (i >= 0 && series[i].t === t) series[i].p = price;
      else series.splice(i + 1, 0, { t, p: price });
    }
    if (sec > (pmLastSec[assetName] || 0)) pmLastSec[assetName] = sec;
    touched = true;
  }
  const cutoff = Date.now() - 15 * 60 * 1000;
  while (series.length && series[0].t < cutoff) series.shift();
  if (series.length > 980) series.splice(0, series.length - 960);
  if (touched && series.length && priceSource !== 'coinbase') {
    publishPrice(productOf(assetName), series[series.length - 1].p, 'polymarket');
  }
  return touched;
}

function ingestPmCandles(payload) {
  if (!payload || !Array.isArray(payload.series)) return false;
  let recognized = false;
  for (const row of payload.series) {
    const key = assetKey(row.asset);
    if (!key) continue;
    recognized = true;
    appendCandles(key, Array.isArray(row.candles) ? row.candles : []);
  }
  return recognized;
}

function publishPmTails() {
  for (const name of ASSETS) {
    const series = pmSeries[name];
    if (series && series.length) publishPrice(productOf(name), series[series.length - 1].p, 'polymarket');
  }
}

async function pmPost(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1'
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

function rollRounds() {
  const nowMs = Date.now();
  const nowSec = nowMs / 1000;
  for (const [source, spec] of Object.entries(ROUND_SPECS)) {
    const local = localWindow(spec, nowSec);
    let round = rounds.get(source);
    if (!round || round.slug !== local.slug) {
      round = {
        slug: local.slug,
        windowStartSec: local.start,
        windowEndSec: local.end,
        nextWindowStartSec: null,
        priceToBeat: null,
        priceDecimals: digitsOf(spec.asset),
        indexSymbol: (ASSET_INFO[spec.asset] || ASSET_INFO.BTC).index,
        subtitle: '',
        lastFetchMs: 0,
        fetching: false,
        ok: false
      };
      rounds.set(source, round);
    }
    const missing = !Number.isFinite(round.priceToBeat);
    const wait = missing ? 4000 : 15000;
    if (!round.fetching && (round.lastFetchMs === 0 || nowMs - round.lastFetchMs >= wait)) {
      fetchRound(source, round.slug);
    }
  }
}

async function fetchRound(source, slug) {
  const cur = rounds.get(source);
  if (!cur || cur.slug !== slug || cur.fetching) return;
  cur.fetching = true;
  try {
    const data = await pmPost(PM_EVENT, { slug });
    const nowRound = rounds.get(source);
    if (!nowRound || nowRound.slug !== slug) return;
    const market = data && data.event && data.event.markets && data.event.markets[0];
    const terms = market && market.assetPriceTerms;
    if (!market || !terms) {
      nowRound.ok = false;
      return;
    }
    const beat = Number(terms.priceToBeat && terms.priceToBeat.value);
    const start = epochSec(terms.windowStart);
    const end = epochSec(terms.windowEnd);
    const next = epochSec(terms.nextWindowStart);
    if (start != null) nowRound.windowStartSec = start;
    if (end != null) nowRound.windowEndSec = end;
    if (next != null) nowRound.nextWindowStartSec = next;
    nowRound.priceToBeat = Number.isFinite(beat) ? beat : null;
    const decimals = Number(terms.priceDecimals);
    if (Number.isFinite(decimals)) nowRound.priceDecimals = decimals;
    if (terms.indexSymbol) nowRound.indexSymbol = terms.indexSymbol;
    if (market.subtitle) nowRound.subtitle = market.subtitle;
    nowRound.ok = Number.isFinite(nowRound.priceToBeat);
    refreshChartSub();
  } catch {
    const nowRound = rounds.get(source);
    if (nowRound && nowRound.slug === slug) nowRound.ok = false;
  } finally {
    const nowRound = rounds.get(source);
    if (nowRound && nowRound.slug === slug) {
      nowRound.fetching = false;
      nowRound.lastFetchMs = Date.now();
    }
  }
}

function startCoinbaseFallback() {
  priceSource = 'coinbase';
  setMktPill();
  if (!coinbaseOn) {
    coinbaseOn = true;
    for (const product of PRODUCTS) loadHistory(product);
  }
  connectWS();
  if (!cbWsLive) startPricePolling();
}

function stopCoinbase() {
  coinbaseOn = false;
  cbWsLive = false;
  stopPricePolling();
  if (wsRetry) {
    clearTimeout(wsRetry);
    wsRetry = null;
  }
  if (ws) {
    const socket = ws;
    ws = null;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try { socket.close(); } catch { /* already closed */ }
  }
}

async function loadPmHistory() {
  if (pmHistoryLoading || priceSource === 'polymarket') return;
  pmHistoryLoading = true;
  const now = Math.floor(Date.now() / 1000);
  try {
    const data = await pmPost(PM_HISTORY, {
      assets: PM_ASSETS,
      bucket: 'ASSET_PRICE_BUCKET_1S',
      from: now - 900,
      to: now
    });
    if (!ingestPmCandles(data)) throw new Error('shape');
    pmPriceFails = 0;
    priceSource = 'polymarket';
    stopCoinbase();
    publishPmTails();
    setMktPill();
    paintQuotes();
    startPmPoll();
  } catch {
    pmPriceFails += 1;
    if (pmPriceFails >= 2) startCoinbaseFallback();
    else setMktPill();
    setTimeout(loadPmHistory, 1200 * pmPriceFails);
  } finally {
    pmHistoryLoading = false;
  }
}

function startPmPoll() {
  if (pmPollTimer) return;
  pmPollTimer = setInterval(pollPmTicks, 1500);
}

async function pollPmTicks() {
  if (pmPollBusy) return;
  pmPollBusy = true;
  const now = Math.floor(Date.now() / 1000);
  const lasts = ASSETS.map((name) => pmLastSec[name] || now - 5);
  let from = Math.min(...lasts) - 2;
  if (now - from > 900) from = now - 900;
  from = Math.floor(from);
  try {
    const data = await pmPost(PM_HISTORY, {
      assets: PM_ASSETS,
      bucket: 'ASSET_PRICE_BUCKET_1S',
      from,
      to: now + 2
    });
    if (!ingestPmCandles(data)) throw new Error('shape');
    pmPriceFails = 0;
    const recovered = priceSource !== 'polymarket';
    priceSource = 'polymarket';
    if (recovered) stopCoinbase();
    publishPmTails();
    setMktPill();
    paintQuotes();
  } catch {
    pmPriceFails += 1;
    if (pmPriceFails >= 3) startCoinbaseFallback();
  } finally {
    pmPollBusy = false;
  }
}

function boot() {
  buildStats();
  bindControls();
  setAsset('BTC');
  resize();
  new ResizeObserver(() => resize()).observe($('chartStage'));
  loop();
  rollRounds();
  loadPmHistory();
  pollFeed();
  if (!new URLSearchParams(location.search).get('feed')) connectFeedRelays();
  setInterval(pollFeed, 4000);
  setInterval(() => {
    rollRounds();
    renderOverlay();
    paintCountdown();
    updateFeedPill();
    renderLegend();
  }, 250);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      chartLoop = false;
      cancelAnimationFrame(chartRaf);
      return;
    }
    if (!chartLoop) {
      chartLoop = true;
      loop();
    }
    if (priceSource === 'polymarket' || ASSETS.some((name) => pmSeries[name] && pmSeries[name].length)) pollPmTicks();
    rollRounds();
  });
}

boot();
