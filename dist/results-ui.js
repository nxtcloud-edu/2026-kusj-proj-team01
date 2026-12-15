import {endingCategory, endingIds, tierForEnding} from './tiers.js';
import {cleanName, leaderboard, seasons, statFields} from './result-records.js';
import {hudStats} from './ui.js';
import {online, getRanking} from './ranking-api.js';

const number = new Intl.NumberFormat('ko-KR');
const decimal = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const signed = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2, signDisplay: 'exceptZero'});
const campus = year => 'assets/campus-simple/' + seasons[year - 1][1];
const studentArt = student => 'assets/menu/student-' + (student === 'girl' ? 'girl' : 'boy') + '.png';
const endingArt = (id, student) => {
  const gender = student === 'boy' || student === 'male' ? 'male' :
    student === 'girl' || student === 'female' ? 'female' : null;
  return gender && endingIds.includes(id)
    ? `assets/results/endings/${id}-${gender}.png`
    : tierForEnding(id).image;
};
const categoryTitles = {all: '전체 엔딩', career: '취업 관련', research: '연구실', setback: '졸업 유예'};
const categoryIcons = {career: '▣', research: '◇', setback: '△'};
const hallCrest = `<div class="hall-crest" aria-hidden="true">
  <svg viewBox="0 0 100 54" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M40 50C19 45 12 29 13 10m47 40C81 45 88 29 87 10"/>
    <path fill="currentColor" d="M15 19Q5 17 8 8q8 2 7 11m3 10Q7 29 7 21q9 0 11 8m7 10q-11 2-15-5 9-3 15 5m11 9q-11 5-17-1 9-4 17 1M85 19q10-2 7-11-8 2-7 11m-3 10q11 0 11-8-9 0-11 8m-7 10q11 2 15-5-9-3-15 5m-11 9q11 5 17-1-9-4-17 1"/>
  </svg><span>U</span></div>`;
function button(id, label, primary = false) {
  return `<button type="button" id="${id}" class="result-button${primary ? ' result-primary' : ''}">${label}</button>`;
}

function statsList(stats, opening) {
  return `<dl class="report-stats">${statFields.map(([key, label, max]) => {
    // 피로도는 정수로 표시한다. 변화량도 반올림한 값끼리 빼서 표시된 두 숫자와 맞춘다.
    const shown = n => key === 'fatigue' ? Math.round(n) : n;
    const value = shown(stats[key]);
    const units = key === 'money' ? '만원' : ['fatigue', 'interest'].includes(key) ? '%' : '';
    const current = key === 'gpa' ? value.toFixed(2) + ' / 4.50' :
      key === 'money' ? value.toFixed(1) + units : decimal.format(value) + units;
    const change = opening ? value - shown(opening[key]) : 0;
    const favorable = Math.sign(change) * (key === 'fatigue' || key === 'interest' ? -1 : 1);
    return `<div>
      <dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${hudStats.find(stat => stat.key === key).icon}"/></svg> ${label}</dt><dd>${current}</dd>
      ${opening ? `<dd class="report-delta" data-direction="${favorable}">${signed.format(change)}${units}</dd>` : ''}
      <dd class="report-meter"><meter min="0" max="${max}" value="${Math.max(0, Math.min(value, max))}" aria-label="${label}${key === 'money' ? ' · 시각적 기준 80만원' : ''}"></meter></dd>
    </div>`;
  }).join('')}</dl>`;
}

function portrait(student, backdrop, caption) {
  return `<figure class="result-polaroid">
    <div class="result-photo" style="--photo:url('${backdrop}')">${student ? `<img src="${studentArt(student)}" alt="">` : ''}</div>
    ${caption ? `<figcaption>${caption}</figcaption>` : ''}
  </figure>`;
}

function endingPolaroid(id, student, caption) {
  return `<figure class="result-polaroid ending-art-polaroid">
    <div class="result-photo"><img src="${endingArt(id, student)}" alt=""></div>
    <figcaption>${caption}</figcaption>
  </figure>`;
}

function paperHeader(label, title, subtitle) {
  return `<header class="result-header"><div class="result-ribbon"><span aria-hidden="true">✦</span> ${label}</div>
    <h1 id="resultTitle" tabindex="-1">${title}</h1><p>${subtitle}</p></header>`;
}

function statusText(status) {
  return {advance: '진급 성공', graduated: '졸업 성공', deferred: '졸업 유예', caught: '교수님에게 포획'}[status];
}

