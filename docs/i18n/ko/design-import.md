# 디자인 가져오기

Figma, Penpot, Illustrator, InDesign, Photoshop, Affinity 파일을 Lolly Design에서 열고 텍스트, 도형, 이미지를 편집하세요. 파일은 기기에서 읽고, 아무것도 업로드하지 않아요.

::: steps
- <!--i:eti-lolly--> **가져오기 화면 열기** [Lolly Design](/#/tool/design)에서 **Lolly 메뉴**를 열고 **디자인 가져오기**를 고르세요.
- <!--i:eti-layers--> **방법 고르기** **다음으로 가져오기**에서 보드 교체, 아트보드 추가, 동영상 만들기 중 하나를 고르세요.
- <!--i:eti-upload--> **파일 선택하기** 레이어마다 편집할 수 있는 상자가 돼요.
- <!--i:eti-eye--> **비교하기** 글꼴과 색상을 원본과 비교하세요.
:::

![캔버스에 포스터가 있고 도구 막대 맨 위에 Lolly 메뉴가 있는 Lolly Design](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## 가져오는 방법 고르기

| 다음으로 가져오기 | 결과 |
|---|---|
| **보드 교체** | 파일 크기 그대로인 한 페이지. 긴 PDF나 덱은 어느 페이지인지 물어봐요. |
| **아트보드로** | 모든 페이지나 슬라이드가 아트보드가 돼요 |
| **타이밍이 있는 장면으로** | 모든 페이지가 타임라인의 장면이 돼요 |

<!--i:eti-image-upload-->
## 앱마다 들어오는 것

| 앱 | 파일 | 들어오는 것 |
|---|---|---|
| **Figma** | *File → Save local copy*로 저장한 `.fig` | 편집할 수 있는 레이어. Figma 계정이나 플러그인이 필요 없어요 |
| **Penpot** | `.penpot` 또는 `.zip` | 보드, 레이어, 페이지, 그룹. `.penpot` 파일은 [레이아웃](#penpot-layouts-kept-or-fixed)도 유지돼요. |
| **Illustrator** | *PDF 호환*으로 저장한 `.ai` 또는 `.pdf` | 벡터 아트, 텍스트, 이미지 |
| **InDesign** | `.idml`, 또는 [미리보기](#indesign-files)로 여는 `.indd`와 `.indt` | 모든 스프레드와 여백 |
| **Photoshop** | `.psd` 또는 `.psb` | 텍스트, 도형, 패스. [다른 레이어](#photoshop-files)는 이미지가 돼요. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub`, `.aftemplate` | [아트보드, 도형, 텍스트, 이미지](#affinity-files) |
| **PowerPoint** | `.pptx` | 슬라이드 하나 또는 전부. [덱 리브랜딩](/info/rebrand.html)은 모양도 바꿔요. |
| **AutoCAD와 CAD 앱** | `.dxf` | 그룹으로 묶인 [선, 곡선, 텍스트](#dxf-drawings-and-floor-plans) |
| **그 밖의 디자인 앱** | `.svg` | 도형, 텍스트, 이미지. Figma에서는 내보내기 전에 *Outline text*를 끄세요. |

::: details Premiere, Final Cut, Bannerbear 파일
- **Premiere**와 Final Cut Pro 7: `.xml` 파일이나 Lolly XML과 미디어를 묶은 ZIP. [Premiere XML 주고받기](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO, Final Cut Pro X**: `.edl`, `.otio`, `.fcpxml` 파일(1.8~1.11). [EDL, OpenTimelineIO, FCPXML 주고받기](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: V5 이미지 템플릿의 `.json`. [Bannerbear 템플릿](#bannerbear-templates)

타임라인 파일은 **보드 교체**를 고르세요. 클립이 타임라인에 열리고, 적용하지 못한 것은 가져오기 보고서에 나열돼요. Lolly가 여는 다른 파일은 모두 [형식](/info/formats.html#bringing-files-in)에 있어요.
:::

지금 파일이 없나요? 아래 디자인을 하나 열어 보세요.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## 레이어가 바뀌는 방식

- **텍스트**는 크기, 굵기, 정렬, 색상을 유지한 채 텍스트로 남아요.
- **사각형, 원, 알약 모양**은 채우기, 불투명도, 회전을 유지한 채 도형으로 남아요.
- **이미지**는 기기의 **내 이미지**에 들어가요.
- 그라데이션이나 블렌드가 있는 **복잡한 아트**는 모양을 유지한 이미지가 돼요.

공유하기 전에 결과를 원본과 비교하세요. 잘린 텍스트, 없는 글꼴, CMYK 색상은 달라 보일 수 있어요.

<!--i:eti-palette-->
## 디자인 시스템에 맞는 글꼴과 색상

없는 글꼴은 디자인 시스템의 글꼴로 바뀌어요. 바뀐 내용은 알림에 나열되고 **브랜드 글꼴 추가** 버튼이 있어요. 회사 글꼴을 유지하려면 가져오기 전에 [Lolly Design System Setup](/info/brand-studio.html)의 **서체** 룸에서 글꼴을 추가하세요. 가져온 색상은 팔레트에서 다른 색을 고를 때까지 그대로예요.

<!--i:eti-info-->
## 앱별 참고 사항

::: details Penpot 레이아웃: 유지되거나 고정되는 것
`.penpot` 파일은 플렉스와 그리드 레이아웃, 중첩 그룹, 이름 있는 페이지, 불투명도, 블렌드 모드를 유지해요. 컨트롤은 [Lolly Design의 레이아웃](/info/design-layout.html)에서 설명해요. 마스크, 그림자, 흐림이 있는 그룹은 모양을 유지할 수 있으면 이미지가 되고, 지원하지 않는 조합이면 오류가 나와요.

Penpot의 예전 ZIP 내보내기에는 페이지가 SVG로 들어 있어서 모든 레이어의 위치가 고정돼요. 고정된 레이아웃 수는 가져온 뒤 메시지에 나와요. 보드 하나를 SVG로 내보낸 파일도 같은 방식으로 들어오지만 메시지는 나오지 않아요.
:::

::: details InDesign 파일
**`.indd`와 `.indt` 가져오기는 미리보기 기능이에요.** 간격, 스타일, 효과가 InDesign과 다를 수 있고, 경고는 가져오기 보고서에 나열돼요. 결과가 중요하면 InDesign에서 `.idml` 파일을 내보내(*File → Export → InDesign Markup*) 그 파일을 가져오세요.

Lolly는 InDesign 없이 기기에서 파일을 변환해요. InDesign 2.0 이후의 파일을 열 수 있고, 앱에서는 100 MB, 터미널에서는 128 MB까지예요. 변환은 취소할 수 있어요.

- **유지되는 것:** 단락 스타일과 문자 스타일, 마스터 페이지 항목, 표, 목록, 채우기, 선, 둥근 모서리, 불투명도, 블렌드 모드.
- **비슷하게 바뀌는 것:** 양쪽 정렬 텍스트는 왼쪽 정렬이 돼요. 크기나 글꼴이 여러 가지인 프레임은 가장 많이 쓰인 것을 써요. 그라데이션은 첫 색상을 써요. 여러 프레임에 이어지는 텍스트는 모두 첫 프레임에 들어가요. 병합된 셀은 안쪽 테두리가 없어지고, 둥글지 않은 모서리 모양도 둥글게 그려져요.
- **빠지는 것:** 단락 앞뒤 간격, 들여쓰기, 모두 대문자, 작은 대문자, 위 첨자, 아래 첨자, 가로 비율, 기울이기, 텍스트 감싸기, 그림자, 그 밖의 효과, 프레임 안 세로 정렬, 표 스타일, 텍스트에 고정된 개체. 보고서에 항목별 개수가 나와요.
- **없는 사진:** 내비게이터에서 이름을 선택하고, 인스펙터에서 **이미지 설정**을 골라 원본을 업로드하세요.

터미널에서는 `lolly adobe indd document.indd --output=document.idml`로 파일을 변환하고 `lolly adobe idml document.indd`로 모든 스프레드를 나열해요. 이 변환기는 샘플 파일을 보고 만들었어요. [출처와 주의 사항](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop 파일
Lolly는 8, 16, 32비트 RGB, 회색조, CMYK, Lab 문서를 열고 8비트로 보여 줘요. Lolly가 읽지 못하는 텍스트, 효과, 스마트 오브젝트는 이미지가 되거나 비슷하게 바뀌어요. Photoshop과 똑같은지는 검증하지 않았으니 결과를 비교해 보세요.

터미널에서는 파일을 검사하거나, 원본 그대로의 사본을 보관하거나, Lolly Design 문서를 만들 수 있어요.

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

마지막 명령은 이미지 레이어를 `media`에 PNG로 하나씩 저장해요. 그래서 `lolly package design.json --asset-dir=media`로 `.lolly` 파일을 만들 수 있어요. [Lolly Darkroom](/info/darkroom.html)에서도 Photoshop과 GIMP 레이어를 열어 색을 보정할 수 있어요.
:::

::: details Affinity 파일
Affinity 1, 2, 3의 파일을 Affinity 없이 기기에서 열 수 있어요.

- **유지되는 것:** 아트보드(또는 페이지), 그룹과 이름, 불투명도, 일반적인 블렌드 모드, 사각형, 점을 편집할 수 있는 곡선, 단색과 그라데이션 채우기, 선, 그림자, 텍스트 스타일, 표, 이미지.
- **빠지거나 비슷하게 바뀌는 것:** 베벨, 흐림, 광선 같은 효과, 조정, 라이브 필터, 마스크, 마스터 페이지, 곡선 안쪽이나 바깥쪽의 선, CMYK 이미지의 색상 프로파일. 가져오기 보고서에 항목별 개수가 나와요.
- **텍스트**는 다시 배치되므로 줄바꿈이 달라질 수 있어요. 없는 글꼴은 가장 비슷한 글꼴로 바뀌어요.

Affinity는 파일 형식을 공개하지 않아요. 이 읽기 기능은 공개된 설명을 바탕으로 AI의 도움을 받아 만들었고, Affinity에서 확인하지는 않았어요. 레이어를 읽을 수 없으면 파일이 안내와 함께 이미지 한 장으로 열려요. 결과가 중요하면 Affinity에서 SVG나 PDF로 내보내세요.

파일은 최대 96 MB, 디코딩한 픽셀은 최대 3,200만 개예요. 애셋 라이브러리, 브러시, 스타일은 열리지 않아요. 터미널에서는 `lolly affinity file.afdesign`이 세부 정보를 출력하고, `--preview=preview.png`는 미리보기를, `--output=design.json`은 레이어를 저장해요. [출처와 이력](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF 도면과 평면도
AutoCAD R12부터 2018까지로 저장한 ASCII 파일과 바이너리 파일을 열 수 있어요. DXF 레이어는 그룹이 되고, 텍스트는 하나씩 텍스트 상자가 돼요. 도면은 긴 변이 약 2,400픽셀이 되도록 크기를 맞춰요. 실제 축척은 가져오기 보고서에 “1픽셀은 N mm”로 나와요. 단위가 없는 파일은 밀리미터로 읽어요.

- **빠지고 보고서에 개수가 나오는 것:** 외부 참조(XREF), 도면 공간 배치, 뷰포트, 꺼졌거나 동결된 레이어, 해치, 솔리드, 지시선, 이미지. 외부 참조는 별도의 파일로 여세요.
- **글꼴:** Lolly는 SHX 글꼴을 그릴 수 없어서 그 텍스트에는 기본 글꼴을 써요.
- **제한:** 32 MB, 그룹 코드 200만 개, 엔티티 250,000개, 블록 10,000개, Lolly Design 레이어 2,000개. 블록은 8단계까지 펼쳐요.

터미널에서는 `lolly dxf plan.dxf`가 보고서를 출력해요. `--output=plan.svg`는 미리보기를, `--output=plan.json`은 상자를 저장하고, `--layers=WALLS,DOORS`는 그 레이어만 남겨요.
:::

::: details Bannerbear 템플릿
V5 템플릿의 JSON을 다운로드하거나, [`lw render-api inventory`](/info/work-move-from-render-api.html)로 템플릿마다 사본을 저장하세요. 그 파일을 여기서 열거나 `lolly import template.json`을 실행하세요.

- **유지되는 것:** 텍스트, 사각형, 원, 이미지 프레임과 위치, 크기, 회전, 불투명도. 레이어 이름이 ID가 되므로 예전 요청에서도 같은 이름을 쓸 수 있어요.
- **비슷하게 바뀌는 것:** SVG 도형은 아트를 넣을 수 있는 빈 상자가 돼요.
- **나열만 되거나 빠지는 것:** 이미지와 글꼴은 나열되고 다운로드되지 않아요. QR 코드, 바코드, 별점, Lottie, 오디오 파형, 움직이는 배경, 그룹, 숨긴 레이어, 고정된 상자가 없는 레이어는 빠져요.

이 가져오기는 Bannerbear의 공개 문서를 보고 만들었고, 실제 계정에서 실행해 보지는 않았어요. 결과를 템플릿 미리보기와 비교하세요. Bannerbear V2와 Placid는 필드 이름과 미리보기만 제공하므로, 이런 템플릿은 보면서 다시 만드세요.
:::

<!--i:eti-film-->
## 동영상으로 만들기

**타이밍이 있는 장면으로**를 고르거나, 파일을 갤러리에 놓고 **프레임으로 영상 만들기**를 고르세요. 프레임, 보드, 페이지가 순서대로 클립이 돼요. 클립을 자르고 음악이나 보이스오버를 넣은 다음 MP4, WebM, GIF, APNG로 내보내세요. [시퀀스 편집기](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## 이어서 하기

- [규칙과 함께 디자인 공유하기](/info/create-a-tool.html): 다른 사람이 문구와 이미지를 바꿀 수 있게 하기.
- [움직임 넣기](/info/animating.html#choreograph-one-click-a-whole-motion-arc): 가져온 페이지의 레이어에 애니메이션 넣기.
- [여러 버전 만들기](/info/batch.html#make-many-versions-of-one-design): 스프레드시트의 행마다 완성된 파일 하나씩.
- [파일 내보내기](/info/exporting.html#word-opendocument-and-indesign): 인쇄, 웹, InDesign IDML.
- [디자인 토큰](/info/design-tokens.html): Penpot이나 Tokens Studio에서 색상 가져오기.

<!--i:eti-shield-check-->
## 제한과 안전

- 파일은 최대 100 MB, Lolly Design 문서는 최대 레이어 20,000개와 페이지 256개예요.
- SVG 아트는 요소 2,000개까지만 읽어요. 경고가 나오고 나머지는 빠져요.
- Lolly는 모든 SVG에서 스크립트, 이벤트 핸들러, 외부 개체를 제거하므로 파일 속 코드가 실행되지 않아요.
