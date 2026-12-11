# Campus Run 진행 기록

## Phase 3 · 1차 팀 공유판

- Phase 1~2-C 완료 및 사용자 확정을 기록했다. 화면 디자인, 게임 규칙, 카메라·도로 투영·캐릭터 접지와 비교 모드를 보존했다. 스토리·프롤로그는 공유 이후에 진행한다.
- 3D·2.5D·2D·하이브리드 제작 자료와 기존 검증 자료는 원래 경로에 보존했다. 전체 사전 백업은 프로젝트 외부 장기 보존본으로 복사하고 1,296개 파일의 SHA-256을 대조했다.
- 실행·비교에 필요한 `dist/` 전체와 서버·테스트·공유 문서, 선별 검증 자료는 팀 공유판에 포함한다. 로컬 제작 원본의 경로와 용도는 [README.md](README.md)에 기록했다. 공통 캐시는 `.gitignore`, 기등록 로컬 보존 파일은 경로별 `.git/info/exclude`로 관리한다. 파일 삭제는 없다.
- 업로드 후보만 담은 독립 환경에서 Node 테스트 8개 파일과 규칙 검사 11개가 통과했다. Chrome에서 안내서, 캐릭터 선택·모델 로딩, 조작·충돌, HUD·일시정지, 이벤트, 1~4학년 결산, 6종 엔딩, 최종 보고서, 컬렉션과 로컬 랭킹을 확인했다. 3D·2.5D·hybrid·legacy 및 봄·여름·가을 비교 프리뷰도 실행했다. 브라우저의 자동 파비콘 요청에만 404가 있었다.

## Phase 2-C · 결과, 엔딩, 컬렉션과 명예의 전당

- Phase 2-B 사용자 승인을 기록했다. 승인된 배경·투영·접지, 메인·캐릭터 선택·안내서, 인게임 HUD와 이벤트, 코어 규칙을 통합 기준으로 사용한다.
- 결산 성공·실패는 *Campus Run Year-End Report*와 *Setback to Comeback*의 공책·폴라로이드 구도를 공통 템플릿으로 구현했다. `dist/game.js`가 학년 시작 스냅샷을 기록하고, `dist/result-records.js`가 완료 또는 포획 순간의 수치와 비교한다. 1~3학년 결산에서 진행을 누르면 기존 전환 카드가 나오며, 4학년은 실제 졸업 판정과 엔딩을 연결한다.
- 취업·연구실 엔딩은 *Job Success Ending*과 *Researcher’s Midnight Ending*을 참고해 동일 화면 구조에 기존 엔딩별 이름과 문구를 표시한다. 기존 학생 일러스트와 새 오피스·연구실 환경 이미지 두 장을 분리해 합성한다. 취업 준비생, 졸업 유예, 석사·박사 과정은 기존 의미를 그대로 사용한다. 가상의 제휴·직무·등급은 추가하지 않았다.
- 최종 결과는 *Final Report*의 증서·학년 사진·성과표를 사용한다. 판정된 학년·졸업 여부·엔딩과 종료 시점 수치를 단일 기록에서 읽고 컬렉션과 명예의 전당에 다녀와도 같은 보고서로 돌아온다.
- *Ending Collection*의 앨범은 실제 6종을 분류하고 발견 기록만 사진과 상세 내용으로 공개한다. *Hall of Fame*은 완료한 로컬 플레이를 점수순으로 표시한다. `campus-run-v1`의 최고 점수·플레이 횟수·발견 엔딩을 호환하고, 세부 내역이 없던 이전 데이터에는 확인 가능한 최고 기록만 표시한다. 서버·시즌·친구 랭킹은 현재 제공되지 않는다.
- 화면은 `dist/results-ui.js`, `dist/results-ui.css`에 있고 `dist/tiers.js`는 기존 엔딩의 목록과 분류를 제공한다. `dist/index.html`과 `dist/front-screens.js`를 연결했고 `dist/ui.js`의 이전 엔딩 팝업을 교체했다. 통합 브라우저 검증을 완료했으며, 5개 해상도의 결과 화면 캡처와 검사 수치는 로컬 보존본의 `building-assets/phase-2c-preview/`에 있다.

## Phase 2-B · 인게임 UI

