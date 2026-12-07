#!/usr/bin/env node
/**
 * workbuddy-openai-bridge CLI
 *
 * Commands:
 *   ui          Run bridge + visual web console (default)
 *   serve       Run the bridge in foreground (no console)
 *   selftest    Check credentials, catalog, proxy and a live chat turn
 *   config      Print generic OpenAI-compatible connection info
 *               (`config --omb` prints an OpenMausBot template example)
 *   doctor      Diagnose environment without binding ports
 *   help        Show this help
 */

import { buildContext, makeStack, makeProxy, connectionInfo, ombTemplate } from "../src/bridge.mjs";
import { startConsole } from "../src/console.mjs";

const HELP = `workbuddy-openai-bridge

Expose locally signed-in WorkBuddy models as a fixed-port OpenAI-compatible endpoint.

Usage:
  workbuddy-openai-bridge <command> [options]

Commands:
  ui           Run bridge + visual web console (default, opens browser)
  serve        Run bridge in the foreground (no console)
  selftest     Verify plugin, credentials, models, proxy and a chat turn
  config       Print generic OpenAI-compatible connection info
  config --omb Print an OpenMausBot "instances" template example
  doctor       Diagnose environment (no ports opened)
  help         Show this help

Environment:
  WB_PLUGIN_ENTRY     Explicit path to plugin lib/index.js
  WB_PLUGIN_DIR       Explicit plugin root directory
  WB_REGIONS          Regions to expose: cn,global (default both)
  WB_REGION           Region used by selftest: cn|global (default global)
  WB_CN_PORT          CN proxy port (default 8790)
  WB_GLOBAL_PORT      Global proxy port (default 8791)
  WB_TOKEN            Fixed Bearer token (default wb-bridge-local-token)
  WB_HOST             Bind host (default 127.0.0.1)
  WB_CONSOLE_PORT     Web console port (default 8792, 0 = random)
  WB_PERTURBATION     channel fingerprint mode: failure|always (default failure)
  WB_LOG_LEVEL        info|debug|silent (default info)
`;

const cmd = (process.argv[2] || "ui").toLowerCase();
if (cmd === "help" || cmd === "-h" || cmd === "--help") {
  console.log(HELP);
  process.exit(0);
}

let ctx;
try {
  ctx = await buildContext();
} catch (e) {
  console.error(`[wb] setup failed: ${e?.message || e}`);
  console.error("[wb] run `workbuddy-openai-bridge doctor` for details, or `help` for configuration.");
  process.exit(2);
}
const { config, logger, pluginUrl, mod } = ctx;

async function doctor() {
  console.log("[doctor] node:", process.version);
  console.log("[doctor] platform:", process.platform, process.arch);
  console.log("[doctor] plugin entry:", pluginUrl);
  console.log("[doctor] regions:", config.regions.join(","));
  console.log("[doctor] ports:", `cn=${config.ports.cn}, global=${config.ports.global}`);
  console.log("[doctor] token:", config.token === "wb-bridge-local-token" ? "(default — consider WB_TOKEN)" : "(custom)");
  const required = ["createWorkBuddyShim", "WorkBuddyUpstreamClient", "WorkBuddyCredentialStore", "WorkBuddyCatalog"];
  console.log("[doctor] plugin exports:", required.map(k => `${k}=${typeof mod[k]}`).join(" "));
  for (const region of config.regions) {
    try {
      const client = new mod.WorkBuddyUpstreamClient(() => {}, {}, {});
      const store = new mod.WorkBuddyCredentialStore({ region, refresh: (c) => client.refreshToken(c) });
      const cred = await store.resolve();
      console.log(`[doctor] ${region} credential: OK (domain=${cred?.domain || "?"})`);
    } catch (e) {
      console.log(`[doctor] ${region} credential: FAIL — ${String(e?.message).slice(0, 160)}`);
    }
  }
}

