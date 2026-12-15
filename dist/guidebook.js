import {COLLECTIBLE_MODELS} from './collectible-models.js';
import {KIND_DEFS} from './obstacles.js';
import {seasons} from './result-records.js';
import {tierForEnding} from './tiers.js';

const tabs = [['게임 안내','lavender'],['조작 방법','yellow'],['장애물','beige'],
  ['아이템','pink'],['이벤트','blue'],['엔딩','green']];
const guideAsset = name => `assets/guidebook/${name}`;
const campus = year => `assets/campus-simple/${seasons[year-1][1]}`;
const photo = (src, alt, extra='') => `<figure class="guide-photo ${extra}"><img src="${src}" alt="${alt}"></figure>`;
const key = name => `<kbd>${name}</kbd>`;
const point = (title,detail) => `<li><strong>${title}</strong><span>${detail}</span></li>`;
const page = (side,n,title,theme,body) => `<section class="guide-page guide-page-${side}" aria-label="${n}페이지 ${title}">
  <header><span class="guide-ribbon guide-ribbon-${theme}">${title}</span></header>
  <div class="guide-page-body">${body}</div><span class="guide-page-number">${String(n).padStart(2,'0')} / 12</span></section>`;
const obstacleCards = items => `<div class="guide-obstacle-cards">${items.map(([id,title,action,detail]) => {
  if (!KIND_DEFS[id]) throw new Error(`Unknown obstacle: ${id}`);
  return `<article class="guide-obstacle-card"><img src="${guideAsset(`previews/obstacle-${id}.png`)}" alt="${title} 모델">
    <div><h3>${title}</h3><b>${action}</b><p>${detail}</p></div></article>`;
}).join('')}</div>`;
const baseItems = ['star-point','textbook','exam_notes','certificate','resume','research_paper',
  'pillow','headphones','energy_drink','alcohol_bottle','friend_message','cash_bundle','scholarship'];
const specialItems = ['trophy','briefcase','laptop'];
if (Object.keys(COLLECTIBLE_MODELS).length !== 16 ||
    new Set([...baseItems,...specialItems]).size !== 16 ||
    [...baseItems,...specialItems].some(id => !COLLECTIBLE_MODELS[id])) {
  throw new Error('Guidebook collectible list differs from the game');
}
const item = id => `<li class="guide-item-card"><img src="${guideAsset(`previews/item-${id}.png`)}" alt=""><span>${COLLECTIBLE_MODELS[id].name}</span></li>`;
const endingItems = [['big','▣'],['job','▣'],['prepare','✦'],['master','◇'],['phd','◇'],['delay','▤']]
  .map(([id,symbol]) => `<li><span aria-hidden="true">${symbol}</span>${tierForEnding(id).title}</li>`).join('');

