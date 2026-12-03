import * as THREE from 'three';

export const RAI_LOOP_DURATION = 8.0;

// 10 شخصيات (5 رجالية + 5 نسائية)
export const CHARACTERS = [
  { id: 'm1', name: 'كريم (مقاتل)', gender: 'male', skin: 0xf1c27d, hair: 0x1e293b, style: 'helmet' },
  { id: 'm2', name: 'طارق (قناص)', gender: 'male', skin: 0xe0ac69, hair: 0x3f2e21, style: 'cap' },
  { id: 'm3', name: 'ياسين (مدرّع)', gender: 'male', skin: 0xc68642, hair: 0x111827, style: 'short' },
  { id: 'm4', name: 'أمين (الظل)', gender: 'male', skin: 0xffdbac, hair: 0x0f172a, style: 'mask' },
  { id: 'm5', name: 'راشد (مظلي)', gender: 'male', skin: 0x8d5524, hair: 0x1f2937, style: 'goggles' },
  { id: 'f1', name: 'سارة (الخاصة)', gender: 'female', skin: 0xffdbac, hair: 0x2c1b18, style: 'ponytail' },
  { id: 'f2', name: 'ليلى (الليل)', gender: 'female', skin: 0xf1c27d, hair: 0x0f172a, style: 'bun' },
  { id: 'f3', name: 'مريم (الحضر)', gender: 'female', skin: 0xe0ac69, hair: 0x7c2d12, style: 'cap' },
  { id: 'f4', name: 'نور (المسعفة)', gender: 'female', skin: 0xc68642, hair: 0x1e293b, style: 'bob' },
  { id: 'f5', name: 'هبة (النخبة)', gender: 'female', skin: 0xf1c27d, hair: 0x451a03, style: 'long' }
];

// 10 بدلات لكل شخصية
export const SUITS = [
  { id: 0, name: 'البدلة التكتيكية', body: 0x334155, limb: 0x94a3b8, accent: 0x0f172a, cost: 0 },
  { id: 1, name: 'تمويه الصحراء', body: 0xc29b61, limb: 0xe5d3b3, accent: 0x6b4f2a, cost: 0 },
  { id: 2, name: 'العمليات الليلية', body: 0x111827, limb: 0x374151, accent: 0x38bdf8, cost: 0 },
  { id: 3, name: 'القطب الشمالي', body: 0xe2e8f0, limb: 0xf8fafc, accent: 0x0284c7, cost: 0 },
  { id: 4, name: 'الأفعى القرمزية', body: 0x991b1b, limb: 0x1e293b, accent: 0xf97316, cost: 80 },
  { id: 5, name: 'الزمرد الحربي', body: 0x065f46, limb: 0x6ee7b7, accent: 0x064e3b, cost: 100 },
  { id: 6, name: 'الكوبالت الملكي', body: 0x1d4ed8, limb: 0x93c5fd, accent: 0xfacc15, cost: 130 },
  { id: 7, name: 'سايبر نيون', body: 0x4c1d95, limb: 0x1e1b4b, accent: 0xec4899, cost: 160 },
  { id: 8, name: 'الذهب المدرّع', body: 0xb45309, limb: 0xfde047, accent: 0x1f2937, cost: 200 },
  { id: 9, name: 'النخبة السرية', body: 0x09090b, limb: 0x27272a, accent: 0x10b981, cost: 240 }
];

// 5 رقصات (منها رقصة الراي)
export const DANCES = [
  { id: 'rai', name: 'رقصة الراي' },
  { id: 'hiphop', name: 'هيب هوب' },
  { id: 'robot', name: 'رقصة الروبوت' },
  { id: 'shuffle', name: 'رقصة النصر' },
  { id: 'bounce', name: 'إيقاع القفز' }
];

