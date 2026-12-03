import * as THREE from 'three';

// خرائط مكبرة 100 ضعف مساحةً (10 أضعاف العرض × 10 أضعاف الطول)
export const MAP_INFO = {
  classic: { name: 'الساحة الكلاسيكية (100×)', halfW: 390, halfD: 390 },
  urban: { name: 'المجمع الحضري (100×)', halfW: 500, halfD: 500 },
  desert: { name: 'القلعة الصحراوية (100×)', halfW: 600, halfD: 600 },
  neon: { name: 'الحي الليلي النيون (100×)', halfW: 450, halfD: 450 },
  harbor: { name: 'المرفأ الصناعي (100×)', halfW: 630, halfD: 530 }
};

// خامات إجرائية واقعية (حبيبات أسفلت، خرسانة، رمل، خشب، حاويات)
function createRealisticGroundTexture(baseHex, accentHex, grainAlpha = 0.08, rx = 120, ry = 120) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // حبيبات وتفاصيل أرضية طبيعية
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 1 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() > 0.5
      ? `rgba(255,255,255,${grainAlpha * 0.7})`
      : `rgba(0,0,0,${grainAlpha})`;
    ctx.fillRect(x, y, s, s);
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function createWallTexture(baseHex, lineHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createCrateTexture(base = '#8b5e34', border = '#5c3d22') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(118, 118);
  ctx.moveTo(118, 10);
  ctx.lineTo(10, 118);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

// مجسم الطائرة لنزول اللاعبين في بداية الجولة
export function createAirplaneMesh() {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.35, metalness: 0.6 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 });

  // جسم الطائرة (يتجه للأمام على -Z)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.2, 24, 16), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.5, 16), accentMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -14.7;

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 3.2), darkMat);
  cockpit.position.set(0, 1.7, -10.5);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 5.2), wingMat);
  wings.position.set(0, 0.3, -1.5);
  wings.castShadow = true;

  const tailH = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.4, 2.8), wingMat);
  tailH.position.set(0, 0.8, 10.5);

  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.8, 3.2), accentMat);
  tailV.position.set(0, 2.8, 10.5);

  // محركان على الجناحين
  const engL = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 3.4, 12), darkMat);
  engL.rotation.x = Math.PI / 2;
  engL.position.set(-7.5, -0.4, -2.5);

  const engR = engL.clone();
  engR.position.x = 7.5;

  group.add(fuselage, nose, cockpit, wings, tailH, tailV, engL, engR);
  return group;
}

