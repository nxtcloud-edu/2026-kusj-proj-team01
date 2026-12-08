import {newGame, tick, apply, ending, useBoost, YEAR_NAMES} from './core.js';
import {getScenario, resolve} from './scenarios.js';
import {createRunner, runnerKeyActions} from './runner.js';
import {createUI} from './ui.js';

let state = newGame();
let lastFrame = 0;
let event, eventRemaining = 0, eventLimit = 7;
let burnTime = 0, burnTaps = 0, burnPenalty = 5;
let records = {best: 0, endings: [], runs: 0};
try {
  records = {...records, ...JSON.parse(localStorage.getItem('campus-run-v1') || '{}')};
} catch {}

const ui = createUI();
const runner = createRunner(document.getElementById('scene'), {
  onAction: action,
  sfx: ui.sfx,
  toast: ui.toast,
});

function showIntro() {
  state.mode = 'intro';
  ui.showIntro(records, start, () => showHelp('intro'));
}

function start() {
  state = newGame();
  state.mode = 'running';
  runner.reset();
  ui.clearModal();
  ui.banner('1학년 · 낭만의 새내기');
  ui.updateHUD(state);
}

function showHelp(back = state.mode) {
  state.mode = 'help';
  ui.showHelp(back, () => {
    if (back === 'intro') showIntro();
    else {
      state.mode = back;
      ui.clearModal();
    }
  });
}

function pause() {
  if (state.mode === 'running') {
    state.mode = 'paused';
    ui.showPause(resume, start);
  } else if (state.mode === 'paused') resume();
}

function resume() {
  state.mode = 'running';
  ui.clearModal();
}

function showChoice() {
  event = getScenario(state);
  eventLimit = 8 - state.year;
  eventRemaining = eventLimit;
  state.mode = 'choice';
  ui.sfx('choice');
  ui.showChoice(state, event, eventLimit, choose);
}

function choose(index, timeout = false) {
  if (state.mode !== 'choice') return;
  const choice = event.choices[index];
  const result = resolve(state, choice);
  const changes = apply(state, result.delta);
  state.history.push(`${state.year}학년 · ${choice.title} → ${result.title}`);
  state.eventIndex++;
  showResult(result.title, result.text, changes, timeout ? '시간 초과 · B 선택' : '선택의 결과');
}

function showResult(title, text, changes, eyebrow) {
  state.mode = 'result';
  ui.sfx('success');
  ui.updateHUD(state);
  ui.showResult(title, text, changes, continueGame, eyebrow);
}

function continueGame() {
  if (state.gap <= 0) finish(true);
  else if (state.fatigue >= 100) startBurnout();
  else if (state.money <= 0) forcedWork();
  else resume();
}

function forcedWork() {
  state.forcedWork++;
  const changes = apply(state, {money: 25, fatigue: 17, slow: 3.5});
  state.history.push(`${state.year}학년 · 생활비 부족 → 강제 알바`);
  showResult(
    '통장 잔고 0원. 강제 알바!',
    '야간 편의점 근무로 생활비를 마련했습니다. 피로가 쌓이고, 재개 직후 3.5초 동안 달리는 속도가 줄어듭니다.',
    changes,
    '강제 이벤트 · 생활비 부족',
  );
}

function startBurnout() {
  state.mode = 'burnout';
  burnTime = 0;
  burnTaps = 0;
  burnPenalty = 5;
  state.burnouts++;
  state.history.push(`${state.year}학년 · 번아웃`);
  ui.showBurnout(tapBurn);
}

function tapBurn() {
  if (state.mode !== 'burnout') return;
  burnTaps++;
  burnPenalty = Math.max(1, 5 - burnTaps * .25);
  ui.sfx('coin');
  ui.updateBurnTaps(burnTaps);
}

function endBurnout() {
  state.fatigue = 48;
  state.mode = 'burnPenalty';
  ui.showBurnPenalty(burnPenalty, burnTaps);
}

