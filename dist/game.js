import {showPrologue} from './prologue.js';
import {newGame, tick, frameSpeed, apply, ending, finalScore, useBoost, YEAR_NAMES} from './core.js';
import {getScenario, resolve, updateCandidates} from './scenarios.js';
import {createRunner, runnerKeyActions} from './runner.js';
import {createUI} from './ui.js';
import {createFrontScreens} from './front-screens.js';
import {createGuidebook} from './guidebook.js';
import {createResultsScreens} from './results-ui.js';
import {readResults, saveResult, snapshotStats, yearReport} from './result-records.js';
import {online, registerOnline} from './ranking-api.js';
import {readItemTest} from './item-test.js';
import {readProfessorTest} from './professor-test.js';

const itemTest = readItemTest(location.search);
const professorTest = readProfessorTest(location.search);
let state = newGame();
let lastFrame = 0;
let event, eventRemaining = 0, eventLimit = 7;
const BURN_APPROACH = 1.05;
let burnTime = 0, burnTaps = 0, burnPenalty = 5;
const YEAR_NOTICE_SECONDS = 1.85;
let yearNoticeRemaining = 0, yearNoticeCaught = false;
let helpFrom;
const records = itemTest ? {best: 0, runs: 0, endings: [], scores: []} : readResults();
let student = 'boy';
let yearOpening = snapshotStats(state), completedYears = [];

const ui = createUI();
const guidebook = createGuidebook(document.getElementById('guidebook'), closeHelp);
const results = createResultsScreens(document.getElementById('resultScreens'), {home: showIntro, retry: start});
const runner = createRunner(document.getElementById('scene'), {
  onAction: action,
  sfx: ui.sfx,
  toast: ui.toast,
});
const front = createFrontScreens(document.getElementById('frontScreens'), {
  select: showCharacters,
  start: selected => {
    student = selected;
    runner.setStudent(student);
    if (itemTest || professorTest) { start(); return; }
    state.mode = 'prologue';
    showPrologue(student, start);
  },
  story: selected => {
    state.mode = 'prologue';
    showPrologue(selected, showIntro, true);
  },
  home: showIntro,
  help: showHelp,
  toggleSound: ui.toggleSound,
  soundEnabled: ui.soundEnabled,
  collection: () => showArchive('collection'),
  ranking: () => showArchive('ranking'),
});

function showIntro() {
  state.mode = 'intro';
  ui.clearModal();
  results.hide();
  front.setBlocked(false);
  front.showMain();
}

function showArchive(type) {
  state.mode = 'archive';
  front.hide();
  if (type === 'collection') results.showCollection(records);
  else results.showRanking(records);
}

function showCharacters() {
  state.mode = 'characterSelect';
  front.showSelection();
}

function start() {
  state = newGame();
  state.student = student;
  if (itemTest) state.year = itemTest.year;
  state.mode = 'running';
  yearOpening = snapshotStats(state);
  completedYears = [];
  runner.reset();
  ui.clearModal();
  front.hide();
  results.hide();
  if (!itemTest) ui.banner('1학년 · 낭만의 새내기');
  ui.updateHUD(state);
}

function showHelp(event) {
  if (!['intro', 'running', 'paused'].includes(state.mode)) return;
  helpFrom = state.mode;
  state.mode = 'help';
  guidebook.open(event?.currentTarget);
}

function closeHelp() {
  state.mode = helpFrom;
  if (document.hidden && state.mode === 'running') pause();
}

function pause() {
  if (state.mode === 'running') {
    state.mode = 'paused';
    ui.showPause(resume, start, showHelp, showIntro);
  } else if (state.mode === 'paused') resume();
}

function resume() {
  state.mode = 'running';
  ui.clearModal();
}

// 선택지 순서를 매번 섞어 A/B 위치가 고정되지 않게 한다. 선택 판정은 고른 선택지 객체로 하므로 순서와 무관하다.
function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function showChoice() {
  const scenario = getScenario(state);
  event = {...scenario, choices: shuffled(scenario.choices)};
  eventLimit = 8 - state.year;
  eventRemaining = eventLimit;
  state.mode = 'choice';
  ui.sfx('choice');
  ui.showChoice(state, event, eventLimit, choose);
}

function choose(index, timeout = false) {
  if (state.mode !== 'choice' || !event.choices[index]) return;
  const choice = event.choices[index];
  const result = resolve(state, choice);
  const changes = apply(state, result.delta);
  state.history.push(`${state.year}학년 · ${choice.title} → ${result.title}`);
  state.eventIndex++;
  updateCandidates(state);
  showResult(result.title, result.text, changes, timeout ? `시간 초과 · ${String.fromCharCode(65 + index)} 자동 선택` : '선택의 결과');
}

