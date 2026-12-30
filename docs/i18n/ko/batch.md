# Lolly Batch와 Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch**는 도시별 포스터처럼 디자인 하나로 여러 버전을 만들어요. **Lolly Multi-edit**은 새 날짜처럼 한 가지 변경을 저장된 여러 디자인에 적용해요.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## 한 디자인의 여러 버전 만들기

::: steps
- <!--i:eti-image--> **디자인 고르기.** 도구의 내보내기 패널에서 **Make many versions**를 누르거나, [Lolly Batch](/#/batch)를 열고 템플릿을 고르세요.
- <!--i:eti-table--> **행 채우기.** 직접 입력하거나, 스프레드시트에서 셀을 붙여넣거나, **CSV 가져오기**를 누르세요.
- <!--i:eti-eye--> **행 확인하기.** 템플릿 옆의 눈 아이콘을 누르세요.
- <!--i:eti-download--> **렌더링 누르기.** 모든 행이 `.zip` 하나로 다운로드돼요.
:::

![행마다 이름이 하나씩 있는 인증서 네 장의 Batch 시트](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

여러 채널, 크기, 언어로 하는 캠페인에는 [콘텐츠 매트릭스와 캠페인 팩토리](/info/content-factory.html)를 쓰세요.

::: details Excel, Google Sheets, Airtable에서 행 채우기
- 셀 묶음을 **붙여넣기** 하거나 `.csv` 또는 `.xlsx` 파일을 가져오세요. 가져온 행은 추가하거나 기존 배치를 바꿀 수 있어요.
- **시트 연결하기**는 **추가 작업**에서 **Connect sheet**를 고르세요. Google Sheets, Airtable, 통합 문서를 연결할 수 있어요.
- 그리드 아래의 **열**에서 더 많은 입력을 볼 수 있어요. 열의 **채우기** 버튼은 열 전체를 채우고, 거기 있는 **디자인 토큰**은 색상이나 크기를 토큰에 연결해요([여러 문서를 한 번에 연결하기](/info/token-workflows.html#link-many-documents-at-once)).
- 내보내기 설정이 있는 셀에 붙여넣으면 열마다 어떤 입력을 채울지 물어봐요.
:::

::: details 파일 이름, 형식, 크기 정하기
**렌더링** 옆의 **내보내기 설정**에 ZIP 파일 이름, 기본 형식, 단위, DPI가 있어요. 행을 CSV로 내보내거나 인쇄 시트로 보낼 수도 있어요.

행마다 너비, 높이, 단위, DPI를 다르게 하려면 **열**을 여세요. 형식, 크기, 파일 이름을 따로 정한 행에는 기본값이 적용되지 않아요.
:::

::: details 행과 셀 선택하기
- **행.** 행에 체크하거나, Shift를 누른 채 다른 체크박스를 클릭해 범위를 선택하세요. 맨 위 체크박스는 페이지 전체를 선택하고, **행 N개 모두 선택**은 다른 페이지까지 더해요. 그다음 **Apply to selected**, **입력 편집…**, **복제**, **제거**, **선택한 CSV 내보내기**, **선택한 행 인쇄**를 쓸 수 있어요. **제거 실행 취소**는 마지막에 제거한 행을 되돌려요.
- **셀.** 드래그하거나, Shift를 누른 채 클릭하거나, Shift+화살표 키를 쓰세요. **셀 복사**(Ctrl+C 또는 Command+C)로 스프레드시트에 붙여넣을 수 있어요. 값 하나를 붙여넣으면 선택한 셀이 모두 채워져요.
- **키.** Enter는 셀을 편집해요. Shift+Space는 행을 선택해요. Ctrl+A나 Command+A는 모든 페이지의 모든 셀을 선택하고, 체크박스에서는 모든 행을 선택해요. Escape는 선택을 해제해요.
:::

::: details 배치 저장하기, 폴더를 행으로 열기
**세션**은 그리드의 모든 행을 배치 하나로 프로젝트에 저장해요. 같은 메뉴의 **Folders…**는 프로젝트 폴더를 저장된 작업물마다 한 행씩 열어요.
:::

::: details 같은 설정 다시 쓰기
다운로드한 뒤 내보내기 패널의 **Make another**에서 두 가지 중 하나를 고를 수 있어요. **Same settings with a different file**은 출력 설정을 유지해요. **A different use for this piece**는 디자인을 Batch에서 열어 크기나 형식을 바꿀 수 있게 해요.

Batch에서 설정을 저장하려면 행을 선택하고 **추가 작업 → Saved setups**를 열거나 **Alt+Shift+R**을 누르세요. 저장되는 것은 템플릿 버전, 형식, 크기, 단위, DPI와 체크한 설정이고, 내용은 들어가지 않아요. **Pin**을 쓰면 최근 열 개 외에 최대 열 개를 고정해 둘 수 있어요.

**Apply to selected**는 렌더링하기 전에 파일 이름, 크기, 견본을 보여 줘요. 행이 실패하면 **다시 시도**가 원래 내용으로 다시 렌더링해요. 고친 내용을 쓰려면 행을 편집하고 **Review corrected row**를 고르세요.
:::

::: details Batch와 폴더 렌더링
저장된 작업물을 그리드 없이 다시 렌더링하려면 프로젝트에서 선택하고 **선택 항목 렌더링**을 고르거나 **폴더 렌더링**을 고르세요([저장한 것 찾기](/info/find-your-work.html#find-something-you-saved)).
:::

### 녹음에서 시작하기

강연이나 인터뷰를 인용 카드와 오디오그램으로 만드세요.

1. **추가 작업**, **Start from a recording** 순서로 고른 다음 오디오나 동영상 파일을 고르세요.
2. 구간마다 **재생**해 보고 쓸 것에 체크하세요.
3. **Quotes**, **Audiograms** 또는 둘 다 고른 다음 **추가**를 누르세요. 구간마다 행이 하나씩 생겨요.

음성 인식은 잘못 들을 수 있으니 이름과 숫자를 확인하세요.

::: details 파일 크기, 음성 모델, Content Credentials
Lolly는 구간을 기기에서 찾아요. 처음 실행할 때 음성 모델을 다운로드해요. 파일은 250 MB까지 쓸 수 있어요. 구간의 화살표를 누르면 시작과 끝이 한 단어씩 움직여요.

Quote 행은 말한 사람의 이름이 비어 있으니 직접 채우세요. Audiogram 행에는 자막이 있고 MP4로 렌더링되며, 소리 클립은 애셋에 저장돼요.

**Content Credentials**에 체크돼 있으면 클립과 오디오그램마다 [어떤 녹음에서 나왔는지 기록돼요](/info/exporting.html#content-credentials-c2pa). 터미널에서는 [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording)를 쓰세요.
:::

### 행별 컬러웨이와 테마

행마다 컬러웨이나 라이트, 다크를 다르게 하려면 CSV의 `_themes` 열을 쓰세요. 예를 들어 `{"":"dark","colourway":"beach"}`라고 적어요. 그리드에는 아직 이 컨트롤이 없어요. 저장된 작업물에서 만든 행은 저장할 때의 선택을 유지해요.

::: details 빈 셀, 오류, 터미널
빈 셀이나 `{}`는 디자인 시스템의 기본값을 써요. Lolly가 읽지 못하는 셀은 문제로 나열되고, 그 행에는 기본값을 써요.

터미널에서는 `lolly batch rows.csv --document=card.json`이 같은 열을 읽어요.

- `theme` 열에는 `beach`나 `dark` 같은 이름 하나를 넣어요. 디자인 시스템에 없는 이름이 있으면 파일을 쓰기 전에 배치가 멈춰요.
- `--theme=<name>`이나 `--_themes=<json>`은 모든 행에 적용돼요. 행에 셀 값이 있으면 그 값이 우선이에요.
- `--export=<format>`이나 `--format=<format>`은 모든 행의 형식을 정해요. 행에 `format` 셀이 있으면 그 값이 우선이에요.
- `--themes`는 테마마다 파일을 하나씩 쓰기 때문에 배치에서는 쓸 수 없어요.
:::

### 행마다 언어 지정하기

Certificate처럼 자체 문구가 있는 도구에는 `language` 열에 `de`, `ja`, `ar` 같은 코드를 넣을 수 있어요. 그러면 문구와 날짜가 그 언어로 나와요. 아랍어와 우르두어는 오른쪽에서 왼쪽으로 써요. 빈 셀은 앱의 언어를 쓰고, 번역이 없는 언어는 영어로 나와요.

### 행 번역하기

1. 행에 체크하고 **Translate**를 누르세요.
2. 언어를 고르세요. 언어마다 행의 사본이 생겨요.
3. **Exceptions**를 여세요. 시트에서 초안을 고치거나 **수락**을 누르세요.

컴퓨터의 Chrome과 Edge는 초안을 기기에서 작성하고, 텍스트를 어디에도 보내지 않아요. 다른 브라우저에서는 사람이 번역할 수 있도록 사본에 원래 텍스트가 남아요.

::: details 번역되는 범위와 번역가와 일하기
언어를 처음 쓸 때 그 언어가 브라우저에 다운로드돼요.

링크, `{{placeholders}}`, 행의 이름 필드에 있는 이름, 디자인 시스템의 **Writing** 룸에 있는 이름은 그대로 남아요. 행 안의 표와 이름 있는 필드가 없는 Design 레이어는 원래 텍스트를 유지해요.

**Exceptions**에는 아무도 수락하지 않은 초안, 바뀐 숫자, 잘렸거나 아주 작은 텍스트가 나열돼요. 다른 것을 가리는 텍스트는 찾지 못하니 미리보기도 보세요.

번역가에게 맡기려면 **Translate**를 다시 누르고 **내보내기**를 고르세요. 번역가가 CSV의 번역 열을 채우면 **가져오기**가 텍스트를 해당 행에 넣어요.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## 저장된 여러 디자인을 함께 편집하기

1. **프로젝트**에서 저장된 디자인을 2개에서 8개까지 선택하고 **함께 편집**을 고르세요. Batch에서는 행을 선택하고 **Edit side by side**를 고르세요.
2. **공유됨** 아래의 입력을 바꾸세요. 그 입력이 있는 모든 디자인이 바뀌어요.
3. 디자인 하나만 바꾸려면 그 카드를 클릭하세요.
4. **모두 저장**을 누르거나, **전체 다운로드**를 눌러 `.zip` 하나로 받으세요.

카드마다 자체 컬러웨이와 라이트 또는 다크 모양을 유지해요.

::: details 공유 입력, 개별 디자인, 키보드로 이동하기
- **공유됨**에는 디자인 두 개 이상에 공통된 입력이 있어요. 같은 도구로 만든 두 디자인은 모든 입력이 공통이에요.
- 디자인마다 접힌 카드가 있고, 그 안에 나머지 입력, 형식, 크기, **다운로드**가 있어요.
- 디자인의 텍스트, 가격, 로고를 클릭하면 그 입력으로 이동해요. **Alt+Click**은 **공유됨** 아래의 같은 입력으로 가요.
- **Alt+ArrowUp**과 **Alt+ArrowDown**은 이전이나 다음 디자인의 같은 필드로 이동해요.
- **입력값 필터링…**은 모든 카드를 한꺼번에 좁혀요. **공유됨** 아래의 **입력 동작**은 모든 디자인에 디자인 토큰을 연결해요.
- **페이지**로 여러 페이지가 있는 디자인을 넘겨 봐요. **Play / Pause**와 타임라인은 모든 동영상을 함께 재생해요.
:::

::: details 제한
- Lolly Multi-edit은 디자인을 최대 8개까지 열어요. 더 많으면 프로젝트에서 **시트로 편집**을 골라 Batch에서 행으로 여세요.
- `#/multi` 링크는 내 기기에서만 작동해요. 이 링크는 공유할 수 없어요.
- 폴더는 Multi-edit에서 열리지 않아요. 검색 막대로도 Multi-edit을 찾을 수 없어요.
:::

<!--i:eti-map-pin-->
## 다음에 살펴볼 내용

- [파일 내보내기](/info/exporting.html)
- [템플릿](/info/templates.html)
- [작업물 찾기와 복구](/info/find-your-work.html)