async function selftest() {
  const region = config.selftestRegion;
  const stack = await makeStack(region, ctx);
  console.log("internal base:", stack.internalBase);
  console.log("default model:", stack.defaultModel, "credential:", stack.credentialOk ? "OK" : "EXPIRED");

  const mr = await fetch(stack.internalBase + "/v1/models", { headers: { Authorization: `Bearer ${stack.internalToken}` } });
  const mj = await mr.json();
  console.log("models:", mr.status, "count=", mj?.data?.length, "sample=", mj?.data?.slice(0, 6).map(m => m.id).join(","));

  const proxy = makeProxy(stack, config);
  await new Promise(r => proxy.listen(0, config.host, r));
  const pport = proxy.address().port;
  const pmr = await fetch(`http://${config.host}:${pport}/v1/models`, { headers: { Authorization: `Bearer ${config.token}` } });
  console.log("proxy /v1/models:", pmr.status, "count=", (await pmr.json())?.data?.length);
  const bad = await fetch(`http://${config.host}:${pport}/v1/models`);
  console.log("proxy no-token:", bad.status);
  console.log("proxy wrong-token:", (await fetch(`http://${config.host}:${pport}/v1/models`, { headers: { Authorization: "Bearer wrong" } })).status);

  const cr = await fetch(`http://${config.host}:${pport}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: `Bearer ${config.token}` },
    body: JSON.stringify({ model: stack.defaultModel, messages: [{ role: "user", content: "只回复两个字：收到" }], stream: true, max_tokens: 64 }),
  });
  const text = await cr.text();
  const frames = text.split("\n").filter(l => l.startsWith("data:"));
  console.log("proxy chat:", cr.status, "sse frames:", frames.length);
  let out = "";
  for (const f of frames) {
    if (f.includes("[DONE]")) continue;
    try { const c = JSON.parse(f.slice(5)).choices?.[0]?.delta?.content; if (c) out += c; } catch {}
  }
  console.log("assistant:", out || "(empty)");

  await new Promise(r => proxy.close(r));
  await stack.shim.close();
}

async function serve(withConsole = false) {
  const stacks = [];
  const models = {};
  for (const region of config.regions) {
    const stack = await makeStack(region, ctx);
    models[region] = stack.defaultModel;
    const server = makeProxy(stack, config);
    await new Promise((resolve, reject) => {
      server.on("error", reject);
      server.listen(config.ports[region], config.host, resolve);
    });
    stacks.push({ stack, server });
    logger.info(`${region}: proxy on http://${config.host}:${config.ports[region]}/v1  (model=${stack.defaultModel})`);
  }

  let consoleServer = null;
  if (withConsole) {
    const port = Number(process.env.WB_CONSOLE_PORT ?? 8792);
    consoleServer = await startConsole(ctx, stacks, port);
    const url = `http://${config.host}:${consoleServer.address().port}`;
    logger.info(`console on ${url}`);
    console.log(`\n>>> 可视化控制台: ${url}\n`);
    // best-effort open browser
    try {
      const { exec } = await import("node:child_process");
      const opener = process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
      exec(opener, () => {});
    } catch {}
  }

  console.log("\n=== OpenAI-compatible 接入信息 ===");
  console.log(JSON.stringify(connectionInfo(config, models), null, 2));
  console.log("================================\n");

  const shutdown = async () => {
    if (consoleServer) await new Promise(r => consoleServer.close(r));
    for (const { stack, server } of stacks) {
      await new Promise(r => server.close(r));
      await stack.shim.close();
    }
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

try {
  if (cmd === "doctor") await doctor();
  else if (cmd === "selftest") await selftest();
  else if (cmd === "config") {
    const wantOmb = process.argv.includes("--omb");
    console.log(JSON.stringify(wantOmb ? ombTemplate(config) : connectionInfo(config), null, 2));
  }
  else if (cmd === "ui" || cmd === "console") await serve(true);
  else if (cmd === "serve" || cmd === "start") await serve(false);
  else {
    console.error(`[wb] unknown command: ${cmd}`);
    console.error(HELP);
    process.exit(1);
  }
} catch (e) {
  console.error(`[wb] ${cmd} failed: ${e?.stack || e}`);
  process.exit(1);
}
