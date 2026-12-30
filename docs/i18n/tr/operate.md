# Dağıtım

Lolly'yi Kubernetes'te, tek bir sunucuda, bir bulut hesabında, YunoHost'ta veya statik bir sunucuda çalıştır. [lolly.tools](https://lolly.tools/) adresindeki uygulama kurulum istemez. Kendi adresini, tasarım sistemini veya ortak çalışma alanını istediğinde kendin kur.

## Çalıştırabileceğin iki şey

- ![Lolly galerisinde Design aracı](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly web uygulaması](/info/deployment.html)** Herhangi bir web sunucusunda duran statik dosyalar. İşler herkesin kendi tarayıcısında kalır.
- ![Lolly Work konsolunun Genel bakış sayfası](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Aynı uygulama, bu kez bir sunucuyla: oturum açma, paylaşılan projeler, marka kitaplığı, onaylar ve sunucuda dışa aktarma.

## Elindekine göre seç

::: cards
- <!--i:eti-hexagon--> **[Kubernetes ve Rancher](/info/work-platform-deployment.html)** Bir küme, PostgreSQL ve bir kimlik sağlayıcısı gerekir. Lolly Work'ü imzalı bir Helm chart'ından kurarsın.
- <!--i:eti-monitor--> **[Tek sunucu](/info/work-ready-made-package.html)** Docker kurulu bir Linux makinesi ve bir alan adı gerekir. HTTPS ve parolayla oturum açma özellikli Lolly Work elde edersin.
- <!--i:eti-layers--> **[AWS veya MulgaDC Spinifex](/info/work-aws-compatible.html)** Sunucu oluşturabilen bir hesap gerekir. Lolly Work'ü bir kümede veya tek bir sanal makinede çalıştırırsın.
- <!--i:eti-globe--> **[UpCloud veya Evroc](/info/work-cloud-deployment.html)** Bir hesap ve OpenTofu veya Terraform gerekir. Lolly Work'e hazır yeni bir sunucu ve güvenlik duvarı elde edersin.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Bir YunoHost sunucusu ve yalnızca buna ayrılmış bir alan adı gerekir. Lolly Work'te YunoHost hesaplarınla oturum açarsın.
- <!--i:eti-file--> **[Statik sunucu](/info/deployment.html#build-the-files)** Herhangi bir web sunucusu veya CDN gerekir. Yalnızca web uygulamasını, internette veya güvenlik duvarının arkasında çalıştırırsın.
:::

Bir kümede yalnızca web uygulamasını çalıştırmak için [web uygulamasının kendi chart'ını](/info/build-kubernetes.html) kullan. Masaüstü ve mobil uygulamaları dağıtmak için [Cihazında Lolly](/info/install.html) sayfasından başla.

## Önce Lolly Work'ü dene

::: cards
- <!--i:eti-eye--> **[Herkese açık demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Tarayıcında örnek bir pazarlamacı veya yönetici olarak oturum aç.
- <!--i:eti-hexagon--> **[Tek bir Helm komutu](/info/work-platform-deployment.html#try-it-with-one-command)** Kendi kümende, örnek kişilerle ve veritabanı olmadan yönetim konsolu.
- <!--i:eti-cpu--> **[Kendi bilgisayarın](/info/work-install.html#1-try-it-on-your-computer)** Node ile kaynak koddan çalışan yerel bir kopya.
:::

## Kurulumdan sonra

::: cols
## Örneği yapılandır

- [İlk ayarlar](/info/work-customer-setup.html)
- [Bütün ayarlar](/info/work-configuration.html)
- [Çoklu oturum açma ve SCIM](/info/work-enterprise-identity.html)
- [İmzalı dışa aktarımlar](/info/work-c2pa.html)
- [Uygulamanın erişebileceği dış hizmetler](/info/connector-origins.html)

## Çalışır durumda tut

- [Yükseltme, yedekleme ve kurtarma](/info/work-operations.html)
- [Metrikler ve uyarılar](/info/work-metrics.html)
- [Kullanım panoları](/info/work-telemetry.html)
- [Önüne bir CDN koy](/info/work-edge-cdn.html)
- [Denetim günlüğü](/info/work-audit.html)

## Kontrol et ve derle

- [Her paketin geçtiği denetimler](/info/work-official-installations.html)
- [Parçalar nasıl bir araya gelir](/info/work-deployment.html)
- [Canlıya almadan önce kontrol et](/info/work-production-readiness.html)
- [Uygulamaları kendin derle](/info/build-guide.html)
:::