export function createCharacterRig({
  id,
  name,
  color = '#38bdf8',
  charId = 'm1',
  suitId = 0,
  showNameTag = true
}) {
  const charMeta = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
  const suit = SUITS[suitId] || SUITS[0];
  const isFemale = charMeta.gender === 'female';

  const root = new THREE.Group();
  const rigRoot = new THREE.Group();
  rigRoot.rotation.y = Math.PI;
  root.add(rigRoot);

  const bodyMat = new THREE.MeshStandardMaterial({ color: suit.body, roughness: 0.5 });
  const limbMat = new THREE.MeshStandardMaterial({ color: suit.limb, roughness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: suit.accent, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: charMeta.skin, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: charMeta.hair, roughness: 0.7 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5 });

  // الحوض
  const hipsPivot = new THREE.Group();
  hipsPivot.position.set(0, 0.95, 0);
  rigRoot.add(hipsPivot);

  const pelvisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.38 : 0.42, 0.18, 0.24),
    accentMat
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.userData = { playerId: id, part: 'body' };
  hipsPivot.add(pelvisMesh);

  // الجذع
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.09, 0);
  hipsPivot.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.40 : 0.48, 0.56, isFemale ? 0.24 : 0.28),
    bodyMat
  );
  torsoMesh.position.set(0, 0.28, 0);
  torsoMesh.castShadow = true;
  torsoMesh.userData = { playerId: id, part: 'body' };
  torsoPivot.add(torsoMesh);

  const teamBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.12, 0.04),
    new THREE.MeshBasicMaterial({ color })
  );
  teamBadge.position.set(0, 0.36, isFemale ? 0.12 : 0.14);
  torsoPivot.add(teamBadge);

  // الرأس والشعر
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.58, 0);
  torsoPivot.add(neckPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 18), skinMat);
  headMesh.position.set(0, 0.18, 0);
  headMesh.castShadow = true;
  headMesh.userData = { playerId: id, part: 'head' };
  neckPivot.add(headMesh);

  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.07), visorMat);
  visorMesh.position.set(0, 0.20, 0.145);
  visorMesh.userData = { playerId: id, part: 'head' };
  neckPivot.add(visorMesh);

  if (charMeta.style === 'helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      accentMat
    );
    helmet.position.set(0, 0.19, 0);
    neckPivot.add(helmet);
  } else if (charMeta.style === 'cap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.11, 12), accentMat);
    cap.position.set(0, 0.28, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.14), accentMat);
    brim.position.set(0, 0.24, 0.16);
    neckPivot.add(cap, brim);
  } else if (charMeta.style === 'ponytail') {
    const topHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    topHair.position.set(0, 0.19, -0.01);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.28, 8), hairMat);
    tail.position.set(0, 0.14, -0.18);
    tail.rotation.x = 0.35;
    neckPivot.add(topHair, tail);
  } else if (charMeta.style === 'bun') {
    const topHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    topHair.position.set(0, 0.19, -0.01);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), hairMat);
    bun.position.set(0, 0.34, -0.09);
    neckPivot.add(topHair, bun);
  } else if (charMeta.style === 'long' || charMeta.style === 'bob') {
    const backH = charMeta.style === 'long' ? 0.34 : 0.20;
    const topHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    topHair.position.set(0, 0.19, -0.01);
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.32, backH, 0.12), hairMat);
    backHair.position.set(0, 0.22 - backH / 2, -0.12);
    neckPivot.add(topHair, backHair);
  } else if (charMeta.style === 'mask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.14), accentMat);
    mask.position.set(0, 0.12, 0.11);
    neckPivot.add(mask);
  } else if (charMeta.style === 'goggles') {
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.08), accentMat);
    goggles.position.set(0, 0.29, 0.12);
    neckPivot.add(goggles);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.30), hairMat);
    hair.position.set(0, 0.33, -0.01);
    neckPivot.add(hair);
  }

  const hitMeshes = [pelvisMesh, torsoMesh, headMesh, visorMesh];
  const shoulderX = isFemale ? 0.26 : 0.30;

  function createArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * shoulderX, 0.50, 0);
    torsoPivot.add(shoulderPivot);

    const armW = isFemale ? 0.095 : 0.11;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), accentMat);
    cap.castShadow = true;
    cap.userData = { playerId: id, part: 'body' };

    const upper = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.32, armW), limbMat);
    upper.position.set(0, -0.16, 0);
    upper.castShadow = true;
    upper.userData = { playerId: id, part: 'body' };
    shoulderPivot.add(cap, upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.32, 0);
    shoulderPivot.add(elbowPivot);

    const fore = new THREE.Mesh(new THREE.BoxGeometry(armW * 0.9, 0.28, armW * 0.9), limbMat);
    fore.position.set(0, -0.14, 0);
    fore.castShadow = true;
    fore.userData = { playerId: id, part: 'body' };

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.10), skinMat);
    hand.position.set(0, -0.30, 0);
    hand.castShadow = true;
    elbowPivot.add(fore, hand);

    hitMeshes.push(upper, fore);
    return { shoulderPivot, elbowPivot };
  }

  function createLeg(side) {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(side * 0.125, -0.05, 0);
    hipsPivot.add(hipJoint);

    const legW = isFemale ? 0.125 : 0.14;
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.42, legW), limbMat);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    thigh.userData = { playerId: id, part: 'body' };
    hipJoint.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    hipJoint.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(legW * 0.88, 0.42, legW * 0.88), limbMat);
    shin.position.set(0, -0.21, 0);
    shin.castShadow = true;
    shin.userData = { playerId: id, part: 'body' };

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.08, 0.25), accentMat);
    foot.position.set(0, -0.44, 0.06);
    foot.castShadow = true;
    kneePivot.add(shin, foot);

    hitMeshes.push(thigh, shin);
    return { hipJoint, kneePivot };
  }

  const rightArm = createArm(1);
  const leftArm = createArm(-1);
  const rightLeg = createLeg(1);
  const leftLeg = createLeg(-1);

  const weaponMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.12, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.6 })
  );
  weaponMesh.position.set(0, -0.32, 0.22);
  leftArm.elbowPivot.add(weaponMesh);

  const parachuteGroup = createParachuteMesh(color);
  parachuteGroup.position.set(0, 2.35, 0);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  // مؤشر المايك المفتوح
  const micIndicator = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  micIndicator.position.set(0, 2.52, 0);
  micIndicator.visible = false;
  root.add(micIndicator);

  let nameTag = null;
  if (showNameTag) {
    nameTag = createNameTag(name, color);
    nameTag.position.y = 2.15;
    root.add(nameTag);
  }

  const rig = {
    root,
    rigRoot,
    hipsPivot,
    torsoPivot,
    neckPivot,
    rightArm,
    leftArm,
    rightLeg,
    leftLeg,
    weaponMesh,
    parachuteGroup,
    micIndicator,
    nameTag,
    hitMeshes
  };

  resetCharacterPose(rig);
  return rig;
}

