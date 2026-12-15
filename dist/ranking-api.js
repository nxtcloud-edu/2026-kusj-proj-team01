import {rankingOrigin} from './ranking-config.js';
import {endingIds} from './tiers.js';

export const online = Boolean(rankingOrigin) &&
  !['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
export const {registerOnline, getRanking} = createRankingClient(rankingOrigin);

export function createRankingClient(originUrl, send = globalThis.fetch) {
  const key = 'campus-run-last-id:' + originUrl;
  const validId = id => typeof id === 'string' && /^[1-9]\d{0,19}$/.test(id);
  let lastId;

  async function request(path, body) {
    const origin = new URL(originUrl);
    if (origin.protocol !== 'https:') throw Error('INVALID_ORIGIN');
    const response = await send(origin.origin + '/api/' + path, {
      credentials:'omit', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000),
      ...(body && {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
    });
    if (response.status === 409) throw Error('NICKNAME_TAKEN');
    if (!response.ok) throw Error('REQUEST_FAILED');
    return response.json();
  }

  async function registerOnline({baseScore, year, caught, student, stats, result, score}, nickname) {
    const saved = await request('scores', {nickname, baseScore, year, caught, student, stats});
    if (!validId(saved.id) || saved.ending !== result.id || saved.score !== score)
      throw Error('RESULT_MISMATCH');
    lastId = saved.id;
    try { localStorage.setItem(key, lastId); } catch { /* 세션 동안 메모리에서 유지 */ }
  }

  async function getRanking() {
    try { lastId ??= localStorage.getItem(key); } catch { /* 저장소 차단 */ }
    const data = await request('rankings' + (validId(lastId) ? '?id=' + lastId : ''));
    function row(entry) {
      const {nickname, year, ending, student, score} = entry;
      if (!Number.isInteger(year) || year < 1 || year > 4 || !endingIds.includes(ending) ||
          !Number.isSafeInteger(score) || typeof nickname !== 'string') throw Error('INVALID_ROW');
      return {nickname, year, ending, student, score, graduated:['big','job','prepare'].includes(ending)};
    }
    const own = data.latest && data.latest.id === lastId && Number.isSafeInteger(data.rank) && data.rank > 0;
    return {top:data.top.slice(0,5).map(row), latest:own ? row(data.latest) : null, rank:own ? data.rank : null};
  }
  return {registerOnline, getRanking};
}
