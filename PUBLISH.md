# 发布到 GitHub（快速清单）

1. 在 GitHub 新建一个空仓库，例如 `workbuddy-openai-bridge`（不要勾选 README/LICENSE，本地已有）。
2. 确认 `package.json` 里的 `repository` / `homepage` / `bugs` 三个 URL 指向你的真实用户名（当前是 `AAA`，改成你自己的）。
3. 本地初始化并推送：

   ```powershell
   cd C:\Users\AAA\Desktop\测试\workbuddy-openai-bridge
   git init
   git add .
   git commit -m "Initial release: WorkBuddy -> OpenAI-compatible bridge"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/workbuddy-openai-bridge.git
   git push -u origin main
   ```

4. （可选）打 tag 发 Release：

   ```powershell
   git tag v1.0.0
   git push origin v1.0.0
   ```

5. （可选）发布到 npm，让别人能 `npx workbuddy-openai-bridge`：

   ```powershell
   npm login
   npm publish
   ```

   发布前用 `npm pack --dry-run` 检查打包内容。

> 本仓库**不打包** `dsh-connect-workbuddy`。它被声明为 optionalDependency，安装时自动拉取；也能自动发现本机 DSH profile 里已装的那份。

## 下载者怎么启动（已写进 README 顶部）

- Windows：双击 `启动.bat`（自动检测 Node → 首次 `npm install` → `npm run ui` → 打开控制台）
- Mac/Linux：终端里 `npm install` 然后 `npm run ui`
- 已发布到 npm 时：`npx -y workbuddy-openai-bridge ui`（无需下载源码）

已实测：无 `node_modules` 的干净目录，跑完 bat 的三步后控制台 HTTP 200。

## 发布前自检（已通过）

- `node --test test/*.test.mjs` — 6/6 通过
- `node bin/cli.mjs ui` — 桥接器 + 可视化控制台同时启动
  - 控制台页面 `/` 200，状态 / 日志 / 在线聊天 API 全通
  - 在线聊天实测返回模型回复
- `node bin/cli.mjs config` — 输出通用 OpenAI 兼容接入信息；`config --omb` 输出可选客户端模板
- `node bin/cli.mjs selftest` — 凭据 / 目录 / 鉴权 / 真实对话全通过
- `npm pack` + 干净目录安装 → `wb-bridge doctor` / `wb-bridge selftest` 全通过
