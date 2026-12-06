<div align="center">

<img src="docs/images/logo.svg" width="76" height="76" alt="">

# calsync

**自己部署的单向日历同步。**<br>
把 Google 日历同步到 iCloud 或任意 CalDAV 日历，提醒一个不落。

[![CI](https://github.com/Aryous/calsync/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryous/calsync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776ab.svg)](pyproject.toml)

[English](README.md) · **简体中文**

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/zh/map-dark.png">
  <img src="docs/images/zh/map.png" width="900" alt="calsync 网页界面：左边是 Google 日历，右边是 iCloud 日历，中间每条线代表一条同步线路">
</picture>

</div>

<br>

calsync 让一个 CalDAV 日历（iCloud、iCloud 中国大陆、Radicale 等）持续跟随一个
Google 日历：日程、重复规则、单次修改和提醒都会同步过去，而它自己没创建过的日程一律不碰。
它运行在你自己的电脑上，没有变化时每分钟只花几个请求，并带有网页界面、可脚本化的命令行和推送通知。

```
Google 日历 ──► calsync（你的电脑） ──► iCloud / 任意 CalDAV ──► iPhone、Mac……
  在这里写          增量、安全               在这里看
```

## 亮点

- **提醒能响。** 提醒是一等数据：每个副本都和 Google 原日程同时提醒，重复日程里单独改过的那一次也一样。
- **安全优先。** 只改自己创建的日程；一次要删很多副本时先拦下来，等你确认；源数据读不全时保留上一份完好的副本。
- **严格单向。** 在目标日历上被改动或删除的副本，下次检查时会被改回，Google 日历始终是唯一的来源。
- **每条日程都看得见。** 网页界面把同步线路画成一张地图，日历有六种视图并标出每条日程的送达状态，所有改动都有记录。
- **能写回 Google。** 在网页或命令行里新建、修改（填表或直接拖动）、删除 Google 里的原日程。
- **适合脚本和 AI Agent。** 每个命令都支持 `--json`；配置改动会校验、备份、记录，并且可以撤销（见 [Agent 指南](docs/agent-cli.md)，英文）。
- **隐私。** 自己部署，凭据存在 macOS 钥匙串，网页不从互联网加载任何东西。

## 界面一览

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/calendar.png" alt="日历的周视图">
      <p><b>日历</b>：日、两天、周、两周、月和列表视图，每个目标日历一层，每条日程都标着送达状态。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/event.png" alt="日程详情">
      <p><b>每条日程都能追溯</b>：从哪来、送到了哪、Google 原日程和每个副本逐项对照。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/zh/activity.png" alt="活动记录">
      <p><b>活动</b>：calsync 改了什么、每次同步、你的配置改动，按时间倒序分页显示。</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zh/attention.png" alt="授权失效和被拦下的删除">
      <p><b>需要你的时候</b>：授权失效、删除被拦下，都会变成一张卡片，说清楚发生了什么、该做什么。</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/zh/phone.png" width="300" alt="手机上的同步地图"><br>
  <sub>手机优先，支持浅色和深色，中文和英文。</sub>
</p>

> **状态：** 还年轻，但功能完整、测试充分。同步引擎、命令行、带推送通知的后台服务、launchd
> 服务和网页界面都已完成，由 2,200 多个测试覆盖。接下来的计划见[路线图](docs/ROADMAP.md)（英文）。

---

## 快速开始

需要 Python 3.12+ 和 [uv](https://docs.astral.sh/uv/)。大约 15 分钟，大部分时间花在 Google 控制台上。

### 1. 安装

```sh
uv tool install git+https://github.com/Aryous/calsync
calsync --version
```

### 2. 创建 Google OAuth 客户端（只需一次）

calsync 用你自己的 Google Cloud OAuth 客户端读取日历：

1. 打开 [Google Cloud 控制台](https://console.cloud.google.com/)，新建项目，启用 **Google Calendar API**。
2. 配置 **OAuth 同意屏幕**（External），把自己加进去，然后**发布为“正式版”（In production）**。
   停留在“测试”（Testing）状态时，Google 会在 7 天后让授权失效，同步就会停下。
3. 创建凭据 → **OAuth 客户端 ID** → 应用类型选 **桌面应用**，下载 JSON 文件。
4. 放到 calsync 会找的位置：

   ```sh
   mkdir -p ~/.config/calsync
   cp ~/Downloads/client_secret_*.json ~/.config/calsync/google-client.json
   chmod 600 ~/.config/calsync/google-client.json
   ```

个人使用不需要 Google 审核，登录时会看到“未经验证的应用”提示，选择“高级 → 继续”即可。
`calsync auth <账号>` 默认只申请日历的只读权限。如果要在 calsync 里新建、修改、删除日程（网页上的“修改”和“新建日程”，以及
`calsync event …`），运行一次 `calsync auth <账号> --write` 授予写入权限。

### 3. 创建 iCloud App 专用密码

Apple 的 CalDAV 不支持 OAuth。打开 [account.apple.com](https://account.apple.com) → *登录与安全* →
*App 专用密码*，新建一个，取名 `calsync`。

### 4. 写配置文件

`~/.config/calsync/config.toml`：

```toml
[google]
client_secret_file = "~/.config/calsync/google-client.json"

[accounts.me-google]
provider = "google"
credential = { backend = "keychain", ref = "calsync/me-google" }

[accounts.me-icloud]
provider = "caldav"
server_url = "icloud"              # 自动识别国际版或中国大陆
username = "you@icloud.com"        # 你的 Apple ID
credential = { backend = "keychain", ref = "calsync/me-icloud" }

[[rules]]
name = "life"
source = { account = "me-google", calendar = "Life" }        # 日历名称或 ID
target = { account = "me-icloud", calendar = "Life", create_if_missing = true }
```

```sh
calsync config check
```

也可以用命令行生成配置：`calsync account add` 和 `calsync rule add` 会写入同样的内容。

### 5. 登录

```sh
calsync auth me-google     # 打开浏览器登录 Google
calsync auth me-icloud     # 输入 App 专用密码
```

两个命令都会先验证凭据再保存；验证失败时保留原来的凭据。

### 6. 先看，再同步

```sh
calsync calendars me-google    # Google 日历的 ID、名称和你的权限
calsync calendars me-icloud    # iCloud 日历
calsync run --dry-run          # 只打印会新建、更新、删除什么
calsync run                    # 同步一次
```

### 7. 让它一直运行

```sh
calsync daemon                 # 立刻同步一次，之后每分钟一次，直到 Ctrl-C
calsync service install        # macOS：作为 launchd 服务，登录时自动启动
calsync service status         # 是否安装、是否在运行
```

## 打开网页界面

后台服务默认在 `127.0.0.1:8766` 提供网页界面（只有本机能访问）。浏览器第一次打开时需要配对：

```sh
calsync web pair               # 打印配对链接
```

打开链接即可。**拿到链接的人都能看到你的同步状态和日程标题**，请像密码一样保管；泄露了就运行
`calsync web reset-key`。网页默认中文，页脚可以切换英文，并跟随系统的浅色或深色模式。
需要输入密码的步骤（登录 Google、App 专用密码）不会在网页里完成，网页会给出要在终端运行的命令。

在手机上访问、反向代理等设置见英文文档的 [Web UI](README.md#web-ui) 一节。

## 常用命令

```sh
calsync status                 # 每条线路的状态，以及需要你处理的事
calsync events --from 2026-11-03 --to 2026-11-05   # 按天列出日程和送达情况
calsync upcoming --hours 48    # 即将开始的日程是否已送达
calsync blocked                # 被删除保护拦下的删除
calsync approve …              # 确认放行被拦下的删除
calsync trigger --wait         # 立刻同步并等结果
calsync config history         # 配置改动记录（calsync config undo 撤销）
```

每个命令都支持 `--json`。完整的命令说明见英文文档的 [Command line](README.md#command-line)。

## 安全保证

- **只碰自己的日程。** calsync 只读写、删除自己命名的日程资源；目标日历里你或其他应用创建的日程永远不碰。
- **删除要有证据。** 只有源日程确实不存在了，才会删除对应副本。
- **大批量删除先拦下。** 一次要删的副本超过比例时整批拦下，等你在网页或命令行确认后，只删确认过的那一批。
- **本地状态只是缓存。** 删掉状态目录，下一次同步会从两端重新对齐，不会产生重复日程。

更多细节见英文文档的 [Safety guarantees](README.md#safety-guarantees) 和
[Privacy and security](README.md#privacy-and-security)。

## 完整文档

英文 [README](README.md) 是完整的参考文档，包括：

- [工作原理](README.md#how-it-works) 和 [calsync 写进日历的内容](README.md#what-calsync-writes-into-your-calendars)
- [配置](README.md#configuration)：账号、线路、提醒和字段策略、时间窗口
- [后台服务](README.md#running-as-a-daemon) 和 [推送通知](README.md#notifications)（Bark、Webhook）
- [已知限制](README.md#known-limitations) 和 [故障排查](README.md#troubleshooting)

## 开发

```sh
git clone https://github.com/Aryous/calsync && cd calsync
uv sync
uv run pytest                 # 单元测试 + 端到端测试（会启动本地 Radicale）
uv run ruff check src tests && uv run ruff format --check src tests && uv run pyright
```

贡献者和 AI Agent 请先读 [AGENTS.md](AGENTS.md) 和 [CONTRIBUTING.md](CONTRIBUTING.md)。测试数据都是虚构的，请不要提交真实的日历内容或凭据。

## 许可证

MIT © 2026 Aryous，见 [LICENSE](LICENSE)。随附的第三方库和字体保留各自的许可证，见
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
