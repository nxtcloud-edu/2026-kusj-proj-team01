> 이 문서는 개발 단계의 실행 방법과 제작 기록을 보존한 자료입니다. 현재 서비스와 실행 방법은 [프로젝트 소개](../README.md)를 참고하세요.

# 2026-kusj-proj-team01

This repository is for the Korea University Sejong AI Team Project - Team 01.

## 1차 팀 공유판

Phase 1~2-C를 완료했다. 사계절 캠퍼스와 두 학생 외형, 공책형 게임 안내서, 인게임 HUD와 이벤트, 학년 결산, 최종 보고서, 엔딩 컬렉션과 명예의 전당을 제공한다. Phase 2-D 프롤로그와 교수 대화는 후속 작업이다.

| 학년 | 계절 | 배경 |
| --- | --- | --- |
| 1 | 봄 | `spring-campus-single-banner.png` |
| 2 | 여름 | `summer-campus-shared.png` |
| 3 | 가을 | `autumn-campus-final.png` |
| 4 | 겨울 | `winter-background.png` |

메인에서 게임을 시작하고 캐릭터를 선택한다. 좌우 화살표 또는 A/D로 이동하고, Space·↑·W로 점프, ↓·S로 슬라이딩, Shift로 부스터, P·Esc로 일시정지한다. 모바일은 스와이프와 화면 버튼을 지원한다. 선택 이벤트에서는 A/B 또는 1/2와 화면의 선택지를 사용한다.

엔딩은 대기업 합격, 중소기업 합격, 취업 준비생, 졸업 유예, 석사과정 입학, 박사과정 입학의 6종이다. 명예의 전당과 발견 기록은 브라우저 로컬 저장소를 사용한다. 같은 주소와 브라우저 프로필에서 기록을 이어 볼 수 있다. 모바일은 브라우저 에뮬레이션으로 확인했으며 실기기 검증은 남아 있다.

## 1차 팀 공유판

Phase 1~2-C를 완료했다. 사계절 캠퍼스와 두 학생 외형, 공책형 게임 안내서, 인게임 HUD와 이벤트, 학년 결산, 최종 보고서, 엔딩 컬렉션과 명예의 전당을 제공한다. Phase 2-D 프롤로그와 교수 대화는 후속 작업이다.

| 학년 | 계절 | 배경 |
| --- | --- | --- |
| 1 | 봄 | `spring-campus-single-banner.png` |
| 2 | 여름 | `summer-campus-shared.png` |
| 3 | 가을 | `autumn-campus-final.png` |
| 4 | 겨울 | `winter-background.png` |

메인에서 게임을 시작하고 캐릭터를 선택한다. 좌우 화살표 또는 A/D로 이동하고, Space·↑·W로 점프, ↓·S로 슬라이딩, Shift로 부스터, P·Esc로 일시정지한다. 모바일은 스와이프와 화면 버튼을 지원한다. 선택 이벤트에서는 A/B 또는 1/2와 화면의 선택지를 사용한다.

엔딩은 대기업 합격, 중소기업 합격, 취업 준비생, 졸업 유예, 석사과정 입학, 박사과정 입학의 6종이다. 명예의 전당과 발견 기록은 브라우저 로컬 저장소를 사용한다. 같은 주소와 브라우저 프로필에서 기록을 이어 볼 수 있다. 모바일은 브라우저 에뮬레이션으로 확인했으며 실기기 검증은 남아 있다.

## Campus Run 로컬 실행

