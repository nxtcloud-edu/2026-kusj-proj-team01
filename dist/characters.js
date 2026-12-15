import * as THREE from './vendor/three.module.js';

import {SLIDE_DURATION} from './runner-rules.js';

const assets = {
  student: {file: 'male-spring.glb', scale: 2.65 / 1.75, clips: {run: 'Running', settle: 'Walking', jump: 'Jump_Over_Obstacle_2_inplace', slide: 'slide_right', hit: 'sliding_stumble'}},
  girl: {file: 'student-1024.glb', scale: 2.65 / 1.62, clips: {run: 'Running', settle: 'Walking', jump: 'Jump_Over_Obstacle_2', hit: 'Hit_in_Back_While_Running'}},
  professor: {file: 'female-professor.glb', scale: 2.65 / 1.72, clips: {run: 'Running', settle: 'Walking', reach: 'Female_Run_Forward_Pick_Up_Right', stop: 'Sprint_and_Sudden_Stop'}},
  professorLegacy: {file: 'professor-1024.glb', clips: {run: 'Running', reach: 'Touch_and_Run', stop: 'Sprint_and_Sudden_Stop'}},
};
const heightScale = 2.65 / 1.62;
const catchLimit = 2.1;
const smooth = n => THREE.MathUtils.smoothstep(n, 0, 1);
const clamp = n => THREE.MathUtils.clamp(n, 0, 1);
const lerp = THREE.MathUtils.lerp;
const world = bone => bone.getWorldPosition(new THREE.Vector3());

function rig(gltf, clips, parent, scale = heightScale) {
  const model = gltf.scene;
  model.rotation.y = Math.PI;
  model.scale.setScalar(scale);
  model.visible = false;
  const mixer = new THREE.AnimationMixer(model);
  const running = THREE.AnimationClip.findByName(gltf.animations, clips.run);
  const hips = running?.tracks.find(track => track.name.endsWith('Hips.position'));
  if (!hips) throw Error('Missing Running hips track');
  const [x, , z] = hips.values;
  const actions = {};
  for (const [key, name] of Object.entries(clips)) {
    const source = THREE.AnimationClip.findByName(gltf.animations, name);
    if (!source) throw Error('Missing character clip: ' + name);
    const clip = source.clone();
    const root = clip.tracks.find(track => track.name.endsWith('Hips.position'));
    if (!root) throw Error('Missing hips track: ' + name);
    for (let i = 0; i < root.values.length; i += 3) {
      root.values[i] = x;
      root.values[i + 2] = z;
    }
    for (const track of clip.tracks) {
      if (!model.getObjectByName(THREE.PropertyBinding.parseTrackName(track.name).nodeName)) {
        throw Error('Missing character track target: ' + track.name);
      }
    }
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
    action.paused = true;
    action.play();
    actions[key] = action;
  }
  parent.add(model);
  const bone = name => {
    const joint = model.getObjectByName('mixamorig' + name) || model.getObjectByName('mixamorig:' + name);
    if (!joint) throw Error('Missing character joint: ' + name);
    return joint;
  };
  return {model, mixer, actions, bone};
}

function sample(actor, weights, times) {
  for (const [name, action] of Object.entries(actor.actions)) {
    action.time = Math.min(action.getClip().duration - .0001, Math.max(0, times[name] ?? 0));
    action.setEffectiveWeight(weights[name] ?? 0);
  }
  actor.mixer.update(0);
}

// Joint interpolation can push a shoe below the support plane between grounded poses.
function createSlideContact(mesh, player) {
  const point = new THREE.Vector3();
  const shoes = [];
  const position = mesh.geometry.attributes.position;
  for (let i = 0; i < position.count; i += 3) {
    if (position.getY(i) < .14) shoes.push(i);
  }
  return () => {
    player.updateMatrixWorld(true);
    let lift = 0;
    for (const i of shoes) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      lift = Math.max(lift, player.position.y - point.y);
    }
    return lift;
  };
}

