# Lolly 사용하기

도구를 열어 바꿀 수 있는 부분을 수정하고, 결과를 저장한 뒤 링크나 파일로 공유하세요.

계정 없이 모든 작업이 기기에서 실행돼요. 필요한 도구와 에셋을 다운로드하면 오프라인에서도 작동해요. 앱을 시작하려면 WebGPU를 지원하는 브라우저나 앱이 필요해요. 테스트한 환경은 [지원되는 환경](/info/supported-environments.html)에서 확인할 수 있어요.

**작업 흐름**은 네 단계예요.

::: steps
- <!--i:eti-home--> **[도구 열기](#find-your-way-around)** 홈 화면의 카드를 클릭하세요. 컨트롤은 실시간 미리보기 옆에 있어요.
- <!--i:eti-sliders--> **[입력 바꾸기](#change-what-the-tool-lets-you-change)** 작성자가 열어 둔 입력만 바꿀 수 있어요. 디자인을 클릭하면 해당 컨트롤을 찾을 수 있어요.
- <!--i:eti-folder-plus--> **[작업물 저장하기](#saving-continuing)** **Save**로 My library에 보관하고 Projects에서 다시 열어요.
- <!--i:eti-link--> **[디자인 공유하기](#sharing-your-work)** 모든 입력을 담은 링크나 `.lolly` 파일 하나로 공유해요.
:::

<!--i:eti-home-->
## 화면 살펴보기

::: figure using-app-map
홈 화면 위에는 탭 네 개, 아래에는 막대가 있어요. 도구를 열면 실시간 미리보기 옆에 컨트롤이 나와요.
:::

홈 화면 위에는 **Tools**, **Utilities**, **Assets**, **Projects** 탭이 나란히 있어요. Tools에서는 작업물을 만들어요. Utilities에서는 파일을 변환하고 확인하고 정리해요. Assets는 라이브러리예요. Projects에는 저장한 작업물이 있어요.

아래쪽 막대에는 **Open**, **Settings**, 검색 입력란, Lolly Verify로 가는 **Verify** 바로 가기, 이 가이드를 여는 **Docs**가 있어요. 막대는 Tools, Utilities, Assets, Projects, Settings와 앱 내 가이드에 나타나고 도구를 열면 숨겨져요. 이 입력란의 [Lolly Search](/info/search.html)로 도구, 저장된 작업물, 에셋, 설정을 찾아요. [Ask Lolly](/info/ask.html)는 입력한 질문에 맞는 가이드 섹션을 찾아 답해요.

**나만의 것으로 만들어보세요** · 색상을 선택하거나 파일을 가져오세요. 프로젝트 초대로 시작할 수도 있습니다.

![예시 탐색 기능과 New 동작이 있는 갤러리 카드](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery&try=1)

각 도구의 화면은 둘로 나뉘어 한쪽에 **컨트롤**, 다른 쪽에 실시간 **미리보기**가 있어요. 컨트롤을 바꿀 때마다 미리보기가 갱신되고, 화면에서 본 모습 그대로 내보내져요.

![도구의 분할 보기 - 왼쪽의 컨트롤 스택과 오른쪽에서 실시간으로 그려지는 그룹형 막대 차트](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Dbar%26data%3DCity%252CDay%252CNight%250ABrisbane%252C4200%252C6100%250AGuangzhou%252C5100%252C7400%250ADubai%252C3900%252C6800%250APrague%252C4600%252C7000%26heading%3DNights%2520fill%2520up%2520first%26subheading%3DForm%25202027%252C%2520attendance%2520by%2520city%26showValues%3D1%26cornerRadius%3D10%26background%3D%257Bcolor.semantic.surface%257D%26transparentBg%3D0%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1240&height=780&dpi=192&waitMs=2500&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&filename=vt-tool-split-view)

**Lolly Design**은 예외로, 박스를 끌고 크기를 바꾸고 글을 입력하는 자유 캔버스예요. 전용 상단 막대, 타임라인, 덱 컨트롤이 있어요. 사용법은 [Lolly Design: 자유 캔버스](/info/design.html)를 참고하세요.

<!--i:eti-sliders-->
## 도구에서 바꿀 수 있는 부분 수정하기

도구에는 변경하도록 정해진 입력만 나와요. 작성자가 색상, 레이아웃, 서체, 로직을 고정해 두어서 작업물이 그 규칙을 따라요. 입력에는 텍스트, 슬라이더, 색상 선택기, 드롭다운, 날짜, 이미지 선택기, 반복 행 그룹이 있어요. 접을 수 있는 섹션 안에 있는 입력도 있어요.

![도구의 컨트롤 스택 - 텍스트 입력란, 색상 버튼, 슬라이더만 있고 작성자가 잠근 나머지 항목은 없어요](/t/url-shot?url=%2F%23%2Ftool%2Fgradient%3Fcount%3D4%26color1%3D%2523fac044%26color2%3D%2523ef9275%26color3%3D%2523f39dbd%26color4%3D%25235fcaff%26blend%3Dnormal%26spread%3D95%26blur%3D14%26grain%3D20%26pos1.x%3D12%26pos1.y%3D88%26pos2.x%3D46%26pos2.y%3D62%26pos3.x%3D78%26pos3.y%3D40%26pos4.x%3D88%26pos4.y%3D6%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=%23tool-inputs&walker=1&format=svg&dark=1&css=%23tool-inputs%3Edetails%3Anot%28%3Afirst-of-type%29%7Bdisplay%3Anone%21important%7D&filename=use-tool-inputs)

**디자인을 클릭하면 해당 컨트롤을 찾을 수 있어요.** 미리보기의 요소를 클릭하면 그 컨트롤이 보이도록 스크롤되고 포커스가 맞춰져요. 반복 행 그룹에서는 클릭한 행이 펼쳐져요.

**Clear changes**는 컨트롤 위에 있으며, 모든 입력을 기본값으로 되돌려요.

**디자인 시스템 선택지.** 디자인 시스템에 컬러웨이가 여러 개 있거나, 밝은 모습과 어두운 모습 또는 다른 테마 선택지가 있으면 컨트롤 아래 **Design system** 섹션에서 고를 수 있어요. 해당 도구에 영향을 주는 선택지만 나타나므로 파일 유틸리티에는 이 섹션이 없어요. 컬러웨이는 각각의 색상을 담은 점으로, 밝음과 어두움은 버튼 두 개로, 다른 선택지는 목록으로 표시돼요.

선택한 값은 이 작업물에 속해요. 링크와 저장한 세션에도 담겨요. 디자인 시스템에 연결된 색상은 모두 선택한 값을 따르고 앱 자체의 색상은 바뀌지 않아요. Lolly Design에서는 Inspector의 **Canvas** 탭에서 같은 선택지를 볼 수 있어요. 색상 자체가 콘텐츠인 도구는 표준 컬러웨이를 유지할 수 있고, 이때는 컬러웨이 점이 표시되지 않아요. [Lolly Demo 사용하기](/info/lolly-demo-in-use.html#colourways-on-real-work)에서 실제 작업에 적용된 컬러웨이를 볼 수 있어요. 앱과 새로 만드는 모든 작업물에 하나의 컬러웨이를 쓰려면 **Settings → Appearance**에서 고르세요([나만의 컬러웨이로 설정하기](/info/colourways.html#make-a-colourway-your-own)).

### 미리보기 확대/축소 및 이동

- **확대/축소:** Cmd/Ctrl을 누르고 스크롤하거나 트랙패드에서 핀치하면 포인터를 중심으로 확대/축소해요. 키보드에서는 `0` 또는 `Shift+1`로 전체를 맞추고, `1` 또는 `Shift+0`으로 100%를 설정하며, `Shift+2`로 선택 영역을 맞춰요. `+` / `−`는 포인터가 스테이지 위에 있을 때는 포인터를 중심으로, 그 밖에서는 화면 중앙을 중심으로 확대/축소해요.
- **이동:** **Space**를 누른 채 끌거나 마우스 가운데 버튼을 누르고 끄세요. 일반 클릭으로는 계속 디자인의 각 부분을 클릭할 수 있어요.
- **터치:** 핀치해서 확대/축소하고, 끌어서 이동하며, 두 번 탭하면 화면에 맞춰져요.
- **캔버스 확대 및 축소**. 백분율을 선택해 배율을 바꾸거나 캔버스를 창에 맞추세요. 100%를 선택하면 실제 크기로 표시됩니다.

Lolly Design에서 **Fit all**은 아트보드와 독립된 레이어까지 포함해요. 수동 확대/축소는 페이지가 보기의 절반을 채울 때까지 20% 아래로 줄일 수 있어요. 최종 하한은 기본 Fit 배율의 5%와 절대 확대/축소 배율 2% 중 작은 쪽이에요.

출력 크기를 바꿀 때마다 보기가 자동으로 전체에 맞춰져요.

![캔버스 확대 및 축소](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools&width=1440&height=900&dpi=192&waitMs=2500&css=.stage-nav%7Bopacity%3A1!important%7D&cropSelector=.stage-nav&walker=1&format=svg&dark=1&filename=use-zoom-hud)

### 실행 취소 및 다시 실행

**Cmd/Ctrl-Z**는 이전 단계로 돌아가고 **Cmd/Ctrl-Shift-Z**(또는 **Cmd/Ctrl-Y**)는 다음 단계로 나아가요. **Undo**와 **Redo** 버튼은 컨트롤 위에 있고, Lolly Design에서는 상단 막대에 있어요. 각 버튼은 이동할 단계가 없으면 회색으로 표시돼요. 실행 취소로 어떤 입력이 복원됐는지 메시지로 알려주고, 메시지에는 **Redo** 버튼이 있어요.

- **한 번 끌기는 한 단계로 기록돼요.** 0.5초 안에 같은 컨트롤을 여러 번 바꾸면 한 단계로 합쳐져요.
- **최근 100단계를 보관해요.** 실행 취소 뒤에 새로 편집하면 앞으로 가기 스택이 지워져요.
- **텍스트 상자 안에서는** Cmd/Ctrl-Z가 입력란에 적용되어 글자 단위로 동작해요. 슬라이더, 드롭다운, 색상, 스위치에서는 Lolly가 처리해요.
- 파일 입력의 **파일 선택**은 한 단계로 기록되지 않아요. 해당 바이트는 이 세션에서만 보관하기 때문이에요.

실시간 [협업](/info/collaborate.html)에서 다른 기기가 바꾼 내용은 자신의 실행 취소 스택에 들어오지 않아요. 실행 취소 기록은 도구를 떠나거나 새로고침할 때까지 남아요. 작업 중에 저장하는 도구는 더 오래된 변경의 이전 버전을 **History**에 보관해요([이전 버전으로 돌아가기](/info/find-your-work.html#go-back-to-an-earlier-version)).

### 라이브 카메라

카메라를 사용할 수 있으면 **Filter** 도구의 효과(Halftone, Scanline, Posterize, Voronoi, Duotone, Stretch, Misprint, Dither, ASCII art, Glitch)에 **Go live** 버튼이 표시돼요. 켜면 웹캠의 각 프레임에 효과가 적용돼요. 모션 내보내기는 그 결과를 GIF, WebM 또는 MP4로 기록해요. 프레임 처리는 기기에서 이뤄져요. 중지하거나 도구를 나가면 카메라 사용이 바로 해제돼요. 모든 이미지 선택기에는 한 프레임을 촬영하는 **Take a photo**도 있어요.

<!--i:eti-folder-plus-->
## 저장 & 이어서 작업하기

작업물을 저장하려면 렌더 알약에서 **Export** 옆의 체크 표시인 **Save**를 누르세요. 새 작업물은 **My library**에 저장되고, 전에 저장한 작업물은 기존 위치에서 업데이트돼요. 파일은 다운로드되지 않아요. 내보내기 패널에서도 같은 **Save** 버튼을 쓸 수 있어요.

저장할 곳을 지정하려면 내보내기 패널에서 **Download** 옆의 **Save as**를 누르세요. **Save to a project**에서 **My library**를 선택한 채로 두거나 프로젝트를 선택한 다음 **Save**를 누르세요(**＋ New project…**로 프로젝트를 만들 수 있어요). **Save as a template**은 새 문서를 시작할 때 쓸 [템플릿](/info/templates.html)으로 디자인을 저장해요. Lolly Design의 **Save as**는 Lolly 메뉴에 있어요. 휴대폰에서는 **•••**, **File menu**, **Save as**를 차례로 누르세요.

![둘로 나뉜 렌더 알약: 내보내기 패널을 여는 위쪽 화살표가 있는 Export와 현재 위치에 저장하는 체크 표시가 있는 Save](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools&width=1440&height=900&dpi=192&waitMs=2500&css=%23tool-inputs%7Bdisplay%3Anone%7D&cropSelector=.render-pill&walker=1&format=svg&dark=1&filename=use-render-pill)

::: timeline
- <!--i:check--> 렌더 알약의 **Save**를 누르세요. 프로젝트를 고르려면 **Save as**를 누르세요.
- <!--i:folder--> 항목은 **My library**나 선택한 프로젝트에 저장돼요.
- <!--i:home--> 나중에 다시 열려면 왼쪽 위에서 **Home**을 누르고 **Projects** 탭을 여세요.
- <!--i:document--> 항목을 여세요. 모든 설정이 복원돼서 바로 수정하고 다시 내보낼 수 있어요.
:::

항목에는 내보내기 패널에서 입력한 파일 이름이 붙어요. 입력하지 않았다면 **QR Code**처럼 도구 이름이 붙어요. **Download**로 내려받은 파일은 완성된 사본이에요. 나중에 수정하려면 Projects에서 저장한 항목을 여세요.

::: note 저장한 작업물은 이 기기에 남아요
[Sync](/info/sync.html)를 켜지 않으면 개인 저장물은 저장에 사용한 이 기기의 브라우저나 앱에 남아요.
:::

작업물이 예상한 위치에 없다면 [작업물 찾기와 복구](/info/find-your-work.html)를 참고하세요. 닫힌 탭부터 브라우저 데이터 삭제까지 모든 경우를 다뤄요.

::: details Lolly Work로 팀 프로젝트 사용하기(선택 사항)
[조직에서 Lolly Work를 사용한다면](/info/organisation.html) 해당 인스턴스에 로그인한 뒤 **Projects → Team projects**를 열어 공유받은 세션을 확인하세요. 접근 권한과 보관은 조직에서 정하고, 세션은 조직의 Lolly Work 서비스에 저장돼요. 조직에서 실시간 편집을 허용하면 공유 세션을 여는 즉시 해당 실시간 collab에 참여해요. 절차는 [함께 작업하기](/info/collaborate.html#collabs-through-lolly-work-optional)에서 설명해요.

개인 라이브러리는 따로 유지돼요. 다른 기기에 로그인하면 팀 작업물을 사용할 수 있어요. 개인 저장물을 옮기려면 여전히 Sync나 백업이 필요해요.
:::

<!--i:eti-link-->
## 작업물 공유하기

디자인을 링크나 파일로 공유하세요. 내보내기 컨트롤에서 **Share**를 누르면 두 가지 방법을 제공하는 대화상자가 열려요. Projects의 저장된 세션에서 **Share link**를 누르면 해당 세션의 같은 대화상자가 열려요. Google Drive, Nextcloud, S3 버킷, Dropbox 또는 OneDrive로 파일을 보낸 뒤에는 이 대화상자에서 해당 서비스를 통한 링크도 만들 수 있어요([파일 내보내기](/info/exporting.html#how-export-works)).

::: cols
## 링크

- 모든 입력이 주소에 포함돼 링크로 디자인을 재현할 수 있어요.
- 이 기기에서 추가한 이미지와 파일, 매우 긴 텍스트와 매우 큰 목록은 포함되지 않아요.
- 어떤 브라우저에서도 열 수 있어서 링크를 북마크하거나 붙여넣거나 커밋할 수 있어요.

## .lolly 파일

- 저장된 세션과 이 기기의 이미지 및 파일을 담고, 도구와 디자인 시스템도 함께 담을 수 있어요.
- 파일을 포함하도록 선택하지 않으면 라이선스가 있는 카탈로그 아트는 담지 않아요.
- Lolly에서 열 수 있어요. 파일을 더블클릭하거나 **Open**을 사용하거나 앱에 끌어다 놓으세요.
:::

### 링크

대화상자 맨 위에 링크가 있고, 옆에는 **Copy**와 해당 링크로 QR Code 도구를 여는 **QR** 버튼이 있어요. 링크 아래의 **Link options**에는 다음 옵션이 있어요.

- **Open in the installed app**은 모든 매개변수를 유지하면서 링크를 Shortcuts, 런처, 자동화에 쓰는 `lolly://` 주소로 전환해요.
- **Shortest link**는 긴 디자인을 작은 토큰으로 묶고 몇 글자가 줄었는지 표시해요. 읽을 수 있는 형태도 계속 사용할 수 있어요.
- **Password-protect this link**는 기기에서 AES-256으로 링크를 암호화해요. 비밀번호는 어떤 경우에도 링크에 담기지 않아요.
- **Pin this tool version**은 `_v` 플래그를 붙여 나중에 도구가 업데이트돼도 링크의 렌더링 결과가 달라지지 않도록 해요.
- **When the recipient opens the link…**에서는 전체 화면, 펼쳐진 내보내기 패널, 열 때 다운로드(`&export`), 클립보드에 복사(`&copy`) 중에서 선택해요.
- **Copy credit**은 게시물이나 슬라이드에 쓸 수 있도록 링크와 함께 "Made with Lolly" 캡션을 복사해요.

도구에 이름 같은 개인 정보 필드가 있으면 **Review personal fields**는 각 필드를 체크하기 전까지 링크에서 제외해요. 링크에 담을 수 있는 모든 내용은 [URL 모드](/info/url-mode.html)에서 다뤄요.

**대화상자에서 링크에 담을 수 없는 내용을 알려줘요.** Lolly는 링크를 만드는 동안 주소에 넣을 수 없는 항목을 모두 집계해요. 제외된 것이 있으면 대화상자에 목록을 표시하고 파일 옵션으로 안내해요. 단순히 길기만 한 링크에는 글자 수와 함께 간단한 안내를 표시해요.

**일부 도구에서는 링크가 곧 제품 전체예요.** Jump Page는 프로필 링크, 강연, 매장 소개 등에 쓸 링크들을 하나의 페이지에 모아 나눠 줄 수 있게 해요. 페이지 자체가 링크이므로 호스팅할 것도, 페이지를 위한 계정도 없어요. 방문자에게는 페이지가 전체 너비로 표시되고, 스크롤하면 장면마다 링크가 하나씩 나타나요.

![편집기 안의 Jump Page: 페이지 위쪽의 제목 장면 아래로 링크 장면들이 이어져요](/t/url-shot?url=%2F%23%2Ftool%2Fjump%3Ffull%26heading%3DFind%2520us%2520everywhere%26subheading%3DOne%2520link%2520for%2520everything.%26links%3DURL%252CName%252CEmoji%257Ehttps%25253A%25252F%25252Fexample.com%252CWebsite%252C%257Ehttps%25253A%25252F%25252Fexample.com%25252Fnews%252CNewsletter%252C%257Ehttps%25253A%25252F%25252Fexample.com%25252Fhello%252CSay%252520hello%252C&width=900&height=1300&dpi=96&waitMs=2000&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=use-jump-page)

::: details Lolly Work에서 조직이 관리하는 링크
만료, 철회 또는 비밀번호가 필요한 공유를 위해 Lolly Work는 공유 세션, 도구, 카탈로그 에셋의 관리형 링크를 제공해요. 이 링크들은 조직의 서비스를 통해 연결되고 조직의 접근 규칙을 따라요. 위의 자체 완결형 링크와는 별개예요. 링크를 철회해도 누군가 이미 다운로드한 파일은 회수할 수 없어요. 링크 유형과 권한은 [렌더링과 공유](/info/manage/sharing.html)에 나와 있어요.
:::

### .lolly 파일

**Download .lolly**는 Share 대화상자의 **Editable file** 섹션에 있으며 현재 디자인을 파일 하나로 저장해요. 일반 카탈로그 아트도 이 기기의 이미지와 파일에 함께 포함돼요. 오래되었거나 사용할 수 없는 파일은 외부 참조로 남아요. 저장 전에 대화상자는 파일 크기, 포함된 파일 수, 참조하는 파일 수, 도구 포함 여부를 보여줘요. 기기에서 공유 시트를 지원하면 **Send to…**가 파일을 공유 시트(AirDrop, Android 공유)로 넘겨요.

**Projects**의 폴더 메뉴에서 **Download project (.lolly)**를 누르면 폴더 전체를 파일로 저장해요. 다른 사람이 폴더 안의 모든 세션에서 작업을 이어갈 수 있어요. 배치 세션은 제외되며 안내에 제외된 수가 표시돼요. 같은 메뉴의 **Download originals**는 각 항목을 개별 파일로 담은 일반 zip을 만들어요.

파일을 보내기 전에 세 가지를 결정해요.

- **이름을 포함할지 여부.** [프로필](/info/profile.html)에서 **Use my details to create**가 켜져 있을 때만 이름, 이메일, 조직이 기록돼요. 꺼져 있으면 파일에는 Lolly로 만들었다는 사실과 만든 시각만 기록돼요.
- **제외된 아트를 포함할지 여부.** 라이선스가 있는 아트와 브랜드로 잠긴 아트는 기본적으로 제외돼요. 기록된 라이선스를 Lolly가 아직 읽을 수 없는 카탈로그 작품도 마찬가지예요. 디자인에서 이런 아트를 사용하면 대화상자에 개수가 표시되고 *Download without them* 또는 *Include and download*를 선택할 수 있어요. 포함하면 `.lolly`를 여는 누구에게나 해당 파일이 전달돼요. 권리 정보가 전혀 기록되지 않은 카탈로그 작품은 포함되며, 보내기 전에 확인할 수 있도록 대화상자에 각각 표시돼요. 파일의 `CREDITS.txt`에는 포함된 항목과 제외된 항목이 이유와 함께 나와 있어요. 규칙은 [창작물 권리와 크레딧](/info/creative-rights.html)에서 설명해요.
- **도구를 포함할지 여부.** **Include the tool**은 도구 자체의 파일을 함께 묶어서 해당 도구가 없는 기기에서도 디자인을 열 수 있게 해요. 포크 같은 사용자 지정 도구에서는 처음에 체크돼 있고, 서명된 카탈로그에 나열된 도구에서는 체크돼 있지 않아요. 서명된 카탈로그가 없는 빌드에서는 모든 도구를 사용자 지정 도구로 취급해요.

**파일 열기.** 데스크톱 및 모바일 앱에서는 `.lolly`를 더블클릭하거나 탭하고, **Open with Lolly**를 선택하거나 공유 시트에서 Lolly로 보내세요. 웹 앱에서는 **Open**을 누르거나 Lolly에 파일을 끌어다 놓으세요. 어느 방법이든 먼저 파일의 매니페스트를 읽고, 아무것도 기록하기 전에 크기와 내용, 수행할 작업을 보여줘요.

::: warning 도구를 설치하면 해당 코드가 실행돼요
파일에 아직 없는 도구가 들어 있으면 **Trust this tool?**에서 도구와 작성자를 보여주고, 열면 기기에서 도구 자체의 코드가 실행된다고 알려줘요. **Trust & install**을 누르면 진행해요.
:::

거절해도 작업물은 Projects에 저장되며 도구를 추가할 때까지 기다려요. 코드가 모듈로 배포되는 도구는 아직 이 방법으로 설치할 수 없어서 같은 방식으로 거절돼요.

::: details .lolly에 담기는 내용과 파일을 여는 방식
`.lolly`는 Lolly 번들의 확장자예요. `format`은 `manifest.json`에 있는 필드로, 번들 안의 내용을 나타내요.

- **공유 디자인**(`lolly-share`)에는 저장된 세션 하나, 그 안에 포함된 파일, 여전히 참조를 통해 연결되는 항목의 영수증이 담겨요. 도구와 디자인 시스템도 담을 수 있어요. 열면 새 프로젝트가 추가되고 기존 세션을 덮어쓰지 않아요.
- **공유 프로젝트**(`lolly-share`, 종류 `project`)에는 Projects의 폴더가 담겨요. 하위 폴더, 그 안의 모든 세션과 타일, 거기에 보관된 이미지가 포함돼요. 열면 폴더의 사본이 추가돼요. 각 세션은 `sessions/<key>.json`으로 담기고 타일은 `thumbs/` 아래에 들어가요. 프로젝트 파일을 지원하기 전 버전의 Lolly는 업데이트를 요청해요.
- **디자인 시스템 팩**(`lolly-brand`)에는 토큰이 담기며 글꼴, 로고, 게시된 버전, 보관된 리소스도 포함될 수 있어요. 팩을 열면 별도의 이름이 있는 디자인 시스템을 추가하고 해당 시스템을 활성화해요.
- **워크스페이스 또는 인스턴스 팩**은 도구, 카탈로그 에셋, 선택적으로 인스턴스 주소가 선언된 `lolly-brand`예요. 팩을 불러오면 이전에 불러온 단일 워크스페이스 오버레이가 교체되고, 미리보기에 기기 전체에 미칠 영향이 표시돼요.

기기 전체 백업은 `.lolly`가 아니에요. `LollyTools-….zip`(형식 `lolly-backup`)으로 유지되며 **Settings → Storage → Import data…**에서 복원해요. 압축한 도구 폴더도 `.zip`으로 유지돼요. 형식에 관한 참조는 [데이터 전송](/info/data-transfer.html)에 있어요.

`.lolly`는 일반 zip이에요. 안을 보려면 확장자를 `.zip`으로 바꾸세요. 직접 추가한 이미지는 `assets/uploads/` 아래에, 카탈로그 아트는 `assets/catalog/` 아래에 있어요. `manifest.json`에는 모든 파일이 나열되고 README는 이 파일이 무엇인지 설명해요.

macOS, Windows, Linux, iOS, Android 모두 이 형식을 등록해요. 데스크톱 파일 관리자는 파일을 Lolly 문서로 표시하고, GNOME Files는 저장된 세션 자체의 썸네일을 보여줄 수 있어요. Lolly Design System Setup에서 열 때 공유 디자인에 디자인 시스템이 포함돼 있으면 디자인 시스템 동작을 추천하지만, **Open shared design**을 숨기지는 않아요.

iOS나 Android에서 다른 앱으로부터 전달받는 문서는 48 MB로 제한되며 앱에서 이를 알려줘요. 전달할 때 파일의 바이트를 앱 경계 너머로 복사해요. Lolly 안의 **Open**에는 이 제한이 없으므로 더 큰 번들은 이 버튼으로 여세요.

확인하면 Lolly가 번들을 한 번 압축 해제하고 검증해요. 에셋은 라이브러리로 이동하며, 체크섬을 대조해 기기에 이미 있는 파일을 재사용해요. 세션에는 새 ID가 부여되어 Projects에 저장되므로 같은 파일을 두 번 열 수 있어요. 도구가 없는 세션은 그곳에서 기다려요. 100 MB를 넘는 파일은 대용량으로 표시하고, 브라우저 저장소가 보고한 여유 공간이 파일에 필요한 공간보다 작으면 미리보기에서 경고해요. 저장을 확정하기 전에 무결성 검사 대상인 모든 부분을 확인하고, 손상된 사본은 아무것도 남기지 않고 거절해요.
:::

링크와 파일 모두 스냅샷을 전달해요. 실시간 편집에 대해서는 [함께 작업하기](/info/collaborate.html)에서 두 기기 사이의 비공개 collab과 선택 사항인 Lolly Work를 통한 업무 collab을 다뤄요.

<!--i:eti-images-->
## 에셋 - 나만의 라이브러리

**Lolly Assets**(`#/a`)에는 도구에서 사용할 수 있는 브랜드 로고, 이미지, 오디오, 모션이 종류별로 정리돼 있고 직접 추가한 파일도 있어요. 업로드한 파일은 기기에 저장돼요. Lolly Work를 쓰는 조직은 자체 접근 규칙을 적용한 공유 카탈로그를 제공할 수도 있어요([조직에서 Lolly 사용하기](/info/organisation.html)).

![브랜드의 색상 견본과 글꼴, 직접 업로드한 파일이 있는 Assets](/t/url-shot?url=%2F%23%2Fa%3Fsection%3Dswatches%2Cfonts&width=1440&height=900&dpi=96&waitMs=2400&css=.plat-swatch-grid~%2A%2C.cat-group%3Anot%28%5Bdata-group%3Dswatches%5D%2C%5Bdata-group%3Dfonts%5D%29%7Bdisplay%3Anone%7D&walker=1&format=svg&localize=1&dark=1&filename=assets)

- <!--i:upload--> **파일 가져오기.** 이미지, SVG, 오디오 클립, 동영상, Lottie, PDF 또는 PowerPoint 덱을 업로드 영역에 놓거나 클릭해서 선택하세요. 파일은 즉시 Assets와 모든 도구의 에셋 선택기에 나타나요. 여러 페이지가 있는 PDF나 `.pptx`는 보관할 페이지나 슬라이드를 물어보고, 각각을 SVG 에셋으로 만들어요. 도구 안에서 추가한 이미지는 **My images**에 원본 그대로 보관되므로 이미지의 Content Credential도 계속 검증돼요. 아주 큰 파일일 때만 크기를 조정할지 물어봐요. **Settings → Storage**에서 **My images**의 저장 용량을 확인할 수 있어요. 기기 저장 공간 외에는 용량 제한이 없어요. 업로드할 때 EXIF와 GPS 데이터를 제거하려면 **Settings → Feature flags**에서 **Strip metadata from uploads**를 켜세요. 어느 쪽이든 Content Credentials는 유지돼요.
- <!--i:star--> **자주 쓰는 항목을 즐겨찾기에 추가하기.** 에셋이나 브랜드 색상 견본에 별표를 붙이면 모든 선택기의 맨 위에 고정돼요.
- <!--i:folder--> **정리하기.** 에셋을 다른 그룹으로 옮기거나 사용하지 않는 공유 브랜드 에셋을 숨기거나(**Show hidden**으로 다시 표시해요) 직접 업로드한 파일을 삭제하세요. Projects와 같은 선택 막대로 선택한 전체 항목을 처리할 수 있어요.
- <!--i:layers--> **동영상에서 배경 제거하기.** 동영상의 세부 정보를 열거나 에셋 선택기에서 카드를 우클릭한 뒤 **Remove background…**를 선택하세요. **On-device model**은 복잡한 장면에서 피사체를 오려내요. **Colour key**는 그린 스크린처럼 조명이 균일한 배경을 제거하며 다운로드가 필요 없어요. **Tolerance**, **Softness**, **Spill removal**로 가장자리를 조정해요. **Resolution**(360, 480, 720 또는 1080p, 원본 해상도를 넘지 않음)으로 세부 표현과 속도 사이의 균형을 맞춰요. 오려낸 결과는 투명도가 있는 애니메이션 WebP나 PNG로 원본 옆에 저장돼요. 원본의 Content Credential은 재료 정보로 결과물에 함께 포함돼요. 이것이 일반 편집으로 유지되는 이유는 [한 번 생성하고 동일하게 렌더링하기](/info/ai-features.html)에서 설명해요.

### 팔레트와 글꼴을 어디서나 사용하기

Assets의 **Swatches** 패널은 브랜드의 색상을 보여줘요. 브랜드 색상, 직접 추가한 색상, 색상 램프와 스펙트럼이 포함돼요. Lolly가 인터페이스용으로 따로 관리하는 역할 색상(텍스트, 표면, 가장자리, 컬러웨이의 주 색상, 다른 이름으로 복사된 브랜드 색상)은 패널 아래의 회색 **Show colour roles** 카드 안에 있어요.

각 색상도 다른 에셋처럼 카드로 표시돼요. 하나를 클릭해 세부 정보를 열거나, 몇 개를 선택해 다운로드하거나, 다른 도구에서 읽을 수 있는 형식으로 전체 팔레트를 다운로드하세요.

- <!--i:code--> **Design tokens (JSON)**, **CSS variables**, **CSS classes**는 스타일시트나 빌드에 사용해요. sRGB보다 넓은 색상은 넓은 색역의 값을 유지해요. CSS는 hex 다음에 그 값을 지정하고, JSON은 hex와 함께 넓은 색역의 색상, CMYK 배합, 별색 잉크를 보관해요.
- <!--i:palette--> **Adobe Swatch Exchange (.ase)**는 Illustrator나 Photoshop에 사용해요. CMYK 배합으로 고정된 색상은 해당 CMYK 견본으로, 별색 잉크는 이름이 있는 별색 견본으로, sRGB보다 넓은 색상은 Lab으로 전달돼요.
- <!--i:pentool--> **GIMP palette (.gpl)**는 GIMP나 Inkscape에 사용하며, **SCSS variables**와 함께 모두 sRGB로 저장돼요.

![Swatches 패널 - 위쪽에 나란히 있는 팔레트 다운로드 버튼 다섯 개와 그 아래 세부 정보를 여는 칩으로 표시된 모든 브랜드 색상](/t/url-shot?url=%2F%23%2Fa%3Fsection%3Dswatches&width=1440&height=900&dpi=96&waitMs=1800&css=.cat-group%3Anot%28%5Bdata-group%3Dswatches%5D%29%7Bdisplay%3Anone%7D&cropSelector=%5Bdata-group%3Dswatches%5D&walker=1&format=svg&dark=1&filename=use-swatch-downloads)

::: details 여러 색상을 선택하거나 색상 하나의 세부 정보 열기
각 카드의 점으로 색상을 선택하세요. Shift를 누른 채 두 번째 점을 클릭하면 그 사이의 모든 색상이 선택돼요. 빈틈에서 선택 상자를 끌거나 카드에 포커스가 있을 때 Cmd/Ctrl+A를 눌러도 돼요. 막대에는 같은 여섯 형식을 제공하는 **Download as…**, **Copy hex**, **Favourite**가 있어요. 형식을 고르기 전에 메뉴에서 어떤 형식에도 담을 수 없는 색상(Transparent는 색상이 없어요), 넓은 색역의 색상을 sRGB 대체값으로 저장하는 형식(SCSS와 GIMP), CMYK와 별색 값을 담는 형식(JSON과 .ase)을 알려줘요. 카드 하나를 우클릭하면 그 색상에 같은 동작을 적용할 수 있어요.

색상 세부 정보를 열면 미리보기가 해당 색상으로 채워지고 **Linked values**(CMYK 배합이나 별색 잉크, 특정 색 공간이나 인쇄기용으로 작성된 값, 디자인 토큰), **Every notation**(hex, OKLCH, Display-P3 등, 각각 복사 버튼 포함), **Plotted on a colour space**, **Tones**, **Readability**가 펼쳐져요. 화살표 키로 팔레트를 차례로 이동하고, **Copy link**로 색상을 공유하고, **Open in Colour Lab**으로 해당 색상을 열어 작업을 이어가요.
:::

브랜드 서체는 **Fonts** 패널에 나열되고, 서체마다 **download**가 있어요. 내려받아 기기에 설치하거나 인쇄소에 전달할 수 있어요.

<a id="give-your-other-apps-the-brand"></a>

### 디자인 앱

**설정 → 연결된 서비스 → 디자인 앱**

데스크톱 앱에서 프로그램을 활성화해 브랜드 색상을 보내세요.

GIMP · Inkscape · Krita · LibreOffice · Blender

<!--i:eti-grid-->
## 격자를 나에게 맞게 설정하기

- <!--i:star--> **사용하는 도구를 즐겨찾기에 추가하기.** 카드를 우클릭하고 **Add to favourites**를 선택하세요. 도구가 격자 위쪽 띠에 큰 타일로 표시돼요. 이 띠는 [즐겨찾기](/info/favourites.html)에서 다뤄요.
- <!--i:eyeoff--> **쓰지 않는 도구 숨기기.** 카드를 우클릭하거나 여러 개를 선택한 뒤 **Hide tool**을 선택하세요. 격자에서 사라지고 격자에 입력해서 찾을 때도 나오지 않아요. 도구가 격자에서 빠지며 격자에 입력해도 더 이상 검색되지 않아요. 끝에 있는 회색 **Show hidden tools (N)** 타일을 누르면 숨긴 도구가 흐리게 다시 표시되고, 각 도구 메뉴에 **Unhide tool**이 있어요. 숨기기는 내 격자에만 적용돼요. 링크나 북마크로는 계속 도구를 열 수 있어요.
- <!--i:sliders--> **원하는 대로 배치하기.** **View options**에서 레이아웃(**Grid**, **Card**, **List**), 카드 크기와 밀도, 정렬 순서, 카테고리 필터를 설정해요.

![숨긴 도구가 표시된 Tools 격자의 끝부분: 흐리게 보이는 Wordmark 카드 옆에 도구를 다시 표시한 회색 타일이 있고, 현재 Hide hidden tools로 표시돼요](/t/url-shot?url=%2F%23%2F&width=1440&height=680&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&drive=click%3A.gtile--hiddenbox%3Bpress%3AEnd%3Bwait%3A800%3Bhover%3A.gtile--hiddenbox%3Bwait%3A300&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&rasterDpi=96&dark=1&filename=misc-hidden-tools)
<!--
SHOT NOTE (misc-hidden-tools): the trailing `press:End` is required. The
hidden box and the revealed cards live at the very END of the grid, and
clicking the box runs applyView(), which re-lays the grid out and drops the
scroll back to the top - so without it the frame published the TOP of the
gallery under a caption about its bottom. `press:` with no `on=` goes to the
keyboard, and the End key with focus on the just-clicked box scrolls the
document; the walker then anchors the body walk to that band.
The tile reads "HIDE hidden tools" in the shot, not "Show" - it is a toggle and
the recipe has just pressed the tile. The alt says so rather than quoting the resting
label the prose above already gives.
The recipe hides nothing itself. The lolly-demo catalog the captures pin
ships Wordmark hidden (`defaultHiddenTools` in its assets index.json), so a
fresh profile already has one hidden tool and the recipe only clicks the grey
reveal tile (`.gtile--hiddenbox`, confirmed in gallery.ts). It used to tick
the QR Code card and press the bulk bar's Hide button first; under lolly-demo
that published Wordmark dimmed and QR Code not, under a caption naming QR
Code, so the steps were dropped rather than relied on. QR Code was hidden
in that run too: the End scroll had left the pointer over its card, and a
hovered hidden card lifts its dimming (gallery.css), so it read as a normal
tool. The closing `hover:` puts the pointer back on the reveal tile, which
keeps every revealed card dimmed.
-->

**여러 카드를 한 번에 처리하기.** 각 카드의 체크박스를 선택하거나, 빈 공간에서 선택 상자를 끌거나, Shift/Cmd를 누르고 클릭하면 해당 보기에서 사용할 수 있는 동작이 막대에 나타나요.

- **Tools와 Utilities:** Favourite, Hide, Available offline, **View sessions**(해당 도구로 만든 세션만 표시하는 Projects), 카드 하나에 대한 Copy link가 있어요.
- **Assets:** 어떤 선택에도 Favourite와 Hide를 쓸 수 있어요. Duplicate, Download, Delete는 선택한 항목이 모두 직접 업로드한 파일일 때만 나타나요. 공유 디자인 시스템 에셋은 영구적으로 유지하기로 정해진 항목이기 때문이에요.
- **Projects:** [작업물 찾기와 복구](/info/find-your-work.html#find-something-you-saved)를 참고하세요.

![도구 두 개를 선택한 갤러리의 선택 막대: Available offline, View sessions, Favourite, Hide를 제공해요](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%21important%7D&drive=click%3A%5Bdata-select%3D%22qr-code%22%5D%3Bclick%3A%5Bdata-select%3D%22gradient%22%5D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&dark=1&filename=misc-bulkbar-gallery&cropSelector=.gallery-bulkbar)
<!--
SHOT NOTE (misc-bulkbar-gallery): drive targets `[data-select="qr-code"]` /
`[data-select="gradient"]` - the `.tile-check[data-select="<ref>"]` checkbox button
confirmed directly in views/gallery.ts's card markup (the same attribute
cardMarkup gives every tile), so these two clicks tick both cards without
opening either tool.

SHOT NOTE (misc-sessions-by-tool, NOT PUBLISHED): the "View sessions" result
had a recipe of its own (`/#/p?tools=qr-code,d3`, views/projects.ts's
toolsBodyHtml()), dropped here because it has no `drive=` that can
manufacture its own content - a saved session isn't a click away, it has to
already exist, and build-docs-shots.ts gives every shot a fresh
`browser.newContext()`. It would publish an empty list. Same dependency the
`projects` shot (now on find-your-work.md) carries; revisit if the pipeline gains a
storage-seeding hook.
-->

**View sessions**는 선택한 항목이 있을 때만 나타나요. 선택하지 않은 카드 하나를 우클릭하면 **N saved sessions**에서 해당 도구의 저장된 세션 목록을 볼 수 있어요. 이 목록에서 세션을 삭제하면 휴지통으로 옮겨져요.

<!--i:eti-layers-->
## 휴대폰에서 사용하기

화면이 좁으면 레이아웃이 한 열로 바뀌어요.

- 위쪽의 **컨트롤은 시트로 바뀌고** 아래 가장자리에 끌기 손잡이가 생겨요. 손잡이를 끌면 **peek**, **half**, **full** 위치에 맞춰지고, 탭하면 접거나 펼칠 수 있어요. 미리보기는 아래 공간을 채우고 편집하는 동안 계속 보여요.
- 떠 있는 **Export** 버튼은 형식, 크기, 복사, 저장, 다운로드가 있는 내보내기 시트를 열어요. 시트 뒤쪽 배경을 탭하면 닫혀요.

![휴대폰 너비 화면의 도구 - 위쪽에는 시트 형태의 컨트롤, 아래에는 생성된 팔레트로 채워진 미리보기, 아래쪽 가운데에는 떠 있는 렌더 알약이 있어요](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3Df97316%26harmony%3Dadjacent-3%26steps%3D9&width=430&height=900&dpi=192&waitMs=2200&walker=1&format=svg&dark=1&filename=vt-phone-palette)

<!--i:eti-copy-->
## 폴더블과 iPhone Duo

폴더블, iPhone Duo 또는 정사각형에 가까운 터치 화면에서 Lolly는 도구를 두 창으로 배치해요.

- **한쪽에는 컨트롤, 다른 쪽에는 캔버스.** 컨트롤은 그림을 그리는 손의 반대편에 놓여요. **Settings → Accessibility**에서 **Dominant hand**를 고르거나 컨트롤 맨 위의 **Swap sides**를 누르세요. 오른쪽에서 왼쪽으로 쓰는 언어에서는 양쪽이 반대로 배치돼요.
- **구분선은 접히는 부분이에요.** 기기가 접히는 위치를 알려주면 두 창이 그 위치에서 만나므로 컨트롤이나 아트워크가 접힌 선 위에 놓이지 않아요. 연속된 화면에서는 구분선을 너비의 3분의 1, 절반, 3분의 2 위치로 끌 수 있어요. Lolly는 이 기기에서 보기별 선택을 기억해요.
- **탁자 위에서 사용하기.** 기기를 반쯤 열고 접힌 선이 화면을 가로지르면 위쪽 절반에는 캔버스가, 접힌 선 아래에는 컨트롤이 놓여요. 발표할 때는 위쪽에 슬라이드가 있고, 아래에는 노트, 다음 슬라이드, **Back**, **Next**가 있어요. Sequence에서는 위에 미리보기가, 아래에 타임라인이 있어요.
- **Lolly Design, Design System Setup, Assets.** Lolly Design에서는 Inspector, 레이어, 내보내기 패널이 캔버스 옆의 탭으로 표시돼요. 도구는 그림을 그리는 손 쪽인 캔버스 바깥 가장자리를 따라 배치돼요. 도구가 모두 들어가지 않으면 열이 스크롤되고, 가장자리의 흐림과 화살표가 나머지 도구가 있는 방향을 알려줘요. 탁자 위에서 쓸 때는 도구가 캔버스 아래쪽을 따라 놓여요. Lolly Design System Setup은 한쪽에 Board를, 다른 쪽에 연 작업 공간을 둬요. Assets에서는 에셋의 세부 정보가 라이브러리 옆에 열리므로 다음 에셋을 탭하면 같은 위치에 표시돼요.
- **접힌 선 위에는 아무것도 놓이지 않아요.** 기기가 접힌 위치를 알려주면 대화상자는 컨트롤이 있는 쪽 페이지에 열려요. 홈 화면 아래쪽의 검색 상자와 검색 결과도 마찬가지예요. 평면 화면에서는 가운데에 표시돼요.
- **접어도 아무것도 잃지 않아요.** 기기를 접거나 펴거나 돌려도 문서, 선택 영역, 확대/축소, 입력 중인 필드가 유지되고 커서도 제자리에 있어요.

폴더블의 바깥 화면은 위에서 설명한 휴대폰 레이아웃을 유지해요. 분할 화면의 절반을 차지한 Lolly 창도 마찬가지예요.

<!--i:eti-smile-->
## 설정, 소리, 편의 기능

**Settings**는 홈 화면 아래쪽에 있으며 개인 정보, 디자인 시스템, 접근성, 저장소, 오프라인 다운로드를 담고 있어요. [Lolly Settings](/info/dashboard.html)에서 모든 탭을 안내해요.

- **개인 정보와 프로필 사진**은 이메일 서명이나 배지처럼 이를 사용하도록 만들어진 도구에 채워져요. 자세한 내용은 [프로필](/info/profile.html)에서 다뤄요.
- **Accessibility**에는 편의를 위한 스위치 네 개가 있어요. **Reduce motion**, **Hide colourful previews**, **High contrast**, **Large text**예요. 작업물 주변의 앱만 바꾸며 도구 캔버스나 내보내기에는 영향을 주지 않아요. 그 옆의 **Dominant hand**는 두 창에서 컨트롤이 놓일 쪽을 정해요.
- **Sound**는 동작에 맞춰 부드러운 보조음을 재생하고, **Neurospicy Mode**는 집중을 돕는 잔잔한 트랙을 재생해요. 둘 다 **Settings → Accessibility**나 프로필 메뉴에서 켜기 전까지는 꺼져 있어요. Sound 스위치 아래의 **Sound shape** 슬라이더는 부드럽고 둥근 물방울 소리(Bouba)부터 건조한 틱 소리와 긁는 소리(Kiki)까지 소리를 조절하며, 가운데에는 Lolly의 차임 소리가 있어요. Neurospicy의 트랙에는 Lolly의 생성형 스테이션인 **Lolly Sings**와 그 장르들, 세 개의 **Lofi stations**가 포함돼요. 스테이션은 재생하는 동안 음악을 끝없이 만들어요. 각 스테이션에는 드럼과 질감 컨트롤(Lofi에는 분위기도 포함), 지금 듣는 곡을 공유하는 링크, 곡을 에셋에 저장하는 버튼이 있어요. 곡이 만들어지는 방식은 [생성형 음악](/info/generated-music.html)에서 설명해요. Utilities의 **Music generator**(`#/music`)에서 직접 곡을 구성할 수 있어요.
- **Available offline**은 연결이 끊기기 전에 앱의 나머지 부분, 도구, 카탈로그, 가이드를 다운로드해요. Lolly를 웹 앱으로 설치하려면 브라우저의 설치 버튼을 쓰거나 휴대폰에서 *Add to Home Screen*을 사용하세요. 설치한 앱은 전체 화면으로 실행되고 다시 온라인 상태가 되면 자동으로 업데이트돼요.
- **Settings → Feature flags**의 **Performance UI**는 앱의 모습을 단순하게 바꿔 화면을 그리는 데 드는 비용을 줄여요. 도구 캔버스와 내보내기 결과는 그대로예요. 느린 기기에서는 Lolly가 이 모습을 자동으로 켜고 이유를 **Undo**, **Keep**과 함께 알려줘요([Performance UI](/info/configuration.html#curating-what-people-see)).
- **Storage**는 Lolly가 이 기기에 보관하는 내용을 보여줘요. [브라우저 데이터를 지우면](/info/find-your-work.html#if-you-clear-your-browser-data)에서는 지울 때 무엇이 삭제되는지 설명하고, [개인정보 처리방침](/info/privacy.html)에서는 앱이 가져오거나 보내는 모든 것을 나열해요.

::: note 업데이트 후 보기를 불러오지 못할 때
업데이트 직후 패널이 비어 있거나 "failed to fetch" 메시지가 나오면 보통 한 번 새로고침해서 해결할 수 있어요. 저장한 작업물, 세션, 디자인 시스템은 기기에 저장돼 있어서 영향을 받지 않아요. 추가한 뒤 한 번도 저장하지 않은 이미지만 다시 추가해야 할 수 있어요.
:::

<!--i:eti-map-pin-->
## 다음에 살펴볼 내용

- **[Lolly Design: 자유 캔버스](/info/design.html)**: 캔버스, 도형, 타임라인, 덱 발표를 다뤄요.
- **[Batch와 Lolly Multi-edit](/info/batch.html)**: 한 디자인의 여러 버전을 만들거나 저장된 여러 디자인을 함께 편집해요.
- **[파일 내보내기](/info/exporting.html)**: 형식, 크기, 인쇄 단위, 투명도, 동영상을 선택해요.
- **[디자인 가져오기](/info/design-import.html)**: Figma, Penpot, Illustrator, InDesign, Affinity, DXF 파일을 Lolly Design으로 가져와 편집을 계속해요.
- **[템플릿](/info/templates.html)**: 도구를 시작할 때 쓸 수 있도록 저장해 둔 출발점이에요.
- **[넓은 색역과 HDR](/info/hdr-editing.html)**: Lolly Design과 Lolly Darkroom에서 원본 이미지의 정밀도를 유지해요.
- **[작업물 찾기와 복구](/info/find-your-work.html)**: 각 항목의 위치와 다른 기기로 옮기는 방법을 다뤄요.
