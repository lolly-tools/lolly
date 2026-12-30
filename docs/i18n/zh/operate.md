# 部署

在 Kubernetes、单台服务器、云账号、YunoHost 或静态主机上运行 Lolly。[lolly.tools](https://lolly.tools/) 上的应用无需任何设置，因此当你想要自己的网址、设计系统或共享工作区时，再来部署。

## 可以运行的两样东西

- ![Lolly 工具库中的 Lolly Design](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly 网页应用](/info/deployment.html)** 可放在任何 Web 服务器上的静态文件。作品留在每个人自己的浏览器中。
- ![Lolly Work 控制台的概览页面](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** 同样的应用，外加一台服务器：登录、共享项目、品牌素材库、审批和服务器导出。

## 按你现有的条件选择

::: cards
- <!--i:eti-hexagon--> **[Kubernetes 和 Rancher](/info/work-platform-deployment.html)** 你需要一个集群、PostgreSQL 和身份提供方。你会通过已签名的 Helm chart 得到 Lolly Work。
- <!--i:eti-monitor--> **[单台服务器](/info/work-ready-made-package.html)** 你需要一台装有 Docker 的 Linux 机器和一个域名。你会得到带 HTTPS 和密码登录的 Lolly Work。
- <!--i:eti-layers--> **[AWS 或 MulgaDC Spinifex](/info/work-aws-compatible.html)** 你需要一个可以创建服务器的账号。你会得到运行在集群或单台虚拟机上的 Lolly Work。
- <!--i:eti-globe--> **[UpCloud 或 Evroc](/info/work-cloud-deployment.html)** 你需要一个账号，以及 OpenTofu 或 Terraform。你会得到新的服务器和防火墙，可直接安装 Lolly Work。
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** 你需要一台 YunoHost 服务器和一个完整的域名。你会得到可用 YunoHost 账号登录的 Lolly Work。
- <!--i:eti-file--> **[静态主机](/info/deployment.html#build-the-files)** 你需要任意 Web 服务器或 CDN。你会得到单独的网页应用，可放在公网或防火墙之后。
:::

如果只想在集群上运行网页应用，请使用[网页应用自己的 chart](/info/build-kubernetes.html)。如果要分发桌面和移动应用，请从[你设备上的 Lolly](/info/install.html) 开始。

## 先试用 Lolly Work

::: cards
- <!--i:eti-eye--> **[公开演示](/info/start/what-lolly-work-does-today.html#try-the-demo)** 在浏览器中以示例营销人员或管理员的身份登录。
- <!--i:eti-hexagon--> **[一条 Helm 命令](/info/work-platform-deployment.html#try-it-with-one-command)** 在你的集群上打开管理控制台，带有示例成员，不需要数据库。
- <!--i:eti-cpu--> **[你自己的电脑](/info/work-install.html#1-try-it-on-your-computer)** 用 Node 从源代码运行本地副本。
:::

## 安装之后

::: cols
## 配置实例

- [初始设置](/info/work-customer-setup.html)
- [全部设置](/info/work-configuration.html)
- [单点登录和 SCIM](/info/work-enterprise-identity.html)
- [带签名的导出](/info/work-c2pa.html)
- [应用可连接的外部服务](/info/connector-origins.html)

## 保持稳定运行

- [升级、备份与恢复](/info/work-operations.html)
- [指标与告警](/info/work-metrics.html)
- [使用情况仪表板](/info/work-telemetry.html)
- [在前面放一个 CDN](/info/work-edge-cdn.html)
- [审计日志](/info/work-audit.html)

## 检查与构建

- [每个软件包通过了哪些检查](/info/work-official-installations.html)
- [各部分如何配合](/info/work-deployment.html)
- [上线前检查](/info/work-production-readiness.html)
- [自行构建应用](/info/build-guide.html)
:::