function createBuilder(mapGroup, obstacleMeshes, colliders) {
  function addBox(x, y, z, w, h, d, mat, castShadow = true) {
    if (w <= 0.02 || h <= 0.02 || d <= 0.02) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mapGroup.add(mesh);
    obstacleMeshes.push(mesh);

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + h,
      minZ: z - d / 2,
      maxZ: z + d / 2
    });
    return mesh;
  }

  function addTree(x, z, trunkMat, leafMat, scale = 1) {
    const tH = 3.8 * scale;
    addBox(x, 0, z, 0.75 * scale, tH, 0.75 * scale, trunkMat);
    const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 * scale, 0), leafMat);
    leaves.position.set(x, tH + 1.5 * scale, z);
    leaves.castShadow = true;
    mapGroup.add(leaves);
  }

  function addRock(x, z, w, h, d, rockMat) {
    addBox(x, 0, z, w, h, d, rockMat);
  }

  function addWallX(x1, x2, zC, yB, h, t, mat, openings = [], trim = null) {
    let cur = x1;
    for (const op of [...openings].sort((a, b) => a.cx - b.cx)) {
      const l = Math.max(x1, op.cx - op.w / 2);
      const r = Math.min(x2, op.cx + op.w / 2);
      if (l > cur + 0.02) addBox((cur + l) / 2, yB, zC, l - cur, h, t, mat);
      if (op.sill > 0.02) {
        addBox((l + r) / 2, yB, zC, r - l, op.sill, t, mat);
        if (trim) addBox((l + r) / 2, yB + op.sill - 0.08, zC, r - l, 0.1, t + 0.08, trim, false);
      }
      const topY = yB + op.sill + op.openH;
      if (yB + h - topY > 0.02) addBox((l + r) / 2, topY, zC, r - l, yB + h - topY, t, mat);
      cur = r;
    }
    if (x2 > cur + 0.02) addBox((cur + x2) / 2, yB, zC, x2 - cur, h, t, mat);
  }

  function addWallZ(z1, z2, xC, yB, h, t, mat, openings = [], trim = null) {
    let cur = z1;
    for (const op of [...openings].sort((a, b) => a.cz - b.cz)) {
      const tp = Math.max(z1, op.cz - op.w / 2);
      const bt = Math.min(z2, op.cz + op.w / 2);
      if (tp > cur + 0.02) addBox(xC, yB, (cur + tp) / 2, t, h, tp - cur, mat);
      if (op.sill > 0.02) {
        addBox(xC, yB, (tp + bt) / 2, t, op.sill, bt - tp, mat);
        if (trim) addBox(xC, yB + op.sill - 0.08, (tp + bt) / 2, t + 0.08, 0.1, bt - tp, trim, false);
      }
      const topY = yB + op.sill + op.openH;
      if (yB + h - topY > 0.02) addBox(xC, topY, (tp + bt) / 2, t, yB + h - topY, bt - tp, mat);
      cur = bt;
    }
    if (z2 > cur + 0.02) addBox(xC, yB, (cur + z2) / 2, t, h, z2 - cur, mat);
  }

  // بناء مبنى حقيقي متعدد الطوابق (غرف، أبواب، درج، نوافذ قابلة للقفز)
  function addBuilding({ cx, cz, width = 16, depth = 14, floors = 3, wallMat, floorMat, stairMat, trimMat }) {
    const H = 4.0;
    const T = 0.4;
    const S = 0.28;
    const xMin = cx - width / 2;
    const xMax = cx + width / 2;
    const zMin = cz - depth / 2;
    const zMax = cz + depth / 2;

    const stairW = 2.6;
    const stairSplitX = xMax - T - stairW;
    const sZ1 = cz - 2.75;
    const sZ2 = cz + 2.75;
    const roomCX = (xMin + T + stairSplitX) / 2;

    for (let f = 0; f < floors; f++) {
      const yB = f * H;
      const isG = f === 0;
      const fbOp = isG
        ? [{ cx: roomCX, w: 2.6, sill: 0, openH: 2.8 }]
        : [{ cx: roomCX, w: 2.6, sill: 0.85, openH: 1.9 }];

      addWallX(xMin, xMax, zMax - T / 2, yB, H, T, wallMat, fbOp, trimMat);
      addWallX(xMin, xMax, zMin + T / 2, yB, H, T, wallMat, fbOp, trimMat);

      const leftOp = [
        { cz: cz - depth * 0.26, w: 2.4, sill: 0.85, openH: 1.9 },
        { cz: cz + depth * 0.26, w: 2.4, sill: 0.85, openH: 1.9 }
      ];
      addWallZ(zMin + T, zMax - T, xMin + T / 2, yB, H, T, wallMat, leftOp, trimMat);

      const rightOp = isG
        ? [{ cz: cz - depth * 0.34, w: 2.2, sill: 0, openH: 2.8 }]
        : [
            { cz: cz - depth * 0.34, w: 2.2, sill: 0.85, openH: 1.9 },
            { cz: cz + depth * 0.34, w: 2.2, sill: 0.85, openH: 1.9 }
          ];
      addWallZ(zMin + T, zMax - T, xMax - T / 2, yB, H, T, wallMat, rightOp, trimMat);

      addWallX(
        xMin + T,
        stairSplitX,
        cz,
        yB,
        H,
        0.3,
        wallMat,
        [{ cx: roomCX, w: 2.4, sill: 0, openH: 2.8 }],
        trimMat
      );

      const slabY = (f + 1) * H - S;
      addBox((xMin + stairSplitX) / 2, slabY, cz, stairSplitX - xMin, S, depth, floorMat);
      const stairMidX = (stairSplitX + xMax) / 2;
      const stairSpanW = xMax - stairSplitX;
      if (sZ1 > zMin + 0.1) addBox(stairMidX, slabY, (zMin + sZ1) / 2, stairSpanW, S, sZ1 - zMin, floorMat);
      if (zMax > sZ2 + 0.1) addBox(stairMidX, slabY, (sZ2 + zMax) / 2, stairSpanW, S, zMax - sZ2, floorMat);

      const steps = 10;
      const rise = H / steps;
      const run = (sZ2 - sZ1) / steps;
      const fwd = f % 2 === 0;
      const sx = stairSplitX + stairW / 2;
      for (let i = 0; i < steps; i++) {
        const topY = yB + (i + 1) * rise;
        const stepH = Math.min(0.45, topY - yB);
        const sz = fwd ? sZ1 + (i + 0.5) * run : sZ2 - (i + 0.5) * run;
        addBox(sx, topY - stepH, sz, stairW - 0.1, stepH, run + 0.06, stairMat);
      }
    }

    const roofY = floors * H;
    const pH = 0.85;
    addWallX(xMin, xMax, zMax - T / 2, roofY, pH, T, trimMat);
    addWallX(xMin, xMax, zMin + T / 2, roofY, pH, T, trimMat);
    addWallZ(zMin + T, zMax - T, xMin + T / 2, roofY, pH, T, trimMat);
    addWallZ(zMin + T, zMax - T, xMax - T / 2, roofY, pH, T, trimMat);
  }

  return { addBox, addTree, addRock, addBuilding };
}

