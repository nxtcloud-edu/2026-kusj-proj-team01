// 조건, 선택지, 확률 결과를 분리한 시나리오 데이터.
const opt=(title,desc,outcomes,type)=>({title,desc,outcomes,type});
// 술자리 결과 확률: 즐거운 시간 · 늦잠 · 친구와 다툼 · 교수님께 들킴
export const PARTY_RATES=[.55,.2,.15,.1];
const out=(title,text,delta)=>({title,text,delta});
const study=(title,desc,gain=.35,spec=5)=>opt(title,desc,[out('노력은 배신하지 않았다!','좋은 성적을 받았습니다. 교수님이 눈여겨보기 시작합니다.',{gpa:gain,spec,fatigue:13,interest:9,gap:2}),out('아쉬운 결과','공부한 만큼 점수가 나오지 않았습니다.',{gpa:.08,spec:2,fatigue:15,interest:3}),out('밤샘의 역효과','집중력이 떨어져 실수가 늘었습니다. 쉬어갈 때도 필요합니다.',{gpa:-.12,fatigue:22,gap:-1})],'study');
const rest=(title='일찍 귀가한다')=>opt(title,'피로 회복 · 추격 거리 증가 · 학점 -0.2 · 취업 스펙 -5',[out('충분한 재충전','푹 쉬고 몸이 가벼워졌습니다.',{fatigue:-23,interest:-5,gap:3.5,gpa:-.2,spec:-5})]);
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
 meeting:{title:'과팅 제안',text:`친구가 과팅을 제안했다!! 뭐?! 상대방이 ${s.student==='girl'?'차은우':'카리나'} 닮았다고?!`,choices:[opt('거절하고 쓸쓸히 도서관으로 간다','학점 소폭 상승 · 피로도 감소',[out('쓸쓸한 도서관','공부는 했지만, 친구들이 사이좋게 사진 찍어 올린 스토리를 보고 말았습니다.',{gpa:.15,fatigue:-12,interest:3})]),opt('처음 과팅을 해본다','재산 크게 감소 · 피로도 감소',[out('첫 과팅의 대가','첫 과팅에 신나서 옷을 사는 데 돈을 너무 많이 써버렸네…',{money:-20,fatigue:-15,interest:-4,gap:2})])]},
 senior:{title:'선배님의 술 한잔',text:'개강파티 때 친해진 선배님이 술을 사주신다고 연락이 왔다!!',choices:[opt('선배님 감사합니다 ♡','학점 상승 · 피로도 소폭 감소',[out('선배님의 성적 꿀팁','선배님한테 성적 꿀팁을 얻었다!',{gpa:.25,fatigue:-5,interest:-2})],'party'),opt('정중히 거절한다','학점 소폭 하락 · 교수 관심 상승',[out('아싸가 되었다ㅜㅜ','선배님의 제안을 거절했더니 과에서 아싸가 되어 버렸습니다.',{gpa:-.15,fatigue:3,interest:8})])]},
 vacation:{title:'방학을 어떻게 보내지?',text:'여유로운 첫 방학. 돈을 벌며 놀러 다닐 수도, 작은 프로젝트를 시작할 수도 있습니다.',choices:[opt('알바하며 놀러다니기','재산 증가 · 피로도 감소 · 교수 관심 소폭 상승',[out('방학 동안 그냥 놀아버렸다~!','알바로 번 돈으로 신나게 놀러 다녔습니다.',{money:10,fatigue:-6,interest:3,gap:1})]),opt('사이드 프로젝트에 도전','취업 스펙 상승 · 지출 · 잠시 감속',[out('나의 첫 포트폴리오','작지만 끝까지 완성한 경험이 생겼습니다.',{spec:13,money:-5,fatigue:6,slow:2,gap:1})])]}
 };
 const plan=(Array.isArray(s.year1Plan)&&s.year1Plan.length===4&&s.year1Plan.every(id=>all[id])?s.year1Plan:YEAR1_DEFAULT).slice();
 if(s.flags&&s.flags.partyAll)plan[2]='senior';
 return plan.map(id=>all[id]);
}
// 2학년 중간 자리: 수강신청 전날 이벤트가 판마다 무작위로 추가된다(나오면 2학년 선택이 1번 늘어난다).
// newGame이 한 번 뽑아 둔 registrationRoll로 정하므로 2학년 도중에 결과가 바뀌지 않는다.
// 1학년 새내기의 첫 갈림길에서 '동기들과 어울린다'를 고른 사람(freshParty)은 더 높은 확률로 나온다.
export const REGISTRATION_RATE={freshParty:.7,other:.3};
export function hasRegistration(s){return s.year===2&&typeof s.registrationRoll==='number'&&s.registrationRoll<(s.flags&&s.flags.freshParty?REGISTRATION_RATE.freshParty:REGISTRATION_RATE.other);}
const registration=()=>({title:'수강신청 전날',text:'수강신청 전날, 동기들이 술을 마시자고 제안한다.',choices:[opt('수강 신청인데 뭐 어때~ 늦게까지 마신다','피로도 크게 증가 · 학점 하락 · 취업 스펙 하락 · 지출',[out('이번 학기는 공강이 없다…ㅜㅜ','늦잠 자는 바람에 수강신청을 망쳐 이번 학기는 공강이 없다.',{fatigue:20,gpa:-.5,spec:-5,money:-20})],'party'),opt('조금만 마시고 집에 들어간다','학점 크게 상승 · 교수 관심 상승 · 피로도 감소',[out('금공강 확보!!','일찍 들어가 수강신청에 성공했다. 금공강까지 확보!',{gpa:1,interest:10,fatigue:-10})])]});
// 2학년 마지막 자리: 이벤트가 나오는 순간 재산이 TRAVEL_MONEY 이상이면 방학 여행, 아니면 자격증 시험 접수가 나온다.
export const TRAVEL_MONEY=60;
function year2Events(s,[major,team,cert]){
 const fee={...cert,choices:[{...cert.choices[0],outcomes:cert.choices[0].outcomes.map(o=>({...o,delta:{...o.delta,money:-12}}))},cert.choices[1]]};
 const list=[major,team,s.money>=TRAVEL_MONEY?travel():fee];
 if(hasRegistration(s))list.splice(1,0,registration());
 return list;
}
const travel=()=>({title:'방학 여행',text:'돈 많이 모았으니 방학 때 놀러 가 볼까?',choices:[opt('통 크게 유럽여행을 다녀온다','재산 크게 감소 · 피로도 크게 감소 · 취업 스펙 소폭 상승',[out('잊지 못할 유럽여행','돈은 많이 들었지만 너무 좋은 경험이 되었다.',{money:-50,fatigue:-30,spec:3})]),opt('국내도 좋아!! 국내여행으로 간다','재산 감소 · 피로도 증가 · 학점 상승',[out('알뜰한 국내여행','돈도 아끼고 짧은 기간으로 다녀온 덕분에 공부를 할 수 있게 되었다.',{money:-20,fatigue:10,gpa:.3})])]});
const job=()=>opt('아르바이트를 한다','생활비 확보 · 피로 증가 · 잠시 감속',[out('통장에 찍힌 급여','생활비 걱정은 줄었지만 몸은 무거워졌습니다.',{money:27,fatigue:19,slow:2,gap:1})]);
export function getScenario(s){
 const y=s.year;
 if(y===s.skipClassYear&&s.eventIndex===SKIP_CLASS_INDEX)return skipClass();
 const i=y===s.skipClassYear&&s.eventIndex>SKIP_CLASS_INDEX?s.eventIndex-1:s.eventIndex;
 const events={
 1:year1Events(s,[{title:'새내기의 첫 갈림길',text:'내일은 아침 9시 전공 수업. 동기들이 술자리에 부릅니다.',choices:[opt('동기들과 어울린다','피로 감소 · 지출 · 늦잠, 다툼, 교수님께 들킬 위험',[out('좋은 사람들을 만났다','새 친구들과 웃고 떠들며 스트레스를 풀었습니다.',{fatigue:-16,money:-10,spec:3,interest:-4,gap:2,flag:'freshParty'}),out('아뿔싸, 늦잠!','전공 수업 출석을 놓쳤습니다.',{gpa:-.18,money:-12,fatigue:8,interest:-2,flag:'freshParty'}),out('친구와 말다툼','사소한 말 한마디로 분위기가 싸해졌습니다. 마음이 무거워 잠도 설쳤습니다.',{fatigue:14,money:-10,interest:-2,flag:'freshParty'}),out('교수님께 딱 걸렸다','“어제 즐거웠나? 수업 끝나고 연구실에 좀 들르게.” 교수님이 당신을 더 눈여겨보기 시작합니다.',{fatigue:-10,money:-10,interest:12,gap:-1.5,flag:'freshParty'})],'party'),rest()]},{title:'첫 중간고사',text:'전공 시험이 코앞입니다. 도서관 자리는 딱 하나 남았습니다.',choices:[study('도서관에서 공부한다','피로가 낮을수록 성공 확률 상승',.42,5),rest('잠을 충분히 잔다')]}]),
 2:year2Events(s,[{title:'전공의 무게',text:'이번 시험은 졸업 필수 과목. 그런데 이번 달 생활비도 빠듯합니다.',choices:[study('전공 시험에 집중한다','학점과 스펙 상승 기회 · 피로 증가',.42,8),job()]},{title:'팀 프로젝트의 밤',text:'팀원의 연락이 끊겼습니다. 내일 아침까지 결과물을 제출해야 합니다.',choices:[opt('밤을 새워 완성한다','스펙 크게 상승 · 피로와 관심도 상승',[out('프로젝트 우수상','교수님이 연구실 면담을 제안했습니다.',{gpa:.2,spec:16,fatigue:26,interest:16,boost:3}),out('절반의 완성','완벽하지 않아도 마감은 지켰습니다.',{spec:8,fatigue:22,gpa:.05})],'project'),opt('범위를 줄여 마무리한다','무리하지 않고 경험을 쌓는다.',[out('현실적인 일정 관리','핵심 기능만 완성하고 제시간에 잠들었습니다.',{spec:8,fatigue:5,money:-4,gap:2})])]},{title:'자격증 시험 접수',text:'취업에 도움이 될 자격증 시험이 열립니다. 응시료는 12만원입니다.',choices:[study('자격증 시험에 도전','학점 소폭 · 스펙 상승 · 응시료 12',.12,16),rest('이번 방학은 재충전')]}]),
 3:[{title:'교수님의 연구실 제안',text:'“자네, 학부연구생 해볼 생각 없나?” 마침 기업 인턴 모집도 오늘 마감입니다.',choices:[opt('학부연구생으로 참여한다','학점·재산 상승 · 교수님 관심도 크게 상승',[out('연구실의 새로운 얼굴','연구 경험과 연구비를 얻었습니다. 교수님의 추격이 더 적극적으로 바뀝니다.',{gpa:.4,spec:10,money:18,fatigue:15,interest:27,flag:'research'})]),opt('기업 인턴에 지원한다','합격 확률은 취업 스펙에 따라 상승',[out('인턴 합격!','실무 경험을 쌓았습니다. 4학년 정규직 전환 기회가 열립니다.',{spec:23,money:16,fatigue:14,interest:-9,boost:4,flag:'intern'}),out('아쉬운 불합격','지원서를 쓰며 부족한 점을 알게 되었습니다.',{spec:6,fatigue:9,interest:-5,gap:1})],'intern')]},{title:s.flags.research?'학회 발표 기회':'영어 시험이 다가온다',text:s.flags.research?'교수님이 학회 발표를 권합니다. 좋은 경험이지만 준비 시간이 필요합니다.':'채용 공고의 어학 점수 조건이 눈에 들어옵니다.',choices:[study(s.flags.research?'학회 발표를 준비한다':'어학 시험을 준비한다','학점·스펙 상승 기회 · 피로 주의',.18,15),rest('쉬면서 컨디션을 관리한다')]},{title:'취업 박람회',text:'채용 상담과 모의 면접이 열립니다. 교수님도 행사장에 계십니다.',choices:[opt('모의 면접에 참여한다','스펙 상승 · 잠깐 가속',[out('자기소개가 자연스러워졌다','현직자의 조언 덕분에 자신감이 붙었습니다.',{spec:13,money:-5,fatigue:10,boost:3,interest:-5})]),job()]}],
 4:[{title:s.flags.intern?'정규직 전환 면접':s.flags.research?'석박통합 제안':'마지막 공개 채용',text:s.flags.intern?'인턴으로 일했던 회사에서 정규직 전환 면접을 제안했습니다.':s.flags.research?'“등록금도 지원해 줄게. 연구를 계속해 보는 건 어떤가?”':'졸업 논문과 입사 지원서 마감이 겹쳤습니다.',choices:s.flags.research&&!s.flags.intern?[opt('정중하게 취업 의사를 밝힌다','스펙 상승 · 교수님 관심도 감소',[out('나의 길을 선택했다','교수님도 결국 당신의 진로를 응원해 주셨습니다.',{spec:14,interest:-20,gap:4,flag:'declined'})]),opt('연구를 조금 더 돕는다','학점 상승 · 피로와 관심도 증가',[out('한 번만 더, 연구실','논문 실적은 늘었지만 교수님의 기대도 커졌습니다.',{gpa:.4,spec:10,fatigue:20,interest:22})])]:[opt(s.flags.intern?'전환 면접을 준비한다':'채용 지원에 집중한다','스펙 상승 · 지출 · 피로 증가',[out('준비된 지원자','실무 경험과 포트폴리오를 잘 정리했습니다.',{spec:s.flags.intern?21:16,fatigue:16,money:-8,boost:3})]),study('졸업 논문부터 마무리한다','학점 확보 · 교수님 관심도 상승',.4,6)]},{title:'졸업의 마지막 관문',text:'졸업 심사가 다가옵니다. 학점 2.5 이상이 필요합니다.',choices:[study('논문과 남은 과목에 집중','학점 상승 기회 · 높은 피로에 주의',.48,5),opt('면접 연습에 집중한다','취업 스펙 상승 · 학점은 그대로',[out('예상 질문 완벽 대비','나의 이야기를 설득력 있게 전달할 수 있게 되었습니다.',{spec:15,fatigue:12,interest:-6,gap:2})])]},{title:'마지막 면접 전날',text:'이제 캠퍼스를 벗어날 시간. 내일의 나를 위해 무엇을 할까요?',choices:[opt('포트폴리오를 최종 점검','스펙 상승 · 피로 증가',[out('모든 준비를 마쳤다','마지막까지 최선을 다했습니다. 이제 결승선까지 달리세요!',{spec:11,fatigue:14,boost:4,gap:2})]),rest('충분히 쉬고 면접에 간다')]}]
 };
 return events[y][i];
}
export function resolve(s,choice,rng=Math.random){const o=choice.outcomes;if(o.length===1)return o[0];let r=rng();if(choice.type==='study'){const p=s.fatigue>=65?[.45,.35,.20]:[.75,.20,.05];return o[r<p[0]?0:r<p[0]+p[1]?1:2];}if(choice.type==='intern')return o[r<Math.min(.9,.38+s.spec*.007)?0:1];if(choice.type==='project')return o[r<(s.fatigue>=65?.5:.8)?0:1];if(choice.type==='party'){let acc=0;for(let i=0;i<o.length;i++){acc+=PARTY_RATES[i]??0;if(r<acc)return o[i];}return o[o.length-1];}return o[r<.7?0:1];}