function finish(caught = false) {
  const result = ending(state, caught);
  state.mode = 'ended';
  ui.sfx(caught ? 'lose' : 'success');
  records.runs++;
  records.best = Math.max(records.best, Math.floor(state.score));
  if (!records.endings.includes(result.id)) records.endings.push(result.id);
  try { localStorage.setItem('campus-run-v1', JSON.stringify(records)); } catch {}
  ui.updateHUD(state);
  ui.showEnding(state, result, records, caught, start, showIntro);
}

function processSignal(signal) {
  switch (signal) {
    case 'caught': finish(true); break;
    case 'finish': finish(); break;
    case 'choice': showChoice(); break;
    case 'work': forcedWork(); break;
    case 'burnout': startBurnout(); break;
    case 'scholarship':
      state.scholarship = true;
      state.history.push(`${state.year}학년 · 성적 우수 장학금`);
      showResult(
        '성적 우수 장학금!',
        '학점 3.6을 넘겨 장학금 대상자가 되었습니다. 다만 교수님도 당신의 성적표를 보셨습니다.',
        apply(state, {money: 22, interest: 8}),
        '성적 우수 보상',
      );
      break;
    case 'year':
      ui.banner(`${state.year}학년 · ${YEAR_NAMES[state.year - 1]}`);
      ui.toast('새 학년! 선택 시간이 짧아지고 추격 속도가 빨라집니다.');
      break;
  }
}

function action(input) {
  if (state.mode === 'running' && input === 'boost') {
    if (useBoost(state)) { ui.sfx('success'); ui.toast('부스터! 피로도 +5'); }
    else if (state.boost <= 0) ui.toast('Not enough');
  } else if (state.mode === 'running') runner.act(input);
  else if (state.mode === 'burnout' && input === 'jump') tapBurn();
}

function renderFrame(time) {
  requestAnimationFrame(renderFrame);
  const dt = Math.min((time - lastFrame) / 1000 || .016, .05);
  lastFrame = time;
  switch (state.mode) {
    case 'running':
      processSignal(tick(state, dt));
      if (state.mode === 'running' && runner.step(state, dt)) finish(true);
      break;
    case 'choice':
      eventRemaining -= dt;
      if (eventRemaining <= 0) choose(1, true);
      else ui.updateChoiceTimer(eventRemaining, eventLimit);
      break;
    case 'burnout':
      burnTime += dt;
      ui.updateBurnoutTimer(burnTime, burnPenalty);
      if (burnTime >= 3) endBurnout();
      break;
    case 'burnPenalty':
      burnPenalty -= dt;
      state.gap = Math.max(0, state.gap - dt * 1.05);
      ui.updateBurnPenalty(burnPenalty);
      if (state.gap <= 0) finish(true);
      else if (burnPenalty <= 0) {
        resume();
        ui.toast('다시 달립니다. 피로도 48로 회복!');
      }
      break;
  }
  ui.frame(state, time, dt);
  runner.render(state, time, dt);
}

document.addEventListener('keydown', event => {
  const key = event.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  if (state.mode === 'choice') {
    if (key === 'KeyA' || key === 'Digit1') choose(0);
    if (key === 'KeyB' || key === 'Digit2') choose(1);
    return;
  }
  if (key === 'Space' || key === 'Enter') {
    if (state.mode === 'result') { ui.continueResult(); return; }
    if (state.mode === 'intro') { start(); return; }
  }
  if (key === 'KeyP' || key === 'Escape') { pause(); return; }
  const input = runnerKeyActions[key];
  if (input) action(input);
});

ui.bindControls({
  onAction: action,
  pause,
  help: () => {
    if (['running', 'intro', 'paused'].includes(state.mode)) showHelp();
  },
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'running') pause();
});

window.campusRun = {
  snapshot: () => JSON.parse(JSON.stringify({...state, ...runner.snapshot()})),
  version: '1.0.0',
};

ui.ready();
showIntro();
ui.updateHUD(state);
requestAnimationFrame(renderFrame);
