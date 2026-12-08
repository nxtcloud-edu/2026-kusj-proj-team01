export const YEAR_NAMES=['낭만의 새내기','전공의 무게','스펙 전쟁','졸업까지 살아남아라'];
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function newGame(){return {mode:'running',year:1,elapsed:0,yearTime:0,eventIndex:0,gpa:2.7,spec:12,money:45,fatigue:12,interest:18,gap:16,score:0,coins:0,hits:0,dodges:0,combo:0,boost:0,slow:0,invulnerable:0,scholarship:false,flags:{},history:[],forcedWork:0,burnouts:0};}
export function speed(s){return (23+s.year*2.6)*(s.fatigue>72?.87:1)*(s.slow>0?.60:1)*(s.boost>0?1.28:1);}
export function tick(s,dt){
 if(s.mode!=='running')return null;
 s.elapsed+=dt;s.yearTime+=dt;s.score+=dt*speed(s)*3;
 s.boost=Math.max(0,s.boost-dt);s.slow=Math.max(0,s.slow-dt);s.invulnerable=Math.max(0,s.invulnerable-dt);
 s.money-=dt*.24;s.fatigue+=dt*.12;
 const catchRate=(s.gap>13?.62:s.gap>7?.42:.23)+s.interest*.0045+(s.fatigue>72?.20:0)+(s.slow>0?1.05:0);
 s.gap=clamp(s.gap-dt*catchRate+(s.boost>0?dt*.85:0),0,24);
 if(s.gap<=0)return 'caught';
 if(s.fatigue>=100)return 'burnout';
 if(s.money<=0)return 'work';
 if(s.gpa>=3.6&&!s.scholarship)return 'scholarship';
 if(s.eventIndex<3&&s.yearTime>=[6,13.5,20.5][s.eventIndex])return 'choice';
 if(s.yearTime>=26){if(s.year===4)return 'finish';s.year++;s.yearTime=0;s.eventIndex=0;s.gap=clamp(s.gap+2.8,0,24);return 'year';}
 return null;
}
export function hit(s){if(s.invulnerable>0)return false;s.gap=clamp(s.gap-4.6,0,24);s.fatigue=clamp(s.fatigue+7,0,100);s.hits++;s.combo=0;s.slow=1.15;s.invulnerable=1.4;return true;}
export function collect(s){s.coins++;s.score+=80;s.gap=clamp(s.gap+.23,0,24);s.fatigue=Math.max(0,s.fatigue-.35);}
export function dodge(s){s.dodges++;s.combo++;s.score+=140;s.gap=clamp(s.gap+.6,0,24);if(s.combo%5===0){s.boost=2.6;s.score+=400;return true;}return false;}
export function rates(s){return s.fatigue>=65?[.45,.35,.20]:[.75,.20,.05];}
export function rollStudy(s,rng=Math.random){const p=rates(s),v=rng();return v<p[0]?0:v<p[0]+p[1]?1:2;}
export function apply(s,delta){const changes=[];for(const [key,n]of Object.entries(delta)){if(key==='flag'){s.flags[n]=true;continue;}const old=s[key];if(key==='gpa')s[key]=clamp(old+n,0,4.5);else if(['spec','fatigue','interest'].includes(key))s[key]=clamp(old+n,0,100);else if(key==='gap')s[key]=clamp(old+n,0,24);else s[key]=Math.max(0,old+n);const d=s[key]-old;if(Math.abs(d)>.01)changes.push([key,d]);}return changes;}
export function ending(s,caught=false){if(caught)return s.year<=2?{id:'phd',icon:'🎓',title:'석박통합 입학',text:'“자네라면 박사까지 할 수 있겠어.” 교수님의 설득을 피하지 못했습니다. 취업 대신 긴 연구 여정이 시작됩니다.'}:{id:'master',icon:'🔬',title:'석사과정 입학',text:'“딱 2년만 같이 연구해 보자고.” 졸업을 코앞에 두고 연구실에 스카우트되었습니다.'};if(s.gpa<2.5)return{id:'delay',icon:'📚',title:'졸업 유예',text:'취업 준비도 좋지만 졸업 학점이 먼저였습니다. 다음 학기에 다시 도전해 보세요.'};if(s.gpa>=3.4&&s.spec>=68)return{id:'big',icon:'🏆',title:'대기업 최종 합격!',text:'학점과 실무 능력, 둘 다 놓치지 않았습니다. 교수님의 아쉬운 배웅을 뒤로하고 꿈꾸던 회사로 출근합니다.'};if(s.spec>=40)return{id:'job',icon:'💼',title:'취업 성공!',text:'“교수님, 저 출근합니다!” 나에게 맞는 회사를 찾았습니다. 캠퍼스 밖의 새로운 이야기가 시작됩니다.'};return{id:'prepare',icon:'🌱',title:'졸업, 그리고 새로운 시작',text:'무사히 졸업했지만 취업 준비가 조금 더 필요합니다. 이번 달리기의 경험이 다음 도전의 스펙이 됩니다.'};}
