const modes = [
  ['run', '기본 추격'],
  ['near', '근접 추격'],
  ['capture', '포획'],
  ['stop', '급정지'],
  ['walk', 'Walking'],
];

export function readProfessorTest(search) {
  return new URLSearchParams(search).get('professorTest') === '1' ? {enabled: true} : null;
}

export function createProfessorTestPanel({setMode, setDistance, setGender, reset}) {
  const panel = document.createElement('aside');
  panel.id = 'professorTestPanel';
  Object.assign(panel.style, {
    position: 'fixed', top: '78px', right: '10px', width: 'min(300px, 46vw)',
    padding: '12px', borderRadius: '12px', background: 'rgba(30,24,46,.92)',
    color: '#fff', font: '13px/1.35 system-ui', zIndex: '20', boxSizing: 'border-box',
  });
  panel.innerHTML = `<strong style="display:block;margin-bottom:8px">교수 캐릭터 테스트</strong>
    <div data-modes style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:9px"></div>
    <label style="display:block;margin-bottom:8px">교수-학생 거리 <output data-distance>8.0m</output>
      <input data-range type="range" min="2" max="16" step="0.5" value="8" style="width:100%"></label>
    <div style="display:flex;gap:5px"><button data-gender="female" type="button">여교수</button>
      <button data-gender="male" type="button">남교수</button>
      <button data-reset type="button">초기화</button></div>`;
  const buttons = [];
  const modeBox = panel.querySelector('[data-modes]');
  for (const [id, label] of modes) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.mode = id; button.textContent = label;
    button.addEventListener('click', () => { setMode(id); buttons.forEach(item => item.style.outline = item === button ? '2px solid #ffd36e' : ''); });
    modeBox.append(button); buttons.push(button);
  }
  const range = panel.querySelector('[data-range]'), output = panel.querySelector('[data-distance]');
  range.addEventListener('input', () => { output.value = `${Number(range.value).toFixed(1)}m`; output.textContent = output.value; setDistance(Number(range.value)); });
  panel.querySelectorAll('[data-gender]').forEach(button => button.addEventListener('click', () => setGender(button.dataset.gender)));
  panel.querySelector('[data-reset]').addEventListener('click', () => {
    range.value = '8'; output.value = '8.0m'; output.textContent = output.value; setDistance(8); setGender('female'); setMode('run');
    buttons[0].style.outline = '2px solid #ffd36e';
    reset();
  });
  document.body.append(panel); buttons[0].style.outline = '2px solid #ffd36e';
  return panel;
}
