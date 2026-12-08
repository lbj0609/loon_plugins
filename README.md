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

### Spotify 外部歌词（LRCLIB）

插件：[`plugins/Spotify-External-Lyrics.lpx`](plugins/Spotify-External-Lyrics.lpx)

脚本：[`scripts/spotify-external-lyrics.js`](scripts/spotify-external-lyrics.js)

安装地址：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/Spotify-External-Lyrics.lpx`

工作方式：

1. 拦截 Spotify 的 `color-lyrics/v2/track/{id}` 歌词响应。
2. 通过 Spotify oEmbed 获取歌曲标题和艺人信息。
3. 搜索 LRCLIB，优先选择标题、艺人匹配且包含同步歌词的结果。
4. 将 LRC 时间轴转换为 Spotify 歌词接口使用的逐行同步格式后返回。
5. 外部歌词请求失败、匹配不确定或没有同步歌词时，保留 Spotify 原始歌词响应。

启用要求与说明：

- 在 Loon 中启用插件，并按提示安装 MITM 根证书、开启 HTTPS 解密。
- 需允许解密 `spclient.wg.spotify.com`、`*.spclient.spotify.com` 和 `open.spotify.com`。
- 外部歌词来自 LRCLIB，覆盖率取决于其曲库；当前版本只注入同步歌词，不将纯文本歌词伪装成同步歌词。
- 本插件独立于 Spotify 去广告插件，可与其他 Spotify 插件分别启用；若其他插件也改写同一歌词接口，需避免规则冲突。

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

Spotify 外部歌词插件已提交文件，但尚未在实际 iOS / Loon / Spotify 版本组合上完成端到端验证。LRCLIB 曲库命中率及 Spotify 客户端对响应字段的兼容性需要实机确认。欢迎通过 Issue 提交问题。
