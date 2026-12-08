# loon_plugins

用于维护 Loon DNS 插件与独立规则集。

## 目录结构

- `plugins/`：Loon 插件（`.lpx`）。
- `scripts/`：插件引用的 JavaScript 脚本。
- `rules/`：可独立引用的规则集。

## 当前插件

### 国内及 Apple 域名阿里 DNS

文件：[`plugins/China-DNS.lpx`](plugins/China-DNS.lpx)

统一使用阿里公共 DNS over HTTPS：

`https://223.5.5.5/dns-query`

插件将以下域名交由阿里 DoH 解析：

- Apple 生态：Apple、iCloud、App Store、iTunes、Apple CDN、Apple 地图等常见 Apple 自有域名族。
- 中国大陆服务：字节跳动、抖音、哔哩哔哩、阿里系、腾讯系、京东、拼多多、美团、小红书、百度、银行支付、航旅及运营商等。
- `.cn` 顶级域名。

### Spotify 外部歌词（网易云优先，QQ 音乐兜底）

插件：[`plugins/Spotify-External-Lyrics.lpx`](plugins/Spotify-External-Lyrics.lpx)

脚本：[`scripts/spotify-external-lyrics.js`](scripts/spotify-external-lyrics.js)

安装地址：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/Spotify-External-Lyrics.lpx`

歌词来源顺序：

1. **网易云音乐**：先按 Spotify 曲名和艺人搜索歌曲，要求曲名、艺人严格匹配，并且必须取得有效同步 LRC 歌词。
2. **QQ 音乐**：网易云搜索无精确匹配、无同步歌词或请求失败时，自动尝试 QQ 音乐；同样要求曲名和艺人严格匹配。
3. **Spotify 官方歌词**：两个来源都失败或无法确认匹配时，完整保留 Spotify 原始响应，不用不确定的外部歌词覆盖。

安全与兼容性：

- 仅匹配 Spotify `/color-lyrics/v2/track/{22位ID}` 精确路径，不再依赖 `format=json` 查询参数的位置或存在形式；脚本仍要求响应体是包含 `lyrics` 对象的有效 JSON，因此不会处理图片或其他非歌词响应。
- 修正 Spotify oEmbed 元数据误用 `author_name` 的问题。oEmbed 只用于取得曲名；艺人信息另从 Spotify 曲目嵌入页提取。若无法可靠提取艺人，脚本安全回退官方歌词。
- 仅替换原始 JSON 的 `lyrics` 对象，保留响应中的其他字段。
- 支持 LRC 多时间标签及 `[offset:]`。
- 脚本触发后会在 Loon 日志中输出捕获的歌词请求，并记录当前来源、匹配和回退原因；不会通过通知弹窗打扰播放。
- 外部接口依赖网易云音乐、QQ 音乐当前可访问性；接口可能调整或限流。

启用要求与验证：

- 在 Loon 中更新插件，并按提示安装 MITM 根证书、开启 HTTPS 解密。
- 需允许解密 `spclient.wg.spotify.com`、`*.spclient.spotify.com` 和 `open.spotify.com`。
- 本次完成了代码和 GitHub 文件更新，但尚未在真实 iOS / Loon / Spotify 环境完成端到端验证。请先更新插件后测试：确认官方歌词仍显示，再观察是否命中网易云或 QQ 音乐。
- 如果官方歌词再次异常，立即停用插件；不要通过扩大拦截范围来排查。

## 设计说明

1. 通过 `[Host]` 的 `server:` 实现按域名指定 DNS。
2. 不使用插件级全局 `[General] doh-server` 来冒充按域名分流。
3. 不修改主配置的全局 DNS，不添加代理策略。
4. Apple 域名规则放在通用 `.cn` 规则之前，便于检查和维护。

## 使用

在 Loon 中添加并启用：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/China-DNS.lpx`

Spotify 外部歌词插件：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/Spotify-External-Lyrics.lpx`

## 注意事项

“所有 Apple 域名”无法由静态域名表绝对穷尽。此插件覆盖 Apple 常见自有根域名及原参考插件中的 Apple 专项主机；部分 Apple 服务可能依赖第三方 CDN 或合作方域名，若需覆盖，应根据 Loon 请求/DNS 日志补充。

将 Apple 域名统一交给阿里 DNS 是按使用者要求设置。不同网络环境下 DNS 返回结果可能不同，建议检查 iCloud 同步、App Store、推送、地图、设备激活等功能。

## 验证状态

Spotify 外部歌词已切换为网易云优先、QQ 音乐兜底，并保留失败回退机制。代码更新不等于实机验证；需要在 Loon 中检查脚本日志及实际歌词显示。

**Spotify 外部歌词安全处理说明：** 脚本只有在成功解析 Spotify 歌词 JSON、并取得可用的网易云或 QQ 同步歌词后才会替换 `lyrics` 字段。若响应正文无法解码/解析、外部接口失败或脚本异常，使用 Loon 的空响应修改对象透传原始响应，不会把解码失败的正文重新写回，以避免影响 Spotify 官方歌词。
