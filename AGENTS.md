# CAMPUS RUN 공동 개발 규칙

## 수정하기 전에

1. 저장소 루트에서 `README.md`, 담당 파일, 변경하려는 함수의 호출부를 읽는다.
2. `git status --short --branch`로 작업 브랜치와 기존 변경을 확인한다. 최신 `main`에서 기능 브랜치를 만들고, 진행 중인 브랜치라면 최신 `main`에 같은 파일이나 함수가 바뀌었는지 살핀다. 다른 사람이 작업한 변경은 보존한다.
3. 작업 범위와 연결되는 파일을 짧게 알린다. 아래 공용 인터페이스를 바꿔야 하면 영향받는 담당자와 이윤성에게 변경 내용과 적용 순서를 먼저 공유한다.

## 파일과 역할

| 담당 | 주요 역할 | 주로 수정하는 곳 |
| --- | --- | --- |
| 이윤성 | 팀 작업 조율, PR 통합·검증, 게임 기능 연결, 백엔드와 AWS 배포 관리 | `dist/game.js`, `scripts/`, `.github/workflows/`, 백엔드·배포 관련 파일 |
| 김우진 | 캐릭터 이동·속도·점프, 장애물·충돌·추격, 3D 플레이 | `dist/runner.js` 및 조작·장애물·3D 관련 파일 |
| 허은정 | 학년별 선택지와 결과, 선택 조합·확률, 능력치·엔딩 규칙 | `dist/scenarios.js`, `dist/core.js`, `tests/rules.test.mjs` |
| 정유림 | 게임 안의 시작·도움말·선택·결과 화면, 버튼·시각 요소·효과음 | `dist/ui.js`, `dist/index.html`, `dist/style.css` 및 게임 화면 관련 파일 |
| 양희지 | 서비스 소개 페이지, 게임 진입과 랭킹 화면, 전시용·게임용 S3 배포 | 소개 페이지용 `landing/`과 랭킹 관련 파일(추가 시), S3 배포 설정 |

양희지와 정유림은 게임 시작 버튼과 랭킹 화면이 기존 화면에 연결되는 위치를 함께 정합니다.

담당 기능을 완성하는 데 필요한 파일은 추가할 수 있다. 변경 범위를 기능 하나에 맞추고, 공용 파일을 건드릴 때는 변경하는 함수와 이유를 PR에 적는다.

## 호환성

- `dist/`는 브라우저가 직접 읽는 정적 게임 소스다. 기존 ES 모듈 방식을 사용하고, JS import에는 파일명 대소문자와 상대 경로, `.js` 확장자를 맞춘다. 새 파일과 호출부, HTML 링크 또는 에셋 경로 변경을 같은 PR에 올린다. 빌드 도구나 새 의존성이 필요하면 먼저 팀에 영향 범위를 설명한다.
- `game.js`는 진행 상태와 모듈 호출을 연결하고, `runner.js`는 러닝과 3D, `ui.js`는 화면과 효과음을 다룬다. 점수·능력치·엔딩 규칙은 `core.js`, 선택 데이터와 판정은 `scenarios.js`에서 재사용한다.
- 공유 함수의 이름·인자·반환값, `state` 필드, 선택 및 엔딩 ID, HTML 요소 ID와 `data-action` 값은 기존 호출자가 사용한다. 바꿔야 할 때는 모든 호출부와 관련 테스트를 같이 수정하고 전후 차이를 PR에 적는다.
- README의 Node.js 로컬 실행 절차를 유지한다. 저장 형식을 바꾸는 경우 기존 `campus-run-v1` 기록으로도 게임을 열 수 있게 처리한다.

## PR을 열기 전에

1. `node tests/rules.test.mjs`를 실행한다. 게임 규칙을 바꿨다면 영향을 받는 기대 결과도 확인한다.
2. `node scripts/serve.mjs`로 실행한 뒤 새 기능과 연결된 기존 흐름을 플레이한다. 예를 들어 화면이나 입력을 바꿨다면 시작, 조작, 선택 화면까지 확인한다. 검증이 막힌 항목은 PR에 남긴다.
3. `git diff --check`와 `git status --short`로 범위와 새 파일 누락을 확인한다. PR에 변경 이유, 공용 인터페이스 영향, 확인한 테스트와 재현 방법을 적는다.
4. `main`에는 PR로 반영한다. `Campus Run checks` 결과와 실제 플레이를 확인한 뒤 병합하며, 병합 전에 겹친 변경이 있으면 해당 담당자와 의도를 확인하고 두 변경을 함께 검증한다.
## Visual verification

- Use `node scripts/visual-check.mjs --target=<target>` for browser-based checks.
- A visual check is complete only when screenshots are captured from the running game, not when an HTTP response alone succeeds.
- Inspect generated PNGs and record direction, scale, ground contact, materials, collision pose, and state transitions.
- Keep visual artifacts under `test-artifacts/`; they are local-only and must not be committed.
