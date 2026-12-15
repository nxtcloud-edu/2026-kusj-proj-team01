import {clamp, eventTimes} from './core.js';

const seasons = ['봄', '여름', '가을', '겨울'];
const campusPhotos = ['spring-campus-single-banner.png', 'summer-campus-shared.png',
  'autumn-campus-final.png', 'winter-background.png'];
const deltaFormat = new Intl.NumberFormat('ko-KR', {signDisplay: 'exceptZero', maximumFractionDigits: 2});
export const hudStats = [
  {key: 'gpa', label: '학점', max: 4.5, icon: 'M2 8l10-5 10 5-10 5-10-5zm4 2v6l6 3 6-3v-6m4-2v7'},
  {key: 'spec', label: '취업 스펙', max: 100, icon: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18m-11-1h4v3h-4z'},
  {key: 'money', label: '재산', max: 80, icon: 'M20 7c0 5-16 5-16 0s16-5 16 0zm0 0v10c0 5-16 5-16 0V7m0 5c0 5 16 5 16 0'},
  {key: 'fatigue', label: '피로도', max: 100, icon: 'M3 7h17v11H3zM20 10h2v5h-2m-11-6v7m-3-3.5h6'},
  {key: 'interest', label: '교수 관심도', max: 100, icon: 'M2 10h8v4a4 4 0 0 1-8 0zm12 0h8v4a4 4 0 0 1-8 0zm-4 2h4m-12-2 2-4m18 4-2-4'},
];

function statMarkup({key, label, max, icon}) {
  const limit = key === 'money' ? '시각적 기준 80만원 · 재산 상한 없음' : `최대 ${max}`;
  return `<div class="run-stat run-stat-${key}" title="${label} · ${limit}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>
    <small>${label}</small><b id="hud-${key}"></b>
    <meter id="meter-${key}" min="0" max="${max}" aria-label="${label} 게이지 (${limit})"></meter>
  </div>`;
}

export function createUI() {
  const $ = id => document.getElementById(id);
  const modal = $('modal');
  $('stats').innerHTML = hudStats.map(statMarkup).join('');
  const gameplayControls = [$('hud'), $('touchControls')];
  new MutationObserver(() => {
    for (const controls of gameplayControls) controls.inert = modal.childElementCount > 0;
  }).observe(modal, {childList: true});
  let audio = null, sound = false, toastUntil = 0, bannerUntil = 0;
  const labels={gpa:'학점',spec:'취업 스펙',money:'재산',fatigue:'피로도',interest:'교수 관심도',gap:'추격 거리',boost:'가속',slow:'감속'};
  function sfx(kind){if(!sound)return;try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);const now=audio.currentTime;osc.type=kind==='hit'?'sawtooth':'sine';const notes={coin:[750,1050],jump:[250,480],hit:[140,50],success:[550,880],choice:[440,660],lose:[220,90]};const f=notes[kind]||notes.coin;osc.frequency.setValueAtTime(f[0],now);osc.frequency.exponentialRampToValueAtTime(f[1],now+.13);gain.gain.setValueAtTime(.065,now);gain.gain.exponentialRampToValueAtTime(.001,now+.22);osc.start();osc.stop(now+.23);}catch{}}
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');toastUntil=performance.now()+2600;}
  function banner(text){$('banner').textContent=text;$('banner').classList.add('show');bannerUntil=performance.now()+2200;}
  function bind(id,fn){$(id)?.addEventListener('click',fn);}
  function changeTags(changes){return changes.map(([k,n])=>`<span class="tag">${labels[k]||k} ${n>0?'+':''}${k==='gpa'?n.toFixed(2):k==='money'?n.toFixed(1):Math.round(n)}${k==='gap'?' m':k==='boost'||k==='slow'?'초':''}</span>`).join('');}

  function showPause(resume, start, help, home) {
    modal.innerHTML = `<section class="run-pause-card" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
      <span class="pause-crest" aria-hidden="true">U</span>
      <span class="pause-spark pause-spark-nw" aria-hidden="true">✦</span><span class="pause-spark pause-spark-ne" aria-hidden="true">✧</span>
      <span class="pause-spark pause-spark-sw" aria-hidden="true">✧</span><span class="pause-spark pause-spark-se" aria-hidden="true">✦</span>
      <h2 id="pauseTitle" lang="en">PAUSE</h2><p class="pause-subtitle">게임 일시정지</p>
      <div class="pause-actions">
        <button type="button" class="pause-button pause-resume" id="resumeBtn"><span aria-hidden="true">▶</span> 게임 계속하기</button>
        <button type="button" class="pause-button" id="pauseSettings" aria-controls="pauseOptions" aria-expanded="false"><span aria-hidden="true">⚙</span> 설정</button>
        <div id="pauseOptions" hidden><button type="button" class="pause-link" id="pauseSound" aria-pressed="${sound}">효과음 ${sound ? '켜짐' : '꺼짐'}</button></div>
        <button type="button" class="pause-button" id="restartBtn"><span aria-hidden="true">↻</span> 다시 시작</button>
        <button type="button" class="pause-button" id="pauseHome"><span aria-hidden="true">⌂</span> 홈으로 돌아가기</button>
      </div>

      <button type="button" class="pause-link" id="pauseHelp">게임 안내서</button>
    </section>`;
    bind('resumeBtn', resume);
    bind('restartBtn', start);
    bind('pauseHelp', help);
    bind('pauseHome', () => {
      const card = modal.querySelector('.run-pause-card');
      card.innerHTML = `<h2 id="pauseTitle">홈으로 돌아갈까요?</h2>
        <p class="pause-subtitle">이번 플레이 기록은 저장되지 않아요.</p>
        <div class="pause-actions">
          <button type="button" class="pause-button pause-resume" id="confirmHome">홈으로 돌아가기</button>
          <button type="button" class="pause-button" id="stayPaused">취소</button>
        </div>`;
      bind('confirmHome', home);
      bind('stayPaused', () => {
        showPause(resume, start, help, home);
        $('pauseHome').focus();
      });
      $('stayPaused').focus();
    });
    bind('pauseSettings', () => {
      const settings = $('pauseOptions');
      settings.hidden = !settings.hidden;
      $('pauseSettings').setAttribute('aria-expanded', String(!settings.hidden));
    });
    bind('pauseSound', toggleSound);
    $('resumeBtn').focus({preventScroll: true});
  }

  function showYearNotice(year, stage, caught) {
    const title = caught ? (year === 4 ? '완주 실패' : '학년 전환 실패') : '학년 전환 성공';
    const chapter = caught ? `${year}학년 · ${seasons[year - 1]}` :
      `${year - 1}학년 · ${seasons[year - 2]} <span aria-hidden="true">→</span> ${year}학년 · ${seasons[year - 1]}`;
    const detail = caught ? '교수님에게 잡혔어요. 이번 달리기의 결과를 확인하세요.' : `${year}학년으로 진급합니다 · ${stage}`;
    modal.innerHTML = `<section id="runYearNotice" class="run-year-notice" data-season="${year}" data-caught="${caught}" role="status" aria-atomic="true">
      <div class="year-rings" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="year-seal" aria-hidden="true">U</div>
      <span class="year-flower" aria-hidden="true">✿</span>
      <p class="year-chapter">${chapter}</p><h2>${title}</h2><p class="year-ribbon">${detail}</p>
    </section>`;
  }

  function fadeYearNotice() {
    $('runYearNotice')?.classList.add('year-leaving');
  }

  function showChoice(state, event, eventLimit, choose) {
    // 선택지에는 제목만 보여 준다. 수치 변화는 고른 뒤 결과 카드에서 공개한다.
    modal.innerHTML = `<section class="run-event-card" data-season="${state.year}" role="dialog" aria-modal="true" aria-labelledby="eventTitle">
      <div class="run-event-top">
        <div class="run-event-label"><span aria-hidden="true">▤</span> 캠퍼스 이벤트 <small>${state.year}학년 · ${state.eventIndex+1}/${eventTimes(state).length}</small></div>
        <div class="run-event-clock"><small>선택까지</small> <b id="countdown">${eventLimit.toFixed(1)}</b><small> 초</small>
          <progress id="timerBar" max="${eventLimit}" value="${eventLimit}" aria-label="남은 선택 시간"></progress>
        </div>
      </div>
      <div class="run-event-story">
        <figure><img src="assets/campus-simple/${campusPhotos[state.year - 1]}" alt=""></figure>
        <div><h2 id="eventTitle" tabindex="-1">${event.title}</h2><p>${event.text}</p></div>
      </div>
      <div class="run-event-options">${event.choices.map((choice, index) => `
        <button type="button" class="run-event-option" id="choice${index}">
          <kbd>${String.fromCharCode(65 + index)}</kbd>
          <span><strong>${choice.title}</strong></span>
        </button>`).join('')}</div>
    </section>`;
    event.choices.forEach((_, index) => bind('choice' + index, () => choose(index)));
    $('eventTitle').focus({preventScroll: true});
  }

  function showResult(title, text, changes, next, eyebrow, eventResult) {
    if (eventResult) {
      const adverseOnIncrease = ['fatigue', 'interest', 'slow'];
      const outcome = changes.map(([key, value]) => {
        const shown = key === 'fatigue' ? Math.round(value) : value;   // 피로도는 정수로 표시
        const direction = Math.sign(shown) * (adverseOnIncrease.includes(key) ? -1 : 1);
        const unit = {money: '만원', gap: 'm', boost: '초', slow: '초'}[key] || '';
        const stat = hudStats.find(entry => entry.key === key);
        return `<div><dt>${stat ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${stat.icon}"/></svg>` : ''}${labels[key] || key}</dt><dd data-direction="${direction}">${deltaFormat.format(shown)}${unit}</dd></div>`;
      }).join('');
      modal.innerHTML = `<section class="run-event-card run-event-result" data-season="${$('year').dataset.season || 1}" role="dialog" aria-modal="true" aria-labelledby="eventTitle">
        <div class="run-event-label"><span aria-hidden="true">▤</span> ${eyebrow}</div>
        <h2 id="eventTitle" tabindex="-1">${title}</h2><p>${text}</p>
        <div class="run-event-foot"><strong>실제 스탯 변화</strong>${outcome ? `<dl class="run-event-deltas">${outcome}</dl>` : '<p>이번 선택에서 바뀐 수치가 없습니다.</p>'}</div>
        <button type="button" class="run-event-option run-event-continue" id="continueBtn">계속 달리기</button>
      </section>`;
      $('eventTitle').focus({preventScroll: true});
    } else {
      modal.innerHTML = `<section class="panel"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2><p class="lead">${text}</p><div class="tags">${changeTags(changes)}</div><button class="primary" id="continueBtn">계속 달리기</button><p class="micro">SPACE 또는 ENTER로 계속</p></section>`;
    }
    bind('continueBtn', next);
  }

  function showBurnout(tapBurn) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">BURNOUT · 비상 상황</div><h2>더는… 못 달리겠어요!</h2><p>3초 동안 SPACE 또는 아래 버튼을 연타하세요.<br>정지 페널티를 5초에서 최소 1초까지 줄일 수 있습니다.</p><div class="timer"><i id="burnBar"></i></div><div class="burnCount" id="burnCount">0회</div><p id="burnInfo">남은 시간 3.0초 · 정지 페널티 5.0초</p><button class="primary burnButton" id="burnTap">힘내라, 학부생! · SPACE</button></section>`;
    bind('burnTap', tapBurn);
  }

  function showBurnPenalty(burnPenalty, burnTaps) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">교수님이 다가옵니다</div><h2>잠깐, 숨 고르는 중…</h2><div class="burnCount" id="penaltyClock">${burnPenalty.toFixed(1)}초</div><p>교수님의 발소리가 들립니다. 연타 ${burnTaps}회로 정지 시간을 줄였습니다.</p></section>`;
  }

  const pickupUnits = {gap: 'm', money: '만원', charge: '%p'};
  const pickupLabels = {...labels, spec: '스펙', gap: '거리', charge: '부스터', interest: '관심도'};
  let pickupUntil = 0;
  function pickup(state, name, score, changes) {
    const line = $('coinCount');
    line.replaceChildren();
    const title = document.createElement('strong');
    title.className = 'pickup-title';
    title.textContent = name;
    line.append(title);
    if (score) {
      const points = document.createElement('span');
      points.className = 'pickup-score';
      points.textContent = `점수 +${score}`;
      line.append(points);
    }
    for (const [key, delta] of changes) {
      if (!delta) continue;
      const effect = document.createElement('span');
      const favorable = Math.sign(delta) * (['fatigue', 'interest', 'slow'].includes(key) ? -1 : 1);
      effect.className = 'pickup-effect ' + (favorable > 0 ? 'positive' : 'negative');
      effect.textContent = `${pickupLabels[key] || key} ${delta > 0 ? '+' : ''}${Number(delta.toFixed(2))}${pickupUnits[key] || ''}`;
      line.append(effect);
    }
    line.classList.toggle('pickup-special', changes.length > 0);
    line.style.animation = 'none';
    void line.offsetWidth;
    line.style.animation = '';
    line.hidden = false;
    pickupUntil = state.elapsed + 1.25;
    updateHUD(state);
  }

  function updateHUD(state) {
    $('year').textContent = `${state.year}학년 · ${seasons[state.year - 1]}`;
    $('year').dataset.season = state.year;
    $('score').textContent = String(Math.floor(state.score)).padStart(6,'0');
    $('gapText').textContent = `${state.gap.toFixed(2)} m`;
    $('danger').classList.toggle('active', state.mode === 'running' && state.gap < 7);
    $('chase').classList.toggle('run-near', state.gap < 7);
    for (const {key, max} of hudStats) {
      const value = key === 'gpa' ? state.gpa.toFixed(2) : Number(state[key].toFixed(1));
      $('hud-' + key).textContent = key === 'gpa' ? value + ' / 4.5' : key === 'money' ? state.money.toFixed(1) + '만' : value;
      $('meter-' + key).value = clamp(state[key], 0, max);
    }
    const active = state.boost > 0;
    const ready = state.charge >= 100 && !active;
    $('boostLabel').textContent = active ? `SHIFT · 가속 ${state.boost.toFixed(1)}초` : ready ? 'SHIFT · 부스터 준비' : 'SHIFT · 부스터';
    $('boostBar').value = state.charge;
    $('boostBox').classList.toggle('run-ready', ready || active);
    $('boostTouch').style.setProperty('--charge', `${clamp(state.charge, 0, 100)}%`);
    $('boostTouch').classList.toggle('ready', ready);
    $('speedlines').style.opacity = state.mode === 'running' ? (active ? .48 : .12) : 0;
  }

  function updateChoiceTimer(remaining, limit) {
    $('countdown').textContent = remaining.toFixed(1);
    $('timerBar').value = remaining;
    $('timerBar').max = limit;
    $('timerBar').parentElement.classList.toggle('timer-low', remaining <= 2);
  }

  function updateBurnoutTimer(elapsed, penalty) {
    const remaining = Math.max(0, 3 - elapsed);
    $('burnBar').style.width = `${remaining / 3 * 100}%`;
    $('burnInfo').textContent = `남은 시간 ${remaining.toFixed(1)}초 · 정지 페널티 ${penalty.toFixed(1)}초`;
  }

  function updateBurnTaps(taps) {
    $('burnCount').textContent = `${taps}회`;
  }

  function updateBurnPenalty(penalty) {
    $('penaltyClock').textContent = `${Math.max(0, penalty).toFixed(1)}초`;
  }

  function frame(state, time, dt) {
    if (pickupUntil && (state.mode !== 'running' || state.elapsed >= pickupUntil)) {
      $('coinCount').hidden = true;
      pickupUntil = 0;
    }
    if (time > toastUntil) $('toast').classList.remove('show');
    if (time > bannerUntil) $('banner').classList.remove('show');
    if (Math.floor(time / 100) !== Math.floor((time - dt * 1000) / 100)) updateHUD(state);
  }

  function bindControls({onAction, pause, help}) {
    document.querySelectorAll('[data-action]').forEach(button => {
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        onAction(button.dataset.action);
      });
    });
    bind('pauseBtn', pause);
    bind('helpBtn', help);
    bind('soundBtn', toggleSound);
    bind('statsToggle', () => setStatsExpanded($('statsToggle').getAttribute('aria-expanded') !== 'true'));
  }
  function setStatsExpanded(expanded) {
    $('statsToggle').setAttribute('aria-expanded', String(expanded));
    $('statsToggle').setAttribute('aria-label', expanded ? '능력치 접기' : '능력치 펼치기');
  }
  function toggleSound() {
    sound = !sound;
    $('soundBtn').textContent = sound ? '♫' : '♪';
    $('soundBtn').setAttribute('aria-label', sound ? '효과음 끄기' : '효과음 켜기');
    const pauseSound = $('pauseSound');
    if (pauseSound) {
      pauseSound.textContent = sound ? '효과음 켜짐' : '효과음 꺼짐';
      pauseSound.setAttribute('aria-pressed', String(sound));
    }
    toast(sound ? '효과음 켜짐' : '효과음 꺼짐');
    if (sound) sfx('coin');
  }

  function clearModal() { modal.innerHTML = ''; }
  function continueResult() { $('continueBtn')?.click(); }
  function ready() { $('loading').remove(); }

  return {
    showPause, showYearNotice, fadeYearNotice, showChoice, showResult, showBurnout, showBurnPenalty,
    updateHUD, updateChoiceTimer, updateBurnoutTimer, updateBurnTaps, updateBurnPenalty,
    frame, bindControls, clearModal, continueResult, ready, sfx, toast, pickup, banner, toggleSound, soundEnabled: () => sound,
  };
}
