# 작업물 찾기와 복구

Lolly는 작업한 브라우저나 앱에 작업물을 보관해요. 표에서 해당하는 경우를 찾으세요.

| 한 일 | 찾아볼 곳 |
|---|---|
| **다른 이름으로 저장**이나 **저장**을 눌렀어요 | [**프로젝트**](#find-something-you-saved) |
| **다운로드**를 눌렀어요 | [다운로드 폴더](#find-a-file-you-downloaded)와 **애셋** |
| 저장하지 않았고, [자동으로 저장되는 도구](#which-tools-save-as-you-work)였어요 | **프로젝트**와 [**기록**](#go-back-to-an-earlier-version) |
| 저장하지 않았고, 다른 도구였어요 | 작업하던 탭. 탭을 닫기 전까지만 남아요 |
| 앱에서 삭제했어요 | [**휴지통**](#get-back-something-you-deleted). 30일 동안 있어요 |

::: figure find-your-work-places
Lolly가 작업물을 보관하는 곳
:::

[Sync](/info/sync.html)를 켜 두면 다른 기기에도 작업물이 있어요.

::: details Lolly Work에서 공유된 작업물 찾기(선택 사항)
조직의 Lolly에 로그인하고 **프로젝트 → 팀 프로젝트**를 보세요. 접근 권한이 있는 세션이 어느 기기에서나 보여요. 로그인해도 개인 작업물이 돌아오지는 않아요.

[Lolly Work의 공동 작업](/info/collaborate.html#collabs-through-lolly-work-optional)에서는 떠나기 전에 **Saved to work**가 나올 때까지 기다리세요. 공유 프로젝트가 보이지 않으면 워크스페이스가 맞는지 확인한 다음 운영자에게 접근 권한을 문의하세요. 브라우저 데이터를 지워도 조직 서버의 사본은 없어지지 않아요.
:::

<!--i:eti-search-->
## 저장한 작업물 찾기

1. 도구 왼쪽 위의 **홈**을 누르세요.
2. **프로젝트** 탭을 여세요. 휴대폰에서는 폴더 아이콘이에요.
3. 프로젝트의 폴더를 열거나, 화면 아래의 검색 막대에 입력하세요.

항목 이름은 직접 입력한 파일 이름이고, 입력하지 않았으면 도구 이름이에요. 항목을 열면 모든 설정이 되돌아와요.

찾는 항목이 없으면 이렇게 해 보세요.

- [휴지통](#get-back-something-you-deleted)을 보세요.
- 폴더 안에서 검색하면 그 폴더와 하위 폴더만 찾아요. 나머지도 찾으려면 **모든 프로젝트 검색…**을 고르세요.
- 다른 브라우저, 비공개 창, 다른 기기는 빈 상태로 시작해요. [Sync](/info/sync.html)를 쓰거나 [작업물을 옮기세요](#move-your-work-to-another-device).
- 지금 연 계정과 워크스페이스가 맞는지 확인하세요.

::: details 프로젝트에서 할 수 있는 일

- **폴더.** 세션을 폴더에, 폴더를 다른 폴더에 넣을 수 있어요. 타일을 폴더로 드래그하거나 **이동…**을 고르세요. 그러면 메시지에 **실행 취소**가 나와요.
- 오른쪽 위의 슬라이더 모양 버튼인 **보기 옵션**에 **그리드**, **카드**, **목록**이 있어요. 이름, 추가한 날짜, 마지막 수정, 크기로 정렬할 수 있고, 폴더 안에서는 도구로도 정렬할 수 있어요.
- **새 애셋**은 선택 창을 열어요. 저장된 템플릿으로 시작하려면 **템플릿**을 고르세요.
- 컴퓨터에서 **여러 개 선택하기**: 타일에 체크하거나, 드래그해서 둘러싸거나, Shift를 누른 채 클릭하세요. 그런 다음 **선택 항목 렌더링**, **이동…**, **새 폴더**, **삭제**를 고르세요.
- **함께 편집**은 세션 2~8개를 나란히 열어요. **시트로 편집**은 선택한 항목을 배치 그리드의 행으로 열어요.
- **폴더 렌더링**은 폴더와 하위 폴더의 모든 세션을 `.zip` 하나로 내보내요.
- **타일 메뉴**에는 **링크 공유**, **이름 바꾸기**, **복제**, **이동…**이 있어요. 타일을 오른쪽 클릭하거나 휴대폰에서 **•••**를 누르세요. 링크에는 기기의 이미지가 들어가지 않아요. [작업물 공유하기](/info/using.html#sharing-your-work)를 참고하세요.
- **세션 보기**는 고른 도구로 만든 작업물만 보여 줘요. 먼저 갤러리에서 도구에 체크하세요.

![프로젝트의 보기 옵션](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## 탭을 닫거나 도구를 떠났다면

- **탭을 닫았어요.** 저장하지 않은 작업물은 없어져요. [자동으로 저장되는 도구](#which-tools-save-as-you-work)에서 한 작업물은 **프로젝트**에서 열 수 있어요.
- **페이지를 새로고침했어요.** 설정은 되돌아와요. 자동으로 저장되지 않는 도구에서는 기기에서 넣은 이미지와 파일, 150자가 넘는 한 줄 텍스트가 없어져요.
- **홈이나 앱의 뒤로 버튼을 눌렀어요.** 저장하지 않은 편집이 있으면 Lolly가 물어봐요. **저장하고 나가기**는 저장하고, **그래도 나가기**는 버려요.

::: warning 탭을 닫을 때는 물어보지 않아요
탭 닫기, 새로고침, 브라우저의 뒤로 버튼은 확인을 묻지 않아요. 도구를 떠나기 전에 **다른 이름으로 저장**이나 내보내기 패널의 **저장**을 누르세요.
:::

**실수로 ‘그래도 나가기’를 골랐다면** **기록** 페이지를 열고 **변경 사항**에서 편집을 찾아 **사본으로 열기**를 누르세요. 버린 편집은 자동으로 저장되는 도구에서만 30일 동안 기록에 남아요.

::: details 자동으로 저장되는 도구
웹 앱에서는 Lolly Design, Lolly Chart, Text, QR 코드처럼 문서를 만드는 모든 도구가 작업하는 동안 저장돼요. 처음 무언가를 바꾸면 작업물이 **프로젝트**에 추가돼요.

이런 경우에는 자동으로 저장되지 않아요.

- Redact나 사인처럼 내가 가져온 파일을 다루는 도구. Lolly는 그 파일의 사본을 절대 보관하지 않아요.
- Record나 Lolly 화면 캡처처럼 녹음하거나 녹화하는 도구
- Countdown처럼 바꿀 것이 없는 도구
- 데스크톱 앱과 모바일 앱
- 다른 사람과 실시간으로 함께 작업하는 동안의 모든 도구

홈 화면에서 도구를 다시 열면 새 작업물이 시작돼요. 이전 작업물은 **프로젝트**에서 여세요.

**3D와 Lolly Darkroom**은 불러온 3D 모델이나 LUT 같은 파일을 보관하지 않아요. 도구가 그 파일을 다시 요청하니 원본을 보관하세요.

**Sync를 켜 두면** 작업물이 다른 기기에도 전달돼요. 이전 버전은 만든 기기에 남아요.

**탭 두 개에서 작업하면** 마지막에 저장한 쪽이 남아요. 다른 쪽 작업물은 기록의 **보호된 초안**에 있고 **초안을 사본으로 열기**로 열 수 있어요.
:::

::: details 직접 저장해야 할 때
편집 컨트롤 옆의 메모가 무엇을 보관해야 하는지 알려 줘요.

- **내 파일을 다루는 도구:** 설정을 저장하고 원본 파일을 보관하세요.
- **녹음, 녹화 도구나 ‘저장’이 없는 유틸리티:** 떠나기 전에 결과를 저장하거나 다운로드하세요.
- **초대받은 비공개 공동 작업:** 내가 가진 것은 임시 사본이에요. 세션이 끝나기 전에 내 사본을 저장하세요. 문서와 기록은 초대한 사람에게 있어요.
:::

<!--i:eti-download-->
## 다운로드한 파일 찾기

브라우저의 다운로드 목록을 보세요. 브라우저는 파일을 어디에 두었는지 Lolly에 알려 주지 않아요.

파일이 보이지 않으면 도구를 떠나기 전에 **다운로드** 아래의 **다운로드 재시도**를 누르세요. Chrome, Edge 같은 Chromium 브라우저에서는 **파일 저장…**으로 폴더를 고를 수 있어요.

Lolly에도 이런 것이 남아요.

- **파일의 사본**은 **애셋**의 **내 업로드**에 있어요. 동영상이나 50 MB가 넘는 파일은 먼저 물어보고, zip 파일은 복사하지 않아요. 사본을 남기지 않으려면 **설정 → 환경설정 → 내 렌더**에서 **내 렌더를 라이브러리에 저장**을 끄세요.
- **최근 다운로드 24개의 설정**은 **프로젝트**의 **최근 내보내기**에 있어요. 기기에서 넣은 이미지와 파일은 들어 있지 않아요.

::: details 데스크톱 앱과 모바일 앱에서

- **데스크톱:** 파일은 **다운로드** 폴더 안의 **Lolly** 폴더로 가요. **다운로드** 아래의 **폴더에서 보기**를 누르거나, **Window**나 **내보내기** 메뉴에서 **Open Exports Folder**를 고르세요. 이름이 같은 두 번째 파일은 “name (1)”처럼 저장돼요.
- **iPhone과 iPad:** 이미지와 동영상은 **사진** 앱으로 가요. 모든 파일은 **파일** 앱의 **Lolly** 아래에도 있어요. Lolly는 사진 앱에 추가할 수는 있지만 라이브러리를 읽을 수는 없어요. 다른 파일이거나 권한이 없으면 공유 시트가 열려요. 권한을 바꾸려면 기기에서 **설정 → 앱 → Lolly → 사진**을 여세요.
- **Android:** 공유 메뉴가 열려요. 파일을 보낼 곳을 고르세요.

iPhone, iPad, Android에서는 새 파일이 이름이 같은 이전 파일을 대체해요.
:::

<!--i:eti-history-->
## 이전 버전으로 돌아가기

[자동으로 저장되는 도구](#which-tools-save-as-you-work)에서 할 수 있어요.

1. **실행 취소**와 **다시 실행** 옆의 시계 모양 버튼 **기록**을 누르세요. 휴대폰에서는 먼저 **•••**를 누르세요.
2. 날짜와 시간으로 버전을 찾으세요.
3. **사본으로 열기**를 누르세요. 사본은 **프로젝트**에 생기고, 열어 둔 작업물은 그대로예요.

버전을 남겨 두려면 **Name version**을 누르고 이름을 입력한 다음 **Keep milestone**을 누르세요.

어느 도구에서나 **실행 취소**로 마지막 변경 100개까지 되돌릴 수 있어요. 도구를 떠나거나 새로고침하면 없어져요. Sync를 켜 두면 [**이전 사본 복원**](/info/sync.html#how-sync-keeps-your-work-safe)으로 기기의 모든 것을 이전 날짜로 되돌릴 수 있어요.

::: details 기록 패널과 기록 페이지
**패널.** Lolly Design에서는 **기록**이 상단 막대에 있어요. **실행 취소**가 없는 도구에서는 **홈** 옆에 있어요.

- **자동 체크포인트** 행은 작업하는 동안 생겨요. **저장된 버전** 행은 직접 저장한 시점이에요.
- **보호된 초안**에는 체크포인트 사이의 최신 편집이 있어요.
- **Lolly Compare**와 **애셋 확인**은 버전을 고르는 데 도움이 돼요.
- **이 기기의 모든 기록**은 모든 작업물을 보여 줘요.

**페이지.** 웹 앱에서는 홈 화면 오른쪽 위의 시계 버튼을 누르거나 `#/history`를 여세요.

- **최근**에는 작업물이 있고 **재개**로 이어서 할 수 있어요.
- **변경 사항**에는 체크포인트, 다운로드, Convert 결과가 있어요. 다운로드에는 **Reopen settings**가 있어요.
- **Milestones**에는 이름 붙인 버전이 있어요.

데스크톱 앱과 모바일 앱에서는 시계 버튼이 **최근 작업**을 열고, 최근에 저장한 세션과 내보내기를 보여 줘요.

**버전을 보관하는 기간.** 자동 체크포인트는 최근 한 시간은 1분에 하나, 최근 하루는 한 시간에 하나, 30일 동안은 하루에 하나, 그 뒤로는 일주일에 하나씩 남겨요. 저장한 버전과 이름 붙인 버전은 모두 남아요. 작업물을 삭제하면 버전도 **휴지통**으로 가요.

기록이 가득 차면 30일 동안 열지 않은 작업물의 가장 오래된 자동 체크포인트부터 없애요. 저장한 내용은 그래도 현재 작업물로 남고, 버전으로 보관하지 못했으면 기록에 메모가 나와요.
:::

<!--i:eti-folder-move-->
## 다른 기기로 작업물 옮기기

| 하려는 일 | 쓸 것 |
|---|---|
| 여러 기기를 똑같이 유지하기 | [Sync](/info/sync.html) |
| 한 번에 모두 옮기기 | 아래의 **내 데이터 내보내기** |
| 디자인이나 프로젝트 하나 보내기 | [.lolly 파일](/info/using.html#the-lolly-file) |

1. 이전 기기에서 **설정 → 환경설정 → 저장 공간**을 열고 **다른 기기로 이동** 아래의 **내 데이터 내보내기**를 누르세요. `.zip` 파일 하나가 나와요.
2. 그 파일을 새 기기로 복사하세요.
3. 새 기기의 같은 곳에서 **데이터 가져오기…**를 누르고, 파일을 고른 다음 **가져오기**를 누르세요.

가져와도 아무것도 삭제되지 않아요. 두 기기에 같은 항목이 있으면 나중에 저장한 쪽이 남아요. 새 기기의 내 정보는 그대로 있고, 빈 칸만 채워져요.

::: details 백업 파일에 들어 있는 것

- **들어 있는 것:** 프로필, 폴더, 휴지통, 템플릿, 즐겨찾기, 저장된 세션, 업로드한 이미지와 글꼴과 로고, 다운로드 사본, 디자인 시스템, 환경설정, Convert 결과, 웹 앱의 버전 기록.
- **들어 있지 않은 것:** 로그인 정보, 키, Sync 암호 문구, 최근 다운로드 목록, 오프라인 다운로드, AI 모델.
- **버전 기록**은 이 파일에만 들어 있고, Sync나 `.lolly` 파일에는 없어요. 기록이 너무 크면 가장 오래된 자동 체크포인트부터 빠지고, 몇 개가 빠졌는지 내보낼 때 나와요.
- **Sync 사본**도 **데이터 가져오기…**로 열 수 있어요. 암호화한 사본에는 암호 문구가 필요해요.
- **내 데이터 내보내기 & 전체 렌더링**은 저장된 세션을 모두 완성된 파일로 만든 두 번째 zip을 추가해요.
- **터미널 앱**에는 자체 백업 형식이 있고, 다른 앱은 이 형식을 읽지 못해요.

전체 형식은 [데이터 전송](/info/data-transfer.html)에 있어요.
:::

<!--i:eti-globe-->
## 브라우저 데이터를 지우면

::: warning 이 사이트의 데이터를 지우면 작업물도 없어져요
Lolly는 작업물을 되살릴 수 없어요. 먼저 **설정 → 환경설정 → 저장 공간**에서 **내 데이터 내보내기**를 누르고 파일을 다른 곳에 보관하세요.
:::

저장한 작업물, 이미지, 글꼴, 디자인 시스템, 버전 기록, 오프라인 다운로드가 없어져요. 다운로드한 파일, **내 데이터 내보내기**로 만든 파일, [Sync](/info/sync.html) 사본, 공유한 링크는 남아요.

![휴대폰에서 본 설정의 저장 공간](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

저장 공간 맨 아래의 **내 데이터 모두 지우기**는 단어를 입력하게 하고 Sync를 꺼요. 그런 다음 브라우저에서 같은 것들과 함께 프로필, 설정, 휴지통, Convert 결과, AI 모델도 없애요.

**공간이 부족하면** 브라우저가 Lolly의 저장 공간을 스스로 비울 수 있어요. 작업물을 남겨 두도록 브라우저에 요청하려면 **설정 → 환경설정 → 오프라인 사용 가능**을 열고 **다운로드 보호**를 누르세요. 거기에 **Protected**가 보이면 브라우저가 동의한 거예요. 아니라면 최근에 내보낸 파일을 보관하세요.

웹 브라우저를 비워도 데스크톱 앱과 모바일 앱에는 영향이 없어요. 공간을 비우는 버튼은 [설정](/info/dashboard.html#storage)에 있어요.

::: details 데스크톱 앱과 모바일 앱이 저장된 세션을 두는 곳
저장된 세션마다 파일 하나가 `saved-state` 폴더에 있어요.

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, 또는 `$XDG_DATA_HOME` 아래의 같은 경로
- iPhone, iPad, Android: ‘파일’ 앱에 보이지 않는 앱 자체 저장소

세션 이미지는 `saved-state/previews/`에 있어요. 업로드한 이미지와 디자인 시스템은 앱의 내부 저장소에 있어요. 터미널 앱과 명령줄은 [같은 폴더를 읽어요](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## 삭제한 항목 되찾기

삭제한 뒤 나오는 메시지에서 **실행 취소**를 누르세요. 나중이라도 30일 안에는 이렇게 할 수 있어요.

1. **프로젝트**, **애셋 → 내 업로드**, **설정 → 환경설정 → 저장 공간** 중 한 곳에서 **휴지통**을 여세요.
2. 항목 옆의 **복원**을 누르세요. 원래 폴더로 돌아가요.

저장된 세션, 폴더, 업로드, 글꼴은 휴지통으로 가고, 세션의 버전 기록도 거기에 남아요. **영구 삭제**와 **휴지통 비우기**는 항목을 완전히 없애요.

::: warning 바로 없어지는 것도 있어요
디자인 시스템, 로고, 프로필 사진은 휴지통으로 가지 않아요. 명령줄과 터미널 앱에서도 바로 삭제돼요.
:::

휴지통에 없는 것은 **내 데이터 내보내기** 파일이나 Sync의 **이전 사본 복원**으로 되살릴 수 있어요.
