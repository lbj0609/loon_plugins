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

### Spotify 外部歌词（暂时停用）

文件：[`plugins/Spotify-External-Lyrics.lpx`](plugins/Spotify-External-Lyrics.lpx)

**当前版本已移除 MITM 和响应脚本规则，插件不再拦截 Spotify 歌词请求。** 这是临时保护措施，因为此前版本可能导致 Spotify 官方歌词请求失败。请在 Loon 中更新插件；如果仍使用旧缓存版本，请先手动停用或删除旧插件。

原脚本：[`scripts/spotify-external-lyrics.js`](scripts/spotify-external-lyrics.js) 仅作为待修复代码保留，当前插件不再调用它。恢复前需要核实 Spotify 请求的实际 URL、查询参数、响应 Content-Type、响应体类型，并在目标 Loon 版本上验证原始响应透传。

## 设计说明

1. 通过 `[Host]` 的 `server:` 实现按域名指定 DNS。
2. 不使用插件级全局 `[General] doh-server` 来冒充按域名分流。
3. 不修改主配置的全局 DNS，不添加代理策略。
4. Apple 域名规则放在通用 `.cn` 规则之前，便于检查和维护。

## 使用

在 Loon 中添加并启用：

`https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/China-DNS.lpx`

Spotify 外部歌词插件当前处于停用状态，不建议安装旧版脚本。

## 注意事项

“所有 Apple 域名”无法由静态域名表绝对穷尽。此插件覆盖 Apple 常见自有根域名及原参考插件中的 Apple 专项主机；部分 Apple 服务可能依赖第三方 CDN 或合作方域名，若需覆盖，应根据 Loon 请求/DNS 日志补充。

将 Apple 域名统一交给阿里 DNS 是按使用者要求设置。不同网络环境下 DNS 返回结果可能不同，建议检查 iCloud 同步、App Store、推送、地图、设备激活等功能。

## 验证状态

Spotify 外部歌词脚本尚未完成实际 iOS / Loon / Spotify 版本组合的端到端验证。临时停用是为了避免继续破坏官方歌词功能；在获得真实请求日志和响应信息前，不会重新启用拦截规则。
