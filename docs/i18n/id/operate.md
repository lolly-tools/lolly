# Deployment

Jalankan Lolly di Kubernetes, satu server, akun cloud, YunoHost atau host statis. Aplikasi di [lolly.tools](https://lolly.tools/) tidak perlu disiapkan, jadi lakukan deployment jika Anda menginginkan alamat, sistem desain atau ruang kerja bersama milik sendiri.

## Dua hal yang bisa Anda jalankan

- ![Alat Design di galeri Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Aplikasi web Lolly](/info/deployment.html)** File statis di server web apa pun. Pekerjaan tetap di browser setiap orang.
- ![Halaman Overview di konsol Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Aplikasi yang sama dengan server: proses masuk, proyek bersama, pustaka merek, persetujuan dan ekspor di server.

## Pilih yang sudah Anda miliki

::: cards
- <!--i:eti-hexagon--> **[Kubernetes dan Rancher](/info/work-platform-deployment.html)** Anda memerlukan klaster, PostgreSQL dan penyedia identitas. Anda mendapat Lolly Work dari Helm chart yang ditandatangani.
- <!--i:eti-monitor--> **[Satu server](/info/work-ready-made-package.html)** Anda memerlukan mesin Linux dengan Docker dan sebuah domain. Anda mendapat Lolly Work dengan HTTPS dan proses masuk dengan kata sandi.
- <!--i:eti-layers--> **[AWS atau MulgaDC Spinifex](/info/work-aws-compatible.html)** Anda memerlukan akun yang dapat membuat server. Anda mendapat Lolly Work di klaster atau di satu mesin virtual.
- <!--i:eti-globe--> **[UpCloud atau Evroc](/info/work-cloud-deployment.html)** Anda memerlukan akun dan OpenTofu atau Terraform. Anda mendapat server dan firewall baru, siap untuk Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Anda memerlukan server YunoHost dan satu domain utuh. Anda mendapat Lolly Work dengan proses masuk dari akun YunoHost Anda.
- <!--i:eti-file--> **[Host statis](/info/deployment.html#build-the-files)** Anda memerlukan server web atau CDN apa pun. Anda mendapat aplikasi web saja, online atau di balik firewall Anda.
:::

Untuk aplikasi web saja di klaster, gunakan [chart milik aplikasi web](/info/build-kubernetes.html). Untuk membagikan aplikasi desktop dan seluler, mulai dengan [Lolly di perangkat Anda](/info/install.html).

## Coba Lolly Work dulu

::: cards
- <!--i:eti-eye--> **[Demo publik](/info/start/what-lolly-work-does-today.html#try-the-demo)** Masuk sebagai contoh pemasar atau admin di browser Anda.
- <!--i:eti-hexagon--> **[Satu perintah Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Konsol admin di klaster Anda, dengan contoh pengguna dan tanpa database.
- <!--i:eti-cpu--> **[Komputer Anda sendiri](/info/work-install.html#1-try-it-on-your-computer)** Salinan lokal dari kode sumber, dengan Node.
:::

## Setelah instalasi

::: cols
## Konfigurasi instans

- [Pengaturan pertama](/info/work-customer-setup.html)
- [Semua pengaturan](/info/work-configuration.html)
- [Single sign-on dan SCIM](/info/work-enterprise-identity.html)
- [Ekspor bertanda tangan](/info/work-c2pa.html)
- [Layanan luar yang boleh diakses aplikasi](/info/connector-origins.html)

## Jaga tetap berjalan

- [Pembaruan, cadangan dan pemulihan](/info/work-operations.html)
- [Metrik dan peringatan](/info/work-metrics.html)
- [Dasbor penggunaan](/info/work-telemetry.html)
- [CDN di depan](/info/work-edge-cdn.html)
- [Log audit](/info/work-audit.html)

## Periksa dan bangun

- [Pengujian yang sudah dilalui setiap paket](/info/work-official-installations.html)
- [Cara bagian-bagiannya saling terhubung](/info/work-deployment.html)
- [Pemeriksaan sebelum produksi](/info/work-production-readiness.html)
- [Bangun aplikasinya sendiri](/info/build-guide.html)
:::