// 1. الساحة الكلاسيكية (مكبرة 100 ضعف مساحةً: 800×800 مع الحفاظ على القلب الكلاسيكي)
function buildClassicArena(scene, mapGroup, obstacleMeshes, colliders, lighting) {
  scene.background = new THREE.Color(0x9bd4f5);
  scene.fog = new THREE.FogExp2(0x9bd4f5, 0.0022);

  lighting.hemiLight.color.setHex(0xe8f6ff);
  lighting.hemiLight.groundColor.setHex(0x475569);
  lighting.hemiLight.intensity = 0.95;
  lighting.dirLight.color.setHex(0xfff8eb);
  lighting.dirLight.intensity = 1.25;
  lighting.dirLight.position.set(160, 260, 140);
  lighting.setShadowRange(180);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(800, 800),
    new THREE.MeshStandardMaterial({
      map: createRealisticGroundTexture('#2e3846', '#3b4758', 0.09, 160, 160),
      roughness: 0.9
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: createWallTexture('#475569', '#334155'), roughness: 0.78 });
  const coverMat = new THREE.MeshStandardMaterial({ map: createWallTexture('#64748b', '#475569'), roughness: 0.72 });
  const crateMat = new THREE.MeshStandardMaterial({ map: createCrateTexture(), roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 });

  const { addBox, addTree, addRock } = createBuilder(mapGroup, obstacleMeshes, colliders);

  // الجدران الخارجية المحيطة بمساحة 800×800
  addBox(0, 0, -396, 800, 14, 4, wallMat);
  addBox(0, 0, 396, 800, 14, 4, wallMat);
  addBox(-396, 0, 0, 4, 14, 792, wallMat);
  addBox(396, 0, 0, 4, 14, 792, wallMat);

  // القلب الكلاسيكي في المنتصف
  addBox(0, 0, -10, 10, 3.2, 1.5, coverMat);
  addBox(0, 0, 10, 10, 3.2, 1.5, coverMat);
  addBox(-14, 0, 0, 1.5, 3.2, 12, coverMat);
  addBox(14, 0, 0, 1.5, 3.2, 12, coverMat);
  addBox(-22, 0, -18, 8, 3.5, 1.5, coverMat);
  addBox(22, 0, 18, 8, 3.5, 1.5, coverMat);

  const crates = [
    [0, 0, 0, 2.8, 2.2, 2.8], [-6, 0, -4, 2, 1.4, 2], [6, 0, 4, 2, 1.4, 2],
    [-18, 0, -8, 2.4, 2, 2.4], [18, 0, 8, 2.4, 2, 2.4], [-27, 0, 0, 2.5, 2.2, 2.5], [27, 0, 0, 2.5, 2.2, 2.5]
  ];
  for (const [x, y, z, w, h, d] of crates) addBox(x, y, z, w, h, d, crateMat);

  // توزيع سواتر وأشجار وصناديق في أنحاء الساحة المكبرة 100×
  for (let gx = -300; gx <= 300; gx += 100) {
    for (let gz = -300; gz <= 300; gz += 100) {
      if (Math.abs(gx) < 60 && Math.abs(gz) < 60) continue;
      addBox(gx, 0, gz, 12, 3.5, 2.2, coverMat);
      addBox(gx + 14, 0, gz + 12, 3.2, 2.2, 3.2, crateMat);
      addRock(gx - 18, gz + 14, 5, 3.2, 4.5, wallMat);
      addTree(gx + 22, gz - 18, trunkMat, leafMat, 1.3);
    }
  }
}

