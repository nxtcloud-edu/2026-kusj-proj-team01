import * as THREE from './vendor/three.module.js';
import {createCharacterVisuals} from './characters.js';
import {createSpringCampus} from './spring-campus.js';
import {createIllustratedCampus} from './illustrated-campus.js';
import {staticCameraHeight, staticComposition} from './static-campus-scenery.js';
import {campusComparisonLink, createHybridCampus, hybridComparisonRandom} from './hybrid-campus.js';
import {createSimpleCampus} from './simple-campus.js';
import {speed, hit, collect, dodge, clamp, HIT_GAP, ITEM_SCORE} from './core.js';
import {getScenario} from './scenarios.js';
// 러닝 규칙(판정·줄 생성·수직 이동)은 runner-rules.js, 장애물 정의는 obstacles.js, 모델은 props.js,
// 자세는 anim.js, 효과는 fx.js, 선택 연동 아이템은 items.js에 있다. 이 파일은 3D 장면과 연결을 맡는다.
import {LANE_WIDTH,LANE_DAMP,REMOVE_Z,SPAWN_Z,ITEM_HEIGHT,PLAYER_Z,SLIDE_DURATION,JUMP_HEIGHT,HIT_WINDOW_FRONT,HIT_WINDOW_BACK,laneToX,moveLane,spawnInterval,spawnProgress,rowSpacing,sweepItem,createRowPlanner,AIR_COIN_BONUS,newVertical,advanceVertical,canJump,startJump,supportHeight,canEnterLane,moverX,wheelDelta} from './runner-rules.js';
import {createObjectPool,createResourceCache} from './pool.js';
import {buildProp,updateProps,propStats} from './props.js';
import {LEGACY_KIND, KIND_DEFS} from './obstacles.js';
import {advancePhase,leanFromVelocity,poseState,playerPose,chasePose,landingSquash,applyPose} from './anim.js';
import {createFx} from './fx.js';
import {createItemTracker,createChoiceObserver,onItemCollected,ITEM_COLOR} from './items.js';
import {loadDefaultCollectible} from './seasonal-collectibles.js';
import {COLLECTIBLE_MODELS, ITEM_WEIGHTS, pickCollectible, collectibleModelTemplate, collectibleModelStatus, loadCollectibleModel} from './collectible-models.js';
import {createItemTestPanel, readItemTest} from './item-test.js';
import {loadObstacleModel, obstacleModelTemplate, obstacleModelStatus, loadBannerTextures, applyObstacleSeason} from './obstacle-models.js';
import {createProfessorTestPanel, readProfessorTest} from './professor-test.js';

// Meshy vehicle assets use -Z as their local forward axis.  A cross-lane
// rightward move therefore faces -X (-PI/2 around Y); leftward faces +X.
const VEHICLE_FORWARD_YAW = -Math.PI / 2;
const vehicleYaw = direction => direction > 0 ? VEHICLE_FORWARD_YAW : -VEHICLE_FORWARD_YAW;

export const runnerKeyActions = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'slide', KeyS: 'slide',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};

// 점프 체공 시간·높이는 runner-rules.js의 JUMP_DURATION(.94초)·JUMP_HEIGHT를 쓴다. 장애물 히트박스와 회피 가능성 검증이 이 값을 전제로 한다.
const MOVER_CHANCE = [0, 0, .25, .35]; // 학년별 좌우로 움직이는 장애물이 나올 확률
const DIVE_SPEED = 22;                 // 공중에서 아래 키: 급강하 속도(m/s)
const DECK_BOOST_SECONDS = 2.2;        // 고가 데크 완주 보상 가속
const START_CLEAR_SECONDS = 3;         // 시작 후 이 시간 동안은 장애물·코인이 플레이어에게 닿지 않는다

