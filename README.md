# loon_plugins

Loon 插件与独立规则集配置仓库，当前主要维护按域名指定 DNS 解析服务器的插件。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| [`plugins/China-DNS.lpx`](plugins/China-DNS.lpx) | 国内常见服务及 Apple 生态域名的 DNS 指定规则 |
| [`rules/README.md`](rules/README.md) | 独立规则集目录说明；规则文件可按用途后续添加 |

## 当前插件

### 国内及 Apple 域名阿里 DNS

[查看插件配置](plugins/China-DNS.lpx)

将配置中列出的域名交由阿里公共 DNS over HTTPS 解析：

```
https://223.5.5.5/dns-query
```

**覆盖范围**

- **Apple 生态**：Apple、iCloud、App Store、iTunes、Apple CDN、CloudKit、Apple 地图等相关域名。
- **中国大陆常见服务**：字节跳动 / 抖音、哔哩哔哩、阿里系、腾讯 / 微信 / QQ、京东、拼多多、美团、小红书、百度、网易、银行支付、航旅出行、手机厂商及其他常见平台。
- **`.cn` 域名**：通过通配规则统一指定阿里 DNS。

以上为规则覆盖类别，并不代表穷尽所有相关服务域名。

## DNS 处理逻辑

- 通过 Loon 的 `[Host]` 区段和 `server:` 映射，为命中的域名指定阿里 DoH。
- 未命中插件规则的域名不在此插件中指定 DNS，继续使用 Loon 主配置的默认 DNS。
- 插件不设置全局 `doh-server`，也不修改主配置的全局 DNS 或代理策略。
- Apple 专项域名规则列在通用 `.cn` 规则之前，便于阅读和维护。

## 安装

在 Loon 中添加以下插件链接并启用：

```
https://raw.githubusercontent.com/lbj0609/loon_plugins/main/plugins/China-DNS.lpx
```

也可以在仓库中打开 [China-DNS.lpx](plugins/China-DNS.lpx) 查看完整配置。

## 使用说明与限制

1. **域名覆盖并非绝对完整。** Apple 及各平台可能使用第三方 CDN、合作方域名或新增域名；静态规则无法保证覆盖所有请求。
2. **`.cn` 规则范围较广。** 所有匹配该顶级域名的请求都会使用阿里 DoH，不限于特定国内平台。
3. **DNS 解析结果因网络环境而异。** 指定 DNS 服务器不保证所有网络下都获得最优解析结果。
4. **建议按需验证。** 启用后可结合 Loon 的 DNS / 请求日志，检查 iCloud、App Store、推送、地图及常用国内应用；发现遗漏时再补充对应域名。

## 维护约定

- 新增或调整域名时，优先使用明确归属的注册域名，避免无依据地扩大第三方 CDN 匹配范围。
- 保持 Apple 专项规则与通用 `.cn` 规则分区清晰。
- 独立策略规则放在 `rules/`，DNS 服务器映射统一维护在插件的 `[Host]` 区段。
