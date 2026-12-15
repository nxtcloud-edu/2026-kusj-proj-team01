// 선택 연동 분류 ID는 기존 6종을 유지한다. 개별 GLB의 modelId는 collectible-models.js에서 정한다.
// obstacles.js(item_<id>)는 대체 외형을 제공한다. 보상 판정은 코인과 같다.
//
// 실제 보상은 core.collect에서 modelId별로 한 번만 적용한다.
// 선택 연동 수집 알림: itemHooks.onCollect = ({ id, modelId, state }) => { ... }

// 선택지의 type과 제목으로 아이템을 정한다. 대응이 없으면 null(기존 코인 그대로).
export const ITEM_LABEL = { bottle: '술병', book: '전공책', pillow: '베개', cash: '지폐', trophy: '트로피', flask: '노트북' };   // flask는 내부 id(연구 선택 매핑)이고 표시 이름과 모양은 노트북이다
export const ITEM_COLOR = { bottle: 0x58d68d, book: 0x5b9bff, pillow: 0xcdb8ff, cash: 0x8fe08f, trophy: 0xffd23f, flask: 0x7fd8ff };
const REST = /쉬|귀가|잠을|재충전|충전|휴식|컨디션/;
const JOB = /아르바이트|알바/;
const RESEARCH = /연구/;
const ACTIVITY = /프로젝트|대외|공모|발표|학회|포트폴리오|인턴|밤을 새워|범위를 줄여/;

export function itemForChoice(choice) {
  if (!choice) return null;
  const title = String(choice.title || ''), type = choice.type;
  if (type === 'party') return 'bottle';
  if (RESEARCH.test(title)) return 'flask';
  if (type === 'study') return 'book';
  if (REST.test(title)) return 'pillow';
  if (JOB.test(title)) return 'cash';
  if (type === 'project' || type === 'intern' || ACTIVITY.test(title)) return 'trophy';
  return null;
}

// 선택 후 아이템이 유지되는 시간(state.elapsed 초). 다음 선택이 오면 그때 바뀌고, 선택이 늦어져도 이 시간이 지나면 코인으로 돌아간다.
export const ITEM_DURATION = 14;

export function createItemTracker(duration = ITEM_DURATION) {
  let id = null, until = -Infinity;
  return {
    onChoice(choice, elapsed) { id = itemForChoice(choice); until = elapsed + duration; return id; },   // 매핑이 없으면 코인으로 돌아간다(이전 아이템도 해제)
    current(elapsed) { return id && elapsed < until ? id : null; },
    reset() { id = null; until = -Infinity; },
  };
}

// 선택 감지: game.js는 고른 선택지를 러너에 직접 넘기지 않는다. 선택 화면(mode 'choice')에 들어가면 그 시점의 시나리오를 기억하고,
// 선택 화면을 벗어난 첫 프레임에 state.history에 새로 남은 첫 기록("N학년 · 선택지 제목 → 결과", game.js choose())에서 고른 선택지를 찾는다.
// getScenario는 같은 state에서 game.js와 같은 이벤트를 돌려준다(선택 중에는 state가 바뀌지 않는다). 찾지 못하면 null(아이템 변화 없음).
export function createChoiceObserver(getScenario) {
  let event = null, historyLen = 0;
  return {
    observe(state) {
      if (state.mode === 'choice') { if (!event) { event = getScenario(state); historyLen = state.history.length; } return null; }
      if (!event) return null;
      const ev = event; event = null;
      const entry = state.history.length > historyLen ? String(state.history[historyLen]) : '';
      return ev.choices.find(c => entry.startsWith(`${state.year}학년 · ${c.title} → `)) || null;
    },
    reset() { event = null; historyLen = 0; },
  };
}

// modelId 없이 호출하는 구버전용 제안값이다. 일반 플레이 보상은 core.js의 ITEM_REWARDS를 사용한다.
export const ITEM_EFFECTS = {
  enabled: false,
  proposals: {
    bottle: {}, book: { spec: .5 }, pillow: {}, cash: { money: 1 }, trophy: { spec: 1 }, flask: { interest: 1 },
  },
};
export const itemHooks = { onCollect: null, applyEffect: null };

// 선택 연동 아이템을 먹었을 때 runner.js가 호출한다. 효과가 적용되면 true.
export function onItemCollected(id, state, { effects = ITEM_EFFECTS, hooks = itemHooks, modelId } = {}) {
  // 개별 모델 경로에서는 기존 분류별 제안 효과를 중복 적용하지 않는다.
  if (modelId) {
    hooks.onCollect?.({id, modelId, state, proposal: null});
    return false;
  }
  const proposal = effects.proposals[id] || null;
  if (typeof hooks.onCollect === 'function') hooks.onCollect({ id, modelId: id, state, proposal });
  if (effects.enabled && proposal && typeof hooks.applyEffect === 'function') { hooks.applyEffect(state, proposal, id); return true; }
  return false;
}
