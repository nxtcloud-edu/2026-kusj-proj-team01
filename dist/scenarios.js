// 조건, 선택지, 확률 결과를 분리한 시나리오 데이터.
const opt=(title,desc,outcomes,type)=>({title,desc,outcomes,type});
// 술자리 결과 확률: 즐거운 시간 · 늦잠 · 친구와 다툼 · 교수님께 들킴
export const PARTY_RATES=[.55,.2,.15,.1];
const out=(title,text,delta)=>({title,text,delta});
const STUDY_TEXT={
 '도서관에서 공부한다':['나 혹시 대학 공부에 재능 있는 거 아니야?','분명 공부한 건데 시험지 앞에서는 기억이 안 난다,,','밤새 공부했는데 시험장에서 졸고 말았다.'],
 '전공 시험에 집중한다':['드디어 전공 과목에서 좋은 성적을 받았다!','공부한 것보다 시험 문제가 더 어려웠다.','밤을 새우고 보니 아는 문제도 틀렸다,,'],
 '자격증 시험에 도전':['드디어 이력서에 쓸 게 하나 생겼다!!','아쉽게 합격 점수에 못 미쳤다. 다음엔 꼭 따자.','응시료가 아까운데 집중력이 바닥이었다,,'],
 '학회 발표를 준비한다':['발표는 성공했는데 교수님이 대학원 이야기를 꺼내신다. 큰일 났다.','질문을 받고 좀 당황했지만 좋은 경험이었다.','발표 자료는 완성했는데 정작 발표하다가 말을 잊었다.'],
 '어학 시험을 준비한다':['기업 지원에 필요한 어학 점수를 확보했다!','목표 점수에 조금 모자란다. 다시 도전하자.','LC에서 분명 영어를 하는데 한마디도 못 알아들었다,,'],
 '졸업 논문부터 마무리한다':['교수님이 수정할 부분이 없다고 하셨다. 이게 얼마 만이야!','수정 사항이 아직 남았지만 논문은 진전됐다.','밤새 썼더니 교수님이 고칠 부분을 한가득 표시하셨다.'],
 '논문과 남은 과목에 집중':['남은 과목 성적도 잘 받고 논문도 잘 마무리했다! 이제 진짜 졸업인가?','겨우 남은 과목을 마무리했는데 성적은 아쉽다.','졸업 심사가 코앞인데 실수가 하나씩 발견된다,,']
};
const REST_TEXT={
 '일찍 귀가한다':'동기들보다 일찍 들어와 푹 잤다. 내일 수업은 버틸 만하겠다!',
 '잠을 충분히 잔다':'오랜만에 푹 잤다. 시험은 다 못 외웠지만 머리는 맑다.',
 '이번 방학은 재충전':'자격증은 다음 방학에 도전하고 이번 방학은 제대로 충전했다.',
 '쉬면서 컨디션을 관리한다':'준비는 잠시 미뤘지만 기운을 되찾았다. 다시 시작해보자.',
 '충분히 쉬고 면접에 간다':'준비를 더 하진 못했지만 잠을 푹 자고 맑은 정신으로 면접에 갈 수 있겠다.'
};
// 문구가 따로 없는 선택지(예: 일상 이벤트의 '남아서 공부한다')는 기존 기본 문구를 쓴다.
const STUDY_DEFAULT=['좋은 성적을 받았습니다. 교수님이 눈여겨보기 시작합니다.','공부한 만큼 점수가 나오지 않았습니다.','집중력이 떨어져 실수가 늘었습니다. 쉬어갈 때도 필요합니다.'];
const study=(title,desc,gain=.35,spec=5)=>{const t=STUDY_TEXT[title]??STUDY_DEFAULT;return opt(title,desc,[out('노력은 배신하지 않았다!',t[0],{gpa:gain,spec,fatigue:13,interest:9,gap:2}),out('아쉬운 결과',t[1],{gpa:.08,spec:2,fatigue:15,interest:3}),out('밤샘의 역효과',t[2],{gpa:-.12,fatigue:22,gap:-1})],'study');};
const rest=(title='일찍 귀가한다')=>opt(title,'피로 회복 · 추격 거리 증가 · 학점 -0.2 · 취업 스펙 -5',[out('충분한 재충전',REST_TEXT[title]??'푹 쉬고 몸이 가벼워졌습니다.',{fatigue:-23,interest:-5,gap:3.5,gpa:-.2,spec:-5})]);
// 1~3학년 중 한 번 나오는 자체 공강 이벤트. 놀러 가면 술자리와 같은 확률(PARTY_RATES)로 결과가 갈린다.
const SKIP_CLASS_INDEX=1;
const skipClass=()=>({title:'친구의 자체 공강 제안',text:'“오늘 날씨 미쳤다. 수업 째고 바다 보러 가자!” 친구가 벌써 버스 시간을 찾아보고 있습니다.',choices:[opt('같이 놀러 간다','피로 크게 감소 · 지출 · 출석, 다툼, 교수님께 들킬 위험',[out('최고의 하루','바다를 보며 실컷 웃었습니다. 오랜만에 머리가 맑아졌습니다.',{fatigue:-18,money:-12,interest:-5,gap:2,gpa:-.05}),out('하필 오늘 출석 체크','돌아와 보니 출석 체크와 깜짝 퀴즈가 있었습니다.',{gpa:-.2,fatigue:-8,money:-12,interest:3}),out('친구와 말다툼','일정 문제로 다투고 돌아오는 내내 어색했습니다.',{fatigue:14,money:-10,gpa:-.05}),out('교수님께 딱 걸렸다','“어제 바다는 좋았나? 그 열정이면 연구도 잘하겠어.” 교수님의 관심이 커졌습니다.',{fatigue:-8,money:-10,interest:14,gap:-2,gpa:-.05})],'party'),opt('강의에 참석한다','학점 소폭 상승 · 교수님 관심 소폭 상승',[out('성실함이 빛났다','수업에서 시험 힌트를 얻었습니다.',{gpa:.12,spec:2,fatigue:6,interest:5}),out('친구가 서운해한다','수업은 들었지만 친구의 단톡 답장이 짧아졌습니다.',{gpa:.1,fatigue:10,interest:5})])]});
// 1학년은 선택 4번이고 자리마다 이렇게 정해진다(core.js newGame이 판마다 pickYear1Plan으로 뽑는다).
//  1) 개강파티 또는 새내기의 첫 갈림길  2) 첫 중간고사 또는 축제날
//  3) 과팅 제안. 개강파티에서 끝까지 즐겼다면(partyAll) 선배님의 술 한잔으로 바뀐다.  4) 방학
const YEAR1_DEFAULT=['freshman','exam','meeting','vacation'];
export function pickYear1Plan(rng=Math.random){return [rng()<.5?'kickoff':'freshman',rng()<.5?'exam':'festival','meeting','vacation'];}
function year1Events(s,base){
 const all={
 freshman:base[0],exam:base[1],
 kickoff:{title:'개강파티',text:'개강 첫 주, 학과 개강파티가 열렸습니다. 선배와 동기들이 어서 오라고 손짓합니다.',choices:[opt('1차만 간다','선배·동기와 친해짐 · 피로도 소폭 증가 · 지출',[out('아는 선배와 동기들이 생겼다','1차만 즐기고 일어났습니다. 아는 선배도, 같이 다닐 동기들도 생겼습니다.',{fatigue:8,money:-6,spec:2,interest:1})],'party'),opt('끝까지 개강파티를 기깔나게 즐긴다','피로도 크게 증가 · 지출 · 선배와 친해짐',[out('아침에 술병남','끝까지 신나게 놀며 선배님과도 친해졌지만, 아침에 술병이 났습니다.',{fatigue:18,money:-12,interest:-3,gap:1,flag:'partyAll'})],'party')]},
 festival:{title:'축제날',text:'축제날이다!! 근데 내일이 시험인데…?',choices:[opt('첫 대학 축제니까 후회 없이 놀아본다','피로도 감소 · 지출 · 학점 하락',[out('즐거웠던 축제, 아쉬운 학점','동기들과 친해져서 학교생활은 즐거워졌지만 학점이…',{gpa:-.25,fatigue:-15,money:-8,interest:-4,gap:2})],'party'),opt('그래도 시험인데 축제는 다음에 간다','학점 상승 · 피로도 소폭 증가',[out('첫 중간고사, 좀 잘 본 것 같기도?','축제를 참고 공부한 보람이 있었습니다.',{gpa:.3,spec:2,fatigue:8,interest:5})])]},
 meeting:{title:'과팅 제안',text:`친구가 과팅을 제안했다!! 뭐?! 상대방이 ${s.student==='girl'?'차은우':'카리나'} 닮았다고?!`,choices:[opt('거절하고 쓸쓸히 도서관으로 간다','학점 소폭 상승 · 피로도 소폭 증가',[out('쓸쓸한 도서관','공부는 했지만, 친구들이 사이좋게 사진 찍어 올린 스토리를 보고 말았습니다.',{gpa:.15,fatigue:5,interest:3})]),opt('인생 첫 과팅 제안을 받는다','재산 크게 감소 · 피로도 증가',[out('첫 과팅의 대가','첫 과팅에 신나서 옷을 사는 데 돈을 너무 많이 써버렸네…',{money:-20,fatigue:10,interest:-4,gap:2})])]},
 senior:{title:'선배님의 술 한잔',text:'개강파티 때 친해진 선배님이 술을 사주신다고 연락이 왔다!!',choices:[opt('선배님 감사합니다 ♡','학점 상승 · 피로도 소폭 감소 · 교수 관심 소폭 상승',[out('선배님의 성적 꿀팁','선배님한테 성적 꿀팁을 얻었다!',{gpa:.25,fatigue:-5,interest:2})],'party'),opt('정중히 거절한다','학점 소폭 하락 · 교수 관심 상승',[out('아싸가 되었다ㅜㅜ','선배님의 제안을 거절했더니 과에서 아싸가 되어 버렸습니다.',{gpa:-.15,fatigue:3,interest:8})])]},
 vacation:{title:'방학을 어떻게 보내지?',text:'여유로운 첫 방학. 돈을 벌며 놀러 다닐 수도, 작은 프로젝트를 시작할 수도 있습니다.',choices:[opt('알바하면서 놀러다닌다','재산 증가 · 피로도 소폭 증가 · 교수 관심 소폭 상승',[out('방학 동안 그냥 놀아버렸네,,','알바로 번 돈으로 신나게 놀러 다녔습니다.',{money:5,fatigue:6,interest:3,gap:1})]),opt('사이드 프로젝트에 도전한다','취업 스펙 상승 · 지출 · 피로도 증가 · 잠시 감속',[out('나의 첫 포트폴리오','작지만 끝까지 완성한 경험이 생겼습니다.',{spec:13,money:-5,fatigue:12,slow:2,gap:1,flag:'sideProject'})])]}
 };
 const plan=(Array.isArray(s.year1Plan)&&s.year1Plan.length===4&&s.year1Plan.every(id=>all[id])?s.year1Plan:YEAR1_DEFAULT).slice();
 if(s.flags&&s.flags.partyAll)plan[2]='senior';
 return plan.map(id=>all[id]);
}
// 2학년 중간 자리: 수강신청 전날 이벤트를 확률에 따라 후보로 등록한다.
// newGame이 한 번 뽑아 둔 registrationRoll로 정하므로 2학년 도중에 결과가 바뀌지 않는다.
// 1학년 새내기의 첫 갈림길에서 '동기들과 어울린다'를 고른 사람(freshParty)은 더 높은 확률로 나온다.
export const REGISTRATION_RATE={freshParty:.7,other:.3};
export function hasRegistration(s){return s.year===2&&typeof s.registrationRoll==='number'&&s.registrationRoll<(s.flags&&s.flags.freshParty?REGISTRATION_RATE.freshParty:REGISTRATION_RATE.other);}
const registration=()=>({title:'수강신청 전날',text:'수강신청 전날, 동기들이 술을 마시자고 제안한다.',choices:[opt('수강 신청인데 뭐 어때~ 늦게까지 마신다','피로도 크게 증가 · 학점 하락 · 취업 스펙 하락 · 지출',[out('이번 학기는 공강이 없다…ㅜㅜ','늦잠 자는 바람에 수강신청을 망쳐 이번 학기는 공강이 없다.',{fatigue:20,gpa:-.5,spec:-5,money:-20})],'party'),opt('조금만 마시고 집에 들어간다','학점 크게 상승 · 교수 관심 상승 · 피로도 감소',[out('금공강 확보!!','일찍 들어가 수강신청에 성공했다. 금공강까지 확보!',{gpa:1,interest:10,fatigue:-10})])]});
// 2학년 마지막 자리: 이벤트가 나오는 순간 재산이 TRAVEL_MONEY 이상이면 방학 여행, 아니면 자격증 시험 접수가 나온다.
export const TRAVEL_MONEY=60;
function year2Events(s,[major,team,cert]){
 const fee={...cert,choices:[{...cert.choices[0],outcomes:cert.choices[0].outcomes.map((o,index)=>({...o,delta:{...o.delta,money:-12,...(index===0?{flag:'certificatePassed'}:{})}}))},cert.choices[1]]};
 const list=[major,team,s.money>=TRAVEL_MONEY?travel():fee];
 if(hasRegistration(s))list.splice(1,0,registration());
 return list;
}
const travel=()=>({title:'방학 여행',text:'돈 많이 모았으니 방학 때 놀러 가 볼까?',choices:[opt('통 크게 유럽여행을 다녀온다','재산 크게 감소 · 피로도 크게 감소 · 취업 스펙 소폭 상승',[out('잊지 못할 유럽여행','돈은 많이 들었지만 너무 좋은 경험이 되었다.',{money:-50,fatigue:-30,spec:3})]),opt('국내도 좋아!! 국내여행으로 간다','재산 감소 · 피로도 증가 · 학점 상승',[out('알뜰한 국내여행','돈도 아끼고 짧은 기간으로 다녀온 덕분에 공부를 할 수 있게 되었다.',{money:-20,fatigue:10,gpa:.3})])]});
const job=()=>opt('아르바이트를 한다','생활비 확보 · 피로 증가 · 잠시 감속',[out('통장에 찍힌 급여','생활비 걱정은 줄었지만 몸은 무거워졌습니다.',{money:27,fatigue:19,slow:2,gap:1})]);
const partTimeOffer=()=>({
 title:'알바 대타 제안',
 text:'갑자기 알바 대타 제안이 왔다.',
 choices:[
  opt('돈보다 공부가 중요해!!','재산 감소 · 피로도 감소 · 학점 상승',[
   out('공부를 선택했다','오늘 저녁은 삼각김밥인가,,ㅜ',{money:-5,fatigue:-5,gpa:.3})
  ]),
  opt('알바하러 간다.','재산 증가 · 피로도 증가 · 학점 하락 · 3초 감속',[
   out('대타 알바 보너스!','사장님이 바쁜시간에 고맙다고 보너스를 챙겨주셨다!!',{money:30,fatigue:20,gpa:-.3,slow:3,gap:2})
  ])
 ]
});
const freshmanClub=()=>({
 title:'동아리 홍보지',
 text:'길가다가 동아리 홍보지를 받았다. 근데 생각보다 재밌어 보이는데?',
 choices:[
  opt('동아리에 가입해본다.','피로도 감소 · 지출 · 교수 관심도 감소 · 학점 하락',[
   out('동아리 활동 시작!','동아리가 너무 재밌어서 학점 신경을 못썼다..',{fatigue:-5,money:-5,interest:-5,gpa:-.4,flag:'freshmanClubSeen'})
  ]),
  opt('이번 년도는 충분히 많이 논거 같으니 잠시 넣어둔다.','피로도 증가 · 학점 상승 · 교수 관심도 상승',[
   out('동아리는 내년에','내년을 기대해보자!',{fatigue:5,gpa:.5,interest:8,flag:'freshmanClubSeen'})
  ])
 ]
});
const sophomoreClub=()=>({
 title:'1학년때 못해본 동아리 활동',
 text:'올해는 동아리 활동을 해볼까?',
 choices:[
  opt('그동안 해보고 싶었던 동아리에 가입한다','학점 하락 · 피로도 감소',[
   out('동아리에 푹 빠졌다','동아리에 정신이 팔려 성적을 못챙겼다!',{gpa:-.5,fatigue:-5,flag:'sophomoreClubJoined'})
  ]),
  opt('가입하지 않는다','피로도 증가 · 학점 상승 · 교수 관심도 상승 · 2초 감속',[
   out('공부에 집중한다','동아리는 무슨! 공부나 하자,,ㅜ',{fatigue:10,gpa:.1,interest:8,slow:2,gap:-1})
  ])
 ]
});
const clubRomance=s=>({
 title:'동아리에서 만난 인연',
 text:`동아리에서 친해진 ${s.student==='girl'?'선배':'후배'}가 나에게 관심이 있는 것 같다!`,
 choices:[
  opt('연락을 이어간다.','피로도 감소 · 학점 상승 또는 하락',[
   out('새로운 연애의 시작',`${s.student==='girl'?'남자':'여자'}친구가 생겼다! 두근두근ㅎㅎ`,{fatigue:-10,gpa:.2,boost:2,flag:'dating'}),
   out('안타까운 썸의 끝','연락에 신경 쓰느라 공부도 소홀히 했는데, 결국 연락까지 끊겨버렸네,,ㅜ',{fatigue:-10,gpa:-.4})
  ],'romance'),
  opt('학교에서 CC는 안된다고 들었다.','학점 상승 · 피로도 감소 · 교수 관심도 상승',[
   out('학업에 집중하기로 했다','동아리 활동을 일부러 줄이고 학점 관리에 더 신경 쓰게 되었다.',{gpa:1,fatigue:-3,interest:8})
  ])
 ]
});
const researchChoice=(title='학부연구생으로 참여한다')=>opt(title,'학점·재산 상승 · 교수님 관심도 크게 상승',[
 out('연구실의 새로운 얼굴','연구 경험과 연구비를 얻었습니다. 교수님의 추격이 더 적극적으로 바뀝니다.',{gpa:.4,spec:10,money:18,fatigue:15,interest:27,flag:'research'})
]);
const internRetry=s=>{
 // 기존 등장 확률 70% 안에서 두 시나리오를 각각 절반씩 배정한다.
 const seniorMeal=s.internRetryRoll>=INTERN_RETRY_RATES.appearance/2;
 return {
 title:seniorMeal?'선배님과의 식사':'다시 찾아온 기회',
 text:seniorMeal?'먼저 대학원에 들어간 선배님과 어쩌다 밥을 먹게 되었다. 이야기를 들어 보니 대학원도 생각보다 괜찮은 것 같다!':'교수님이 계속 대학원 자랑을 하신다. 이번에는 연구실에 들어가 볼까, 아니면 인턴에 다시 도전해 볼까?',
 choices:[
  researchChoice(seniorMeal?'교수님을 찾아가 학부연구생으로 참여해본다.':'학부연구생으로 참여해본다.'),
  opt('지난번 부족했던 점을 보완해 다른 기업 인턴에 지원한다.','합격 확률 85% · 스펙 상승 · 피로도 증가',[
   out('인턴에 합격했다!','지난번 부족했던 점을 보완해서 다시 도전했더니 드디어 합격했다!',{spec:23,money:16,fatigue:14,interest:-9,boost:3,flag:seniorMeal?['intern','seniorInternApplied']:'intern'}),
   out('이번에도 아쉬운 불합격','이번에도 아쉽게 불합격했다,, 그래도 다음 기회를 준비해 보자!',{spec:6,fatigue:9,interest:-5,gap:1,...(seniorMeal?{flag:'seniorInternApplied'}:{})})
  ],'internRetry')
 ]
 };
};
export const INTERN_RETRY_RATES={appearance:.7,success:.85};
export function hasInternRetry(s){
 return s.year===3&&s.flags?.internRetryQueued===true;
}
// 영어 시험 이후에 배치하며 자체 공강이 추가되면 한 자리 뒤로 민다.
export function internRetryIndex(s){
 return s.year===s.skipClassYear?3:2;
}
const dormRejection=()=>({
 title:'기숙사 탈락',
 text:'성적 때문에 기숙사 선발에서 탈락했다. 부모님께서는 자취할 거면 스스로 감당하라고 하셨다. 어떡하지?',
 choices:[
  opt('자취를 시작한다.','재산 감소 · 피로도 증가 · 2초 감속',[
   out('혼자 사는 건 쉽지 않다','자취가 생각보다 돈도 많이 들고 신경 쓸 것도 많다ㅜ',{money:-20,fatigue:8,slow:2})
  ]),
  opt('왕복 2시간 통학을 한다.','피로도 크게 증가 · 재산 증가 · 2초 감속',[
   out('고단한 통학 생활','매일 환승하느라 죽을 것 같다,, 그래도 자취비랑 식비는 굳었다.',{fatigue:20,money:10,slow:2})
  ])
 ]
});
export const DORM_GPA_THRESHOLD=2.5;
export function hasDormRejection(s){
 return s.year>=2&&s.year===s.dormRejectionYear;
}
const withdrawal=()=>({title:'수강 철회 기간',text:'수업을 들어 보니 생각했던 것과 너무 다르다. 마침 오늘이 수강 철회 마지막 날이다.',choices:[
 opt('이번 학기는 포기한다','학점 하락 · 피로 회복',[out('수강 철회 완료','드디어 공강이 생겼다! 근데 내 학점은 어떡하지,,',{gpa:-.3,fatigue:-15})]),
 opt('끝까지 버텨본다','학점 상승 · 피로 증가',[out('끝까지 버텼다','어떻게든 학기를 버텼다. 제발 학점만 잘 주세요ㅜ',{gpa:.3,fatigue:15,interest:5})])
]});
const examNotes=()=>({title:'동기들의 족보 공유',text:'동기가 선배에게 받은 시험 족보를 공유해 주겠다고 한다.',choices:[
 opt('족보를 믿고 조금 놀면서 공부한다','학점 상승 또는 하락',[out('족보 적중!','시험 문제가 족보에서 그대로 나왔다!',{gpa:.6,fatigue:-5}),out('예상 밖의 시험','교수님이 시험 문제를 전부 바꾸셨다…',{gpa:-.3,fatigue:10})],'examNotes'),
 opt('강의자료를 보며 공부한다','학점 상승 · 피로 증가',[out('정석대로 공부했다','역시 정직하게 공부한 보람이 있다.',{gpa:.3,fatigue:10,interest:5})])
]});
const datingReality=()=>({title:'연애의 현실',text:'애인이 데이트하자고 한다. 그런데 내일이 전공 시험이다.',choices:[
 opt('공부는 내일의 나에게 맡기고 데이트한다','학점 하락 · 지출 · 피로 회복',[out('즐거운 데이트','행복한 하루였다. 시험지를 보기 전까지는…',{gpa:-.4,money:-10,fatigue:-15})]),
 opt('시험공부에 집중한다','학점 상승 · 피로 증가',[out('공부가 먼저','애인이 서운해하지만 내 학점은 소중하니까,,',{gpa:.4,fatigue:8})]),
 opt('도서관에서 같이 공부한다','학점 상승 · 피로 회복 · 소액 지출',[out('도서관 데이트','공부도 하고 데이트도 했다! 이게 바로 캠퍼스 커플?',{gpa:.2,fatigue:-5,money:-3})])
]});
const contest=()=>({title:'공모전 참가 제안',text:'친구가 함께 공모전에 참가하자고 제안했다. 수상하면 취업에 도움이 될 것 같다.',choices:[
 opt('공모전에 참가한다','스펙 상승 · 피로 증가',[out('공모전 대상!','우리가 대상을 받다니!! 이력서 한 줄 추가!',{spec:20,money:15,fatigue:20,interest:10,flag:'contestWinner'}),out('뜻깊은 도전','수상은 못했지만 좋은 경험이었다.',{spec:8,fatigue:15,money:-5})],'contest'),
 opt('이번에는 참여하지 않는다','학점 상승 · 피로 소폭 증가',[out('전공에 집중','그 시간에 전공 공부나 열심히 하자.',{gpa:.2,fatigue:5})])
]});
const researchReality=()=>({title:'학부연구생의 현실',text:'금요일 저녁, 교수님에게 연락이 왔다. 주말까지 실험 결과를 정리해 달라고 하신다.',choices:[
 opt('주말에도 연구실에 출근한다','학점·스펙 상승 · 피로 및 관심도 증가',[out('주말도 연구실','교수님이 나를 대학원생처럼 대하기 시작했다…',{gpa:.3,spec:15,fatigue:25,interest:20})]),
 opt('개인 일정이 있다고 말씀드린다','피로 회복 · 교수 관심도 감소',[out('주말을 지켜냈다','교수님이 아쉬워하셨지만 내 주말을 지켜냈다!',{fatigue:-15,interest:-10,gap:3})])
]});
const internFirstDay=()=>({title:'인턴 첫 출근',text:'드디어 인턴 첫 출근이다. 팀장님이 생각보다 어려운 업무를 주셨다.',choices:[
 opt('혼자서 해결해본다','스펙 상승 · 피로 증가',[out('일 잘하는 인턴','팀장님께 일 잘한다는 칭찬을 받았다!',{spec:15,fatigue:15,money:5}),out('오늘도 야근','오류가 또 발생했다. 오늘도 야근인가,,',{spec:5,fatigue:25})],'internFirstDay'),
 opt('선배 직원에게 도움을 요청한다','스펙 상승 · 피로 소폭 증가',[out('좋은 사수를 만났다','좋은 사수를 만났다! 하나씩 배워가는 중이다.',{spec:10,fatigue:5})])
]});
const leaveConcern=()=>({title:'휴학의 고민',text:'학업과 취업 준비에 너무 지쳤다. 휴학하고 싶은 마음이 들지만 이번 학기를 이어가기로 했다.',choices:[
 opt('잠깐 쉬어간다','피로 회복 · 지출 · 스펙 하락',[
  out('부모님의 반대','부모님의 반대로 다시 학교에 간다,,',{fatigue:-35,spec:-5,money:-10}),
  out('다시 시작하는 마음','며칠 쉬고 나니 휴학 생각이 사라졌다. 빨리 졸업하고 취업하자!',{fatigue:-35,spec:-5,money:-10})
 ],'leaveConcern'),
 opt('조금만 더 버틴다','학점·스펙 상승 · 피로 증가',[out('이번 학기도 도전','졸업할 때까지만 버텨보자…',{gpa:.3,spec:5,fatigue:20})])
]});
const graduationShortage=()=>({title:'졸업 요건 부족',text:'졸업 요건을 확인했는데 아직 이수해야 할 학점이 남아 있다!',choices:[
 opt('계절학기를 듣는다','학점 상승 · 지출 · 피로 증가',[out('사라진 마지막 방학','내 마지막 방학이 사라졌다… 그래도 졸업은 해야지.',{gpa:.5,money:-20,fatigue:20})]),
 opt('교수님께 상담을 요청한다','학점 상승 · 교수 관심도 증가',[out('교수님의 도움','교수님이 졸업에 도움을 주셨다. 그런데 대학원 이야기를 꺼내신다.',{gpa:.3,interest:20,gap:-2})])
]});
const interviewConflict=()=>({title:'면접 일정이 겹쳤다',text:'대기업과 중소기업의 면접 일정이 같은 날로 잡혔다!',choices:[
 opt('대기업에 도전한다','스펙 상승 또는 하락 · 피로 증가',[out('면접 순항','준비한 질문이 그대로 나왔다!',{spec:15,fatigue:10}),out('압박 면접','면접관의 압박 질문에 머리가 하얘졌다…',{spec:-5,fatigue:20})],'interviewConflict'),
 opt('안정적으로 중소기업 면접에 간다','스펙 상승 · 피로 회복',[out('좋은 첫인상','생각보다 회사 분위기도 좋고 면접도 잘 봤다!',{spec:8,fatigue:-5})])
]});
const livingSupport=()=>({title:'갑작스러운 생활비 지원',text:'부모님께서 고생한다며 용돈을 보내주셨다!',choices:[
 opt('아껴서 생활비에 보탠다','재산 증가',[out('생활비 확보','이번 달 생활비 걱정은 덜었다.',{money:25})]),
 opt('맛있는 것도 먹고 쇼핑도 한다','재산 증가 · 피로 회복',[out('금융치료','역시 금융치료가 최고다!',{money:5,fatigue:-25})])
]});
const birthday=()=>({title:'친구의 생일',text:'친한 친구의 생일이다. 하지만 이번 달 생활비가 빠듯하다.',choices:[
 opt('그래도 친구에게 선물을 사준다','지출 · 피로 회복',[out('친구의 웃음','내 통장은 가벼워졌지만 친구가 좋아해서 다행이다.',{money:-15,fatigue:-10})]),
 opt('마음을 담아 편지를 써준다','피로 회복',[out('마음이 전해졌다','생각보다 친구가 감동받았다.',{fatigue:-5})])
]});
const recommendationLetter=()=>({title:'교수님의 추천서',text:'지원하고 싶은 기업에서 교수님의 추천서를 요구한다. 교수님께 부탁드리면 또 대학원 이야기를 꺼내실 것 같은데…',choices:[
 opt('교수님께 추천서를 부탁드린다','스펙 상승 · 교수 관심도 크게 상승',[out('추천서와 입학 원서','추천서는 받았는데 대학원 입학 원서도 같이 받았다…',{spec:15,interest:25,gap:-2})]),
 opt('내 스펙으로 당당히 지원한다','스펙 상승 · 피로 증가 · 교수 관심도 감소',[out('나만의 길','교수님 도움 없이도 충분히 해낼 수 있다!',{spec:5,fatigue:8,interest:-5})])
]});
const graduationPhoto=()=>({title:'졸업사진 촬영',text:'벌써 졸업사진을 찍을 때가 됐다. 이제 면접도 준비해야 하는데, 졸업사진을 찍으러 갈까?',choices:[
 opt('마지막 추억을 남기러 간다','지출 · 피로와 교수 관심도 감소',[out('마지막 추억','새내기였던 게 엊그제 같은데 벌써 졸업이라니,,',{money:-10,fatigue:-20,interest:-5})]),
 opt('사진은 됐고 취업 준비나 하자','지출 · 스펙 상승 · 피로 증가',[out('취업 준비는 계속된다','졸업사진 대신 이력서에 넣을 증명사진을 찍었다.',{money:-3,spec:8,fatigue:5})])
]});
const finalPersuasion=()=>({title:'교수님의 마지막 설득',text:'졸업을 앞두고 교수님이 마지막으로 면담을 요청하셨다. “정말 대학원 생각 없나? 자네를 위해 장학금까지 알아봤네.”',choices:[
 opt('교수님의 말씀을 진지하게 들어본다','재산·학점 상승 · 교수 관심도 크게 상승',[out('마지막 유혹','듣다 보니 대학원도 괜찮을 것 같은데… 정신 차려!',{money:10,gpa:.2,interest:30,gap:-3})]),
 opt('교수님, 저는 정말 취업할 건데요?','교수 관심도 감소 · 스펙 상승 · 3초 가속',[out('나의 진로를 선택했다','드디어 교수님께 내 진심을 전달했다!',{interest:-25,spec:5,gap:4,boost:3})])
]});
const portfolioProject=()=>({title:'포트폴리오가 된 프로젝트',text:'1학년 때 만들었던 사이드 프로젝트가 문득 생각났다. 조금만 보완하면 취업 포트폴리오로 쓸 수 있을 것 같은데?',choices:[
 opt('기존 프로젝트를 발전시킨다','안정적인 스펙 상승 · 피로 증가',[out('대표 포트폴리오 완성','새내기 때 만든 프로젝트가 나의 대표 포트폴리오가 됐다!',{spec:13,fatigue:8})]),
 opt('새로운 프로젝트를 시작한다','성공 확률 60% · 스펙 상승 · 피로 증가',[
  out('대박 난 프로젝트','새롭게 만든 프로젝트가 생각보다 훨씬 잘 완성됐다. 이력서에 자신 있게 넣을 수 있겠다!',{spec:25,fatigue:15}),
  out('미완성 프로젝트','이것저것 만들다 보니 완성한 프로젝트가 없다,,',{spec:4,fatigue:20})
 ],'portfolioRisk')
]});
const certificateValue=()=>({title:'자격증의 위력',text:'관심 있던 기업에서 인턴 채용 공고를 올렸다. 어? 전에 취득했던 자격증이 우대사항에 있네!',choices:[
 opt('자격증을 활용해 지원서를 작성한다','스펙 상승 · 피로 증가',[out('우대사항 충족','그때 따놓은 자격증 덕분에 서류 전형에서 좋은 평가를 받았다!',{spec:15,fatigue:5})]),
 opt('자격증에 만족하지 않고 실무도 공부한다','스펙 크게 상승 · 피로 증가',[out('실무 역량 향상','자격증 공부할 때 배운 내용을 실제 프로젝트에 적용했다.',{spec:20,fatigue:18})])
]});
const companyContact=()=>({title:'기업 관계자의 명함',text:'공모전에서 만났던 기업 관계자에게 연락이 왔다. 우리 회사 인턴에 지원해 보는 게 어떻겠냐고 하신다!',choices:[
 opt('좋은 기회이니 지원한다','합격 확률 85% · 스펙 상승 · 피로 증가',[
  out('인턴 합격!','공모전에서 좋은 인상을 남긴 덕분에 합격했다!',{spec:23,money:16,fatigue:14,flag:'intern'}),
  out('아쉬운 탈락','아쉽게 탈락했지만 기업과의 인연은 남았다.',{spec:6,fatigue:9})
 ],'internReferral'),
 opt('다른 기업을 좀 더 알아본다','스펙 상승 · 피로 회복',[out('새로운 기회를 준비하다','조급해하지 않고 나에게 맞는 기업을 찾아보기로 했다.',{spec:8,fatigue:-5})])
]});
const researchJobOffer=()=>({title:'교수님의 추천과 기업의 제안',text:'학부연구생으로 수행했던 연구와 관련된 기업에서 채용 제안이 왔다. 그런데 교수님은 대학원에 남기를 바라시는 눈치다.',choices:[
 opt('연구 경험을 살려 기업에 지원한다','스펙 상승 · 교수 관심도 감소',[out('연구 경험을 취업으로','연구실 경험이 취업에도 도움이 되는구나!',{spec:20,interest:-15,fatigue:10,gap:3})]),
 opt('교수님과 함께 연구를 계속한다','학점·스펙·재산 상승 · 교수 관심도 증가',[out('연구실에 남다','연구 실적은 쌓이는데 교수님의 기대도 점점 커진다…',{gpa:.4,spec:10,money:10,interest:25,fatigue:15})])
]});
const parentalExpectations=()=>({title:'부모님의 기대',text:'부모님께서 슬슬 취업 준비는 잘 되어 가냐고 물으신다. 안정적인 직장에 들어갔으면 좋겠다고 하시는데…',choices:[
 opt('부모님이 바라시는 안정적인 직장을 준비한다','취업 스펙 상승 · 피로도 증가',[out('기대에 부응하고 싶다','부모님을 실망시키고 싶지 않아서 채용 정보를 더 열심히 찾아봤다.',{spec:10,fatigue:12})]),
 opt('내가 정말 하고 싶은 일을 찾아본다','취업 스펙 소폭 상승 · 피로 회복',[out('나의 진로를 찾아서','부모님께 솔직하게 말씀드리고 내가 관심 있던 직무를 알아보기로 했다.',{spec:6,fatigue:-8})])
]});
const lastFriendsTrip=()=>({title:'친구들과의 마지막 여행',text:'친구들이 졸업하면 다들 바쁠 테니 마지막으로 함께 여행을 가자고 한다. 면접 준비도 해야 하는데 어떡하지?',choices:[
 opt('친구들과 마지막 여행을 다녀온다','재산 감소 · 피로도 판정 · 20%로 취업 정보 획득',[
  out('잊지 못할 대학생활','졸업 전에 친구들과 좋은 추억을 만들었다. 이제 다시 힘내서 취업 준비를 해보자!',{money:-15,fatigue:-20}),
  out('뜻밖의 인연','여행 중 우연히 현직자를 만나 취업 정보를 얻었다!',{money:-15,fatigue:-20,spec:8}),
  out('어긋난 여행 계획','여행 계획이 틀어져 친구와 싸웠다. 이럴 줄 알았으면 집에 있을걸,,',{money:-15,fatigue:10})
 ],'friendsTrip'),
 opt('아쉽지만 면접 준비에 집중한다','취업 스펙 상승 · 피로도 증가',[out('취업하면 꼭 같이 가자','친구들과 여행은 못 갔지만 예상 면접 질문은 확실하게 준비했다.',{spec:10,fatigue:10})])
]});
const distantCareer=()=>({title:'연인과 취업 지역이 달라졌다',text:'나는 다른 지역의 기업에 지원하고 싶은데 애인은 지금 사는 지역에서 일하고 싶다고 한다. 졸업하면 장거리 연애를 해야 할지도 모른다.',choices:[
 opt('서로 원하는 직장을 선택하고 장거리 연애를 해본다','취업 스펙 상승 · 피로도 소폭 감소',[out('서로의 꿈을 응원하기로 했다','떨어져 있어도 서로 응원하기로 했다. 마음 편히 원하는 기업에 지원했다.',{spec:10,fatigue:-5})]),
 opt('연인과 같은 지역에서 일할 기회를 찾아본다','취업 스펙 감소 · 피로 회복',[out('함께할 미래를 선택했다','지원할 기업은 조금 줄었지만 졸업 후에도 함께할 생각에 마음이 편해졌다.',{spec:-3,fatigue:-12})])
]});
const firstSalary=()=>({title:'첫 월급을 상상하다',text:'인턴에 합격했다는 소식을 듣고 친구들이 밸런스 게임을 제안한다. “평생 일해야 한다면 높은 연봉이 중요해? 아니면 적성에 맞는 일이 중요해?”',choices:[
 opt('적성에 안 맞지만 연봉 8,000만 원인 직장','취업 스펙 상승 · 피로도 증가',[out('돈이 최고지!','일은 힘들어도 통장에 찍힐 월급을 생각하니 공부할 의욕이 생겼다!',{spec:12,fatigue:8})]),
 opt('적성에 딱 맞지만 연봉 3,000만 원인 직장','취업 스펙 상승 · 피로도 감소',[out('행복이 더 중요해!','평생 일할 건데 좋아하는 일을 하는 게 낫지! 마음이 한결 편해졌다.',{spec:5,fatigue:-12})])
]});
const friendsCareerBalance=()=>({title:'친구의 취업 밸런스 게임',text:'인턴을 했던 회사에서 곧 정규직 전환 면접을 본다는 소식에 친구들이 밸런스 게임을 시작한다. “넌 잘될 거야!! 근데 너라면 둘 중 어느 회사에 다닐래?”',choices:[
 opt('집에서 5분 거리지만 주 6일 출근','취업 스펙 상승 · 피로도 증가',[out('가까운 직장이 최고!','걸어서 출근하는 건 좋은데 토요일에도 출근이라니…',{spec:5,fatigue:5})]),
 opt('왕복 3시간 거리지만 주 4일 출근','취업 스펙 소폭 상승 · 피로도 감소',[out('쉬는 날이 최고!','출퇴근은 힘들겠지만 일주일에 3일이나 쉰다고?! 완전 럭키비키잖아!',{spec:2,fatigue:-5})])
]});
const graduateTrial=()=>({title:'교수님의 대학원 체험 제안',text:'교수님이 딱 하루만 대학원 생활을 체험해 보라고 하신다. 정말 하루만인 거겠지?',choices:[
 opt('하루 정도는 괜찮겠지?','스펙 상승 · 교수 관심도 증가',[out('내 자리가 생겼다?!','하루만 체험한다고 했는데 교수님이 내 자리를 마련해 놓으셨다.',{spec:10,interest:20})]),
 opt('교수님, 저 오늘 면접인데요!','교수 관심도 감소 · 3초 가속',[out('일단 탈출 성공','사실 면접은 내일이지만 일단 도망쳤다.',{interest:-5,boost:3})])
]});
const friendInterviewFailure=()=>({title:'친구의 면접 탈락 소식',text:'같이 취업을 준비하던 친구가 면접에서 떨어졌다며 밥을 먹자고 한다. 나도 곧 면접인데…',choices:[
 opt('친구를 위로하러 간다','재산 감소 · 피로 회복',[out('서로를 응원하는 친구','친구 덕분에 나도 마음이 편해졌다. 우리 둘 다 꼭 붙자!',{money:-5,fatigue:-15})]),
 opt('면접 준비에 집중한다','스펙 상승 · 피로 소폭 증가',[out('취업하면 꼭 밥 사줄게','취업하면 꼭 맛있는 거 사줄게. 오늘은 면접 준비에 집중했다.',{spec:8,fatigue:8})])
]});
const extraAssignment=()=>({title:'교수님의 추가 과제',text:'성적이 너무 낮아 고민하던 중 교수님이 추가 과제를 제출하면 보충 점수를 주겠다고 하셨다.',choices:[
 opt('추가 과제를 열심히 완성한다','학점 크게 상승 · 피로 증가',[out('학점을 되살렸다','막막했던 학점이 조금씩 회복되고 있다!',{gpa:.6,fatigue:12,interest:5})]),
 opt('교수님께 부족한 부분을 여쭤본다','학점 상승 · 피로 회복',[out('다시 공부할 방향을 찾았다','뭘 놓쳤는지 알고 나니 다시 도전할 용기가 생겼다.',{gpa:.3,fatigue:-5,interest:3})])
]});
const careerAdvice=()=>({title:'선배의 취업 조언',text:'아직 취업 스펙이 부족한 게 걱정이다. 취업한 선배가 지금부터 준비해도 늦지 않다고 조언해준다.',choices:[
 opt('선배의 조언대로 부족한 실무 역량을 보완한다','스펙 크게 상승 · 피로 증가',[out('늦었어도 시작했다','부족한 부분부터 차근차근 채우니 자신감이 생긴다.',{spec:15,fatigue:10})]),
 opt('지원할 직무를 함께 정리해본다','스펙 상승 · 피로 회복',[out('나에게 맞는 방향','혼자 막막하던 마음이 한결 가벼워졌다.',{spec:8,fatigue:-10})])
]});
const campusWork=()=>({title:'학교 근로장학생 모집',text:'생활비가 거의 떨어졌다. 마침 학교에서 단기 근로장학생을 모집한다는 공지가 올라왔다.',choices:[
 opt('교내 근로를 신청한다','재산 상승 · 피로 증가',[out('생활비를 마련했다','공강 시간에 근로를 하며 당장 필요한 생활비를 마련했다.',{money:25,fatigue:6})]),
 opt('짧은 시간만 근로하고 쉬어간다','재산 소폭 상승 · 피로 감소',[out('숨통이 트였다','적은 돈이지만 생활비를 마련하고 잠깐 쉬었다.',{money:12,fatigue:-5})])
]});
const fallingBehind=()=>({title:'혼자만 뒤처진 기분',text:'친구들은 성적도 스펙도 잘 챙기는 것 같은데 나만 제자리인 기분이다. 이대로 포기할 순 없지.',choices:[
 opt('지금부터 부족한 부분을 하나씩 채운다','학점·스펙 상승 · 피로 증가',[out('나만의 속도','작은 목표부터 달성하니 아직 기회가 있다는 생각이 들었다.',{gpa:.35,spec:12,fatigue:8})]),
 opt('잠깐 쉬면서 계획을 다시 세운다','학점·스펙 소폭 상승 · 피로 회복',[out('다시 시작할 용기','다른 사람과 비교하기보다 내가 할 수 있는 것부터 시작하기로 했다.',{gpa:.15,spec:7,fatigue:-15})])
]});
const EXTRA_SCENARIOS={partTimeOffer,freshmanClub,sophomoreClub,clubRomance,withdrawal,examNotes,datingReality,contest,researchReality,internFirstDay,leaveConcern,graduationShortage,interviewConflict,livingSupport,birthday,recommendationLetter,graduationPhoto,finalPersuasion,portfolioProject,certificateValue,companyContact,researchJobOffer,parentalExpectations,lastFriendsTrip,distantCareer,firstSalary,friendsCareerBalance,graduateTrial,friendInterviewFailure,extraAssignment,careerAdvice,campusWork,fallingBehind};
export const ROMANCE_RATES={year2:.7,year3:.3,success:.5};
export function hasEarlyRomance(s){
 return s.year===3&&s.flags?.romanceYear3Queued===true;
}
export const CLUB_GPA_THRESHOLD=3.0;
export const SOPHOMORE_CLUB_RATE=.5;
export function baseEventCount(s){
 return (s.year===1?4:3)+(s.year===s.skipClassYear?1:0)+(hasRegistration(s)?1:0);
}
// 기존 이벤트의 순서는 유지하면서 추가 시나리오를 같은 일정에 배치한다.
function regularEventTimes(s){
 const n=baseEventCount(s);
 return n===3?[6,13.5,20.5]:n===4?[5,10.5,16,21.5]:n===5?[4,8.5,13,17.5,22]:[3.5,7.5,11.5,15.5,19.5,23.5];
}
const COMMON_EVENTS=new Set(['skipClass','partTimeOffer','dormRejection','livingSupport','birthday']);
const EVENT_PRIORITY={
 finalPersuasion:99,recommendationLetter:96,graduationPhoto:95,clubRomance:85,internRetry:85,
 freshmanClub:80,sophomoreClub:80,companyContact:84,researchJobOffer:82,portfolioProject:81,certificateValue:81,datingReality:75,researchReality:75,internFirstDay:75,
 graduationShortage:75,leaveConcern:70,registration:60,
 // 회복 기회는 크게 불리한 플레이어에게만 나오므로 다른 추가 이벤트보다 먼저 자리를 잡는다.
 campusWork:90,fallingBehind:90,extraAssignment:90,careerAdvice:90,
 firstSalary:76,distantCareer:97,
 // 4학년 진로에 따라 둘 중 하나만 50%로 뽑히므로, 뽑히면 졸업사진(95) 바로 다음으로 자리를 잡는다.
 friendsCareerBalance:94,friendInterviewFailure:94,
 parentalExpectations:50,graduateTrial:50,lastFriendsTrip:50
};
export const MAX_GRADE_EVENTS=5;
export function candidateSlots(s){
 const times=regularEventTimes(s);
 const skip=s.year===s.skipClassYear;
 const regular=times.map((time,index)=>{
  const optional=skip&&index===SKIP_CLASS_INDEX?'skipClass':hasRegistration(s)&&index===(skip?2:1)?'registration':null;
  return {time,key:optional??`base:${index}`,eventId:optional,priority:optional?(optional==='skipClass'?101:EVENT_PRIORITY[optional]??40):100,required:!optional};
 });
 if(hasInternRetry(s)){
  const i=internRetryIndex(s);
  regular.splice(i,0,{time:(times[i-1]+times[i])/2,key:'internRetry',eventId:'internRetry',priority:EVENT_PRIORITY.internRetry});
 }
 const tail=s.extraEvents??[];
 const tailSlots=tail.map((id,i)=>({
  time:tail.length<=3?(i<2?24+i:25.5):(times.at(-1)+(26-times.at(-1))*(i+1)/(tail.length+1)),
  key:`tail:${id}`,eventId:id,priority:EVENT_PRIORITY[id]??40
 }));
 const original=[
  ...(hasDormRejection(s)?[{time:0,key:'dormRejection',eventId:'dormRejection',priority:110}]:[]),
  ...(hasEarlyRomance(s)?[{time:2.5,key:'earlyRomance',eventId:'clubRomance',priority:EVENT_PRIORITY.clubRomance}]:[]),
  ...regular,...tailSlots
 ].map((slot,originalIndex)=>({...slot,originalIndex}));
 const middle=(s.midEvents??[]).map(slot=>({...slot,key:`mid:${slot.id}`,eventId:slot.id,priority:EVENT_PRIORITY[slot.id]??40}));
 return [...original,...middle].map(slot=>({...slot,common:COMMON_EVENTS.has(slot.eventId)})).sort((a,b)=>a.time-b.time);
}
function completedOriginalEvents(s){
 return candidateSlots(s).slice(0,s.eventIndex).filter(slot=>slot.originalIndex!==undefined).length;
}
function queueNewEvent(s,id,chance,at){
 const decisions=s.newEventDecisions??(s.newEventDecisions={});
 if(Object.hasOwn(decisions,id))return;
 const rolls=s.newEventRolls??(s.newEventRolls={});
 const selected=chance===1||(rolls[id]??(rolls[id]=Math.random()))<chance;
 decisions[id]=selected;
 if(!selected)return;
 const completed=candidateSlots(s).slice(0,s.eventIndex);
 if(at!==undefined&&at>s.yearTime&&at>(completed.at(-1)?.time??-1)){
  (s.midEvents??(s.midEvents=[])).push({id,time:at});
 }else{
  (s.extraEvents??(s.extraEvents=[])).push(id);
 }
}
export const LINKED_EVENT_RATE=.8;
export function scheduleNewEvents(s){
 const times=regularEventTimes(s);
 const between=(i,fraction)=>(times[i]+(times[i+1]-times[i])*fraction);
 if(s.year===1){
  queueNewEvent(s,'withdrawal',.5,between(0,1/3));
  // 개강파티 선택이 확정된 뒤, 선배님의 술 한잔이 예정되지 않은 경우만 족보를 예약한다.
  if(completedOriginalEvents(s)>=1&&!s.flags.partyAll)queueNewEvent(s,'examNotes',.5,between(0,2/3));
 }
 if(s.year===2)queueNewEvent(s,'contest',.5,between(0,.5));
 if(s.year>=2&&s.flags.dating)queueNewEvent(s,'datingReality',LINKED_EVENT_RATE);
 if(s.year===4&&s.flags.intern)queueNewEvent(s,'internFirstDay',LINKED_EVENT_RATE);
 if(s.year===3){
  if(s.flags.sideProject)queueNewEvent(s,'portfolioProject',LINKED_EVENT_RATE);
  if(s.flags.certificatePassed)queueNewEvent(s,'certificateValue',LINKED_EVENT_RATE);
  if(s.flags.contestWinner)queueNewEvent(s,'companyContact',LINKED_EVENT_RATE);
  if(s.flags.research)queueNewEvent(s,'researchJobOffer',LINKED_EVENT_RATE);
  if(s.flags.research)queueNewEvent(s,'researchReality',LINKED_EVENT_RATE);
  queueNewEvent(s,'parentalExpectations',.5,between(1,.5));
  if(!s.flags.research&&candidateSlots(s).slice(0,s.eventIndex).some(slot=>slot.required))queueNewEvent(s,'graduateTrial',.5,between(1,.65));
  if(s.flags.intern){
   queueNewEvent(s,'firstSalary',.5);
   queueNewEvent(s,'internFirstDay',LINKED_EVENT_RATE);
  }
  if(s.fatigue>=70)queueNewEvent(s,'leaveConcern',.8);
 }
 if(s.year===4){
  if(!s.flags.intern)queueNewEvent(s,'recommendationLetter',LINKED_EVENT_RATE,between(0,.3));
  // 3학년 인턴 합격자: "첫 월급을 상상하다"가 뽑히지 않았으면 50% 확률로 정규직 전환 면접 뒤에 나온다(둘 중 하나만).
  if(s.flags.intern&&!s.newEventDecisions?.firstSalary)queueNewEvent(s,'friendsCareerBalance',.5,between(0,.5));
  // 졸업사진은 4학년 진로와 무관하게 첫 기본 이벤트보다 앞에서 한 번만 추첨한다.
  if(s.yearTime<times[0]*.5)queueNewEvent(s,'graduationPhoto',.8,times[0]*.5);
  if(s.flags.seniorInternApplied)queueNewEvent(s,'finalPersuasion',LINKED_EVENT_RATE,between(1,.8));
  if(s.gpa+1e-10<3)queueNewEvent(s,'graduationShortage',1,between(0,.5));
  queueNewEvent(s,'interviewConflict',.5,between(1,.5));
  queueNewEvent(s,'lastFriendsTrip',.5,between(1,.25));
  // 인턴이 아닌 사람(공개 채용·연구생): 4학년 시작 때 50% 확률로 정한다.
  if(!s.flags.intern)queueNewEvent(s,'friendInterviewFailure',.5,between(1,.8));
  if(s.flags.dating)queueNewEvent(s,'distantCareer',LINKED_EVENT_RATE,between(1,.75));
 }
 // 회복 기회는 크게 불리한 플레이어에게만 예약한다. 한 학년에 하나, 같은 종류는 한 판에 한 번만 나온다.
 if(s.recoveryYear!==s.year){
  const lowSpec=(s.year===3&&s.spec<20)||(s.year===4&&s.spec<30);
  const available=[
   ['campusWork',s.money>0&&s.money<=5],
   ['fallingBehind',lowSpec&&s.gpa<2.5],
   ['extraAssignment',s.year>=2&&s.gpa<2],
   ['careerAdvice',lowSpec]
  ].find(([id,eligible])=>eligible&&!Object.hasOwn(s.newEventDecisions??{},id));
  if(available){queueNewEvent(s,available[0],1);s.recoveryYear=s.year;}
 }
 if(s.money<15)queueNewEvent(s,'livingSupport',.7);
 if(s.birthdayYear===undefined){
  const rolls=s.newEventRolls??(s.newEventRolls={});
  const roll=rolls.birthday??(rolls.birthday=Math.random());
  s.birthdayYear=roll<.5?1+Math.floor(roll/.125):0;
 }
 if(s.year===s.birthdayYear)queueNewEvent(s,'birthday',1,between(times.length-2,.75));
}
// 한 학년의 기본 시나리오 뒤에 조건을 충족한 추가 시나리오를 예약한다.
// 예약 목록을 유지하여 결과로 능력치가 달라져도 이벤트 순서가 바뀌지 않는다.
export function scheduleExtraEvents(s){
 const extras=s.extraEvents??(s.extraEvents=[]);
 if(s.year===1&&(s.yearPlan?.year===s.year?s.eventIndex>=MAX_GRADE_EVENTS:completedOriginalEvents(s)>=baseEventCount(s))&&!s.flags.freshmanClubChecked){
  s.flags.freshmanClubChecked=true;
  if(s.gpa+1e-10<CLUB_GPA_THRESHOLD)extras.push('freshmanClub');
 }
 // 2학년 동아리 활동: 동아리 홍보지를 본 사람은 LINKED_EVENT_RATE(80%), 못 본 사람도 SOPHOMORE_CLUB_RATE(50%) 확률로 나온다.
 // 못 본 사람의 판정은 별도 값(newEventRolls.sophomoreClubOpen)으로 한 번만 뽑는다.
 if((s.year===2||s.year===3&&s.flags.freshmanClubSeen)&&!extras.includes('sophomoreClub')){
  const rolls=s.newEventRolls??(s.newEventRolls={});
  const open=(rolls.sophomoreClubOpen??=Math.random())<SOPHOMORE_CLUB_RATE;
  queueNewEvent(s,'sophomoreClub',s.flags.freshmanClubSeen?LINKED_EVENT_RATE:open?1:0);
 }
 if(s.year===2&&s.flags.sophomoreClubJoined&&!s.flags.romanceYear2Checked){
  s.flags.romanceYear2Checked=true;
  s.romanceYear2Roll??=Math.random();
  if(s.romanceYear2Roll<ROMANCE_RATES.year2){
   extras.push('clubRomance');
   s.flags.romanceYear2Queued=true;
  }
 }
 if(s.year===3&&s.flags.sophomoreClubJoined&&!s.flags.romanceYear2Queued&&!s.flags.romanceYear3Checked){
  s.flags.romanceYear3Checked=true;
  s.romanceYear3Roll??=Math.random();
  if(s.romanceYear3Roll<ROMANCE_RATES.year3)s.flags.romanceYear3Queued=true;
 }
 if(s.year===3&&s.flags.internRejected&&!s.flags.internRetryChecked){
  s.flags.internRetryChecked=true;
  s.internRetryRoll??=Math.random();
  if(s.internRetryRoll<INTERN_RETRY_RATES.appearance)s.flags.internRetryQueued=true;
 }
 if(!s.flags.partTimeOfferQueued&&(s.money<25||s.gpa+1e-10>=3.7)){
  extras.push('partTimeOffer');
  s.flags.partTimeOfferQueued=true;
 }
}
// 후보 시각은 순서 결정에만 사용한다. 실제 게임에서는 공통 이벤트까지 다섯 자리에 배치한다.
export const YEAR_TIMES=Object.freeze([4,8.5,13,17.5,22]);
export function candidateScenario(s,slot=candidateSlots(s)[s.eventIndex]){
 if(!slot)return undefined;
 if(slot.id)return EXTRA_SCENARIOS[slot.id](s);
 return getExistingScenario({...s,eventIndex:slot.originalIndex});
}