// 2. المجمع الحضري (1000×1000)
function buildUrbanCompound(scene, mapGroup, obstacleMeshes, colliders, lighting) {
  scene.background = new THREE.Color(0xf3b88f);
  scene.fog = new THREE.FogExp2(0xeab086, 0.002);

  lighting.hemiLight.color.setHex(0xffedd5);
  lighting.hemiLight.groundColor.setHex(0x475569);
  lighting.hemiLight.intensity = 1.0;
  lighting.dirLight.color.setHex(0xffe6bd);
  lighting.dirLight.intensity = 1.45;
  lighting.dirLight.position.set(220, 300, 160);
  lighting.setShadowRange(220);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1020, 1020),
    new THREE.MeshStandardMaterial({
      map: createRealisticGroundTexture('#3a4454', '#4d5b70', 0.1, 200, 200),
      roughness: 0.88
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const { addBox, addTree, addBuilding } = createBuilder(mapGroup, obstacleMeshes, colliders);
  const pMat = new THREE.MeshStandardMaterial({ map: createWallTexture('#334155', '#1e293b'), roughness: 0.78 });
  const terra = new THREE.MeshStandardMaterial({ map: createWallTexture('#b95d46', '#8d4330'), roughness: 0.74 });
  const conc = new THREE.MeshStandardMaterial({ map: createWallTexture('#d4cdc0', '#b5ada0'), roughness: 0.76 });
  const slate = new THREE.MeshStandardMaterial({ map: createWallTexture('#5b6b80', '#3f4d5e'), roughness: 0.7 });
  const flMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const stMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });
  const trMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const crateMat = new THREE.MeshStandardMaterial({ map: createCrateTexture('#9c6b3b', '#634120'), roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.85 });

  addBox(0, 0, -504, 1016, 16, 4, pMat);
  addBox(0, 0, 504, 1016, 16, 4, pMat);
  addBox(-504, 0, 0, 4, 16, 1008, pMat);
  addBox(504, 0, 0, 4, 16, 1008, pMat);

  const districts = [
    [0, 0], [-220, -220], [220, 220], [-220, 220], [220, -220]
  ];
  for (const [ox, oz] of districts) {
    addBuilding({ cx: ox, cz: oz - 38, width: 18, depth: 14, floors: 3, wallMat: conc, floorMat: flMat, stairMat: stMat, trimMat: trMat });
    addBuilding({ cx: ox, cz: oz + 38, width: 18, depth: 14, floors: 3, wallMat: terra, floorMat: flMat, stairMat: stMat, trimMat: trMat });
    addBuilding({ cx: ox - 38, cz: oz, width: 16, depth: 16, floors: 4, wallMat: slate, floorMat: flMat, stairMat: stMat, trimMat: trMat });
    addBuilding({ cx: ox + 38, cz: oz, width: 16, depth: 16, floors: 3, wallMat: terra, floorMat: flMat, stairMat: stMat, trimMat: trMat });
    addBox(ox, 0, oz, 6, 2.4, 6, conc);
    addBox(ox - 12, 0, oz + 8, 3, 2, 3, crateMat);
    addBox(ox + 12, 0, oz - 8, 3, 2, 3, crateMat);
    addTree(ox - 68, oz - 68, trunkMat, leafMat, 1.5);
    addTree(ox + 68, oz + 68, trunkMat, leafMat, 1.5);
  }
}