function showResult(title, text, changes, eyebrow, enterOnly = false) {
  state.mode = enterOnly ? 'autoResult' : 'result';
  ui.sfx('success');
  ui.updateHUD(state);
  ui.showResult(title, text, changes, continueGame, eyebrow, enterOnly);
}

function continueGame() {
  if (state.gap <= 0) beginCatch();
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
    '강제 이벤트 · 생활비 부족', true,
  );
}

function startBurnout() {
  state.mode = 'burnIntro';
  burnTime = 0;
  burnTaps = 0;
  burnPenalty = 5;
  state.burnouts++;
  state.history.push(`${state.year}학년 · 번아웃`);
  ui.showBurnIntro(prepareBurnout);
}

function prepareBurnout() {
  if (state.mode !== 'burnIntro') return;
  state.mode = 'burnCountdown';
  burnTime = performance.now();
  ui.showBurnCountdown();
}

function tapBurn() {
  if (state.mode !== 'burnout') return;
  burnTaps++;
  burnPenalty = Math.max(1, 5 - burnTaps * .25);
  ui.sfx('coin');
  ui.updateBurnTaps(burnTaps);
}

function endBurnout() {
  state.mode = 'burnResult';
  const before = Math.round(state.fatigue);
  state.fatigue = 48;
  ui.updateHUD(state);
  ui.showBurnResult({
    taps: burnTaps, seconds: burnPenalty, before, after: state.fatigue,
    gap: state.gap, remaining: Math.max(0, state.gap - burnPenalty * BURN_APPROACH),
  }, () => {
    if (state.mode !== 'burnResult') return;
    state.mode = 'burnPenalty';
    ui.showBurnPenalty(burnPenalty);
  });
}

function beginCatch() {
  if (state.mode === 'catching' || state.mode === 'ended') return;
  state.mode = 'catching';
  ui.clearModal();
  runner.beginCatch();
}

function showYearNotice(caught = false) {
  state.mode = 'yearNotice';
  yearNoticeCaught = caught;
  yearNoticeRemaining = YEAR_NOTICE_SECONDS;
  ui.showYearNotice(state.year, YEAR_NAMES[state.year - 1], caught);
  ui.updateHUD(state);
}

function advanceYearNotice(dt) {
  yearNoticeRemaining -= dt;
  if (yearNoticeRemaining <= 0) {
    if (yearNoticeCaught) finish(true);
    else {
      resume();
      if (document.hidden) pause();
    }
  } else if (yearNoticeRemaining <= .28) {
    ui.fadeYearNotice();
  }
}

function finish(caught = false) {
  if (itemTest || state.mode === 'ended') return;
  const result = ending(state, caught);
  state.mode = 'ended';
  ui.sfx(caught ? 'lose' : 'success');
  const graduated = !caught && result.id !== 'delay';
  const report = yearReport(state, state.year, yearOpening, caught ? 'caught' : graduated ? 'graduated' : 'deferred', student);
  const run = {...report, baseScore: report.score, score: finalScore(report.score, result.id),
    caught, graduated, result, years: [...completedYears, report]};
  ui.clearModal();
  ui.updateHUD(state);
  results.showYear(report, () => results.showRegistration(run, async nickname => {
    if (online) await registerOnline(run, nickname);
    if (!saveResult(records, run, nickname) && !online) return false;
    results.showEnding(result, student, () => results.showFinal(run, records));
    return true;
  }));
}

function showCompletedYear() {
  const report = yearReport(state, state.year - 1, yearOpening, 'advance', student);
  completedYears.push(report);
  state.mode = 'yearReport';
  ui.updateHUD(state);
  results.showYear(report, () => {
    if (state.mode !== 'yearReport') return;
    results.hide();
    yearOpening = snapshotStats(state);
    showYearNotice();
  });
}

function processSignal(signal) {
  switch (signal) {
    case 'caught': beginCatch(); break;
    case 'finish': finish(); break;
    case 'choice': showChoice(); break;
    case 'work': forcedWork(); break;
    case 'burnout': startBurnout(); break;
    case 'scholarship':
      state.scholarship = true;
      state.history.push(`${state.year}학년 · 성적 우수 장학금`);
      showResult(
        '성적 우수 장학금!',
        '학점 3.6 이상을 달성해 장학금을 받았습니다. 다만 교수님도 당신의 성적표를 보셨습니다.',
        apply(state, {money: 22, interest: 8}),
        '성적 우수 보상', true,
      );
      break;
    case 'year': showCompletedYear(); break;
  }
}

