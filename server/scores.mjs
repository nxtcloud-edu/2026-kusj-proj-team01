import {evaluateScore} from '../lambda/score.mjs';
import {cleanName} from '../dist/result-records.js';

export function parseRun(body) {
  if (!body || typeof body !== 'object') return null;
  const {baseScore, year, student, caught, stats} = body;
  const nickname = cleanName(body.nickname);
  if (!nickname || !['boy','girl'].includes(student) || !stats) return null;
  const {gpa, spec, money, fatigue, interest} = stats;
  const valid = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
  if (!evaluateScore({year,caught,baseScore,gpa,spec}) || !valid(money,9999.99) ||
      !valid(fatigue,100) || !valid(interest,100)) return null;
  return {nickname,baseScore,year,student,caught,gpa,spec,money,fatigue,interest};
}

const fields = `CAST(s.id AS CHAR) AS id, s.nickname, s.score, s.ending,
  s.school_year AS year, s.student`;
const order = 's.score DESC, s.id ASC';
export function scoresStore(db) {
  return {
    async check() { await db.execute('SELECT id FROM campusrun_scores LIMIT 1', []); },
    async insert(run) {
      const {nickname, score, baseScore, scoreVersion, ending, student, year, graduated, gpa, spec, money, fatigue, interest} = run;
      // uq_nickname이 동시 요청까지 차단한다. 기존 기록은 수정하지 않는다.
      const [result] = await db.execute(
        `INSERT INTO campusrun_scores
          (nickname, score, base_score, score_version, ending, student, school_year,
           graduated, gpa, spec, money, fatigue, interest)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [nickname, score, baseScore, scoreVersion, ending, student, year, Number(graduated), gpa, spec, money, fatigue, interest]);
      return {id: String(result.insertId), nickname, score, ending, year, student, graduated};
    },
    async ranking(id) {
      // 한 쿼리로 같은 시점의 상위 5명과 요청한 기록의 순위를 가져온다.
      const [rows] = await db.execute(
        `WITH ranked AS (
          SELECT ${fields}, ROW_NUMBER() OVER (ORDER BY ${order}) AS position
          FROM campusrun_scores s
        ) SELECT * FROM ranked WHERE position <= 5 OR id = ? ORDER BY position`, [id]);
      const entries = rows.map(({position, ...row}) => ({...row, rank: Number(position)}));
      const latest = entries.find(row => row.id === id) ?? null;
      return {top: entries.filter(row => row.rank <= 5), latest, rank: latest?.rank ?? null};
    }
  };
}
