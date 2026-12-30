# 사진에서 위치 정보 지우기

사진에는 찍은 장소, 시간, 휴대폰 기종이 들어 있을 수 있어요. 무엇이 들었는지 보고, 정보를 뺀 사본을 저장하세요. Lolly는 사진을 기기에서 읽고 아무것도 업로드하지 않아요.

<!--i:eti-checklist-->
## 사진 정리하기

::: steps
- <!--i:eti-upload--> **[Verify 열기](/#/verify)** 페이지에 사진을 끌어다 놓으세요.
- <!--i:eti-eye--> **들어 있는 정보 보기** **삽입된 메타데이터**에 위치, 기기, 만든 사람이 나와요.
- <!--i:eti-download--> **정리된 사본 누르기** 새 파일에는 그 정보가 빠져요.
:::

::: note iPhone 사진
HEIC 사진은 아직 정리된 사본을 만들 수 없어요. 대신 [JPEG로 변환](/info/convert/heic-to-jpg/)하세요. **위치 정보 유지**에 체크하지 않으면 위치는 옮겨지지 않아요.
:::

<!--i:eti-file-->
## 다른 파일

Verify는 JPEG, PNG, SVG, PDF 파일과 MP3, WAV 같은 소리 파일을 정리해요. Word 문서는 [Prepare for sharing](/#/prepare)에서 열어 지울 속성을 고르세요.

[명령줄](/info/cli-files.html)에서는 같은 작업이 명령 하나로 끝나요.

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

본문에 이름이 있는 문서를 보내나요? [글자를 가리세요](/t/redact).
