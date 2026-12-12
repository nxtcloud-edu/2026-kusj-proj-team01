import {BOOST_DURATION, BOOST_FATIGUE} from './core.js';
import {ITEM_DURATION, ITEM_LABEL} from './items.js';

const sections = [
  {id: 'guide-intro', label: '게임 안내', color: 'lavender'},
  {id: 'guide-controls', label: '조작 방법', color: 'yellow'},
  {id: 'guide-items', label: '아이템', color: 'pink'},
  {id: 'guide-events', label: '이벤트', color: 'blue'},
  {id: 'guide-endings', label: '엔딩', color: 'green'},
];

const controls = [
  {keys: ['←', '→'], label: '좌우 차선 이동'},
  {keys: ['SPACE'], label: '점프'},
  {keys: ['↓'], label: '슬라이딩'},
  {keys: ['SHIFT'], label: '부스터'},
  {keys: ['P'], label: '일시정지'},
];

const obstacles = [
  {icon: 'fence', label: '낮은 공사 펜스', action: '점프로 넘기'},
  {icon: 'banner', label: '높은 축제 현수막', action: '슬라이딩으로 통과'},
  {icon: 'books', label: '책 더미·자전거·카트', action: '빈 차선으로 이동'},
];

const itemIcons = {bottle: 'bottle', book: 'books', pillow: 'pillow', cash: 'cash', trophy: 'cup', flask: 'laptop'};
const drawings = {
  fence: '<path fill="#f6b783" d="M3 9h26v10H3z"/><path d="m6 9 5 10m4-10 5 10m4-10 5 10M6 19v8m20-8v8"/>',
  banner: '<path fill="#efb5ce" d="M5 5h22v13l-4-2-3 2-4-2-4 2-3-2-4 2z"/><path d="M5 4v24m22-24v24M10 10h12"/>',
  books: '<path fill="#bdb5e6" d="M5 20h23v7H5z"/><path fill="#a7bfdc" d="M3 13h22v7H3z"/><path fill="#f6becd" d="m7 5 20 3-1 7-20-3z"/>',
  bottle: '<path fill="#a8c9aa" d="M13 4h6v9l4 5v9H9v-9l4-5z"/><path d="M9 22h14m-10-18h6"/>',
  pillow: '<path fill="#cdc2ed" d="M5 8c7 3 15 3 22 0-2 7-2 10 0 17-7-3-15-3-22 0 2-7 2-10 0-17Z"/>',
  cash: '<path fill="#c3d7ad" d="M4 8h24v17H4z"/><circle cx="16" cy="16.5" r="4"/>',
  cup: '<path fill="#f3cf8e" d="M10 5h12v8a6 6 0 0 1-12 0z"/><path d="M10 8H5v4a5 5 0 0 0 5 5m12-9h5v4a5 5 0 0 1-5 5m-6 3v6m-5 0h10"/>',
  laptop: '<path fill="#aecae8" d="M7 6h18v15H7z"/><path fill="#dccae4" d="M7 21h18l4 5H3z"/>',
  medal: '<path fill="#f3cf8e" d="m16 4 3.5 7 7.5 1-5.5 5.5 1.4 7.5-6.9-3.6-6.9 3.6 1.4-7.5L5 12l7.5-1z"/>',
  flag: '<path d="M7 27V4"/><path fill="#e8aed2" d="M7 5c7-5 12 5 20 0v13c-8 5-13-5-20 0z"/>',
  cap: '<path fill="#bcb0e1" d="m2 13 14-7 14 7-14 7zM8 17v7c4 3 12 3 16 0v-7m6-4v10"/>',
  chat: '<path fill="#d8c4ec" d="M4 8q12-7 24 0v13H13l-7 5 2-5H4z"/><path d="M10 14h1m5 0h1m5 0h1"/>',
  bolt: '<path fill="#f9d89b" d="m19 3-12 16h9l-3 10 13-17h-9z"/>',
  flower: '<path fill="#f9d7e1" d="M16 10c2-9 12-4 8 2 9-1 9 10 1 10 4 7-7 12-9 4-3 8-13 3-9-4-8 0-8-11 1-10-4-6 6-11 8-2Z"/><circle cx="16" cy="17" r="3" fill="#f5ca88"/>',
};