export function createParachuteMesh(color = '#f59e0b') {
  const group = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })
  );
  canopy.position.y = 0.45;
  canopy.castShadow = true;
  group.add(canopy);

  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.35, 6);
  for (const [ox, oz] of [[0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]]) {
    const cord = new THREE.Mesh(cordGeo, cordMat);
    cord.position.set(ox * 0.55, 0.1, oz * 0.55);
    cord.rotation.z = ox * 0.45;
    cord.rotation.x = -oz * 0.45;
    group.add(cord);
  }
  return group;
}

function createNameTag(name, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 12);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 33);

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true })
  );
  sprite.scale.set(1.9, 0.48, 1);
  return sprite;
}

export function resetCharacterPose(rig) {
  rig.hipsPivot.position.set(0, 0.95, 0);
  rig.hipsPivot.rotation.set(0, 0, 0);
  rig.torsoPivot.rotation.set(0, 0, 0);
  rig.neckPivot.rotation.set(0, 0, 0);

  rig.rightArm.shoulderPivot.rotation.set(-0.2, 0, -0.15);
  rig.rightArm.elbowPivot.rotation.set(-0.35, 0, 0);
  rig.leftArm.shoulderPivot.rotation.set(-0.6, 0, 0.12);
  rig.leftArm.elbowPivot.rotation.set(-0.7, 0, 0);

  rig.rightLeg.hipJoint.rotation.set(0, 0, 0);
  rig.rightLeg.kneePivot.rotation.set(0, 0, 0);
  rig.leftLeg.hipJoint.rotation.set(0, 0, 0);
  rig.leftLeg.kneePivot.rotation.set(0, 0, 0);
}

