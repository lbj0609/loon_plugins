# Rules

此目录用于存放可被 Loon 主配置引用的独立规则集，例如 DOMAIN、DOMAIN-SUFFIX、IP-CIDR 等规则。

DNS 按域名指定解析服务器的配置统一维护在 `plugins/China-DNS.lpx`，使用 Loon 的 `[Host]` 与 `server:` 映射。普通策略规则与 DNS 服务器分流是不同机制。

新增规则集时，请在本目录按用途拆分文件，并记录来源、更新时间和适用范围。
