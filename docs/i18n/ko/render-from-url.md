# 웹 주소로 이미지 그리기

주소에 도구 설정을 넣으면 lolly.tools가 SVG나 PNG로 응답해요. README나 위키에 그 주소를 쓰세요. 계정도 키도 필요 없어요.

이 주소로 아래 그림이 만들어져요.

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## 주소의 구성

| 부분 | 예 |
|---|---|
| 도구 | `gradient`, `wordmark`, `qr-code` |
| 형식 | `.svg` 또는 `.png` |
| 설정 | `?color1=fac044&color2=ef9275` |

설정 이름은 도구의 링크에 쓰는 이름과 같고, `&`로 이어요. 도구를 열어 모양을 바꾼 다음, 주소창에서 `?` 뒤를 복사하세요.

<!--i:eti-image-->
## 페이지에 넣기

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning 주소는 공개돼요
주소는 서버 로그에 남아요. 이름, 이메일, 비밀번호를 넣지 마세요.
:::

<!--i:eti-eye-->
## 쓸 수 있는 도구

서버에는 브라우저가 없어서, 그림 한 장으로 된 도구만 그려요. QR 코드, Wordmark, 그라데이션, Logo Wall이에요. 그라데이션은 SVG만 돼요. Design이나 차트처럼 페이지를 배치하는 도구에는 브라우저가 필요해요. 이런 도구를 그리는 방법은 세 가지예요.

- **공유 링크.** `https://lolly.tools/t/chart?…`는 보는 사람의 브라우저에서 작업물을 열어요.
- **[명령줄](/info/cli-rendering.html).** 명령 하나로 파일을 만들어요.
- **[MCP](/info/mcp.html).** 에이전트가 그림을 요청해요.

내 서버에서 이 주소를 쓰려면 [핫링크 렌더 URL](/info/mcp.html#hot-link-render-urls)을 보세요. 제한과 캐시 규칙도 거기에 있어요.
