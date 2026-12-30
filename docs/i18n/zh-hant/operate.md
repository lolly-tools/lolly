# 部署

在 Kubernetes、單一伺服器、雲端帳號、YunoHost 或靜態主機上執行 Lolly。[lolly.tools](https://lolly.tools/) 上的應用程式不需要任何設定，只有在你想要自己的網址、設計系統或共用工作區時，才需要部署。

## 可以部署的兩種項目

- ![Lolly 工具庫中的 Lolly Design](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly 網頁應用程式](/info/deployment.html)** 可放在任何網頁伺服器上的靜態檔案。作品留在每個人自己的瀏覽器中。
- ![Lolly Work 主控台的總覽頁面](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** 同一個應用程式，再加上伺服器：登入、共用專案、品牌素材庫、核准與伺服器匯出。

## 從你現有的環境選擇

::: cards
- <!--i:eti-hexagon--> **[Kubernetes 與 Rancher](/info/work-platform-deployment.html)** 需要叢集、PostgreSQL 與身分提供者。你會透過已簽署的 Helm chart 取得 Lolly Work。
- <!--i:eti-monitor--> **[單一伺服器](/info/work-ready-made-package.html)** 需要一部裝有 Docker 的 Linux 主機與一個網域。你會取得具備 HTTPS 與密碼登入的 Lolly Work。
- <!--i:eti-layers--> **[AWS 或 MulgaDC Spinifex](/info/work-aws-compatible.html)** 需要可以建立伺服器的帳號。你會取得在叢集或單一虛擬機器上執行的 Lolly Work。
- <!--i:eti-globe--> **[UpCloud 或 Evroc](/info/work-cloud-deployment.html)** 需要帳號，以及 OpenTofu 或 Terraform。你會取得新的伺服器與防火牆，可直接安裝 Lolly Work。
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** 需要 YunoHost 伺服器與一個完整的網域。你會取得以 YunoHost 帳號登入的 Lolly Work。
- <!--i:eti-file--> **[靜態主機](/info/deployment.html#build-the-files)** 需要任何網頁伺服器或 CDN。你會取得單獨的網頁應用程式，可以公開上線，也可以放在防火牆內。
:::

若只要在叢集上執行網頁應用程式，請使用[網頁應用程式自己的 chart](/info/build-kubernetes.html)。若要發放桌面與行動應用程式，請從[在你的裝置上使用 Lolly](/info/install.html) 開始。

## 先試用 Lolly Work

::: cards
- <!--i:eti-eye--> **[公開示範](/info/start/what-lolly-work-does-today.html#try-the-demo)** 在瀏覽器中以範例行銷人員或管理員的身分登入。
- <!--i:eti-hexagon--> **[一行 Helm 指令](/info/work-platform-deployment.html#try-it-with-one-command)** 在你的叢集上開啟管理主控台，內含範例成員，不需要資料庫。
- <!--i:eti-cpu--> **[你自己的電腦](/info/work-install.html#1-try-it-on-your-computer)** 使用 Node，從原始碼執行本機副本。
:::

## 安裝之後

::: cols
## 設定執行個體

- [初始設定](/info/work-customer-setup.html)
- [所有設定](/info/work-configuration.html)
- [單一登入與 SCIM](/info/work-enterprise-identity.html)
- [已簽署的匯出](/info/work-c2pa.html)
- [應用程式可以連線的外部服務](/info/connector-origins.html)

## 持續運作

- [升級、備份與復原](/info/work-operations.html)
- [指標與警示](/info/work-metrics.html)
- [使用情況儀表板](/info/work-telemetry.html)
- [在前面加上 CDN](/info/work-edge-cdn.html)
- [稽核記錄](/info/work-audit.html)

## 檢查與建置

- [各個套件通過了哪些測試](/info/work-official-installations.html)
- [各部分如何組成](/info/work-deployment.html)
- [上線前檢查](/info/work-production-readiness.html)
- [自行建置應用程式](/info/build-guide.html)
:::
