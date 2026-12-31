# dsh-lan-qq-bridge

给 DSH Web 界面开一个**局域网入口**，连接**官方 QQ 机器人**后：在手机 QQ 给机器人发任意消息，它都会把入口回复给你。

> 1.3.0：登录门禁不再使用单独的门禁页。插件在 DSH 自己的 index/启动屏上，把应用挂载暂停在真实 DSH 加载界面（HARNESS + Loading plugins… + 加载箭头），把登录表单直接追加到该启动屏卡片里；验证通过后在同一页面继续加载，不跳转。门禁颜色直接跟随 DSH 自己的主题选择（light/dark/system）和 DSH 的 data-ds-dark-theme，不再用独立的 prefers-color-scheme 判断。此前的“记住密码 / 自动登录 / 登录设备”保留。
>
> 1.2.0：登录页增加“记住密码”和“自动登录”。“记住密码”把凭据保存在当前浏览器 localStorage，下次显示门禁页时回填（仍为点状密码）；“自动登录”写入长期设备 Cookie，并生成一条可在“开放网络设置 → 登录的设备”里查看/取消的设备记录。取消设备后刷新会回到登录页，仍保留记住的密码；自动登录被取消时，密码框右侧变为叉号，点击叉号清空密码并删除本地记住的密码。公网/局域网/本机共用这套设备记录。
>
> 1.1.1：门禁页的灰色/浅色配色严格跟随系统 prefers-color-scheme（另声明 color-scheme: light dark），不是固定浅色。公网门禁已验证：无门禁 Cookie 只返回基础加载页，错误密码返回 401，有效门禁 Cookie 才返回 303 进入 DSH。
>
> 1.1.0：开放网络设置新增局域网/公网/本机三个访问锁和“全部上锁”。受锁入口先显示 DSH 原样的基础加载页（HARNESS + 加载箭头 + 灰色背景），在加载页内输入用户名和密码，密码为点状并带灰色眼睛按钮；验证在本机服务端完成，通过后才放行完整 DSH。公网不再用浏览器 Basic Auth 弹窗。页面/接口不回显用户名和密码。
>
> 1.0.8：DSH 重启后自动尝试向上次 QQ 会话目标发送“已重启 + 公网/局域网入口”主动消息；公网仍自动启动。QQ 支持指令：重新获取公网地址、开启公网地址、关闭公网地址、取消。消息前会检测公网是否有效；无效则先发“正在部署公网地址，请稍候，发送取消可取消”，再自动部署。部署中发送取消会停止并仅回局域网。
>
> 1.0.7：在 QQ 里给机器人发「重新获取公网地址」会自动重新加载公网地址，并在回复里提醒这个命令；回复文字也会提醒以后地址失效可以这样发。
>
> 1.0.6：公网隧道每 30 秒健康检查；地址失效（localhost.run 断开/404/5xx）会自动重新获取；QQ 回复前也会先验证当前公网地址。设置页新增“重新获取公网地址”按钮。拿不到时 QQ 文案会写“当前公网地址未获取，请在设置里点重新获取”。
>
> 1.0.5：QQ 收到消息时如果公网隧道还在启动/失败回退，回复前会等待公网入口就绪（最多 45 秒），避免只回局域网地址；仍拿不到才只回局域网。
>
> 1.0.4：Cloudflare quick tunnel 可能返回 429；备用 localhost.run 的 SSH 远程转发改用 `127.0.0.1:端口`（该服务已无法解析 `localhost`，会返回 502）。

> 1.0.1：当 DSH 的 `webserver.host` 配成 `0.0.0.0` 时，代理的上游连接与 `Host` 头改用 `127.0.0.1:端口`。否则 index 页面能打开，但 API/WebSocket 会被 DSH 的 Host 围栏拒绝，页面一直显示 Reconnecting。
>
> 1.0.2：设置页的 JSON 响应不再写 `Content-Length`，绕开 DSH 0.2.0-rc.2 在 `compression:gzip` 下小于 1024 字节响应挂起的问题；「设置 → 开放网络设置」不再一直显示“正在读取局域网入口…”。
>
> 1.0.3：主按钮不再用 `--dsw-alias-brand-primary`（暗色主题下是近白色，白字会看不见），改用固定的蓝色 `--dsw-static-blue-600`。

