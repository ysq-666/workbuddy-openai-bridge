// A small, dependency-free local web console for the bridge.
// Shows region status, models, generic connection info (with an optional
// client-template toggle), live logs, and an inline chat tester.

import * as http from "node:http";
import { connectionInfo, ombTemplate } from "./bridge.mjs";

const HTML = (config) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>WorkBuddy Bridge · Console</title>
<style>
  :root{
    --bg:#0e1117; --panel:#171b24; --panel2:#1e2430; --line:#2b3342;
    --fg:#e6edf3; --muted:#8b98a9; --accent:#4aa3ff; --ok:#3fb950;
    --warn:#d29922; --err:#f85149; --radius:12px;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}
  header{padding:22px 28px;border-bottom:1px solid var(--line);background:linear-gradient(180deg,#141a24,#0e1117)}
  h1{margin:0;font-size:20px;letter-spacing:.3px}
  h1 .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--ok);margin-right:10px;box-shadow:0 0 12px var(--ok)}
  .sub{color:var(--muted);margin-top:4px;font-size:13px}
  .wrap{max-width:1080px;margin:0 auto;padding:24px 28px 60px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px}
  .card h2{margin:0 0 14px;font-size:15px;color:var(--fg)}
  .row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-bottom:1px dashed var(--line)}
  .row:last-child{border-bottom:0}
  .k{color:var(--muted)}
  .v{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:13px;text-align:right;word-break:break-all}
  .badge{padding:2px 9px;border-radius:20px;font-size:12px;font-weight:600}
  .b-ok{background:rgba(63,185,80,.15);color:var(--ok)}
  .b-warn{background:rgba(210,153,34,.15);color:var(--warn)}
  .b-err{background:rgba(248,81,73,.15);color:var(--err)}
  code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
  pre{background:var(--panel2);border:1px solid var(--line);border-radius:9px;padding:14px;overflow:auto;font-size:12.5px;margin:0;max-height:320px}
  button{cursor:pointer;border:1px solid var(--line);background:var(--panel2);color:var(--fg);padding:7px 13px;border-radius:8px;font-size:13px}
  button:hover{border-color:var(--accent);color:var(--accent)}
  button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  button.primary:hover{opacity:.9;color:#fff}
  .chip{display:inline-block;padding:3px 8px;margin:3px;border-radius:6px;background:var(--panel2);border:1px solid var(--line);font-size:12px;font-family:ui-monospace,monospace}
  select,input,textarea{background:var(--panel2);border:1px solid var(--line);color:var(--fg);border-radius:8px;padding:8px 10px;font-size:13px;font-family:inherit}
  textarea{width:100%;resize:vertical;min-height:70px}
  .send{display:flex;gap:8px;margin-top:8px}
  .send textarea{flex:1}
  #chatOut{white-space:pre-wrap;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:12px;min-height:70px;margin-top:10px;font-size:13px}
  #logs{height:220px;overflow:auto;font-size:12px;line-height:1.6}
  #logs .l-info{color:var(--muted)} #logs .l-warn{color:var(--warn)} #logs .l-error{color:var(--err)}
  .hint{color:var(--muted);font-size:12px;margin-top:8px}
  .full{grid-column:1/-1}
</style>
</head>
<body>
<header>
  <h1><span class="dot"></span>WorkBuddy Bridge</h1>
  <div class="sub">OpenAI-compatible endpoint · local console</div>
</header>
<div class="wrap">
  <div class="grid">
    <div class="card" id="statusCard">
      <h2>运行状态</h2>
      <div id="status">加载中…</div>
    </div>
    <div class="card">
      <h2>接入信息</h2>
      <div class="hint">这是通用的 OpenAI 兼容接入参数，任何支持 OpenAI 协议的客户端都能用。下面可切换查看某个客户端的填写示例。</div>
      <div style="margin:10px 0">
        <button class="primary" onclick="copyCfg()">复制接入信息</button>
        <button onclick="toggleTpl()" id="tplBtn">查看 OpenMausBot 示例</button>
      </div>
      <pre id="cfg">加载中…</pre>
    </div>
    <div class="card">
      <h2>在线测试</h2>
      <div class="row"><span class="k">区域</span><span class="v"><select id="testRegion">__REGION_OPTIONS__</select></span></div>
      <div class="row"><span class="k">模型</span><span class="v"><select id="testModel" style="max-width:200px"></select></span></div>
      <textarea id="testMsg" placeholder="输入一句话测试，比如：只回复两个字：收到">只回复两个字：收到</textarea>
      <div class="send"><button class="primary" onclick="sendTest()">发送</button><span class="hint" id="testHint"></span></div>
      <div id="chatOut">回复会显示在这里…</div>
    </div>
    <div class="card">
      <h2>实时日志</h2>
      <div id="logs"></div>
    </div>
  </div>
</div>
<script>
const API = '';
let STATUS = null;
let showTpl = false;
const esc = s => String(s).replace(/[&<>"]/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

async function refreshStatus(){
  try{
    STATUS = await (await fetch(API+'/api/status')).json();
    renderStatus(); renderModels(); renderCfg();
    fetch(API+'/api/logs').then(r=>r.json()).then(d=>{
      document.getElementById('logs').innerHTML = d.logs.map(l => '<div class="l-'+l.kind+'">['+l.kind+'] '+esc(l.text)+'</div>').join('');
      const box = document.getElementById('logs'); box.scrollTop = box.scrollHeight;
    });
  }catch(e){ document.getElementById('status').textContent = '无法连接控制台 API: '+e; }
}
function renderStatus(){
  const s = STATUS;
  let html = '<div class="row"><span class="k">安全</span><span class="v">仅监听 127.0.0.1 · Bearer 鉴权</span></div>';
  for(const r of s.regions){
    const badge = r.online ? '<span class="badge b-ok">在线</span>' : '<span class="badge b-warn">不可用</span>';
    const cred = r.credentialOk ? '<span class="badge b-ok">已登录</span>' : '<span class="badge b-err">未登录/过期</span>';
    html += '<div class="row"><span class="k">'+esc(r.region)+' '+badge+'</span><span class="v">'+esc(r.url)+'</span></div>';
    html += '<div class="row"><span class="k">凭据</span><span class="v">'+cred+' · '+r.modelCount+' 个模型</span></div>';
  }
  html += '<div class="row"><span class="k">Token</span><span class="v">'+esc(s.token)+'</span></div>';
  document.getElementById('status').innerHTML = html;
}
function renderModels(){
  const r = document.getElementById('testRegion').value;
  const info = STATUS.regions.find(x=>x.region===r);
  const sel = document.getElementById('testModel');
  sel.innerHTML = (info?.models||[]).map(m=>'<option value="'+esc(m)+'">'+esc(m)+'</option>').join('');
}
function renderCfg(){
  const el = document.getElementById('cfg');
  el.textContent = showTpl
    ? JSON.stringify(STATUS.ombTemplate, null, 2)
    : JSON.stringify(STATUS.connection, null, 2);
  document.getElementById('tplBtn').textContent = showTpl ? '返回通用接入信息' : '查看 OpenMausBot 示例';
}
function toggleTpl(){ showTpl = !showTpl; renderCfg(); }
async function copyCfg(){
  const text = document.getElementById('cfg').textContent;
  try{ await navigator.clipboard.writeText(text); alert('已复制'); }catch(e){ alert('复制失败，请手动选择'); }
}
async function sendTest(){
  const r = document.getElementById('testRegion').value;
  const m = document.getElementById('testModel').value;
  const msg = document.getElementById('testMsg').value;
  const out = document.getElementById('chatOut');
  const hint = document.getElementById('testHint');
  if(!m){ out.textContent='没有可用模型'; return; }
  out.textContent='请求中…'; hint.textContent='';
  try{
    const res = await fetch(API+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({region:r,model:m,message:msg})});
    const d = await res.json();
    if(!res.ok){ out.textContent='错误: '+(d.error||res.status); return; }
    out.textContent = d.answer || '(空回复)';
    hint.textContent = d.elapsedMs ? ('耗时 '+d.elapsedMs+'ms') : '';
  }catch(e){ out.textContent='失败: '+e; }
}
document.getElementById('testRegion').addEventListener('change',renderModels);
refreshStatus();
setInterval(refreshStatus, 8000);
</script>
</body>
</html>`;

const json = (res, obj, code = 200) => {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
};

/** Attach a console HTTP server alongside the bridge proxies. */
export function startConsole(ctx, stacks, port) {
  const { config, logger } = ctx;
  const logs = [];
  // Capture future logs too.
  const originalWarn = logger.warn, originalError = logger.error, originalInfo = logger.info;
  const cap = (kind, fn) => (...a) => {
    logs.push({ kind, text: a.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ") });
    if (logs.length > 300) logs.shift();
    return fn(...a);
  };
  logger.warn = cap("warn", originalWarn);
  logger.error = cap("error", originalError);
  logger.info = cap("info", originalInfo);

  const regionInstance = (r) => stacks.find(s => s.stack.region === r)?.stack;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const opts = config.regions.map(r => `<option value="${r}">${r}</option>`).join("");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(HTML(config).replace("__REGION_OPTIONS__", opts));
      return;
    }
    if (url.pathname === "/api/status") {
      const models = Object.fromEntries(stacks.map(s => [s.stack.region, s.stack.defaultModel]));
      json(res, {
        token: config.token,
        connection: connectionInfo(config, models),
        ombTemplate: ombTemplate(config, models),
        regions: stacks.map(({ stack }) => ({
          region: stack.region,
          online: true,
          credentialOk: stack.credentialOk,
          url: `http://${config.host}:${config.ports[stack.region]}/v1`,
          modelCount: stack.catalog.current().length,
          models: stack.catalog.current().map(m => m.id),
        })),
      });
      return;
    }
    if (url.pathname === "/api/logs") { json(res, { logs }); return; }
    if (url.pathname === "/api/chat" && req.method === "POST") {
      try {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const stack = regionInstance(body.region);
        if (!stack) return json(res, { error: `unknown region ${body.region}` }, 404);
        const started = Date.now();
        const r = await fetch(`${config.host === "127.0.0.1" ? "http://127.0.0.1" : "http://" + config.host}:${config.ports[stack.region]}/v1/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${config.token}` },
          body: JSON.stringify({
            model: body.model || stack.defaultModel,
            messages: [{ role: "user", content: body.message || "你好" }],
            stream: true,
            max_tokens: 512,
          }),
        });
        const text = await r.text();
        let answer = "";
        for (const line of text.split("\n")) {
          if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
          try { const c = JSON.parse(line.slice(5)).choices?.[0]?.delta?.content; if (c) answer += c; } catch {}
        }
        json(res, { answer, elapsedMs: Date.now() - started });
      } catch (e) {
        json(res, { error: String(e?.message || e) }, 500);
      }
      return;
    }
    json(res, { error: "not found" }, 404);
  });
  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, config.host, () => resolve(server));
  });
}
