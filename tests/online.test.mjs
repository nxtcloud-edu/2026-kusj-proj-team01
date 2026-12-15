import assert from 'node:assert/strict';
import {createRankingClient} from '../dist/ranking-api.js';
import {test} from 'node:test';
test('온라인 랭킹 등록·중복 및 5위 밖의 내 기록',async ()=>{
  const run={year:4,caught:false,baseScore:12000,student:'girl',stats:{gpa:3.85,spec:78,money:45,fatigue:12,interest:18},score:22000,result:{id:'big'}};
  const row={id:'10',year:4,nickname:'학생',student:'girl',score:22000,ending:'big'};
  let duplicate=true;
  const api=createRankingClient('https://test.invalid',async(url,opts)=>{
    if(opts.method==='POST'){
      assert.equal(url,'https://test.invalid/api/scores');
      assert.deepEqual(JSON.parse(opts.body),{nickname:'학생',baseScore:12000,year:4,caught:false,student:'girl',stats:run.stats});
      return duplicate ? new Response('',{status:409}) : Response.json(row,{status:201});
    }
    assert.equal(url,'https://test.invalid/api/rankings?id=10');
    return Response.json({top:Array(6).fill(row),latest:row,rank:10});
  });
  await assert.rejects(api.registerOnline(run,'학생'),/NICKNAME_TAKEN/);
  duplicate=false;
  await api.registerOnline(run,'학생');
  const result=await api.getRanking();
  assert.equal(result.top.length,5);
  assert.equal(result.rank,10);
  assert.equal(result.latest.nickname,'학생');
});