export function applyDancePose(rig, t, danceId = 'rai') {
  rig.weaponMesh.visible = false;
  rig.parachuteGroup.visible = false;

  if (danceId === 'hiphop') {
    const b = Math.sin(t * 7.5);
    const b2 = Math.abs(Math.sin(t * 3.75));
    rig.hipsPivot.position.set(b * 0.08, 0.95 - b2 * 0.12, 0);
    rig.hipsPivot.rotation.set(0, b * 0.35, b * 0.1);
    rig.torsoPivot.rotation.set(0.18, -b * 0.3, -b * 0.15);
    rig.neckPivot.rotation.set(b2 * 0.25, b * 0.2, 0);
    rig.rightArm.shoulderPivot.rotation.set(-1.1 + b * 0.5, 0, -0.45);
    rig.rightArm.elbowPivot.rotation.set(-1.2, 0, 0.3);
    rig.leftArm.shoulderPivot.rotation.set(-1.1 - b * 0.5, 0, 0.45);
    rig.leftArm.elbowPivot.rotation.set(-1.2, 0, -0.3);
    rig.rightLeg.hipJoint.rotation.x = -b2 * 0.45;
    rig.rightLeg.kneePivot.rotation.x = b2 * 0.85;
    rig.leftLeg.hipJoint.rotation.x = -(1 - b2) * 0.45;
    rig.leftLeg.kneePivot.rotation.x = (1 - b2) * 0.85;
    return;
  }

  if (danceId === 'robot') {
    const step = Math.floor(t * 3.0) % 4;
    rig.hipsPivot.position.set(0, 0.95 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.04, 0);
    rig.hipsPivot.rotation.set(0, step % 2 === 0 ? 0.2 : -0.2, 0);
    rig.torsoPivot.rotation.set(0, step === 1 ? 0.35 : -0.35, 0);
    rig.neckPivot.rotation.set(0, step % 2 === 0 ? -0.4 : 0.4, 0);
    rig.rightArm.shoulderPivot.rotation.set(step === 0 ? -1.5 : -0.4, 0, -0.3);
    rig.rightArm.elbowPivot.rotation.set(-1.5, 0, 0);
    rig.leftArm.shoulderPivot.rotation.set(step === 2 ? -1.5 : -0.4, 0, 0.3);
    rig.leftArm.elbowPivot.rotation.set(-1.5, 0, 0);
    rig.rightLeg.hipJoint.rotation.x = step === 1 ? -0.4 : 0;
    rig.rightLeg.kneePivot.rotation.x = step === 1 ? 0.6 : 0;
    rig.leftLeg.hipJoint.rotation.x = step === 3 ? -0.4 : 0;
    rig.leftLeg.kneePivot.rotation.x = step === 3 ? 0.6 : 0;
    return;
  }

  if (danceId === 'shuffle') {
    const s = Math.sin(t * 9.0);
    const c = Math.cos(t * 4.5);
    rig.hipsPivot.position.set(c * 0.14, 0.95 + Math.abs(s) * 0.08, 0);
    rig.hipsPivot.rotation.set(0, c * 0.3, 0);
    rig.torsoPivot.rotation.set(0.08, -c * 0.25, c * 0.12);
    rig.neckPivot.rotation.set(0, 0, -c * 0.12);
    rig.rightArm.shoulderPivot.rotation.set(-0.7 + s * 0.6, 0, -0.35);
    rig.rightArm.elbowPivot.rotation.set(-0.9, 0, 0);
    rig.leftArm.shoulderPivot.rotation.set(-0.7 - s * 0.6, 0, 0.35);
    rig.leftArm.elbowPivot.rotation.set(-0.9, 0, 0);
    rig.rightLeg.hipJoint.rotation.x = s * 0.6;
    rig.rightLeg.kneePivot.rotation.x = Math.max(0, -s * 0.9);
    rig.leftLeg.hipJoint.rotation.x = -s * 0.6;
    rig.leftLeg.kneePivot.rotation.x = Math.max(0, s * 0.9);
    return;
  }

  if (danceId === 'bounce') {
    const jump = Math.abs(Math.sin(t * 5.2));
    rig.hipsPivot.position.set(0, 0.95 + jump * 0.22, 0);
    rig.hipsPivot.rotation.set(0, t * 1.4, 0);
    rig.torsoPivot.rotation.set(-0.08, 0, 0);
    rig.neckPivot.rotation.set(0.1, 0, 0);
    rig.rightArm.shoulderPivot.rotation.set(-2.2, 0, -0.5);
    rig.rightArm.elbowPivot.rotation.set(-0.5, 0, 0);
    rig.leftArm.shoulderPivot.rotation.set(-2.2, 0, 0.5);
    rig.leftArm.elbowPivot.rotation.set(-0.5, 0, 0);
    rig.rightLeg.hipJoint.rotation.x = -jump * 0.35;
    rig.rightLeg.kneePivot.rotation.x = jump * 0.7;
    rig.leftLeg.hipJoint.rotation.x = -jump * 0.35;
    rig.leftLeg.kneePivot.rotation.x = jump * 0.7;
    return;
  }

  applyRaiDancePose(rig, t);
}

