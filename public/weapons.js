/*
 * Credit (CC-BY-4.0):
 * This work is based on "Kerambit" (https://sketchfab.com/3d-models/kerambit-1de087f54f9a4a3fbc02409149e0cbcd)
 * by Quantek Studio (https://sketchfab.com/QuantekStudio) licensed under CC-BY-4.0.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// تعديل إضافي سريع للزاوية إذا احتجت قلب اتجاه نصل الكارامبيت لاحقاً (بالراديان)
const KARAMBIT_ROT_TWEAK = { x: 0, y: 0, z: 0 };

const gltfLoader = new GLTFLoader();
let cachedKarambitPromise = null;

function loadKarambitModel() {
  if (!cachedKarambitPromise) {
    cachedKarambitPromise = new Promise((resolve, reject) => {
      gltfLoader.load(
        '/models/knife/scene.gltf',
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => reject(err)
      );
    });
  }
  return cachedKarambitPromise;
}

export const WEAPONS = {
  pistol: {
    id: 'pistol',
    name: 'مسدس تكتيكي',
    damage: 11,
    headshot: 22,
    fireRateMs: 240,
    recoil: 0.045,
    spread: 0.01,
    pellets: 1,
    auto: false
  },
  smg: {
    id: 'smg',
    name: 'رشاش خفيف',
    damage: 10,
    headshot: 20,
    fireRateMs: 90,
    recoil: 0.032,
    spread: 0.024,
    pellets: 1,
    auto: true
  },
  rifle: {
    id: 'rifle',
    name: 'بندقية هجومية',
    damage: 13,
    headshot: 25,
    fireRateMs: 130,
    recoil: 0.048,
    spread: 0.012,
    pellets: 1,
    auto: true
  },
  sniper: {
    id: 'sniper',
    name: 'قناصة',
    damage: 55,
    headshot: 100,
    fireRateMs: 950,
    recoil: 0.13,
    spread: 0.002,
    pellets: 1,
    auto: false
  },
  shotgun: {
    id: 'shotgun',
    name: 'شوتغن',
    damage: 3,
    headshot: 6,
    fireRateMs: 700,
    recoil: 0.11,
    spread: 0.072,
    pellets: 8,
    auto: false
  }
};

export const KNIVES = {
  tactical: {
    id: 'tactical',
    name: 'سكين تكتيكية',
    damage: 35,
    headshot: 75,
    fireRateMs: 380,
    range: 2.8
  },
  karambit: {
    id: 'karambit',
    name: 'كارامبيت 3D',
    damage: 40,
    headshot: 85,
    fireRateMs: 340,
    range: 2.8
  },
  bayonet: {
    id: 'bayonet',
    name: 'حربة عسكرية',
    damage: 38,
    headshot: 80,
    fireRateMs: 400,
    range: 3.0
  }
};

export const SCOPES = [
  { id: 'holo', label: 'Holo', zoom: 1.35 },
  { id: '2x', label: '2x', zoom: 2 },
  { id: '3x', label: '3x', zoom: 3 },
  { id: '4x', label: '4x', zoom: 4 },
  { id: '5x', label: '5x', zoom: 5 },
  { id: '6x', label: '6x', zoom: 6 },
  { id: '7x', label: '7x', zoom: 7 },
  { id: '8x', label: '8x', zoom: 8 }
];

export const GRENADES = [
  { id: 'frag', name: 'متفجرة', icon: '💣' },
  { id: 'flash', name: 'فلاش صوتية', icon: '⚡' },
  { id: 'molotov', name: 'حارقة', icon: '🔥' },
  { id: 'timed', name: 'مؤقتة (5ث)', icon: '⏱️' }
];

export const WEAPON_SKINS = [
  { id: 'default', name: 'معدن أسود', color: 0x22272e, accent: 0x58a6ff, cost: 0 },
  { id: 'arctic', name: 'تمويه ثلجي', color: 0xe2e8f0, accent: 0x38bdf8, cost: 80 },
  { id: 'crimson', name: 'أحمر ناري', color: 0x991b1b, accent: 0xf97316, cost: 120 },
  { id: 'gold', name: 'ذهبي ملكي', color: 0xd97706, accent: 0xfef08a, cost: 180 },
  { id: 'cyber', name: 'سايبر نيون', color: 0x1e1b4b, accent: 0xec4899, cost: 220 },
  { id: 'emerald', name: 'زمردي كربوني', color: 0x065f46, accent: 0x34d399, cost: 250 }
];

export function getSkinById(skinId) {
  return WEAPON_SKINS.find(s => s.id === skinId) || WEAPON_SKINS[0];
}

// تهيئة مجسم scene.gltf وضبط حجمه واتجاهه بحيث يكون النصل للأمام ومحوره عند حلقة المقبض
function prepareKarambitScene(rawSource) {
  const model = rawSource.clone(true);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  model.scale.setScalar(0.32 / maxDim);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const s = new THREE.Vector3();
  const c = new THREE.Vector3();
  scaledBox.getSize(s);
  scaledBox.getCenter(c);

  // توسيط المجسم حول مركزه قبل التوجيه
  model.position.sub(c);

  const alignGroup = new THREE.Group();
  alignGroup.add(model);

  // توجيه أوتوماتيكي: نجعل السماكة على محور X والطول/النصل للأمام (-Z)
  if (s.x <= s.y && s.x <= s.z) {
    if (s.y >= s.z) {
      alignGroup.rotation.set(-1.32, 0, 0);
    } else {
      alignGroup.rotation.set(-0.22, Math.PI, 0);
    }
  } else if (s.z <= s.x && s.z <= s.y) {
    if (s.x >= s.y) {
      alignGroup.rotation.set(-0.22, Math.PI / 2, 0);
    } else {
      alignGroup.rotation.set(-1.32, Math.PI / 2, 0);
    }
  } else {
    alignGroup.rotation.set(0, s.x >= s.z ? Math.PI / 2 : 0, Math.PI / 2);
  }

  alignGroup.rotation.x += KARAMBIT_ROT_TWEAK.x;
  alignGroup.rotation.y += KARAMBIT_ROT_TWEAK.y;
  alignGroup.rotation.z += KARAMBIT_ROT_TWEAK.z + 0.14;

  // إزاحة للأمام قليلاً عن محور الحلقة بحيث يدور السكين حول حلقة المقبض
  alignGroup.position.set(0, 0.045, -0.095);
  return alignGroup;
}

// بناء مجسم السلاح أو السكين (بمنظور الشخص الأول في اليد)
export function buildViewmodelMesh(typeId, skinId = 'default', isKnife = false) {
  const group = new THREE.Group();
  const skin = getSkinById(skinId);

  const mainMat = new THREE.MeshStandardMaterial({
    color: skin.color,
    roughness: 0.28,
    metalness: 0.72
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.45
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.2,
    metalness: 0.9
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accent,
    emissive: skin.accent,
    emissiveIntensity: 0.28,
    roughness: 0.3,
    metalness: 0.6
  });

  if (isKnife) {
    // محور الدوران عند حلقة المقبض لحركة الاستعراض
    const ringPivot = new THREE.Group();
    ringPivot.position.set(0, -0.04, 0.06);
    group.add(ringPivot);
    group.userData.ringPivot = ringPivot;

    if (typeId === 'karambit') {
      // شكل مؤقت بسيط يظهر فوراً ريثما يكتمل تحميل scene.gltf (خلال أجزاء من الثانية)
      const fallbackGroup = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 10, 20), accentMat);
      ring.rotation.y = Math.PI / 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, 0.18), steelMat);
      blade.position.set(0, 0.04, -0.1);
      fallbackGroup.add(ring, blade);
      ringPivot.add(fallbackGroup);

      loadKarambitModel()
        .then((rawScene) => {
          if (!ringPivot.parent) return;
          ringPivot.remove(fallbackGroup);
          const oriented = prepareKarambitScene(rawScene);
          ringPivot.add(oriented);
        })
        .catch((err) => {
          console.warn('تعذر تحميل public/models/knife/scene.gltf:', err);
        });
    } else {
      const holder = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.14, 10), darkMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.03), accentMat);
      guard.position.y = 0.07;

      const bladeLen = typeId === 'bayonet' ? 0.26 : 0.19;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, bladeLen, 0.035), steelMat);
      blade.position.set(0, 0.07 + bladeLen / 2, 0);

      holder.add(handle, guard, blade);
      holder.rotation.x = -0.65;
      holder.position.set(0, 0.04, -0.08);
      ringPivot.add(holder);
    }

    return { group, muzzlePos: new THREE.Vector3(0, 0, -0.25) };
  }

  let muzzleZ = -0.54;

  if (typeId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.28), mainMat);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.065), darkMat);
    grip.position.set(0, -0.07, 0.08);
    grip.rotation.x = 0.2;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.03), accentMat);
    sight.position.set(0, 0.04, -0.1);
    group.add(slide, grip, sight);
    muzzleZ = -0.18;
  } else if (typeId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.38), mainMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.25);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.045), accentMat);
    mag.position.set(0, -0.12, -0.05);
    mag.rotation.x = -0.15;
    group.add(body, barrel, mag);
    muzzleZ = -0.36;
  } else if (typeId === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.62), mainMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.5);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 12), darkMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.09, -0.05);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), accentMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.09, -0.18);
    group.add(body, barrel, scopeTube, lens);
    muzzleZ = -0.78;
  } else if (typeId === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.52), mainMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.4);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.2), accentMat);
    pump.position.set(0, -0.035, -0.32);
    group.add(body, barrel, pump);
    muzzleZ = -0.60;
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.12, 0.52), mainMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.36);
    const holo = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.08), accentMat);
    holo.position.set(0, 0.08, -0.02);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.065), darkMat);
    mag.position.set(0, -0.11, -0.08);
    mag.rotation.x = 0.2;
    group.add(body, barrel, holo, mag);
    muzzleZ = -0.54;
  }

  return { group, muzzlePos: new THREE.Vector3(0, 0.02, muzzleZ) };
}