function collectCandidates(s){
 scheduleExtraEvents(s);
 scheduleNewEvents(s);
 return candidateSlots(s).map(slot=>({...slot,event:candidateScenario(s,slot)}));
}

// 조건부 후보가 부족한 학년에는 별도 조건이 없는 일상 선택으로 빈 자리만 채운다.
const campusDays=[
 ['공강 두 시간','다음 수업까지 시간이 남았습니다. 어떻게 보낼까요?'],
 ['도서관 마감 전','도서관이 곧 문을 닫습니다. 조금 더 공부할까요?'],
 ['주말 계획','모처럼 일정이 없는 주말입니다. 무엇을 할까요?'],
 ['기말고사 준비','시험 범위가 넓습니다. 오늘은 어떻게 준비할까요?'],
 ['빈 강의실','수업이 일찍 끝났습니다. 남은 시간을 활용해 볼까요?'],
 ['졸업 전 마지막 공부','졸업을 앞두고 한 번 더 실력을 다질 기회입니다.']
];
export function scenarioSchedule(s){
 if(s.yearPlan?.year===s.year)return s.yearPlan.slots;
 const candidates=collectCandidates(s);
 const incoming=s.nextCandidates??[];
 s.nextCandidates=[];
 const pool=[...candidates,...incoming];
 // 여행 후보(50%) 중 전체 추첨값 0~15% 구간만 우선 배정한다.
 for(const slot of pool){
  if(slot.eventId==='lastFriendsTrip'&&s.newEventRolls?.lastFriendsTrip<.15)slot.priority=97;
 }
 const slots=[];
 const recovery=new Set(['campusWork','fallingBehind','extraAssignment','careerAdvice']);
 for(const slot of pool.sort((a,b)=>b.priority-a.priority||a.time-b.time)){
  if(recovery.has(slot.eventId)&&slots.some(x=>recovery.has(x.eventId)))continue;
  if(!slots.some(x=>x.event.title===slot.event.title))slots.push(slot);
  if(slots.length===MAX_GRADE_EVENTS)break;
 }
 while(slots.length<MAX_GRADE_EVENTS){
  const n=s.campusDayIndex??0;
  s.campusDayIndex=n+1;
  const [title,text]=campusDays[n % campusDays.length];
  const event={title,text,choices:[study('남아서 공부한다','학점과 스펙 상승 기회 · 피로 증가',.18,5),rest()]};
  slots.push({key:'campus:'+n,time:8+(MAX_GRADE_EVENTS-slots.length)*4,event});
 }
 slots.sort((a,b)=>a.time-b.time);
 slots.forEach((slot,i)=>{slot.time=i===0&&slot.eventId==='dormRejection'?0:YEAR_TIMES[i];});
 s.yearPlan={year:s.year,slots,initialTitles:candidates.map(x=>x.event.title),checked:0};
 return slots;
}
export function getScenario(s){return scenarioSchedule(s)[s.eventIndex]?.event;}