export function applyRaiDancePose(rig, t) {
  rig.weaponMesh.visible = false;
  rig.parachuteGroup.visible = false;
  const time = ((t % RAI_LOOP_DURATION) + RAI_LOOP_DURATION) % RAI_LOOP_DURATION;
  const loopEnvelope =
    THREE.MathUtils.smoothstep(time, 0.0, 0.4) *
    (1.0 - THREE.MathUtils.smoothstep(time, 7.6, 8.0));

  let beatFreq = 3.2;
  let intensity = 1.0;
  if (time >= 4.0 && time < 6.0) {
    beatFreq = 4.6;
    intensity = 1.25;
  } else if (time >= 6.0) {
    const relax = (time - 6.0) / 2.0;
    beatFreq = THREE.MathUtils.lerp(4.2, 3.0, relax);
    intensity = THREE.MathUtils.lerp(1.15, 0.75, relax);
  }

  const pulse = Math.sin(time * Math.PI * 2 * beatFreq);
  const absPulse = Math.abs(pulse);

  let sideBias = 0;
  if (time < 2.0) sideBias = 0.10;
  else if (time < 4.0) sideBias = -0.10;
  else if (time < 6.0) sideBias = Math.sin(time * Math.PI * 2.0) * 0.12;
  else sideBias = Math.sin(time * Math.PI * 2.0) * 0.05 * (1.0 - (time - 6.0) / 2.0);

  const eff = intensity * loopEnvelope;
  rig.hipsPivot.position.y = 0.95 - absPulse * 0.065 * eff;
  rig.hipsPivot.position.x = sideBias * 0.18 * eff;
  rig.hipsPivot.rotation.z = -sideBias * 0.35 * eff;
  rig.hipsPivot.rotation.y = sideBias * 0.65 * eff;

  const rKnee = (0.14 + absPulse * 0.24) * eff;
  const lKnee = (0.14 + (1.0 - absPulse) * 0.24) * eff;
  rig.rightLeg.hipJoint.rotation.x = -rKnee * 0.55;
  rig.rightLeg.kneePivot.rotation.x = rKnee;
  rig.leftLeg.hipJoint.rotation.x = -lKnee * 0.55;
  rig.leftLeg.kneePivot.rotation.x = lKnee;

  const forwardLean = (time >= 4.0 && time < 6.0 ? 0.09 : 0.04) * eff;
  rig.torsoPivot.rotation.x = forwardLean + absPulse * 0.03 * eff;
  rig.torsoPivot.rotation.z = sideBias * 0.75 * eff;
  rig.torsoPivot.rotation.y = -sideBias * 0.8 * eff;

  rig.neckPivot.rotation.z = -sideBias * 0.85 * eff;
  rig.neckPivot.rotation.x = -forwardLean * 0.5 + pulse * 0.06 * eff;
  rig.neckPivot.rotation.y = sideBias * 0.5 * eff;

  const shoulderGroove = pulse * 0.18 * eff;
  const peakBoost = time >= 4.0 && time < 6.0 ? 0.35 * eff : 0;

  rig.rightArm.shoulderPivot.rotation.x = (-0.55 - absPulse * 0.3 - peakBoost) * eff;
  rig.rightArm.shoulderPivot.rotation.z = (-0.28 - shoulderGroove - sideBias * 0.9) * eff;
  rig.rightArm.elbowPivot.rotation.x = (-1.15 - absPulse * 0.35) * eff;
  rig.rightArm.elbowPivot.rotation.z = (0.25 + pulse * 0.15) * eff;

  rig.leftArm.shoulderPivot.rotation.x = (-0.55 - (1.0 - absPulse) * 0.3 - peakBoost * 0.6) * eff;
  rig.leftArm.shoulderPivot.rotation.z = (0.28 - shoulderGroove - sideBias * 0.9) * eff;
  rig.leftArm.elbowPivot.rotation.x = (-1.15 - (1.0 - absPulse) * 0.35) * eff;
  rig.leftArm.elbowPivot.rotation.z = (-0.25 + pulse * 0.15) * eff;
}

