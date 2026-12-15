import {createScorer} from './lambda-client.mjs';
import mysql from 'mysql2/promise';
import {readFileSync} from 'node:fs';
import {createApi} from './api.mjs';
import {scoresStore} from './scores.mjs';

const env = process.env;
for (const key of ['DB_HOST','DB_USER','DB_PASSWORD','DB_NAME','DB_CA','API_TOKEN']) {
  if (!env[key]) throw Error('Missing setting: ' + key);
}
const pool = mysql.createPool({
  host:env.DB_HOST, port:Number(env.DB_PORT || 3306), user:env.DB_USER,
  password:env.DB_PASSWORD, database:env.DB_NAME, charset:'utf8mb4',
  ssl:{ca:readFileSync(env.DB_CA,'utf8'), rejectUnauthorized:true, verifyIdentity:true},
  connectionLimit:3, queueLimit:20, connectTimeout:5000, supportBigNumbers:true
});
const store = scoresStore(pool);
const api = createApi(store, env.API_TOKEN, createScorer(env));
const host = env.API_HOST || '127.0.0.1', port = Number(env.PORT || 3000);
try {
  const [indexes] = await pool.execute(`SELECT INDEX_NAME FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='campusrun_scores' AND NON_UNIQUE=0
    GROUP BY INDEX_NAME HAVING COUNT(*)=1 AND MAX(COLUMN_NAME)='nickname'`);
  if (!indexes.length) throw Object.assign(Error(), {code:'MISSING_UNIQUE_NICKNAME'});
  await store.ranking(null);
  api.listen(port,host,()=>console.log('Campus Run API ready on ' + host + ':' + port));
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>api.close(()=>pool.end()));
} catch (e) {
  console.error('Database startup check failed:', e.code || e.name);
  await pool.end();
  process.exitCode = 1;
}
