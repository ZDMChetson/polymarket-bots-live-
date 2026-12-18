# Paper Floor

Live action view of four Polymarket **paper-trading** bots, hosted as a static site.

| Bot | Source | Market |
| --- | --- | --- |
| Willy | `pm-btc-5m` | BTC 5-minute Up/Down |
| Walker | `pm-btc-15m` | BTC 15-minute Up/Down |
| Rosito | `pm-xrp-5m` | XRP 5-minute Up/Down |
| Neo | `pm-xrp-15m` | XRP 15-minute Up/Down |

The page polls bot state. In the browser it also reads public `polymarket.us` market data, with no login:

- **Round clock and Price to Beat** from `GetEventBySlug`, using the current UTC 5-minute or 15-minute window (`btc-updown-5m`, `btc-updown-15m`, `xrp-updown-5m`, `xrp-updown-15m`). The countdown is `windowEnd − now` and rolls to the next slug as soon as the boundary crosses.
- **Current price and the living chart** from `GetAssetPriceHistory` (1-second CF Benchmarks BRTI and XRPUSD_RTI). The chart loads the last 15 minutes, then appends new ticks about every 1.5 seconds.

Coinbase public market data is used only if those `polymarket.us` calls fail. A cached `state.json` does not overwrite the round timer, Price to Beat, or current coin price. BTC prices show 2 decimals and XRP prices show 5, matching `polymarket.us`.

Nothing on this site sends orders.

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

## Bot feed

Every 4 seconds the page loads, in order:

1. `?feed=<url>` when that query param is present
2. `https://raw.githubusercontent.com/ZDMChetson/polymarket-bots-live-/live-data/state.json`
3. `./data/state.json` if the live branch is missing or fails

Publish the live ledger on a branch named `live-data`, with the file at the branch root as `state.json` (not `data/state.json`). The snapshot in `data/state.json` keeps the floor readable before that branch exists.

`data/state.json` follows the ledger / bots / recent_trades shape the page expects. Each bot may include `open_position`:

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