function gaitTracks(actor) {
  const braking = new Map(actor.actions.stop.getClip().tracks.map(track => [track.name, track]));
  return actor.actions.run.getClip().tracks.flatMap(track => {
    const {nodeName, propertyName} = THREE.PropertyBinding.parseTrackName(track.name);
    if (!/(?:Hips|UpLeg|Leg|Foot|ToeBase)$/.test(nodeName)) return [];
    const value = actor.model.getObjectByName(nodeName)[propertyName];
    const stop = braking.get(track.name);
    if (!stop) throw Error('Missing braking track: ' + track.name);
    return [{value, running: value.clone(), stopping: value.clone(), run: track.createInterpolant(), stop: stop.createInterpolant(), rotation: propertyName === 'quaternion'}];
  });
}

function rotateToward(bone, child, target, weight) {
  const from = world(bone);
  const current = world(child).sub(from).normalize();
  const desired = target.clone().sub(from).normalize();
  if (!current.lengthSq() || !desired.lengthSq()) return;
  const delta = new THREE.Quaternion().setFromUnitVectors(current, desired);
  delta.slerp(new THREE.Quaternion(), 1 - weight);
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
  bone.updateMatrixWorld(true);
}

function createGirlAccessories() {
  const group = new THREE.Group();
  const hair = new THREE.MeshStandardMaterial({color: 0x362a33, roughness: .86});
  const cap = new THREE.MeshStandardMaterial({color: 0x59675f, roughness: .84});
  const sphere = new THREE.SphereGeometry(1, 12, 10);
  for (const [x, y, z, width, length, angle] of [
    [0, -.17, -.085, .107, .195, 0],
    [-.074, -.20, -.068, .051, .19, -.18],
    [.073, -.209, -.07, .054, .20, .16],
  ]) {
    const lock = new THREE.Mesh(sphere, hair);
    lock.position.set(x, y, z);
    lock.scale.set(width, length, .055);
    lock.rotation.z = angle;
    group.add(lock);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), cap);
  crown.scale.set(.116, .089, .115);
  crown.position.y = -.035;
  group.add(crown);
  const visor = new THREE.Mesh(sphere, cap);
  visor.position.set(0, -.033, .116);
  visor.scale.set(.106, .012, .100);
  group.add(visor);
  return group;
}

function createStudentAppearance(model, spine) {
  const mesh = model.getObjectByName('char1');
  const originalGeometry = mesh.geometry;
  const originalMaterial = mesh.material;
  const geometry = originalGeometry.clone();
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const image = originalMaterial.map.image;
  const texture = document.createElement('canvas');
  texture.width = image.width;
  texture.height = image.height;
  const context = texture.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, texture.width, texture.height).data;
  const color = new Float32Array(position.count * 3).fill(1);
  // The existing student's cap is part of the skinned mesh. Shape its crown and visor
  // into a short hairstyle while retaining the original skin weights and rest pose.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const crown = THREE.MathUtils.smoothstep(y, 1.466, 1.515);
    const visor = THREE.MathUtils.smoothstep(z, .116, .147) *
      THREE.MathUtils.smoothstep(y, 1.449, 1.484);
    const hair = Math.max(crown, visor);
    const u = THREE.MathUtils.clamp(Math.floor(uv.getX(i) * texture.width), 0, texture.width - 1);
    const v = THREE.MathUtils.clamp(Math.floor(uv.getY(i) * texture.height), 0, texture.height - 1);
    const pixel = (v * texture.width + u) * 4;
    const darkHair = THREE.MathUtils.smoothstep(pixels[pixel] - pixels[pixel + 1], 3, 12) *
      (1 - THREE.MathUtils.smoothstep(pixels[pixel], 72, 122));
    const nape = darkHair * THREE.MathUtils.smoothstep(y, 1.23, 1.31) *
      (1 - THREE.MathUtils.smoothstep(z, -.065, -.012)) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(x), .104, .17));
    position.setY(i, y - crown * .025 + hair * Math.sin(x * 63 + z * 14) * .008 +
      nape * Math.max(0, 1.404 - y) * .88);
    position.setZ(i, z - visor * Math.max(0, z - .106) - nape * Math.min(0, z + .058) * .62);
    // 등판과 소매를 구분해 달리는 뒷모습에서도 과잠과 가방이 보이게 한다.
    const torso = y > .76 && y < 1.31 && Math.abs(x) < .27;
    if (hair > .1) color.set([.16, .13, .17], i * 3);
    else if (torso && z < -.135) color.set([1.45, 1.09, .68], i * 3);
    else if (torso) color.set([.045, .32, .27], i * 3);
    else if (y > .14 && y <= .76) color.set([.32, .43, .6], i * 3);
  }
  geometry.computeVertexNormals();
  position.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const material = originalMaterial.clone();
  material.vertexColors = true;
  const girlMaterial = originalMaterial.clone();
  const girlGeometry = originalGeometry.clone();
  const girlColors = new Float32Array(position.count * 3).fill(1);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > .78 && y < 1.29 && position.getZ(i) < -.135) {
      girlColors.set([1.5, .52, .84], i * 3);
    }
  }
  girlGeometry.setAttribute('color', new THREE.BufferAttribute(girlColors, 3));
  girlMaterial.vertexColors = true;
  // 긴 머리가 내려오는 등 부분을 과잠의 후드로 감싸고 상체 본을 따라가게 한다.
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshStandardMaterial({color: 0x215750, roughness: .92}),
  );
  hood.position.set(0, 1.253, -.108);
  hood.scale.set(.192, .133, .112);
  model.add(hood);
  spine.attach(hood);
  return girl => {
    hood.visible = !girl;
    mesh.geometry = girl ? girlGeometry : geometry;
    mesh.material = girl ? girlMaterial : material;
  };
}

