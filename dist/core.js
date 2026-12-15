import {pickYear1Plan, scenarioSchedule, updateCandidates, YEAR_TIMES, DORM_GPA_THRESHOLD} from './scenarios.js';
export const YEAR_NAMES=['낭만의 새내기','전공의 무게','스펙 전쟁','졸업까지 살아남아라'];
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function newGame(){return {mode:'running',year:1,elapsed:0,yearTime:0,eventIndex:0,gpa:2.7,spec:12,money:45,fatigue:12,interest:18,gap:16,score:0,coins:0,hits:0,dodges:0,combo:0,boost:0,charge:0,slow:0,invulnerable:0,scholarship:false,flags:{},history:[],forcedWork:0,burnouts:0,skipClassYear:1+Math.floor(Math.random()*3),year1Plan:pickYear1Plan(),registrationRoll:Math.random(),extraEvents:[]};}
export function eventTimes(s){return s.dormRejectionYear===s.year&&s.year>=2?[0,...YEAR_TIMES.slice(1)]:YEAR_TIMES;}
export const HIT_GAP=2.2;
export const BOOST_CHARGE_SECONDS=14,BOOST_DURATION=2.6,BOOST_FATIGUE=5;
export function speed(s){return (24+s.year*3)*(s.fatigue>72?.87:1)*(s.slow>0?.60:1)*(s.boost>0?1.28:1);}
// 효과가 프레임 도중 끝나면 겹치는 시간만큼만 적용한다.
export function frameSpeed(s,dt){
 if(dt<=0)return speed(s);
 const slow=Math.min(dt,s.slow),boost=Math.min(dt,s.boost);
 return (24+s.year*3)*(s.fatigue>72?.87:1)*(dt-.4*slow+.28*boost-.4*.28*Math.min(slow,boost))/dt;
}
// 초당 0.24만원을 누적해 0.1만원 단위로 차감한다.
const spentTenths = seconds => Math.floor(seconds * 2.4 + 1e-9);
// 서류가방의 0.05만원도 누적하고 HUD는 기존처럼 소수 첫째 자리까지 표시한다.
const roundMoney = value => Math.round(Math.max(0, value) * 100) / 100;
export function tick(s,dt){
 if(s.mode!=='running')return null;
 scenarioSchedule(s);
 updateCandidates(s);
 const previousSpent = spentTenths(s.elapsed);
 s.elapsed+=dt;s.yearTime+=dt;s.score+=dt*frameSpeed(s,dt)*3;
 if(s.boost<=0)s.charge=Math.min(100,s.charge+dt*100/BOOST_CHARGE_SECONDS);
 const slowed = Math.min(dt, s.slow), boosted = Math.min(dt, s.boost);
 s.boost=Math.max(0,s.boost-dt);s.slow=Math.max(0,s.slow-dt);s.invulnerable=Math.max(0,s.invulnerable-dt);
 const cost = spentTenths(s.elapsed) - previousSpent;
 if (cost) s.money = roundMoney(s.money - cost / 10);
 s.fatigue+=dt*.12;
 const baseRate=(s.gap>13?.5:s.gap>7?.46:.44)+(s.year-1)*.05;
 const catchRate=baseRate*.8+s.interest*.003+(s.fatigue>72?.20:0);
 s.gap=clamp(s.gap-dt*catchRate-slowed*.4+boosted*.85,0,24);
 if(s.gap<=0)return 'caught';
 if(s.fatigue>=100)return 'burnout';
 if(s.money<=0)return 'work';
 if(s.gpa>=3.6&&!s.scholarship)return 'scholarship';
 const times=eventTimes(s);if(s.eventIndex<times.length&&s.yearTime>=times[s.eventIndex]){return 'choice';}
 if(s.yearTime>=26){
  if(s.year===4)return 'finish';
  // 기숙사 선발은 학년 결산 성적으로 판단하고 다음 학년 첫 이벤트로 예약한다.
  if(s.gpa+1e-10<DORM_GPA_THRESHOLD&&!s.dormRejectionYear)s.dormRejectionYear=s.year+1;
  s.year++;s.yearTime=0;s.eventIndex=0;s.extraEvents=[];s.midEvents=[];s.gap=clamp(s.gap+1,0,24);
  scenarioSchedule(s);
  return 'year';
 }
 return null;
}
export function hit(s){if(s.invulnerable>0)return false;s.gap=clamp(s.gap-HIT_GAP,0,24);s.fatigue=clamp(s.fatigue+7,0,100);s.hits++;s.combo=0;s.slow=Math.max(s.slow,1.15);s.invulnerable=1.4;return true;}
// 재산은 만원, 거리는 m, 부스터는 충전 게이지(0~100) 단위다.
export const ITEM_REWARDS = {
  'star-point': {gap: 0.05, fatigue: -0.2},
  textbook: {gpa: 0.003, fatigue: -0.2},
  exam_notes: {gpa: 0.006, fatigue: -0.2},
  certificate: {spec: 0.2, fatigue: -0.2},
  pillow: {fatigue: -0.5},
  headphones: {fatigue: -0.7},
  energy_drink: {fatigue: -1},
  alcohol_bottle: {interest: -0.2, fatigue: 0.3},
  friend_message: {fatigue: 0.3, gap: 0.015},
  cash_bundle: {money: 0.1, fatigue: -0.2},
  scholarship: {money: 0.5, interest: 0.3, fatigue: -0.2},
  resume: {spec: 0.1, fatigue: -0.2},
  trophy: {spec: 0.25, interest: 0.2, fatigue: -0.2},
  briefcase: {spec: 0.15, money: 0.05, fatigue: -0.2},
  research_paper: {gpa: 0.005, spec: 0.15, fatigue: -0.2},
  laptop: {gpa: 0.002, spec: 0.05, fatigue: -0.2},
};
export const ITEM_SCORE = 80;

