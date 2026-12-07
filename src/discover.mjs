// Auto-discover the dsh-connect-workbuddy plugin and the DSH home directory.
// No machine-specific hardcoded paths: everything is derived from the OS,
// environment overrides, or common install locations.

import { existsSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);

/** Candidates for DSH home. First existing dir wins; env override is authoritative. */
export function discoverDshHome(env = process.env, home = homedir(), os = platform()) {
  const explicit = env.DSH_HOME?.trim();
  const candidates = [];
  if (explicit) candidates.push(resolve(explicit), join(resolve(explicit), ".dsh"));
  candidates.push(join(home, ".dsh"));
  if (os === "win32") {
    const local = env.LOCALAPPDATA;
    if (local) candidates.push(join(local, "dsh"), join(local, ".dsh"));
  } else if (os === "darwin") {
    candidates.push(join(home, "Library", "Application Support", "dsh"));
  } else {
    const xdg = env.XDG_CONFIG_HOME || join(home, ".config");
    candidates.push(join(xdg, "dsh"));
  }
  return candidates.find((p) => existsSync(p)) || candidates[0];
}

/** Resolve the plugin's lib/index.js URL. Works from a local npm install or an explicit path. */
export function resolvePluginEntry(env = process.env, dshHome = discoverDshHome(env)) {
  const candidates = [];
  if (env.WB_PLUGIN_ENTRY?.trim()) {
    const p = resolve(env.WB_PLUGIN_ENTRY.trim());
    candidates.push(p, join(p, "lib", "index.js"));
  }
  if (env.WB_PLUGIN_DIR?.trim()) {
    candidates.push(join(resolve(env.WB_PLUGIN_DIR.trim()), "lib", "index.js"));
  }

  // 1) installed as a normal npm dependency of this tool
  try {
    candidates.push(require.resolve("dsh-connect-workbuddy"));
  } catch { /* not installed here; fall through to DSH profile installs */ }

  // 2) installed inside a DSH profile
  const profilesRoot = join(dshHome, "profiles");
  if (existsSync(profilesRoot)) {
    try {
      const { readdirSync } = require("node:fs");
      for (const profile of readdirSync(profilesRoot)) {
        candidates.push(join(profilesRoot, profile, "node_modules", "dsh-connect-workbuddy", "lib", "index.js"));
      }
    } catch { /* unreadable profiles are skipped */ }
  }

  // 3) common global locations
  candidates.push(join(dshHome, "node_modules", "dsh-connect-workbuddy", "lib", "index.js"));

  const found = candidates.find((p) => p && existsSync(p));
  if (!found) {
    throw new Error(
      "Cannot find the WorkBuddy bridge core. Install it with `npm install dsh-connect-workbuddy`, " +
      "or set WB_PLUGIN_ENTRY to its lib/index.js path.\nCandidates tried:\n  " + candidates.filter(Boolean).join("\n  ")
    );
  }
  return pathToFileURL(found).href;
}

/** Import plugin core module (only needs the pure classes, not a DSH host). */
export async function loadPluginCore(env = process.env, dshHome = discoverDshHome(env)) {
  const url = resolvePluginEntry(env, dshHome);
  const mod = await import(url);
  const required = ["createWorkBuddyShim", "WorkBuddyUpstreamClient", "WorkBuddyCredentialStore", "WorkBuddyCatalog"];
  const missing = required.filter((k) => typeof mod[k] !== "function");
  if (missing.length) throw new Error(`Plugin at ${url} is missing exports: ${missing.join(", ")}`);
  return { mod, url, dshHome };
}
