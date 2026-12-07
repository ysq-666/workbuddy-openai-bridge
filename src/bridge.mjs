// Core bridge: wraps dsh-connect-workbuddy's loopback shim in a fixed-port,
// fixed-token OpenAI-compatible proxy.

import * as http from "node:http";
import { loadPluginCore } from "./discover.mjs";
import { makeLogger } from "./config.mjs";

function sanitizeHeaders(h) {
  const out = {};
  for (const [k, v] of Object.entries(h)) {
    if (["connection", "content-length", "transfer-encoding"].includes(k)) continue;
    if (Array.isArray(v)) out[k] = v.join(", ");
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Build one region stack: client + store + catalog + internal shim. */
export async function makeStack(region, ctx) {
  const { mod, dshHome, config, logger } = ctx;
  // The plugin resolves DSH_HOME at import time; set it before constructing.
  process.env.DSH_HOME = dshHome;

  const client = new mod.WorkBuddyUpstreamClient(m => logger.warn(m), {}, {});
  const store = new mod.WorkBuddyCredentialStore({ region, refresh: (c) => client.refreshToken(c) });
  const catalog = new mod.WorkBuddyCatalog(region);

  let credentialOk = false;
  try {
    const credential = await store.resolve();
    credentialOk = true;
    const models = await client.fetchModels(credential);
    if (Array.isArray(models) && models.length) catalog.set(models);
    logger.info(`${region}: catalog refreshed (${catalog.current().length} models)`);
  } catch (e) {
    logger.warn(`${region}: catalog/credential unavailable (${String(e?.message).slice(0, 160)}); using fallback catalog (${catalog.current().length} models)`);
  }

  const shim = mod.createWorkBuddyShim({
    store, client, catalog, logger,
    channelPerturbation: config.perturbation,
    keepPromptLast: false,
  });
  await shim.ready;
  const current = catalog.current();
  return {
    region,
    store, client, catalog, shim,
    internalBase: shim.baseUrl(),
    internalToken: shim.token(),
    defaultModel: current?.[0]?.id || (region === "global" ? "balanced-model" : "glm-5.3"),
    credentialOk,
  };
}

/** Fixed-token proxy in front of the internal shim. */
export function makeProxy(stack, config) {
  const server = http.createServer((req, res) => {
    const hdr = req.headers.authorization || "";
    if (!hdr.toLowerCase().startsWith("bearer ") || hdr.slice(7).trim() !== config.token) {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "invalid bridge token", type: "unauthorized" } }));
      return;
    }
    const url = `${stack.internalBase}${req.url || "/"}`;
    const isBody = ["POST", "PUT", "PATCH"].includes(req.method);
    const chunks = [];
    const collect = isBody
      ? new Promise((resolve, reject) => {
          req.on("data", c => chunks.push(c));
          req.on("end", resolve);
          req.on("error", reject);
        })
      : Promise.resolve();

    collect.then(() => {
      const bodyBuf = isBody ? Buffer.concat(chunks) : undefined;
      const headers = {
        ...req.headers,
        host: new URL(stack.internalBase).host,
        authorization: `Bearer ${stack.internalToken}`,
      };
      delete headers["content-length"];
      delete headers["expect"];
      return fetch(url, { method: req.method, headers, body: bodyBuf });
    }).then(async (r) => {
      res.writeHead(r.status, sanitizeHeaders(r.headers));
      if (r.body) {
        const reader = r.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
      }
      res.end();
    }).catch((e) => {
      if (!res.headersSent) {
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: `bridge upstream error: ${String(e?.message)}`, type: "bridge_error" } }));
      } else res.end();
    });
  });
  return server;
}

/** Generic OpenAI-compatible connection info (client-agnostic). */
export function connectionInfo(config, models = {}) {
  return {
    protocol: "OpenAI-compatible",
    endpoints: config.regions.map(region => ({
      region,
      baseUrl: `http://${config.host}:${config.ports[region]}/v1`,
      apiKey: config.token,
      authHeader: `Bearer ${config.token}`,
      defaultModel: models[region] || (region === "global" ? "balanced-model" : "glm-5.3"),
    })),
  };
}

/**
 * Optional OpenMausBot-specific template. Kept as a convenience example only —
 * the bridge itself is client-agnostic; any OpenAI-compatible client works with
 * the `connectionInfo()` values above.
 */
export function ombTemplate(config, models = {}) {
  const instances = {};
  for (const region of config.regions) {
    const key = region === "cn" ? "workbuddy-cn" : "workbuddy-global";
    instances[key] = {
      driver: "openai-compat",
      displayName: region === "cn" ? "WorkBuddy CN" : "WorkBuddy Global",
      environment: { WB_BRIDGE_KEY: config.token },
      config: {
        url: `http://${config.host}:${config.ports[region]}/v1`,
        apiKeyEnv: "WB_BRIDGE_KEY",
        model: models[region] || (region === "global" ? "balanced-model" : "glm-5.3"),
        tools: true,
      },
    };
  }
  return { instances };
}

/** Build the ctx shared by all commands. */
export async function buildContext(env = process.env, options = {}) {
  const { loadConfig } = await import("./config.mjs");
  const { discoverDshHome, loadPluginCore } = await import("./discover.mjs");
  const config = loadConfig(env);
  const logger = options.logger || makeLogger(config.logLevel);
  const dshHome = discoverDshHome(env);
  const { mod, url: pluginUrl } = await loadPluginCore(env, dshHome);
  return { config, logger, dshHome, mod, pluginUrl };
}