// 3. القلعة الصحراوية (1200×1200)
function buildDesertBastion(scene, mapGroup, obstacleMeshes, colliders, lighting) {
  scene.background = new THREE.Color(0x95d5f7);
  scene.fog = new THREE.FogExp2(0xe6d3b1, 0.0018);

  lighting.hemiLight.color.setHex(0xfff7e6);
  lighting.hemiLight.groundColor.setHex(0xb48a5a);
  lighting.hemiLight.intensity = 1.05;
  lighting.dirLight.color.setHex(0xfff0c2);
  lighting.dirLight.intensity = 1.55;
  lighting.dirLight.position.set(-220, 320, 180);
  lighting.setShadowRange(240);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1220, 1220),
    new THREE.MeshStandardMaterial({
      map: createRealisticGroundTexture('#cba86e', '#b59056', 0.11, 240, 240),
      roughness: 0.94
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const { addBox, addRock, addBuilding } = createBuilder(mapGroup, obstacleMeshes, colliders);
  const sWall = new THREE.MeshStandardMaterial({ map: createWallTexture('#d9b98b', '#bfa074'), roughness: 0.85 });
  const dStone = new THREE.MeshStandardMaterial({ map: createWallTexture('#8d6e4c', '#6e5438'), roughness: 0.82 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x1d7874, roughness: 0.6 });
  const flMat = new THREE.MeshStandardMaterial({ color: 0xb69568, roughness: 0.85 });
  const stMat = new THREE.MeshStandardMaterial({ color: 0x7c5e3c, roughness: 0.8 });

  addBox(0, 0, -604, 1216, 16, 4, dStone);
  addBox(0, 0, 604, 1216, 16, 4, dStone);
  addBox(-604, 0, 0, 4, 16, 1208, dStone);
  addBox(604, 0, 0, 4, 16, 1208, dStone);

  // القلعة الكبرى في الوسط + 4 معسكرات صحراوية بعيدة
  addBuilding({ cx: 0, cz: 0, width: 20, depth: 18, floors: 4, wallMat: sWall, floorMat: flMat, stairMat: stMat, trimMat: teal });

  const outposts = [
    [-260, -260], [260, 260], [-260, 260], [260, -260],
    [-260, 0], [260, 0], [0, -260], [0, 260]
  ];
  for (const [ox, oz] of outposts) {
    addBuilding({ cx: ox, cz: oz, width: 16, depth: 14, floors: 3, wallMat: sWall, floorMat: flMat, stairMat: stMat, trimMat: dStone });
    addRock(ox + 28, oz - 22, 8, 4.5, 7, dStone);
    addRock(ox - 28, oz + 24, 6, 3.2, 6, dStone);
  }
}

// 4. الحي الليلي النيون (900×900)
function buildNeonDistrict(scene, mapGroup, obstacleMeshes, colliders, lighting) {
  scene.background = new THREE.Color(0x070b16);
  scene.fog = new THREE.FogExp2(0x091022, 0.0028);

  lighting.hemiLight.color.setHex(0x60a5fa);
  lighting.hemiLight.groundColor.setHex(0x1e1b4b);
  lighting.hemiLight.intensity = 1.0;
  lighting.dirLight.color.setHex(0xbfdbfe);
  lighting.dirLight.intensity = 1.1;
  lighting.dirLight.position.set(160, 260, -140);
  lighting.setShadowRange(200);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(920, 920),
    new THREE.MeshStandardMaterial({
      map: createRealisticGroundTexture('#0f172a', '#0284c7', 0.06, 180, 180),
      roughness: 0.65,
      metalness: 0.15
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const { addBox, addBuilding } = createBuilder(mapGroup, obstacleMeshes, colliders);
  const darkT = new THREE.MeshStandardMaterial({ map: createWallTexture('#1e293b', '#0f172a'), roughness: 0.55 });
  const flMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const stMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
  const cyanN = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.75 });
  const pinkN = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.75 });

  addBox(0, 0, -454, 916, 16, 4, darkT);
  addBox(0, 0, 454, 916, 16, 4, darkT);
  addBox(-454, 0, 0, 4, 16, 908, darkT);
  addBox(454, 0, 0, 4, 16, 908, darkT);

  const blocks = [[0, 0], [-200, -200], [200, 200], [-200, 200], [200, -200]];
  for (const [bx, bz] of blocks) {
    addBuilding({ cx: bx - 24, cz: bz - 24, width: 16, depth: 14, floors: 4, wallMat: darkT, floorMat: flMat, stairMat: stMat, trimMat: cyanN });
    addBuilding({ cx: bx + 24, cz: bz + 24, width: 16, depth: 14, floors: 4, wallMat: darkT, floorMat: flMat, stairMat: stMat, trimMat: pinkN });
    addBox(bx, 7.72, bz - 24, 34, 0.28, 3.2, darkT);
    addBox(bx, 0, bz, 5, 2.2, 5, cyanN);
  }
}

