// 선택 연동 특수 아이템. 마지막으로 고른 선택지에 따라 코인이 술병·전공책·베개·지폐·트로피·노트북(연구)으로 바뀐다.
// THREE·DOM에 의존하지 않는 순수 모듈이다. 모델은 obstacles.js(item_<id>), 보상 판정은 코인과 완전히 같다.
//
// 성장 담당자 연결 방법
//  1) 수집 알림만 받기:  itemHooks.onCollect = ({ id, state, proposal }) => { ... }   (항상 호출된다)
//  2) 제안 효과 켜기:    ITEM_EFFECTS.enabled = true 로 바꾸고 itemHooks.applyEffect = (state, proposal, id) => { ... } 를 채운다.
//     ITEM_EFFECTS.proposals는 "제안값"일 뿐이며 새 능력치를 만들지 않는다. 적용 방식(core.js apply 등)은 성장 담당자가 정한다.
//  기본값은 효과 꺼짐이라 코인 보상(collect)만 그대로 적용된다.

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

// 효과는 기본으로 꺼져 있다. proposals는 팀 합의 전 제안값이다(새 능력치를 만들지 않고 기존 값만 가리킨다).
export const ITEM_EFFECTS = {
  enabled: false,
  proposals: {
    bottle: { fatigue: -2 }, book: { spec: .5 }, pillow: { fatigue: -3 }, cash: { money: 1 }, trophy: { spec: 1 }, flask: { interest: 1 },
  },
};
export const itemHooks = { onCollect: null, applyEffect: null };

// 아이템을 먹었을 때 game.js가 호출한다. 효과가 적용되면 true.
export function onItemCollected(id, state, { effects = ITEM_EFFECTS, hooks = itemHooks } = {}) {
  const proposal = effects.proposals[id] || null;
  if (typeof hooks.onCollect === 'function') hooks.onCollect({ id, state, proposal });
  if (effects.enabled && proposal && typeof hooks.applyEffect === 'function') { hooks.applyEffect(state, proposal, id); return true; }
  return false;
}
