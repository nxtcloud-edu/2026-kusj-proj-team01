const scenes = [
  ['첫 등교', '벚꽃이 흩날리던 3월, 드디어 대학생이 됐다.'],
  ['완벽한 계획', '학점도 챙기고, 인턴도 하고… 4년 뒤엔 꼭 취업하는 거야!'],
  ['첫 전공 수업', '“이 문제를 푼 학생이 자네인가?”'],
  ['뜻밖의 제안', '“마침 우리 연구실에 자리가 하나 비었는데… 석박사 통합, 어때?”'],
  ['도망쳐!', '“으악 교수님, 저는 취업할래요!”'],
];

export function showPrologue(student, finish, replay = false) {
  const dialog = document.createElement('dialog');
  dialog.className = 'prologue';
  dialog.dataset.student = student;
  dialog.setAttribute('aria-label', '프롤로그');
  dialog.innerHTML = `
    <header><strong>CAMPUS RUN</strong> <span>PROLOGUE</span>
      <button type="button" class="story-skip">건너뛰기 »</button>
    </header>
    <div class="story-panels">
      ${['첫 등교', '교수님의 제안', '추격 시작'].map(label =>
        `<div class="story-art" role="img" aria-label="${label}"></div>`).join('')}
    </div>
    <footer>
      <div aria-live="polite"><strong></strong><p></p></div>
      <button type="button" class="story-next"></button>
    </footer>`;
  const next = dialog.querySelector('.story-next');
  const skip = dialog.querySelector('.story-skip');
  const panels = dialog.querySelectorAll('.story-art');
  let index = 0;

  function render() {
    const [title, line] = scenes[index];
    const current = Math.floor(index / 2);
    panels.forEach((panel, i) => {
      panel.classList.toggle('revealed', i <= current);
      panel.classList.toggle('current', i === current);
      panel.setAttribute('aria-hidden', i !== current);
    });
    dialog.querySelector('footer strong').textContent = `${index + 1} / ${scenes.length}　${title}`;
    dialog.querySelector('p').textContent = line;
    next.textContent = index < scenes.length - 1 ? '다음 ▶' : replay ? '홈으로' : '1학년 시작 ▶';
  }

  function close() {
    dialog.close();
    dialog.remove();
    finish();
  }

  function advance() {
    if (++index === scenes.length) close();
    else render();
  }

  skip.onclick = close;
  next.onclick = advance;
  dialog.querySelector('.story-panels').onclick = advance;
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    if (!['Space', 'Enter', 'ArrowRight'].includes(event.code)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.target === skip && event.code !== 'ArrowRight') close();
    else advance();
  };
  document.body.append(dialog);
  render();
  dialog.showModal();
  next.focus();
}