export function collect(s, modelId = 'star-point') {
  const reward = ITEM_REWARDS[modelId];
  s.score += ITEM_SCORE;
  const changes = [];
  for (const [key, amount] of Object.entries(reward)) {
    const before = s[key];
    changeStat(s, key, amount);
    // Preserve fractional running costs while avoiding drift at grade thresholds.
    s[key] = Number(s[key].toFixed(10));
    const delta = Number((s[key] - before).toFixed(10));
    if (delta) changes.push([key, delta]);
  }
  return changes;
}
export function dodge(s){s.dodges++;s.combo++;s.score+=140;s.gap=clamp(s.gap+.12,0,24);}
export function useBoost(s){if(s.mode!=='running'||s.charge<100||s.boost>0)return false;s.boost=BOOST_DURATION;s.charge=0;s.fatigue=clamp(s.fatigue+BOOST_FATIGUE,0,100);return true;}
export function rates(s){return s.fatigue>=65?[.45,.35,.20]:[.75,.20,.05];}
export function rollStudy(s,rng=Math.random){const p=rates(s),v=rng();return v<p[0]?0:v<p[0]+p[1]?1:2;}
function changeStat(s, key, amount) {
  const value = s[key] + amount;
  if (key === 'gpa') s.gpa = clamp(value, 0, 4.5);
  else if (['spec','fatigue','interest','charge'].includes(key)) s[key] = clamp(value, 0, 100);
  else if (key === 'gap') s.gap = clamp(value, 0, 24);
  else if (key === 'money') s.money = roundMoney(value);
  else s[key] = Math.max(0, value);
}
export function apply(s, delta) {
  const changes = [];
  for (const [key, n] of Object.entries(delta)) {
    if (key === 'flag') {
      for (const flag of Array.isArray(n) ? n : [n]) s.flags[flag] = true;
      continue;
    }
    const old = s[key];
    changeStat(s, key, n);
    const d = s[key] - old;
    if (Math.abs(d) > .01) changes.push([key, d]);
  }
  return changes;
}
export function finalScore(points, id) {
  return Math.floor(points) + (id === 'big' ? 10000 : id === 'job' ? 6000 : id === 'prepare' ? 3000 : 0);
}
export function ending(s, caught = false) {
  if(caught)return s.year<=2?{id:'phd',icon:'🎓',title:'박사과정 입학',text:'“자네라면 박사까지 할 수 있겠어.” 교수님의 설득을 피하지 못했습니다. 취업 대신 긴 연구 여정이 시작됩니다.'}:{id:'master',icon:'🔬',title:'석사과정 입학',text:'“딱 2년만 같이 연구해 보자고.” 졸업을 코앞에 두고 연구실에 스카우트되었습니다.'};
  // 소수 학점을 누적할 때 생기는 부동소수점 오차만 보정한다.
  const gpa = s.gpa + 1e-10;
  if (gpa >= 3.75 && s.spec >= 70) return {id:'big',icon:'🏆',title:'대기업 합격',text:'학점과 실무 능력, 둘 다 놓치지 않았습니다. 교수님의 아쉬운 배웅을 뒤로하고 꿈꾸던 회사로 출근합니다.'};
  if (gpa >= 3.5 && s.spec >= 55) return {id:'job',icon:'💼',title:'중소기업 합격',text:'“교수님, 저 출근합니다!” 나에게 맞는 회사를 찾았습니다. 캠퍼스 밖의 새로운 이야기가 시작됩니다.'};
  if (gpa >= 3 && s.spec >= 40) return {id:'prepare',icon:'🌱',title:'취업 준비생',text:'무사히 졸업했지만 취업 준비가 조금 더 필요합니다. 이번 달리기의 경험이 다음 도전의 스펙이 됩니다.'};
  return {id:'delay',icon:'📚',title:'졸업 유예',text:'4학년까지 완주했습니다. 학점 3.0과 취업 스펙 40을 모두 갖추면 졸업할 수 있어요.'};
}
