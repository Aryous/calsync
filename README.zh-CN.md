<div align="center">

<img src="docs/images/logo.svg" width="76" height="76" alt="">

# calsync

**自托管的 Google → iCloud / CalDAV 单向日历同步，原生保留日程提醒。**

[![CI](https://github.com/Aryous/calsync/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryous/calsync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776ab.svg)](pyproject.toml)

[English](README.md) · **简体中文**

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/zh/map-dark.png">
  <img src="docs/images/zh/map.png" width="900" alt="calsync 同步地图：左侧为 Google 日历，右侧为 iCloud 日历，连线实时展示同步状态">
</picture>

</div>

<br>

## 为什么做 calsync

Google 日历与 Apple iCloud 彼此隔离：Google 日历只能共享给 Google 账号，iCloud 日历只能共享给 Apple ID。如果你在 Google 日历中维护主日程（无论是手动编辑，还是由 AI 助手自动写入），并希望它准时、带提醒地出现在 iPhone 或 Mac 的系统日历中，常见方案往往不理想：

| | ICS 订阅链接 | 商业同步服务 | **calsync** |
| --- | --- | --- | --- |
| **同步延迟** | 数小时至一天 | 分钟级 | **约 1 分钟（增量）** |
| **原生提醒** | 丢失 | 视服务而定 | **完整保留（含单次修改实例）** |
| **数据归属** | 公开 / 秘钥链接 | 经过第三方服务器 | **完全运行在自有设备上** |
| **隐私脱敏与字段策略** | 不支持 | 通常需付费 | **按线路内置支持（含仅忙碌模式）** |
| **费用** | 免费 | 订阅制 | **MIT 开源免费** |

```
Google 日历 ──► calsync（自有设备） ──► iCloud / CalDAV ──► iPhone、Mac……
  唯一数据源          增量同步与安全护栏       原生弹窗提醒
```

## 核心特性

- **原生保留提醒。** 弹窗提醒与标题、地点、时区、重复规则及单次修改实例一同同步，也支持按线路覆写提醒策略（复制、清空或固定提前量）。
- **严格单向，默认安全。** 仅操作由 calsync 创建的 `calsync-*` 日程资源，绝不触碰目标日历中的其他日程；副本在目标端被误改或删除时自动还原；触发大批量删除阈值时暂停并等待确认。
- **低开销增量同步。** 基于 Google `syncToken` 与 CalDAV 变更检测（`sync-collection` / `getctag`），无改动周期仅产生极少请求（每个 Google 账号、源日历、目标日历各 1 次）。
- **可视化界面与写回能力。** 在「概览」查看同步线路、当天日程和每个目标的送达状态，在「日历」逐项对照原件与副本，在「活动」追踪每次改动。按需授予 `--write` 权限后，可直接在界面或命令行新建、编辑、拖拽改期或删除 Google 原日程。
- **灵活路由与字段策略。** 支持多 Google 账号与多 CalDAV 目标（自动识别 iCloud 国际版与中国大陆区，同时支持 Radicale 等标准 CalDAV 服务），支持“仅显示忙碌”脱敏模式、参会人写入备注与时间窗口过滤。
- **面向脚本与 AI Agent。** 操作命令原生支持 `--json` 与 `--dry-run`，配置修改自动校验、备份、留痕且可一键撤销，并提供幂等批量写入命令（见 [Agent 指南](docs/agent-cli.md)）。

## 界面一览

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/calendar.png" alt="日历周视图与送达状态">
      <p><b>日历视图</b> — 可按日、双日、周、双周、月或列表查看日程。点击图层按钮筛选目标日历，切换页面后仍保留选择。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/event.png" alt="日程详情与原日程副本对照">
      <p><b>日程追踪</b> — 查看日程来源与送达去向，并将 Google 原日程与各目标副本逐项对照。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/activity.png" alt="分页活动时间线">
      <p><b>活动记录</b> — 按时间倒序分页呈现同步改动、运行周期、Google 写入记录与配置变更。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/attention.png" alt="授权失效与删除拦截卡片">
      <p><b>异常与确认</b> — 授权失效或触发批量删除拦截时，首页直接呈现处理卡片与明确操作指引。</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/zh/phone.png" width="300" alt="移动端同步地图视图"><br>
  <sub>适配移动端视图，支持浅色 / 深色主题与中英双语界面。</sub>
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
