import * as THREE from './vendor/three.module.js';
import {speed, hit, collect, dodge, clamp, HIT_GAP} from './core.js';

export const runnerKeyActions = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'slide', KeyS: 'slide',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};

const JUMP_TIME = .68; // 점프 체공 시간(초). 작을수록 빠르게 뛰고 내려온다.
const MOVER_CHANCE = [0, 0, .25, .35]; // 학년별 좌우로 움직이는 장애물이 나올 확률

export function createRunner(container, {onAction, sfx, toast}) {
  let lane = 0, laneX = 0, jumpTime = 0, slideTime = 0;
  let worldTime = 0, items = [], spawnTime = 0, shake = 0;
  let diving = false, diveY = 0;

  // Lightweight, original low-poly campus. All geometry is generated locally.
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x79c5df);container.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x79c5df);scene.fog=new THREE.Fog(0x8ecedc,42,150);
  const camera=new THREE.PerspectiveCamera(59,innerWidth/innerHeight,.1,240);camera.position.set(0,6.1,12.6);camera.lookAt(0,1,-15);
  scene.add(new THREE.HemisphereLight(0xf0fbff,0x42645b,2.1));const sun=new THREE.DirectionalLight(0xffe7b3,3.1);sun.position.set(-20,35,15);scene.add(sun);
  const boxGeometry=new THREE.BoxGeometry(1,1,1),sphereGeometry=new THREE.SphereGeometry(1,12,8),cylinderGeometry=new THREE.CylinderGeometry(1,1,1,10),coneGeometry=new THREE.ConeGeometry(1,1,8);
  const mats={};function mat(color){return mats[color]||(mats[color]=new THREE.MeshStandardMaterial({color,roughness:.8}));}
  function mesh(g,parent,x,y,z,sx,sy,sz,color){const o=new THREE.Mesh(g,typeof color==='object'?color:mat(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
  function box(parent,x,y,z,w,h,d,c){return mesh(boxGeometry,parent,x,y,z,w,h,d,c);}
  function sphere(parent,x,y,z,w,h,d,c){return mesh(sphereGeometry,parent,x,y,z,w,h,d,c);}
  function cyl(parent,x,y,z,r,h,c){return mesh(cylinderGeometry,parent,x,y,z,r,h,r,c);}
  function textTexture(text,bg='#163c45',fg='#fff4cf'){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=fg;ctx.font='bold 58px "Malgun Gothic", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;}
  function sign(parent,text,x,y,z,w=5,h=1,bg){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:textTexture(text,bg),side:THREE.DoubleSide}));m.position.set(x,y,z);parent.add(m);return m;}
  box(scene,0,-.24,-82,12,.4,220,0x546a77);box(scene,-9,-.2,-82,5.8,.45,220,0xdac8a3);box(scene,9,-.2,-82,5.8,.45,220,0xdac8a3);
  for(const x of[-4.1,4.1])box(scene,x,.01,-82,.12,.05,220,0xffd45b);
  for(const x of[-1.37,1.37])box(scene,x,.005,-82,.05,.04,220,0x8da7ac);
  const roadMarks=new THREE.Group();scene.add(roadMarks);for(let j=0;j<39;j++){for(const x of[-1.37,1.37])box(roadMarks,x,.035,-j*5,.07,.02,2,0xe6ece2);for(const x of[-4.5,4.5])box(roadMarks,x,.05,-j*5,.5,.13,2.7,j%2?0xf4d769:0xf2efe2);}
  const scenery=new THREE.Group();scene.add(scenery);const sections=[];
  const buildingColors=[0xd87655,0xe4b466,0x76a299,0x7597b6,0xc1a27b,0xc77867];
  // 학년별로 색이 바뀌는 나뭇잎 재질 (봄 벚꽃 -> 여름 신록 -> 가을 단풍 -> 겨울 눈)
  const leafA=new THREE.MeshStandardMaterial({color:0xf2a7c3,roughness:.8}),leafB=new THREE.MeshStandardMaterial({color:0xf7c6d8,roughness:.8}),pineLeaf=new THREE.MeshStandardMaterial({color:0x3d7b64,roughness:.8});
  function tree(parent,x,z,pine=false){cyl(parent,x,1.4,z,.16,2.8,0x72523c);if(pine){for(let k=0;k<3;k++)mesh(coneGeometry,parent,x,2.8+k*.8,z,1.5-k*.3,2.2,1.5-k*.3,pineLeaf);}else{sphere(parent,x,3.5,z,1.45,1.7,1.45,leafA);sphere(parent,x+.7,3.4,z+.2,1,1.25,1.1,leafB);}}
  function lamp(parent,x,z){cyl(parent,x,2.3,z,.055,4.6,0x213e46);box(parent,x,4.75,z,.4,.42,.4,0xffedb5);box(parent,x,5,z,.6,.1,.6,0x294a4e);}
  for(let i=0;i<11;i++){const section=new THREE.Group();section.position.z=-i*20;sections.push(section);scenery.add(section);for(const side of[-1,1]){const x=side*11.6,h=8+(i*7%6);box(section,x,h/2,-8,8,h,17,buildingColors[(i+(side>0?2:0))%buildingColors.length]);box(section,x,h+.2,-8,8.4,.4,17.5,0xf1d9aa);box(section,side*7.5,1.45,-7,.17,2.9,2,0x1f414b);for(let f=0;f<Math.floor(h/2.5);f++)for(let w=0;w<4;w++){box(section,side*7.54,2.5+f*2.5,-2.5-w*3.9,.16,1.4,1.4,0xf7df94);box(section,side*7.43,2.5+f*2.5,-2.5-w*3.9,.18,1.5,.06,0xe6c397);}
   tree(section,side*5.7,-15,i%3===0);lamp(section,side*4.95,-4);if(i%3===0){box(section,side*5.8,.45,-9,.8,.9,2.3,0x54725d);box(section,side*5.8,.95,-9,1,.15,2.5,0x97714d);}}
   if(i%4===1){box(section,-4.8,3.2,-18,.13,6.4,.13,0x294f53);box(section,4.8,3.2,-18,.13,6.4,.13,0x294f53);box(section,0,6.35,-18,9.7,.17,.17,0x294f53);sign(section,['도전하는 청춘','졸업을 향해!','CAMPUS LIFE'][i%3],0,5.6,-18,7.4,1.2);}
  }
  // Skyline, clouds and distant university clock tower.
  box(scene,0,10,-165,13,20,12,0xd2bd8c);box(scene,0,23,-165,7,7,7,0xc5aa76);mesh(coneGeometry,scene,0,29,-165,6,6,6,0x3f7377);sphere(scene,0,23,-161.4,1.8,1.8,.06,0xfff4cd);box(scene,0,23.6,-161.25,.12,1.3,.08,0x274856);box(scene,.5,23,-161.25,1,.12,.08,0x274856);
  for(let i=0;i<12;i++){sphere(scene,(i%2?-1:1)*(18+i*4),20+(i%4)*3,-25-i*13,5+i%3,1.2,2.8,0xe5f5ef);}
  function character(prof=false){const g=new THREE.Group();const skin=0xf1be91,shirt=prof?0xc19b6f:0xf1e7cf,pants=prof?0x263f49:0x255e78;
   const hips=new THREE.Group();g.add(hips);const body=box(hips,0,1.48,0,.65,.78,.37,shirt);const neck=cyl(hips,0,1.99,0,.12,.19,skin);sphere(hips,0,2.23,0,.29,.34,.27,skin);sphere(hips,0,2.43,-.01,.31,.17,.29,prof?0x4e5150:0x34414b);if(!prof){sphere(hips,0,2.45,0,.33,.2,.3,0xe8dec7);box(hips,0,2.38,-.26,.4,.07,.22,0xf5eee1);box(hips,0,1.5,.28,.52,.61,.25,0x2a8c9a);box(hips,0,1.4,.44,.4,.22,.1,0xf7b74f);box(hips,0,1.64,.43,.25,.14,.08,0xf1d775);for(const x of[-.23,.23])box(hips,x,1.5,.17,.06,.74,.06,0xd6b95d);}else{box(hips,0,1.65,.2,.12,.3,.1,0x733d3a);box(hips,0,1.36,.22,.18,.37,.1,0xede5cf);box(hips,0,2.27,-.265,.5,.065,.05,0x222f39);}
   const arms=[],legs=[];for(const side of[-1,1]){const a=new THREE.Group();a.position.set(side*.43,1.75,0);hips.add(a);box(a,0,-.23,0,.22,.5,.23,shirt);box(a,0,-.53,-.08,.17,.27,.18,skin);arms.push(a);const l=new THREE.Group();l.position.set(side*.19,1.08,0);hips.add(l);box(l,0,-.33,0,.24,.65,.27,pants);box(l,0,-.76,0,.22,.3,.24,pants);box(l,0,-.91,-.10,.27,.16,.45,prof?0x303a3f:0xe89248);box(l,0,-1.01,-.1,.28,.04,.46,0xe8e8d9);legs.push(l);}
   const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0x162e3c,transparent:true,opacity:.23,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;scene.add(shadow);
   scene.add(g);return {g,hips,arms,legs,shadow};}
  const player=character(),professor=character(true);player.g.position.set(0,0,4);professor.g.position.set(-.9,0,7.2);
  function animateCharacter(c,phase,isSlide=false){c.arms[0].rotation.x=Math.sin(phase)*.85;c.arms[1].rotation.x=-Math.sin(phase)*.85;c.legs[0].rotation.x=-Math.sin(phase)*.95;c.legs[1].rotation.x=Math.sin(phase)*.95;c.hips.position.y=Math.abs(Math.cos(phase))*.07;c.g.rotation.x=isSlide?-.75:.07;c.g.scale.y=isSlide?.48:1;c.g.rotation.z=Math.sin(phase)*.035;}
  const coinGeo=new THREE.TorusGeometry(.29,.09,6,12);const coinMat=new THREE.MeshStandardMaterial({color:0xffda55,metalness:.45,roughness:.28});
  function spawnItem(type,l,z){const g=new THREE.Group();g.position.set(l*2.72,0,z);let height=1;
   if(type==='coin'){const ring=new THREE.Mesh(coinGeo,coinMat);ring.position.y=1.1;g.add(ring);const star=box(g,0,1.1,0,.25,.25,.08,0xffec8d);star.rotation.z=Math.PI/4;}
   else if(type==='barrier'){height=1.05;for(const x of[-.8,.8])box(g,x,.55,0,.13,1.1,.28,0x334c50);box(g,0,.8,0,2.1,.65,.27,0xf1773e);for(let i=0;i<4;i++){const stripe=box(g,-.76+i*.5,.81,.15,.17,.67,.025,0xffe9b2);stripe.rotation.z=-.4;}box(g,0,1.16,0,2.2,.12,.4,0xffd46b);}
   else if(type==='gate'){height=2.6;for(const x of[-1,1])box(g,x,1.6,0,.15,3.2,.3,0x304f56);box(g,0,2.18,0,2.2,1.1,.32,0x2d8b99);sign(g,'진로 상담',0,2.18,.18,2,.63,'#2d8b99');box(g,0,1.6,0,2.2,.12,.4,0xffd36a);}
   else{height=2.75;const colors=[0xb85549,0xf2c264,0x3f8d92,0xd8784c,0x687698];for(let i=0;i<5;i++){box(g,(i%2?1:-1)*.08,.29+i*.51,0,1.6,.47,1.1,colors[i]);box(g,0,.30+i*.51,.56,1.38,.31,.025,0xf0e1b9);}}
   scene.add(g);items.push({type,lane:l,g,done:false,height,t:Math.random()*Math.PI*2});return g;}
  function clearItems(){for(const it of items)scene.remove(it.g);items=[];}
  function spawnRow(year){if(Math.random()<MOVER_CHANCE[year-1]){spawnItem('mover',0,-128);return true;}const obstacleLane=Math.floor(Math.random()*3)-1;const type=['barrier','gate','books'][Math.floor(Math.random()*3)];spawnItem(type,obstacleLane,-128);let free=[-1,0,1].filter(l=>l!==obstacleLane);if(year>=2&&Math.random()<[0,.3,.5,.6][year-1]){const second=free.shift();spawnItem(type==='books'?'barrier':'books',second,-128);}const coinLane=free[Math.floor(Math.random()*free.length)];for(let i=0;i<4;i++)spawnItem('coin',coinLane,-128-i*3.4);return false;}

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
  const fallMat=new THREE.PointsMaterial({color:0xffc9dc,size:.28,transparent:true,opacity:.9,depthWrite:false});
  const fallPoints=new THREE.Points(fallGeo,fallMat);fallPoints.frustumCulled=false;scene.add(fallPoints);
  let fallSpeed=1.6;
  function updateSeason(year,dt){
    const s=seasons[clamp(year,1,4)-1],k=1-Math.exp(-2.2*dt);
    skyNow.lerp(tmpColor.set(s.sky),k);fogNow.lerp(tmpColor.set(s.fog),k);scene.background.copy(skyNow);scene.fog.color.copy(fogNow);renderer.setClearColor(skyNow);
    leafA.color.lerp(tmpColor.set(s.a),k);leafB.color.lerp(tmpColor.set(s.b),k);pineLeaf.color.lerp(tmpColor.set(s.pine),k);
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

  function reset() {
    clearItems();
    lane = 0;
    laneX = 0;
    jumpTime = 0;
    slideTime = 0;
    diving = false;
    diveY = 0;
    spawnTime = .3;
    for (let i = 0; i < 6; i++) spawnItem('coin', 0, -12 - i * 4);
    spawnItem('barrier', 0, -52);
    spawnItem('coin', -1, -53);
    spawnItem('coin', -1, -57);
  }

  function act(action) {
    if (action === 'left') lane = Math.max(-1, lane - 1);
    if (action === 'right') lane = Math.min(1, lane + 1);
    if (action === 'jump' && jumpTime === 0) {
      slideTime = 0;
      jumpTime = JUMP_TIME;
      sfx('jump');
    }
    if (action === 'slide' && jumpTime === 0) slideTime = .95;
    // 공중에서 아래 키: 바로 급강하
    else if (action === 'slide' && !diving) {
      diving = true;
      diveY = jumpTime > 0 ? Math.sin(jumpTime / JUMP_TIME * Math.PI) * 2.55 : 0;
    }
  }

  function step(state, dt) {
    jumpTime=Math.max(0,jumpTime-dt);slideTime=Math.max(0,slideTime-dt);let vy=jumpTime>0?Math.sin(jumpTime/JUMP_TIME*Math.PI)*2.55:0;if(diving){jumpTime=Math.max(jumpTime,.01);diveY=Math.max(0,diveY-22*dt);vy=diveY;if(diveY<=0){diving=false;jumpTime=0;vy=0;}}player.g.position.y=vy;
    const runSpeed=speed(state);worldTime+=dt*runSpeed;spawnTime-=dt;if(spawnTime<=0){const lone=spawnRow(state.year);spawnTime=[1.25,1.1,.98,.88][state.year-1]+(lone?.45:0);}
    for(const it of items){const before=it.g.position.z;it.g.position.z+=runSpeed*dt;if(it.type==='mover'){it.t+=dt*2.3;it.g.position.x=Math.sin(it.t)*2.72;}if(it.type==='coin'){it.g.rotation.y+=dt*3.5;it.g.position.y=Math.sin(worldTime*.07+it.g.position.z)*.08;}
     if(!it.done&&before<=4.25&&it.g.position.z>=3.65){const near=it.type==='mover'?Math.abs(laneX-it.g.position.x)<1.2:Math.abs(laneX-it.lane*2.72)<.85;if(it.type==='coin'){if(near&&vy<1.65){collect(state);sfx('coin');it.g.visible=false;}it.done=true;}else{const safe=!near||(it.type==='barrier'&&vy>1.05)||(it.type==='gate'&&slideTime>0&&vy<.2);it.done=true;if(safe)dodge(state);else if(hit(state)){shake=.35;sfx('hit');toast(`충돌! 교수님이 ${HIT_GAP}m 가까워졌습니다.`);}}
     }
    }
    for(let i=items.length-1;i>=0;i--)if(items[i].g.position.z>17){scene.remove(items[i].g);items.splice(i,1);}
    return state.gap <= 0;
  }

  function render(state, time, dt) {
     const running=state.mode==='running';const visualSpeed=running?speed(state):state.mode==='intro'?7:0;
     if(visualSpeed){roadMarks.position.z=(roadMarks.position.z+dt*visualSpeed)%5;for(const section of sections){section.position.z+=dt*visualSpeed;if(section.position.z>20)section.position.z-=220;}}
     if(running||state.mode==='intro'){laneX=THREE.MathUtils.damp(laneX,lane*2.72,14,dt);player.g.position.x=laneX;const phase=time*.016*(running?speed(state)/26:1);animateCharacter(player,phase,slideTime>0);animateCharacter(professor,phase+1.5);professor.g.position.x=THREE.MathUtils.damp(professor.g.position.x,laneX-.8,3,dt);professor.g.position.z=4+state.gap*.20;professor.g.position.y=0;}
     player.g.visible=!(state.invulnerable>0&&Math.floor(time/90)%2);player.shadow.position.set(player.g.position.x,.03,4);player.shadow.scale.setScalar(1-player.g.position.y*.13);professor.shadow.position.set(professor.g.position.x,.035,professor.g.position.z);
     shake=Math.max(0,shake-dt);camera.position.x=THREE.MathUtils.damp(camera.position.x,laneX*.13,4,dt)+(shake>0?(Math.random()-.5)*shake*.8:0);camera.fov=THREE.MathUtils.damp(camera.fov,state.boost>0&&running?67:59,3,dt);camera.updateProjectionMatrix();camera.lookAt(laneX*.12,1,-15);
    updateSeason(state.mode==='intro'?1:state.year,dt);updateFlames(state,dt,running);
    renderer.render(scene, camera);
  }

  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.position.y=w/h<.8?7.2:6.1;camera.position.z=w/h<.8?14:12.6;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();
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

  function snapshot() {
    return {
      lane, jumpTime, slideTime,
      items: items.map(item => ({type: item.type, lane: item.lane, z: item.g.position.z, done: item.done})),
    };
  }

  return {reset, act, step, render, snapshot};
}
