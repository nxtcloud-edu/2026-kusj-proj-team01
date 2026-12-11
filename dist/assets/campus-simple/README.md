# Simple Hybrid 배경

기본 게임에서는 학년에 따라 `spring-campus-single-banner.png`, `summer-campus-shared.png`, `autumn-campus-final.png`, `winter-background.png`를 순서대로 표시한다. 네 파일은 2624×1240이며, 이미지 좌상단 기준 (352, 80)에서 시작하는 1920×1080 영역이 공통 투영 프레임이다. 중앙 그림과 바깥 여유 영역을 같은 배율로 투영한다.

봄 파일이 없거나 해상도가 맞지 않으면 이전 Hybrid 클린 캡처를 가공한 `spring-preview.jpg`를 표시한다. 다른 계절 파일이 없을 때는 해당 계절의 기본색과 간단한 3차선 도로를 표시한다.

이전 1920×1296 보정본 `spring-background.png`와 와이드 화면용 임시 여백 합성은 이전 비교 경로에 남아 있다. `?campus=simple&simpleBackground=single-banner`는 기본 봄과 같은 원본을 쓰고, `?campus=simple&simpleBackground=preview`는 이전 클린 캡처를 표시한다.

배경 제작 가이드 원본은 로컬 보존본의 `building-assets/simple-background-guide/README.md`에 있다. 공유판의 실행 경로와 보존 자료 범위는 [프로젝트 README](../../../README.md)를 참고한다.
