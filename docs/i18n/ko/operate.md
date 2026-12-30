# 배포

Lolly는 Kubernetes, 서버 한 대, 클라우드 계정, YunoHost, 정적 호스트에서 실행할 수 있어요. [lolly.tools](https://lolly.tools/)의 앱은 설정이 필요 없으니, 자체 주소, 디자인 시스템, 공유 워크스페이스가 필요할 때 배포하세요.

## 실행할 수 있는 두 가지

- ![Lolly 갤러리의 Design 도구](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly 웹 앱](/info/deployment.html)** 어느 웹 서버에나 올릴 수 있는 정적 파일이에요. 작업물은 각자의 브라우저에 남아요.
- ![Lolly Work 콘솔의 개요 페이지](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** 같은 앱에 로그인, 공유 프로젝트, 브랜드 라이브러리, 승인, 서버 내보내기를 맡는 서버가 더해져요.

## 가진 환경에 맞게 고르기

::: cards
- <!--i:eti-hexagon--> **[Kubernetes와 Rancher](/info/work-platform-deployment.html)** 클러스터, PostgreSQL, 신원 제공자가 필요해요. 서명된 Helm 차트로 Lolly Work를 설치해요.
- <!--i:eti-monitor--> **[서버 한 대](/info/work-ready-made-package.html)** Docker가 있는 Linux 컴퓨터와 도메인이 필요해요. HTTPS와 비밀번호 로그인을 갖춘 Lolly Work를 쓸 수 있어요.
- <!--i:eti-layers--> **[AWS 또는 MulgaDC Spinifex](/info/work-aws-compatible.html)** 서버를 만들 수 있는 계정이 필요해요. 클러스터나 가상 머신 한 대에서 Lolly Work를 쓸 수 있어요.
- <!--i:eti-globe--> **[UpCloud 또는 Evroc](/info/work-cloud-deployment.html)** 계정과 OpenTofu 또는 Terraform이 필요해요. Lolly Work를 설치할 수 있는 새 서버와 방화벽이 만들어져요.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** YunoHost 서버와 전용 도메인이 필요해요. YunoHost 계정으로 로그인하는 Lolly Work를 쓸 수 있어요.
- <!--i:eti-file--> **[정적 호스트](/info/deployment.html#build-the-files)** 웹 서버나 CDN이 필요해요. 온라인에서든 방화벽 안에서든 웹 앱만 쓸 수 있어요.
:::

클러스터에서 웹 앱만 실행하려면 [웹 앱 전용 차트](/info/build-kubernetes.html)를 쓰세요. 데스크톱 앱과 모바일 앱을 나눠 주려면 [내 기기에서 Lolly 사용하기](/info/install.html)부터 보세요.

## 먼저 Lolly Work 써 보기

::: cards
- <!--i:eti-eye--> **[공개 데모](/info/start/what-lolly-work-does-today.html#try-the-demo)** 브라우저에서 샘플 마케터나 관리자로 로그인해 보세요.
- <!--i:eti-hexagon--> **[Helm 명령 하나](/info/work-platform-deployment.html#try-it-with-one-command)** 샘플 사용자가 있는 관리 콘솔을 데이터베이스 없이 내 클러스터에 설치해요.
- <!--i:eti-cpu--> **[내 컴퓨터](/info/work-install.html#1-try-it-on-your-computer)** Node로 소스에서 로컬 사본을 실행해요.
:::

## 설치한 뒤에

::: cols
## 인스턴스 구성하기

- [첫 설정](/info/work-customer-setup.html)
- [모든 설정](/info/work-configuration.html)
- [싱글 사인온과 SCIM](/info/work-enterprise-identity.html)
- [서명된 내보내기](/info/work-c2pa.html)
- [앱이 접속할 수 있는 외부 서비스](/info/connector-origins.html)

## 계속 운영하기

- [업그레이드, 백업, 복구](/info/work-operations.html)
- [지표와 알림](/info/work-metrics.html)
- [사용 현황 대시보드](/info/work-telemetry.html)
- [앞단에 CDN 두기](/info/work-edge-cdn.html)
- [감사 로그](/info/work-audit.html)

## 점검과 빌드

- [각 패키지가 통과한 검증](/info/work-official-installations.html)
- [각 부분이 맞물리는 방식](/info/work-deployment.html)
- [프로덕션 전 점검](/info/work-production-readiness.html)
- [앱 직접 빌드하기](/info/build-guide.html)
:::
