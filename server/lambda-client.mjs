import {createHmac} from 'node:crypto';
import {evaluateScore} from '../lambda/score.mjs';

export function createScorer({SCORE_URL, SCORE_SECRET}, request = fetch) {
  if (!/^https:\/\/[a-z0-9]+\.lambda-url\.us-east-1\.on\.aws\/?$/.test(SCORE_URL) ||
      !SCORE_SECRET || SCORE_SECRET.length < 32)
    throw Error('Check SCORE_URL and SCORE_SECRET in server/.env');
  const url = new URL('/score',SCORE_URL);
  return async ({year,caught,baseScore,gpa,spec}) => {
    const input={year,caught,baseScore,gpa,spec};
    const expected=evaluateScore(input);
    if (!expected) throw Error('Invalid score input');
    const body=JSON.stringify(input);
    const time=String(Date.now());
    const signature=createHmac('sha256',SCORE_SECRET).update(time+'.'+body).digest('hex');
    const response=await request(url,{method:'POST',body,redirect:'error',
      signal:AbortSignal.timeout(6000),
      headers:{'content-type':'application/json','x-score-time':time,'x-score-signature':signature}});
    if (!response.ok) throw Error('Lambda HTTP '+response.status);
    const result=await response.json();
    if (Object.keys(expected).some(k=>result?.[k]!==expected[k])) throw Error('Lambda score mismatch');
    return {score:result.score, ending:result.ending, graduated:result.graduated, scoreVersion:result.scoreVersion};
  };
}
