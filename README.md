# 2026-kusj-proj-team01

This repository is for the Korea University Sejong AI Team Project - Team 01.

## Campus Run 로컬 실행

Node.js 18 이상이 필요합니다. Windows에서는 `START_GAME.cmd`를 실행하거나,
이 폴더의 터미널에서 `node scripts/serve.mjs`를 실행한 뒤
[http://127.0.0.1:4180](http://127.0.0.1:4180)에 접속합니다.
게임 실행에 필요한 Three.js는 저장소에 포함되어 있습니다.

`dist/index.html`이 게임 진입점이고 `dist/game.js`가 러닝, 화면, 게임 진행을 연결합니다.
`dist/`의 게임 파일은 수정 대상이므로 Git에 함께 올립니다.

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

AI 도구는 저장소 루트에서 시작합니다. Kiro와 Codex는 [공동 개발 규칙](AGENTS.md)을 읽고,
Claude Code는 [CLAUDE.md](CLAUDE.md)를 통해 같은 규칙을 불러옵니다.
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