// 선택 결과로 추가되거나 바뀐 시나리오는 다음 학년에만 추첨 대상이 된다.
export function updateCandidates(s){
 const plan=s.yearPlan;
 if(!plan||s.year===4||plan.checked===s.eventIndex)return;
 plan.checked=s.eventIndex;
 for(const slot of collectCandidates(s)){
  if(plan.initialTitles.includes(slot.event.title)||s.nextCandidates.some(x=>x.event.title===slot.event.title))continue;
  s.nextCandidates.push({...slot,key:'next:'+slot.key,priority:Math.max(88,slot.priority),time:10+s.nextCandidates.length});
 }
}
function getExistingScenario(s){
 const y=s.year;
 const dorm=hasDormRejection(s);
 if(dorm&&s.eventIndex===0)return dormRejection();
 const afterDorm=s.eventIndex-(dorm?1:0);
 const early=hasEarlyRomance(s);
 if(early&&afterDorm===0)return clubRomance(s);
 const afterEarly=afterDorm-(early?1:0);
 const retry=hasInternRetry(s);
 const retryIndex=internRetryIndex(s);
 if(retry&&afterEarly===retryIndex)return internRetry(s);
 const normalIndex=afterEarly-(retry&&afterEarly>retryIndex?1:0);
 const extraIndex=normalIndex-baseEventCount(s);
 if(extraIndex>=0){
  const factory=EXTRA_SCENARIOS[s.extraEvents?.[extraIndex]];
  return factory?.(s);
 }
 if(y===s.skipClassYear&&normalIndex===SKIP_CLASS_INDEX)return skipClass();
 const i=y===s.skipClassYear&&normalIndex>SKIP_CLASS_INDEX?normalIndex-1:normalIndex;
 const events={
 1:year1Events(s,[{title:'새내기의 첫 갈림길',text:'내일은 아침 9시 전공 수업. 동기들이 술자리에 부릅니다.',choices:[opt('동기들과 어울린다','피로 감소 · 지출 · 늦잠, 다툼, 교수님께 들킬 위험',[out('좋은 사람들을 만났다','새 친구들과 웃고 떠들며 스트레스를 풀었습니다.',{fatigue:-16,money:-10,spec:3,interest:-4,gap:2,flag:'freshParty'}),out('아뿔싸, 늦잠!','전공 수업 출석을 놓쳤습니다.',{gpa:-.18,money:-12,fatigue:8,interest:-2,flag:'freshParty'}),out('친구와 말다툼','사소한 말 한마디로 분위기가 싸해졌습니다. 마음이 무거워 잠도 설쳤습니다.',{fatigue:14,money:-10,interest:-2,flag:'freshParty'}),out('교수님께 딱 걸렸다','“어제 즐거웠나? 수업 끝나고 연구실에 좀 들르게.” 교수님이 당신을 더 눈여겨보기 시작합니다.',{fatigue:-10,money:-10,interest:12,gap:-1.5,flag:'freshParty'})],'party'),rest()]},{title:'첫 중간고사',text:'전공 시험이 코앞입니다. 도서관 자리는 딱 하나 남았습니다.',choices:[study('도서관에서 공부한다','피로가 낮을수록 성공 확률 상승',.42,5),rest('잠을 충분히 잔다')]}]),
 2:year2Events(s,[{title:'전공의 무게',text:'이번 시험은 졸업 필수 과목. 그런데 이번 달 생활비도 빠듯합니다.',choices:[study('전공 시험에 집중한다','학점과 스펙 상승 기회 · 피로 증가',.42,8),job()]},{title:'팀 프로젝트의 밤',text:'팀원의 연락이 끊겼습니다. 내일 아침까지 결과물을 제출해야 합니다.',choices:[opt('밤을 새워 완성한다','스펙 크게 상승 · 피로와 관심도 상승',[out('프로젝트 우수상','교수님이 연구실 면담을 제안했습니다.',{gpa:.2,spec:16,fatigue:26,interest:16,boost:3}),out('절반의 완성','졸면서 해서 제출 안하는게 더 나았을지도,,',{spec:8,fatigue:22,gpa:.05})],'project'),opt('범위를 줄여 마무리한다','무리하지 않고 경험을 쌓는다.',[out('현실적인 일정 관리','핵심 기능만 완성하고 포기했습니다.',{spec:8,fatigue:5,money:-4,gap:2})])]},{title:'자격증 시험 접수',text:'취업에 도움이 될 자격증 시험이 열립니다. 응시료는 12만원입니다.',choices:[study('자격증 시험에 도전','학점 소폭 · 스펙 상승 · 응시료 12',.12,16),rest('이번 방학은 재충전')]}]),
 3:[{title:'교수님의 연구실 제안',text:'“자네, 학부연구생 해볼 생각 없나?” 마침 기업 인턴 모집도 오늘 마감입니다.',choices:[researchChoice(),opt('기업 인턴에 지원한다','합격 확률은 취업 스펙에 따라 상승',[out('인턴 합격!','실무 경험을 쌓았습니다. 4학년 정규직 전환 기회가 열립니다.',{spec:23,money:16,fatigue:14,interest:-9,boost:4,flag:'intern'}),out('아쉬운 불합격','지원서를 쓰며 부족한 점을 알게 되었습니다.',{spec:6,fatigue:9,interest:-5,gap:1,flag:'internRejected'})],'intern')]},{title:s.flags.research?'학회 발표 기회':'영어 시험이 다가온다',text:s.flags.research?'교수님이 학회 발표를 권합니다. 좋은 경험이지만 준비 시간이 필요합니다.':'채용 공고의 어학 점수 조건이 눈에 들어옵니다.',choices:[study(s.flags.research?'학회 발표를 준비한다':'어학 시험을 준비한다','학점·스펙 상승 기회 · 피로 주의',.18,15),rest('쉬면서 컨디션을 관리한다')]},{title:'취업 박람회',text:'채용 상담과 모의 면접이 열립니다. 교수님도 행사장에 계십니다.',choices:[opt('모의 면접에 참여한다','스펙 상승 · 잠깐 가속',[out('자기소개가 자연스러워졌다','현직자의 조언 덕분에 자신감이 붙었습니다.',{spec:13,money:-5,fatigue:10,boost:3,interest:-5})]),job()]}],
 4:[{title:s.flags.intern?'정규직 전환 면접':s.flags.research?'석박통합 제안':'마지막 공개 채용',text:s.flags.intern?'인턴으로 일했던 회사에서 정규직 전환 면접을 제안했습니다.':s.flags.research?'“등록금도 지원해 줄게. 연구를 계속해 보는 건 어떤가?”':'졸업 논문과 입사 지원서 마감이 겹쳤습니다.',choices:s.flags.research&&!s.flags.intern?[opt('정중하게 취업 의사를 밝힌다','스펙 상승 · 교수님 관심도 감소',[out('나의 길을 선택했다','교수님도 결국 당신의 진로를 응원해 주셨습니다.',{spec:14,interest:-20,gap:4,flag:'declined'})]),opt('연구를 조금 더 돕는다','학점 상승 · 피로와 관심도 증가',[out('한 번만 더, 연구실','논문 실적은 늘었지만 교수님의 기대도 커졌습니다.',{gpa:.4,spec:10,fatigue:20,interest:22})])]:[opt(s.flags.intern?'전환 면접을 준비한다':'채용 지원에 집중한다','스펙 상승 · 지출 · 피로 증가',[out('준비된 지원자',s.flags.intern?'실무 경험과 포트폴리오를 잘 정리했습니다. 정규직 전환에 성공했습니다!':'실무 경험과 포트폴리오를 잘 정리했습니다.',{spec:s.flags.intern?21:16,fatigue:16,money:-8,boost:3,...(s.flags.intern?{flag:'converted'}:{})})]),study('졸업 논문부터 마무리한다','학점 확보 · 교수님 관심도 상승',.4,6)]},{title:'졸업의 마지막 관문',text:'졸업 심사가 다가옵니다. 학점 2.5 이상이 필요합니다.',choices:[study('논문과 남은 과목에 집중','학점 상승 기회 · 높은 피로에 주의',.48,5),opt('면접 연습에 집중한다','취업 스펙 상승 · 학점은 그대로',[out('예상 질문 완벽 대비','나의 이야기를 설득력 있게 전달할 수 있게 되었습니다.',{spec:15,fatigue:12,interest:-6,gap:2})])]},{title:'마지막 면접 전날',text:'이제 캠퍼스를 벗어날 시간. 내일의 나를 위해 무엇을 할까요?',choices:[opt('포트폴리오를 최종 점검','스펙 상승 · 피로 증가',[out('모든 준비를 마쳤다','마지막까지 최선을 다했습니다. 이제 결승선까지 달리세요!',{spec:11,fatigue:14,boost:4,gap:2})]),rest('충분히 쉬고 면접에 간다')]}]
 };
 return events[y][i];
}
export function resolve(s,choice,rng=Math.random){const o=choice.outcomes;if(o.length===1)return o[0];let r=rng();if(choice.type==='romance')return o[r<ROMANCE_RATES.success?0:1];if(choice.type==='examNotes'||choice.type==='portfolioRisk')return o[r<.6?0:1];if(choice.type==='friendsTrip')return o[r<.7?0:r<.9?1:2];if(choice.type==='contest')return o[r<.4?0:1];if(choice.type==='internFirstDay'||choice.type==='interviewConflict'||choice.type==='leaveConcern')return o[r<.5?0:1];if(choice.type==='study'){const p=s.fatigue>=65?[.45,.35,.20]:[.75,.20,.05];return o[r<p[0]?0:r<p[0]+p[1]?1:2];}if(choice.type==='intern')return o[r<Math.min(.9,.38+s.spec*.007)?0:1];if(choice.type==='internRetry'||choice.type==='internReferral')return o[r<INTERN_RETRY_RATES.success?0:1];if(choice.type==='project')return o[r<(s.fatigue>=65?.5:.8)?0:1];if(choice.type==='party'){let acc=0;for(let i=0;i<o.length;i++){acc+=PARTY_RATES[i]??0;if(r<acc)return o[i];}return o[o.length-1];}return o[r<.7?0:1];}
