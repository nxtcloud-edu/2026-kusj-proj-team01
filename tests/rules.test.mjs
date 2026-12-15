import assert from 'node:assert/strict';
import {eventTimes as playTimes,newGame as actualGame,tick,speed,hit,collect,dodge,useBoost,apply,ending,rates,HIT_GAP} from '../dist/core.js';
import {getScenario as playEvent,scenarioSchedule as plan,candidateScenario as getScenario,candidateSlots as scenarioSchedule,resolve,baseEventCount,scheduleExtraEvents,hasEarlyRomance,hasInternRetry,hasDormRejection,scheduleNewEvents} from '../dist/scenarios.js';
// 개별 후보의 조건·결과 검사와 실제 5회 편성 검사를 분리한다.
const eventTimes=s=>scenarioSchedule(s).map(slot=>slot.time);
// 결과와 연계 조건을 검증하는 기존 검사는 등장 확률을 고정한다.
const linkedIds=['sophomoreClub','datingReality','portfolioProject','certificateValue','companyContact','researchJobOffer','researchReality','internFirstDay','recommendationLetter','finalPersuasion'];
// sophomoreClubOpen=1: 1학년 홍보지를 못 본 사람의 2학년 동아리 활동(50%)은 기존 검사에서 끈다.
const linkedRolls={...Object.fromEntries(linkedIds.map(id=>[id,0])),sophomoreClubOpen:1};
function freshGame(){
 const s=actualGame();

 s.newEventRolls={...linkedRolls};
 return s;
}
const newIds=['withdrawal','examNotes','datingReality','contest','researchReality','internFirstDay','leaveConcern','graduationShortage','interviewConflict','livingSupport','birthday','recommendationLetter','graduationPhoto','finalPersuasion','portfolioProject','certificateValue','companyContact','researchJobOffer',
 // 3·4학년 추가 시나리오와 회복 기회: 기존 일정 검사에서는 끄고 아래 전용 검사에서 확인한다.
 'parentalExpectations','lastFriendsTrip','distantCareer','firstSalary','friendsCareerBalance','graduateTrial','friendInterviewFailure','campusWork','fallingBehind','extraAssignment','careerAdvice'];