export function applyMovementPose(
  rig,
  { isSliding, isCrouching, isKnocked, isParachuting, micOpen, activeSlot, moveSpeed, walkPhase },
  dt
) {
  rig.weaponMesh.visible = activeSlot !== 'knife' && !isKnocked;
  rig.parachuteGroup.visible = Boolean(isParachuting);
  if (rig.micIndicator) rig.micIndicator.visible = Boolean(micOpen);
  const lerpT = Math.min(1, dt * 14);

  if (isKnocked) {
    // وضعية السقوط والزحف (Knockdown)
    const crawl = moveSpeed > 0.2 ? Math.sin(walkPhase) * 0.35 : 0;
    rig.hipsPivot.position.y = THREE.MathUtils.lerp(rig.hipsPivot.position.y, 0.36, lerpT);
    rig.hipsPivot.position.x = 0;
    rig.hipsPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(1.05, 0, 0);
    rig.neckPivot.rotation.set(-0.7, 0, 0);

    rig.rightArm.shoulderPivot.rotation.set(-1.3 + crawl, 0, -0.2);
    rig.rightArm.elbowPivot.rotation.set(-0.4, 0, 0);
    rig.leftArm.shoulderPivot.rotation.set(-1.3 - crawl, 0, 0.2);
    rig.leftArm.elbowPivot.rotation.set(-0.4, 0, 0);

    rig.rightLeg.hipJoint.rotation.x = 0.25 + crawl * 0.5;
    rig.rightLeg.kneePivot.rotation.x = 1.2;
    rig.leftLeg.hipJoint.rotation.x = 0.25 - crawl * 0.5;
    rig.leftLeg.kneePivot.rotation.x = 1.2;
  } else if (isSliding) {
    rig.hipsPivot.position.y = THREE.MathUtils.lerp(rig.hipsPivot.position.y, 0.52, lerpT);
    rig.hipsPivot.position.x = THREE.MathUtils.lerp(rig.hipsPivot.position.x, 0, lerpT);
    rig.hipsPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(-0.55, 0, 0);
    rig.rightLeg.hipJoint.rotation.x = -1.0;
    rig.rightLeg.kneePivot.rotation.x = 0.35;
    rig.leftLeg.hipJoint.rotation.x = -0.35;
    rig.leftLeg.kneePivot.rotation.x = 1.15;
  } else if (isCrouching) {
    const stride = moveSpeed > 0.3 ? Math.sin(walkPhase) * 0.35 : 0;
    rig.hipsPivot.position.y = THREE.MathUtils.lerp(rig.hipsPivot.position.y, 0.65, lerpT);
    rig.hipsPivot.position.x = 0;
    rig.hipsPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(0.18, 0, 0);
    rig.rightLeg.hipJoint.rotation.x = -0.75 + stride;
    rig.rightLeg.kneePivot.rotation.x = 1.35;
    rig.leftLeg.hipJoint.rotation.x = -0.75 - stride;
    rig.leftLeg.kneePivot.rotation.x = 1.35;
  } else {
    const stride = isParachuting ? 0.15 : (moveSpeed > 0.4 ? Math.sin(walkPhase) * 0.55 : 0);
    rig.hipsPivot.position.y = THREE.MathUtils.lerp(rig.hipsPivot.position.y, 0.95 + Math.abs(stride) * 0.04, lerpT);
    rig.hipsPivot.position.x = 0;
    rig.hipsPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.neckPivot.rotation.set(0, 0, 0);

    rig.rightLeg.hipJoint.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.hipJoint.rotation.x, stride, lerpT);
    rig.rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.kneePivot.rotation.x, Math.max(0, -stride * 0.8), lerpT);
    rig.leftLeg.hipJoint.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.hipJoint.rotation.x, -stride, lerpT);
    rig.leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.kneePivot.rotation.x, Math.max(0, stride * 0.8), lerpT);

    if (isParachuting) {
      rig.rightArm.shoulderPivot.rotation.set(-2.4, 0, -0.25);
      rig.rightArm.elbowPivot.rotation.set(-0.3, 0, 0);
      rig.leftArm.shoulderPivot.rotation.set(-2.4, 0, 0.25);
      rig.leftArm.elbowPivot.rotation.set(-0.3, 0, 0);
    } else {
      rig.rightArm.shoulderPivot.rotation.set(-0.2 - stride * 0.3, 0, -0.15);
      rig.rightArm.elbowPivot.rotation.set(-0.35, 0, 0);
      rig.leftArm.shoulderPivot.rotation.set(-0.65, 0, 0.12);
      rig.leftArm.elbowPivot.rotation.set(-0.75, 0, 0);
    }
  }

  if (rig.nameTag) {
    rig.nameTag.position.y = THREE.MathUtils.lerp(
      rig.nameTag.position.y,
      isParachuting ? 3.85 : (isKnocked ? 1.15 : (isSliding ? 1.45 : (isCrouching ? 1.65 : 2.15))),
      lerpT
    );
  }
}