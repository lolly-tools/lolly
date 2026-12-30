# Lukis gambar daripada alamat web

Letakkan tetapan alat dalam alamat, dan lolly.tools membalas dengan SVG atau PNG. Gunakan alamat itu dalam README atau wiki. Anda tidak memerlukan akaun atau kunci.

Alamat ini menghasilkan gambar di bawah:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Alamatnya

| Bahagian | Contoh |
|---|---|
| Alat | `gradient`, `wordmark`, `qr-code` |
| Format | `.svg` atau `.png` |
| Tetapannya | `?color1=fac044&color2=ef9275` |

Setiap tetapan mempunyai nama yang sama seperti dalam pautan alat itu sendiri, dan `&` menggabungkannya. Buka alat, ubah rupanya dan salin bahagian selepas `?` daripada bar alamat.

<!--i:eti-image-->
## Dalam halaman

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Alamat ini terbuka kepada umum
Log pelayan menyimpan alamat itu. Jangan letakkan nama, e-mel atau kata laluan di dalamnya.
:::

<!--i:eti-eye-->
## Alat yang boleh digunakan

Pelayan tidak mempunyai pelayar, jadi ia hanya melukis alat yang hasilnya berupa satu lukisan: QR Code, Wordmark, Gradient dan Logo Wall. Gradient hanya tersedia sebagai SVG. Alat yang menyusun halaman, seperti Design atau Chart, memerlukan pelayar. Ada tiga cara untuk melukisnya:

- **Pautan kongsi.** `https://lolly.tools/t/chart?…` membuka karya itu dalam pelayar pembaca sendiri.
- **[Baris perintah](/info/cli-rendering.html).** Satu perintah menulis fail itu.
- **[MCP](/info/mcp.html).** Ejen meminta gambar itu.

Untuk menjalankan alamat ini pada pelayan anda sendiri, lihat [URL render untuk pautan terus](/info/mcp.html#hot-link-render-urls). Bahagian itu juga menerangkan had dan peraturan cache.