- 2-B-1 HUD는 Anime Campus Runner HUD의 더스티 퍼플 상단 한 줄과 Pastel HUD Overlay의 배치 순서를 적용했다. `dist/index.html`, `dist/ui.js`, `dist/in-game-ui.css`에서 졸업 진행률 표시를 걷어내고 실제 점수·스탯·코인·부스터·추격 거리를 연결했다. `dist/style.css`의 교체된 HUD 스타일을 정리했다. 재산의 80만원은 기존 게이지의 시각 기준이며 보유 상한이 아니다. 좁은 화면의 개별 스탯은 펼침 버튼으로 확인한다.
- 2-B-2는 Elegant Purple Academy Pause Menu의 두 겹 테두리와 밝은 라벤더 재개 버튼을 구현했다. `dist/ui.js`와 `dist/in-game-ui.css`에서 기존 재개·재시작·효과음·안내서에 연결했다. 설정은 효과음 토글을 재사용한다.
- 2-B-3은 Spring Campus Promotion Celebration과 University Year Transition Notice의 스프링 종이 카드를 적용했다. `dist/game.js`의 짧은 UI 상태에서 실제 다음 학년·계절을 표시한 뒤 달리기를 재개한다. 기존 포획 연출 뒤 실패 카드를 표시하고 기존 포획 엔딩으로 연결한다. 4학년 포획은 완주 실패로 표시하며, 4학년 정상 완주는 기존 엔딩으로 이어진다.
- 2-B-4는 Campus Club Recruitment Event의 오른쪽 종이 카드, 폴라로이드, 선택 버튼과 상단 타이머를 적용했다. `dist/ui.js`, `dist/game.js`, `dist/in-game-ui.css`에서 실제 선택지와 제한 시간을 연결했다. 정확한 스탯 변화는 판정 이후에 표시하며, 피로도·교수 관심도 상승은 부정 색상으로 구분한다. 기존 일반 결과·엔딩 화면은 이번 카드와 별도다.
- 이번 작업에서 승인된 Phase 1 배경·크롭·투영·접지, Phase 2-A 메인과 캐릭터 선택, Phase 2-A-2 공책형 안내서, 게임 코어와 에셋을 유지한다.

### 통합 검증

- 1920×1080, 3440×1440, 1920×1200에서 HUD 한 줄 유지, 844×390과 390×844에서 접이식 스탯을 확인했다. 다섯 크기에서 시계판 중심이 HUD 아래에 있었고 HUD·일시정지·이벤트의 표시 영역이 화면 안에 들어왔다. 같은 화면의 배경 투영 행렬은 Phase 1 기록과 일치했다. [레이아웃 기록](building-assets/phase-2b-preview/layout-checks.json)
- 실제 코인 수집과 점수 갱신, 부스터·추격 표시, 키보드와 HUD의 일시정지, 재개·재시작·효과음 전환, 안내서 닫기 후 일시정지 복귀를 검증했다. 클릭·키보드 선택과 시간 초과 B 자동 선택, 판정된 스탯 변화 표시를 확인했다.
- 시간 가속과 추격 거리 보정을 사용한 브라우저 자동화에서 2·3·4학년 진급과 사계절 전환, 대기업 합격 엔딩을 확인했다. 별도 플레이에서 포획 연출 → 실패 카드 → 박사과정 입학 엔딩을 확인했다. Node 규칙 검사 11개, 전체 테스트 8개 파일과 `git diff --check`가 통과했다.
- [HUD](building-assets/phase-2b-preview/desktop-hud.png) · [일시정지](building-assets/phase-2b-preview/desktop-pause.png) · [진급 성공](building-assets/phase-2b-preview/promotion-year-2.png) · [포획 실패 안내](building-assets/phase-2b-preview/promotion-failed.png) · [일반 이벤트](building-assets/phase-2b-preview/desktop-event.png) · [타임아웃 결과](building-assets/phase-2b-preview/event-result.png)
- 모바일은 Chrome 에뮬레이션으로 검증했다. 모바일 실기기 확인과 Phase 2-C·2-D 및 장애물·아이템 디자인은 후속 범위다.

## Phase 2-A-2 · 게임 안내서