export function createCharacterVisuals(player, professor, options = {}) {
  const professorTest = options.professorTest === true;
  const summerRunningTest = new URLSearchParams(location.search).get('summerRunningTest') === '1';
  let student, maleStudent, girlStudent, teacher, femaleTeacher, maleTeacher, teacherGender = 'female', joints, gait, readyMs, applyStudentAppearance, status = 'loading';
  let studentId = 'boy';
  const teacherMaterials = new Set();
  function registerTeacher(group, clone) {
    group.traverse(part => {
      if (!part.isMesh) return;
      if (clone) part.material = part.material.clone();
      part.material.transparent = true;
      teacherMaterials.add(part.material);
    });
  }
  registerTeacher(professor.hips, true);
  function setPursuit(amount) {
    for (const material of teacherMaterials) material.opacity = Math.min(1, amount);
  }
  const fallbackAccessories = createGirlAccessories();
  fallbackAccessories.position.set(0, 2.58, 0);
  fallbackAccessories.scale.setScalar(heightScale);
  fallbackAccessories.rotation.y = Math.PI;
  fallbackAccessories.visible = false;
  player.hips.add(fallbackAccessories);
  const loadingStarted = performance.now();
  let run = 0, chase = 0, hit = 0, jumpWeight = 0, previousJump = 0;
  let slideClock = 0, slideInterrupted = false, slideContact;
  let sequence, pending = [];
  const offset = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const packOffset = new THREE.Vector3(-.14, -.10, .31);
  const duration = (actor, key) => actor.actions[key].getClip().duration;
  const loop = (actor, clock) => clock % duration(actor, 'run');

  function showModels(studentVisible, teacherVisible) {
    player.hips.visible = !studentVisible;
    professor.hips.visible = !teacherVisible;
    if (maleStudent) maleStudent.model.visible = studentVisible && student === maleStudent;
    if (girlStudent) girlStudent.model.visible = studentVisible && student === girlStudent;
    if (femaleTeacher) femaleTeacher.model.visible = teacherVisible && teacher === femaleTeacher;
    if (maleTeacher) maleTeacher.model.visible = teacherVisible && teacher === maleTeacher;
  }

  function fail(error) {
    status = 'fallback';
    showModels(false, false);
    console.warn('Campus Run character fallback:', error);
  }

  function setStudent(id) {
    studentId = id === 'girl' ? 'girl' : 'boy';
    fallbackAccessories.visible = studentId === 'girl';
    student = studentId === 'girl' ? girlStudent : maleStudent;
    if (maleTeacher && femaleTeacher) setTeacherGender(studentId === 'girl' ? 'male' : 'female');
    applyStudentAppearance?.(true);
    if (student) {
      let mesh = student.model.getObjectByName('char1');
      if (!mesh && summerRunningTest && student === girlStudent) student.model.traverse(part => { if (!mesh && part.isSkinnedMesh) mesh = part; });
      slideContact = mesh ? createSlideContact(mesh, player.g) : undefined;
      joints = {
        ...(joints || {}),
        spine: student.bone('Spine2'), head: student.bone('Head'),
        arms: [student.bone('LeftArm'), student.bone('RightArm')],
        knees: [student.bone('LeftLeg'), student.bone('RightLeg')],
      };
    }
  }

  import('./vendor/loaders/GLTFLoader.js').then(async ({GLTFLoader}) => {
    const loader = new GLTFLoader();
    const professorFiles = [assets.professor, assets.professorLegacy];
    const [studentAsset, girlAsset, ...professorAssets] = await Promise.all([assets.student, assets.girl, ...professorFiles].map(({file}, index) =>
      loader.loadAsync(index === 1 && summerRunningTest ? '/__local_test__/summer-spring-all-animations.glb' : new URL('./assets/characters/' + file, import.meta.url).href)));
    // The test GLB retained the comparison scene's horizontal placement.
    if (summerRunningTest) {
      const testRoot = girlAsset.scene.getObjectByName('C_Summer_Spring_Action');
      if (testRoot) testRoot.position.x = 0;
    }
    maleStudent = rig(studentAsset, assets.student.clips, player.g, assets.student.scale);
    girlStudent = rig(girlAsset, assets.girl.clips, player.g, assets.girl.scale);
    student = maleStudent;
    femaleTeacher = rig(professorAssets[0], assets.professor.clips, professor.g, assets.professor.scale);
    registerTeacher(femaleTeacher.model, false);
    maleTeacher = rig(professorAssets[1], assets.professorLegacy.clips, professor.g);
    registerTeacher(maleTeacher.model, false);
    teacher = femaleTeacher;
    joints = {
      arm: teacher.bone('RightArm'), fore: teacher.bone('RightForeArm'), hand: teacher.bone('RightHand'),
      spine: student.bone('Spine2'), head: student.bone('Head'),
      arms: [student.bone('LeftArm'), student.bone('RightArm')],
      knees: [student.bone('LeftLeg'), student.bone('RightLeg')],
    };
    if (!summerRunningTest) applyStudentAppearance = createStudentAppearance(girlStudent.model, girlStudent.bone('Spine2'));
    setStudent(studentId);
    gait = gaitTracks(teacher);
    status = 'ready';
    readyMs = performance.now() - loadingStarted;
    // Optional animation only. Keep the original student's skin and mixer.
    (summerRunningTest ? Promise.resolve(girlAsset) : loader.loadAsync(new URL('./assets/characters/student-slide.glb', import.meta.url).href))
      .then(({animations}) => {
        const clip = THREE.AnimationClip.findByName(animations, 'slide_right');
        const targets = new Set(girlStudent.actions.run.getClip().tracks.map(t => t.name));
        if (!clip?.validate() || clip.duration <= 0 || (summerRunningTest
          ? !clip.tracks.every(t => girlStudent.model.getObjectByName(THREE.PropertyBinding.parseTrackName(t.name).nodeName))
          : clip.tracks.length !== targets.size || !clip.tracks.every(t => targets.delete(t.name)))) throw Error('Incompatible slide tracks');
        const action = girlStudent.mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
        action.paused = true;
        girlStudent.actions.slide = action.setEffectiveWeight(0).play();
      })
      .catch(error => console.warn('Campus Run slide fallback:', error));
  }).catch(fail);

  function setTeacherGender(gender) {
    if (!femaleTeacher || !maleTeacher) return;
    teacherGender = gender === 'male' && maleTeacher ? 'male' : 'female';
    teacher = teacherGender === 'male' ? maleTeacher : femaleTeacher;
    gait = gaitTracks(teacher);
    showModels(true, true);
  }

  function testFrame(mode, clock, dt) {
    if (!professorTest || status !== 'ready' || !teacher) return;
    restorePose();
    showModels(true, true);
    const studentRun = loop(student, clock * .9);
    const teacherRun = loop(teacher, clock);
    const walk = teacher.actions.settle ? teacher.actions.settle.getClip() : null;
    if (mode === 'capture') {
      const actionTime = Math.min(duration(teacher, 'reach') - .0001, clock);
      sample(student, {run: 1}, {run: studentRun});
      sample(teacher, {reach: 1}, {reach: actionTime});
    } else if (mode === 'stop') {
      sample(student, {run: 1}, {run: studentRun});
      sample(teacher, {stop: 1}, {stop: Math.min(duration(teacher, 'stop') - .0001, clock)});
    } else if (mode === 'walk' && walk) {
      sample(student, {run: 1}, {run: studentRun});
      sample(teacher, {settle: 1}, {settle: clock % walk.duration});
    } else {
      sample(student, {run: 1}, {run: studentRun});
      sample(teacher, {run: 1}, {run: teacherRun});
    }
  }

  function restorePose() {
    for (const [value, previous] of pending) value.copy(previous);
    pending = [];
  }

  function preserve(value) {
    pending.push([value, value.clone()]);
  }

  function nudge(bone, x, y, z) {
    preserve(bone.quaternion);
    bone.quaternion.multiply(offset.setFromEuler(euler.set(x, y, z)));
  }

  function reset() {
    restorePose();
    sequence = undefined;
    run = chase = hit = jumpWeight = previousJump = slideClock = 0;
    slideInterrupted = false;
    showModels(false, false);
  }

  function running(dt, {ratio, closeness, lean, pose, slideTime, vertical, landed}) {
    if (status !== 'ready') return;
    try {
      restorePose();
      const sliding = pose === 'slide';
      const hasSlide = !!student.actions.slide;
      const elapsed = SLIDE_DURATION - slideTime;
      if (!sliding || (elapsed <= dt + .00001 && hit < .58)) slideInterrupted = false;
      // Repeated input extends the timer. Ease back into the low pose without standing up.
      slideClock = sliding && hasSlide && !slideInterrupted
        ? Math.max(elapsed, slideClock - dt * 2) : 0;
      const slide = smooth(slideClock / .12) * smooth((SLIDE_DURATION - slideClock) / .13);
      showModels(!sliding || hasSlide, true);
      // The runner owns all translations; these rotations are visual only.
      const air = ['rise', 'fall', 'superRise', 'superFall', 'drop'].includes(pose);
      if (!sliding || hasSlide) {
        player.g.rotation.set(air ? -.05 : -.08 * (1 - slide), lean.yaw, lean.roll * (1 - slide));
        player.g.scale.set(1, 1, 1);
      }
      professor.g.rotation.set(-closeness * .12, 0, 0);
      run += dt * ratio;
      // 학생의 감속과 부스터는 교수님의 보폭에 적용하지 않는다.
      chase += dt * (1 + closeness * .28);
      hit = Math.max(0, hit - dt);
      const jumpDuration = duration(student, 'jump');
      if (vertical.jumpTime > 0) previousJump = jumpDuration * clamp(1 - vertical.jumpTime / vertical.jumpDur);
      else if (air) previousJump = Math.max(previousJump, jumpDuration * .72);
      jumpWeight = THREE.MathUtils.damp(jumpWeight, air ? 1 : 0, landed ? 21 : 17, dt);
      const bump = hit > 0 ? Math.min(smooth((.58 - hit) / .08), smooth(hit / .15)) : 0;
      const free = (1 - bump) * (1 - slide);
      sample(student, {run: (1 - jumpWeight) * free, jump: jumpWeight * free, hit: bump, slide: slide * (1 - bump)}, {
        slide: hasSlide ? duration(student, 'slide') * slideClock / SLIDE_DURATION : 0,
        run: loop(student, run), jump: previousJump, hit: .12 + (.58 - hit) * 1.4,
      });
      sample(teacher, {run: 1}, {run: loop(teacher, chase)});
      if (slide > 0 && slide < 1 && !bump) {
        preserve(student.model.position);
        student.model.position.y += slideContact();
      }
    } catch (error) {
      fail(error);
    }
  }

  function startCatch(support) {
    sequence = {
      time: 0, contact: null, error: null, studentClock: run, teacherClock: chase,
      origin: player.g.position.clone(), teacherOrigin: professor.g.position.clone(),
      playerRotation: player.g.rotation.clone(), teacherRotation: professor.g.rotation.clone(),
      floor: support, useModels: status === 'ready', done: false,
    };
  }

  function catchFrame(dt) {
    if (!sequence?.useModels || status !== 'ready') return false;
    if (sequence.done) return true;
    try {
      restorePose();
      const scene = sequence;
      scene.time += dt;
      const time = scene.time;
      const caught = scene.contact !== null;
      const age = caught ? time - scene.contact : 0;
      const slow = smooth(age / .57);
      const recoil = caught ? smooth(age / .085) * (1 - smooth((age - .13) / .36)) : 0;
      const approach = smooth(time / .75);
      const reach = smooth((time - .38) / .37);
      const settle = smooth((age - .12) / .38);
      const startPose = smooth(time / .22);
      const floorBlend = smooth(time / .55);
      const forward = .22 * approach - .09 * recoil;
      scene.studentClock += dt * (1 - slow);
      scene.teacherClock += dt * (1.14 - .31 * approach) * (1 - .78 * slow);
      player.g.position.set(scene.origin.x, lerp(scene.origin.y, scene.floor, floorBlend), scene.origin.z - forward);
      const visualGap = .91 + .04 * slow;
      professor.g.position.set(
        lerp(scene.teacherOrigin.x, player.g.position.x - .49, approach),
        lerp(scene.teacherOrigin.y, scene.floor, floorBlend),
        lerp(scene.teacherOrigin.z, player.g.position.z + visualGap, approach),
      );
      player.g.rotation.set(lerp(scene.playerRotation.x, .105 * recoil + .023 * slow, startPose), 0, scene.playerRotation.z * (1 - startPose));
      professor.g.rotation.set(lerp(scene.teacherRotation.x, -.19 * reach + .065 * slow, startPose), -.12 * reach, 0);
      player.g.scale.set(1, 1, 1);
      professor.g.scale.set(1, 1, 1);
      showModels(true, true);

      sample(student, {run: 1 - settle, settle}, {run: loop(student, scene.studentClock), settle: 0});
      if (caught) {
        nudge(joints.spine, .075 * recoil, 0, 0);
        nudge(joints.arms[0], .21 * recoil, 0, -.17 * recoil);
        nudge(joints.arms[1], .21 * recoil, 0, .17 * recoil);
        nudge(joints.head, -.04 * recoil, -.29 * slow, .06 * slow);
        for (const knee of joints.knees) nudge(knee, -.075 * slow, 0, 0);
      }
      const runTime = loop(teacher, scene.teacherClock);
      const step = clamp((time - .54) / .21);
      const stopTime = caught ? lerp(.81, duration(teacher, 'stop'), clamp(age / .57)) : lerp(.51, .81, step);
      const reachWeight = smooth((time - .38) / .19);
      const stopWeight = smooth(age / .43);
      sample(teacher, {run: (1 - reachWeight) * (1 - stopWeight), reach: reachWeight * (1 - stopWeight), stop: stopWeight}, {
        run: runTime, reach: lerp(.73, 1.03, reach), stop: stopTime,
      });
      const gaitWeight = caught ? lerp(.58, 1, smooth(age / .19)) : .58 * smooth(step);
      for (const track of gait) {
        preserve(track.value);
        track.running.fromArray(track.run.evaluate(runTime));
        track.stopping.fromArray(track.stop.evaluate(stopTime));
        track.value.copy(track.running);
        if (track.rotation) track.value.slerp(track.stopping, gaitWeight);
        else track.value.lerp(track.stopping, gaitWeight);
      }
      player.g.updateMatrixWorld(true);
      professor.g.updateMatrixWorld(true);
      const target = world(joints.spine).add(packOffset.clone().applyQuaternion(player.g.quaternion));
      const grip = caught ? 1 : smooth((time - .46) / .26);
      if (grip > 0) {
        preserve(joints.arm.quaternion);
        preserve(joints.fore.quaternion);
        for (let i = 0; i < 11; i++) {
          rotateToward(joints.fore, joints.hand, target, .9 * grip);
          rotateToward(joints.arm, joints.hand, target, .72 * grip);
        }
      }
      scene.error = world(joints.hand).distanceTo(target);
      if (!caught && time >= .65 && scene.error <= .035) scene.contact = time;
      if (!caught && time >= 1.05) {
        scene.useModels = false;
        showModels(false, false);
        return false;
      }
      scene.done = (caught && age >= 1.10) || time >= catchLimit;
      return true;
    } catch (error) {
      fail(error);
      return false;
    }
  }

  return {
    reset, running, startCatch, catchFrame, setStudent, setTeacherGender, testFrame,
    impact: () => { hit = .58; slideInterrupted = true; },
    slideInterrupted: () => slideInterrupted,
    catchDone: () => sequence?.done === true,
    setPursuit,
    snapshot: () => ({status, readyMs, student: studentId, catchTime: sequence?.time, contactAt: sequence?.contact, contactError: sequence?.error}),
  };
}
