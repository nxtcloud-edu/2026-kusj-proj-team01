import {handler} from '../lambda/index.mjs';
import {evaluateScore} from '../lambda/score.mjs';
import {createScorer} from './lambda-client.mjs';
const config={SCORE_URL:'https://example.lambda-url.us-east-1.on.aws/',SCORE_SECRET:'b'.repeat(64)};
process.env.SCORE_SECRET=config.SCORE_SECRET;
async function invoke(url,options){
  assert.equal(options.body.includes('nickname'),false);
  const event={version:'2.0',requestContext:{http:{method:options.method}},rawPath:url.pathname,
    headers:options.headers,body:options.body};
  const res=await handler(event);
  return new Response(res.body,{status:res.statusCode});
}
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createApi} from './api.mjs';
import {parseRun, scoresStore} from './scores.mjs';

const run = {nickname:'윤성',baseScore:1200,year:4,student:'boy',caught:false,
  stats:{gpa:3.75,spec:70,money:45.05,fatigue:28,interest:18}};
test('게임 규칙으로 6개 엔딩과 보너스 재계산',()=>{
  for(const [year,caught,gpa,spec,id,bonus] of [
    [1,true,4,100,'phd',0],[3,true,4,100,'master',0],[4,false,3.75,70,'big',10000],
    [4,false,3.5,55,'job',6000],[4,false,3,40,'prepare',3000],[4,false,3,39,'delay',0]]){
    const r=evaluateScore(parseRun({...run,year,caught,stats:{...run.stats,gpa,spec},score:999999,ending:'big'}));
    assert.equal(r.ending,id); assert.equal(r.score,1200+bonus);
  }
});
test('HTTP 등록, 중복 방지, 동점, 상위 5명과 최근 기록',async t=>{
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE campusrun_scores(id INTEGER PRIMARY KEY, nickname TEXT UNIQUE,
    score INTEGER, base_score INTEGER, score_version INTEGER, ending TEXT, student TEXT,
    school_year INTEGER, graduated INTEGER, gpa REAL, spec REAL, money REAL, fatigue REAL, interest REAL)`);
  const store = scoresStore({async execute(sql,params){
    const stmt=db.prepare(sql);
    if(!sql.startsWith('INSERT'))return [stmt.all(...params)];
    try{return [{insertId:stmt.run(...params).lastInsertRowid}];}
    catch(e){if(e.errcode===2067)e.code='ER_DUP_ENTRY';throw e;}
  }});
  const token='a'.repeat(64);
  let offline=true;
  const server=createApi(store,token,createScorer(config,async (...args)=>{
    if(offline)throw Error('offline');
    return invoke(...args);
  }));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();db.close();});
  const url='http://127.0.0.1:'+server.address().port+'/api/';
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const get=async path=>(await fetch(url+path,{headers})).json();
  const submit=data=>fetch(url+'scores',{method:'POST',headers,body:JSON.stringify(data)});
  assert.equal((await fetch(url+'rankings')).status,401);
  assert.deepEqual(await get('health'),{ok:true});
  assert.deepEqual(await get('rankings'),{top:[],latest:null,rank:null});
  for(const bad of [{nickname:'  '},{nickname:'a'.repeat(13)},{year:2},{baseScore:-1},{stats:{}}])
    assert.equal((await submit({...run,...bad})).status,400);
  assert.equal((await submit({...run,nickname:'x'.repeat(5000)})).status,413);
  assert.equal((await submit(run)).status,503);
  assert.equal((await get('rankings')).top.length,0);
  offline=false;
  const both=await Promise.all([submit(run),submit({...run,nickname:' 윤성 '})]);
  assert.deepEqual(both.map(x=>x.status).sort(),[201,409]);
  const dup=await submit({...run,baseScore:50000});
  assert.equal(dup.status,409);assert.equal((await dup.json()).error,'NICKNAME_TAKEN');
  for(let i=0;i<6;i++)assert.equal((await submit({...run,nickname:'학생'+i,baseScore:i===0?1200:1300})).status,201);
  assert.deepEqual({...db.prepare('SELECT * FROM campusrun_scores WHERE id=1').get()},
    {id:1,nickname:'윤성',score:11200,base_score:1200,score_version:4,ending:'big',
     student:'boy',school_year:4,graduated:1,gpa:3.75,spec:70,money:45.05,fatigue:28,interest:18});
  const board=await get('rankings?id=1');
  assert.deepEqual(board.top.map(x=>x.id),['3','4','5','6','7']);
  assert.equal(board.rank,6);assert.equal(board.latest.score,11200);
  assert.equal((await get('rankings?id=2')).rank,7);
  assert.equal((await get('rankings?id=999')).latest,null);
});

test('서명 오류와 변조 결과 차단, 콘솔 직접 테스트', async ()=>{
  const input={year:4,caught:false,gpa:3.85,spec:78,baseScore:12000};
  const result=await handler({action:'test-score',input});
  assert.equal(result.score,22000);
  const wrong=createScorer({...config,SCORE_SECRET:'c'.repeat(64)},invoke);
  await assert.rejects(wrong(input),/401/);
  const forged=createScorer(config,async()=>Response.json({...result,score:10}));
  await assert.rejects(forged(input),/mismatch/);
  const changed=createScorer(config,(url,opts)=>invoke(url,{...opts,body:opts.body+' '}));
  await assert.rejects(changed(input),/401/);
});
