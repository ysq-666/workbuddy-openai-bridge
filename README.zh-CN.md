# workbuddy-openai-bridge

把本机已登录的 **WorkBuddy** 模型（国内版 + 国际版）暴露成**固定端口 + 固定 token 的 OpenAI 兼容端点**。任何支持 OpenAI 协议的客户端都能接。带一个可视化本地控制台：状态、接入信息、实时日志、在线聊天测试。

```
任何 OpenAI 兼容客户端
        │  http://127.0.0.1:8791/v1  + Bearer token
        ▼
workbuddy-openai-bridge   ← 控制台 :8792
        ▼
WorkBuddy 上游（国内版 / 国际版）
```

## 刚从 GitHub 下载？从这里开始（Windows）

你从 GitHub 下载了一个 ZIP，照做：

1. **先装一次 Node.js** — 打开 https://nodejs.org，装 LTS 版本（22 或更高），一路点下一步即可。
2. **在 WorkBuddy 桌面端登录一次**（国内版 / 国际版均可）——本工具用的是这个登录态。
3. **解压**下载的压缩包到任意文件夹。
4. **双击文件夹里的 `启动.bat`**。

完事。首次运行会自动安装依赖（约 1 分钟），然后浏览器自动打开 `http://127.0.0.1:8792`。用的时候那个黑窗口别关——关了服务就停了。

> Mac / Linux 用户：在文件夹里打开终端，先跑一次 `npm install`，再跑 `npm run ui`。

### 或者：不下载，直接用

如果装了 Node.js，而且这个工具已发布到 npm，可以不用下载源码，直接：

```bash
npx -y workbuddy-openai-bridge ui
```

## 环境要求

- **Node.js >= 22.19**（或 >= 24）
- **WorkBuddy 桌面端登录过一次**（国内版 / 国际版均可）。调用消耗**你自己的** WorkBuddy 额度。

就这些，别的都不用装、不用跑。

## 快速开始

```bash
npx -y workbuddy-openai-bridge ui
```

启动桥接器并自动打开可视化控制台 `http://127.0.0.1:8792`：

- **运行状态** — 每个区域的在线 / 凭据状态、端点地址、模型数量
- **接入信息** — 通用的 OpenAI 兼容接入参数，带复制按钮和一个客户端模板切换
- **在线测试** — 选区域 + 模型，直接在浏览器里对话
- **实时日志** — 桥接器日志滚动显示

默认端点：

| 区域 | URL | Bearer token |
|---|---|---|
| 国内版 CN | `http://127.0.0.1:8790/v1` | `wb-bridge-local-token` |
| 国际版 Global | `http://127.0.0.1:8791/v1` | `wb-bridge-local-token` |

## 接入客户端

桥接器**与客户端无关**。任何 OpenAI 兼容客户端填这些就行：

- Base URL：`http://127.0.0.1:8791/v1`
- API Key：`wb-bridge-local-token`（作为 `Authorization: Bearer ...` 发送）
- 模型 id：从 `GET /v1/models` 里选

用 curl 验证：

```bash
curl -H "Authorization: Bearer wb-bridge-local-token" http://127.0.0.1:8791/v1/models
```

`config` 命令输出干净可复制的接入信息：

```bash
workbuddy-openai-bridge config          # 通用 OpenAI 兼容接入信息
workbuddy-openai-bridge config --omb    # 可选的 OpenMausBot 模板示例
```

### 客户端示例：OpenMausBot

OpenMausBot 只是其中一个客户端。如果你用它，建一个 `openai-compat` 实例填上上面的 URL + key，或把 `--omb` 模板合并进 `~/.openmausbot/config.json` 再重启 OpenMausBot。控制台的"查看 OpenMausBot 示例"切换能看到同一份模板。key 不一致会报 **"提供方拒绝了这把密钥" / 401**——确保客户端的 key 等于 `WB_TOKEN`。

## 命令

| 命令 | 作用 |
|---|---|
| `ui` | **默认。** 桥接器 + 可视化控制台（自动开浏览器） |
| `serve` | 只跑桥接器，前台（无控制台） |
| `selftest` | 自检：凭据 / 模型 / 代理鉴权 / 一次真实对话 |
| `config` | 打印通用接入信息（`--omb` 打印客户端模板示例） |
| `doctor` | 诊断凭据和端口，不占端口 |
| `help` | 显示帮助 |

## 环境变量

| 变量 | 默认 | 作用 |
|---|---|---|
| `WB_REGIONS` | `cn,global` | 暴露哪些区域 |
| `WB_REGION` | `global` | `selftest` 用哪个区域 |
| `WB_CN_PORT` | `8790` | CN 代理端口 |
| `WB_GLOBAL_PORT` | `8791` | Global 代理端口 |
| `WB_CONSOLE_PORT` | `8792` | 控制台端口（`0` = 随机） |
| `WB_TOKEN` | `wb-bridge-local-token` | Bearer token（建议改） |
| `WB_HOST` | `127.0.0.1` | 绑定地址 |
| `WB_PLUGIN_ENTRY` | 自动 | 显式指定核心模块路径 |
| `WB_PERTURBATION` | `failure` | 上游指纹模式 |
| `WB_LOG_LEVEL` | `info` | `info` / `debug` / `silent` |

## Windows 开机自启（示例）

仓库附了 `start-silent.vbs`（静默启动，默认跑 `ui`）。把快捷方式放进启动文件夹：

```powershell
$startup = [Environment]::GetFolderPath('Startup')
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut((Join-Path $startup 'WorkBuddy-Bridge.lnk'))
$sc.TargetPath = 'wscript.exe'
$sc.Arguments = '"C:\path\to\workbuddy-openai-bridge\start-silent.vbs"'
$sc.Save()
```

## 排错

- **"提供方拒绝了这把密钥" / 401** — 客户端的 key 必须等于 `WB_TOKEN`：
  ```powershell
  Invoke-RestMethod 'http://127.0.0.1:8791/v1/models' -Headers @{Authorization='Bearer wb-bridge-local-token'}
  ```
- **没模型 / 提示未登录** — 先在 WorkBuddy 桌面端登录一次，再跑 `workbuddy-openai-bridge doctor`。
- **重启后桥接器没了** — `ui`/`serve` 是前台进程，用上面的开机自启。
- **找不到核心模块** — 在工具目录跑 `npm install dsh-connect-workbuddy`，或设置 `WB_PLUGIN_ENTRY`。

## License

MIT。详见 [LICENSE](LICENSE) 和 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
