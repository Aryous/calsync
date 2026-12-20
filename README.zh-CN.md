<div align="center">

<img src="docs/images/logo.svg" width="76" height="76" alt="">

# calsync

**在自己的设备上，将 Google 日历单向同步到 iCloud 或其他 CalDAV 日历，保留弹窗提醒。**

[![CI](https://github.com/Aryous/calsync/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryous/calsync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776ab.svg)](pyproject.toml)

[English](README.md) · **简体中文** · [官网](https://aryous.github.io/calsync/) · [同步演示](https://aryous.github.io/calsync/#flow) · [快速开始](#快速开始)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/zh/map-dark.png">
  <img src="docs/images/zh/map.png" width="900" alt="概览上方显示从 Google 到 iCloud 的四条同步线路，下方逐项列出当天日程、提醒时间和各目标的同步状态">
</picture>

<p><sub>在「概览」中选中日历，高亮相关线路。切换日期，查看每个目标日历的提醒时间和同步状态。</sub></p>

</div>

<br>

## 为什么做 calsync

你在 Google 日历里维护家庭日程，家人习惯用 iPhone 自带的日历。假如每周一的课只有这周临时改期，你只需在 Google 日历里修改这一次，calsync 就会把新的上课时间和提醒同步到 iCloud。

**如果家人需要收到原来的提醒，请把日程同步到对方自己的 iCloud 日历。** 通过 Apple ID 共享日历时，对方可能只收到自己设备上的默认提醒。

| | ICS 订阅链接 | 商业同步服务 | **calsync** |
| --- | --- | --- | --- |
| **更新频率** | 取决于日历应用的刷新周期 | 取决于服务商 | 默认约每分钟检查一次 |
| **提醒** | 取决于日历应用 | 取决于服务商 | 保留弹窗提醒，包含单独改期的日程 |
| **数据流向** | 公开或私密订阅链接 | 经过第三方服务器 | 从 Google 经自己的设备写入指定日历 |
| **字段控制** | 取决于订阅源 | 取决于套餐 | 每条线路单独设置，可只显示忙碌时间 |
| **费用** | 免费 | 通常按期订阅 | MIT 开源免费 |

## 核心特性

- **原生保留提醒。** 弹窗提醒与标题、地点、时区、重复规则及单次修改实例一同同步，也支持按线路覆写提醒策略（复制、清空或固定提前量）。
- **严格单向，默认安全。** 仅操作由 calsync 创建的 `calsync-*` 日程资源，绝不触碰目标日历中的其他日程；副本在目标端被误改或删除时自动还原；触发大批量删除阈值时暂停并等待确认。
- **低开销增量同步。** 基于 Google `syncToken` 与 CalDAV 变更检测（`sync-collection` / `getctag`），无改动周期仅产生极少请求（每个 Google 账号、源日历、目标日历各 1 次）。
- **按需编辑 Google 日程。** 默认只读。用 `--write` 授权后，可在网页或命令行新建、修改和删除 Google 原日程，也可以在日历视图里拖动改期。直接修改 iCloud 或 CalDAV 副本不会回写到 Google。
- **灵活路由与字段策略。** 支持多 Google 账号与多 CalDAV 目标（自动识别 iCloud 国际版与中国大陆区，同时支持 Radicale 等标准 CalDAV 服务），支持“仅显示忙碌”脱敏模式、参会人写入备注与时间窗口过滤。
- **面向脚本与 AI Agent。** 操作命令原生支持 `--json` 与 `--dry-run`，配置修改自动校验、备份、留痕且可一键撤销，并提供幂等批量写入命令（见 [Agent 指南](docs/agent-cli.md)）。

## 界面一览

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/calendar.png" alt="日历周视图与送达状态">
      <p><b>日历</b> · 从概览打开选中的日期，可切换日、双日、周、双周、月或列表六种视图。用图层按钮筛选目标日历。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/event.png" alt="日程详情与原日程副本对照">
      <p><b>日程详情</b> · 选中一条日程，查看每个副本的送达时间，逐项核对 Google 原日程和副本的时间、地点与提醒。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/activity.png" alt="同步活动时间线，列出一次同步新增的日程及各自的目标日历">
      <p><b>活动</b> · 按「改动」「同步」或「异常」筛选，查看哪次同步更新了哪些副本。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/attention.png" alt="概览中的两张提示卡，分别显示待确认的删除和重新授权命令">
      <p><b>异常处理</b> · 在概览中核对待删除的副本，或复制命令为失效的账号重新授权。其他线路继续同步。</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/zh/phone.png" width="300" alt="手机上的同步地图、日期选择和当天日程"><br>
  <sub>手机上也能查看同步线路和当天日程。界面支持中英文和浅色、深色主题。</sub>
</p>

## 快速开始

环境要求：Python 3.12+ 与 [uv](https://docs.astral.sh/uv/)。完整配置约需 15 分钟（主要在 Google Cloud 控制台完成）。

### 1. 安装

```sh
uv tool install git+https://github.com/Aryous/calsync
calsync --version
```

### 2. 准备凭据

- **Google OAuth 客户端（仅需一次）：** 前往 [Google Cloud 控制台](https://console.cloud.google.com/) 新建项目，启用 **Google Calendar API**，配置 **OAuth 同意屏幕**（External）并**发布为“正式版”（In production）**（停留在“测试”状态会导致授权 7 天过期），随后创建 **桌面应用** 类型的 OAuth 客户端 ID 并保存 JSON 文件：

  ```sh
  mkdir -p ~/.config/calsync
  cp ~/Downloads/client_secret_*.json ~/.config/calsync/google-client.json
  chmod 600 ~/.config/calsync/google-client.json
  ```

- **iCloud App 专用密码：** 前往 [account.apple.com](https://account.apple.com) → *登录与安全* → *App 专用密码* 生成一个专用密码。

### 3. 编写配置并授权

创建 `~/.config/calsync/config.toml`（也可用 `calsync account add` / `calsync rule add` 命令生成）：

```toml
[google]
client_secret_file = "~/.config/calsync/google-client.json"

[accounts.me-google]
provider = "google"
credential = { backend = "keychain", ref = "calsync/me-google" }

[accounts.me-icloud]
provider = "caldav"
server_url = "icloud"              # 自动识别国际版或中国大陆区
username = "you@icloud.com"        # 你的 Apple ID
credential = { backend = "keychain", ref = "calsync/me-icloud" }

[[rules]]
name = "life"
source = { account = "me-google", calendar = "Life" }
target = { account = "me-icloud", calendar = "Life", create_if_missing = true }
```

校验配置并登录账号：

```sh
calsync config check
calsync auth me-google             # 默认仅申请只读权限；如需通过 calsync 编辑日程请加 --write
calsync auth me-icloud             # 按提示输入 iCloud App 专用密码
```

### 4. 预览、同步与后台常驻

```sh
calsync run --dry-run              # 预览计划改动，不写入目标日历
calsync run                        # 执行一次同步
calsync daemon                     # 前台持续轮询同步（Ctrl-C 退出）
```

在 macOS 上可通过 `calsync service install` 注册为 launchd 后台服务，随登录自动启动（使用 `calsync service status` 查看运行状态）。

### 5. 打开 Web UI

后台服务默认在 `http://127.0.0.1:8766` 提供网页界面，首次访问需为浏览器配对：

```sh
calsync web pair
```

在浏览器中打开终端输出的链接即可（请像密码一样保管该链接，泄露后可随时运行 `calsync web reset-key` 重置）。

## 安全与隐私

同步服务在你的设备上运行。官网的演示使用示例日程，无需登录。详见[隐私政策](https://aryous.github.io/calsync/privacy/)。

- **严格边界：** 仅读写和删除名为 `calsync-<rule>-<id>.ics` 的托管资源，目标日历中由你或其他应用创建的日程一律不碰。
- **批量删除拦截：** 单次同步删除比例或数量超出阈值时自动挂起整条线路，须人工核对指纹清单后才会放行。
- **最小权限与凭据隔离：** Google 默认仅申请只读权限（`calendar.readonly`），写权限按需显式开启；凭据存储在 macOS 钥匙串、环境变量或 `0600` 权限文件中，绝不写入日志。
- **离线自包含与可重建缓存：** 常规日志不包含日程标题与链接；Web UI 不加载任何外部 CDN 资源；本地同步状态可随时删除重建，不会产生重复日程。

## 文档索引

详细参考文档位于 `docs/` 目录（英文）：

| 文档 | 内容 |
| --- | --- |
| [配置参考](docs/configuration.md) | `config.toml` 完整字段、提醒与脱敏策略、热重载、本地文件清单 |
| [后台服务、通知与 Web UI](docs/daemon.md) | 轮询退避、macOS launchd、Bark / Webhook 推送、局域网与反向代理配置 |
| [命令行参考](docs/cli.md) | 完整 CLI 命令、状态查询、写回 Google 命令与退出码说明 |
| [工作原理与安全模型](docs/architecture.md) | 同步周期、iCalendar 格式、还原防循环机制、隐私边界与已知限制 |
| [故障排查与升级](docs/troubleshooting.md) | 常见问题处理、`CALSYNC_DEBUG=1` 调试与升级说明 |
| [AI Agent 指南](docs/agent-cli.md) | JSON 输出契约与安全自动化工作流 |
| [路线图](docs/ROADMAP.md) | 已完成里程碑与后续规划 |

## 开发

```sh
git clone https://github.com/Aryous/calsync && cd calsync
uv sync
uv run pytest -W error -q
uv run ruff check src tests && uv run ruff format --check src tests && uv run pyright
```

贡献与开发规范见 [AGENTS.md](AGENTS.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。所有测试数据均为虚构数据，切勿提交真实日历内容或凭据。

## 许可证

MIT © 2026 Aryous，详见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
