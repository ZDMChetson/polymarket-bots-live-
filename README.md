# Paper Floor

Live action view of seven Polymarket **paper-trading** bots, hosted as a static site.

| Bot | Source | Market | Strategy |
| --- | --- | --- | --- |
| Jackson | `pm-btc-5m` | BTC 5-minute Up/Down | Multi-Indicator + Whipsaw + Smart Reversal, 60¢–95¢ entries |
| Julie | `pm-btc-15m` | BTC 15-minute Up/Down | Scalper: 42¢–66¢ entries, +14¢ take-profit pop / trailing profit lock, no early stop-loss |
| Papa | `pm-eth-5m` | ETH 5-minute Up/Down | Multi-Indicator + Whipsaw + Smart Reversal, 60¢–95¢ entries |
| Willy | `pm-eth-15m` | ETH 15-minute Up/Down | Two-Tier Hold-to-Expiry: 50¢–62¢ value band + 63¢–84¢ late high-conviction lock |
| Walker | `pm-sol-5m` | SOL 5-minute Up/Down | Two-Tier Hold-to-Expiry |
| Rosito | `pm-xrp-5m` | XRP 5-minute Up/Down | Two-Tier Hold-to-Expiry |
| Neo | `pm-xrp-15m` | XRP 15-minute Up/Down | Two-Tier Hold-to-Expiry |

The page reads bot state from a live Nostr feed and falls back to `state.json` when that stream is quiet. In the browser it also reads public `polymarket.us` market data, with no login:

- **Round clock and Price to Beat** from `GetEventBySlug`, using the current UTC 5-minute or 15-minute window (`btc-updown-5m`, `btc-updown-15m`, `eth-updown-5m`, `eth-updown-15m`, `sol-updown-5m`, `xrp-updown-5m`, `xrp-updown-15m`). The countdown is `windowEnd − now` and rolls to the next slug as soon as the boundary crosses.
- **Current price and the living chart** from `GetAssetPriceHistory` (1-second CF Benchmarks BRTI, ETHUSD_RTI, SOLUSD_RTI, and XRPUSD_RTI). The chart loads the last 15 minutes, then appends new ticks about every 1.5 seconds.

Coinbase public market data is used only if those `polymarket.us` calls fail. A cached `state.json` does not overwrite the round timer, Price to Beat, or current coin price. BTC and ETH prices show 2 decimals, SOL prices show 4, and XRP prices show 5, matching `polymarket.us`. Tape rows keep each fill's `bot_name`, so earlier Willy `pm-btc-5m` and Walker `pm-btc-15m` closes still appear under those names.

Nothing on this site sends orders.

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

## Bot feed

The floor subscribes to the signed Nostr feed the publisher streams about every 4 seconds:

- Relays: `wss://relay.primal.net` and `wss://nos.lol`
- Kind `30078`, author `8fb3f323c0e7165f35d3b037e3d54b74a8f50964c6666a9b5dd417993a2fc025`, d-tag `pm-paper-floor-live-state`

Event content uses the same shape as `state.json`. A snapshot is applied only when its `updated_epoch` is newer than the one already on screen, so a slower relay or a cached GitHub response cannot roll the floor backward. A relay that closes or errors reconnects after 3 seconds.

GitHub stays the automatic fallback. On load the page still fetches `live-data/state.json` so the floor can paint before the first relay event. The same fetch repeats every 4 seconds, and it is skipped while a relay event has arrived in the last 20 seconds.

1. `?feed=<url>` when that query param is present (the Nostr sockets stay off)
2. `https://raw.githubusercontent.com/ZDMChetson/polymarket-bots-live-/live-data/state.json`
3. `./data/state.json` if the live branch is missing or fails

The feed pill ticks from `updated_epoch`: `live · 4s` while the relay state is under 20 seconds old, and a lag or GitHub label when the state is older or the relay is down.

Publish the live ledger on a branch named `live-data`, with the file at the branch root as `state.json` (not `data/state.json`). The snapshot in `data/state.json` keeps the floor readable before that branch exists.

`data/state.json` follows the ledger / bots / recent_trades shape the page expects. A top-level `win_rates` object, when present, supplies the live and paper win-rate box:

```json
{
  "win_rates": {
    "live": { "wins": 90, "losses": 25, "closed": 115, "win_rate_pct": 78.3 },
    "paper": { "wins": 240, "losses": 39, "closed": 279, "win_rate_pct": 86.0 }
  }
}
```

A win is a closed trade with `pnl_usd > 0`. `win_rate_pct` may be null when `closed` is 0. Older snapshots without `win_rates` still render; the box shows a dash.

Each bot may include `open_position`:

```json
{
  "side": "Up",
  "entry_price": 0.48,
  "shares": 3,
  "cost_usd": 1.44,
  "current_bid": 0.86,
  "unrealized_pnl_usd": 1.14,
  "opened_at": "2026-12-17T20:40:00-05:00"
}
```

`last_action` of `no_edge`, `window_guard`, or `scanning` patrols. An open position locks the bot on target. `backoff`, a stopped bot, or a heartbeat that lags the feed by more than 20 seconds rests. A winning close in the latest feed plays a short jump.

## GitHub Pages

Workflow: `.github/workflows/pages.yml`. It deploys on push to `main`.

In the repo settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The site is then served at:

https://zdmchetson.github.io/polymarket-bots-live-/
