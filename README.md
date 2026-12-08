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

### Spotify 外部歌词（LRCLIB，安全收窄版）

插件：[`plugins/Spotify-External-Lyrics.lpx`](plugins/Spotify-External-Lyrics.lpx)

脚本：[`scripts/spotify-external-lyrics.js`](scripts/spotify-external-lyrics.js)

安装地址：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/Spotify-External-Lyrics.lpx`

本次修订重点是避免再次影响 Spotify 官方歌词：

1. 脚本只处理 Spotify `/color-lyrics/v2/track/{22位ID}?format=json` 请求；其他格式、图片子路径和不匹配的 URL 原样透传。
2. 原始响应必须是可解析的 JSON，且包含 `lyrics` 对象，才会继续查找外部歌词。
3. 外部元数据或 LRCLIB 查询失败、歌词匹配不精确、LRC 解析失败时，均返回 Spotify 原始响应。
4. 仅替换原 JSON 中的 `lyrics` 字段，保留其他顶层字段。
5. 标题和艺人必须同时精确匹配；不再用宽松的部分匹配替换歌词。
6. LRC 解析支持同一行多个时间标签及 `[offset:]`。

启用要求与说明：

- 在 Loon 中启用插件，并按提示安装 MITM 根证书、开启 HTTPS 解密。
- 需允许解密 `spclient.wg.spotify.com`、`*.spclient.spotify.com` 和 `open.spotify.com`。
- 外部歌词来源仍为 LRCLIB；曲库覆盖率取决于其数据。
- 此版本已收窄拦截条件并增加失败回退，但尚未在实际 iOS / Loon / Spotify 组合上完成端到端验证。若官方歌词异常，立即停用此插件并检查 Loon 脚本日志。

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

Spotify 外部歌词脚本已增加严格匹配、异常回退和响应结构保留逻辑，但仍需实机验证。建议先观察官方歌词是否稳定，再确认外部歌词是否能命中；不要在官方歌词未恢复时继续启用。