- 게임 안내를 아이보리 줄노트, 라벤더 표지, 중앙 스프링, 파스텔 인덱스와 테이프를 붙인 폴라로이드가 있는 공책 팝업으로 바꿨다. 데스크톱과 모바일 가로는 펼친 양면, 모바일 세로는 한 페이지 폭의 세로 흐름을 사용한다. 필요한 스크롤은 공책 안에서만 발생한다.
- 메인, 달리기, 일시정지에서 안내서를 연다. 열려 있는 동안 달리기·추격과 게임 입력이 멈추고, 닫기·ESC는 열기 직전 상태로 돌아간다. 일시정지 화면에는 기존 스타일의 안내서 열기 버튼을 추가했다.
- 실제 조작 키·모바일 스와이프와 버튼, 장애물 회피, 코인 보상, 부스터, 이벤트와 여섯 엔딩을 안내한다. 선택 연동 수집품의 보상은 현재 코인과 같아 별도 효과를 표시하지 않는다. 엔딩 달성 조건은 생략했다.
- `dist/index.html`에 안내서 다이얼로그를 연결하고, `dist/game.js`와 `dist/ui.js`의 안내서 열기·닫기를 수정했다. 콘텐츠와 인덱스는 `dist/guidebook.js`, 공책과 화면비 대응은 `dist/guidebook.css`에 있다. 실제 러닝·이벤트 사진은 `dist/assets/guidebook/`에 저장했다.
- Chrome에서 메인·달리기·일시정지의 열기와 복귀, ESC, 열기 버튼으로 초점 복귀, 안내서 표시 중 시간·추격 거리·입력·장애물 상태 정지, 다섯 인덱스의 이동을 확인했다. 1920×1080, 3440×1440, 1920×1200, 844×390, 390×844에서 닫기 버튼과 탭이 보이고 게임 문서에 스크롤이 생기지 않았다. [데스크톱](building-assets/phase-2a-2-preview/desktop.png) · [울트라와이드](building-assets/phase-2a-2-preview/ultrawide.png) · [16:10](building-assets/phase-2a-2-preview/16x10.png) · [모바일 가로](building-assets/phase-2a-2-preview/landscape.png) · [모바일 세로](building-assets/phase-2a-2-preview/portrait.png) · [인게임](building-assets/phase-2a-2-preview/in-game.png)
- 키보드 조작·부스터·충돌을 확인했다. 시간 가속과 추격 거리 보정을 사용한 자동 진행에서 13회 선택, 사계절 전환, 정상 완주와 포획 엔딩을 확인했다. 규칙 검사 11개, 전체 Node 테스트 8개 파일과 `git diff --check`가 통과했다.
- Chrome 모바일 에뮬레이션에서 공책 내부 터치 스크롤을 확인했다. 남은 작업은 모바일 실기기 검증과 별도 요청 이후의 Phase 2-B다. Phase 1 환경과 Phase 2-A 메인·캐릭터 선택은 기존 기준을 사용한다.

## Phase 2-A · 메인 및 캐릭터 선택

- 첨부 메인·캐릭터 선택 레퍼런스를 바탕으로 전체 게임 영역을 쓰는 화면 두 개를 구현했다. 기존 봄 Single Banner 그림은 UI 배경으로 재사용하고, 학생 일러스트 두 장은 레퍼런스에서 분리한 투명 이미지로 적용했다. 타이틀·로고·메뉴·선택 카드는 HTML/CSS 요소다.
- 게임 시작과 캐릭터 선택에서 선택 화면으로 이동한다. 확인하면 선택된 학생으로 달리기가 시작된다. 기존 학생 GLB의 리그, 스킨 가중치, 애니메이션과 접지를 사용한다. 남학생은 기존 메시의 모자와 머리 부분을 조정한 변형을, 여학생은 기존 GLB의 캡과 긴 머리를 표시한다. 기본 능력치는 공통이다.
- 도움말은 기존 화면에 연결했다. 기록은 기존 로컬 최고 점수·플레이 횟수·발견한 엔딩 수를 보여주고, 설정은 기존 효과음 토글을 사용한다. 스토리 버튼은 연결할 화면이 생길 때까지 비활성화했다.
- 수정 파일은 `dist/index.html`, `dist/game.js`, `dist/ui.js`, `dist/runner.js`, `dist/characters.js`, 새 `dist/front-screens.js`와 `dist/front-screens.css`다. 투명 일러스트는 `dist/assets/menu/`, 검증 캡처는 `building-assets/phase-2a-preview/`에 있다.
- Chrome에서 1920×1080, 3440×1440, 1920×1200, 844×390, 390×844 화면을 캡처했다. 모바일은 뷰포트 에뮬레이션이다. [메인](building-assets/phase-2a-preview/desktop-main.png) · [캐릭터 선택](building-assets/phase-2a-preview/desktop-select.png) · [남학생 플레이](building-assets/phase-2a-preview/gameplay-boy.png) · [여학생 플레이](building-assets/phase-2a-preview/gameplay-girl.png)
- 기본 주소에서 두 UI의 화면 내 배치, 홈·도움말·기록·효과음, 두 학생으로 시작하기를 확인했다. 키보드 조작·부스터·충돌을 검증했고, 시간을 가속하고 추격 거리를 보정한 자동 진행에서 13회 선택과 정상 완주·포획 엔딩을 확인했다. 규칙 검사 11개, 전체 Node 테스트 8개 파일과 `git diff --check`가 통과했다.
- 이번 범위 이후의 UI 작업은 게임 설명·스토리·인게임 HUD·일시정지·결과·랭킹·엔딩 컬렉션에 해당한다. 해당 화면의 기존 동작과 확정된 Phase 1 인게임 배경·카메라·조작 및 규칙을 기준으로 이어간다.

