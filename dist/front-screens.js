const art = './assets/menu/';
const students = [
  {id: 'boy', label: '남학생'},
  {id: 'girl', label: '여학생'},
];

const brand = `<div class="front-brand"><span class="front-crest" aria-hidden="true">U</span>
  <span><strong>CAMPUS RUN</strong><small>University Life Runner</small></span></div>`;

function iconButton(id, label, symbol) {
  return `<button type="button" class="front-icon" id="${id}" aria-label="${label}"><span aria-hidden="true">${symbol}</span></button>`;
}

function menuButton(id, label) {
  return `<button type="button" class="front-button" id="${id}">
    ${label}</button>`;
}

export function createFrontScreens(root, {select, start, story, home, help, toggleSound, soundEnabled, ranking, collection}) {
  let student = 'boy';
  const get = id => root.querySelector('#' + id);
  const bind = (id, action) => get(id).addEventListener('click', action);

  function openPanel(trigger, title, content) {
    const panel = get('frontPanel');
    const wasOpen = !panel.hidden && panel.dataset.trigger === trigger;
    root.querySelectorAll('[aria-controls="frontPanel"]').forEach(button => button.setAttribute('aria-expanded', 'false'));
    panel.hidden = wasOpen;
    if (wasOpen) return;
    panel.dataset.trigger = trigger;
    get(trigger).setAttribute('aria-expanded', 'true');
    panel.innerHTML = `<h2>${title}</h2>${content}`;
  }

  function bindPanelTrigger(id, action) {
    const button = get(id);
    button.setAttribute('aria-controls', 'frontPanel');
    button.setAttribute('aria-expanded', 'false');
    bind(id, action);
  }

  function bindSettings(id) {
    bindPanelTrigger(id, () => {
      openPanel(id, '설정', `<button type="button" class="front-button" id="frontSound">효과음</button>${id === 'settingsBtn' ? '<button type="button" class="front-button" id="frontStory">스토리 보기</button>' : ''}`);
      if (get('frontPanel').hidden) return;
      const button = get('frontSound');
      const update = () => {
        button.setAttribute('aria-pressed', String(soundEnabled()));
        button.textContent = soundEnabled() ? '효과음 켜짐' : '효과음 꺼짐';
      };
      update();
      button.addEventListener('click', () => { toggleSound(); update(); });
      get('frontStory')?.addEventListener('click', () => story(student));
      button.focus();
    });
  }

  function showMain() {
    root.dataset.screen = 'main';
    root.hidden = false;
    root.innerHTML = `${brand}
      <div class="front-tools">${iconButton('settingsBtn', '설정', '⚙')}</div>
      <div class="front-portraits" aria-hidden="true">
        <img class="portrait-boy" src="${art}student-boy.png" alt="">
        <img class="portrait-girl" src="${art}student-girl.png" alt="">
      </div>
      <div class="front-menu">
        <div class="front-title">
          <h1>교수님,<br>저는 <em>취업할</em> 건데요?</h1>
        </div>
        <nav class="front-menu-buttons" aria-label="메인 메뉴">
          <button type="button" class="front-button front-primary" id="startBtn"><span aria-hidden="true">▶</span> START</button>
          ${menuButton('introCollection', 'ENDING')}
          ${menuButton('recordsBtn', 'RANKING')}
          ${menuButton('introHelp', 'HOW TO PLAY')}
        </nav>
      </div>
      <aside class="front-panel" id="frontPanel" hidden></aside>`;
    bind('startBtn', select);
    bind('introHelp', help);
    bind('introCollection', collection);
    bind('recordsBtn', ranking);
    bindSettings('settingsBtn');
    root.scrollTop = 0;
  }

  function showSelection() {
    root.dataset.screen = 'select';
    root.hidden = false;
    root.innerHTML = `${brand}
      <div class="front-tools">${iconButton('selectSettings', '설정', '⚙')}${iconButton('selectHome', '홈', '⌂')}</div>
      <div class="selection-title">
        <h1 id="selectionTitle" lang="en">SELECT CHARACTER</h1>
      </div>
      <form id="studentForm" class="selection-form">
        <div class="selection-cards" role="radiogroup" aria-labelledby="selectionTitle">
          ${students.map(({id, label}) => `<label class="student-card student-${id}">
            <input type="radio" name="student" value="${id}" ${student === id ? 'checked' : ''}>
            <span class="student-art"><img src="${art}student-${id}.png" alt=""></span>
            <span class="student-label">${label}</span><span class="student-check" aria-hidden="true">✓</span>
          </label>`).join('')}
        </div>
        <button type="submit" class="front-button front-primary" id="confirmStudent"><span aria-hidden="true">▶</span> START</button>
      </form>
      <aside class="front-panel" id="frontPanel" hidden></aside>`;
    const form = get('studentForm');
    form.addEventListener('change', () => { student = form.elements.student.value; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      start(form.elements.student.value);
    });
    bind('selectHome', home);
    bindSettings('selectSettings');
    root.scrollTop = 0;
    form.querySelector(':checked').focus({preventScroll: true, focusVisible: false});
  }

  return {
    showMain, showSelection,
    hide() { root.hidden = true; },
    setBlocked(blocked) { root.inert = blocked; },
  };
}
