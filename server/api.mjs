import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {parseRun} from './scores.mjs';

export function createApi(store, secret, scoreRun) {
  if (!secret || secret.length < 32) throw Error('API_TOKEN must be at least 32 characters');
  const expected = Buffer.from('Bearer ' + secret);
  return createServer({requestTimeout: 10000, headersTimeout: 8000}, async (req, res) => {
    function send(status, body) {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
      res.end(JSON.stringify(body));
    }
    const auth = Buffer.from(req.headers.authorization || '');
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
      return send(401, {error:'UNAUTHORIZED'});
    try {
      const [path, query] = req.url.split('?');
      if (req.method === 'GET' && path === '/api/health') {
        await store.check();
        return send(200, {ok:true});
      }
      if (req.method === 'GET' && path === '/api/rankings') {
        const id = new URLSearchParams(query).get('id');
        if (id !== null && !/^[1-9][0-9]{0,19}$/.test(id)) return send(400, {error:'INVALID_ID'});
        return send(200, await store.ranking(id));
      }
      if (req.method !== 'POST' || path !== '/api/scores') return send(404, {error:'NOT_FOUND'});
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
        return send(415, {error:'JSON_REQUIRED'});
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) return send(413, {error:'TOO_LARGE'});
        chunks.push(chunk);
      }
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { return send(400, {error:'INVALID_JSON'}); }
      const run = parseRun(body);
      if (!run) return send(400, {error:'INVALID_RUN'});
      let result;
      try { result=await scoreRun(run); }
      catch { return send(503,{error:'SCORING_UNAVAILABLE'}); }
      return send(201, await store.insert({...run,...result}));
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') return send(409, {
        error:'NICKNAME_TAKEN', message:'이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.'});
      console.error('API error:', e.code || e.name);
      return send(503, {error:'SERVICE_UNAVAILABLE'});
    }
  });
}