function icon(name) {
  return `<svg class="guide-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
}

const poses = [
  {label: '달리기', transform: 'rotate(13 31 34)', limbs: 'M27 38l15 7 4 12m-17-15-8 9-10 2m17-20 10 2 7-6m-23 6-9-2-4 7', prop: ''},
  {label: '점프', transform: 'translate(2 -10) rotate(9 31 34)', limbs: 'M27 39l12 5 8-7m-18 5-8 9 9 5m-3-23 11 1 5-10m-19 11-10 3-5-5', prop: '<path d="M17 61v8m29-8v8M13 54h38v8H13z" fill="#f6b783"/><path d="m18 54 5 8m6-8 5 8m6-8 5 8"/>'},
  {label: '슬라이딩', transform: 'translate(-6 25) rotate(-45 31 39)', limbs: 'M27 39l13 8 10 1m-22-5 3 12 12 5m-15-28 13 2 7-5m-24 7-8 9-9-2', prop: '<path d="M9 19v49m52-49v49M9 20h52v13H9z" fill="#e9b2ce"/><path d="M19 26h30"/>'},
];

function poseSticker({label, transform, limbs, prop}) {
  return `<li><svg viewBox="0 0 72 72" aria-hidden="true" fill="none" stroke="#6b4868" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 68h57" stroke="#d49db4" stroke-dasharray="3 4"/>${prop}
    <g transform="${transform}"><path d="${limbs}" stroke-width="4"/><ellipse cx="29" cy="35" rx="8" ry="11" fill="#9caeb2"/>
    <path d="M22 31q-9 6-5 14l9-1" fill="#f1c6d1"/><circle cx="29" cy="20" r="10" fill="#f7ccbe"/>
    <path d="M19 20q-2-15 12-13 8 0 9 9l6 3h-15q-7-2-12 1Z" fill="#8c9e98"/>
    <path d="M33 22h1m-2 5 3-1"/></g></svg><span>${label}</span></li>`;
}

function heading(id, label, badge) {
  return `<h2 id="${id}" class="guide-ribbon" tabindex="-1">${icon(badge)}${label}</h2>`;
}

function photo(src, alt, className = '') {
  return `<figure class="guide-photo ${className}"><img src="${src}" alt="${alt}" loading="lazy"></figure>`;
}

function markup() {
  return `
    <div class="guide-cover">
      <div class="guide-scroll">
        <div class="guide-spread">
          <section class="guide-page guide-page-left" aria-label="안내서 왼쪽 페이지">
            <header id="guide-intro" class="guide-heading" tabindex="-1">
              <span class="guide-note" aria-hidden="true"><b>U</b> CAMPUS<br>RUN</span>
              <h1 id="guide-title">게임 안내서</h1>
              <p>신입생을 위한 Campus Run 가이드</p>
              <span class="guide-flower" aria-hidden="true">${icon('flower')}</span>
            </header>
            <section class="guide-entry">
              ${heading('guide-about', '게임 소개', 'cap')}
              <div class="guide-about">
                <p>교수님의 추격을 피해 1학년부터 4학년까지 달리며, 대학생활 속 다양한 선택을 통해 나만의 엔딩을 만드는 러너 게임입니다!</p>
                ${photo('assets/campus-simple/spring-campus-single-banner.png', '벚꽃이 핀 캠퍼스와 본관', 'guide-campus-photo')}
              </div>
            </section>
            <section class="guide-entry guide-control-entry">
              ${heading('guide-controls', '기본 조작법', 'bolt')}
              <ul class="guide-keys">${controls.map(({keys, label}) => `<li><div>${keys.map(key => `<kbd>${key}</kbd>`).join('')}</div><span>${label}</span></li>`).join('')}</ul>
              <p class="guide-mobile-note"><strong>키보드</strong> A·D로 이동, W·↑로 점프, S로 슬라이딩도 가능해요.<br><strong>모바일</strong> ←·→ 스와이프로 이동, 위로 점프, 아래로 슬라이딩. 화면 버튼으로도 조작하고 부스터를 쓸 수 있어요.</p>
              <ul class="guide-poses">${poses.map(poseSticker).join('')}</ul>
            </section>
          </section>
          <section class="guide-page guide-page-right" aria-label="안내서 오른쪽 페이지">
            <section class="guide-entry">
              ${heading('guide-play', '플레이 방법', 'flag')}
              <div class="guide-play">
                ${photo('assets/guidebook/running.jpg', '세 차선에서 장애물을 피하는 러닝 화면')}
                <ul class="guide-checks">
                  <li>3개의 레인에서 장애물을 피하며 달려요!</li>
                  <li>코인과 아이템을 모으며 점수를 올려요!</li>
                  <li>교수님에게 잡히지 않고 각 학년을 완주하세요!</li>
                </ul>
              </div>
            </section>
            <div class="guide-field-notes">
              <section class="guide-entry">
                ${heading('guide-obstacles', '주요 장애물', 'fence')}
                <ul class="guide-obstacles">${obstacles.map(({icon: name, label, action}) => `<li>${icon(name)}<span><strong>${label}</strong><br>${action}</span></li>`).join('')}</ul>
                <p>좌우로 움직이는 책 더미도 빈 차선으로 피하세요.</p>
              </section>
              <section class="guide-entry">
                ${heading('guide-items', '주요 아이템', 'medal')}
                <ul class="guide-items" aria-label="선택에 따라 등장하는 아이템">${Object.entries(ITEM_LABEL).map(([id, label]) => `<li title="${label}">${icon(itemIcons[id])}<span class="guide-sr-only">${label}</span></li>`).join('')}</ul>
                <p><strong>코인</strong>을 모으면 기본 점수 80점을 얻고 교수님과의 거리가 0.05m 늘어나요. 피로도는 0.35씩 줄어요. 선택에 따라 ${ITEM_DURATION}초 동안 코인이 다른 아이템으로 바뀌며 보상은 같아요.</p>
                <p><strong>부스터</strong> 게이지가 차면 SHIFT 또는 화면 버튼으로 ${BOOST_DURATION}초 가속해요. 쓰면 피로도가 ${BOOST_FATIGUE} 올라요.</p>
              </section>
            </div>
            <section class="guide-entry">
              ${heading('guide-events', '이벤트 선택지', 'chat')}
              <div class="guide-event">
                ${photo('assets/guidebook/event.jpg', '두 선택지가 표시된 실제 학년 이벤트')}
                <p>대학생활 이벤트가 열리면 달리기와 추격이 멈춰요. 버튼을 누르거나 <strong>A·B</strong> 키로 골라 보세요. 시간이 지나면 B를 선택해요. 선택에 따라 학점, 취업 스펙, 재산, 피로도, 교수 관심도와 최종 엔딩이 달라져요.</p>
              </div>
            </section>
            <section class="guide-entry guide-ending-entry">
              ${heading('guide-endings', '다양한 엔딩', 'flag')}
              <div class="guide-ending">
                <p>여러 번 플레이하며 여섯 가지 엔딩을 발견해 보세요!</p>
                <div class="guide-ending-stickers" aria-hidden="true">
                  <span>${icon('cup')}취업</span><span>${icon('cap')}졸업</span><span>${icon('laptop')}대학원</span>
                </div>
              </div>
            </section>
          </section>
        </div>
      </div>
      <div class="guide-binding" aria-hidden="true">${'<span></span>'.repeat(7)}</div>
    </div>
    <button class="guide-close" type="button" aria-label="게임 안내서 닫기" autofocus>×</button>
    <nav class="guide-tabs" aria-label="안내서 책갈피">${sections.map(({id, label, color}) =>
      `<button class="guide-tab guide-tab-${color}" type="button" data-target="${id}" aria-controls="${id}">${label}</button>`).join('')}</nav>`;
}

export function createGuidebook(dialog, onClose) {
  dialog.innerHTML = markup();
  const scroll = dialog.querySelector('.guide-scroll');
  const tabs = [...dialog.querySelectorAll('.guide-tab')];
  let highlighted;
  let opener;

  function selectTab(tab, jump) {
    for (const button of tabs) button.removeAttribute('aria-current');
    tab.setAttribute('aria-current', 'true');
    highlighted?.classList.remove('guide-highlight');
    if (!jump) return;
    highlighted = dialog.querySelector('#' + tab.dataset.target);
    highlighted.classList.add('guide-highlight');
    highlighted.focus({preventScroll: true});
    scroll.scrollTop += highlighted.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 18;
  }

  for (const tab of tabs) tab.addEventListener('click', () => selectTab(tab, true));
  dialog.querySelector('.guide-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    onClose();
    opener?.focus({preventScroll: true});
  });

  return {
    open(trigger) {
      opener = trigger;
      dialog.showModal();
      scroll.scrollTop = 0;
      selectTab(tabs[0], false);
    },
  };
}