function newGame(){
 const s=freshGame();
 s.newEventDecisions=Object.fromEntries(newIds.map(id=>[id,false]));
 s.birthdayYear=0;
 return s;
}
let checks=0;const check=(name,fn)=>{fn();checks++;console.log('PASS',name);};
check('학년별 13개 이벤트와 시간 동결',()=>{for(let year=1;year<=4;year++)for(let i=0;i<eventTimes({year,skipClassYear:0}).length;i++){const s=newGame();s.skipClassYear=0;s.year=year;s.eventIndex=i;const e=getScenario(s);assert.equal(e.choices.length,2);for(const c of e.choices){assert(c.outcomes.length);for(const o of c.outcomes){const t={...s,flags:{}};apply(t,o.delta);for(const k of ['gpa','spec','money','fatigue','interest','gap'])assert(Number.isFinite(t[k]),k);}}s.mode='choice';const old=JSON.stringify(s);assert.equal(tick(s,10),null);assert.equal(JSON.stringify(s),old);}});
check('피로도에 따라 시험 성공/보통/실패 확률 변경',()=>{const s=newGame();s.year=2;const c=getScenario(s).choices[0];assert.deepEqual(rates(s),[.75,.2,.05]);assert.equal(resolve(s,c,()=>.6),c.outcomes[0]);s.fatigue=80;assert.deepEqual(rates(s),[.45,.35,.2]);assert.equal(resolve(s,c,()=>.6),c.outcomes[1]);assert.equal(resolve(s,c,()=>.95),c.outcomes[2]);});
check('인턴 합격과 연구 참여에 따른 후속 시나리오',()=>{const s=newGame();s.skipClassYear=0;s.year=3;const c=getScenario(s).choices[1];apply(s,resolve(s,c,()=>0).delta);assert.equal(s.flags.intern,true);s.year=4;assert.match(getScenario(s).title,/전환/);s.flags={research:true};assert.match(getScenario(s).title,/석박/);s.year=3;s.eventIndex=1;assert.match(getScenario(s).title,/학회/);});
check('술자리는 즐거움·늦잠·다툼·교수님께 들킴 4가지 결과',()=>{const s=newGame();s.year1Plan=['freshman','exam','meeting','vacation'];const c=getScenario(s).choices[0];assert.equal(c.type,'party');const titles=[.1,.6,.8,.95].map(r=>resolve(s,c,()=>r).title);assert.equal(new Set(titles).size,4);assert(resolve(s,c,()=>.8).delta.fatigue>0);assert(resolve(s,c,()=>.95).delta.interest>0);});
check('1~3학년 중 한 번 자체 공강 이벤트',()=>{for(let i=0;i<50;i++){const s=newGame();assert(s.skipClassYear>=1&&s.skipClassYear<=3);}for(const y of[1,2,3]){const s=newGame();s.skipClassYear=y;s.registrationRoll=1;s.year=y;const n=(y===1?4:3)+1;assert.equal(eventTimes(s).length,n);const titles=[...Array(n).keys()].map(i=>{s.eventIndex=i;return getScenario(s).title;});assert.match(titles[1],/공강/);assert.equal(new Set(titles).size,n);s.year=y===3?1:y+1;const m=s.year===1?4:3;assert.equal(eventTimes(s).length,m);for(let i=0;i<m;i++){s.eventIndex=i;assert.doesNotMatch(getScenario(s).title,/공강/);}}const s=newGame();s.skipClassYear=2;s.year=2;s.eventIndex=1;const c=getScenario(s).choices;assert.equal(c[0].type,'party');assert.equal(new Set([.1,.6,.8,.95].map(r=>resolve(s,c[0],()=>r).title)).size,4);assert.match(c[1].title,/강의/);});
check('1학년: 개강파티/갈림길 중 하나, 중간고사/축제 중 하나, 과팅, 방학. 선배님 이벤트는 개강파티 2번 선택자만',()=>{const seen=new Set();for(let g=0;g<300;g++){const s=newGame();s.skipClassYear=0;const t=[0,1,2,3].map(i=>{s.eventIndex=i;return getScenario(s).title;});assert.match(t[0],/^(개강파티|새내기의 첫 갈림길)$/);assert.match(t[1],/^(첫 중간고사|축제날)$/);assert.equal(t[2],'과팅 제안');assert.equal(t[3],'방학을 어떻게 보내지?');t.slice(0,2).forEach(x=>seen.add(x));}assert.equal(seen.size,4,'네 이벤트가 모두 나올 수 있다');for(const pick of[0,1]){const s=newGame();s.skipClassYear=0;s.year1Plan=['kickoff','exam','meeting','vacation'];s.eventIndex=0;const kick=getScenario(s);apply(s,resolve(s,kick.choices[pick]).delta);s.eventIndex=2;assert.equal(getScenario(s).title,pick===1?'선배님의 술 한잔':'과팅 제안');}for(const [student,name,other]of[['boy','카리나','차은우'],['girl','차은우','카리나'],[undefined,'카리나','차은우']]){const m=newGame();m.skipClassYear=0;m.student=student;m.eventIndex=2;const text=getScenario(m).text;assert(text.includes(name+' 닮았다고'),student+' '+text);assert(!text.includes(other),student+' '+text);}const v=newGame();v.skipClassYear=0;v.eventIndex=3;const c=getScenario(v).choices;assert.equal(c[0].title,'알바하면서 놀러다닌다');assert.equal(c[1].title,'사이드 프로젝트에 도전한다');const v2=newGame();v2.skipClassYear=0;v2.eventIndex=3;v2.money=99;assert.equal(getScenario(v2).title,'방학을 어떻게 보내지?','1학년 방학은 재산과 상관없이 그대로');for(const [money,title]of[[59.9,'자격증 시험 접수'],[60,'방학 여행'],[80,'방학 여행']])for(const sk of[0,2]){const t=newGame();t.skipClassYear=sk;t.registrationRoll=1;t.year=2;t.eventIndex=sk===2?3:2;t.money=money;assert.equal(getScenario(t).title,title,'2학년 마지막 자리 재산 '+money);}const tr=newGame();tr.skipClassYear=0;tr.registrationRoll=1;tr.year=2;tr.eventIndex=2;tr.money=60;const tc=getScenario(tr).choices;assert.deepEqual(resolve(tr,tc[0]).delta,{money:-50,fatigue:-30,spec:3});assert.deepEqual(resolve(tr,tc[1]).delta,{money:-20,fatigue:10,gpa:.3});});
check('수강신청 전날: 2학년 중간에 무작위로 추가, 1학년에 동기들과 어울린 사람은 더 자주',()=>{const titles=s=>[...Array(eventTimes(s).length).keys()].map(i=>{s.eventIndex=i;return getScenario(s).title;});for(const [roll,party,shown]of[[.29,false,true],[.31,false,false],[.69,true,true],[.71,true,false]]){const s=newGame();s.skipClassYear=0;s.year=2;s.money=30;s.registrationRoll=roll;if(party)s.flags.freshParty=true;const t=titles(s);assert.deepEqual(t,shown?['전공의 무게','수강신청 전날','팀 프로젝트의 밤','자격증 시험 접수']:['전공의 무게','팀 프로젝트의 밤','자격증 시험 접수'],roll+' '+party);for(const y of[1,3,4]){s.year=y;assert(!titles(s).includes('수강신청 전날'),'2학년에만');}}const k=newGame();k.skipClassYear=2;k.year=2;k.money=30;k.registrationRoll=0;assert.deepEqual(titles(k),['전공의 무게','친구의 자체 공강 제안','수강신청 전날','팀 프로젝트의 밤','자격증 시험 접수'],'공강과 함께면 2학년 선택 5번');const f=newGame();f.year1Plan=['freshman','exam','meeting','vacation'];f.eventIndex=0;const go=getScenario(f).choices[0];for(const r of[.1,.6,.8,.95])assert.equal(resolve(f,go,()=>r).delta.flag,'freshParty','동기들과 어울린다의 모든 결과가 표시를 켠다');assert.equal(getScenario(f).choices[1].outcomes[0].delta.flag,undefined);const g=newGame();g.skipClassYear=0;g.year=2;g.registrationRoll=0;g.eventIndex=1;const rc=getScenario(g).choices;assert.deepEqual(resolve(g,rc[0]).delta,{fatigue:20,gpa:-.5,spec:-5,money:-20});assert.deepEqual(resolve(g,rc[1]).delta,{gpa:1,interest:10,fatigue:-10});let a=0,b=0;for(let i=0;i<4000;i++){const s=newGame();s.year=2;if(eventTimes({...s,skipClassYear:0}).length===4)a++;s.flags.freshParty=true;if(eventTimes({...s,skipClassYear:0}).length===4)b++;}assert(a>1000&&a<1400,'기본 약 30% '+a);assert(b>2600&&b<3000,'동기들과 어울린 사람 약 70% '+b);});
check('강제 알바, 번아웃, 장학금 발동',()=>{for(const [key,value,expected]of[['money',0,'work'],['fatigue',100,'burnout'],['gpa',3.6,'scholarship']]){const s=newGame();s[key]=value;assert.equal(tick(s,.01),expected);}});
check('선택 감속의 마지막 프레임도 추격에 반영하고 충돌로 감속을 단축하지 않는다',()=>{
  const normal=newGame(), slow=newGame();
  apply(slow,{slow:2});
  for(let i=0;i<41;i++){
    tick(normal,.05);
    tick(slow,.05);
  }
  assert(Math.abs(normal.gap-slow.gap-.8)<1e-8);
  apply(slow,{slow:3.5});
  hit(slow);
  assert.equal(slow.slow,3.5);
});
check('충돌·무적·연속 회피 가속과 토큰 수집',()=>{const s=newGame();const g=s.gap;assert(hit(s));assert.equal(s.hits,1);assert.equal(s.gap,g-HIT_GAP);assert(!hit(s));assert.equal(s.hits,1);s.invulnerable=0;for(let i=0;i<5;i++)dodge(s);assert.equal(s.boost,0);assert(!useBoost(s));s.charge=100;const f0=s.fatigue;assert(useBoost(s));assert.equal(s.boost,2.6);assert.equal(s.charge,0);assert(s.fatigue>f0);assert(!useBoost(s));const c=newGame();tick(c,1);assert(c.charge>0&&c.charge<100);const score=s.score;collect(s);assert.equal(s.coins,0);assert.equal(s.score,score+80);s.slow=0;assert(speed(s)>speed(newGame()));});
check('학년과 거리에 따른 자연 추격은 80%, 관심도·피로도·감속·부스터는 원래 효과 적용',()=>{
 for(const year of [1,2,3,4])for(const [gap,base] of [[5,.44],[10,.46],[20,.5]]){
  for(const [slow,boost,extra] of [[0,0,0],[1,0,.4],[0,1,-.85]]){
   const s={...newGame(),year,gap,slow,boost,interest:18,fatigue:80};
   tick(s,1);
   const rate=(base+(year-1)*.05)*.8+18*.003+.20;
   assert(Math.abs(s.gap-(gap-rate-extra))<1e-9);
  }
 }
});
check('1학년 근거리에서 코인과 회피를 모두 챙기고 부스터를 쓰면 거리를 벌릴 수 있다',()=>{
 const s={...newGame(),gap:5,interest:0};
 for(let i=0;i<1200;i++){
  if(i%75===0){dodge(s);for(let k=0;k<4;k++)collect(s);}
  if(s.charge>=100)useBoost(s);
  s.yearTime=0;tick(s,1/60);
 }
 assert(Math.abs(s.gap-5.29)<1e-8);
});
check('실시간 추격, 고학년 가속, 관심도·피로도 페널티',()=>{const s=newGame();const base=speed(s),g=s.gap;tick(s,1);assert(s.gap<g);const t=newGame();t.interest=90;tick(t,1);assert(t.gap<s.gap);s.year=4;assert(speed(s)>base);s.fatigue=80;assert(speed(s)<23+s.year*2.6);});
check('멀티 엔딩 6종의 경계값과 포획 우선순위',()=>{
  const s=newGame();
  for(const [gpa,spec,id] of [
    [4.5,100,'big'],[3.75,70,'big'],[3.74,70,'job'],[3.75,69,'job'],
    [3.5,55,'job'],[3.49,100,'prepare'],[4.5,54,'prepare'],
    [3,40,'prepare'],[2.99,100,'delay'],[4.5,39,'delay'],[0,0,'delay']
  ]) assert.equal(ending({...s,year:4,gpa,spec}).id,id,JSON.stringify({gpa,spec}));
  for(const year of [1,2,3,4]) {
    assert.equal(ending({...s,year,gpa:4.5,spec:100},true).id,year<=2?'phd':'master');
  }
});
// 기본 별은 피로 회복 없이 거리만 0.05m 늘린다. 완주 경로는 0.5초마다 별을 하나 획득한다.
const starIntervalFrames = 25;
check('감속과 가속 종료가 프레임 중간에 걸려도 이동 점수와 추격 거리가 같다',()=>{
 const a=actualGame();Object.assign(a,{slow:.01,boost:.03});
 const b=structuredClone(a);
 tick(a,.05);
 for(const dt of [.01,.02,.02])tick(b,dt);
 for(const key of ['score','gap'])assert(Math.abs(a[key]-b[key])<1e-9);
});
check('대타 알바: 재산 25 미만 또는 학점 3.7 이상이면 한 판에 한 번 예약',()=>{
 for(const [money,gpa,expected] of [[25,3.69,false],[24.9,3.69,true],[25,3.7,true],[20,4,true],[50,3.6999999999999997,true]]){
  const s=newGame();Object.assign(s,{money,gpa,skipClassYear:0});
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.deepEqual(s.extraEvents,expected?['partTimeOffer']:[]);
  if(!expected)continue;
  s.eventIndex=baseEventCount(s);
  const ev=getScenario(s);
  assert.equal(ev.title,'알바 대타 제안');
  assert.equal(ev.choices[0].outcomes[0].text,'오늘 저녁은 삼각김밥인가,,ㅜ');
  assert.deepEqual(resolve(s,ev.choices[0]).delta,{money:-5,fatigue:-5,gpa:.3});
  assert.deepEqual(resolve(s,ev.choices[1]).delta,{money:30,fatigue:20,gpa:-.3,slow:3,gap:2});
  s.year=2;s.extraEvents=[];s.eventIndex=0;
  scheduleExtraEvents(s);
  assert.equal(s.extraEvents.length,0);
 }
});
check('동아리: 1학년 기본 이벤트 뒤 학점 3.0 미만, 어느 선택이든 2학년 후속 이벤트',()=>{
 for(const [gpa,expected] of [[2.99,true],[3,false],[3.01,false]]) for(const pick of [0,1]){
  const s=newGame();Object.assign(s,{gpa,skipClassYear:1,registrationRoll:1});
  s.eventIndex=baseEventCount(s)-1;
  scheduleExtraEvents(s);
  assert.equal(s.extraEvents.length,0);
  s.eventIndex++;
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.deepEqual(s.extraEvents,expected?['freshmanClub']:[]);
  if(expected){
   const ev=getScenario(s);
   assert.equal(ev.title,'동아리 홍보지');
   assert.deepEqual(ev.choices[0].outcomes[0].delta,{fatigue:-5,money:-5,interest:-5,gpa:-.4,flag:'freshmanClubSeen'});
   assert.deepEqual(ev.choices[1].outcomes[0].delta,{fatigue:5,gpa:.5,interest:8,flag:'freshmanClubSeen'});
   apply(s,resolve(s,ev.choices[pick]).delta);
  }
  s.year=2;s.eventIndex=0;s.extraEvents=[];
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.deepEqual(s.extraEvents,expected?['sophomoreClub']:[]);
  if(expected){
   s.eventIndex=baseEventCount(s);
   const ev=getScenario(s);
   assert.equal(ev.title,'1학년때 못해본 동아리 활동');
   assert.deepEqual(ev.choices[0].outcomes[0].delta,{gpa:-.5,fatigue:-5,flag:'sophomoreClubJoined'});
   assert.deepEqual(ev.choices[1].outcomes[0].delta,{fatigue:10,gpa:.1,interest:8,slow:2,gap:-1});
  }
 }
});
check('2학년 동아리 활동: 1학년 홍보지를 못 본 사람도 50% 확률로 등장',()=>{
 for(const [seen,open,expected] of [[false,.49,true],[false,.5,false],[false,.99,false],[true,.99,true]]){
  const s=newGame();Object.assign(s,{year:2,skipClassYear:0,registrationRoll:1,money:50,gpa:2.7,flags:seen?{freshmanClubSeen:true}:{}});
  s.newEventRolls.sophomoreClubOpen=open;
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.equal(s.extraEvents.filter(id=>id==='sophomoreClub').length,expected?1:0,`seen ${seen} open ${open}`);
  if(expected){s.eventIndex=baseEventCount(s)+s.extraEvents.indexOf('sophomoreClub');assert.equal(getScenario(s).title,'1학년때 못해본 동아리 활동');}
 }
 let n=0;for(let i=0;i<4000;i++){const s=newGame();Object.assign(s,{year:2,skipClassYear:0,registrationRoll:1,money:50,gpa:2.7});delete s.newEventRolls.sophomoreClubOpen;scheduleExtraEvents(s);if(s.extraEvents.includes('sophomoreClub'))n++;}
 assert(n>1800&&n<2200,'홍보지를 못 본 사람 약 50% '+n);
});
check('공통 이벤트와 후속 후보가 몰려도 현재 학년 5개는 고정된다',()=>{
 const s=freshGame();Object.assign(s,{skipClassYear:1,year1Plan:['kickoff','exam','meeting','vacation'],birthdayYear:1});
 const titles=plan(s).map(x=>x.event.title);
 assert.equal(titles.length,5);
 apply(s,resolve(s,playEvent(s).choices[1],()=>0).delta);
 s.eventIndex++;s.money=14;tick(s,.01);
 assert.deepEqual(plan(s).map(x=>x.event.title),titles);
 assert(!titles.includes('선배님의 술 한잔'));
 assert(s.nextCandidates.some(x=>x.event.title==='선배님의 술 한잔'));
 assert(s.nextCandidates.some(x=>x.eventId==='partTimeOffer'));
 s.eventIndex=5;s.yearTime=25.99;tick(s,.02);
 assert.equal(s.year,2);assert(plan(s).some(x=>x.event.title==='선배님의 술 한잔'));
});
check('동아리 연애: 가입자만 2학년 70%, 미등장 시 3학년 초반 30%, 중복 없음',()=>{
 for(const [joined,r2,r3,year] of [[true,.699,.1,2],[true,.7,.299,3],[true,.7,.3,0],[false,0,0,0]]){
  const s=newGame();Object.assign(s,{year:2,skipClassYear:3,registrationRoll:1,romanceYear2Roll:r2,romanceYear3Roll:r3,flags:{freshmanClubSeen:true}});
  scheduleExtraEvents(s);
  s.eventIndex=baseEventCount(s);
  const club=getScenario(s);
  apply(s,resolve(s,club.choices[joined?0:1]).delta);
  s.eventIndex++;
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.equal(s.extraEvents.filter(id=>id==='clubRomance').length,year===2?1:0);
  if(year===2)assert.equal(getScenario(s).title,'동아리에서 만난 인연');
  s.year=3;s.yearTime=0;s.eventIndex=0;s.extraEvents=[];
  assert.equal(tick(s,.01),null);
  assert.equal(hasEarlyRomance(s),year===3);
  if(year===3){
   assert.deepEqual(eventTimes(s),[2.5,5,10.5,16,21.5]);
   assert.equal(getScenario(s).title,'동아리에서 만난 인연');
   s.eventIndex++;
   assert.equal(getScenario(s).title,'교수님의 연구실 제안');
   s.eventIndex++;
   assert.equal(getScenario(s).title,'친구의 자체 공강 제안');
  }else assert.equal(getScenario(s).title,'교수님의 연구실 제안');
 }
});
check('동아리 연애: 캐릭터별 상대와 대사, 50:50 결과 및 CC 거절 효과',()=>{
 for(const [student,peer,partner] of [['boy','후배','여자친구'],['girl','선배','남자친구']]){
  const s=newGame();Object.assign(s,{year:2,skipClassYear:0,registrationRoll:1,student,extraEvents:['clubRomance']});
  s.eventIndex=baseEventCount(s);
  const ev=getScenario(s);
  assert(ev.text.includes(peer));
  assert.equal(ev.choices.length,2);
  assert.equal(ev.choices[0].title,'연락을 이어간다.');
  const success=resolve(s,ev.choices[0],()=>.4999),failure=resolve(s,ev.choices[0],()=>.5);
  assert(success.text.includes(partner));
  assert.deepEqual(success.delta,{fatigue:-10,gpa:.2,boost:2,flag:'dating'});
  assert(failure.text.includes('연락까지 끊겨버렸네'));
  assert.deepEqual(failure.delta,{fatigue:-10,gpa:-.4});
  assert.equal(ev.choices[1].title,'학교에서 CC는 안된다고 들었다.');
  assert.deepEqual(resolve(s,ev.choices[1]).delta,{gpa:1,fatigue:-3,interest:8});
 }
});
check('동아리 가입 후 연애 후보는 다음 학년에만 편성',()=>{
 const s=newGame();Object.assign(s,{year:2,skipClassYear:1,registrationRoll:1,romanceYear2Roll:0,flags:{freshmanClubSeen:true}});
 const slots=plan(s);s.eventIndex=slots.findIndex(x=>x.eventId==='sophomoreClub');
 apply(s,resolve(s,playEvent(s).choices[0]).delta);s.eventIndex++;tick(s,.01);
 assert(!slots.some(x=>x.eventId==='clubRomance'));
 assert(s.nextCandidates.some(x=>x.eventId==='clubRomance'));
 s.eventIndex=5;s.yearTime=25.99;tick(s,.02);
 assert.equal(plan(s).filter(x=>x.eventId==='clubRomance').length,1);
});
check('인턴 재도전 등장: 최초 인턴 불합격자만 70% 확률로 한 번',()=>{
 for(const [pick,initialRoll,retryRoll,expected] of [[0,0,0,false],[1,0,0,false],[1,.99,0,true],[1,.99,.3499,true],[1,.99,.35,true],[1,.99,.699,true],[1,.99,.7,false]]){
  const s=newGame();Object.assign(s,{year:3,skipClassYear:0,gap:24,internRetryRoll:retryRoll});
  const initial=getScenario(s);
  apply(s,resolve(s,initial.choices[pick],()=>initialRoll).delta);
  s.eventIndex++;
  scheduleExtraEvents(s);scheduleExtraEvents(s);
  assert.equal(hasInternRetry(s),expected);
  assert.deepEqual(eventTimes(s),expected?[6,13.5,17,20.5]:[6,13.5,20.5]);
  assert.match(getScenario(s).title,/학회|영어/);
  if(expected){s.eventIndex++;const title=retryRoll<.35?'다시 찾아온 기회':'선배님과의 식사';assert.equal(getScenario(s).title,title);assert.equal(getScenario(s).title,title);}
 }
});
check('인턴 재도전 결과: 연구실 재선택은 기존 효과, 재지원은 합격 85%와 불합격 15%',()=>{
 for(const variantRoll of [0,.35])for(const [pick,roll,year4] of [[0,0,'석박통합 제안'],[1,.8499,'정규직 전환 면접'],[1,.85,'마지막 공개 채용']]){
  const s=newGame();Object.assign(s,{year:3,skipClassYear:0,internRetryRoll:variantRoll});
  const initial=getScenario(s);
  apply(s,resolve(s,initial.choices[1],()=>.99).delta);s.eventIndex++;
  scheduleExtraEvents(s);
  const english=getScenario(s);
  assert.equal(english.title,'영어 시험이 다가온다');
  apply(s,resolve(s,english.choices[0],()=>0).delta);s.eventIndex++;
  const retry=getScenario(s);
  assert.equal(retry.title,variantRoll<.35?'다시 찾아온 기회':'선배님과의 식사');
  assert.equal(retry.choices[0].title,variantRoll<.35?'학부연구생으로 참여해본다.':'교수님을 찾아가 학부연구생으로 참여해본다.');
  assert.deepEqual(retry.choices[0].outcomes,initial.choices[0].outcomes);
  assert.deepEqual(resolve(s,retry.choices[1],()=>.8499).delta,{spec:23,money:16,fatigue:14,interest:-9,boost:3,flag:variantRoll<.35?'intern':['intern','seniorInternApplied']});
  assert.deepEqual(resolve(s,retry.choices[1],()=>.85).delta,{spec:6,fatigue:9,interest:-5,gap:1,...(variantRoll>=.35?{flag:'seniorInternApplied'}:{})});
  apply(s,resolve(s,retry.choices[pick],()=>roll).delta);s.eventIndex++;
  scheduleExtraEvents(s);
  assert.equal(getScenario(s).title,'취업 박람회');
  s.year=4;s.eventIndex=0;s.extraEvents=[];
  assert.equal(getScenario(s).title,year4);
  assert.equal(hasInternRetry(s),false);
 }
});
check('3학년 인턴 재도전 두 종류 모두 4학년으로 이월',()=>{
 for(const roll of [0,.35]){
  const s=newGame();Object.assign(s,{year:3,skipClassYear:3,money:20,gap:24,internRetryRoll:roll});
  plan(s);apply(s,resolve(s,playEvent(s).choices[1],()=>.99).delta);
  s.eventIndex++;tick(s,.01);
  assert(!plan(s).some(x=>x.eventId==='internRetry'));
  s.yearTime=25.99;s.eventIndex=5;tick(s,.02);
  assert.equal(plan(s).find(x=>x.eventId==='internRetry').event.title,roll<.35?'다시 찾아온 기회':'선배님과의 식사');
 }
});
check('기숙사 탈락: 2.5 미만일 때만 학년 전환 직후 한 번, 종료 학년 제외',()=>{
 for(const year of [1,2,3])for(const [gpa,expected] of [[2.49,true],[2.5,false],[2.51,false]]){
  const s=newGame();Object.assign(s,{year,gpa,skipClassYear:0,registrationRoll:1,gap:24,yearTime:24,flags:{freshmanClubChecked:true}});
  s.eventIndex=playTimes(s).length;
  assert.equal(tick(s,.01),null);
  assert.equal(hasDormRejection(s),false);
  s.yearTime=25.99;
  assert.equal(tick(s,.02),'year');
  assert.equal(s.year,year+1);
  assert.equal(hasDormRejection(s),expected);
  assert.equal(playTimes(s)[0]===0,expected);
  if(!expected){assert.equal(tick(s,.01),null);continue;}
  assert.equal(tick(s,.01),'choice');
  const event=playEvent(s);
  assert.equal(event.title,'기숙사 탈락');
  assert.deepEqual(resolve(s,event.choices[0]).delta,{money:-20,fatigue:8,slow:2});
  assert.deepEqual(resolve(s,event.choices[1]).delta,{fatigue:20,money:10,slow:2});
  apply(s,resolve(s,event.choices[0]).delta);s.eventIndex++;
  assert.equal(tick(s,.01),null);
  s.money=45;s.fatigue=12;s.gap=24;s.yearTime=25.99;s.eventIndex=playTimes(s).length;
  const transition=s.year===4?'finish':'year';
  assert.equal(tick(s,.02),transition);
  if(s.year!==year+1)assert.equal(hasDormRejection(s),false);
 }
 const s=newGame();Object.assign(s,{year:4,gpa:2.4,yearTime:25.99,eventIndex:5,skipClassYear:0,gap:24});
 assert.equal(tick(s,.02),'finish');
 assert.equal(s.dormRejectionYear,undefined);
});
check('기숙사와 3학년 초반 연애가 겹쳐도 둘 다 등장하고 기존 첫 이벤트가 유지된다',()=>{
 const s=newGame();Object.assign(s,{year:3,dormRejectionYear:3,gpa:2.4,skipClassYear:0,flags:{romanceYear3Queued:true,romanceYear3Checked:true},gap:24});
 assert.deepEqual(playTimes(s),[0,8.5,13,17.5,22]);
 assert.equal(tick(s,.01),'choice');
 assert.equal(playEvent(s).title,'기숙사 탈락');
 apply(s,resolve(s,playEvent(s).choices[1]).delta);s.eventIndex++;
 s.yearTime=8.49;assert.equal(tick(s,.02),'choice');
 assert.equal(playEvent(s).title,'동아리에서 만난 인연');
 apply(s,resolve(s,playEvent(s).choices[1]).delta);s.eventIndex++;
 s.yearTime=12.99;assert.equal(tick(s,.02),'choice');
 assert.equal(playEvent(s).title,'교수님의 연구실 제안');
});
check('새 시나리오 11종: 정확한 결과와 등장 조건, 학년 진행을 유지',()=>{
 const s=freshGame();Object.assign(s,{skipClassYear:0,registrationRoll:1,birthdayYear:1,newEventRolls:{...linkedRolls,withdrawal:0,examNotes:0,contest:0,interviewConflict:0,livingSupport:0,leaveConcern:0}});
 scheduleNewEvents(s);
 apply(s,resolve(s,getScenario(s).choices[0],()=>0).delta);s.eventIndex++;s.yearTime=eventTimes(s)[0];
 scheduleNewEvents(s);
 let titles=scenarioSchedule(s).map((_,i)=>getScenario({...s,eventIndex:i}).title);
 assert(titles.indexOf('수강 철회 기간')<titles.indexOf('첫 중간고사')||titles.indexOf('수강 철회 기간')<titles.indexOf('축제날'));
 assert(titles.includes('동기들의 족보 공유'));assert(titles.includes('친구의 생일'));
 s.year=2;s.yearTime=0;s.eventIndex=0;s.midEvents=[];s.extraEvents=[];s.flags.dating=true;
 scheduleNewEvents(s);
 titles=scenarioSchedule(s).map((_,i)=>getScenario({...s,eventIndex:i}).title);
 assert(titles.includes('공모전 참가 제안'));assert(titles.includes('연애의 현실'));
 s.year=3;s.yearTime=0;s.eventIndex=0;s.midEvents=[];s.extraEvents=[];s.flags.research=true;s.fatigue=70;s.money=14.9;
 scheduleNewEvents(s);
 titles=scenarioSchedule(s).map((_,i)=>getScenario({...s,eventIndex:i}).title);
 assert(titles.includes('학부연구생의 현실'));assert(titles.includes('휴학의 고민'));assert(titles.includes('갑작스러운 생활비 지원'));assert(!titles.includes('인턴 첫 출근'));
 const intern=freshGame();Object.assign(intern,{year:3,flags:{intern:true},birthdayYear:0});
 scheduleNewEvents(intern);assert(intern.extraEvents.includes('internFirstDay'));assert(!intern.extraEvents.includes('researchReality'));
 s.year=4;s.yearTime=6.01;s.eventIndex=1;s.midEvents=[];s.extraEvents=[];s.gpa=2.9;
 scheduleNewEvents(s);
 titles=scenarioSchedule(s).map((_,i)=>getScenario({...s,eventIndex:i}).title);
 assert(titles.indexOf('졸업 요건 부족')<titles.indexOf('졸업의 마지막 관문'));
 assert(titles.indexOf('면접 일정이 겹쳤다')<titles.indexOf('마지막 면접 전날'));
});
check('추가 이벤트 선택별 능력치와 확률 경계, 휴학 없이 이어짐',()=>{
 const cases=[
 ['withdrawal',0,0,{gpa:-.3,fatigue:-15}],
 ['withdrawal',1,0,{gpa:.3,fatigue:15,interest:5}],
 ['examNotes',0,.599,{gpa:.6,fatigue:-5}],
 ['examNotes',0,.6,{gpa:-.3,fatigue:10}],
 ['examNotes',1,0,{gpa:.3,fatigue:10,interest:5}],
 ['datingReality',0,0,{gpa:-.4,money:-10,fatigue:-15}],
 ['datingReality',1,0,{gpa:.4,fatigue:8}],
 ['datingReality',2,0,{gpa:.2,fatigue:-5,money:-3}],
 ['contest',0,.399,{spec:20,money:15,fatigue:20,interest:10,flag:'contestWinner'}],
 ['contest',0,.4,{spec:8,fatigue:15,money:-5}],
 ['contest',1,0,{gpa:.2,fatigue:5}],
 ['researchReality',0,0,{gpa:.3,spec:15,fatigue:25,interest:20}],
 ['researchReality',1,0,{fatigue:-15,interest:-10,gap:3}],
 ['internFirstDay',0,.499,{spec:15,fatigue:15,money:5}],
 ['internFirstDay',0,.5,{spec:5,fatigue:25}],
 ['internFirstDay',1,0,{spec:10,fatigue:5}],
 ['leaveConcern',0,0,{fatigue:-35,spec:-5,money:-10}],
 ['leaveConcern',0,.5,{fatigue:-35,spec:-5,money:-10}],
 ['leaveConcern',1,0,{gpa:.3,spec:5,fatigue:20}],
 ['graduationShortage',0,0,{gpa:.5,money:-20,fatigue:20}],
 ['graduationShortage',1,0,{gpa:.3,interest:20,gap:-2}],
 ['interviewConflict',0,.499,{spec:15,fatigue:10}],
 ['interviewConflict',0,.5,{spec:-5,fatigue:20}],
 ['interviewConflict',1,0,{spec:8,fatigue:-5}],
 ['livingSupport',0,0,{money:25}],
 ['livingSupport',1,0,{money:5,fatigue:-25}],
 ['birthday',0,0,{money:-15,fatigue:-10}],
 ['birthday',1,0,{fatigue:-5}]
 ];
 for(const [id,pick,roll,delta] of cases){
  const s=freshGame();Object.assign(s,{year:3,skipClassYear:0,extraEvents:[id],fatigue:70,eventIndex:3});
  const event=getScenario(s);
  assert.deepEqual(resolve(s,event.choices[pick],()=>roll).delta,delta,id);
  apply(s,delta);assert.equal(s.year,3);assert.equal(s.mode,'running');
 }
});
check('새 이벤트가 포함된 전체 게임에서 선택 순서와 전환이 유지된다',()=>{
 for(const first of ['kickoff','freshman'])for(const pickRomance of [0,1]){
  const s=freshGame();Object.assign(s,{skipClassYear:2,registrationRoll:0,year1Plan:[first,'exam','meeting','vacation'],newEventRolls:{...linkedRolls,withdrawal:0,examNotes:0,contest:0,interviewConflict:0,livingSupport:0,birthday:0},romanceYear2Roll:0,internRetryRoll:0,gap:24});
  const observed=new Set();let finished=false;
  for(let frame=0;frame<20000;frame++){
   // 일정/연결 검사: 충분한 추격 거리로 모든 선택을 확인한다.
   s.gap=24;
   const signal=tick(s,.02);
   if(signal==='choice'){
    const event=playEvent(s);assert(event);
    assert(!observed.has(event.title),'중복 '+event.title);
    observed.add(event.title);
    const idx=event.title==='동아리 홍보지'?0:event.title==='동아리에서 만난 인연'?pickRomance:0;
    apply(s,resolve(s,event.choices[idx],()=>0).delta);s.eventIndex++;
   }
   if(signal==='burnout')s.fatigue=48;
   if(signal==='work')apply(s,{money:25,fatigue:17});
   if(signal==='scholarship'){s.scholarship=true;apply(s,{money:22,interest:8});}
   if(signal==='finish'){finished=true;break;}
  }
  assert(finished);
  assert.equal(observed.size,20);
 }
});
check('선배님의 술 한잔과 족보 공유는 같은 판에 등장하지 않는다',()=>{
 for(const [first,pick,notes] of [['kickoff',0,true],['kickoff',1,false],['freshman',0,true]]){
  const s=freshGame();Object.assign(s,{year:1,skipClassYear:0,year1Plan:[first,'exam','meeting','vacation'],birthdayYear:0,newEventRolls:{withdrawal:0,examNotes:0}});
  scheduleNewEvents(s);
  assert(!scenarioSchedule(s).some(slot=>slot.id==='examNotes'));
  apply(s,resolve(s,getScenario(s).choices[pick],()=>0).delta);
  s.eventIndex++;s.yearTime=eventTimes(s)[0];
  scheduleNewEvents(s);
  const titles=scenarioSchedule(s).map((_,i)=>getScenario({...s,eventIndex:i}).title);
  assert.equal(titles.includes('동기들의 족보 공유'),notes);
  assert.equal(titles.includes('선배님의 술 한잔'),!notes);
 }
});
check('휴학 고민 첫 선택은 두 결과가 50%씩 등장하고 모두 학업 유지',()=>{
 const s=freshGame();Object.assign(s,{year:3,skipClassYear:0,extraEvents:['leaveConcern'],eventIndex:3});
 const choice=getScenario(s).choices[0];
 assert.equal(choice.title,'잠깐 쉬어간다');
 const first=resolve(s,choice,()=>.499),second=resolve(s,choice,()=>.5);
 assert.equal(first.text,'부모님의 반대로 다시 학교에 간다,,');
 assert.equal(second.text,'며칠 쉬고 나니 휴학 생각이 사라졌다. 빨리 졸업하고 취업하자!');
 assert.deepEqual(first.delta,second.delta);
 apply(s,first.delta);assert.equal(s.year,3);assert.equal(s.mode,'running');
});
check('4학년 추천서·졸업사진·마지막 설득의 조건과 결과',()=>{
 // 졸업사진은 진로와 상관없이 4학년 초 80% 확률로 나온다.
 for(const [intern,converted,senior,photoRoll,expected] of [
  [false,false,false,0,['graduationPhoto','recommendationLetter']],
  [true,false,false,0,['graduationPhoto']],
  [true,true,false,.799,['graduationPhoto']],
  [true,true,false,.8,[]],
  [false,false,true,0,['graduationPhoto','recommendationLetter','finalPersuasion']],
  [true,true,true,0,['graduationPhoto','finalPersuasion']]
 ]){
  const s=actualGame();Object.assign(s,{year:4,gpa:3.2,skipClassYear:0,birthdayYear:0,newEventRolls:{...linkedRolls,internFirstDay:1,graduationPhoto:photoRoll,interviewConflict:1,lastFriendsTrip:1,friendInterviewFailure:1,friendsCareerBalance:1},flags:{intern,converted,seniorInternApplied:senior}});
  scheduleNewEvents(s);
  const ids=scenarioSchedule(s).filter(slot=>slot.id).map(slot=>slot.id);
  assert.deepEqual(ids,expected);
 }
 const cases=[
  ['recommendationLetter',0,{spec:15,interest:25,gap:-2}],
  ['recommendationLetter',1,{spec:5,fatigue:8,interest:-5}],
  ['graduationPhoto',0,{money:-10,fatigue:-20,interest:-5}],
  ['graduationPhoto',1,{money:-3,spec:8,fatigue:5}],
  ['finalPersuasion',0,{money:10,gpa:.2,interest:30,gap:-3}],
  ['finalPersuasion',1,{interest:-25,spec:5,gap:4,boost:3}]
 ];
 for(const [id,pick,delta] of cases){
  const s=freshGame();Object.assign(s,{year:4,skipClassYear:0,extraEvents:[id],eventIndex:3});
  assert.deepEqual(resolve(s,getScenario(s).choices[pick]).delta,delta);
 }
});
check('정규직 전환 면접의 준비 선택에서만 전환 성공이 기록된다',()=>{
 for(const [intern,pick,expected] of [[true,0,true],[true,1,false],[false,0,false]]){
  const s=actualGame();Object.assign(s,{year:4,flags:{intern},birthdayYear:0,newEventRolls:{graduationPhoto:0,interviewConflict:1}});
  apply(s,resolve(s,getScenario(s).choices[pick],()=>0).delta);
  assert.equal(!!s.flags.converted,expected);
  s.eventIndex++;
  scheduleNewEvents(s);
  // 졸업사진은 전환 결과와 상관없이 4학년 초에 뽑힌다.
  const hasPhoto=scenarioSchedule(s).some(slot=>slot.eventId==='graduationPhoto');
  assert.equal(hasPhoto,true);
 }
});
check('선배 식사에서 인턴 재지원한 경우에만 마지막 설득, 합격/불합격 모두 연결',()=>{
 for(const variant of [0,.35])for(const pick of [0,1])for(const roll of [0,.99]){
  const s=freshGame();Object.assign(s,{year:3,skipClassYear:0,internRetryRoll:variant,flags:{internRejected:true}});
  scheduleExtraEvents(s);s.eventIndex=2;
  const e=getScenario(s);assert.match(e.title,/찾아온|식사/);
  apply(s,resolve(s,e.choices[pick],()=>roll).delta);
  const expected=variant>=.35&&pick===1;
  assert.equal(!!s.flags.seniorInternApplied,expected);
  s.year=4;s.eventIndex=0;s.extraEvents=[];s.midEvents=[];s.birthdayYear=0;
  scheduleNewEvents(s);
  assert.equal(scenarioSchedule(s).some(slot=>slot.eventId==='finalPersuasion'),expected);
 }
});
check('공통과 학년 전용 후보 모두 합쳐 매 학년 정확히 5회',()=>{
 const crowded=actualGame();Object.assign(crowded,{year:4,flags:{seniorInternApplied:true,intern:true,converted:true},dormRejectionYear:4,birthdayYear:4,gpa:2.8,money:10,extraEvents:['partTimeOffer'],newEventRolls:{...linkedRolls,graduationPhoto:0,interviewConflict:0,livingSupport:0}});
 scheduleNewEvents(crowded);
 const slots=plan(crowded);
 assert.equal(slots.length,5);assert.equal(slots[0].eventId,'dormRejection');
 assert(slots.some(slot=>slot.eventId==='finalPersuasion'));
 for(const first of ['kickoff','freshman'])for(const pick of [0,1])for(const roll of [0,.99]){
  const s=actualGame();Object.assign(s,{skipClassYear:2,registrationRoll:0,year1Plan:[first,'exam','meeting','vacation'],romanceYear2Roll:0,romanceYear3Roll:0,internRetryRoll:.5,birthdayYear:3,newEventRolls:{...linkedRolls,...Object.fromEntries(newIds.map(id=>[id,0]))}});
  const count=[0,0,0,0],seen=Array.from({length:4},()=>new Set());let done=false;
  for(let frame=0;frame<3000;frame++){
   s.gap=24;
   const signal=tick(s,.05);
   assert.equal(plan(s).length,5);
   if(signal==='choice'){
    const e=playEvent(s);
    assert(e);assert(!seen[s.year-1].has(e.title));seen[s.year-1].add(e.title);
    count[s.year-1]++;
    apply(s,resolve(s,e.choices[e.title==='개강파티'||e.title==='교수님의 연구실 제안'||e.title==='선배님과의 식사'?pick:0],()=>roll).delta);s.eventIndex++;
   }else if(signal==='burnout')s.fatigue=48;
   else if(signal==='work')apply(s,{money:25,fatigue:17});
   else if(signal==='scholarship'){s.scholarship=true;apply(s,{money:22,interest:8});}
   else if(signal==='finish'){done=true;break;}
  }
  assert(done);assert(count.every(n=>n===5));
  assert(!seen[2].has('다시 찾아온 기회')||!seen[3].has('교수님의 마지막 설득'));
 }
});
check('프로젝트·자격증·공모전·연구실 선택에 따라 3학년 취업 연계 이벤트 등장',()=>{
 const cases=[
  ['sideProject','portfolioProject'],
  ['certificatePassed','certificateValue'],
  ['contestWinner','companyContact'],
  ['research','researchJobOffer']
 ];
 for(const [flag,id] of cases)for(const eligible of [false,true]){
  const s=actualGame();Object.assign(s,{year:3,skipClassYear:0,birthdayYear:0,flags:eligible?{[flag]:true}:{},money:40,newEventRolls:{...linkedRolls}});
  scheduleNewEvents(s);scheduleNewEvents(s);
  assert.equal(s.extraEvents.includes(id),eligible);
  assert(s.extraEvents.filter(x=>x===id).length<=1);
  if(eligible)assert(scenarioSchedule(s).some(slot=>slot.eventId===id));
 }
 const vacation=freshGame();Object.assign(vacation,{year:1,skipClassYear:0,eventIndex:3});
 apply(vacation,resolve(vacation,getScenario(vacation).choices[1]).delta);assert(vacation.flags.sideProject);
 const cert=freshGame();Object.assign(cert,{year:2,skipClassYear:0,registrationRoll:1,money:40,eventIndex:2});
 const exam=getScenario(cert).choices[0];
 assert.equal(resolve(cert,exam,()=>0).delta.flag,'certificatePassed');
 assert.equal(resolve(cert,exam,()=>.99).delta.flag,undefined);
 const contest=freshGame();Object.assign(contest,{year:2,skipClassYear:0,registrationRoll:1,extraEvents:['contest'],eventIndex:3});
 const compete=getScenario(contest).choices[0];
 assert.equal(resolve(contest,compete,()=>.399).delta.flag,'contestWinner');
 assert.equal(resolve(contest,compete,()=>.4).delta.flag,undefined);
});
check('추가 취업 연계 시나리오 수치와 공모전 인턴 합격 85%·정규직 면접 연결',()=>{
 const cases=[
  ['portfolioProject',0,0,{spec:13,fatigue:8}],
  ['portfolioProject',1,.5999,{spec:25,fatigue:15}],
  ['portfolioProject',1,.6,{spec:4,fatigue:20}],
  ['certificateValue',0,0,{spec:15,fatigue:5}],
  ['certificateValue',1,0,{spec:20,fatigue:18}],
  ['companyContact',0,.8499,{spec:23,money:16,fatigue:14,flag:'intern'}],
  ['companyContact',0,.85,{spec:6,fatigue:9}],
  ['companyContact',1,0,{spec:8,fatigue:-5}],
  ['researchJobOffer',0,0,{spec:20,interest:-15,fatigue:10,gap:3}],
  ['researchJobOffer',1,0,{gpa:.4,spec:10,money:10,interest:25,fatigue:15}]
 ];
 for(const [id,pick,roll,delta] of cases){
  const s=freshGame();Object.assign(s,{year:3,skipClassYear:0,extraEvents:[id],eventIndex:3});
  const result=resolve(s,getScenario(s).choices[pick],()=>roll);
  assert.deepEqual(result.delta,delta,id);
  if(id==='companyContact'){
   apply(s,result.delta);s.year=4;s.eventIndex=0;s.extraEvents=[];
   assert.equal(getScenario(s).title,roll<.85&&pick===0?'정규직 전환 면접':'마지막 공개 채용');
  }
 }
 // spec:40: 스펙이 낮을 때 나오는 회복 기회(우선순위 90)는 별도 검사에서 확인하고, 여기서는 연계 이벤트끼리만 경쟁시킨다.
 const crowded=actualGame();Object.assign(crowded,{year:3,skipClassYear:3,birthdayYear:3,money:14,spec:40,newEventRolls:{...linkedRolls},flags:{sideProject:true,certificatePassed:true,contestWinner:true,research:true}});
 scheduleExtraEvents(crowded);scheduleNewEvents(crowded);
 const slots=plan(crowded);
 assert.equal(slots.length,5);assert(slots.some(slot=>slot.eventId==='companyContact'));
 assert(slots.some(slot=>slot.eventId==='skipClass'));
});
check('연계 시나리오: 조건 충족 후 80%로 한 번만 등장 판정, 80% 경계에서는 미등장',()=>{
 const cases=[
  ['sophomoreClub',2,{freshmanClubSeen:true}],
  ['datingReality',2,{dating:true}],
  ['portfolioProject',3,{sideProject:true}],
  ['certificateValue',3,{certificatePassed:true}],
  ['companyContact',3,{contestWinner:true}],
  ['researchJobOffer',3,{research:true}],
  ['researchReality',3,{research:true}],
  ['internFirstDay',3,{intern:true}],
  ['recommendationLetter',4,{intern:false}],
  ['finalPersuasion',4,{seniorInternApplied:true}],
  ['graduationPhoto',4,{converted:true,intern:true}]
 ];
 for(const [id,year,flags] of cases)for(const roll of [.799,.8,.99]){
  const s=actualGame();Object.assign(s,{year,skipClassYear:0,birthdayYear:0,money:40,flags,newEventRolls:{[id]:roll}});
  scheduleExtraEvents(s);scheduleNewEvents(s);
  const expected=roll<.8;
  assert.equal(s.newEventDecisions[id],expected,id);
  assert.equal((s.extraEvents.includes(id)||(s.midEvents??[]).some(slot=>slot.id===id)),expected,id);
  // 판정 결과를 기록하여 다음 프레임에서 난수를 바꿔도 다시 뽑지 않는다.
  s.newEventRolls[id]=expected?.99:0;
  scheduleExtraEvents(s);scheduleNewEvents(s);
  assert.equal(s.newEventDecisions[id],expected,id);
  assert.equal(s.extraEvents.filter(x=>x===id).length+(s.midEvents??[]).filter(slot=>slot.id===id).length,expected?1:0,id);
 }
});
check('3·4학년 추가 시나리오·회복 기회: 선택지와 확률 결과, 등장 조건',()=>{
 const ids=['parentalExpectations','lastFriendsTrip','distantCareer','firstSalary','friendsCareerBalance','graduateTrial','friendInterviewFailure','campusWork','fallingBehind','extraAssignment','careerAdvice'];
 for(const id of ids){const s=newGame();const ev=getScenario(s,{id});assert(ev&&ev.title&&ev.choices.length===2,id);for(const c of ev.choices){const r=resolve(s,c,()=>0);assert(r&&r.text,id+' '+c.title);}}
 const s=newGame();
 const trip=getScenario(s,{id:'lastFriendsTrip'}).choices[0];
 assert.deepEqual([.69,.7,.89,.9].map(r=>resolve(s,trip,()=>r).title),['잊지 못할 대학생활','뜻밖의 인연','뜻밖의 인연','어긋난 여행 계획'],'여행 70%·20%·10%');
 const port=getScenario(s,{id:'portfolioProject'}).choices[1];
 assert.deepEqual([.59,.6].map(r=>resolve(s,port,()=>r).title),['대박 난 프로젝트','미완성 프로젝트'],'새 프로젝트 성공 60%');
 assert.equal(getScenario(s,{id:'graduationPhoto'}).text,'벌써 졸업사진을 찍을 때가 됐다. 이제 면접도 준비해야 하는데, 졸업사진을 찍으러 갈까?');
 // 회복 기회: 재산 0 초과 5 이하이면 근로장학생, 한 학년에 하나만 예약된다.
 for(const [money,expected] of [[5,true],[5.1,false],[0,false]]){
  const t=freshGame();Object.assign(t,{year:2,money,gpa:2.7,spec:40,newEventDecisions:{}});scheduleNewEvents(t);
  const queued=[...(t.extraEvents??[]),...(t.midEvents??[]).map(x=>x.id)];
  assert.equal(queued.includes('campusWork'),expected,'재산 '+money);
 }
 const low=freshGame();Object.assign(low,{year:3,money:50,gpa:2.4,spec:10,newEventDecisions:{}});scheduleNewEvents(low);
 const lowQueued=[...(low.extraEvents??[]),...(low.midEvents??[]).map(x=>x.id)].filter(id=>['campusWork','fallingBehind','extraAssignment','careerAdvice'].includes(id));
 assert.deepEqual(lowQueued,['fallingBehind'],'한 학년에 회복 기회는 하나');
 // 4학년 시작 때 정해지는 조건: 밸런스 게임은 인턴 합격자(첫 월급이 안 뽑힌 경우), 면접 탈락 소식은 인턴이 아닌 사람
 const y4=(flags,firstSalary)=>{const t=freshGame();Object.assign(t,{year:4,money:50,gpa:3,spec:50,flags,newEventDecisions:firstSalary===undefined?{}:{firstSalary},newEventRolls:{friendsCareerBalance:0,friendInterviewFailure:0}});scheduleNewEvents(t);return [...(t.extraEvents??[]),...(t.midEvents??[]).map(x=>x.id)];};
 assert(y4({intern:true},false).includes('friendsCareerBalance'),'인턴 합격, 첫 월급 없음');
 assert(!y4({intern:true},true).includes('friendsCareerBalance'),'첫 월급을 본 사람은 제외');
 assert(!y4({intern:true},false).includes('friendInterviewFailure'),'인턴 합격자는 면접 탈락 소식 없음');
 assert(y4({},undefined).includes('friendInterviewFailure'),'인턴이 아니면 면접 탈락 소식');
 assert(y4({research:true},undefined).includes('friendInterviewFailure'),'연구생도 대상');
 assert(!y4({},undefined).includes('friendsCareerBalance'),'인턴이 아니면 밸런스 게임 없음');
 // 공부·휴식 결과 문구: 선택지별 문구, 문구가 없는 선택지는 기본 문구
 const y1=newGame();y1.skipClassYear=0;y1.year1Plan=['freshman','exam','meeting','vacation'];y1.eventIndex=1;
 assert.equal(resolve(y1,getScenario(y1).choices[0],()=>0).text,'나 혹시 대학 공부에 재능 있는 거 아니야?');
 y1.eventIndex=0;assert.equal(resolve(y1,getScenario(y1).choices[1],()=>0).text,'동기들보다 일찍 들어와 푹 잤다. 내일 수업은 버틸 만하겠다!');
});
check('이월 회복과 신규 회복이 겹쳐도 실제 편성은 하나만',()=>{
 const s=actualGame();
 Object.assign(s,{year:3,gpa:1.95,spec:12,skipClassYear:0,registrationRoll:1,
  nextCandidates:[{eventId:'extraAssignment',priority:90,time:10,event:getScenario(s,{id:'extraAssignment'})}]});
 const slots=plan(s);
 assert.equal(slots.length,5);
 assert.equal(slots.filter(x=>['extraAssignment','fallingBehind'].includes(x.eventId)).length,1);
});
check('4학년 추천서·졸업사진 경쟁에서도 여행과 장거리 연애 후보를 편성한다',()=>{
 for(const id of ['lastFriendsTrip','distantCareer']){
  const s=actualGame();
  Object.assign(s,{year:4,gpa:3.5,spec:50,flags:{dating:id==='distantCareer'},
   newEventRolls:{graduationPhoto:0,recommendationLetter:0,lastFriendsTrip:id==='lastFriendsTrip'?0:1,distantCareer:0}});
  assert.ok(plan(s).some(slot=>slot.eventId===id));
 }
});
console.log(`${checks} checks passed.`);

