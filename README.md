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

| 담당 | 주로 수정하는 곳 |
| --- | --- |
| 1번 · 러닝과 추격 | `dist/runner.js`의 캐릭터 조작, 충돌, 장애물, 3D 렌더링 |
| 2번 · 선택과 성장, 엔딩 | `dist/core.js`, `dist/scenarios.js`, `tests/rules.test.mjs` |
| 3번 · 화면과 전시 | `dist/ui.js`, `dist/index.html`, `dist/style.css`의 HUD·모달·효과음·터치 버튼 |
| 소개 페이지 담당 | 별도 작업 브랜치에서 소개 페이지를 추가하고 게임으로 들어가는 경로를 4번과 합의 |
| 4번 · 통합과 배포 | PR 검토, 합쳐진 버전 플레이, 문서와 공개 배포 |

키보드의 러닝 키와 캔버스 스와이프는 `runner.js`에서, 화면의 터치 버튼은
`ui.js`에서 다룹니다. 이 입력들은 같은 이동 동작을 호출합니다.
시작·일시정지·선택·엔딩 사이의 진행이나 모듈 연결을 바꿔야 할 때는
`dist/game.js` 변경 범위를 4번 담당자와 맞춥니다.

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
   확인한 테스트를 PR에 적습니다. 4번 담당자는 변경을 검토하고, 필요하면 최신 `main`과
   합친 상태에서 시작 화면·조작·선택·엔딩을 다시 확인합니다.
5. GitHub Actions는 PR에서 게임 규칙과 주요 정적 파일의 HTTP 응답을 확인합니다.
   WebGL 화면과 실제 조작은 브라우저에서 확인합니다.

PR이 병합되면 팀 공용 `main`이 갱신됩니다. 각자 PC에서는 `git pull`로 받아오고,
공개 플레이 주소는 검증한 버전을 별도로 배포할 때 갱신합니다.
