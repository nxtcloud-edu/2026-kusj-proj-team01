import {createHmac, timingSafeEqual} from 'node:crypto';
import {evaluateScore} from './score.mjs';

const reply = (statusCode, data) => ({
  statusCode, headers:{'content-type':'application/json','cache-control':'no-store'},
  body:JSON.stringify(data)
});

export async function handler(event) {
  // 콘솔의 직접 호출은 IAM으로 인증된다. 함수 URL 요청은 항상 HTTP 이벤트로 감싸진다.
  if (event?.action === 'test-score' && !event.requestContext && !event.version)
    return evaluateScore(event.input) ?? {error:'INVALID_RUN'};

  if (event?.requestContext?.http?.method !== 'POST' || event.rawPath !== '/score')
    return reply(404,{error:'NOT_FOUND'});
  const key = process.env.SCORE_SECRET;
  if (!key || key.length < 32) return reply(503,{error:'NOT_CONFIGURED'});
  const {body, headers = {}} = event;
  if (typeof body !== 'string' || event.isBase64Encoded || Buffer.byteLength(body)>1024)
    return reply(400,{error:'INVALID_BODY'});
  const time = headers['x-score-time'];
  const signature = headers['x-score-signature'];
  if (!/^\d{13}$/.test(time) || Math.abs(Date.now()-Number(time)) > 60000 ||
      !/^[a-f0-9]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature,'hex'),createHmac('sha256',key).update(time+'.'+body).digest()))
    return reply(401,{error:'UNAUTHORIZED'});
  let input;
  try { input=JSON.parse(body); } catch { return reply(400,{error:'INVALID_JSON'}); }
  const result=evaluateScore(input);
  return result ? reply(200,result) : reply(400,{error:'INVALID_RUN'});
}
