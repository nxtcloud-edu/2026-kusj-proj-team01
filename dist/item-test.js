import {COLLECTIBLE_MODELS, collectibleModelStatus} from './collectible-models.js';

const labels = {
  all: '전체', basic: '기본', academic: '학업', rest: '휴식', social: '친목',
  economy: '경제', career: '취업', research: '연구',
};

export function readItemTest(search) {
  const query = new URLSearchParams(search);
  const category = query.get('itemTest');
  if (!Object.hasOwn(labels, category)) return null;
  const ids = Object.values(COLLECTIBLE_MODELS)
    .filter(model => category === 'all' || model.category === category)
    .map(model => model.id);
  const year = Number(query.get('itemTestYear'));
  return {category, ids, year: [1, 2, 3, 4].includes(year) ? year : 1};
}

export function createItemTestPanel(test) {
  const panel = document.createElement('aside');
  panel.id = 'itemTestPanel';
  panel.hidden = true;
  Object.assign(panel.style, {
    position: 'fixed', top: '78px', right: '10px', maxWidth: 'min(310px, 48vw)',
    padding: '8px 10px', borderRadius: '8px', background: 'rgba(30,24,46,.87)',
    color: '#fff', whiteSpace: 'pre-wrap', font: '12px/1.45 system-ui',
    pointerEvents: 'none', zIndex: '20',
  });
  document.body.append(panel);
  let from = null;
  let frames = 0;
  return (mode, time, items, drawCalls) => {
    panel.hidden = !['running', 'paused', 'help'].includes(mode);
    if (mode !== 'running') {
      from = null;
      frames = 0;
      if (mode === 'paused') panel.textContent = `아이템 테스트 · ${labels[test.category]}\n일시정지 · P / Esc로 재개`;
      return;
    }
    if (from === null) from = time;
    frames++;
    const elapsed = time - from;
    if (elapsed < 400 && frames > 1) return;
    const fps = elapsed >= 400 ? (1000 * (frames - 1) / elapsed).toFixed(1) : '—';
    const active = items.filter(item => !item.done);
    const visible = [...new Set(active.filter(item => item.g.position.z < 4 && item.g.position.z > -70)
      .map(item => COLLECTIBLE_MODELS[item.testId].name))];
    const ready = test.ids.filter(id => collectibleModelStatus(id) === 'ready').length;
    const failed = test.ids.filter(id => collectibleModelStatus(id) === 'failed').length;
    panel.textContent = `아이템 테스트 · ${labels[test.category]} · ${test.year}학년\n` +
      `FPS ${fps} · 활성 ${active.length}개 · 드로콜 ${drawCalls}\n` +
      `모델 ${ready}/${test.ids.length}${failed ? ` · 실패 ${failed}` : ''} · P / Esc 일시정지\n` +
      `${visible.join(' · ')}`;
    if (elapsed >= 400) { from = time; frames = 1; }
  };
}
