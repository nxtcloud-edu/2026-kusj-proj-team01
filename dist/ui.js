import {clamp, YEAR_NAMES, rates, eventTimes} from './core.js';
import {tierForEnding} from './tiers.js';

export function createUI() {
  const $ = id => document.getElementById(id);
  const modal = $('modal');
  let audio = null, sound = false, toastUntil = 0, bannerUntil = 0;
  const labels={gpa:'학점',spec:'취업 스펙',money:'재산',fatigue:'피로도',interest:'교수 관심',gap:'추격 거리',boost:'가속',slow:'감속'};
  function sfx(kind){if(!sound)return;try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);const now=audio.currentTime;osc.type=kind==='hit'?'sawtooth':'sine';const notes={coin:[750,1050],jump:[250,480],hit:[140,50],success:[550,880],choice:[440,660],lose:[220,90]};const f=notes[kind]||notes.coin;osc.frequency.setValueAtTime(f[0],now);osc.frequency.exponentialRampToValueAtTime(f[1],now+.13);gain.gain.setValueAtTime(.065,now);gain.gain.exponentialRampToValueAtTime(.001,now+.22);osc.start();osc.stop(now+.23);}catch{}}
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');toastUntil=performance.now()+2600;}
  function banner(text){$('banner').textContent=text;$('banner').classList.add('show');bannerUntil=performance.now()+2200;}
  function bind(id,fn){$(id)?.addEventListener('click',fn);}
  function changeTags(changes){return changes.map(([k,n])=>`<span class="tag">${labels[k]||k} ${n>0?'+':''}${k==='gpa'?n.toFixed(2):Math.round(n)}${k==='gap'?' m':k==='boost'||k==='slow'?'초':''}</span>`).join('');}

  function showIntro(records, start, help) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">A VERY FAST CAMPUS LIFE</div><h1>교수님,<br>저는 <em>취업할 건데요?</em></h1><p class="lead">대학원으로 데려가려는 교수님을 피해<br>4학년까지 달리고, 내 진로를 선택하세요.</p><div class="introGrid"><div><b>달리고, 피하고, 선택하기</b>3개 레인 · 점프 · 슬라이딩<br>선택 중에는 추격도 일시정지</div><div><b>교수님은 기다려주지 않는다</b>충돌하면 추격 거리 감소<br>게이지가 차면 부스터 사용</div></div><button class="primary" id="startBtn">등교하기 · 게임 시작</button><button class="secondary" id="introHelp">조작과 게임 규칙</button><p class="micro">한 판 약 2~3분 · 최고 점수 ${Math.floor(records.best).toLocaleString()} · 발견한 엔딩 ${records.endings.length}/6</p></section>`;
    bind('startBtn', start);
    bind('introHelp', help);
  }

  function showHelp(back, close) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">HOW TO SURVIVE</div><h2>졸업까지, 잡히지 마세요.</h2><ul class="helpList"><li><b>← → / A D</b> 레인 이동 · <b>SPACE / ↑ / W</b> 점프 · <b>↓ / S</b> 슬라이딩. 휴대폰은 스와이프 또는 하단 버튼을 사용하세요.</li><li><b>낮은 주황색 바리케이드</b>는 점프, <b>높은 가로 현수막</b>은 슬라이딩. <b>높은 책 더미</b>는 다른 레인으로 피하세요. 3학년부터 나오는 <b>좌우로 움직이는 책 더미</b>는 점프로 넘을 수 없으니 비켜 가세요.</li><li>노란 스펙 토큰을 모으면 점수와 추격 거리가 늘어납니다. 아래 게이지가 가득 차면 <b>SHIFT</b>(휴대폰은 부스터 버튼)로 잠시 가속합니다. 쓸 때마다 피로도가 5 오릅니다.</li><li>학년마다 3번의 선택. <b>A / B</b> 또는 버튼으로 선택하세요. 7·6·5·4초 안에 고르지 않으면 두 번째 선택이 적용됩니다.</li><li>피로도 65 이상이면 공부 성공률이 75%에서 45%로 줄어듭니다. 재산 0은 강제 알바, 피로도 100은 번아웃입니다.</li><li>번아웃 시 3초 동안 <b>SPACE 연타</b>로 정지 페널티를 줄이세요. 졸업에는 학점 2.5, 일반 취업에는 스펙 40이 필요합니다. 학점 3.4와 스펙 68이면 대기업에 도전할 수 있습니다.</li></ul><button class="primary" id="helpClose">${back==='intro'?'시작 화면으로':'계속하기'}</button></section>`;
    bind('helpClose', close);
  }

  function showPause(resume, start) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">TAKE A BREATH</div><h2>잠깐 쉬어갑니다.</h2><p>교수님도 멈춰 있습니다. 준비되면 다시 달리세요.</p><button class="primary" id="resumeBtn">계속 달리기</button><button class="secondary" id="restartBtn">처음부터 다시</button></section>`;
    bind('resumeBtn', resume);
    bind('restartBtn', start);
  }

  function showChoice(state, event, eventLimit, choose) {
    const probability = event.choices.map(choice => {
      if (choice.type === 'study') return `성공 확률 ${Math.round(rates(state)[0] * 100)}%`;
      if (choice.type === 'intern') return `합격 확률 ${Math.round(Math.min(.9, .38 + state.spec * .007) * 100)}%`;
      return '';
    });
    modal.innerHTML = `<section class="panel"><div class="eventTop"><div class="eyebrow">${state.year}학년 · 선택 ${state.eventIndex+1}/${eventTimes(state).length}</div><div class="countdown" id="countdown">${eventLimit}.0</div></div><div class="timer"><i id="timerBar"></i></div><h2>${event.title}</h2><p class="lead">${event.text}</p><div class="choices">${event.choices.map((c,i)=>`<button class="choice" id="choice${i}"><span class="key">${i?'B':'A'}</span><span><strong>${c.title}</strong><small>${c.desc}${probability[i]?`<br>${probability[i]}`:''}</small></span></button>`).join('')}</div><p class="micro">달리기·추격 일시정지 · 시간 초과 시 B 자동 선택</p></section>`;
    bind('choice0', () => choose(0));
    bind('choice1', () => choose(1));
  }

  function showResult(title, text, changes, next, eyebrow) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2><p class="lead">${text}</p><div class="tags">${changeTags(changes)}</div><button class="primary" id="continueBtn">계속 달리기</button><p class="micro">SPACE 또는 ENTER로 계속</p></section>`;
    bind('continueBtn', next);
  }

  function showBurnout(tapBurn) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">BURNOUT · 비상 상황</div><h2>더는… 못 달리겠어요!</h2><p>3초 동안 SPACE 또는 아래 버튼을 연타하세요.<br>정지 페널티를 5초에서 최소 1초까지 줄일 수 있습니다.</p><div class="timer"><i id="burnBar"></i></div><div class="burnCount" id="burnCount">0회</div><p id="burnInfo">남은 시간 3.0초 · 정지 페널티 5.0초</p><button class="primary burnButton" id="burnTap">힘내라, 학부생! · SPACE</button></section>`;
    bind('burnTap', tapBurn);
  }

  function showBurnPenalty(burnPenalty, burnTaps) {
    modal.innerHTML = `<section class="panel"><div class="eyebrow">교수님이 다가옵니다</div><h2>잠깐, 숨 고르는 중…</h2><div class="burnCount" id="penaltyClock">${burnPenalty.toFixed(1)}초</div><p>교수님의 발소리가 들립니다. 연타 ${burnTaps}회로 정지 시간을 줄였습니다.</p></section>`;
  }

  function showEnding(state, result, records, caught, start, showIntro) {
    const score = Math.floor(state.score);
    const tier = tierForEnding(result.id);
    const eyebrow = caught ? `${state.year}학년에 교수님에게 붙잡혔다` : '4학년 완주 · 나의 캠퍼스 이야기';
    const footer = `<p class="micro">최고 ${records.best.toLocaleString()}점 · 발견한 엔딩 ${records.endings.length}/6 · 플레이 ${records.runs}회</p>`;

    function summary() {
      modal.innerHTML = `<section class="panel resultPanel"><div class="eyebrow">${eyebrow}</div><img class="resultImg" src="${tier.image}" alt="${tier.title}" onerror="this.style.display='none'"><h2>${tier.title}</h2><p class="lead">${tier.line}</p><div class="bigScore"><small>최종 점수</small><b>${score.toLocaleString()}</b></div>${footer}<button class="secondary" id="detailBtn">상세 보기</button><button class="primary" id="againBtn">다른 미래에 도전하기</button><button class="secondary" id="homeBtn">시작 화면으로</button></section>`;
      bind('detailBtn', detail);
      bind('againBtn', start);
      bind('homeBtn', showIntro);
    }

    function detail() {
      const rows = [
        ['최종 점수', score.toLocaleString()],
        ['학점', `${state.gpa.toFixed(2)} / 4.5`],
        ['취업 스펙', Math.round(state.spec)],
        ['재산', `${Math.floor(state.money)} 만원`],
        ['피로도', Math.round(state.fatigue)],
        ['교수 관심', Math.round(state.interest)],
        ['회피 / 충돌', `${state.dodges} / ${state.hits}`],
        ['스펙 토큰', state.coins],
        ['번아웃 / 강제 알바', `${state.burnouts} / ${state.forcedWork}`],
      ];
      modal.innerHTML = `<section class="panel resultPanel"><div class="eyebrow">최종 스탯</div><h2>${tier.title}</h2><div class="statGrid">${rows.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div><p class="storyEnd">${result.icon} ${result.text}</p><div class="history">${state.history.slice().reverse().map(x => `<div>${x}</div>`).join('') || '캠퍼스 생활은 이제 시작입니다.'}</div><button class="secondary" id="backBtn">결과로 돌아가기</button><button class="primary" id="againBtn">다른 미래에 도전하기</button></section>`;
      bind('backBtn', summary);
      bind('againBtn', start);
    }

    summary();
  }
  function updateHUD(state){ $('year').textContent=`${state.year}학년`;$('stageName').textContent=YEAR_NAMES[state.year-1];const p=clamp(((state.year-1)*26+state.yearTime)/104*100,0,100);$('progress').style.width=`${p}%`;$('progressText').textContent=`졸업까지 ${Math.floor(p)}%`;$('score').textContent=String(Math.floor(state.score)).padStart(6,'0');$('gapText').textContent=`${state.gap.toFixed(1)} m`;$('gapBar').style.width=`${state.gap/24*100}%`;$('danger').classList.toggle('active',state.mode==='running'&&state.gap<7);$('chaseLine').textContent=state.gap<5?'“잡았다! 원서는 내가 준비해 놨네.”':state.gap<10?'“거기 잠깐! 등록금도 지원해 준다니까?”':'“잠깐, 대학원 생각은 해봤나?”';$('stats').innerHTML=[['gpa',state.gpa.toFixed(2),4.5],['spec',Math.round(state.spec),100],['money',Math.floor(state.money),80],['fatigue',Math.round(state.fatigue),100],['interest',Math.round(state.interest),100]].map(([k,v,max])=>`<div class="stat ${((k==='fatigue'&&state.fatigue>=65)||(k==='money'&&state.money<10)||(k==='gpa'&&state.gpa<2.5)||(k==='interest'&&state.interest>=65))?'warn':''}"><small>${labels[k]}</small><b>${v}${k==='gpa'?'<small> / 4.5</small>':k==='money'?'<small> 만원</small>':''}</b><div class="meter"><i style="width:${clamp(state[k]/max*100,0,100)}%"></i></div></div>`).join('');$('boostLabel').innerHTML=state.boost>0?`가속 중! ${state.boost.toFixed(1)}초`:state.charge>=100?'부스터 준비 완료 <kbd>SHIFT</kbd>':'부스터 충전 중 <kbd>SHIFT</kbd>';$('boostBar').style.width=`${clamp(state.charge,0,100)}%`;$('boostBox').classList.toggle('ready',state.charge>=100&&state.boost<=0);$('boostTouch').style.setProperty('--charge',`${clamp(state.charge,0,100)}%`);$('boostTouch').classList.toggle('ready',state.charge>=100&&state.boost<=0);$('speedlines').style.opacity=state.mode==='running'?(state.boost>0?.48:.12):0;}

  function updateChoiceTimer(remaining, limit) {
    $('countdown').textContent = remaining.toFixed(1);
    $('timerBar').style.width = `${remaining / limit * 100}%`;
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
    bind('soundBtn', () => {
      sound = !sound;
      $('soundBtn').textContent = sound ? '♫' : '♪';
      $('soundBtn').setAttribute('aria-label', sound ? '효과음 끄기' : '효과음 켜기');
      toast(sound ? '효과음 켜짐' : '효과음 꺼짐');
      if (sound) sfx('coin');
    });
  }

  function clearModal() { modal.innerHTML = ''; }
  function continueResult() { $('continueBtn')?.click(); }
  function ready() { $('loading').remove(); }

  return {
    showIntro, showHelp, showPause, showChoice, showResult, showBurnout, showBurnPenalty, showEnding,
    updateHUD, updateChoiceTimer, updateBurnoutTimer, updateBurnTaps, updateBurnPenalty,
    frame, bindControls, clearModal, continueResult, ready, sfx, toast, banner,
  };
}