function action(input) {
  if (itemTest && input === 'boost') return;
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
    case 'running': {
      if (itemTest || professorTest) {
        state.elapsed += dt;
        runner.step(state, dt);
        break;
      }
      const runSpeed = frameSpeed(state, dt);
      processSignal(tick(state, dt));
      if (state.mode === 'running' && runner.step(state, dt, runSpeed)) beginCatch();
      break;
    }
    case 'choice':
      eventRemaining -= dt;
      // 시간 안에 고르지 않으면 선택지 중 하나를 무작위로 고른다.
      if (eventRemaining <= 0) choose(Math.floor(Math.random() * event.choices.length), true);
      else ui.updateChoiceTimer(eventRemaining, eventLimit);
      break;
    case 'yearNotice':
      advanceYearNotice(dt);
      break;
    case 'burnCountdown': {
      const left = 3 - (time - burnTime) / 1000;
      if (left > 0) ui.updateBurnCountdown(Math.min(3, Math.ceil(left)));
      else {
        state.mode = 'burnout';
        burnTime = time;
        ui.showBurnout(tapBurn);
        ui.sfx('choice');
      }
      break;
    }
    case 'burnout': {
      const elapsed = (time - burnTime) / 1000;
      ui.updateBurnoutTimer(elapsed, burnPenalty);
      if (elapsed >= 3) endBurnout();
      break;
    }
    case 'burnPenalty': {
      const spent = Math.min(dt, burnPenalty);
      burnPenalty -= spent;
      state.gap = Math.max(0, state.gap - spent * BURN_APPROACH);
      if (state.gap < 1e-9) state.gap = 0;
      ui.updateBurnPenalty(burnPenalty);
      if (state.gap <= 0) beginCatch();
      else if (burnPenalty <= 0) {
        resume();
        ui.toast('다시 달립니다. 피로도 48로 회복!');
      }
      break;
    }
  }
  ui.frame(state, time, dt);
  const catchFinished = runner.render(state, time, dt);
  if (state.mode === 'catching' && catchFinished) showYearNotice(true);
}

document.addEventListener('keydown', event => {
  if (state.mode === 'prologue') return;
  if (results.visible()) {
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (event.repeat) event.preventDefault();
      else if (!(event.target instanceof HTMLButtonElement)) {
        const advance = document.getElementById('advanceReport');
        if (advance) {
          event.preventDefault();
          advance.click();
        }
      }
    }
    if (event.code === 'Escape' && state.mode !== 'yearReport') results.back();
    return;
  }
  if (state.mode === 'help' || state.mode === 'yearNotice') return;
  const key = event.code;
  if (state.mode === 'autoResult' || state.mode === 'burnResult') {
    const enter = key === 'Enter' || key === 'NumpadEnter';
    if (enter || key === 'Space') event.preventDefault();
    if (enter && !event.repeat) ui.continueResult();
    return;
  }
  if (state.mode === 'burnIntro' || state.mode === 'burnCountdown') {
    if (key === 'Enter' || key === 'NumpadEnter' || key === 'Space') event.preventDefault();
    if (!event.repeat && (key === 'Enter' || key === 'NumpadEnter')) prepareBurnout();
    return;
  }
  if (state.mode === 'intro' || state.mode === 'characterSelect') {
    if (key === 'Escape' && state.mode === 'characterSelect') showIntro();
    else if (state.mode === 'intro' && event.target === document.body &&
             !event.repeat && (key === 'Space' || key === 'Enter')) {
      event.preventDefault();
      showCharacters();
    }
    return;
  }
  if (key === 'Space' && event.target instanceof HTMLButtonElement &&
      (state.mode === 'paused' || state.mode === 'choice')) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  if (state.mode === 'choice') {
    if (key === 'KeyA' || key === 'Digit1') choose(0);
    if (key === 'KeyB' || key === 'Digit2') choose(1);
    if (key === 'KeyC' || key === 'Digit3') choose(2);
    return;
  }
  if (key === 'Space' || key === 'Enter') {
    if (state.mode === 'result') { ui.continueResult(); return; }
  }
  if (key === 'Escape' && state.mode === 'paused' && document.getElementById('stayPaused')) {
    document.getElementById('stayPaused').click();
    return;
  }
  if (key === 'KeyP' || key === 'Escape') { pause(); return; }
  const input = runnerKeyActions[key];
  if (input) action(input);
});

ui.bindControls({
  onAction: action,
  pause,
  help: showHelp,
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
