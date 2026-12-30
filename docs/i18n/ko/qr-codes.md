# 로고가 들어간 QR 코드 만들기

내 색상으로, 가운데에 로고를 넣은 QR 코드를 만드세요. 코드는 내 주소를 바로 열고 만료되지 않아요. 계정은 필요 없어요.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## 코드 만들기

1. [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com)를 여세요.
2. **URL**의 주소를 `https://`로 시작하는 내 주소로 바꾸세요.
3. **Module colour**와 **배경**을 설정하세요. 휴대폰이 코드를 읽을 수 있도록 밝은 색 위에 어두운 색을 쓰세요.
4. **로고**의 **Centre logo**에서 내 로고를 선택하세요.
5. **Modules**에서 **Error correction**을 **High (30%)**로 설정하세요. 로고가 위에 있어도 코드가 스캔돼요.

**Modules**의 **Quiet zone**은 코드 둘레의 여백이에요. 4 이상으로 유지하세요. **Setup**의 **Encodes**에서는 Wi-Fi 네트워크, 연락처 카드, 캘린더 일정용 코드도 만들 수 있어요.

<!--i:eti-download-->
## 파일 다운로드하기

**내보내기**를 누르고 형식을 선택하세요.

- <!--i:document--> 인쇄용은 **SVG나 PDF**. 어떤 크기로도 쓸 수 있어요.
- <!--i:photos--> 화면이나 메시지용은 **PNG**.

<!--i:eti-user-check-->
## 코드 테스트하기

코드를 공유하기 전에 휴대폰으로 파일을 스캔해 보세요. 인쇄할 때는 실제 크기로 시험 인쇄해 보세요.

<!--i:eti-repeat-->
## 코드 여러 개 만들기

스프레드시트의 행마다 주소를 하나씩 넣으면 [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)가 행마다 파일을 만들어요. [명령줄](/info/cli.html)에서는 이렇게 하세요.

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## 코드 읽기

**모드**를 **Scan**으로 설정하면 카메라, 이미지, 코드의 텍스트에서 코드를 읽을 수 있어요.