export function createRunner(container, {onAction, sfx, toast, pickup}) {
  let lane = 0, laneX = 0, jumpTime = 0, slideTime = 0;
  let worldTime = 0, items = [], spawnTime = 0, shake = 0;
  let vs = newVertical(), deckRun = false;

  // Lightweight, original low-poly campus. All geometry is generated locally.
  const campusQuery=new URLSearchParams(location.search);
  const itemTest = readItemTest(campusQuery);
  const professorTest = readProfessorTest(campusQuery);
  const bannerTest = campusQuery.get('bannerTest') === '1';
  const obstacleTest = campusQuery.get('obstacleTest') === '1';
  const bannerTestSeason = Math.max(1, Math.min(4, Number(campusQuery.get('bannerSeason') || 1)));
  const testPanel = itemTest ? createItemTestPanel(itemTest) : null;
  let professorTestMode = 'run', professorTestDistance = 8, professorTestClock = 0;
  const campusMode=campusQuery.get('campus') ?? 'simple';
  const simpleBackground=campusQuery.get('simpleBackground');
  const previewSeason=simpleBackground==='autumn'?3:['summer','summer-far','summer-layered','summer-shared'].includes(simpleBackground)?2:null;
  const isSimple=campusMode==='simple';
  const isHybrid=campusMode==='hybrid'||isSimple;
  const rowRandom=hybridComparisonRandom(campusQuery);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:isHybrid,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x79c5df);container.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x79c5df);scene.fog=new THREE.Fog(0x8ecedc,42,150);
  const camera=new THREE.PerspectiveCamera(59,innerWidth/innerHeight,.1,240);camera.position.set(0,6.1,12.6);camera.lookAt(0,1,-15);
  scene.add(new THREE.HemisphereLight(0xf0fbff,0x42645b,2.1));const sun=new THREE.DirectionalLight(0xffe7b3,3.1);sun.position.set(-20,35,15);scene.add(sun);
  const hybrid=isSimple?createSimpleCampus(container,camera,campusQuery):isHybrid?createHybridCampus(container,camera,campusQuery):null;
  if(hybrid){
    renderer.domElement.dataset.hybrid='gameplay';
    renderer.domElement.style.position='relative';
    renderer.setClearColor(0,0);
    scene.background=null;
    scene.fog=null;
    sun.color.setHex(0xffefe7);
    sun.intensity=2.7;
  }else if(campusQuery.get('debug')==='1'&&(campusMode==='3d'||!campusMode)){
    const compare=campusComparisonLink('Hybrid ↗','hybrid');
    compare.style.cssText+=';position:fixed;z-index:7;bottom:84px;right:12px;background:#102837;padding:7px;font:12px monospace';
    document.body.append(compare);
  }
  const boxGeometry=new THREE.BoxGeometry(1,1,1),sphereGeometry=new THREE.SphereGeometry(1,12,8),cylinderGeometry=new THREE.CylinderGeometry(1,1,1,10),coneGeometry=new THREE.ConeGeometry(1,1,8);
  const mats={};function mat(color){return mats[color]||(mats[color]=new THREE.MeshStandardMaterial({color,roughness:.8}));}
  function mesh(g,parent,x,y,z,sx,sy,sz,color){const o=new THREE.Mesh(g,typeof color==='object'?color:mat(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
  function box(parent,x,y,z,w,h,d,c){return mesh(boxGeometry,parent,x,y,z,w,h,d,c);}
  function sphere(parent,x,y,z,w,h,d,c){return mesh(sphereGeometry,parent,x,y,z,w,h,d,c);}
  function cyl(parent,x,y,z,r,h,c){return mesh(cylinderGeometry,parent,x,y,z,r,h,r,c);}
  function textTexture(text,bg='#163c45',fg='#fff4cf'){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=fg;ctx.font='bold 58px "Malgun Gothic", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;}
  // 간판 지오메트리·재질(텍스처 포함)은 크기·문구별로 한 번만 만들어 공유한다. dispose하지 않는다.
  const signGeometries=createResourceCache(),signMaterials=createResourceCache();
  function sign(parent,text,x,y,z,w=5,h=1,bg){const m=new THREE.Mesh(signGeometries.get(`${w}x${h}`,()=>new THREE.PlaneGeometry(w,h)),signMaterials.get(`${text}|${bg}`,()=>new THREE.MeshBasicMaterial({map:textTexture(text,bg),side:THREE.DoubleSide})));m.position.set(x,y,z);parent.add(m);return m;}
  const legacyCampus=new THREE.Group();if(!hybrid)scene.add(legacyCampus);
  const composition=staticComposition(campusQuery);
  const springCampus=isHybrid||campusMode==='legacy'?null:campusMode==='2.5d'?createIllustratedCampus(scene,camera):createSpringCampus(scene);
  const roadMarks=new THREE.Group(),scenery=new THREE.Group(),sections=[];
  if(!hybrid){
  box(legacyCampus,0,-.24,-82,12,.4,220,0x546a77);box(legacyCampus,-9,-.2,-82,5.8,.45,220,0xdac8a3);box(legacyCampus,9,-.2,-82,5.8,.45,220,0xdac8a3);
  for(const x of[-4.1,4.1])box(legacyCampus,x,.01,-82,.12,.05,220,0xffd45b);
  for(const x of[-1.37,1.37])box(legacyCampus,x,.005,-82,.05,.04,220,0x8da7ac);
  legacyCampus.add(roadMarks);for(let j=0;j<39;j++){for(const x of[-1.37,1.37])box(roadMarks,x,.035,-j*5,.07,.02,2,0xe6ece2);for(const x of[-4.5,4.5])box(roadMarks,x,.05,-j*5,.5,.13,2.7,j%2?0xf4d769:0xf2efe2);}
  legacyCampus.add(scenery);
  }
  const buildingColors=[0xd87655,0xe4b466,0x76a299,0x7597b6,0xc1a27b,0xc77867];
  // 학년별로 색이 바뀌는 나뭇잎 재질 (봄 벚꽃 -> 여름 신록 -> 가을 단풍 -> 겨울 눈)
  const leafA=new THREE.MeshStandardMaterial({color:0xf2a7c3,roughness:.8}),leafB=new THREE.MeshStandardMaterial({color:0xf7c6d8,roughness:.8}),pineLeaf=new THREE.MeshStandardMaterial({color:0x3d7b64,roughness:.8});
  function tree(parent,x,z,pine=false){cyl(parent,x,1.4,z,.16,2.8,0x72523c);if(pine){for(let k=0;k<3;k++)mesh(coneGeometry,parent,x,2.8+k*.8,z,1.5-k*.3,2.2,1.5-k*.3,pineLeaf);}else{sphere(parent,x,3.5,z,1.45,1.7,1.45,leafA);sphere(parent,x+.7,3.4,z+.2,1,1.25,1.1,leafB);}}
  function lamp(parent,x,z){cyl(parent,x,2.3,z,.055,4.6,0x213e46);box(parent,x,4.75,z,.4,.42,.4,0xffedb5);box(parent,x,5,z,.6,.1,.6,0x294a4e);}
  if(!hybrid){
  for(let i=0;i<11;i++){const section=new THREE.Group();section.position.z=-i*20;sections.push(section);scenery.add(section);for(const side of[-1,1]){const x=side*11.6,h=8+(i*7%6);box(section,x,h/2,-8,8,h,17,buildingColors[(i+(side>0?2:0))%buildingColors.length]);box(section,x,h+.2,-8,8.4,.4,17.5,0xf1d9aa);box(section,side*7.5,1.45,-7,.17,2.9,2,0x1f414b);for(let f=0;f<Math.floor(h/2.5);f++)for(let w=0;w<4;w++){box(section,side*7.54,2.5+f*2.5,-2.5-w*3.9,.16,1.4,1.4,0xf7df94);box(section,side*7.43,2.5+f*2.5,-2.5-w*3.9,.18,1.5,.06,0xe6c397);}
   tree(section,side*5.7,-15,i%3===0);lamp(section,side*4.95,-4);if(i%3===0){box(section,side*5.8,.45,-9,.8,.9,2.3,0x54725d);box(section,side*5.8,.95,-9,1,.15,2.5,0x97714d);}}
   if(i%4===1){box(section,-4.8,3.2,-18,.13,6.4,.13,0x294f53);box(section,4.8,3.2,-18,.13,6.4,.13,0x294f53);box(section,0,6.35,-18,9.7,.17,.17,0x294f53);sign(section,['도전하는 청춘','졸업을 향해!','CAMPUS LIFE'][i%3],0,5.6,-18,7.4,1.2);}
  }
  // Skyline, clouds and distant university clock tower.
  box(legacyCampus,0,10,-165,13,20,12,0xd2bd8c);box(legacyCampus,0,23,-165,7,7,7,0xc5aa76);mesh(coneGeometry,legacyCampus,0,29,-165,6,6,6,0x3f7377);sphere(legacyCampus,0,23,-161.4,1.8,1.8,.06,0xfff4cd);box(legacyCampus,0,23.6,-161.25,.12,1.3,.08,0x274856);box(legacyCampus,.5,23,-161.25,1,.12,.08,0x274856);
  for(let i=0;i<12;i++){sphere(legacyCampus,(i%2?-1:1)*(18+i*4),20+(i%4)*3,-25-i*13,5+i%3,1.2,2.8,0xe5f5ef);}
  }
  function character(prof=false){const g=new THREE.Group();const skin=0xf1be91,shirt=prof?0xc19b6f:0xf1e7cf,pants=prof?0x263f49:0x255e78;
   const hips=new THREE.Group();g.add(hips);const body=box(hips,0,1.48,0,.65,.78,.37,shirt);const neck=cyl(hips,0,1.99,0,.12,.19,skin);sphere(hips,0,2.23,0,.29,.34,.27,skin);sphere(hips,0,2.43,-.01,.31,.17,.29,prof?0x4e5150:0x34414b);if(!prof){sphere(hips,0,2.45,0,.33,.2,.3,0xe8dec7);box(hips,0,2.38,-.26,.4,.07,.22,0xf5eee1);box(hips,0,1.5,.28,.52,.61,.25,0x2a8c9a);box(hips,0,1.4,.44,.4,.22,.1,0xf7b74f);box(hips,0,1.64,.43,.25,.14,.08,0xf1d775);for(const x of[-.23,.23])box(hips,x,1.5,.17,.06,.74,.06,0xd6b95d);}else{box(hips,0,1.65,.2,.12,.3,.1,0x733d3a);box(hips,0,1.36,.22,.18,.37,.1,0xede5cf);box(hips,0,2.27,-.265,.5,.065,.05,0x222f39);}
   const arms=[],legs=[];for(const side of[-1,1]){const a=new THREE.Group();a.position.set(side*.43,1.75,0);hips.add(a);box(a,0,-.23,0,.22,.5,.23,shirt);box(a,0,-.53,-.08,.17,.27,.18,skin);arms.push(a);const l=new THREE.Group();l.position.set(side*.19,1.08,0);hips.add(l);box(l,0,-.33,0,.24,.65,.27,pants);box(l,0,-.76,0,.22,.3,.24,pants);box(l,0,-.91,-.10,.27,.16,.45,prof?0x303a3f:0xe89248);box(l,0,-1.01,-.1,.28,.04,.46,0xe8e8d9);legs.push(l);}
   const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0x162e3c,transparent:true,opacity:.23,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;scene.add(shadow);
   scene.add(g);return {g,hips,arms,legs,shadow};}
  const player=character(),professor=character(true);player.g.position.set(0,0,4);professor.g.position.set(-.9,0,7.2);
  const characters=createCharacterVisuals(player,professor,{professorTest: professorTest?.enabled});
  const professorPanel = professorTest ? createProfessorTestPanel({
    setMode: mode => { professorTestMode = mode; professorTestClock = 0; },
    setDistance: distance => { professorTestDistance = distance; },
    setGender: gender => characters.setTeacherGender(gender),
    reset: () => { reset(); },
  }) : null;
  // 자세 계산은 anim.js, 파티클·속도선·잔상은 fx.js.
  const fx=createFx(scene),fxState={};
  let pursuit = 0;
  let runPhase=0,profPhase=0,landT=0,hitLunge=0,profZ=6,catchT=0;
  const baseSpeedOf=year=>speed({year,fatigue:0,slow:0,boost:0});

  // ---- 아이템(코인·장애물·특수 구간) ----
  const legacyCollectibles = campusQuery.get('collectible') === 'legacy';
  if (itemTest) itemTest.ids.forEach(loadCollectibleModel);
  else if (!legacyCollectibles) loadDefaultCollectible();
  const readyKey = (id, fallback) => collectibleModelTemplate(id) ? id : fallback;
  const defaultCollectible = () => legacyCollectibles ? 'coin' : readyKey('star-point', 'coin');
  const choiceKey = (group, modelId) => legacyCollectibles ? `item_${group}` : readyKey(modelId, `item_${group}`);
  let testRowZ = 0, testRowIndex = 0;

  // 외형별로 풀을 공유한다. 모델 복제본은 원본의 지오메트리와 재질을 재사용한다.
  const coinGeo=new THREE.TorusGeometry(.29,.09,6,12);const coinMat=new THREE.MeshStandardMaterial({color:0xffda55,metalness:.45,roughness:.28});
  function buildItemGroup(key){const model=collectibleModelTemplate(key)||obstacleModelTemplate(key);if(model){const g=model.clone();g.userData.fallback=false;return g;}if(key==='banner'){const g=new THREE.Group();g.userData.poolKey=key;g.userData.fallback=true;return g;}if(['bike','scooter','cart','bookpile'].includes(key)){const g=new THREE.Group();g.userData.poolKey=key;g.userData.fallback=true;return g;}if(key!=='coin')return buildProp(key);const g=new THREE.Group();g.userData.poolKey=key;const ring=new THREE.Mesh(coinGeo,coinMat);ring.position.y=1.1;g.add(ring);const star=box(g,0,1.1,0,.25,.25,.08,0xffec8d);star.rotation.z=Math.PI/4;return g;}
  // 같은 종류의 아이템 그룹을 재사용한다. 지오메트리·재질은 모듈 전체에서 공유하므로 반납 시 dispose하지 않는다.
  const itemPool=createObjectPool({create:buildItemGroup,maxFree:48,reset:g=>{g.visible=true;g.position.set(0,0,0);g.rotation.set(0,0,0);if(g.userData.wheels)for(const w of g.userData.wheels)w.rotation.set(0,0,0);}});
  // opts: { baseY(놓인 높이), air(공중 코인), move(가로 이동), item(선택 연동 아이템) }.
  // 'mover'는 기존 팀의 좌우로 움직이는 장애물(책 더미 모양)이다.
  function spawnItem(type,l,z,kind,opts={}){
    const modelId = type === 'coin' ? opts.testId || pickCollectible(opts.item) : undefined;
    const key = type === 'coin'
      ? opts.testId ? readyKey(modelId, 'coin') : opts.item ? choiceKey(opts.item, modelId) : defaultCollectible()
      : kind || LEGACY_KIND[type];
    const g=itemPool.acquire(key);const baseY=opts.baseY||0;g.position.set(laneToX(opts.visualLane ?? l),baseY,z);const it={type,kind:type==='coin'?undefined:key,lane:l,g,done:false,height:ITEM_HEIGHT[type],baseY,air:!!opts.air,removeZ:REMOVE_Z};if(opts.occupiedLanes)it.occupiedLanes=[...opts.occupiedLanes];if(opts.move){it.move=opts.move;g.position.x=moverX(it.move,laneToX(l),z);it.move.lastDirection=0;}if(opts.item)it.item=opts.item;
    if (modelId) it.modelId = modelId;
    if (opts.testId) it.testId = opts.testId;
    scene.add(g);items.push(it);return g;
  }
  const deckList=()=>[];
  function releaseItem(it){scene.remove(it.g);itemPool.release(it.g);}
  function clearItems(){for(const it of items)releaseItem(it);items=[];}
  const rowPlanner=createRowPlanner(rowRandom,{features:false});

  // ---- 선택 연동 아이템(items.js) ----
  // game.js는 선택 결과를 러너에 알리지 않으므로, 선택 화면의 시나리오와 선택 기록(state.history)으로 고른 선택지를 찾는다(items.js createChoiceObserver).
  const itemTracker=createItemTracker(),choiceObserver=createChoiceObserver(getScenario);
  function observeChoice(state){
    const choice=choiceObserver.observe(state);
    if (!choice) return;
    const id=itemTracker.onChoice(choice,state.elapsed);
    if (id && !legacyCollectibles) Object.keys(ITEM_WEIGHTS[id]).forEach(loadCollectibleModel);
  }
  // 선택이 바뀌거나 효과 시간이 끝나면, 이미 깔린 미획득 코인도 같은 위치·높이 그대로 새 외형으로 바꾼다(판정·획득 여부·배치는 변하지 않는다).
  function replaceVisual(it, key) {
    if (it.g.userData.poolKey === key && !it.g.userData.fallback) return;
    const old = it.g, g = itemPool.acquire(key);
    g.position.copy(old.position);
    g.rotation.copy(old.rotation);
    scene.add(g);
    releaseItem({g:old});
    it.g=g;
  }
  for (const obstacleId of ['bookpile', 'banner', 'bike', 'scooter', 'cart']) loadObstacleModel(obstacleId).then(() => {
    for (const it of items) if (!it.done && it.kind === obstacleId) replaceVisual(it, obstacleId);
  });
  loadBannerTextures().catch(error => console.warn('Seasonal banner textures unavailable; GLB fallback retained', error));

  function syncItems(state) {
    if (itemTest) {
      for (const it of items) if (!it.done) replaceVisual(it, readyKey(it.testId, 'coin'));
      return;
    }
    const id = itemTracker.current(state.elapsed);
    const base = defaultCollectible();
    for (const it of items) {
      if (it.type !== 'coin' || it.done) continue;
      // 분류가 바뀔 때만 다시 뽑는다. 비동기 로딩 중에도 획득 ID는 고정한다.
      if ((it.item ?? null) !== id) {
        it.modelId = pickCollectible(id);
        if (id) it.item = id;
        else delete it.item;
      }
      replaceVisual(it, id ? choiceKey(id, it.modelId) : base);
    }
    for (const it of items) if (!it.done && it.kind === 'banner') applyObstacleSeason(it.g, bannerTest ? bannerTestSeason : state.year);
  }

  function fillTestRows() {
    while (testRowZ >= -63) {
      // Rotate shorter category rows so an item can be seen in each lane over time.
      const offset = itemTest.ids.length % 3 === 0 ? testRowIndex % 3 : 0;
      for (let column = 0; column < 3; column++) {
        const testId = itemTest.ids[(testRowIndex * 3 + column) % itemTest.ids.length];
        spawnItem('coin', (column + offset) % 3 - 1, testRowZ, undefined, {testId});
      }
      testRowIndex++;
      testRowZ -= 11;
    }
  }

  function spawnPlan(plan,state){
    const itemId=itemTracker.current(state.elapsed);if(itemId)for(const p of [...plan,...(plan.extras||[])])if(p.type==='coin')p.item=itemId;   // 마지막 선택에 맞는 아이템으로 지상·공중·데크 코인을 모두 바꾼다(판정은 코인과 같다)
    for(const p of plan)spawnItem(p.type,p.lane,p.z,p.kind,p);for(const p of plan.extras||[])spawnItem(p.type,p.lane,p.z,p.kind,p);}
  // 한 줄을 만든다. 반환값이 true이면 팀의 좌우 이동 장애물(mover) 한 줄이라 다음 줄 간격을 조금 더 둔다.
  function spawnRow(state){
    // 기존 팀 기능: 3·4학년에는 좌우로 움직이는 장애물 한 줄이 나온다. 갈림길 구간과 데크·점프대 근처에서는 나오지 않는다.
    spawnPlan(rowPlanner.next(state.year),state);
    return false;
  }

  // 학년별 배경: 1 봄(벚꽃) -> 2 여름 -> 3 가을 -> 4 겨울(눈)
  const seasons=[
    {sky:0x79c5df,fog:0x8ecedc,a:0xf2a7c3,b:0xf7c6d8,pine:0x3d7b64,fall:0xffc9dc,fallSpeed:1.6,fallOn:.9},
    {sky:0x5fb7ec,fog:0x93d6ee,a:0x3f9a55,b:0x5cbc68,pine:0x2f7a52,fall:0xffffff,fallSpeed:0,fallOn:0},
    {sky:0xeaa66c,fog:0xf0c597,a:0xd9732e,b:0xe8a13c,pine:0x7a6a3a,fall:0xd9732e,fallSpeed:2.2,fallOn:.9},
    {sky:0xa9b9ca,fog:0xc6d2dd,a:0xe8eef2,b:0xffffff,pine:0xdbe7ee,fall:0xffffff,fallSpeed:3,fallOn:1},
  ];
  const skyNow=new THREE.Color(seasons[0].sky),fogNow=new THREE.Color(seasons[0].fog);
  const tmpColor=new THREE.Color();
  const fallCount=220,fallPos=new Float32Array(fallCount*3);
  for(let i=0;i<fallCount;i++){fallPos[i*3]=(Math.random()-.5)*34;fallPos[i*3+1]=Math.random()*16;fallPos[i*3+2]=-55+Math.random()*65;}
  const fallGeo=new THREE.BufferGeometry();fallGeo.setAttribute('position',new THREE.BufferAttribute(fallPos,3));
  const fallMat=new THREE.PointsMaterial({color:0xffc9dc,size:hybrid?.avenueFor(1)? .10 : .28,transparent:true,opacity:.9,depthWrite:false});
  const fallPoints=new THREE.Points(fallGeo,fallMat);fallPoints.frustumCulled=false;scene.add(fallPoints);
  let fallSpeed=1.6;
  function updateSeason(year,dt){
    const s=seasons[clamp(year,1,4)-1],k=1-Math.exp(-2.2*dt);
    skyNow.lerp(tmpColor.set(s.sky),k);fogNow.lerp(tmpColor.set(s.fog),k);scene.background.copy(skyNow);scene.fog.color.copy(fogNow);renderer.setClearColor(skyNow);
    leafA.color.lerp(tmpColor.set(s.a),k);leafB.color.lerp(tmpColor.set(s.b),k);pineLeaf.color.lerp(tmpColor.set(s.pine),k);
    updateFall(s,k,dt);
  }
  function updateFall(s,k,dt){
    fallMat.color.lerp(tmpColor.set(s.fall),k);fallMat.opacity+=(s.fallOn-fallMat.opacity)*k;fallPoints.visible=fallMat.opacity>.03;fallSpeed+=(s.fallSpeed-fallSpeed)*k;
    if(!fallPoints.visible)return;
    for(let i=0;i<fallCount;i++){const j=i*3;fallPos[j+1]-=fallSpeed*dt*(.6+(i%5)*.15);fallPos[j]+=Math.sin(worldTime*.02+i)*dt*.6;if(fallPos[j+1]<0){fallPos[j+1]=16;fallPos[j]=(Math.random()-.5)*34;}}
    fallGeo.attributes.position.needsUpdate=true;
  }

  // 가속 중 불꽃 이펙트
  const flameCanvas=document.createElement('canvas');flameCanvas.width=flameCanvas.height=64;
  {const c=flameCanvas.getContext('2d'),g=c.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,250,200,1)');g.addColorStop(.35,'rgba(255,170,40,.8)');g.addColorStop(1,'rgba(255,60,0,0)');c.fillStyle=g;c.fillRect(0,0,64,64);}
  const flameTex=new THREE.CanvasTexture(flameCanvas);
  const flames=[];let flameCarry=0;
  for(let i=0;i<70;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:flameTex,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));sp.visible=false;scene.add(sp);flames.push({sp,life:0,max:1,vx:0,vy:0,vz:0});}
  function updateFlames(state,dt,running){
    if(running&&state.boost>0){flameCarry+=dt*110;while(flameCarry>=1){flameCarry--;const f=flames.find(p=>p.life<=0);if(!f)break;f.max=f.life=.35+Math.random()*.3;f.sp.position.set(player.g.position.x+(Math.random()-.5)*.7,player.g.position.y+.15+Math.random()*.7,4.5+Math.random()*.4);f.vx=(Math.random()-.5)*.8;f.vy=1.2+Math.random()*2;f.vz=7+Math.random()*7;f.sp.material.color.setHex(Math.random()<.5?0xff7a1a:0xffc23a);f.sp.visible=true;}}
    for(const f of flames){if(f.life<=0)continue;f.life-=dt;if(f.life<=0){f.sp.visible=false;continue;}const t=f.life/f.max;f.sp.position.x+=f.vx*dt;f.sp.position.y+=f.vy*dt;f.sp.position.z+=f.vz*dt;f.sp.material.opacity=t;f.sp.scale.setScalar(.25+t*.75);}
  }

  // 재시작: 아이템·줄 생성기·수직 상태·연출·갈림길·선택 아이템을 모두 처음 상태로 되돌린다.
  function reset(){springCampus?.reset();hybrid?.reset();characters.reset();player.g.position.z=PLAYER_Z;professor.g.position.set(-.9,0,6);clearItems();rowPlanner.reset();lane=0;laneX=0;jumpTime=0;slideTime=0;shake=0;player.g.position.y=0;vs=newVertical();hitLunge=0;landT=0;profZ=6;catchT=0;pursuit=0;player.g.position.x=0;player.g.rotation.set(0,0,0);player.g.scale.set(1,1,1);professor.g.rotation.set(0,0,0);professor.g.scale.set(1,1,1);fx.reset();camera.zoom=1;itemTracker.reset();choiceObserver.reset();prefillRows();}

  // 시작 화면에 미리 깔아 두는 줄. 고정 배치 대신 평소와 같은 줄 생성기로 무작위 줄을 만든다.
  // 첫 줄은 1학년 기본 속도로 START_CLEAR_SECONDS초 뒤에 플레이어에 닿는 위치부터, 생성 위치(SPAWN_Z)까지 평소 줄 간격으로 놓는다.
  function prefillRows(){
    if (professorTest) { clearItems(); return; }
    if (obstacleTest) {
      clearItems();
      const kinds = ['barricade', 'bookpile', 'banner', 'bike', 'scooter', 'cart'];
      kinds.forEach((kind, index) => {
        const def = KIND_DEFS[kind];
        const occupiedLanes = kind === 'banner' ? [-1, 0, 1] : undefined;
        spawnItem(def.type, kind === 'banner' ? 0 : (index % 3) - 1, -12 - index * 12, kind, occupiedLanes ? {occupiedLanes} : {});
      });
      return;
    }
    if (bannerTest) {
      clearItems();
      const occupiedLanes = [-1, 0, 1];
      spawnItem('gate', 0, -10, 'banner', {occupiedLanes});
      return;
    }
    if (itemTest) {
      testRowZ = -7;
      testRowIndex = 0;
      fillTestRows();
      return;
    }
    const start={year:1,elapsed:0,mode:'running'},spacing=rowSpacing(1);
    let z=PLAYER_Z-START_CLEAR_SECONDS*baseSpeedOf(1);
    for(;z>=SPAWN_Z;z-=spacing){const from=items.length;spawnRow(start);for(let i=from;i<items.length;i++)items[i].g.position.z+=z-SPAWN_Z;}
    // 마지막으로 깐 줄과 다음에 생성될 줄 사이도 같은 간격이 되도록 스폰 타이머를 맞춘다(타이머 단위는 기본 속도 기준 초).
    // 루프가 끝난 z는 다음 줄이 놓일 자리다. 그 자리가 SPAWN_Z까지 오는 데 걸리는 시간.
    spawnTime=(SPAWN_Z-z)/baseSpeedOf(1);
  }

  // 레인 이동은 높은 지면(데크 옆면)으로는 막히고, 점프·슬라이딩은 지면에 붙어 있을 때만 가능하다.
  // 공중에서 아래 키를 누르면 바로 급강하한다(기존 팀 기능). 낙하는 advanceVertical의 중력 낙하로 이어져 데크 위에서도 정상 착지한다.
  function act(a){
    if(a==='left'||a==='right'){const target=moveLane(lane,a==='left'?-1:1);if(target!==lane){if(canEnterLane(target,vs.y,PLAYER_Z,deckList()))lane=target;else shake=Math.max(shake,.1);}}
    if(a==='jump'||a==='slide'){const sup=supportHeight(laneX,PLAYER_Z,deckList());
      if(!canJump(vs,sup)){if(a==='slide'&&vs.y-sup>.3&&vs.fallV<DIVE_SPEED){vs={...vs,jumpTime:0,base:vs.y,fallV:DIVE_SPEED};jumpTime=0;}return;}
      if(a==='jump'){vs=startJump(vs);slideTime=0;jumpTime=vs.jumpTime;sfx('jump');}else slideTime=SLIDE_DURATION;}}

  // 한 프레임 진행. 반환값 true = 추격 거리 0(붙잡힘). game.js가 finish(true)를 호출한다.
  function step(state,dt){
    if (professorTest) return false;
    syncItems(state);
    const runSpeed=speed(state);
    worldTime+=dt*runSpeed;
    if (!itemTest && !bannerTest && !obstacleTest) {
      spawnTime-=spawnProgress(dt,runSpeed,state.year);
      if(spawnTime<=0){const lone=spawnRow(state);spawnTime=spawnInterval(state.year)+(lone?.45:0);}
    }
    const laneXNext=THREE.MathUtils.damp(laneX,laneToX(lane),LANE_DAMP,dt);
    // 1) 아이템 이동 (코인 회전, 자전거·카트의 가로 이동과 바퀴 회전, 팀의 mover 좌우 이동)
    for(const it of items){it.zPrev=it.g.position.z;it.g.position.z+=runSpeed*dt;if(it.type==='coin'){if(!itemTest)it.g.rotation.y+=dt*3.5;it.g.position.y=(it.baseY||0)+Math.sin(worldTime*.07+it.g.position.z)*.08;}
      if(it.type==='mover'){it.t+=dt*2.3;it.g.position.x=Math.sin(it.t)*LANE_WIDTH;}
      if(it.move){const nx=moverX(it.move,laneToX(it.lane),it.g.position.z),dx=nx-it.g.position.x;it.g.position.x=nx;const direction=Math.sign(dx);if(direction&&direction!==it.move.lastDirection){it.move.lastDirection=direction;it.g.rotation.y=vehicleYaw(direction);}const wheels=it.g.userData.wheels;if(wheels&&dx)for(const w of wheels)w.rotation.z+=wheelDelta(dx,it.move.wheelR);}}
    // 2) 수직 이동: 데크 높이를 따라 오르내리고, 점프·낙하·착지를 처리한다
    const support=0,y0=vs.y,jt0=jumpTime,st0=slideTime;
    vs=advanceVertical(vs,dt,support);jumpTime=vs.jumpTime;slideTime=Math.max(0,slideTime-dt);player.g.position.y=vs.y;
    if(y0>support+.25&&vs.y<=support+.02){landT=1;fx.landBurst(laneXNext,vs.y,PLAYER_Z,runSpeed,vs.jumpPeak>3?1.6:1);}   // 착지 먼지와 몸 찌그러짐
    if(vs.jumpPeak>JUMP_HEIGHT+.1&&jt0>0&&jumpTime===0)shake=Math.max(shake,.12);   // 점프대 착지 충격
    const onDeck=false;
    if(onDeck)deckRun=true;
    else if(deckRun){const d=decks.find(k=>Math.abs(laneXNext-laneToX(k.lane))<DECK.halfWidth+.4);   // 데크 옆으로 벗어나면 보상 없음, 끝까지 내려오면 보상
      if(!d)deckRun=false;else if(d.z+DECK.length/2-PLAYER_Z>=DECK.length){deckRun=false;state.boost=Math.max(state.boost,DECK_BOOST_SECONDS);state.score+=300;toast('고가 완주! 가속 + 300점');sfx('success');}}
    // 3) 판정 (프레임 시작·끝의 실제 발 높이를 보간해 사용)
    const motion={laneX0:laneX,laneX1:laneXNext,jumpTime:jt0,slideTime:st0,dt,y0,y1:vs.y};
    for(const it of items){if(it.type==='deck')continue;
      if(it.type==='mover'){   // 기존 팀 규칙: 지나가는 순간 같은 위치에 있으면 충돌, 아니면 회피
        if(!it.done&&it.zPrev<=HIT_WINDOW_FRONT&&it.g.position.z>=HIT_WINDOW_BACK){it.done=true;if(Math.abs(laneXNext-it.g.position.x)<1.2){if(hit(state)){shake=.35;hitLunge=1;characters.impact();fx.hitBurst(player.g.position.x,vs.y,PLAYER_Z,runSpeed);sfx('hit');toast(`충돌! 교수님이 ${HIT_GAP}m 가까워졌습니다.`);}}else dodge(state);}
        continue;}
      const swept=sweepItem(it,it.zPrev,it.g.position.z,motion),result=swept.outcome;
      if (itemTest) {
        if (result === 'collect') it.g.visible = false;
        continue;
      }
      if(result==='collect'){
        const changes = collect(state, it.modelId);
        const bonus = it.air ? AIR_COIN_BONUS : 0;
        state.score += bonus;
        sfx('coin');
        it.g.visible=false;
        fx.itemBurst(it.g.position.x,it.g.position.y+1.1,PLAYER_Z,runSpeed,it.item?ITEM_COLOR[it.item]:0xffd45a,it.item?16:10);
        if(it.item)onItemCollected(it.item,state,{modelId:it.modelId});
        pickup?.(state, COLLECTIBLE_MODELS[it.modelId].name, ITEM_SCORE + bonus, changes);
      }
      else if(result==='avoid'){if(swept.threatened)dodge(state);}   // 멀리 떨어진 레인을 그냥 지나간 장애물은 회피 보상이 없다. 연속 회피 가속은 팀의 부스터 게이지 규칙(core.js)을 따른다
      else if(result==='hit'&&hit(state)){shake=.35;hitLunge=1;characters.impact();fx.hitBurst(player.g.position.x,vs.y,PLAYER_Z,runSpeed);sfx('hit');toast(`충돌! 교수님이 ${HIT_GAP}m 가까워졌습니다.`);}
      else if(result==='launch'){vs=padJump(vs,runSpeed);slideTime=0;jumpTime=vs.jumpTime;sfx('jump');shake=Math.max(shake,.1);toast('점프대! 공중 아이템을 모아요');}
    }
    for(let i=items.length-1;i>=0;i--)if(items[i].g.position.z>(items[i].removeZ||REMOVE_Z)){releaseItem(items[i]);items.splice(i,1);}
    if (itemTest) {
      testRowZ += runSpeed * dt;
      fillTestRows();
      return false;
    }
    return state.gap<=0;
  }

  function beginCatch(){
    catchT=0;
    characters.startCatch(supportHeight(player.g.position.x,PLAYER_Z,deckList()));
  }

  let lastMode='intro',camBase=6.6;
  function render(state,time,dt){
    lastMode=state.mode;observeChoice(state);
    const mode=state.mode,running=mode==='running',intro=mode==='intro';const visualSpeed=professorTest ? 0 : running?speed(state):intro?7:0;const decksNow=deckList();
    const springActive=springCampus?.ready()===true;
    if((hybrid||springActive)&&legacyCampus.parent)legacyCampus.removeFromParent();
    else if(!hybrid&&!springActive&&!legacyCampus.parent)scene.add(legacyCampus);
    springCampus?.activate(springActive);
    if(!hybrid&&!springActive&&visualSpeed){roadMarks.position.z=(roadMarks.position.z+dt*visualSpeed)%5;for(const section of sections){section.position.z+=dt*visualSpeed;if(section.position.z>20)section.position.z-=220;}}
    const gapNow=professorTest?professorTestDistance:intro?16:state.gap,flow=visualSpeed,sr=running?clamp(speed(state)/baseSpeedOf(state.year),.6,1.6):1,closeness=clamp(1-gapNow/14,0,1),reach=clamp(1-gapNow/7,0,1);
    const catching=mode==='ended'&&state.gap<=0;
    const playingCatch=mode==='catching';
    // 거리가 갑자기 변해도 화면 아래쪽을 통해 서서히 진입하고 이탈한다.
    if (running || intro) {
      const target = professorTest ? 1 : 1 - THREE.MathUtils.smoothstep(gapNow, 4.6, 5.6);
      pursuit = THREE.MathUtils.damp(pursuit, target, 5, dt);
    } else if (playingCatch) pursuit = 1;
    const showProfessor = professorTest || (!itemTest && pursuit > .005);
    characters.setPursuit(pursuit);
    professor.shadow.material.opacity = .23 * pursuit;
    professor.g.visible = showProfessor;
    professor.shadow.visible = showProfessor;
    let catchFinished=false;
    if(running||intro){const prevX=laneX;laneX=THREE.MathUtils.damp(laneX,laneToX(lane),LANE_DAMP,dt);player.g.position.x=laneX;
      if (professorTest) {
        professorTestClock += dt;
        player.g.position.y = 0; professor.g.position.set(-.8, 0, PLAYER_Z + professorTestDistance);
        professor.g.rotation.set(0, 0, 0); player.g.rotation.set(0, 0, 0);
        characters.testFrame(professorTestMode, professorTestClock, dt);
      } else {
      // 위상은 속도로 적분해서 가속·감속 때 자세가 튀지 않는다. 좌우 이동 속도로 몸이 기울고, 동작(달리기·점프·낙하·슬라이딩)마다 자세가 달라진다.
      runPhase=advancePhase(runPhase,dt,running?speed(state):26);profPhase=advancePhase(profPhase,dt,(running?baseSpeedOf(state.year):26)*(1+closeness*.3));landT=Math.max(0,landT-dt/.18);
      const supNow=supportHeight(laneX,PLAYER_Z,decksNow),pstate=poseState({jumpTime:vs.jumpTime,jumpDur:vs.jumpDur,jumpPeak:vs.jumpPeak,fallV:vs.fallV,slideTime,y:vs.y,support:supNow});
      const lean=leanFromVelocity(dt>0?(laneX-prevX)/dt:0);
      applyPose(player,playerPose(pstate,runPhase,sr),lean,pstate==='run'?Math.sin(runPhase)*.035:0,landT>0?landingSquash(landT):null);
      // 교수님: 거리가 가까울수록 빠르게 달리고 몸을 숙이며 손을 뻗는다. 충돌하면 덮치듯 다가오고(hitLunge), 가속하면 뒤로 처진다.
      hitLunge=Math.max(0,hitLunge-dt*1.6);applyPose(professor,chasePose(profPhase,closeness,reach,hitLunge),{roll:0,yaw:0},Math.sin(profPhase)*.03);
      professor.g.position.x=THREE.MathUtils.damp(professor.g.position.x,laneX-.8,3,dt);
      const chaseDepth = PLAYER_Z + .35 + Math.min(gapNow, 5) * .75 + (1 - pursuit) * 3.2;
      profZ = THREE.MathUtils.damp(profZ, chaseDepth - hitLunge * .25, 6, dt);
      professor.g.position.z = profZ;
      professor.g.position.y=supportHeight(professor.g.position.x,profZ,decksNow);   // 교수님도 경사로와 데크를 따라 달린다
      characters.running(dt,{ratio:sr,closeness,lean,pose:pstate,slideTime,vertical:vs,landed:landT>0});

      if(running&&vs.jumpTime===0&&vs.y-supNow<.05){
        if(pstate==='run')fx.runDust(laneX,supNow,PLAYER_Z,flow,sr,dt,fxState);
        if(pstate==='slide'&&!characters.slideInterrupted())fx.slideSparks(laneX,supNow,PLAYER_Z,flow,dt,fxState);
      }}
      }
    else if(playingCatch&&characters.catchFrame(dt)){
      catchFinished=characters.catchDone();

    }
    else if(playingCatch){catchT+=dt;catchFinished=catchT>=.9;const k=clamp(catchT/.9,0,1);profPhase=advancePhase(profPhase,dt,18);
      applyPose(professor,chasePose(profPhase,1,1,1),{roll:0,yaw:0},0);profZ=THREE.MathUtils.damp(profZ,4.15,9,dt);professor.g.position.z=profZ;professor.g.position.x=THREE.MathUtils.damp(professor.g.position.x,laneX,8,dt);
      applyPose(player,{armX:[1.4,1.4],armZ:[-.6,.6],legX:[.4,-.2],bob:0,pitch:-k*1.1,scaleX:1,scaleY:1},{roll:0,yaw:0},0);}
    fx.update(dt,{flow,ratio:sr,boost:running&&state.boost>0,player:player.g,show:running});
    const supportNow=supportHeight(player.g.position.x,PLAYER_Z,decksNow);
    player.g.visible=!(state.invulnerable>0&&Math.floor(time/90)%2&&running);player.shadow.position.set(player.g.position.x,supportNow+.03,player.g.position.z);player.shadow.scale.setScalar(Math.max(.25,1-(player.g.position.y-supportNow)*.13));professor.shadow.position.set(professor.g.position.x,professor.g.position.y+.035,professor.g.position.z);
    if(hybrid){
      if(isSimple)updateFall(seasons[(previewSeason??clamp(intro?1:state.year,1,4))-1],1-Math.exp(-2.2*dt),dt);
      else if(hybrid.avenueFor(intro?1:state.year))updateFall(seasons[0],1-Math.exp(-2.2*dt),dt);
      else fallPoints.visible=false;
    }
    else if(springActive){
      springCampus.update(dt*visualSpeed,false);
      springCampus.atmosphere();
      fallPoints.visible=false;
    }else updateSeason(intro?1:state.year,dt);
    updateFlames(state,dt,running);
    shake=Math.max(0,shake-dt);
    if(!isSimple){
      camera.position.x=THREE.MathUtils.damp(camera.position.x,laneX*.13,4,dt)+(shake>0?(Math.random()-.5)*shake*.8:0);camera.fov=THREE.MathUtils.damp(camera.fov,(state.boost>0&&running?67:59)+(running&&vs.y>3?3:0)+(catching||playingCatch?-9:0),3,dt);camera.position.y=THREE.MathUtils.damp(camera.position.y,camBase+.6*vs.y,4,dt);
      camera.zoom=1+(running&&state.gap<6?Math.sin(time*.012)*(1-state.gap/6)*.014:0);
      camera.updateProjectionMatrix();camera.lookAt(laneX*.12,-.6+.5*vs.y,-14);
    }
    hybrid?.render(dt*visualSpeed,null,intro?1:state.year,
      campusQuery.get('debug')==='1'?[player.g.position,professor.g.position,...items.map(item=>item.g.position)]:[]);
    updateProps(time);renderer.render(scene,camera);if(debugTools)debugTools.frame(time);
    testPanel?.(mode, time, items, renderer.info.render.calls);
    if (professorPanel) professorPanel.dataset.state = `${professorTestMode}:${professorTestDistance}`;
    return catchFinished;
  }

  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=w/h;camBase=staticCameraHeight(camera.aspect,composition?.lowCamera);camera.position.y=camBase;camera.position.z=w/h<.8?16:14.4;if(isSimple)camera.lookAt(0,-.6,-14);camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();
  let touchStart = null;
  renderer.domElement.addEventListener('pointerdown', event => {
    touchStart = {x: event.clientX, y: event.clientY};
  });
  renderer.domElement.addEventListener('pointerup', event => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) onAction(dx < 0 ? 'left' : 'right');
    else onAction(dy < 0 ? 'jump' : 'slide');
  });

  // 개발용 성능·히트박스 표시: URL에 ?debug=1이 있을 때만 debug.js를 불러온다.
  let debugTools=null;
  if(!itemTest && campusQuery.get('debug')==='1')import('./debug.js').then(m=>{debugTools=m.createDebugTools({renderer,scene,player,spawnItem,clearItems,forceFeature:name=>rowPlanner.force(name),hooks:{setLane:l=>{lane=l;}},getItems:()=>items,getStats:()=>({items:items.length,mode:lastMode,pool:itemPool.stats(),signTextures:signMaterials.size,signGeometries:signGeometries.size,props:propStats()})});}).catch(e=>console.warn('debug.js를 불러오지 못했습니다.',e));

  function snapshot() {
    return {
      lane, jumpTime, slideTime, y: vs.y,
      characters: characters.snapshot(),
      campus: hybrid?.snapshot() ?? springCampus?.snapshot() ?? {status:'legacy',active:false},
      items: items.map(item => ({type: item.type, kind: item.kind, lane: item.lane, x: item.g.position.x, z: item.g.position.z, done: item.done,
        ...(item.type === 'coin' && {modelId: item.modelId, visual: item.g.userData.poolKey})})),
      ...(itemTest && {itemTest: {
        category: itemTest.category,
        drawCalls: renderer.info.render.calls,
        professorVisible: professor.g.visible,
        rows: testRowIndex,
        models: Object.fromEntries(itemTest.ids.map(id => [id, collectibleModelStatus(id)])),
        items: items.map(it => ({id: it.testId, visual: it.g.userData.poolKey, lane: it.lane,
          x: it.g.position.x, z: it.g.position.z, done: it.done})),
      }}),
    };
  }

  return {reset, act, step, render, snapshot, beginCatch, setStudent: characters.setStudent};
}
