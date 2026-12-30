# Deployment

Jalankan Lolly pada Kubernetes, satu pelayan, akaun awan, YunoHost atau hos statik. Aplikasi di [lolly.tools](https://lolly.tools/) tidak memerlukan persediaan, jadi jalankan sendiri hanya apabila anda mahukan alamat, sistem reka bentuk atau ruang kerja kongsi anda sendiri.

## Dua perkara yang boleh anda jalankan

- ![Alat Design dalam galeri Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Aplikasi web Lolly](/info/deployment.html)** Fail statik pada mana-mana pelayan web. Kerja kekal dalam pelayar setiap orang.
- ![Halaman Overview dalam konsol Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Aplikasi yang sama dengan pelayan: log masuk, projek kongsi, pustaka jenama, kelulusan dan eksport pelayan.

## Pilih apa yang anda ada

::: cards
- <!--i:eti-hexagon--> **[Kubernetes dan Rancher](/info/work-platform-deployment.html)** Anda memerlukan kluster, PostgreSQL dan pembekal identiti. Anda mendapat Lolly Work daripada Helm chart yang ditandatangani.
- <!--i:eti-monitor--> **[Satu pelayan](/info/work-ready-made-package.html)** Anda memerlukan mesin Linux dengan Docker dan domain. Anda mendapat Lolly Work dengan HTTPS dan log masuk kata laluan.
- <!--i:eti-layers--> **[AWS atau MulgaDC Spinifex](/info/work-aws-compatible.html)** Anda memerlukan akaun yang boleh mencipta pelayan. Anda mendapat Lolly Work pada kluster atau pada satu mesin maya.
- <!--i:eti-globe--> **[UpCloud atau Evroc](/info/work-cloud-deployment.html)** Anda memerlukan akaun dan OpenTofu atau Terraform. Anda mendapat pelayan dan tembok api baharu, sedia untuk Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Anda memerlukan pelayan YunoHost dan satu domain penuh. Anda mendapat Lolly Work dengan log masuk daripada akaun YunoHost anda.
- <!--i:eti-file--> **[Hos statik](/info/deployment.html#build-the-files)** Anda memerlukan mana-mana pelayan web atau CDN. Anda mendapat aplikasi web sahaja, dalam talian atau di belakang tembok api anda.
:::

Untuk aplikasi web sahaja pada kluster, gunakan [Helm chart aplikasi web](/info/build-kubernetes.html). Untuk mengedarkan aplikasi desktop dan mudah alih, mulakan dengan [Lolly pada peranti anda](/info/install.html).

## Cuba Lolly Work dahulu

::: cards
- <!--i:eti-eye--> **[Demo awam](/info/start/what-lolly-work-does-today.html#try-the-demo)** Log masuk sebagai contoh pemasar atau pentadbir dalam pelayar anda.
- <!--i:eti-hexagon--> **[Satu perintah Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Konsol pentadbir pada kluster anda, dengan pengguna contoh dan tanpa pangkalan data.
- <!--i:eti-cpu--> **[Komputer anda sendiri](/info/work-install.html#1-try-it-on-your-computer)** Salinan setempat daripada kod sumber, dengan Node.
:::

## Selepas pemasangan

::: cols
## Konfigurasikan instans

- [Tetapan pertama](/info/work-customer-setup.html)
- [Setiap tetapan](/info/work-configuration.html)
- [Log masuk tunggal dan SCIM](/info/work-enterprise-identity.html)
- [Eksport bertandatangan](/info/work-c2pa.html)
- [Perkhidmatan luar yang boleh dicapai oleh aplikasi](/info/connector-origins.html)

## Pastikan ia terus berjalan

- [Naik taraf, sandaran dan pemulihan](/info/work-operations.html)
- [Metrik dan makluman](/info/work-metrics.html)
- [Papan pemuka penggunaan](/info/work-telemetry.html)
- [CDN di hadapan](/info/work-edge-cdn.html)
- [Log audit](/info/work-audit.html)

## Semak dan bina

- [Ujian yang telah dilalui setiap pakej](/info/work-official-installations.html)
- [Cara bahagiannya bergabung](/info/work-deployment.html)
- [Semak sebelum pengeluaran](/info/work-production-readiness.html)
- [Bina aplikasi sendiri](/info/build-guide.html)
:::
