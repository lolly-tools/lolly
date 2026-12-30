# 신뢰

Lolly는 사용자의 기기에서 파일을 만들어요. 여기 가이드에서는 그 방식과 직접 확인하는 방법을 설명해요.

> **Lolly에서 인터넷은 선택이에요. 도움이 될 때 쓰고, 통제권은 절대 내주지 마세요.** 고른 글꼴, 찾아본 장소, 공유한 링크까지, 온라인에서 일어나는 일은 모두 사용자가 요청했기 때문이에요. 사용자가 보내거나 Sync처럼 내보내는 기능을 켜지 않으면 만든 것은 기기를 떠나지 않아요. 앱은 기기 내 AI 모델을 다운로드하기 전에 묻고, Lolly Design System Setup은 Google에서 글꼴을 가져오기 전에 물어요. 엿듣는 사람은 없어요. 오프라인으로 바꿔도 가진 것은 모두 계속 작동해요. **자유는 달콤해요.**

<!--i:eti-checklist-->
## 지금 확인할 수 있는 것

::: cards
- <!--i:eti-lock--> **[파일은 내 곁에](/info/privacy.html)** 계정도 분석 도구도 없어요. 개인정보 처리방침에 앱이 보낼 수 있는 모든 요청이 나열돼 있어요.
- <!--i:eti-stamp--> **[파일의 출처](/info/content-credentials-identity.html)** 내보낸 파일은 기본적으로 Content Credentials로 서명되고, 이전 자격 증명도 유지돼요.
- <!--i:eti-search--> **[파일 속 숨겨진 데이터](/info/verify-yourself.html)** 사진이나 PDF에 든 위치, 이름, 편집 기록을 보고 제거하세요.
- <!--i:eti-sparkles--> **[AI가 만든 것](/info/ai-features.html)** Lolly가 생성한 이미지에는 AI가 만들었다는 표시가 붙어요.
- <!--i:eti-award--> **[사용한 소재의 작가](/info/creative-rights.html)** Lolly가 소재마다 라이선스를 기록하고 필요한 크레딧을 나열해요.
- <!--i:eti-globe--> **[서버가 볼 수 있는 것](/info/server-surface.html)** 서비스마다 무엇을 받고 데이터를 얼마나 보관하는지 설명해요.
:::

<!--i:eti-stamp-->
## 어떤 파일이든 확인하기

[Lolly Verify](/#/verify)에 파일을 끌어다 놓으세요. 확인은 기기에서 실행돼요.

![AI가 만든 폭풍 이미지를 연 Lolly Verify. 자격 증명이 온전하고 파일은 바뀌지 않았어요](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

각 결과의 의미는 [Lolly Verify가 확인하는 것](/info/what-verify-checks.html)에서 설명해요.

<!--i:eti-building-->
## 조직이 서버를 운영할 때

Lolly Work 서버는 로그인과 승인 같은 관리 대상 작업을 감사 로그에 남겨요. 어떤 앱 버전이 연결하는지, 로그인한 동안 어떤 기기에서 쓰는지도 기록해요. 사용 횟수에는 도구 ID와 파일 형식만 들어가고 입력한 내용은 절대 들어가지 않으며, 조직이 이 기능을 끌 수 있어요. 앱은 연결할 때 이 내용을 알려줘요. [텔레메트리와 대시보드](/info/work-telemetry.html)를 참고하세요.

<!--i:eti-search-->
## 모든 가이드

::: cols
## 내 파일과 데이터

- [개인정보 처리방침](/info/privacy.html)
- [직접 검증하기](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [창작물의 권리와 크레딧](/info/creative-rights.html)
- [작업물 가져오고 내보내기](/info/data-transfer.html)
- [콘텐츠 주권](/info/content-sovereignty.html)

## 우리가 믿는 것

- [신조](/info/tenets.html)
- [AI에 대한 우리의 입장](/info/ai-stance.html)
- [사칭이 아닌 입력](/info/input-not-impersonation.html)
- [AI 없는 Lolly](/info/without-ai.html)
- [포용적 디자인](/info/inclusive-design.html)
- [동의한 적 없는 거래](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [거인의 어깨 위에서](/info/shoulders-of-giants.html)

## 보안 검토용

- [보안과 검증](/info/security.html)
- [위협 모델](/info/threat-model.html)
- [서버 공격 표면](/info/server-surface.html)
- [Lolly Work 플랫폼 보안](/info/work-security-platform.html)
- [데이터가 저장되는 곳](/info/work-data-lifecycle.html)
- [AI 표시와 EU AI법](/info/eu-ai-act.html)
- [Lolly가 파싱하는 모든 형식](/info/parser-inventory.html)
- [Lolly Verify의 AI 증거](/info/verify-ai-evidence.html)
- [Content Credentials 엔지니어링](/info/content-credentials-engineering.html)
:::

---

Lolly는 [오픈 소스](https://github.com/lolly-tools/lolly)이고, 한번 나온 버전은 계속 무료로 쓸 수 있어요. 라이선스는 [Lolly와 다른 제품 비교](/info/positioning.html)에 있어요.

**우리가 쓰려고 Lolly를 만들었어요.** SUSE에는 외부 서비스에 아무것도 넘기지 않고 만든, 브랜드에 맞는 파일 수천 개가 필요했어요. 그래서 모든 작업을 기기에서 하는 도구를 만들고, 우리가 만드는 다른 모든 것처럼 오픈 소스로 공개했어요. 매일 쓰기 때문에 계속 유지 관리해요. **아무 의무도 없어요:** 여기 있는 모든 것은 우리가 있든 없든 동작해요.

코드와 맞지 않는 페이지를 찾으셨나요? [이슈를 열어](https://github.com/lolly-tools/lolly/issues) 주시면 바로잡을게요.
