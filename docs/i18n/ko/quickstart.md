# 시작하기

완성된 작업물을 열어 문구를 바꾸고 내 것으로 내보내세요. 계정은 필요 없어요.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[예시 더 보기](/info/examples.html) · [단계별로 첫 파일 만들기](/info/make-something.html) · [Lolly란?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## 브랜드 적용하기

lolly.tools는 샘플 디자인 시스템인 [Lolly Demo](/info/lolly-demo.html)로 열려요. 내 디자인 시스템을 설정하면 모든 도구가 내 색상, 글꼴, 로고를 써요.

![새 디자인 시스템의 Lolly Design System Setup Colours 공간: 실시간 색상 칩 하나, 입력란 하나, 첫 결정에 필요한 전부예요](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start)을 열고 가진 것으로 시작하세요.

- <!--i:palette--> **색상 하나.** 대표 색상을 고르세요. Lolly가 그 색상으로 라이트와 다크 모습을 갖춘 팔레트를 만들어요.
- <!--i:upload--> **토큰 파일.** **추가 위치…**에서 Penpot이나 Tokens Studio의 토큰 파일, SVG, `LollyBrand` 팩을 가져올 수 있어요.
- <!--i:pentool--> **완성된 디자인.** Lolly Design에서 **디자인 가져오기**를 선택하고 [Figma, Penpot, Illustrator, InDesign, PowerPoint 파일](/info/design-import.html#what-comes-in-from-each-app)을 여세요.
- <!--i:document--> **브랜드 가이드라인.** [브랜드 가이드라인에서 디자인 시스템으로](/info/onboard-a-brand.html)에서 아이덴티티 전체를 옮기는 방법을 다뤄요.

색상 하나만 정하고 끝내도 돼요. 각 룸은 [Lolly Design System Setup](/info/brand-studio.html)에서 설명해요.

::: details 디자인 시스템 확인, 전환, 공유하기
- 사용 중인 디자인 시스템은 **설정 → 디자인 시스템**에서 **확인**하세요.
- **전환**은 **설정 → 환경설정 → 디자인 시스템**에서 하세요. 조직 하나가 여러 개를 가질 수 있어요. [브랜드 아키텍처](/info/brand-architectures.html)에서 구성 방식을 비교해요.
- 디자인 시스템은 `LollyBrand` 파일로 **공유**하세요. 동료가 파일을 가져오면 같은 색상, 글꼴, 규칙을 쓰게 돼요.
- **관리형 디자인 시스템**은 조직에서 제공하고 자물쇠가 표시돼요. 편집하려면 사본을 만드세요.

![설정의 ‘디자인 시스템’ 탭. 사용 중인 디자인 시스템이 표지와 페이지로 표시돼요](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details 개발자용: 명령줄에서 브랜드 팩 빌드하기
`ingest:brand`는 `tokens.json`, `$metadata.json`이 있는 토큰 세트 폴더, `project.penpot` 아카이브를 읽어요.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate`는 브랜드를 프로필로 등록하고 카탈로그를 빌드해요. 새 팩을 쓰려면 `LOLLY_PROFILE=acme`로 실행하세요. [구성](/info/configuration.html)과 [디자인 토큰](/info/design-tokens.html)을 참고하세요.
:::

<!--i:eti-folder-move-->
## 이미 가진 작업물 가져오기

- <!--i:pentool--> **디자인**은 텍스트와 레이어를 편집할 수 있는 상태로 Lolly Design에서 열려요. [디자인 가져오기](/info/design-import.html)에 각 형식이 나열돼 있어요.
- <!--i:document--> **덱.** PowerPoint 파일을 끌어다 놓아 슬라이드를 쓰거나, [덱 전체를 내 디자인 시스템으로 옮기세요](/info/rebrand.html).
- <!--i:layers--> **데이터.** 표를 붙여넣거나 CSV 파일을 끌어다 놓아 차트, 일정표, 티켓 묶음을 채우세요.

파일은 기기에서 읽어요. 웹사이트에서 [링크로 Lolly에 파일을 열](/info/url-app-links.html#open-a-file-from-a-link) 수도 있어요.

<!--i:eti-repeat-->
## 대량으로 만들고 공유하고 자동화하기

포스터 하나와 스프레드시트의 행 네 개:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)에서 **행마다 하나씩 만드세요**.
- <!--i:link--> 다른 화면에서 같은 작업물이 열리는 **링크를 공유**하거나, [다른 사람이 바꿀 수 있는 부분을 정하세요](/info/create-a-tool.html).
- <!--i:download--> 인쇄, 화면, 동영상용으로 **내보내세요**. 크기와 형식은 [파일 내보내기](/info/exporting.html)에서 다뤄요.
- <!--i:cpu--> [AI 어시스턴트](/info/collaborating-with-agents.html), [명령줄](/info/cli.html), [MCP](/info/mcp.html)로 **자동화하세요**.