## 功能

- 设置 → **开放网络设置**：显示可复制的完整链接（`http://<局域网 IP>:<端口>/?token=<Token>`），也能单独复制 Token。
- 局域网入口由插件起一个小反向代理：监听手机的局域网 IPv4，转发到 DSH 自己的回环监听地址。真正的登录仍是 DSH 自带的「启动令牌换签名 Cookie」，本插件的 Token 只用于放行首次入口访问。
- **QQ 官方机器人对话即回**：填写 AppID / AppSecret 并连接后，插件通过官方 WebSocket 网关订阅 `GROUP_AND_C2C_EVENT`（单聊消息 + 群 @ 消息）。收到任意消息就用 `msg_id` **被动回复**当前入口（含地址和 Token）。
- 机器人回复文字里如果含网址被平台拦截，会自动去掉完整网址再回一次（只发主机 + Token，用户手动加 `http` 协议即可）。

> 官方主动消息目前仍有周期/召回数量限制，且用户可以在 QQ 客户端关闭“允许主动发送”；启动通知会尽力发给上次会话目标，失败不会阻塞被动回复。参考：[消息收发概述](https://bot.q.qq.com/wiki/develop/api-v2/server-inter/message/overview.html)。

## 使用

1. 打开 DSH Web 的「设置 → 开放网络设置」，确认手机已连 Wi-Fi，可复制链接或 Token。
2. 在 QQ 开放平台创建机器人，拿到 **AppID / AppSecret**；在平台为机器人开启 **WebSocket 事件订阅**，并订阅单聊消息 / 群 @ 消息（本插件使用的 intents 是 `1 << 25`）。
3. 把 AppID、AppSecret 填入本页，点「保存并连接」。页面显示「QQ 网关：已连接」。
4. 在手机 QQ 给机器人发送任意内容，机器人会把当前局域网入口回复给你。
5. 若回复因包含网址失败，到 QQ 开放平台「开发设置 → 消息URL配置」放行；插件也会自动改用不含完整网址的文案重试一次。

## 存储与安全

- 状态文件：`~/.dsh/dsh-lan-qq-bridge.json`（Token、端口、QQ 配置、最近收发状态）。
- AppSecret：写入 DSH 凭据，键为 `DSH_LAN_QQ_APP_SECRET`；没有凭据服务时才回退到上述私有 JSON。
- 局域网代理端口固定从 `42520` 开始找空端口（最多 20 个）。
- `/dsh-lan/*` 配置接口要求 **DSH 的签名浏览器 Cookie**（通过 `connection.requestRejection` 校验），所以局域网里没有登录态的人既读不到 Token，也改不了 QQ 配置。
- 这是明文 HTTP：只建议在可信的家庭 Wi-Fi 使用；公共网络请停用本插件。
- QQ 接口优先走当前官方域名 `api.bot.qq.com`，失败时回退旧的 `api.sgroup.qq.com`；取 token 时也尝试 `bots.qq.com`。

## 与 DSH 0.2.0-rc.2 / 0.2.2-rc.1 的差异

已对照官方 npm 包源码 / README：

| 能力 | 0.2.0-rc.2 | 0.2.2-rc.1 | 本插件做法 |
|---|---|---|---|
| 设置页扩展 | `settings.section`（id + order + label） | 相同 | 注册 `dsh-lan-qq` |
| Host 路由 | `webServer.register({kind,path,handler})` | 相同 | 四个 exact 路由 |
| 启动令牌 | `connection.authenticatedUrl(baseUrl)` | 相同 | 用回环地址取 launch token |
| 浏览器认证 | `connection.requestRejection` / `admit` | 相同 | 配置接口强制校验 Cookie |
| Web 监听信息 | `webServer.host / port`，没有 `getOrigin()` | 多了 `getOrigin()` | 只用 host/port |
| 明文监听 | `--host` 支持具体本机 IP，拒绝 `0.0.0.0` | 相同 | 不自改 DSH 监听，只起代理 |

## 验证状态

在当前 **0.2.2-rc.1** 实例上已实际验证：

- 两个 bundle 安装并激活；`/dsh-lan/state` 返回局域网地址、端口 42520、Token。
- 正确 Token：`/?token=...` → `303` 写入 Cookie → 之后 `/` 返回 `200`；错误 Token 返回 `401`。
- 无登录 Cookie 访问 `/dsh-lan/*` 返回 `401`，带 Cookie 返回 `200`。
- 经代理的 WebSocket 握手（`/api/remote.mux`）返回 `101 Switching Protocols`。
- 设置页组件用 React 测试渲染器渲染检查通过（网关已连接/最近消息/最近回复等状态均显示）。
- QQ token 接口 `api.bot.qq.com` 与 `bots.qq.com` 均可访问，错误响应（HTTP 200 + `code`）能被识别。

**0.2.0-rc.2**：已在独立 `DSH_HOME` 的 DSH 0.2.0-rc.2 临时实例上实机启动验证：插件加载、设置页“开放网络设置”入口、`/dsh-lan/state`、`/dsh-lan/public` 以及公网隧道启动（Cloudflare 429 时自动回退 localhost.run）均可用；页面无脚本错误。

**未验证**：真实 QQ 机器人的 WebSocket 登录、事件接收与被动回复（需要真实 AppID/AppSecret 及已开通事件订阅）。

## 互联网访问（公网入口 + 用户名密码认证）

设置 → **开放网络设置** 里新增了“互联网访问（Cloudflare 临时隧道）”：

- **启用公网访问**：插件启动一个只监听 `127.0.0.1` 的公网认证代理，再用随插件打包的 `cloudflared-linux-arm64` 启动 Cloudflare quick tunnel。
- 如果当前网络无法使用 Cloudflare quick tunnel（例如返回 429），插件会自动退到系统 `ssh` 的 `localhost.run` 临时隧道（链接每次变化；是备用方案）。
- **访问锁和登录**：
  - 设置页可以单独锁局域网、公网、本机入口，也可以点“全部上锁”。
  - 受锁入口先显示 DSH 的基础加载页（灰色背景、HARNESS、小加载箭头），输入用户名和密码后才继续加载完整 DSH。
  - 密码输入框为点状并带灰色眼睛按钮；点击可显示/隐藏密码；浅色模式颜色翻转。
  - 校验在手机上的插件服务端完成；页面、接口和 URL 不返回用户名、密码或哈希，登录后写 HttpOnly Cookie。
  - 本机锁通过包住 DSH 自身的请求准入检查实现；代理内部请求带签名头，不受本机锁影响。
  - 密码只保存 scrypt 哈希与盐，不保存明文。
  - 登录设备用即时生成、可撤销的设备 Cookie；设置页可查看 UA、最近时间、IP 和是否自动登录，可逐个“取消登录设备”。
  - 勾选“记住密码”会把账号密码保存在当前浏览器的 localStorage 以便下次回填；这是为了记住密码的便利取舍，不勾选不会保存。点密码框右侧的叉号会清空密码框并删除这份本地记录。
- 公网链接显示在设置页，并带“复制公网链接 / 复制公网 Token”；QQ 机器人的被动回复也会同时带公网与局域网入口。
- **依赖随插件打包**：
  - `vendor/cloudflared-linux-arm64` 是随插件仓库/包安装的 cloudflared 二进制（ARM64，约 36 MB）。
  - `vendor/CLOUDFLARED_LICENSE` 保留其许可证。
  - 备用隧道的 `ssh` 是系统自带命令，不额外安装 npm 包。
- 使用前先在设置页设置登录用户名和密码，再开启需要的访问锁；启用公网后点“保存并启动公网”。
- 公网代理和隧道会在插件卸载/停用时关闭；关闭“启用公网访问”后公网入口立即失效。
- 安全提示：这是把 DSH 暴露到公网；请使用强密码。Cloudflare quick tunnel 无 uptime 保证，公网地址会变；60 分钟左右的备用 localhost.run 链接也会变。
