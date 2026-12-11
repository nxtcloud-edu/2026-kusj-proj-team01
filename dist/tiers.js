// 결과 화면 단계. core.js의 ending() 결과(id)에 맞춰 이미지와 문구를 고른다.
// 박사 -> 석사 -> 취준 -> 중소 -> 대기업 순서. 이미지는 dist/result_image/ 에 둔다.
const TIERS = {
  phd: {title: '박사과정 입학', line: '교수님의 연구실이 당신을 기다립니다.', image: 'result_image/phd.png'},
  master: {title: '석사과정 입학', line: '"딱 2년만 같이 해보자."', image: 'result_image/master.png'},
  prepare: {title: '취업 준비생', line: '졸업은 했다. 이제 진짜 시작이다.', image: 'result_image/prepare.png'},
  delay: {title: '졸업 유예', line: '학점이 조금 모자랐다. 한 학기만 더!', image: 'result_image/delay.png'},
  job: {title: '중소기업 합격', line: '첫 출근, 나의 사회생활이 시작됩니다.', image: 'result_image/small.png'},
  big: {title: '대기업 합격', line: '교수님도 박수 치며 배웅해 주셨습니다.', image: 'result_image/big.png'},
};

/** ending().id -> 결과 화면 정보. 모르는 id면 취업 준비생으로 보여 준다. */
export function tierForEnding(endingId) {
  return TIERS[endingId] || TIERS.prepare;
}

export const endingIds = Object.keys(TIERS);

export function endingCategory(id) {
  if (id === 'phd' || id === 'master') return 'research';
  if (id === 'delay') return 'setback';
  return 'career';
}