const spreads = [
  [page('left',1,'신입생 캠퍼스 생활 안내서','lavender',`
    <div class="guide-welcome"><span class="guide-note" aria-hidden="true"><b>U</b> CAMPUS<br>RUN</span>
    <h1 id="guide-title">교수님,<br>저는 <em>취업할</em> 건데요?</h1>
    <p>신입생을 위한 Campus Run 가이드</p></div>
    <p class="guide-intro-copy">교수님의 추격을 피해 1학년부터 4학년까지 달리며, 나만의 대학생활을 완주하세요.</p>
    ${photo(campus(1),'봄 캠퍼스의 벚꽃길','guide-hero-photo')}
    <p class="guide-mini-note">달리고, 선택하고, 원하는 미래에 도전해요.</p>`),
   page('right',2,'대학생활의 목표','lavender',`
    <div class="guide-season-grid">${seasons.map(([name],i)=>`<figure><img src="${campus(i+1)}" alt="${name} 캠퍼스"><figcaption>${i+1}학년 · ${name}</figcaption></figure>`).join('')}</div>
    <ul class="guide-points">${point('장애물을 피하세요','점프·슬라이딩·좌우 이동으로 길을 찾습니다.')}
    ${point('아이템을 모으세요','점수와 능력치가 달라집니다.')}
    ${point('선택을 이어가세요','이벤트와 학년 결산을 거쳐 엔딩에 도달합니다.')}</ul>`)],
  [page('left',3,'기본 조작법','yellow',`
    <div class="guide-control-list">
      <div><span>${key('←')}${key('→')}</span><strong>좌우 차선 이동</strong><small>A · D도 가능</small></div>
      <div><span>${key('SPACE')}</span><strong>점프</strong><small>↑ · W도 가능</small></div>
      <div><span>${key('↓')}</span><strong>슬라이딩</strong><small>S도 가능</small></div>
      <div><span>${key('SHIFT')}</span><strong>부스터</strong><small>게이지가 가득 찼을 때</small></div>
      <div><span>${key('P')}${key('ESC')}</span><strong>일시정지</strong><small>다시 누르면 복귀</small></div>
    </div><p class="guide-mini-note">모바일: 좌우·위아래 스와이프 또는 화면 버튼으로 조작해요.</p>`),
   page('right',4,'게임 화면 읽는 법','yellow',`
    ${photo(guideAsset('hud.png'),'최신 게임 HUD와 부스터 게이지','guide-wide-photo')}
    <ul class="guide-hud-grid">
      ${point('학년·계절','현재 여정')}${point('★ 점수','달리기 성과')}
      ${point('학점','공부의 결과')}${point('취업 스펙','진로 준비')}
      ${point('보유 재산','남은 생활비')}${point('피로도','지친 정도')}
      ${point('교수 관심도','추격에 영향')}${point('추격 거리','0m면 포획')}
      ${point('부스터','충전 후 사용')}
    </ul>`)],
  [page('left',5,'고정형 장애물','beige',obstacleCards([
    ['barricade','공사 바리케이드','점프','발판을 넘어 지나가요.'],
    ['bookpile','통합 책 더미','좌우 이동','빈 차선으로 피하세요.'],
    ['banner','계절별 현수막','슬라이딩','3개 차선 아래로 통과해요.']])),
   page('right',6,'이동형 및 기타 장애물','beige',`
    ${obstacleCards([
      ['bike','자전거를 탄 학생','좌우 이동','가로지르는 위치를 살펴요.'],
      ['scooter','킥보드를 탄 학생','좌우 이동','다가오는 방향을 보고 피하세요.'],
      ['cart','도서 운반 카트','좌우 이동','가끔 옆 차선으로 옮겨요.']])}
    <p class="guide-mini-note">움직이는 장애물은 충돌 직전 위치를 보고 빈 차선으로 피하세요.</p>`)],
  [page('left',7,'기본 아이템 도감','pink',`
    <p class="guide-section-intro">별 포인트와 선택에 따라 등장하는 아이템을 모아 보세요.</p>
    <ul class="guide-item-grid">${baseItems.map(item).join('')}</ul>`),
   page('right',8,'특수 아이템 도감','pink',`
    <ul class="guide-special-items">${specialItems.map(item).join('')}</ul>
    <ul class="guide-points">${point('선택이 아이템을 바꿔요','이벤트에서 고른 행동에 따라 다음 수집품 종류가 달라집니다.')}
    ${point('획득 즉시 반영돼요','아이템마다 점수와 능력치·추격 거리에 다른 효과가 있습니다.')}
    ${point('결과를 확인하세요','캐릭터 위 획득 알림과 상단 HUD에서 변화를 볼 수 있습니다.')}</ul>`)],
  [page('left',9,'대학생활의 선택','blue',`
    ${photo(guideAsset('choice.png'),'최신 캠퍼스 이벤트 선택 팝업','guide-wide-photo')}
    <ul class="guide-points">${point('학년마다 새로운 이벤트','친구, 학업, 진로 등 다양한 장면을 만나요.')}
    ${point('제한시간 안에 선택','A·B 또는 1·2 키와 마우스로 선택해요.')}
    ${point('시간이 끝나면','선택지 중 하나가 자동으로 선택됩니다.')}</ul>`),
   page('right',10,'선택의 결과','blue',`
    ${photo(guideAsset('choice-result.png'),'선택 결과와 실제 능력치 변화 팝업','guide-wide-photo')}
    <ul class="guide-points">${point('스탯이 달라집니다','학점·스펙·재산·피로도·교수 관심도 등을 확인하세요.')}
    ${point('학년 결산','한 학년의 달리기를 마치면 진급 결과를 확인합니다.')}
    ${point('선택은 이어집니다','이번 학년의 결과가 다음 대학생활에 영향을 줍니다.')}</ul>`)],
  [page('left',11,'나의 대학생활 결과','green',`
    <p class="guide-section-intro">여섯 가지 미래가 기다립니다. 조건은 직접 발견해 보세요.</p>
    <ul class="guide-ending-grid">${endingItems}</ul>
    <p class="guide-mini-note">엔딩 일러스트는 달성 후 컬렉션에서 확인할 수 있어요.</p>`),
   page('right',12,'새로운 도전','green',`
    <div class="guide-final-photos">${photo(guideAsset('final.png'),'대학생활 최종 결과 보고서')}
    ${photo(guideAsset('collection-locked.png'),'미해금 엔딩이 가려진 엔딩 컬렉션')}</div>
    <ul class="guide-points">${point('최종 결과 보고서','점수, 엔딩, 최종 능력치를 확인하세요.')}
    ${point('엔딩 컬렉션','발견한 이야기가 기록됩니다.')}
    ${point('명예의 전당','높은 점수에 도전하세요.')}
    ${point('다시 플레이','다른 선택으로 새로운 결말을 찾아보세요.')}</ul>`)],
];