## Phase 1 · 인게임 환경

**상태: 완료 및 사용자 승인 (2026-12-11).** 아래 사계절 배경과 카메라 투영을 팀원 공유용 1차 확정본으로 사용한다. 가을 조경 밀도, 겨울 배너, 계절별 시각 디테일 개선은 후속 작업으로 보류한다.

## 확정 배경과 화면 투영

URL 파라미터 없는 기본 실행에서 아래 네 파일을 실제 학년 순서로 읽는다. 네 배경은 모두 2624×1240이며, 좌상단 (352, 80)에서 시작하는 중앙 1920×1080이 공통 기준 프레임이다.

| 학년 | 기본 파일 |
| --- | --- |
| 1학년 봄 | `spring-campus-single-banner.png` |
| 2학년 여름 | `summer-campus-shared.png` |
| 3학년 가을 | `autumn-campus-final.png` |
| 4학년 겨울 | `winter-background.png` |

봄 Single Banner를 공용 본관과 시설 배치의 기준으로 사용한다. `spring-background.png`는 이전 1920×1296 보정본이다. 기준 프레임의 도로 소실점은 (960, 298.03), 수직 FOV는 59°, 시선은 (0, −0.6, −14)다. 카메라 위치는 일반 화면 (0, 6.6, 14.4), 화면비 0.8 미만 (0, 7.9, 16)이다. 고정 카메라의 지면 투영을 2D 배경에도 적용하므로 계절 전환 중 같은 화면비의 차선과 캐릭터 접지 좌표가 유지된다.

이번 복원은 `dist/simple-campus.js`의 기본 봄 에셋 연결과 배경 README를 수정했다. 봄·여름 원본, 가을·겨울 합성본, 카메라와 게임 진행 코드는 그대로 사용했다.

### 복원 검수 자료

- [1080p](building-assets/phase-1-restore/desktop.jpg) · [울트라와이드](building-assets/phase-1-restore/ultrawide.jpg) · [16:10](building-assets/phase-1-restore/16x10.jpg) · [모바일 가로](building-assets/phase-1-restore/landscape.jpg) · [모바일 세로](building-assets/phase-1-restore/portrait.jpg)
- [이전 봄·여름 프리뷰와 기본 실행 비교](building-assets/phase-1-restore/spring-summer-comparison.jpg). 왼쪽은 이전 프리뷰, 오른쪽은 복원 후 기본 실행이다.
- [기본 실행의 화면별 투영과 크롭 기록](building-assets/phase-1-restore/projection.json). 캡처의 화면 크기는 1920×1080, 3440×1440, 1920×1200, 844×390, 390×844다.
- Chrome에서 위 다섯 크기로 실제 1~4학년 20개 화면을 검증했다. 화면마다 배경 이미지 한 장으로 크롭 사각형 전체를 덮었고, 같은 해상도의 계절별 투영 행렬과 도로·차선 좌표가 일치했다. 이전 프리뷰의 기록이 있는 네 해상도에서는 크롭 좌표도 재현했다. 모바일 캡처는 Chrome 해상도 에뮬레이션이며, 일부 본관 상부가 기존 HUD에 가려진다.
- 키보드 이동·점프·슬라이딩·부스터·충돌을 확인했다. 게임 시간 가속과 추격 거리 보정을 사용한 검증에서 13회 선택과 정상 완주, 재시작 후 포획 엔딩에 도달했다. 전체 Node 테스트 8개 파일과 `git diff --check`가 통과했다.
- `autumn-dense`는 기존 가을 식생의 밀도와 가림 관계를 개선하는 별도 미리보기로 요청되었다. 이전 세션 기록에는 조사 시작이 남아 있다. 별도 이미지, 합성 코드, 프리뷰 등록 또는 검증 캡처는 확인되지 않아 기존 `autumn-campus-final.png`를 사용한다.

## 완료된 작업

