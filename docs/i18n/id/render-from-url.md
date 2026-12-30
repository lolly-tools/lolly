# Gambar dari alamat web

Tulis pengaturan sebuah alat di dalam alamat, dan lolly.tools menjawab dengan SVG atau PNG. Pakai alamat itu di README atau wiki. Anda tidak memerlukan akun atau kunci.

Alamat ini membuat gambar di bawah:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Alamatnya

| Bagian | Contoh |
|---|---|
| Alat | `gradient`, `wordmark`, `qr-code` |
| Format | `.svg` atau `.png` |
| Pengaturannya | `?color1=fac044&color2=ef9275` |

Setiap pengaturan memakai nama yang sama seperti di tautan milik alat itu, dan `&` menyambungkannya. Buka sebuah alat, ubah tampilannya, lalu salin bagian setelah `?` dari bilah alamat.

<!--i:eti-image-->
## Di dalam halaman

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Alamat ini bersifat publik
Log server menyimpan alamatnya. Jangan masukkan nama, email atau kata sandi di sana.
:::

<!--i:eti-eye-->
## Alat yang bisa dipakai

Server tidak memiliki browser, jadi hanya menggambar alat yang hasilnya berupa satu gambar: QR Code, Wordmark, Gradient dan Logo Wall. Gradient hanya tersedia sebagai SVG. Alat yang menata halaman, seperti Design atau Chart, memerlukan browser. Ada tiga cara untuk menggambarnya:

- **Tautan berbagi.** `https://lolly.tools/t/chart?…` membuka karya di browser pembaca sendiri.
- **[Baris perintah](/info/cli-rendering.html).** Satu perintah menulis filenya.
- **[MCP](/info/mcp.html).** Agen meminta gambarnya.

Untuk menjalankan alamat ini di server Anda sendiri, lihat [URL render untuk hot-link](/info/mcp.html#hot-link-render-urls). Bagian itu juga memuat batasan dan aturan cache.