function markup() {
  return `<div class="guide-cover"><div class="guide-stage">
    ${spreads.map(([left,right],i)=>`<div class="guide-spread" data-spread="${i}" ${i?'hidden':''}>${left}${right}</div>`).join('')}
    <div class="guide-binding" aria-hidden="true">${'<span></span>'.repeat(7)}</div></div>
    <nav class="guide-page-nav" aria-label="책장 넘기기">
      <button type="button" class="guide-prev" aria-label="이전 페이지">←</button>
      <span class="guide-progress">01–02 / 12</span>
      <button type="button" class="guide-next" aria-label="다음 페이지">→</button>
    </nav></div>
    <button class="guide-close" type="button" aria-label="게임 안내서 닫기" autofocus>×</button>
    <nav class="guide-tabs" aria-label="안내서 책갈피">${tabs.map(([label,color],i)=>
      `<button type="button" class="guide-tab guide-tab-${color}" data-index="${i}" aria-current="${i===0?'page':'false'}">${label}</button>`).join('')}</nav>`;
}

export function createGuidebook(dialog,onClose) {
  dialog.innerHTML = markup();
  const pages=[...dialog.querySelectorAll('.guide-spread')];
  const tabButtons=[...dialog.querySelectorAll('.guide-tab')];
  const prev=dialog.querySelector('.guide-prev'), next=dialog.querySelector('.guide-next');
  const progress=dialog.querySelector('.guide-progress');
  const mobile=matchMedia('(max-width:700px)');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let position=0,turning=false,opener,timers=[];
  const max=()=>mobile.matches?11:5;
  const spreadAt=value=>mobile.matches?Math.floor(value/2):value;
  function paint(value) {
    position=value;
    const active=spreadAt(value);
    pages.forEach((spread,i)=>{spread.hidden=i!==active;});
    dialog.dataset.mobileSide=mobile.matches&&value%2?'right':'left';
    tabButtons.forEach((tab,i)=>tab.setAttribute('aria-current',i===active?'page':'false'));
    const n=mobile.matches?value+1:value*2+1;
    progress.textContent=mobile.matches?`${String(n).padStart(2,'0')} / 12`:
      `${String(n).padStart(2,'0')}–${String(n+1).padStart(2,'0')} / 12`;
    prev.disabled=value===0; next.disabled=value===max();
  }
  function finish(value) {
    dialog.querySelector('.guide-turn-sheet')?.remove();
    timers.forEach(clearTimeout); timers=[];
    turning=false; paint(value);
  }
  function go(value) {
    if(turning||value===position||value<0||value>max())return;
    const old=position;
    if(reduced.matches){paint(value);return;}
    turning=true;
    const forward=value>old;
    const side=mobile.matches?(old%2?'right':'left'):(forward?'right':'left');
    const sheet=pages[spreadAt(old)].querySelector(`.guide-page-${side}`).cloneNode(true);
    sheet.classList.add('guide-turn-sheet',forward?'guide-turn-forward':'guide-turn-backward');
    sheet.removeAttribute('aria-label'); sheet.setAttribute('aria-hidden','true');
    dialog.querySelector('.guide-stage').append(sheet);
    timers.push(setTimeout(()=>paint(value),205));
    timers.push(setTimeout(()=>finish(value),430));
  }
  tabButtons.forEach((tab,i)=>tab.addEventListener('click',()=>go(mobile.matches?i*2:i)));
  prev.addEventListener('click',()=>go(position-1));
  next.addEventListener('click',()=>go(position+1));
  dialog.querySelector('.guide-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();event.stopPropagation();
      go(position+(event.key==='ArrowRight'?1:-1));
    }
  });
  mobile.addEventListener('change',()=>{
    if(turning)finish(position);
    paint(mobile.matches?Math.min(11,position*2):Math.floor(position/2));
  });
  dialog.addEventListener('close',()=>{
    if(turning)finish(position);
    onClose();opener?.focus({preventScroll:true});
  });
  return {open(trigger){opener=trigger;paint(0);dialog.showModal();}};
}
