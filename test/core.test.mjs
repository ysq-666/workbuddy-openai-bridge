import test from "node:test";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { loadConfig } from "../src/config.mjs";
import { discoverDshHome } from "../src/discover.mjs";
import { connectionInfo, ombTemplate } from "../src/bridge.mjs";

test("loadConfig defaults", () => {
  const c = loadConfig({});
  assert.deepEqual(c.regions, ["cn", "global"]);
  assert.equal(c.ports.cn, 8790);
  assert.equal(c.ports.global, 8791);
  assert.equal(c.token, "wb-bridge-local-token");
  assert.equal(c.host, "127.0.0.1");
});

test("loadConfig env overrides", () => {
  const c = loadConfig({ WB_REGIONS: "global", WB_TOKEN: "secret", WB_CN_PORT: "9000", WB_REGION: "cn" });
  assert.deepEqual(c.regions, ["global"]);
  assert.equal(c.token, "secret");
  assert.equal(c.ports.cn, 9000);
  assert.equal(c.selftestRegion, "cn");
});

test("discoverDshHome prefers DSH_HOME", () => {
  const expected = resolve("/tmp/dsh-test");
  const p = discoverDshHome({ DSH_HOME: "/tmp/dsh-test" }, "/home/u", "linux");
  assert.equal(p, expected);
});

test("discoverDshHome defaults to ~/.dsh", () => {
  const p = discoverDshHome({}, "/home/u", "linux");
  assert.equal(p, join("/home/u", ".dsh"));
});

test("connectionInfo is generic and client-agnostic", () => {
  const c = loadConfig({});
  const info = connectionInfo(c, { cn: "glm-5.3", global: "fast-model" });
  assert.equal(info.protocol, "OpenAI-compatible");
  assert.equal(info.endpoints.length, 2);
  assert.equal(info.endpoints[0].apiKey, c.token);
  assert.equal(info.endpoints[0].authHeader, `Bearer ${c.token}`);
  assert.match(info.endpoints[1].baseUrl, /:8791\/v1$/);
  assert.equal(info.endpoints[0].defaultModel, "glm-5.3");
  assert.ok(!("instances" in info), "generic info must not contain client-specific instances");
});

test("ombTemplate is an optional client example", () => {
  const c = loadConfig({});
  const tpl = ombTemplate(c, { cn: "glm-5.3", global: "fast-model" });
  assert.ok(tpl.instances["workbuddy-cn"]);
  assert.ok(tpl.instances["workbuddy-global"]);
  assert.equal(tpl.instances["workbuddy-global"].environment.WB_BRIDGE_KEY, c.token);
  assert.equal(tpl.instances["workbuddy-cn"].config.model, "glm-5.3");
  assert.match(tpl.instances["workbuddy-global"].config.url, /:8791\/v1$/);
});