// 5. المرفأ الصناعي (1300×1100)
function buildIndustrialHarbor(scene, mapGroup, obstacleMeshes, colliders, lighting) {
  scene.background = new THREE.Color(0xc5e1f5);
  scene.fog = new THREE.FogExp2(0xd5e8f7, 0.0018);

  lighting.hemiLight.color.setHex(0xf0f9ff);
  lighting.hemiLight.groundColor.setHex(0x475569);
  lighting.hemiLight.intensity = 1.0;
  lighting.dirLight.color.setHex(0xffffff);
  lighting.dirLight.intensity = 1.35;
  lighting.dirLight.position.set(240, 300, 180);
  lighting.setShadowRange(250);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1300, 1100),
    new THREE.MeshStandardMaterial({
      map: createRealisticGroundTexture('#414c5c', '#546378', 0.09, 250, 220),
      roughness: 0.88
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const { addBox, addBuilding } = createBuilder(mapGroup, obstacleMeshes, colliders);
  const steel = new THREE.MeshStandardMaterial({ map: createWallTexture('#475569', '#334155'), roughness: 0.65 });
  const wh = new THREE.MeshStandardMaterial({ map: createWallTexture('#64748b', '#475569'), roughness: 0.7 });
  const flMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
  const stMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
  const redC = new THREE.MeshStandardMaterial({ map: createWallTexture('#b91c1c', '#7f1d1d'), roughness: 0.65 });
  const blueC = new THREE.MeshStandardMaterial({ map: createWallTexture('#1d4ed8', '#1e3a8a'), roughness: 0.65 });
  const greenC = new THREE.MeshStandardMaterial({ map: createWallTexture('#15803d', '#14532d'), roughness: 0.65 });

  addBox(0, 0, -540, 1280, 16, 4, steel);
  addBox(0, 0, 540, 1280, 16, 4, steel);
  addBox(-638, 0, 0, 4, 16, 1080, steel);
  addBox(638, 0, 0, 4, 16, 1080, steel);

  const zones = [[0, 0], [-300, -220], [300, 220], [-300, 220], [300, -220]];
  for (const [zx, zz] of zones) {
    addBuilding({ cx: zx - 42, cz: zz, width: 18, depth: 16, floors: 3, wallMat: wh, floorMat: flMat, stairMat: stMat, trimMat: yellow });
    addBuilding({ cx: zx + 42, cz: zz, width: 18, depth: 16, floors: 4, wallMat: steel, floorMat: flMat, stairMat: stMat, trimMat: yellow });
    addBox(zx - 12, 0, zz - 10, 6.2, 2.7, 2.6, redC);
    addBox(zx - 12, 2.7, zz - 10, 6.2, 2.7, 2.6, blueC);
    addBox(zx + 12, 0, zz + 10, 6.2, 2.7, 2.6, greenC);
    addBox(zx, 0, zz, 6.2, 2.7, 2.6, yellow);
  }
}

function buildHealPads(mapGroup, healPads) {
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.16, side: THREE.DoubleSide });
  const crossMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

  for (const hp of healPads) {
    const g = new THREE.Group();
    g.position.set(hp.x, hp.y + 0.03, hp.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.2, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.75, 24), innerMat);
    inner.rotation.x = -Math.PI / 2;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.32), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.1), crossMat);
    g.add(ring, inner, c1, c2);
    mapGroup.add(g);
  }
}

export function createMap(scene, mapId = 'classic', lighting = null, healPads = []) {
  const mapGroup = new THREE.Group();
  scene.add(mapGroup);

  const obstacleMeshes = [];
  const colliders = [];
  const lightCtrl = lighting || {
    hemiLight: new THREE.HemisphereLight(0xdff3ff, 0x3b4454, 0.85),
    dirLight: new THREE.DirectionalLight(0xffffff, 1.0),
    setShadowRange: () => {}
  };

  switch (mapId) {
    case 'urban':
      buildUrbanCompound(scene, mapGroup, obstacleMeshes, colliders, lightCtrl);
      break;
    case 'desert':
      buildDesertBastion(scene, mapGroup, obstacleMeshes, colliders, lightCtrl);
      break;
    case 'neon':
      buildNeonDistrict(scene, mapGroup, obstacleMeshes, colliders, lightCtrl);
      break;
    case 'harbor':
      buildIndustrialHarbor(scene, mapGroup, obstacleMeshes, colliders, lightCtrl);
      break;
    case 'classic':
    default:
      buildClassicArena(scene, mapGroup, obstacleMeshes, colliders, lightCtrl);
      break;
  }

  if (Array.isArray(healPads) && healPads.length > 0) {
    buildHealPads(mapGroup, healPads);
  }

  const info = MAP_INFO[mapId] || MAP_INFO.classic;
  return { mapGroup, obstacleMeshes, colliders, mapInfo: info };
}