Node.js 18 이상이 필요합니다. Windows에서는 `START_GAME.cmd`를 실행하거나,
이 폴더의 터미널에서 `node scripts/serve.mjs`를 실행한 뒤
[http://127.0.0.1:4180](http://127.0.0.1:4180)에 접속합니다.
게임 실행에 필요한 Three.js는 저장소에 포함되어 있습니다.

전 학년 기본 수집품은 `?collectible=star`(기본, 별 포인트)와
`?collectible=legacy`(기존 코인 및 선택 연동 외형)로 비교할 수 있습니다. 캠퍼스 프리뷰와 함께 쓸 때는 `&`로 연결합니다.

일반 플레이에서는 선택지에 연결된 분류의 모델을 수집품마다 하나씩 뽑습니다.
이미 배치된 미획득 수집품과 새로 나오는 수집품에 모두 적용됩니다.
다음 선택으로 분류가 바뀌거나 14초가 지나면 외형이 갱신되고, 매핑이 없으면 별로 돌아갑니다.
유지 시간은 `dist/items.js`의 `ITEM_DURATION`, 분류별 상대 가중치는
`dist/collectible-models.js`의 `ITEM_WEIGHTS`에서 조정합니다. 수집품마다 80점과
`dist/core.js`의 `ITEM_REWARDS`에 정의한 개별 효과가 적용됩니다. 공중 보너스는 60점입니다.
GLB 로딩 실패 시 기존 분류 외형이나 기본 코인을 표시하고 원래 모델 ID로 보상을 지급합니다.

`?itemTest=all`로 들어가 캐릭터를 확인하면 16종 외형을 3차선에서 순서대로 반복 확인할 수 있습니다.
`academic`, `rest`, `social`, `economy`, `career`, `research` 또는 `basic`으로 범위를 줄이고,
`&itemTestYear=2`처럼 학년과 계절을 고를 수 있습니다. `P` 또는 `Esc`로 멈추거나 재개합니다.
테스트에서는 장애물, 교수 추격, 선택 이벤트, 보상 및 기록 저장 없이 외형을 확인합니다.

`dist/index.html`이 게임 진입점이고 `dist/game.js`가 러닝, 화면, 게임 진행을 연결합니다.
`dist/`의 게임 파일은 수정 대상이므로 Git에 함께 올립니다.

### 비교 프리뷰

같은 로컬 주소에 다음 파라미터를 붙여 기본판과 비교할 수 있다. 프리뷰 모듈과 배포용 에셋은 모두 `dist/`에 포함된다.

| 파라미터 | 모드 |
| --- | --- |
| `?campus=3d` | 3D 캠퍼스 |
| `?campus=2.5d` | 일러스트 기반 2.5D 캠퍼스 |
| `?campus=hybrid` | 2D 레이어와 3D 러너를 겹친 하이브리드 |
| `?campus=legacy` | 초기 3D 캠퍼스 |
| `?campus=simple&simpleBackground=single-banner` | 봄 Single Banner 비교 |
| `?campus=simple&simpleBackground=summer-shared` | 여름 Shared 비교 |
| `?campus=simple&simpleBackground=autumn` | 가을 합성본 비교 |

### 제작 자료와 검증 자료

팀원이 Git에서 받는 자료는 `dist/`의 실행판·비교 프리뷰, 테스트와 서버 스크립트, 프로젝트 문서, 그리고 `PROGRESS.md`에서 링크한 검증 캡처와 수치 기록이다.

최종 아이템 제작 원본과 재생성 자료는 작업 PC의 `building-assets/`에 보존한다. 이전 캠퍼스·투영 검증 자료는 `C:campus_runner_archiveuilding-assets/`에 같은 상대 경로로 백업했다. 배포용 캐릭터·UI 에셋은 `dist/assets/`에 있다.

### 비교 프리뷰

같은 로컬 주소에 다음 파라미터를 붙여 기본판과 비교할 수 있다. 프리뷰 모듈과 배포용 에셋은 모두 `dist/`에 포함된다.

| 파라미터 | 모드 |
| --- | --- |
| `?campus=3d` | 3D 캠퍼스 |
| `?campus=2.5d` | 일러스트 기반 2.5D 캠퍼스 |
| `?campus=hybrid` | 2D 레이어와 3D 러너를 겹친 하이브리드 |
| `?campus=legacy` | 초기 3D 캠퍼스 |
| `?campus=simple&simpleBackground=single-banner` | 봄 Single Banner 비교 |
| `?campus=simple&simpleBackground=summer-shared` | 여름 Shared 비교 |
| `?campus=simple&simpleBackground=autumn` | 가을 합성본 비교 |

### 제작 자료와 검증 자료

팀원이 Git에서 받는 자료는 `dist/`의 실행판·비교 프리뷰, 테스트와 서버 스크립트, 프로젝트 문서, 그리고 `PROGRESS.md`에서 링크한 검증 캡처와 수치 기록이다.

최종 아이템 제작 원본과 재생성 자료는 작업 PC의 `building-assets/`에 보존한다. 이전 캠퍼스·투영 검증 자료는 `C:campus_runner_archiveuilding-assets/`에 같은 상대 경로로 백업했다. 배포용 캐릭터·UI 에셋은 `dist/assets/`에 있다.

## 담당 범위

| 담당 | 주요 역할 | 주로 수정하는 곳 |
| --- | --- | --- |
| 이윤성 | 팀 작업 조율, PR 통합·검증, 게임 기능 연결, 백엔드와 AWS 배포 관리 | `dist/game.js`, `scripts/`, `.github/workflows/`, 백엔드·배포 관련 파일 |
| 김우진 | 캐릭터 이동·속도·점프, 장애물·충돌·추격, 3D 플레이 | `dist/runner.js` 및 조작·장애물·3D 관련 파일 |
| 허은정 | 학년별 선택지와 결과, 선택 조합·확률, 능력치·엔딩 규칙 | `dist/scenarios.js`, `dist/core.js`, `tests/rules.test.mjs` |
| 정유림 | 게임 안의 시작·도움말·선택·결과 화면, 버튼·시각 요소·효과음 | `dist/ui.js`, `dist/index.html`, `dist/style.css` 및 게임 화면 관련 파일 |
| 양희지 | 서비스 소개 페이지, 게임 진입과 랭킹 화면, 전시용·게임용 S3 배포 | 소개 페이지용 `landing/`과 랭킹 관련 파일(추가 시), S3 배포 설정 |

양희지와 정유림은 게임 시작 버튼과 랭킹 화면이 기존 화면에 연결되는 위치를 함께 정합니다.

키보드의 러닝 키와 캔버스 스와이프는 `runner.js`에서, 화면의 터치 버튼은
`ui.js`에서 다룹니다. 이 입력들은 같은 이동 동작을 호출합니다.
시작·일시정지·선택·엔딩 사이의 진행이나 모듈 연결을 바꿔야 할 때는
`dist/game.js` 변경 범위를 이윤성과 맞춥니다.

## 브랜치와 통합 확인

## Step 14 인계 메모

- 별 포인트를 포함한 실행 수집품은 16종이며, `dist/core.js`의 `ITEM_REWARDS`와 `dist/collectible-models.js`에서 효과·모델 ID를 관리한다.
- 분류별 등장 가중치는 `dist/collectible-models.js`의 `ITEM_WEIGHTS`에서 조정한다. 선택지와 분류 연결은 `dist/collectible-models.js`의 매핑을 사용한다.
- 공통 점수는 아이템마다 80점이며 기존 코인·일괄 피로도·거리 보상은 적용하지 않는다. 유지 시간은 `dist/items.js`의 `ITEM_DURATION`(14초)이다.
- 추격·진급·엔딩 규칙은 `dist/core.js`, 선택지 결과는 `dist/scenarios.js`, 러닝·충돌·슬라이딩은 `dist/runner.js`와 `dist/characters.js`에서 수정한다.
- 로컬 실행: `node scripts/serve.mjs` 후 `http://localhost:8080/dist/` 접속. 핵심 테스트: `node tests/*.test.mjs` (PowerShell에서는 파일별 실행).
- 추후 조정 대상은 아이템 가중치, 아이템별 능력치, 선택지 결과 수치, 추격 난이도이며 이번 통합에서는 변경하지 않았다.
- 최종 제작 원본은 `building-assets/`에 두고, 이전 검증·대용량 자료는 프로젝트 외부 `C:\campus_runner_archive\building-assets`에 보관한다.

AI 도구는 저장소 루트에서 시작합니다. Kiro와 Codex는 [공동 개발 규칙](../AGENTS.md)을 읽고,
Claude Code는 [CLAUDE.md](../CLAUDE.md)를 통해 같은 규칙을 불러옵니다.
작업을 요청할 때 팀원 역할과 바꿀 기능을 함께 적어 주세요.

1. 최신 `main`을 받은 뒤 기능 브랜치를 만듭니다.
2. 새 JS 파일을 추가하면 그 파일을 사용하는 기존 모듈에서 `import`로 연결합니다.
   독립 화면이라면 사용자가 그 화면을 열 링크를 연결합니다. 경로와 파일명 대소문자를 확인합니다.
3. `node tests/rules.test.mjs`를 실행하고, 브라우저에서 기존 시작 버튼과 새 기능을 플레이합니다.
   파일을 여러 개 추가했다면 `git status --short`로 모두 커밋에 들어가는지 확인합니다.
4. 브랜치를 push한 뒤 `main`을 대상으로 PR을 엽니다. 새 기능으로 들어가는 방법과
   확인한 테스트를 PR에 적습니다. 이윤성은 변경을 검토하고, 필요하면 최신 `main`과
   합친 상태에서 시작 화면·조작·선택·엔딩을 다시 확인합니다.
5. GitHub Actions는 PR에서 게임 규칙과 주요 정적 파일의 HTTP 응답을 확인합니다.
   WebGL 화면과 실제 조작은 브라우저에서 확인합니다.

PR이 병합되면 팀 공용 `main`이 갱신됩니다. 각자 PC에서는 `git pull`로 받아오고,
공개 플레이 주소는 검증한 버전을 별도로 배포할 때 갱신합니다.
