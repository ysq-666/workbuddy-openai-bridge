# workbuddy-openai-bridge

[![Node.js](https://img.shields.io/badge/node-%3E%3D22.19-brightgreen)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Expose locally signed-in **WorkBuddy** models (CN + Global) as a **fixed-port, fixed-token OpenAI-compatible endpoint**. Any client that speaks the OpenAI protocol can use it. Comes with a visual local console — status, connection info, live logs and an inline chat tester.

```
Any OpenAI-compatible client
        │  http://127.0.0.1:8791/v1  + Bearer token
        ▼
workbuddy-openai-bridge   ← web console on :8792
        ▼
WorkBuddy upstream (CN / Global)
```

## Just downloaded this repo? Start here (Windows)

You downloaded a ZIP from GitHub. Do this:

1. **Install Node.js once** — go to https://nodejs.org and install the LTS version (22 or higher). Just click Next through the installer.
2. **Sign in to WorkBuddy desktop app once** (CN and/or Global) — the bridge uses that login.
3. **Unzip** the downloaded folder anywhere.
4. **Double-click `启动.bat`** inside the folder.

That's it. The first run installs dependencies automatically (~1 min), then opens a browser at `http://127.0.0.1:8792`. Keep that black window open while you use the bridge — closing it stops the service.

> Mac/Linux users: open a terminal in the folder, run `npm install` once, then `npm run ui`.

### Alternative: no download at all

If Node.js is installed and this tool is published on npm, you can skip downloading the repo entirely:

```bash
npx -y workbuddy-openai-bridge ui
```

## Requirements

- **Node.js >= 22.19** (or >= 24)
- **WorkBuddy desktop app** signed in once (CN and/or Global). Calls spend **your own** WorkBuddy quota.

Nothing else needs to be installed or running.

## Quick start

```bash
npx -y workbuddy-openai-bridge ui
```

Starts the bridge **and** opens a visual console at `http://127.0.0.1:8792`. The console shows:

- **运行状态** — each region's online/credential status, endpoint URL, model count
- **接入信息** — generic OpenAI-compatible connection parameters, with a copy button and an optional client-template toggle
- **在线测试** — pick a region + model and chat right in the browser
- **实时日志** — streaming bridge logs

Default endpoints:

| Region | URL | Bearer token |
|---|---|---|
| CN | `http://127.0.0.1:8790/v1` | `wb-bridge-local-token` |
| Global | `http://127.0.0.1:8791/v1` | `wb-bridge-local-token` |

## Connect a client

The bridge is **client-agnostic**. Point any OpenAI-compatible client at one of the endpoints above with:

- Base URL: `http://127.0.0.1:8791/v1`
- API key: `wb-bridge-local-token` (sent as `Authorization: Bearer ...`)
- A model id from `GET /v1/models`

Verify with curl:

```bash
curl -H "Authorization: Bearer wb-bridge-local-token" http://127.0.0.1:8791/v1/models
```

The `config` command prints clean, copyable connection info:

```bash
workbuddy-openai-bridge config          # generic OpenAI-compatible info
workbuddy-openai-bridge config --omb    # optional OpenMausBot template example
```

### Client example: OpenMausBot

OpenMausBot is just one possible client. If you use it, create an `openai-compat` instance with the URL + key above, or merge the `--omb` template into `~/.openmausbot/config.json` and restart OpenMausBot. The console's "查看 OpenMausBot 示例" toggle shows the same template. A key mismatch shows as **"provider rejected the key" / 401** — make sure the client's key equals `WB_TOKEN`.

## Commands

| Command | What it does |
|---|---|
| `ui` | **Default.** Bridge + visual web console (opens browser) |
| `serve` | Bridge only, foreground (no console) |
| `selftest` | Verify credentials, models, proxy auth and a live chat turn |
| `config` | Print generic OpenAI-compatible connection info (`--omb` for a client template) |
| `doctor` | Diagnose credentials and ports without opening anything |
| `help` | Show help |

## Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `WB_REGIONS` | `cn,global` | Regions to expose |
| `WB_REGION` | `global` | Region used by `selftest` |
| `WB_CN_PORT` | `8790` | CN proxy port |
| `WB_GLOBAL_PORT` | `8791` | Global proxy port |
| `WB_CONSOLE_PORT` | `8792` | Web console port (`0` = random) |
| `WB_TOKEN` | `wb-bridge-local-token` | Bearer token — **change this** |
| `WB_HOST` | `127.0.0.1` | Bind host |
| `WB_PLUGIN_ENTRY` | auto | Explicit path to the core module |
| `WB_PERTURBATION` | `failure` | Upstream fingerprint mode (`failure`/`always`) |
| `WB_LOG_LEVEL` | `info` | `info` / `debug` / `silent` |

## Troubleshooting

- **"provider rejected the key" / 401** — The client's key must equal `WB_TOKEN`:
  ```bash
  curl -H "Authorization: Bearer wb-bridge-local-token" http://127.0.0.1:8791/v1/models
  ```
- **No models / "not signed in"** — Sign in once in the WorkBuddy desktop app, then run `workbuddy-openai-bridge doctor`.
- **Bridge stops after reboot** — `ui`/`serve` are foreground processes; add the launcher to your OS startup (see `start-silent.vbs` and the zh-CN README).
- **Core module not found** — Run `npm install dsh-connect-workbuddy` in the tool directory, or set `WB_PLUGIN_ENTRY`.

## License

MIT — see [LICENSE](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