export function createResultsScreens(root, {home, retry}) {
  let previous;

  function render(screen, theme, background, html, actions, back = home) {
    previous = back;
    root.hidden = false;
    root.dataset.resultScreen = screen;
    root.dataset.theme = theme;
    root.style.setProperty('--result-bg', `url("${background}")`);
    root.innerHTML = `<div class="result-layout">${html}</div>`;
    for (const [id, callback] of Object.entries(actions)) {
      root.querySelector('#' + id).addEventListener('click', callback);
    }
    root.scrollTop = 0;
    root.querySelector('#resultTitle').focus({preventScroll: true});
  }

  function showYear(report, next) {
    const {year, status, student, score, stats, opening} = report;
    const season = seasons[year - 1][0];
    const failed = status === 'caught' || status === 'deferred';
    const message = status === 'advance' ? `${year + 1}학년(${seasons[year][0]})으로 진급합니다.` : {
      graduated: '4학년을 마치고 졸업했습니다.',
      deferred: '4학년 완주! 졸업하려면 학점 2.5 이상이 필요합니다.',
      caught: '교수님에게 잡혀 이번 학년을 완주하지 못했습니다.',
    }[status];
    const summary = status === 'caught' ? '추격 거리가 0이 되어 이번 달리기가 끝났습니다.' :
      status === 'deferred' ? '이번 달리기의 성과와 진로 결과를 확인하세요.' :
      `이번 학년의 선택과 달리기를 마쳤습니다. 학년 시작 이후 달라진 수치를 확인해 보세요.`;
    render('year', failed ? 'setback' : 'year-' + year, campus(year), `
      <article class="result-paper year-paper">
        <div class="result-rings" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        ${paperHeader('학년 결산 리포트', `${year}학년 결산 — <em>${statusText(status)}</em>`, message)}
        <div class="year-report-grid">
          ${portrait(student, campus(year), `${year}학년 · ${season}`)}
          <div class="year-report-content">
            <section class="result-box"><h2>학년 성과</h2><p class="year-score">점수 <b>${number.format(score)}</b></p>
              ${statsList(stats, opening)}</section>
            <section class="result-box result-note"><h2>총평</h2><p>${summary}</p></section>
          </div>
        </div>
        <footer class="result-actions">
          ${button('advanceReport', `<span class="result-label">${status === 'advance' ? '다음 학년으로 ›' : '점수 등록 ›'}</span><small class="result-key" aria-hidden="true">(Enter)</small>`, true)}
        </footer>
      </article>`, {advanceReport: next}, null);
  }

  function showRegistration(run, register) {
    render('registration', 'year-' + run.year, campus(run.year), `
      <article class="result-paper score-entry">
        ${paperHeader('CAMPUS RUN · SCORE', '점수 등록', '닉네임을 등록하면 엔딩이 열려요.')}
        <p class="entry-score">최종 점수 <b>${number.format(run.score)}점</b></p>
        <form novalidate>
          <label for="scoreName">닉네임 <small>1~12자</small></label>
          <input id="scoreName" required maxlength="12" autocomplete="off" placeholder="닉네임을 입력하세요" aria-describedby="entryHint entryError">
          <small id="entryHint">${online ? '전체 랭킹에 공개돼요. 이미 등록된 이름은 사용할 수 없어요.' : '이 브라우저의 명예의 전당에 저장돼요.'}</small>
          <span id="entryError" role="alert"></span>
          <button type="submit" class="result-button result-primary">등록하고 엔딩 보기 ›</button>
        </form>
      </article>`, {}, null);
    const form = root.querySelector('form');
    const input = form.querySelector('input');
    const error = form.querySelector('#entryError');
    input.focus();
    const submit = form.querySelector('button');
    const label = submit.textContent;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!root.contains(form) || submit.disabled) return;
      const name = cleanName(input.value);
      error.textContent = '';
      submit.disabled = input.disabled = true;
      submit.textContent = '등록 중…';
      try {
        if (name && await register(name)) return;
        error.textContent = name ? '브라우저 저장 공간과 권한을 확인해 주세요.' : '공백을 제외한 닉네임을 입력해 주세요.';
      } catch (e) {
        error.textContent = e.message === 'NICKNAME_TAKEN'
          ? '이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.'
          : '등록을 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
      } finally {
        submit.disabled = input.disabled = false;
        submit.textContent = label;
      }
      input.focus();
    });
  }

  function showEnding(result, student, finalReport, back = home) {
    const category = endingCategory(result.id);
    const tier = tierForEnding(result.id);
    const careerSuccess = result.id === 'big' || result.id === 'job';
    const kicker = careerSuccess ? '취업 엔딩' : category === 'research' ? '연구실 엔딩' : '대학생활 엔딩';
    const quote = category === 'research' ? '“분명 취업을 하려고 달려왔는데…”' : tier.line;
    const role = result.id === 'big' ? '대기업' : '중소기업';
    const content = careerSuccess ? `<dl class="ending-placement"><dt>취업처 유형</dt><dd>${role}</dd></dl>` : '';
    render('ending', result.id, endingArt(result.id, student), `
      <article class="ending-scene" data-ending="${result.id}" data-student="${student || ''}">
        <div class="ending-brand"><span aria-hidden="true">U</span> CAMPUS RUN</div>
        <div class="ending-copy">
          ${paperHeader(kicker, tier.title, quote)}
          <section class="result-box ending-note"><h2>엔딩 이야기</h2>${content}<p>${result.text || tier.line}</p></section>
          <footer class="result-actions">${button('endingBack', finalReport ? '메인 화면' : '앨범으로')}
            ${finalReport ? button('endingReport', '최종 결과 보기', true) : ''}</footer>
        </div>
      </article>`, finalReport ? {endingReport: finalReport, endingBack: back} : {endingBack: back}, back);
  }

  function showFinal(run, records) {
    const again = () => showFinal(run, records);
    const tier = tierForEnding(run.result.id);
    const bonus = run.score - run.baseScore;
    const bonusLabel = bonus > 0 ? ` (${tier.title.replace(/ 합격$/, '')} 보너스 +${number.format(bonus)})` : '';
    const status = run.graduated ? '졸업 성공' : run.caught ? '포획 · 졸업하지 못함' : '졸업 유예';
    render('final', 'final', campus(run.year), `
      <article class="result-paper final-paper">
        ${paperHeader('CAMPUS LIFE FINAL REPORT', '대학생활 최종 결과 보고서', `${run.year}학년 · ${status}`)}
        <div class="final-report-grid">
          ${endingPolaroid(run.result.id, run.student, tier.title)}
          <div class="final-report-details">
            <section class="result-box final-summary-card">
              <div class="final-score"><span>최종 점수</span><b>${number.format(run.score)}</b><small>${bonusLabel}</small></div>
              <div class="final-ending"><span>달성 엔딩</span><strong>${tier.title}</strong></div>
            </section>
            <section class="result-box final-stats"><h2>최종 스탯</h2>${statsList(run.stats)}</section>
          </div>
        </div>
        <section class="result-box result-note"><h2>종합 총평</h2><p>${run.result.text}</p></section>
        <footer class="result-actions">
          ${button('finalCollection', '엔딩 컬렉션')}${button('finalRank', '명예의 전당')}
          ${button('finalRetry', '다시 플레이')}${button('finalHome', '메인 화면', true)}
        </footer>
      </article>`, {
        finalCollection: () => showCollection(records, again), finalRank: () => showRanking(records, again),
        finalRetry: retry, finalHome: home,
      });
  }

  function showCollection(records, back = home, filter = 'all') {
    const discovered = new Set(records.endings);
    const ids = endingIds.filter(id => filter === 'all' || endingCategory(id) === filter);
    const filters = Object.entries(categoryTitles);
    const renderAgain = () => showCollection(records, back, filter);
    render('collection', 'album', campus(1), `
      <article class="result-paper album-paper">
        <section class="album-left">
          ${paperHeader('ENDING COLLECTION', '대학생활 추억 앨범', 'CAMPUS RUN')}
          ${portrait(null, campus(1), 'University Life · Memory Album')}
          <div class="album-count"><strong>전체 수집</strong> <b>${discovered.size} / ${endingIds.length} · ${Math.round(discovered.size / endingIds.length * 100)}%</b>
            <meter min="0" max="${endingIds.length}" value="${discovered.size}" aria-label="엔딩 수집률"></meter></div>
          <nav class="album-filters" aria-label="엔딩 분류">${filters.map(([key, label]) => {
            const group = endingIds.filter(id => key === 'all' || endingCategory(id) === key);
            return `<button type="button" id="filter-${key}" aria-pressed="${key === filter}">${label}
              <small>${group.filter(id => discovered.has(id)).length} / ${group.length}</small></button>`;
          }).join('')}</nav>
        </section>
        <section class="album-right" aria-label="엔딩 사진">
          <div class="album-binding" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <h2>엔딩 컬렉션</h2>
          <div class="album-cards">${ids.map(id => {
            if (!discovered.has(id)) return `<div class="album-card album-locked"><div aria-hidden="true">🔒</div><small>${categoryTitles[endingCategory(id)]}</small><strong>${tierForEnding(id).title}</strong></div>`;
            const entry = [...records.scores].reverse().find(score => score.ending === id);
            return `<button type="button" class="album-card" id="album-${id}">
              <figure class="result-polaroid ending-art-polaroid"><div class="result-photo"><img src="${endingArt(id, entry?.student)}" alt=""></div></figure>
              <small>${categoryTitles[endingCategory(id)]}</small>
              <strong><span aria-hidden="true">${categoryIcons[endingCategory(id)]}</span> ${tierForEnding(id).title}</strong>
            </button>`;
          }).join('')}</div>
        </section>
        <footer class="result-actions">${button('archiveBack', '돌아가기', true)}</footer>
      </article>`, {
        archiveBack: back,
        ...Object.fromEntries(filters.map(([key]) => ['filter-' + key, () => {
          showCollection(records, back, key);
          root.querySelector('#filter-' + key).focus({preventScroll: true});
        }])),
        ...Object.fromEntries(ids.filter(id => discovered.has(id)).map(id => ['album-' + id, () => {
          const entry = [...records.scores].reverse().find(score => score.ending === id);
          showEnding({id}, entry?.student, null, renderAgain);
        }])),
      }, back);
  }

  async function showRanking(records, back = home) {
    let board;
    if (online) {
      render('ranking', 'hall', campus(1), `
        <article class="hall-paper">${hallCrest}
        ${paperHeader('CAMPUS RUN · HALL OF FAME', '명예의 전당', '전체 랭킹')}
        <p class="hall-empty" role="status">랭킹을 불러오는 중…</p>
        <footer class="result-actions">${button('archiveBack', '돌아가기', true)}</footer></article>`,
        {archiveBack: back}, back);
      const status = root.querySelector('[role="status"]');
      try { board = await getRanking(); }
      catch {
        if (root.hidden || !root.contains(status)) return;
        status.textContent = '랭킹을 불러오지 못했어요.';
        const footer = root.querySelector('footer');
        footer.insertAdjacentHTML('afterbegin', button('retryRanking', '다시 시도') + button('rankCollection', '엔딩 컬렉션'));
        footer.querySelector('#retryRanking').onclick = () => showRanking(records, back);
        footer.querySelector('#rankCollection').onclick = () => showCollection(records, () => showRanking(records, back));
        return;
      }
      if (root.hidden || !root.contains(status)) return;
    } else board = leaderboard(records);
    const {top: rows, latest, rank} = board;
    const name = row => {
      const label = document.createElement('span');
      label.textContent = cleanName(row.nickname) || '익명';
      return label.innerHTML;
    };
    const ending = row => row.ending ? tierForEnding(row.ending).title : '—';
    render('ranking', 'hall', campus(1), `
      <article class="hall-paper">
        ${hallCrest}
        ${paperHeader('CAMPUS RUN · HALL OF FAME', '명예의 전당', online ? '전체 랭킹 · TOP 5' : '이 브라우저에 저장된 로컬 기록')}
        ${rows.length ? `<p class="hall-meta">${online ? '전체 최고 기록 ' + number.format(rows[0].score) + '점' : '최고 기록 ' + number.format(records.best) + '점 · 완료 ' + number.format(records.runs) + '회'}</p>
        <ol class="hall-podium">${rows.slice(0, 3).map((row, index) => `<li data-place="${index+1}">
          <span class="hall-place">${index === 0 ? '♛ ' : ''}${index+1}위</span>
          <div class="hall-avatar" aria-hidden="true">${row.student ? `<img src="${studentArt(row.student)}" alt="">` : 'U'}</div>
          <b>${name(row)}</b><strong>${number.format(row.score)}</strong><small>${ending(row)}</small>
        </li>`).join('')}</ol>
        <div class="hall-table-wrap"><table class="hall-table"><thead><tr><th scope="col">순위</th><th scope="col">이름</th><th scope="col">점수</th><th scope="col">최종 학년</th><th scope="col">달성 엔딩</th></tr></thead>
          <tbody>${rows.map((row, index) => `<tr><td>${index+1}</td><td>${name(row)}</td><td>${number.format(row.score)}</td>
            <td>${row.year ? row.year + '학년' + (row.graduated ? ' · 졸업' : '') : '—'}</td><td>${ending(row)}</td></tr>`).join('')}</tbody>
        </table></div>
        ${latest ? `<section class="hall-own"><b>내 기록 · ${rank}위</b><span>${name(latest)}</span>
          <strong>${number.format(latest.score)}점</strong><span>${ending(latest)}</span></section>` : ''}` : '<p class="hall-empty">아직 저장된 플레이 기록이 없습니다. 한 판을 마치면 여기에 기록됩니다.</p>'}
        <footer class="result-actions">${button('rankCollection', '엔딩 컬렉션')}${button('archiveBack', '돌아가기', true)}</footer>
      </article>`, {
        rankCollection: () => showCollection(records, () => showRanking(records, back)),
        archiveBack: back,
      }, back);
  }

  return {
    showYear, showRegistration, showEnding, showFinal, showCollection, showRanking,
    visible: () => !root.hidden,
    back: () => previous?.(),
    hide() { root.hidden = true; },
  };
}