- 기본 주소에서 Simple 캠퍼스 렌더러로 2D 배경과 3D 학생·교수를 표시한다. 기존 고정 카메라와 배경 투영을 사용한다.
- 실제 학년이 바뀌면 봄 → 여름 → 가을 → 겨울로 전환한다. 다음 계절 이미지는 현재 학년 화면에서 미리 읽는다.
- 일반 3차선 도로에서 장애물 줄을 계속 생성한다. 갈림길 표지, 골목·강의동 진입, 전환 암전과 카메라 회전은 실행 경로에서 제거했다. 이전 비교 자료와 경로 모듈은 보관했다.
- 기존 러너 조작, 장애물·충돌·추격, 코인과 선택 연동 아이템, 학년별 선택과 6종 엔딩 규칙을 사용한다.

## 수정된 파일

| 파일 | 변경 내용 |
| --- | --- |
| `dist/runner.js` | Simple 렌더러 기본 연결, 일반 도로 진행, 갈림길 렌더링·스폰·디버그 연결 제거 |
| `dist/simple-campus.js` | 실제 학년별 배경 연결과 다음 계절 로딩 |
| `dist/assets/campus-simple/winter-background.png` | 공용 레이어로 합성한 2624×1240 겨울 배경 |
| `dist/assets/campus-simple/README.md` | 기본 계절 파일과 제작 좌표 기록 |
| `tests/branch.test.mjs`, `tests/features.test.mjs`, `tests/obstacles.test.mjs` | 일반 도로 통합 확인 및 현재 러너 호출부에 맞춘 검증 |
| `building-assets/phase-1-preview/` | 1920×1080 계절별 인게임 캡처 |

작업 시작 전부터 있던 `game.js`, `style.css`의 변경과 개발 에셋을 보존했다.

## 재사용한 에셋

- 봄 `spring-campus-single-banner.png`, 여름 `summer-campus-shared.png`, 가을 `autumn-campus-final.png`
- 겨울은 가을의 하늘·숲, 공용 본관, 나무·식재와 가로등 레이어에 여름 제작 폴더의 지면·도로·차선 레이어를 합성했다. 겨울색만 조정하고 기존 배치와 투영 좌표를 사용했다.
- `student-1024.glb`, `professor-1024.glb`, 기존 GLTF 로더와 애니메이션 연결

## 테스트 결과

- 기본 주소와 겨울 이미지, 학생·교수 GLB가 로컬 서버에서 모두 HTTP 200으로 응답했다.
- 데스크톱 Chrome에서 URL 파라미터 없이 시작하고 학생·교수 모델 로딩, 좌우 이동, 점프, 슬라이딩, 부스터, 충돌 후 추격 거리 감소를 확인했다.
- 브라우저 자동화에서 게임 시간을 가속하고 추격 거리만 보정해 1~4학년을 순서대로 진행했다. 네 계절이 각각 실제 학년에서 표시됐고 같은 도로 구도 위에 캐릭터와 장애물이 정렬됐다. 갈림길 개체 없이 기본 선택 12회와 자체 공강 선택 1회를 거쳐 대기업 합격 엔딩에 도달했다.
- 재시작한 뒤 추격 거리를 0에 가깝게 설정해 포획 연출과 박사과정 입학 엔딩을 확인했다. 브라우저의 처리되지 않은 JavaScript 예외는 없었다.
- `node tests/rules.test.mjs`에서 11개 검사 통과. 6종 엔딩 경계값을 포함한다.
- `node --test --test-reporter=dot tests/*.test.mjs`에서 8개 파일 통과. 기존 추격 난이도 테스트의 협의 대기 항목 2개는 그대로다.
- `git diff --check` 통과. 기존 Windows 작업본에 대한 줄바꿈 경고가 표시된다.

## 남은 문제

- 검증은 데스크톱 Chrome에서 진행했다. 모바일 조작과 화면 최적화는 후속 단계에서 확인한다.
- 로컬 프리뷰는 [http://127.0.0.1:4180](http://127.0.0.1:4180)이다. 팀원 PC에서는 작업본을 받은 뒤 Node.js 18 이상에서 `node scripts/serve.mjs`로 실행할 수 있다.

## 다음 단계

- Phase 2는 사용자가 기존 UI 디자인 레퍼런스를 전달한 뒤 시작한다. 해당 레퍼런스를 시작·선택·결과·엔딩 화면에 적용하고 키보드·터치 흐름을 검증한다.
- UI 작업 중에는 Phase 1에서 승인한 배경 이미지, 카메라, 화면 비율별 크롭, 도로 투영, 캐릭터 접지 설정을 유지한다. 기본 실행 경로, 학년별 계절 전환, 단일 도로 진행, 러너 조작·충돌·추격, 선택과 6종 엔딩도 기존 검증 결과를 기준으로 확인한다.
