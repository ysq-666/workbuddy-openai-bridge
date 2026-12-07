// Centralized configuration read from environment variables.

const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function loadConfig(env = process.env) {
  const regions = (env.WB_REGIONS || "cn,global").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const valid = regions.filter(r => r === "cn" || r === "global");
  return {
    regions: valid.length ? valid : ["cn", "global"],
    ports: {
      cn: num(env.WB_CN_PORT, 8790),
      global: num(env.WB_GLOBAL_PORT, 8791),
    },
    token: env.WB_TOKEN?.trim() || "wb-bridge-local-token",
    perturbation: env.WB_PERTURBATION === "always" ? "always" : "failure",
    selftestRegion: env.WB_REGION === "cn" ? "cn" : "global",
    host: env.WB_HOST?.trim() || "127.0.0.1",
    logLevel: env.WB_LOG_LEVEL?.trim() || "info",
  };
}

export function makeLogger(level = "info", sink = null) {
  const quiet = level === "silent";
  const verbose = level === "debug";
  const record = (kind, args) => {
    if (sink) {
      try { sink(kind, args.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ")); } catch {}
    }
  };
  return {
    warn(...a) { record("warn", a); if (!quiet) console.warn("[wb:warn]", ...a.map(x => typeof x === "string" ? x.slice(0, 240) : x)); },
    error(...a) { record("error", a); if (!quiet) console.error("[wb:err]", ...a.map(x => typeof x === "string" ? x.slice(0, 240) : x)); },
    info(...a) { record("info", a); if (verbose || level === "info") console.log("[wb]", ...a); },
    debug(...a) { record("debug", a); if (verbose) console.log("[wb:dbg]", ...a); },
  };
}
