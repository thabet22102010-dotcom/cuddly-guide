import * as THREE from 'three';
import { createMap, createAirplaneMesh, MAP_INFO } from './map.js';
import {
  CHARACTERS,
  SUITS,
  DANCES,
  createCharacterRig,
  createParachuteMesh,
  applyDancePose,
  applyMovementPose
} from './character.js';
import {
  WEAPONS,
  KNIVES,
  SCOPES,
  GRENADES,
  WEAPON_SKINS,
  buildViewmodelMesh
} from './weapons.js';
import { soundEngine, LobbyMusicPlayer } from './audio.js';

const socket = io();

// ------------------------------------------------------------
// 1. الإعدادات وملف اللاعب (الـ ID، الجيميل، العملات، المستويات)
// ------------------------------------------------------------
const DEFAULT_SETTINGS = {
  bloodEnabled: true,
  adsSpeed: 14,
  hipSens: 1.5,
  scopeSens: {
    holo: 1.2, '2x': 1.0, '3x': 0.85, '4x': 0.72,
    '5x': 0.6, '6x': 0.5, '7x': 0.42, '8x': 0.35
  },
  weaponRecoilMult: {
    pistol: 1.0, smg: 1.0, rifle: 1.0, sniper: 1.0, shotgun: 1.0
  },
  keybinds: {
    forward: 'KeyW',
    backward: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    sprint: 'ShiftLeft',
    crouch: 'KeyC',
    jump: 'Space',
    dance: 'KeyG',
    inspect: 'KeyF',
    revive: 'KeyE',
    mic: 'KeyV',
    throwGrenade: 'KeyQ',
    cycleGrenade: 'Digit4',
    slotPrimary: 'Digit1',
    slotPistol: 'Digit2',
    slotKnife: 'Digit3',
    fire: 'Mouse0',
    ads: 'Mouse2'
  }
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

let settings = loadJSON('fps_settings_v3', DEFAULT_SETTINGS);
settings.scopeSens = { ...DEFAULT_SETTINGS.scopeSens, ...(settings.scopeSens || {}) };
settings.weaponRecoilMult = { ...DEFAULT_SETTINGS.weaponRecoilMult, ...(settings.weaponRecoilMult || {}) };
settings.keybinds = { ...DEFAULT_SETTINGS.keybinds, ...(settings.keybinds || {}) };

let profile = loadJSON('fps_profile_v3', {
  playerId: 'ID-' + Math.floor(100000 + Math.random() * 900000),
  gmail: '',
  name: '',
  level: 1,
  xp: 0,
  resources: 300,
  charId: 'm1',
  suitId: 0,
  unlockedSuits: [0, 1, 2, 3],
  weaponId: 'rifle',
  knifeId: 'karambit',
  skinId: 'default',
  unlockedSkins: ['default'],
  weaponUpgrades: { pistol: 1, smg: 1, rifle: 1, sniper: 1, shotgun: 1 },
  danceId: 'rai'
});

// ------------------------------------------------------------
// 2. عناصر الواجهة
// ------------------------------------------------------------
const lobbyOverlay = document.getElementById('lobbyOverlay');
const friendsOverlay = document.getElementById('friendsOverlay');
const waitingOverlay = document.getElementById('waitingOverlay');
const armoryOverlay = document.getElementById('armoryOverlay');
const settingsOverlay = document.getElementById('settingsOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const deathOverlay = document.getElementById('deathOverlay');
const deathText = document.getElementById('deathText');
const damageFlash = document.getElementById('damageFlash');
const flashbangOverlay = document.getElementById('flashbangOverlay');
const scopeOverlay = document.getElementById('scopeOverlay');
const scopeLabelOverlay = document.getElementById('scopeLabelOverlay');
const holoReticle = document.getElementById('holoReticle');
const hud = document.getElementById('hud');
const planePrompt = document.getElementById('planePrompt');
const parachutePrompt = document.getElementById('parachutePrompt');
const healPrompt = document.getElementById('healPrompt');
const knockedBanner = document.getElementById('knockedBanner');
const revivePrompt = document.getElementById('revivePrompt');
const danceBanner = document.getElementById('danceBanner');
const coinToast = document.getElementById('coinToast');
const crosshair = document.getElementById('crosshair');
const scopeBar = document.getElementById('scopeBar');
const activeWeaponLabel = document.getElementById('activeWeaponLabel');
const grenadeLabel = document.getElementById('grenadeLabel');
const scoreboard = document.getElementById('scoreboard');
const scoreboardBody = document.getElementById('scoreboardBody');

const playerNameInput = document.getElementById('playerNameInput');
const roomCodeInput = document.getElementById('roomCodeInput');
const teamSelect = document.getElementById('teamSelect');
const botCountSelect = document.getElementById('botCountSelect');
const gmailInput = document.getElementById('gmailInput');
const gmailStatus = document.getElementById('gmailStatus');
const mapOptions = document.querySelectorAll('.map-option');
const lobbyError = document.getElementById('lobbyError');

const waitRoomCode = document.getElementById('waitRoomCode');
const waitMapName = document.getElementById('waitMapName');
const waitBotLabel = document.getElementById('waitBotLabel');
const waitMapSelect = document.getElementById('waitMapSelect');
const waitBotSelect = document.getElementById('waitBotSelect');
const waitPlayerCount = document.getElementById('waitPlayerCount');
const waitPlayersList = document.getElementById('waitPlayersList');

const hudRoomCode = document.getElementById('hudRoomCode');
const hudPlayerCount = document.getElementById('hudPlayerCount');
const hudBotsAlive = document.getElementById('hudBotsAlive');
const hudMapName = document.getElementById('hudMapName');
const hudLevel = document.getElementById('hudLevel');
const hudResources = document.getElementById('hudResources');
const micHudBadge = document.getElementById('micHudBadge');
const toggleMicPauseBtn = document.getElementById('toggleMicPauseBtn');
const killFeed = document.getElementById('killFeed');
const hpValue = document.getElementById('hpValue');
const hpBarFill = document.getElementById('hpBarFill');
const slideStatus = document.getElementById('slideStatus');
const hitmarker = document.getElementById('hitmarker');

if (profile.name) playerNameInput.value = profile.name;
if (profile.gmail) {
  gmailInput.value = profile.gmail;
  gmailStatus.textContent = `مسجل عبر: ${profile.gmail} (${profile.playerId})`;
}

function isAnyOverlayOpen() {
  return [lobbyOverlay, friendsOverlay, waitingOverlay, armoryOverlay, settingsOverlay, pauseOverlay]
    .some(el => !el.classList.contains('hidden'));
}

function refreshProfileLabels() {
  document.getElementById('profileId').textContent = profile.playerId;
  document.getElementById('friendsMyId').textContent = profile.playerId;
  document.getElementById('profileLevel').textContent = profile.level;
  document.getElementById('profileResources').textContent = profile.resources;
  document.getElementById('armoryLevel').textContent = profile.level;
  document.getElementById('armoryResources').textContent = profile.resources;
  hudLevel.textContent = profile.level;
  hudResources.textContent = profile.resources;
}
refreshProfileLabels();

function saveProfile() {
  localStorage.setItem('fps_profile_v3', JSON.stringify(profile));
  refreshProfileLabels();
}

function saveSettings() {
  localStorage.setItem('fps_settings_v3', JSON.stringify(settings));
}

function getMyLoadoutPayload() {
  return {
    charId: profile.charId,
    suitId: profile.suitId,
    weaponId: profile.weaponId,
    knifeId: profile.knifeId,
    skinId: profile.skinId,
    danceId: profile.danceId,
    team: teamSelect.value,
    level: profile.level
  };
}

function addXpAndResources(xpGain, resGain) {
  profile.xp += xpGain;
  profile.resources += resGain;
  while (profile.xp >= profile.level * 120) {
    profile.xp -= profile.level * 120;
    profile.level += 1;
  }
  saveProfile();
  if (inWaitingRoom || inGame) {
    socket.emit('updateLoadout', getMyLoadoutPayload());
  }
}

function showCoinToast(text) {
  coinToast.textContent = text;
  coinToast.classList.remove('hidden');
  setTimeout(() => coinToast.classList.add('hidden'), 2200);
}

socket.emit('registerUser', {
  playerId: profile.playerId,
  gmail: profile.gmail,
  name: profile.name || 'لاعب'
});

const lobbyMusic = new LobbyMusicPlayer({
  toggleBtn: document.getElementById('musicToggleBtn'),
  nextBtn: document.getElementById('musicNextBtn'),
  volSlider: document.getElementById('musicVolSlider'),
  labelEl: document.getElementById('musicLabel')
});

// ------------------------------------------------------------
// 3. الجيميل، الأصدقاء، نسخ الـ ID
// ------------------------------------------------------------
document.getElementById('gmailLoginBtn').addEventListener('click', async () => {
  const gmail = gmailInput.value.trim();
  const name = playerNameInput.value.trim();
  if (!gmail || !gmail.includes('@')) return alert('أدخل بريد Gmail صحيح');
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gmail, name })
    });
    const data = await res.json();
    if (data.error) return alert(data.error);

    profile.gmail = data.user.gmail;
    profile.playerId = data.user.playerId;
    if (data.user.name && !playerNameInput.value.trim()) {
      playerNameInput.value = data.user.name;
      profile.name = data.user.name;
    }
    saveProfile();
    gmailStatus.textContent = `مسجل عبر: ${profile.gmail} (${profile.playerId})`;
    socket.emit('registerUser', { playerId: profile.playerId, gmail: profile.gmail, name: profile.name });
  } catch {
    alert('تعذر الاتصال بالسيرفر');
  }
});

async function refreshFriendsList() {
  const box = document.getElementById('friendsListBox');
  if (!profile.gmail) {
    box.innerHTML = '<p class="subtitle">سجّل الدخول بحساب Gmail أولاً لحفظ وعرض أصدقائك.</p>';
    return;
  }
  try {
    const res = await fetch(`/api/friends/${encodeURIComponent(profile.gmail)}`);
    const data = await res.json();
    if (!data.friends || data.friends.length === 0) {
      box.innerHTML = '<p class="subtitle">لا يوجد أصدقاء محفوظون بعد.</p>';
      return;
    }
    box.innerHTML = data.friends.map(f => `
      <div class="player-row-item">
        <div>
          <strong style="color:${f.online ? '#34d399' : '#94a3b8'};">${f.online ? '🟢' : '⚫'} ${f.name}</strong>
          <div style="font-size:0.72rem;color:#8b949e;">${f.playerId}${f.roomCode ? ` • الجيم: ${f.roomCode}` : ''}</div>
        </div>
        ${f.roomCode ? `<button type="button" class="btn-mini join-friend-btn" data-room="${f.roomCode}">دخول نفس الجيم</button>` : '<span>غير متصل بجيم</span>'}
      </div>
    `).join('');
    box.querySelectorAll('.join-friend-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        roomCodeInput.value = btn.dataset.room;
        friendsOverlay.classList.add('hidden');
      });
    });
  } catch {
    box.innerHTML = '<p class="subtitle">تعذر جلب الأصدقاء</p>';
  }
}

document.getElementById('openFriendsBtn').addEventListener('click', () => {
  if (document.pointerLockElement) document.exitPointerLock();
  friendsOverlay.classList.remove('hidden');
  refreshFriendsList();
});
document.getElementById('closeFriendsBtn').addEventListener('click', () => friendsOverlay.classList.add('hidden'));
document.getElementById('copyMyIdBtn').addEventListener('click', () => {
  navigator.clipboard?.writeText(profile.playerId);
  alert(`تم نسخ الـ ID الخاص بك: ${profile.playerId}`);
});
document.getElementById('copyRoomBtn').addEventListener('click', () => {
  navigator.clipboard?.writeText(roomCodeInput.value.trim());
  alert(`تم نسخ ID السيرفر/الجيم: ${roomCodeInput.value.trim()}`);
});
document.getElementById('waitCopyIdBtn').addEventListener('click', () => {
  navigator.clipboard?.writeText(waitRoomCode.textContent);
  alert(`تم نسخ ID الجيم: ${waitRoomCode.textContent}`);
});

document.getElementById('addFriendBtn').addEventListener('click', async () => {
  const q = document.getElementById('friendQueryInput').value.trim();
  if (!q) return;
  try {
    const res = await fetch('/api/friends/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gmail: profile.gmail, query: q })
    });
    const data = await res.json();
    if (data.error) return alert(data.error);
    document.getElementById('friendQueryInput').value = '';
    refreshFriendsList();
  } catch {
    alert('تعذر إضافة الصديق');
  }
});

let selectedMapId = 'classic';
mapOptions.forEach((btn) => {
  btn.addEventListener('click', () => {
    mapOptions.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMapId = btn.dataset.map || 'classic';
  });
});

// ------------------------------------------------------------
// 4. المشهد والجرافيك الواقعي والخريطة والطائرة
// ------------------------------------------------------------
const scene = new THREE.Scene();
const BASE_FOV = 75;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.05, 1600);
camera.rotation.order = 'YXZ';
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x3b4454, 0.9);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.far = 900;
scene.add(dirLight);

// ضوء خفيف قريب من الكاميرا لإبراز تفاصيل مجسم الكارامبيت والمعدن في اليد
const viewmodelLight = new THREE.PointLight(0xffffff, 0.7, 2.5);
viewmodelLight.position.set(0.2, 0.35, 0.2);
camera.add(viewmodelLight);

const lightingController = {
  hemiLight,
  dirLight,
  setShadowRange(r) {
    dirLight.shadow.camera.left = -r;
    dirLight.shadow.camera.right = r;
    dirLight.shadow.camera.top = r;
    dirLight.shadow.camera.bottom = -r;
    dirLight.shadow.camera.updateProjectionMatrix();
  }
};

let activeMapGroup = null;
let obstacleMeshes = [];
let colliders = [];
let mapBounds = { halfW: 390, halfD: 390 };
let currentHealPads = [];

function loadActiveMap(mapId, healPads = []) {
  if (activeMapGroup) {
    scene.remove(activeMapGroup);
    activeMapGroup = null;
  }
  currentHealPads = healPads;
  const built = createMap(scene, mapId, lightingController, healPads);
  activeMapGroup = built.mapGroup;
  obstacleMeshes = built.obstacleMeshes;
  colliders = built.colliders;
  mapBounds = { halfW: built.mapInfo.halfW, halfD: built.mapInfo.halfD };
  hudMapName.textContent = built.mapInfo.name;
}

loadActiveMap('classic', []);

const airplaneMesh = createAirplaneMesh();
airplaneMesh.visible = false;
scene.add(airplaneMesh);
let currentPlanePath = null;
let inPlane = false;

// ------------------------------------------------------------
// 5. السلاح والاستعراض التكتيكي (3 ثوانٍ) والمناظير والباراشوت
// ------------------------------------------------------------
const gunHolder = new THREE.Group();
camera.add(gunHolder);
let viewmodelMesh = null;
let viewmodelMuzzleLocal = new THREE.Vector3(0, 0.02, -0.5);

let activeSlot = 'primary';
let currentScopeIdx = 0;
let isAiming = false;
const INSPECT_DURATION = 3.0;
let inspectTimer = 0;
let inspectSwoosh1 = false;
let inspectSwoosh2 = false;
let inspectSwoosh3 = false;
let gunRecoilZ = 0;
let gunRecoilPitch = 0;
let currentGrenadeIdx = 0;

function cancelInspect() {
  inspectTimer = 0;
  inspectSwoosh1 = false;
  inspectSwoosh2 = false;
  inspectSwoosh3 = false;
  const rp = viewmodelMesh?.userData?.ringPivot;
  if (rp) {
    rp.rotation.set(0, 0, 0);
    rp.position.set(0, -0.04, 0.06);
  }
}

function startInspect() {
  inspectTimer = INSPECT_DURATION;
  inspectSwoosh1 = false;
  inspectSwoosh2 = false;
  inspectSwoosh3 = false;
}

function rebuildViewmodel() {
  cancelInspect();
  if (viewmodelMesh) gunHolder.remove(viewmodelMesh);
  const isKnife = activeSlot === 'knife';
  const weaponId = activeSlot === 'pistol' ? 'pistol' : (isKnife ? profile.knifeId : profile.weaponId);
  const built = buildViewmodelMesh(weaponId, profile.skinId, isKnife);
  viewmodelMesh = built.group;
  viewmodelMuzzleLocal.copy(built.muzzlePos);
  gunHolder.add(viewmodelMesh);

  if (isKnife) {
    activeWeaponLabel.textContent = `🔪 ${KNIVES[profile.knifeId]?.name || 'سكين'}`;
  } else {
    const w = WEAPONS[weaponId];
    const lv = profile.weaponUpgrades[weaponId] || 1;
    activeWeaponLabel.textContent = `🔫 ${w.name} (تطوير ${lv})`;
  }
}
rebuildViewmodel();

function renderScopeBar() {
  scopeBar.innerHTML = SCOPES.map((s, idx) =>
    `<button type="button" class="scope-chip ${idx === currentScopeIdx ? 'active' : ''}" data-idx="${idx}">${s.label}</button>`
  ).join('');
  scopeBar.querySelectorAll('.scope-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentScopeIdx = Number(btn.dataset.idx);
      renderScopeBar();
    });
  });
}
renderScopeBar();

function updateGrenadeHUD() {
  const g = GRENADES[currentGrenadeIdx];
  grenadeLabel.textContent = `${g.icon} ${g.name} (${settings.keybinds.throwGrenade.replace('Key', '')} رمي | 4 تبديل)`;
}
updateGrenadeHUD();

const localChuteMesh = createParachuteMesh('#f59e0b');
localChuteMesh.visible = false;
scene.add(localChuteMesh);

const tracers = [];
const bulletHoles = [];
const particles = [];
const activeGrenades = [];
const fireZones = [];
let flashBlindAlpha = 0;

function spawnWallImpact(point, normal) {
  const n = normal ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);

  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.065, 10),
    new THREE.MeshBasicMaterial({ color: 0x090b0f, side: THREE.DoubleSide })
  );
  hole.position.copy(point).addScaledVector(n, 0.015);
  hole.lookAt(point.clone().add(n));
  scene.add(hole);
  bulletHoles.push(hole);
  if (bulletHoles.length > 65) {
    const old = bulletHoles.shift();
    scene.remove(old);
    old.geometry.dispose();
    old.material.dispose();
  }

  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.035, 0.035),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf97316 : 0xfbbf24 })
    );
    sp.position.copy(point).addScaledVector(n, 0.04);
    const vel = n.clone().multiplyScalar(3 + Math.random() * 4);
    vel.x += (Math.random() - 0.5) * 4;
    vel.y += Math.random() * 3.5;
    vel.z += (Math.random() - 0.5) * 4;
    scene.add(sp);
    particles.push({ mesh: sp, vel, gravity: -16, life: 0.28, maxLife: 0.28, grow: 0 });
  }

  for (let i = 0; i < 3; i++) {
    const dust = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 })
    );
    dust.position.copy(point).addScaledVector(n, 0.08);
    const vel = n.clone().multiplyScalar(0.8 + Math.random() * 1.2);
    vel.x += (Math.random() - 0.5) * 1.1;
    vel.y += 0.6 + Math.random() * 0.8;
    vel.z += (Math.random() - 0.5) * 1.1;
    scene.add(dust);
    particles.push({ mesh: dust, vel, gravity: 0.4, life: 0.5, maxLife: 0.5, grow: 2.2 });
  }
}

function spawnBloodSplatter(point) {
  if (!settings.bloodEnabled) return;
  for (let i = 0; i < 7; i++) {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 5, 5),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 })
    );
    drop.position.copy(point);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 4.5,
      1.5 + Math.random() * 2.5,
      (Math.random() - 0.5) * 4.5
    );
    scene.add(drop);
    particles.push({ mesh: drop, vel, gravity: -18, life: 0.38, maxLife: 0.38, grow: 0 });
  }
}

function spawnTracer(start, end, color = 0x58a6ff) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

// ------------------------------------------------------------
// 6. المايك الصوتي (WebRTC Voice Chat)
// ------------------------------------------------------------
let micOpen = false;
let localMicStream = null;
const peerConnections = new Map();
const peerAudios = new Map();

function createPeerConnection(targetId, isInitiator) {
  if (peerConnections.has(targetId)) return peerConnections.get(targetId);

  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  });
  peerConnections.set(targetId, pc);

  if (localMicStream) {
    localMicStream.getTracks().forEach(tr => pc.addTrack(tr, localMicStream));
  }

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      socket.emit('voiceIce', { targetId, candidate: ev.candidate });
    }
  };

  pc.ontrack = (ev) => {
    let audioEl = peerAudios.get(targetId);
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      document.body.appendChild(audioEl);
      peerAudios.set(targetId, audioEl);
    }
    audioEl.srcObject = ev.streams[0];
  };

  if (isInitiator) {
    pc.createOffer().then(offer => {
      pc.setLocalDescription(offer);
      socket.emit('voiceOffer', { targetId, offer });
    }).catch(() => {});
  }

  return pc;
}

async function toggleMic() {
  if (!micOpen) {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        return alert('المتصفح يتطلب رابط https أو localhost لتشغيل المايك.');
      }
      localMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micOpen = true;
      socket.emit('voiceStatus', { enabled: true });
      for (const peerId of remotePlayers.keys()) {
        createPeerConnection(peerId, true);
      }
    } catch {
      alert('تعذر الوصول للمايكروفون! تأكد من إعطاء صلاحية المايك في المتصفح.');
      return;
    }
  } else {
    micOpen = false;
    socket.emit('voiceStatus', { enabled: false });
    if (localMicStream) {
      localMicStream.getTracks().forEach(t => t.stop());
      localMicStream = null;
    }
    for (const pc of peerConnections.values()) pc.close();
    peerConnections.clear();
  }
  micHudBadge.textContent = micOpen ? '🎙️ مفتوح (V)' : '🎙️ مغلق (V)';
  micHudBadge.style.borderColor = micOpen ? '#22c55e' : 'rgba(255,255,255,0.15)';
  toggleMicPauseBtn.textContent = micOpen ? '🎙️ المايك: مفتوح (اضغط للإغلاق)' : '🎙️ المايك: مغلق (اضغط للفتح)';
}

toggleMicPauseBtn.addEventListener('click', toggleMic);

socket.on('voiceOffer', async ({ fromId, offer }) => {
  const pc = createPeerConnection(fromId, false);
  await pc.setRemoteDescription(new RTCSessionDescription(offer));
  const ans = await pc.createAnswer();
  await pc.setLocalDescription(ans);
  socket.emit('voiceAnswer', { targetId: fromId, answer: ans });
});

socket.on('voiceAnswer', async ({ fromId, answer }) => {
  const pc = peerConnections.get(fromId);
  if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer));
});

socket.on('voiceIce', async ({ fromId, candidate }) => {
  const pc = peerConnections.get(fromId);
  if (pc && candidate) await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
});

socket.on('voicePeerStatus', ({ id, enabled }) => {
  const rp = remotePlayers.get(id);
  if (rp) rp.micOpen = enabled;
});

// ------------------------------------------------------------
// 7. حالة اللاعب والفيزياء والحركة
// ------------------------------------------------------------
let myId = null;
let myName = '';
let myColor = '#38bdf8';
let myTeam = 'blue';
let myHp = 100;
let myKills = 0;
let myDeaths = 0;
let isAlive = true;
let isKnocked = false;
let inWaitingRoom = false;
let inGame = false;
let isPointerLocked = false;

let localRig = null;
let isDancing = false;
let danceTimer = 0;
let danceFacingYaw = 0;

const playerPos = new THREE.Vector3(0, 0, 0);
let velocityY = 0;
let isGrounded = true;
let jumpsUsed = 0;
let yaw = 0;
let pitch = 0;

const WALK_SPEED = 7.8;
const SPRINT_SPEED = 11.8;
const CROUCH_SPEED = 4.8;
const KNOCK_CRAWL_SPEED = 2.4;
const JUMP_FORCE = 10.5;
const DOUBLE_JUMP_FORCE = 7.4;
const GRAVITY = -26;
const PLAYER_RADIUS = 0.45;
const STEP_HEIGHT = 0.48;
const NORMAL_EYE_HEIGHT = 1.7;
const CROUCH_EYE_HEIGHT = 1.12;
const SLIDE_EYE_HEIGHT = 0.9;
const KNOCK_EYE_HEIGHT = 0.65;

let isSprinting = false;
let isCrouching = false;
let isSliding = false;
let slideTimer = 0;
let slideCooldown = 0;
const SLIDE_DURATION = 0.95;
const SLIDE_COOLDOWN_TIME = 0.45;
const slideDir = new THREE.Vector3();
let currentEyeHeight = NORMAL_EYE_HEIGHT;

let isClimbing = false;
let climbTimer = 0;
const climbStartPos = new THREE.Vector3();
const climbTargetPos = new THREE.Vector3();

const THREE_STORIES_HEIGHT = 11.2;
const SAFE_FALL_HEIGHT = 4.6;
let maxAirY = 0;
let isParachuting = false;
let canDeployParachute = false;

let healTimer = 0;
let healEntryHp = 100;
let reviveTimer = 0;

let isMouseDown = false;
let lastShotTime = 0;
const raycaster = new THREE.Raycaster();
const thirdPersonRay = new THREE.Raycaster();
const keys = {};
let showScoreboard = false;
const remotePlayers = new Map();
const remoteBots = new Map();

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return a + diff * t;
}

function setDancingState(active) {
  if (isDancing === active) return;
  isDancing = active;
  if (isDancing) {
    cancelInspect();
    isSliding = false;
    isCrouching = false;
    isParachuting = false;
    isAiming = false;
    danceTimer = 0;
    danceFacingYaw = yaw;
    if (localRig) {
      localRig.root.visible = true;
      localRig.root.position.copy(playerPos);
      localRig.root.rotation.y = danceFacingYaw;
    }
    gunHolder.visible = false;
    crosshair.classList.add('hidden');
    scopeOverlay.classList.add('hidden');
    danceBanner.classList.remove('hidden');
  } else {
    if (localRig) localRig.root.visible = false;
    gunHolder.visible = true;
    crosshair.classList.remove('hidden');
    danceBanner.classList.add('hidden');
  }
}

function createRemotePlayerObject(p) {
  const rig = createCharacterRig({
    id: p.id,
    name: p.name,
    color: p.color,
    charId: p.charId || 'm1',
    suitId: p.suitId || 0,
    showNameTag: true
  });
  rig.root.position.set(p.x, p.y, p.z);
  scene.add(rig.root);

  return {
    id: p.id,
    name: p.name,
    color: p.color,
    team: p.team || 'blue',
    charId: p.charId || 'm1',
    suitId: p.suitId || 0,
    rig,
    targetPos: new THREE.Vector3(p.x, p.y, p.z),
    targetYaw: p.yaw || 0,
    isSliding: Boolean(p.isSliding),
    isCrouching: Boolean(p.isCrouching),
    isKnocked: Boolean(p.isKnocked),
    isDancing: Boolean(p.isDancing),
    isParachuting: Boolean(p.isParachuting),
    inPlane: Boolean(p.inPlane),
    micOpen: Boolean(p.micOpen),
    activeSlot: p.activeSlot || 'primary',
    danceId: p.danceId || 'rai',
    danceTimer: 0,
    walkPhase: 0,
    alive: p.alive !== false,
    kills: p.kills || 0,
    deaths: p.deaths || 0
  };
}

function syncBotObject(b) {
  let rb = remoteBots.get(b.id);
  if (!rb) {
    const rig = createCharacterRig({
      id: b.id,
      name: b.name,
      color: b.color || '#fb923c',
      charId: b.charId || 'm2',
      suitId: b.suitId || 1,
      showNameTag: true
    });
    rig.root.position.set(b.x, b.y, b.z);
    scene.add(rig.root);
    rb = {
      id: b.id,
      rig,
      targetPos: new THREE.Vector3(b.x, b.y, b.z),
      targetYaw: b.yaw || 0,
      alive: b.alive !== false,
      walkPhase: 0
    };
    remoteBots.set(b.id, rb);
  }
  rb.targetPos.set(b.x, b.y, b.z);
  rb.targetYaw = b.yaw || 0;
  rb.alive = b.alive !== false;
  rb.rig.root.visible = rb.alive;
}

function rebuildRemoteRig(rp) {
  const vis = rp.rig.root.visible;
  const pos = rp.rig.root.position.clone();
  scene.remove(rp.rig.root);
  rp.rig = createCharacterRig({
    id: rp.id,
    name: rp.name,
    color: rp.color,
    charId: rp.charId,
    suitId: rp.suitId,
    showNameTag: true
  });
  rp.rig.root.position.copy(pos);
  rp.rig.root.visible = vis;
  scene.add(rp.rig.root);
}

function addKillFeedItem(text, borderColor = '#58a6ff') {
  const div = document.createElement('div');
  div.className = 'kill-item';
  div.style.borderRightColor = borderColor;
  div.textContent = text;
  killFeed.prepend(div);
  setTimeout(() => div.remove(), 5000);
}

function updateHpUI() {
  hpValue.textContent = myHp;
  hpBarFill.style.width = `${myHp}%`;
  if (isKnocked) {
    hpBarFill.style.background = 'linear-gradient(90deg, #dc2626, #f97316)';
  } else if (myHp > 50) {
    hpBarFill.style.background = 'linear-gradient(90deg, #2ed573, #7bed9f)';
  } else if (myHp > 25) {
    hpBarFill.style.background = 'linear-gradient(90deg, #ffa502, #eccc68)';
  } else {
    hpBarFill.style.background = 'linear-gradient(90deg, #ff4757, #ff6b81)';
  }
}

function updateScoreboard() {
  const rows = [{ name: `${myName} (أنت)`, color: myColor, kills: myKills, deaths: myDeaths }];
  for (const p of remotePlayers.values()) {
    rows.push({ name: p.name, color: p.color, kills: p.kills, deaths: p.deaths });
  }
  rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  scoreboardBody.innerHTML = rows
    .map(r => `<tr><td style="color:${r.color};font-weight:bold;">${r.name}</td><td>${r.kills}</td><td>${r.deaths}</td></tr>`)
    .join('');
}

// ------------------------------------------------------------
// 8. التجهيز والمتجر + الإعدادات (مع تحرير الماوس بالكامل)
// ------------------------------------------------------------
function openArmory() {
  if (document.pointerLockElement) document.exitPointerLock();
  armoryOverlay.classList.remove('hidden');
  renderArmory();
}

function renderArmory() {
  refreshProfileLabels();

  const charsGrid = document.getElementById('charsGrid');
  charsGrid.innerHTML = CHARACTERS.map(c => `
    <button type="button" class="pick-card ${profile.charId === c.id ? 'active' : ''}" data-char="${c.id}">
      <strong>${c.name}</strong>
      <span>${c.gender === 'male' ? 'شخصية رجالية' : 'شخصية نسائية'}</span>
    </button>
  `).join('');
  charsGrid.querySelectorAll('[data-char]').forEach(b => {
    b.addEventListener('click', () => {
      profile.charId = b.dataset.char;
      saveProfile();
      renderArmory();
    });
  });

  const suitsGrid = document.getElementById('suitsGrid');
  suitsGrid.innerHTML = SUITS.map(s => {
    const owned = profile.unlockedSuits.includes(s.id);
    const active = profile.suitId === s.id;
    return `
      <button type="button" class="pick-card ${active ? 'active' : ''}" data-suit="${s.id}">
        <strong>${s.name}</strong>
        <span>${owned ? (active ? 'مجهّزة ✓' : 'مملوكة') : `شراء: ${s.cost} 🪙`}</span>
      </button>
    `;
  }).join('');
  suitsGrid.querySelectorAll('[data-suit]').forEach(b => {
    b.addEventListener('click', () => {
      const sid = Number(b.dataset.suit);
      if (profile.unlockedSuits.includes(sid)) profile.suitId = sid;
      else if (profile.resources >= SUITS[sid].cost) {
        profile.resources -= SUITS[sid].cost;
        profile.unlockedSuits.push(sid);
        profile.suitId = sid;
      } else return alert('العملات غير كافية!');
      saveProfile();
      renderArmory();
    });
  });

  const weaponsGrid = document.getElementById('weaponsGrid');
  weaponsGrid.innerHTML = ['rifle', 'smg', 'sniper', 'shotgun', 'pistol'].map(id => {
    const w = WEAPONS[id];
    const lv = profile.weaponUpgrades[id] || 1;
    const cost = lv * 70;
    return `
      <div class="pick-card ${id !== 'pistol' && profile.weaponId === id ? 'active' : ''}">
        <strong>${w.name} (${lv}/5)</strong>
        <span>رأس: ${w.headshot} | جسم: ${w.damage}</span>
        <div style="display:flex;gap:5px;margin-top:6px;">
          ${id !== 'pistol' ? `<button type="button" class="btn-mini select-wpn" data-id="${id}">اختيار</button>` : ''}
          ${lv < 5 ? `<button type="button" class="btn-mini upg-wpn" data-id="${id}">ترقية ${cost}🪙</button>` : '<span>مكتمل</span>'}
        </div>
      </div>
    `;
  }).join('');
  weaponsGrid.querySelectorAll('.select-wpn').forEach(b => {
    b.addEventListener('click', () => {
      profile.weaponId = b.dataset.id;
      saveProfile();
      rebuildViewmodel();
      renderArmory();
    });
  });
  weaponsGrid.querySelectorAll('.upg-wpn').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.dataset.id;
      const lv = profile.weaponUpgrades[id] || 1;
      const cost = lv * 70;
      if (lv < 5 && profile.resources >= cost) {
        profile.resources -= cost;
        profile.weaponUpgrades[id] = lv + 1;
        saveProfile();
        rebuildViewmodel();
        renderArmory();
      } else alert('العملات غير كافية!');
    });
  });

  const knivesGrid = document.getElementById('knivesGrid');
  knivesGrid.innerHTML = Object.values(KNIVES).map(k => `
    <button type="button" class="pick-card ${profile.knifeId === k.id ? 'active' : ''}" data-knife="${k.id}">
      <strong>${k.name}</strong>
      <span>الضرر: ${k.damage}</span>
    </button>
  `).join('');
  knivesGrid.querySelectorAll('[data-knife]').forEach(b => {
    b.addEventListener('click', () => {
      profile.knifeId = b.dataset.knife;
      saveProfile();
      rebuildViewmodel();
      renderArmory();
    });
  });

  const skinsGrid = document.getElementById('skinsGrid');
  skinsGrid.innerHTML = WEAPON_SKINS.map(s => {
    const owned = profile.unlockedSkins.includes(s.id);
    const active = profile.skinId === s.id;
    return `
      <button type="button" class="pick-card ${active ? 'active' : ''}" data-skin="${s.id}">
        <strong>${s.name}</strong>
        <span>${owned ? (active ? 'مفعّل ✓' : 'مملوك') : `شراء: ${s.cost} 🪙`}</span>
      </button>
    `;
  }).join('');
  skinsGrid.querySelectorAll('[data-skin]').forEach(b => {
    b.addEventListener('click', () => {
      const sid = b.dataset.skin;
      const sk = WEAPON_SKINS.find(x => x.id === sid);
      if (profile.unlockedSkins.includes(sid)) profile.skinId = sid;
      else if (profile.resources >= sk.cost) {
        profile.resources -= sk.cost;
        profile.unlockedSkins.push(sid);
        profile.skinId = sid;
      } else return alert('العملات غير كافية!');
      saveProfile();
      rebuildViewmodel();
      renderArmory();
    });
  });

  const dancesGrid = document.getElementById('dancesGrid');
  dancesGrid.innerHTML = DANCES.map(d => `
    <button type="button" class="pick-card ${profile.danceId === d.id ? 'active' : ''}" data-dance="${d.id}">
      <strong>${d.name}</strong>
      <span>تشغيل بزر G</span>
    </button>
  `).join('');
  dancesGrid.querySelectorAll('[data-dance]').forEach(b => {
    b.addEventListener('click', () => {
      profile.danceId = b.dataset.dance;
      saveProfile();
      renderArmory();
    });
  });

  if (inWaitingRoom || inGame) socket.emit('updateLoadout', getMyLoadoutPayload());
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

document.getElementById('openArmoryFromStart').addEventListener('click', openArmory);
document.getElementById('openArmoryFromWait').addEventListener('click', openArmory);
document.getElementById('closeArmoryBtn').addEventListener('click', () => armoryOverlay.classList.add('hidden'));

const KEYBIND_LABELS = {
  forward: 'للأمام', backward: 'للخلف', left: 'يسار', right: 'يمين',
  sprint: 'ركض تلقائي', crouch: 'جلوس / تزحلق', jump: 'قفز / طائرة / باراشوت',
  dance: 'الرقصة', inspect: 'استعراض السلاح/الكارامبيت', revive: 'إحياء الصديق',
  mic: 'المايك الصوتي', throwGrenade: 'رمي قنبلة', cycleGrenade: 'تبديل القنبلة',
  slotPrimary: 'الأساسي', slotPistol: 'المسدس', slotKnife: 'السكين',
  fire: 'إطلاق النار', ads: 'المنظار'
};
let listeningKeyAction = null;

function openSettings() {
  if (document.pointerLockElement) document.exitPointerLock();
  settingsOverlay.classList.remove('hidden');
  renderSettingsUI();
}

function renderSettingsUI() {
  document.getElementById('bloodToggle').checked = settings.bloodEnabled;
  document.getElementById('adsSpeedSlider').value = settings.adsSpeed;
  document.getElementById('adsSpeedVal').textContent = settings.adsSpeed;
  document.getElementById('hipSensSlider').value = settings.hipSens;
  document.getElementById('hipSensVal').textContent = settings.hipSens;

  const sl = document.getElementById('scopeSensList');
  sl.innerHTML = SCOPES.map(s => `
    <div class="slider-row">
      <span>حساسية ${s.label}: <strong>${settings.scopeSens[s.id]}</strong></span>
      <input type="range" class="sc-sl" data-s="${s.id}" min="0.1" max="2.5" step="0.05" value="${settings.scopeSens[s.id]}" />
    </div>
  `).join('');
  sl.querySelectorAll('.sc-sl').forEach(el => {
    el.addEventListener('input', () => {
      settings.scopeSens[el.dataset.s] = parseFloat(el.value);
      el.previousElementSibling.querySelector('strong').textContent = el.value;
      saveSettings();
    });
  });

  const rl = document.getElementById('weaponRecoilList');
  rl.innerHTML = Object.keys(WEAPONS).map(w => `
    <div class="slider-row">
      <span>ارتداد ${WEAPONS[w].name}: <strong>${settings.weaponRecoilMult[w]}x</strong></span>
      <input type="range" class="rec-sl" data-w="${w}" min="0.2" max="2.0" step="0.1" value="${settings.weaponRecoilMult[w]}" />
    </div>
  `).join('');
  rl.querySelectorAll('.rec-sl').forEach(el => {
    el.addEventListener('input', () => {
      settings.weaponRecoilMult[el.dataset.w] = parseFloat(el.value);
      el.previousElementSibling.querySelector('strong').textContent = `${el.value}x`;
      saveSettings();
    });
  });

  const kl = document.getElementById('keybindsList');
  kl.innerHTML = Object.keys(KEYBIND_LABELS).map(a => `
    <button type="button" class="keybind-btn" data-act="${a}">
      <span>${KEYBIND_LABELS[a]}</span>
      <strong dir="ltr">${settings.keybinds[a]}</strong>
    </button>
  `).join('');
  kl.querySelectorAll('.keybind-btn').forEach(b => {
    b.addEventListener('click', () => {
      listeningKeyAction = b.dataset.act;
      b.querySelector('strong').textContent = 'اضغط زراً...';
    });
  });
}

document.getElementById('bloodToggle').addEventListener('change', (e) => {
  settings.bloodEnabled = e.target.checked;
  saveSettings();
});
document.getElementById('adsSpeedSlider').addEventListener('input', (e) => {
  settings.adsSpeed = Number(e.target.value);
  document.getElementById('adsSpeedVal').textContent = settings.adsSpeed;
  saveSettings();
});
document.getElementById('hipSensSlider').addEventListener('input', (e) => {
  settings.hipSens = parseFloat(e.target.value);
  document.getElementById('hipSensVal').textContent = settings.hipSens;
  saveSettings();
});
document.getElementById('resetSettingsBtn').addEventListener('click', () => {
  settings = structuredClone(DEFAULT_SETTINGS);
  saveSettings();
  renderSettingsUI();
  updateGrenadeHUD();
});
document.getElementById('openSettingsFromStart').addEventListener('click', openSettings);
document.getElementById('openSettingsFromWait').addEventListener('click', openSettings);
document.getElementById('openSettingsFromPause').addEventListener('click', openSettings);
document.getElementById('closeSettingsBtn').addEventListener('click', () => {
  listeningKeyAction = null;
  settingsOverlay.classList.add('hidden');
});

// ------------------------------------------------------------
// 9. الدخول للغرفة والخروج
// ------------------------------------------------------------
document.getElementById('randomRoomBtn').addEventListener('click', () => {
  const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += ch[Math.floor(Math.random() * ch.length)];
  roomCodeInput.value = code;
});

document.getElementById('joinBtn').addEventListener('click', () => {
  lobbyError.classList.add('hidden');
  soundEngine.ensureCtx();
  const name = playerNameInput.value.trim() || `لاعب_${Math.floor(Math.random() * 900 + 100)}`;
  profile.name = name;
  saveProfile();
  myTeam = teamSelect.value;
  const roomCode = roomCodeInput.value.trim() || 'ARENA1';
  socket.emit('joinRoom', {
    name,
    roomCode,
    mapId: selectedMapId,
    botCount: Number(botCountSelect.value),
    team: myTeam,
    playerId: profile.playerId,
    loadout: getMyLoadoutPayload()
  });
});

waitMapSelect.addEventListener('change', () => {
  socket.emit('changeRoomConfig', { mapId: waitMapSelect.value });
});
waitBotSelect.addEventListener('change', () => {
  socket.emit('changeRoomConfig', { botCount: Number(waitBotSelect.value) });
});

document.getElementById('startMatchBtn').addEventListener('click', () => {
  soundEngine.ensureCtx();
  socket.emit('startMatch');
});

document.getElementById('resumeBtn').addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  renderer.domElement.requestPointerLock();
});

function exitToStartScreen() {
  socket.emit('leaveRoom');
  if (document.pointerLockElement) document.exitPointerLock();

  cancelInspect();
  inGame = false;
  inWaitingRoom = false;
  inPlane = false;
  isKnocked = false;
  isDancing = false;
  isAiming = false;
  isParachuting = false;
  isSprinting = false;
  isCrouching = false;
  isSliding = false;
  airplaneMesh.visible = false;

  for (const rp of remotePlayers.values()) scene.remove(rp.rig.root);
  remotePlayers.clear();
  for (const rb of remoteBots.values()) scene.remove(rb.rig.root);
  remoteBots.clear();
  if (localRig) {
    scene.remove(localRig.root);
    localRig = null;
  }
  for (const g of activeGrenades) scene.remove(g.mesh);
  activeGrenades.length = 0;
  for (const f of fireZones) scene.remove(f.mesh);
  fireZones.length = 0;
  for (const h of bulletHoles) scene.remove(h);
  bulletHoles.length = 0;

  localChuteMesh.visible = false;
  hud.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  waitingOverlay.classList.add('hidden');
  deathOverlay.classList.add('hidden');
  scopeOverlay.classList.add('hidden');
  knockedBanner.classList.add('hidden');
  revivePrompt.classList.add('hidden');
  planePrompt.classList.add('hidden');
  lobbyOverlay.classList.remove('hidden');
}

document.getElementById('waitExitBtn').addEventListener('click', exitToStartScreen);
document.getElementById('exitToStartBtn').addEventListener('click', exitToStartScreen);

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = document.pointerLockElement === renderer.domElement;
  if (inGame && settingsOverlay.classList.contains('hidden') && armoryOverlay.classList.contains('hidden')) {
    pauseOverlay.classList.toggle('hidden', isPointerLocked);
  }
});

window.addEventListener('contextmenu', e => e.preventDefault());

// ------------------------------------------------------------
// 10. المدخلات (مع زر الاستعراض المخصص وحل مشكلة الماوس في الإعدادات)
// ------------------------------------------------------------
function bindActionOrRun(code) {
  if (listeningKeyAction) {
    settings.keybinds[listeningKeyAction] = code;
    listeningKeyAction = null;
    saveSettings();
    renderSettingsUI();
    updateGrenadeHUD();
    return true;
  }
  return false;
}

window.addEventListener('keydown', (e) => {
  if (bindActionOrRun(e.code)) {
    e.preventDefault();
    return;
  }
  if (isAnyOverlayOpen()) return;

  keys[e.code] = true;
  const kb = settings.keybinds;

  if (e.code === 'Tab' && inGame) {
    e.preventDefault();
    showScoreboard = true;
    updateScoreboard();
    scoreboard.classList.remove('hidden');
  }

  if (!inGame || !isAlive || !isPointerLocked) return;

  if (e.code === kb.mic && !e.repeat) {
    toggleMic();
    return;
  }

  if (inPlane) {
    if ((e.code === kb.jump || e.code === kb.inspect) && !e.repeat) {
      inPlane = false;
      isGrounded = false;
      velocityY = -2.0;
      maxAirY = playerPos.y;
      planePrompt.classList.add('hidden');
    }
    return;
  }

  if (isKnocked) return;

  if (e.code === kb.dance && !e.repeat && isGrounded) setDancingState(!isDancing);
  if (isDancing && [kb.forward, kb.backward, kb.left, kb.right, kb.jump, kb.sprint, kb.crouch].includes(e.code)) {
    setDancingState(false);
  }

  if (e.code === kb.sprint && !e.repeat && keys[kb.forward]) {
    isSprinting = !isSprinting;
    if (isSprinting) isCrouching = false;
  }

  if (e.code === kb.crouch && !e.repeat) {
    if ((isSprinting || keys[kb.sprint]) && isGrounded && keys[kb.forward] && !isSliding && slideCooldown <= 0) {
      isSliding = true;
      isCrouching = false;
      slideTimer = SLIDE_DURATION;
      slideDir.copy(getMoveDirection()).normalize();
    } else if (!isDancing) {
      isCrouching = !isCrouching;
      if (isCrouching) isSprinting = false;
    }
  }

  if (e.code === kb.jump && !e.repeat && !isDancing) {
    if (isGrounded) {
      velocityY = JUMP_FORCE;
      isGrounded = false;
      jumpsUsed = 1;
      maxAirY = playerPos.y;
      isCrouching = false;
      if (isSliding) {
        isSliding = false;
        slideCooldown = SLIDE_COOLDOWN_TIME;
      }
    } else if (!isParachuting && canDeployParachute) {
      isParachuting = true;
    } else if (!isParachuting && jumpsUsed === 1) {
      velocityY = DOUBLE_JUMP_FORCE;
      jumpsUsed = 2;
    }
  }

  if (e.code === kb.slotPrimary) { activeSlot = 'primary'; isAiming = false; rebuildViewmodel(); }
  if (e.code === kb.slotPistol) { activeSlot = 'pistol'; isAiming = false; rebuildViewmodel(); }
  if (e.code === kb.slotKnife) { activeSlot = 'knife'; isAiming = false; rebuildViewmodel(); }
  if (e.code === kb.inspect && !e.repeat && !isDancing) startInspect();
  if (e.code === kb.cycleGrenade && !e.repeat) {
    currentGrenadeIdx = (currentGrenadeIdx + 1) % GRENADES.length;
    updateGrenadeHUD();
  }
  if (e.code === kb.throwGrenade && !e.repeat && !isDancing) throwCurrentGrenade();
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Tab') {
    showScoreboard = false;
    scoreboard.classList.add('hidden');
  }
});

window.addEventListener('mousemove', (e) => {
  if (isAnyOverlayOpen() || !isPointerLocked || !inGame || !isAlive) return;
  const sc = SCOPES[currentScopeIdx];
  const sensScale = isAiming ? (settings.scopeSens[sc.id] || 0.7) / Math.sqrt(sc.zoom) : 1.0;
  const sens = settings.hipSens * 0.0015 * sensScale;
  yaw -= e.movementX * sens;
  pitch -= e.movementY * sens;
  pitch = Math.max(-Math.PI / 2 + 0.08, Math.min(Math.PI / 2 - 0.08, pitch));
});

window.addEventListener('mousedown', (e) => {
  const mCode = `Mouse${e.button}`;
  if (bindActionOrRun(mCode)) {
    e.preventDefault();
    return;
  }
  if (isAnyOverlayOpen() || !inGame) return;

  if (!isPointerLocked) {
    if (e.button === 0 && e.target === renderer.domElement) {
      renderer.domElement.requestPointerLock();
    }
    return;
  }

  if (inPlane || isKnocked) return;

  if (mCode === settings.keybinds.inspect && !isDancing) {
    startInspect();
    return;
  }

  if (mCode === settings.keybinds.fire) {
    if (isDancing) setDancingState(false);
    cancelInspect();
    isMouseDown = true;
    tryShoot(performance.now(), true);
  }
  if (mCode === settings.keybinds.ads && activeSlot !== 'knife' && !isDancing) {
    cancelInspect();
    isAiming = !isAiming;
  }
});

window.addEventListener('mouseup', (e) => {
  if (`Mouse${e.button}` === settings.keybinds.fire) isMouseDown = false;
});

window.addEventListener('wheel', (e) => {
  if (isAnyOverlayOpen() || !inGame || !isPointerLocked) return;
  currentScopeIdx = (currentScopeIdx + (e.deltaY > 0 ? 1 : -1) + SCOPES.length) % SCOPES.length;
  renderScopeBar();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------
// 11. التصادم وصعود الدرج والتسلق
// ------------------------------------------------------------
function getMoveDirection() {
  const kb = settings.keybinds;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys[kb.forward]) move.add(fwd);
  if (keys[kb.backward]) move.sub(fwd);
  if (keys[kb.right]) move.add(right);
  if (keys[kb.left]) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();
  return move;
}

function hasHeadroom(x, z, footY, height) {
  for (const c of colliders) {
    if (
      x + PLAYER_RADIUS > c.minX && x - PLAYER_RADIUS < c.maxX &&
      z + PLAYER_RADIUS > c.minZ && z - PLAYER_RADIUS < c.maxZ
    ) {
      if (c.minY < footY + height - 0.05 && c.maxY > footY + 0.05) return false;
    }
  }
  return true;
}

function resolveHorizontalCollisions(pos, height) {
  for (const c of colliders) {
    if (pos.y >= c.maxY - 0.05 || pos.y + height <= c.minY + 0.05) continue;
    if (c.maxY > pos.y && c.maxY - pos.y <= STEP_HEIGHT && hasHeadroom(pos.x, pos.z, c.maxY, height)) continue;

    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < PLAYER_RADIUS * PLAYER_RADIUS) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        pos.x += (dx / d) * (PLAYER_RADIUS - d);
        pos.z += (dz / d) * (PLAYER_RADIUS - d);
      } else {
        pos.x += PLAYER_RADIUS;
      }
    }
  }
}

function getGroundHeightAt(pos) {
  let gy = 0;
  for (const c of colliders) {
    if (
      pos.x + PLAYER_RADIUS > c.minX && pos.x - PLAYER_RADIUS < c.maxX &&
      pos.z + PLAYER_RADIUS > c.minZ && pos.z - PLAYER_RADIUS < c.maxZ
    ) {
      if (pos.y >= c.maxY - STEP_HEIGHT - 0.05 && c.maxY > gy) gy = c.maxY;
    }
  }
  return gy;
}

function resolveCeilingCollision(pos, prevY, height) {
  if (velocityY <= 0) return;
  for (const c of colliders) {
    if (
      pos.x + PLAYER_RADIUS > c.minX && pos.x - PLAYER_RADIUS < c.maxX &&
      pos.z + PLAYER_RADIUS > c.minZ && pos.z - PLAYER_RADIUS < c.maxZ
    ) {
      if (prevY + height <= c.minY + 0.12 && pos.y + height > c.minY) {
        pos.y = c.minY - height;
        velocityY = 0;
      }
    }
  }
}

function tryLedgeClimb(moveDir) {
  if (isClimbing || isDancing || isParachuting || isKnocked || !keys[settings.keybinds.forward] || moveDir.lengthSq() < 0.1) return;
  const px = playerPos.x + moveDir.x * 0.85;
  const pz = playerPos.z + moveDir.z * 0.85;
  if (Math.abs(px) > mapBounds.halfW || Math.abs(pz) > mapBounds.halfD) return;

  for (const c of colliders) {
    if (px + 0.25 > c.minX && px - 0.25 < c.maxX && pz + 0.25 > c.minZ && pz - 0.25 < c.maxZ) {
      const delta = c.maxY - playerPos.y;
      if (delta >= 0.55 && delta <= 2.35 && hasHeadroom(px, pz, c.maxY, 1.85)) {
        isClimbing = true;
        climbTimer = 0.22;
        velocityY = 0;
        isSprinting = false;
        climbStartPos.copy(playerPos);
        climbTargetPos.set(px, c.maxY + 0.02, pz);
        return;
      }
    }
  }
}

// ------------------------------------------------------------
// 12. إطلاق النار والسكاكين والقنابل
// ------------------------------------------------------------
function tryShoot(nowMs, isClick = false) {
  if (!isMouseDown || !isPointerLocked || !isAlive || !inGame || isDancing || isKnocked || inPlane) return;

  const enemyMeshes = [];
  for (const p of remotePlayers.values()) if (p.alive && !p.inPlane) enemyMeshes.push(...p.rig.hitMeshes);
  for (const b of remoteBots.values()) if (b.alive) enemyMeshes.push(...b.rig.hitMeshes);

  if (activeSlot === 'knife') {
    const knife = KNIVES[profile.knifeId] || KNIVES.karambit;
    if (!isClick || nowMs - lastShotTime < knife.fireRateMs) return;
    lastShotTime = nowMs;
    gunRecoilZ = -0.14;
    soundEngine.playKnifeSwing();

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(enemyMeshes, false);
    if (hits.length > 0 && hits[0].distance <= knife.range) {
      const h = hits[0];
      const isHS = h.object.userData.part === 'head';
      spawnBloodSplatter(h.point);
      socket.emit('shoot', {
        isMelee: true,
        weaponId: profile.knifeId,
        playerHits: [{ id: h.object.userData.playerId, isHeadshot: isHS, damage: isHS ? knife.headshot : knife.damage }]
      });
    }
    return;
  }

  const wId = activeSlot === 'pistol' ? 'pistol' : profile.weaponId;
  const w = WEAPONS[wId];
  if (!w.auto && !isClick) return;
  if (nowMs - lastShotTime < w.fireRateMs) return;

  lastShotTime = nowMs;
  const upgLv = profile.weaponUpgrades[wId] || 1;
  const dmgMult = 1 + (upgLv - 1) * 0.04;
  const recMult = (settings.weaponRecoilMult[wId] || 1.0) * (1 - (upgLv - 1) * 0.05);

  gunRecoilZ = 0.08;
  gunRecoilPitch = w.recoil * recMult;
  pitch = Math.min(Math.PI / 2 - 0.08, pitch + w.recoil * 0.42 * recMult);
  soundEngine.playGunshot(wId);

  const muzzleWorld = viewmodelMuzzleLocal.clone();
  gunHolder.localToWorld(muzzleWorld);

  const hitPoints = [];
  const wallHitsOut = [];
  const playerHitsOut = [];
  const spreadAmt = isAiming ? w.spread * 0.35 : w.spread;

  for (let i = 0; i < w.pellets; i++) {
    const sx = (Math.random() - 0.5) * spreadAmt;
    const sy = (Math.random() - 0.5) * spreadAmt;
    raycaster.setFromCamera(new THREE.Vector2(sx, sy), camera);

    const wHits = raycaster.intersectObjects(obstacleMeshes, false);
    const maxD = wHits.length > 0 ? wHits[0].distance : 450;
    const pHits = raycaster.intersectObjects(enemyMeshes, false);

    if (pHits.length > 0 && pHits[0].distance < maxD) {
      const h = pHits[0];
      const isHS = h.object.userData.part === 'head';
      const baseDmg = isHS ? w.headshot : w.damage;
      const dmg = wId === 'sniper' && isHS ? 100 : (wId === 'smg' && isHS ? 20 : Math.round(baseDmg * dmgMult));

      hitPoints.push({ x: h.point.x, y: h.point.y, z: h.point.z });
      playerHitsOut.push({ id: h.object.userData.playerId, isHeadshot: isHS, damage: dmg });
      spawnBloodSplatter(h.point);
      spawnTracer(muzzleWorld, h.point, 0x58a6ff);
    } else if (wHits.length > 0) {
      const wh = wHits[0];
      const worldN = wh.face
        ? wh.face.normal.clone().transformDirection(wh.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      hitPoints.push({ x: wh.point.x, y: wh.point.y, z: wh.point.z });
      wallHitsOut.push({
        x: wh.point.x, y: wh.point.y, z: wh.point.z,
        nx: worldN.x, ny: worldN.y, nz: worldN.z
      });
      spawnWallImpact(wh.point, worldN);
      spawnTracer(muzzleWorld, wh.point, 0x58a6ff);
    } else {
      const endP = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 260);
      hitPoints.push({ x: endP.x, y: endP.y, z: endP.z });
      spawnTracer(muzzleWorld, endP, 0x58a6ff);
    }
  }

  socket.emit('shoot', {
    isMelee: false,
    weaponId: wId,
    origin: { x: muzzleWorld.x, y: muzzleWorld.y, z: muzzleWorld.z },
    hitPoints,
    wallHits: wallHitsOut,
    playerHits: playerHitsOut
  });
}

function throwCurrentGrenade() {
  const type = GRENADES[currentGrenadeIdx].id;
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  const origin = camera.position.clone().addScaledVector(dir, 0.7);
  const vel = dir.multiplyScalar(17).add(new THREE.Vector3(0, 4.5, 0));
  socket.emit('throwGrenade', {
    id: `${myId}_${Date.now()}`,
    type,
    origin: { x: origin.x, y: origin.y, z: origin.z },
    velocity: { x: vel.x, y: vel.y, z: vel.z }
  });
}

function spawnLocalGrenadeObject(data) {
  const colors = { frag: 0x22c55e, flash: 0xe2e8f0, molotov: 0xf97316, timed: 0xef4444 };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshStandardMaterial({
      color: colors[data.type] || 0xffffff,
      emissive: data.type === 'timed' ? 0x991b1b : 0x000000
    })
  );
  mesh.position.set(data.origin.x, data.origin.y, data.origin.z);
  scene.add(mesh);

  const fuse = data.type === 'timed' ? 5.0 : (data.type === 'flash' ? 2.0 : (data.type === 'frag' ? 2.2 : 99));
  activeGrenades.push({
    ...data,
    mesh,
    vel: new THREE.Vector3(data.velocity.x, data.velocity.y, data.velocity.z),
    timer: fuse,
    beepAccum: 0
  });
}

function detonateGrenade(g) {
  scene.remove(g.mesh);
  const pos = g.mesh.position.clone();

  if (g.type === 'flash') {
    soundEngine.playExplosion();
    const flashBall = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    flashBall.position.copy(pos);
    scene.add(flashBall);
    particles.push({ mesh: flashBall, vel: new THREE.Vector3(), gravity: 0, life: 0.25, maxLife: 0.25, grow: 4 });

    const dist = camera.position.distanceTo(pos);
    if (dist < 22) {
      const ray = new THREE.Raycaster(pos, camera.position.clone().sub(pos).normalize());
      const blk = ray.intersectObjects(obstacleMeshes, false);
      if (blk.length === 0 || blk[0].distance > dist) {
        const power = Math.max(0.25, 1 - dist / 22);
        flashBlindAlpha = Math.min(1, power * 1.15);
        soundEngine.playFlashbang(power);
      }
    }
    return;
  }

  if (g.type === 'molotov') {
    const fireMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.25, 20),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.55 })
    );
    fireMesh.position.set(pos.x, pos.y + 0.12, pos.z);
    scene.add(fireMesh);
    fireZones.push({ mesh: fireMesh, pos: pos.clone(), life: 7.0, tickAccum: 0, ownerId: g.throwerId });
    return;
  }

  soundEngine.playExplosion();
  const exp = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  exp.position.copy(pos);
  scene.add(exp);
  particles.push({ mesh: exp, vel: new THREE.Vector3(), gravity: 0, life: 0.35, maxLife: 0.35, grow: 12 });

  if (g.throwerId === myId) {
    const radius = g.type === 'timed' ? 10.5 : 8.5;
    const targets = [
      { id: myId, p: playerPos },
      ...[...remotePlayers.values()].filter(r => r.alive).map(r => ({ id: r.id, p: r.rig.root.position })),
      ...[...remoteBots.values()].filter(b => b.alive).map(b => ({ id: b.id, p: b.rig.root.position }))
    ];
    for (const t of targets) {
      const tp = t.p.clone().add(new THREE.Vector3(0, 1.0, 0));
      const d = tp.distanceTo(pos);
      if (d <= radius) {
        const ray = new THREE.Raycaster(pos, tp.clone().sub(pos).normalize());
        const blk = ray.intersectObjects(obstacleMeshes, false);
        if (blk.length === 0 || blk[0].distance > d) {
          const dmg = Math.round((1 - d / radius) * 100);
          if (dmg > 4) socket.emit('grenadeDamage', { targetId: t.id, damage: dmg, cause: g.type });
        }
      }
    }
  }
}

// ------------------------------------------------------------
// 13. حركة الاستعراض التكتيكي للكارامبيت (3 ثوانٍ) والأسلحة
// ------------------------------------------------------------
function updateInspectAnimation(dt) {
  inspectTimer = Math.max(0, inspectTimer - dt);
  const elapsed = INSPECT_DURATION - inspectTimer; // من 0.0 إلى 3.0 ثانية
  const ringPivot = viewmodelMesh?.userData?.ringPivot;

  if (activeSlot === 'knife' && ringPivot) {
    // 0.0 - 0.28ث: رفع الكارامبيت لمنتصف الرؤية
    if (elapsed < 0.28) {
      const t = elapsed / 0.28;
      const ease = 1 - Math.pow(1 - t, 3);
      gunHolder.position.set(
        THREE.MathUtils.lerp(0.25, 0.06, ease),
        THREE.MathUtils.lerp(-0.24, -0.09, ease),
        THREE.MathUtils.lerp(-0.45, -0.35, ease)
      );
      gunHolder.rotation.set(0.1 * ease, 0.35 * ease, -0.22 * ease);
      ringPivot.position.set(0, -0.04, 0.06);
      ringPivot.rotation.set(0, 0, 0);
    }
    // 0.28 - 1.85ث: دوران سريع متواصل حول حلقة المقبض (4 دورات كاملة)
    else if (elapsed < 1.85) {
      if (!inspectSwoosh1) { inspectSwoosh1 = true; soundEngine.playKnifeSwing(); }
      if (elapsed > 1.05 && !inspectSwoosh2) { inspectSwoosh2 = true; soundEngine.playKnifeSwing(); }

      const t = (elapsed - 0.28) / (1.85 - 0.28);
      const smooth = t * t * (3 - 2 * t);
      const spinAngle = smooth * Math.PI * 2 * 4; // 4 دورات سريعة حول الحلقة

      gunHolder.position.set(0.06, -0.09 + Math.sin(t * Math.PI * 4) * 0.012, -0.35);
      gunHolder.rotation.set(0.1 + Math.sin(t * Math.PI) * 0.08, 0.35, -0.22);
      ringPivot.position.set(0, -0.04, 0.06);
      ringPivot.rotation.set(-spinAngle, 0, 0);
    }
    // 1.85 - 2.55ث: قذف السكين للأعلى وقلبه في الهواء
    else if (elapsed < 2.55) {
      if (!inspectSwoosh3) { inspectSwoosh3 = true; soundEngine.playKnifeSwing(); }

      const t = (elapsed - 1.85) / (2.55 - 1.85);
      const arc = Math.sin(t * Math.PI);

      gunHolder.position.set(0.06, -0.09, -0.35);
      gunHolder.rotation.set(0.18 * arc, 0.35 * (1 - t * 0.5), -0.22 * (1 - t * 0.5));
      ringPivot.position.set(0, -0.04 + arc * 0.16, 0.06 - arc * 0.04);
      ringPivot.rotation.set(
        -t * Math.PI * 2,
        Math.sin(t * Math.PI) * 0.85,
        Math.sin(t * Math.PI) * 0.45
      );
    }
    // 2.55 - 3.00ث: إمساك السكين وتثبيته في اليد
    else {
      const t = (elapsed - 2.55) / (3.0 - 2.55);
      const ease = 1 - Math.pow(1 - t, 3);
      const catchDip = Math.sin(t * Math.PI) * 0.028;

      gunHolder.position.set(
        THREE.MathUtils.lerp(0.06, 0.25, ease),
        THREE.MathUtils.lerp(-0.09, -0.24, ease) - catchDip,
        THREE.MathUtils.lerp(-0.35, -0.45, ease)
      );
      gunHolder.rotation.set(
        THREE.MathUtils.lerp(0.1, 0, ease),
        THREE.MathUtils.lerp(0.18, 0, ease),
        THREE.MathUtils.lerp(-0.11, 0, ease)
      );
      ringPivot.position.set(0, -0.04 - catchDip * 0.5, 0.06);
      ringPivot.rotation.set(0, 0, 0);
    }

    if (inspectTimer <= 0) {
      ringPivot.position.set(0, -0.04, 0.06);
      ringPivot.rotation.set(0, 0, 0);
    }
  } else {
    // استعراض الأسلحة النارية (3 ثوانٍ)
    const t = elapsed / INSPECT_DURATION;
    const envelope = Math.sin(t * Math.PI);
    gunHolder.position.set(
      THREE.MathUtils.lerp(0.25, 0.08, envelope),
      THREE.MathUtils.lerp(-0.24, -0.14, envelope),
      THREE.MathUtils.lerp(-0.45, -0.35, envelope)
    );
    gunHolder.rotation.set(
      0.18 * envelope,
      Math.sin(t * Math.PI * 2) * 0.65 * envelope,
      -0.32 * envelope
    );
  }
}

// ------------------------------------------------------------
// 14. أحداث Socket.IO
// ------------------------------------------------------------
socket.on('joinError', (msg) => {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
});

socket.on('init', (data) => {
  myId = data.id;
  myName = data.self.name;
  myColor = data.self.color;
  myTeam = data.self.team;
  myHp = data.self.hp;
  isAlive = true;
  isKnocked = false;
  isParachuting = false;

  loadActiveMap(data.mapId, data.healPads || []);

  if (localRig) scene.remove(localRig.root);
  localRig = createCharacterRig({
    id: myId,
    name: myName,
    color: myColor,
    charId: profile.charId,
    suitId: profile.suitId,
    showNameTag: false
  });
  localRig.root.visible = false;
  scene.add(localRig.root);

  playerPos.set(data.self.x, data.self.y, data.self.z);
  maxAirY = playerPos.y;
  hudRoomCode.textContent = data.roomCode;
  updateHpUI();

  for (const p of data.players) {
    if (!remotePlayers.has(p.id)) remotePlayers.set(p.id, createRemotePlayerObject(p));
  }
  for (const b of data.bots || []) syncBotObject(b);

  hudPlayerCount.textContent = remotePlayers.size + 1;
  hudBotsAlive.textContent = [...remoteBots.values()].filter(b => b.alive).length;

  lobbyOverlay.classList.add('hidden');
  inWaitingRoom = true;
  waitingOverlay.classList.remove('hidden');
  waitRoomCode.textContent = data.roomCode;
  waitMapSelect.value = data.mapId;
  waitBotSelect.value = String(data.botCount ?? 10);
  waitBotLabel.textContent = String(data.botCount ?? 10);
  waitMapName.textContent = MAP_INFO[data.mapId]?.name || data.mapId;
  document.getElementById('startMatchBtn').textContent =
    data.phase === 'playing' ? '🚀 دخول الجولة الجارية' : '✈️ إقلاع الطائرة وبدء الجولة';
});

socket.on('lobbyState', (st) => {
  if (!inWaitingRoom && !inGame) return;
  waitRoomCode.textContent = st.roomCode;
  waitMapName.textContent = MAP_INFO[st.mapId]?.name || st.mapId;
  waitMapSelect.value = st.mapId;
  waitBotSelect.value = String(st.botCount ?? 10);
  waitBotLabel.textContent = String(st.botCount ?? 10);
  waitPlayerCount.textContent = st.players.length;

  waitPlayersList.innerHTML = st.players.map(p => {
    const cName = CHARACTERS.find(c => c.id === p.charId)?.name || 'مقاتل';
    const wName = WEAPONS[p.weaponId]?.name || 'بندقية';
    const tIcon = p.team === 'red' ? '🔴' : (p.team === 'blue' ? '🔵' : '⚔️');
    return `
      <div class="player-row-item">
        <span style="color:${p.color};font-weight:bold;">${tIcon} ${p.name} (مستوى ${p.level || 1})</span>
        <span>${cName} • ${wName}</span>
      </div>
    `;
  }).join('');
});

socket.on('roomMapChanged', (d) => {
  loadActiveMap(d.mapId, d.healPads || []);
  const me = d.players.find(p => p.id === myId);
  if (me) playerPos.set(me.x, me.y, me.z);
});

socket.on('matchStarted', (d) => {
  loadActiveMap(d.mapId, d.healPads || []);
  for (const b of d.bots || []) syncBotObject(b);
  hudBotsAlive.textContent = [...remoteBots.values()].filter(b => b.alive).length;

  currentPlanePath = d.planePath;
  if (currentPlanePath) {
    inPlane = true;
    airplaneMesh.visible = true;
    playerPos.set(currentPlanePath.startX, currentPlanePath.y, currentPlanePath.startZ);
    maxAirY = playerPos.y;
  } else {
    const me = d.players.find(p => p.id === myId);
    if (me) playerPos.set(me.x, me.y, me.z);
  }

  inWaitingRoom = false;
  inGame = true;
  isKnocked = false;
  waitingOverlay.classList.add('hidden');
  armoryOverlay.classList.add('hidden');
  settingsOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  lobbyMusic.pause();
  renderer.domElement.requestPointerLock();
});

socket.on('playerJoined', (p) => {
  if (p.id === myId || remotePlayers.has(p.id)) return;
  remotePlayers.set(p.id, createRemotePlayerObject(p));
  hudPlayerCount.textContent = remotePlayers.size + 1;
  addKillFeedItem(`انضم ${p.name} إلى الغرفة`, p.color);
  if (micOpen) createPeerConnection(p.id, true);
});

socket.on('playerLoadoutUpdated', (d) => {
  const rp = remotePlayers.get(d.id);
  if (!rp) return;
  if (d.team) rp.team = d.team;
  if (rp.charId !== d.charId || rp.suitId !== d.suitId) {
    rp.charId = d.charId;
    rp.suitId = d.suitId;
    rebuildRemoteRig(rp);
  }
  rp.danceId = d.danceId;
});

socket.on('playerLeft', ({ id, name }) => {
  const rp = remotePlayers.get(id);
  if (rp) {
    scene.remove(rp.rig.root);
    remotePlayers.delete(id);
  }
  if (peerConnections.has(id)) {
    peerConnections.get(id).close();
    peerConnections.delete(id);
  }
  hudPlayerCount.textContent = remotePlayers.size + 1;
  addKillFeedItem(`غادر ${name} الغرفة`, '#8b949e');
});

socket.on('stateUpdate', ({ players, bots }) => {
  for (const s of players || []) {
    if (s.id === myId) {
      myKills = s.kills;
      myDeaths = s.deaths;
      continue;
    }
    const rp = remotePlayers.get(s.id);
    if (!rp) continue;

    rp.targetPos.set(s.x, s.y, s.z);
    rp.targetYaw = s.yaw;
    rp.isSliding = s.isSliding;
    rp.isCrouching = s.isCrouching;
    rp.isKnocked = s.isKnocked;
    rp.inPlane = s.inPlane;
    rp.micOpen = s.micOpen;
    if (s.isDancing && !rp.isDancing) rp.danceTimer = 0;
    rp.isDancing = Boolean(s.isDancing);
    rp.isParachuting = Boolean(s.isParachuting);
    rp.activeSlot = s.activeSlot || 'primary';
    rp.danceId = s.danceId || 'rai';
    rp.alive = s.alive;
    rp.kills = s.kills;
    rp.deaths = s.deaths;
    rp.rig.root.visible = s.alive && !s.inPlane;
  }

  const activeBotIds = new Set();
  for (const b of bots || []) {
    activeBotIds.add(b.id);
    syncBotObject(b);
  }
  for (const [bid, rb] of remoteBots.entries()) {
    if (!activeBotIds.has(bid)) {
      scene.remove(rb.rig.root);
      remoteBots.delete(bid);
    }
  }
  hudBotsAlive.textContent = [...remoteBots.values()].filter(b => b.alive).length;
  if (showScoreboard) updateScoreboard();
});

socket.on('playerShot', ({ origin, hitPoints, wallHits }) => {
  const st = new THREE.Vector3(origin.x, origin.y, origin.z);
  for (const hp of hitPoints || []) spawnTracer(st, new THREE.Vector3(hp.x, hp.y, hp.z), 0xff6b81);
  for (const wh of wallHits || []) {
    spawnWallImpact(new THREE.Vector3(wh.x, wh.y, wh.z), new THREE.Vector3(wh.nx, wh.ny, wh.nz));
  }
});

socket.on('hitConfirm', ({ isHeadshot }) => {
  soundEngine.playHitmarker(isHeadshot);
  hitmarker.classList.add('active');
  setTimeout(() => hitmarker.classList.remove('active'), 110);
});

socket.on('coinReward', ({ coins, isHeadshot, isBotKill }) => {
  addXpAndResources(isHeadshot ? 60 : 40, coins);
  const label = isBotKill ? 'قتل بوت' : (isHeadshot ? 'قتل في الرأس!' : 'قتل في الجسم');
  showCoinToast(`🪙 +${coins} عملة (${label})`);
});

socket.on('playerDamaged', ({ hp, hitPos }) => {
  myHp = hp;
  updateHpUI();
  if (hitPos) spawnBloodSplatter(new THREE.Vector3(hitPos.x, hitPos.y, hitPos.z));
  damageFlash.classList.add('active');
  setTimeout(() => damageFlash.classList.remove('active'), 160);
});

socket.on('playerKnocked', ({ id, name, attackerName }) => {
  addKillFeedItem(`🩸 ${attackerName} أسقط ${name} (Knock)`, '#f97316');
  if (id === myId) {
    cancelInspect();
    isKnocked = true;
    isSprinting = false;
    isSliding = false;
    isAiming = false;
    isParachuting = false;
    setDancingState(false);
    myHp = 100;
    updateHpUI();
    knockedBanner.classList.remove('hidden');
  }
});

socket.on('playerRevived', ({ id, hp, reviverName }) => {
  if (id === myId) {
    isKnocked = false;
    myHp = hp;
    updateHpUI();
    knockedBanner.classList.add('hidden');
    addKillFeedItem(`❤️ أحياك ${reviverName}`, '#22c55e');
  }
});

socket.on('playerHealed', ({ hp }) => {
  myHp = hp;
  updateHpUI();
});

socket.on('grenadeThrown', (data) => spawnLocalGrenadeObject(data));

socket.on('playerKilled', (d) => {
  if (d.cause === 'fall') {
    addKillFeedItem(`${d.victimName} سقط من ارتفاع شاهق`, '#94a3b8');
  } else if (d.cause === 'bleed') {
    addKillFeedItem(`نزف ${d.victimName} حتى الموت`, '#dc2626');
  } else if (d.cause && d.cause !== 'bot') {
    addKillFeedItem(`${d.killerName} فجّر ${d.victimName}`, d.killerColor);
  } else {
    addKillFeedItem(`${d.killerName} قضى على ${d.victimName}${d.isHeadshot ? ' 🎯' : ''}`, d.killerColor);
  }

  if (d.victimId === myId) {
    cancelInspect();
    isAlive = false;
    isKnocked = false;
    isSliding = false;
    isCrouching = false;
    isParachuting = false;
    isAiming = false;
    canDeployParachute = false;
    localChuteMesh.visible = false;
    parachutePrompt.classList.add('hidden');
    healPrompt.classList.add('hidden');
    knockedBanner.classList.add('hidden');
    revivePrompt.classList.add('hidden');
    setDancingState(false);
    myHp = 0;
    updateHpUI();
    deathText.textContent = d.cause === 'fall'
      ? 'سقطت من ارتفاع شاهق — إعادة الظهور خلال 3 ثوانٍ...'
      : `قضى عليك ${d.killerName} — إعادة الظهور خلال 3 ثوانٍ...`;
    deathOverlay.classList.remove('hidden');
  }
});

socket.on('playerRespawned', (d) => {
  if (d.id === myId) {
    playerPos.set(d.x, d.y, d.z);
    maxAirY = playerPos.y;
    velocityY = 0;
    jumpsUsed = 0;
    myHp = d.hp;
    isAlive = true;
    isKnocked = false;
    isParachuting = false;
    canDeployParachute = false;
    healTimer = 0;
    setDancingState(false);
    updateHpUI();
    deathOverlay.classList.add('hidden');
    knockedBanner.classList.add('hidden');
  } else {
    const rp = remotePlayers.get(d.id);
    if (rp) {
      rp.rig.root.position.set(d.x, d.y, d.z);
      rp.targetPos.set(d.x, d.y, d.z);
      rp.isDancing = false;
      rp.isParachuting = false;
      rp.isKnocked = false;
      rp.alive = true;
      rp.rig.root.visible = true;
    }
  }
});

setInterval(() => {
  if (!inGame || !isAlive) return;
  socket.emit('playerUpdate', {
    x: playerPos.x,
    y: playerPos.y,
    z: playerPos.z,
    yaw: isDancing ? danceFacingYaw : yaw,
    pitch,
    isSliding,
    isCrouching,
    isDancing,
    isParachuting,
    inPlane,
    activeSlot,
    danceId: profile.danceId
  });
}, 50);

// ------------------------------------------------------------
// 15. الحلقة الرئيسية (60 FPS)
// ------------------------------------------------------------
let prevTime = performance.now();
let bobTimer = 0;
let playXpAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  if (flashBlindAlpha > 0) {
    flashBlindAlpha = Math.max(0, flashBlindAlpha - dt * 0.28);
    flashbangOverlay.style.opacity = flashBlindAlpha;
  }

  if (currentPlanePath && inGame) {
    const t = (Date.now() - currentPlanePath.startedAt) / (currentPlanePath.duration * 1000);
    if (t < 1.0) {
      airplaneMesh.visible = true;
      const px = THREE.MathUtils.lerp(currentPlanePath.startX, currentPlanePath.endX, t);
      const pz = THREE.MathUtils.lerp(currentPlanePath.startZ, currentPlanePath.endZ, t);
      airplaneMesh.position.set(px, currentPlanePath.y, pz);
      airplaneMesh.lookAt(currentPlanePath.endX, currentPlanePath.y, currentPlanePath.endZ);
      airplaneMesh.rotateY(Math.PI);

      if (inPlane) {
        playerPos.set(px, currentPlanePath.y, pz);
        maxAirY = playerPos.y;
      }
    } else {
      airplaneMesh.visible = false;
      if (inPlane) {
        inPlane = false;
        isGrounded = false;
        velocityY = -2.0;
        planePrompt.classList.add('hidden');
      }
    }
  }

  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.vel.y += GRAVITY * 0.8 * dt;
    const nextPos = g.mesh.position.clone().addScaledVector(g.vel, dt);
    const ray = new THREE.Raycaster(g.mesh.position, g.vel.clone().normalize());
    const hit = ray.intersectObjects(obstacleMeshes, false);

    if (hit.length > 0 && hit[0].distance < g.vel.length() * dt + 0.15) {
      if (g.type === 'molotov') {
        g.mesh.position.copy(hit[0].point);
        detonateGrenade(g);
        activeGrenades.splice(i, 1);
        continue;
      }
      const n = hit[0].face.normal.clone().transformDirection(hit[0].object.matrixWorld);
      g.vel.reflect(n).multiplyScalar(0.45);
    } else if (nextPos.y <= 0.15) {
      nextPos.y = 0.15;
      if (g.type === 'molotov') {
        g.mesh.position.copy(nextPos);
        detonateGrenade(g);
        activeGrenades.splice(i, 1);
        continue;
      }
      g.vel.y = Math.abs(g.vel.y) * 0.45;
      g.vel.x *= 0.7;
      g.vel.z *= 0.7;
      g.mesh.position.copy(nextPos);
    } else {
      g.mesh.position.copy(nextPos);
    }

    if (g.type === 'timed') {
      g.beepAccum += dt;
      if (g.beepAccum >= 1.0) {
        g.beepAccum = 0;
        soundEngine.playBeep();
      }
    }
    g.timer -= dt;
    if (g.timer <= 0) {
      detonateGrenade(g);
      activeGrenades.splice(i, 1);
    }
  }

  for (let i = fireZones.length - 1; i >= 0; i--) {
    const f = fireZones[i];
    f.life -= dt;
    f.tickAccum += dt;
    f.mesh.scale.y = 0.8 + Math.sin(now * 0.02) * 0.35;
    if (f.tickAccum >= 0.5) {
      f.tickAccum = 0;
      if (isAlive && inGame && !inPlane && playerPos.distanceTo(f.pos) < 4.4 && Math.abs(playerPos.y - f.pos.y) < 1.8) {
        socket.emit('grenadeDamage', { targetId: myId, damage: 9, cause: 'molotov' });
      }
    }
    if (f.life <= 0) {
      scene.remove(f.mesh);
      fireZones.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y += p.gravity * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.grow > 0) p.mesh.scale.addScalar(p.grow * dt);
    if (p.mesh.material.transparent) p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) {
      scene.remove(tracers[i].line);
      tracers.splice(i, 1);
    }
  }

  if (inGame && isAlive) {
    playXpAccum += dt;
    if (playXpAccum >= 15) {
      playXpAccum = 0;
      addXpAndResources(15, 10);
    }

    planePrompt.classList.toggle('hidden', !inPlane);

    if (inPlane) {
      gunHolder.visible = false;
      crosshair.classList.add('hidden');
      const lt = airplaneMesh.position.clone();
      const ld = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize();
      camera.position.copy(lt).sub(ld.multiplyScalar(28));
      camera.lookAt(lt);
      slideStatus.textContent = '✈️ داخل الطائرة';
    } else if (isDancing) {
      parachutePrompt.classList.add('hidden');
      healPrompt.classList.add('hidden');
      revivePrompt.classList.add('hidden');
      localChuteMesh.visible = false;
      danceTimer += dt;
      if (localRig) {
        localRig.root.position.copy(playerPos);
        localRig.root.rotation.y = danceFacingYaw;
        applyDancePose(localRig, danceTimer, profile.danceId);
      }
      const lt = new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z);
      const ld = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize();
      thirdPersonRay.set(lt, ld.clone().negate());
      const hits = thirdPersonRay.intersectObjects(obstacleMeshes, false);
      const dist = hits.length > 0 && hits[0].distance < 3.4 ? Math.max(0.9, hits[0].distance - 0.25) : 3.4;
      const cp = lt.clone().sub(ld.multiplyScalar(dist));
      cp.y = Math.max(playerPos.y + 0.35, cp.y);
      camera.position.copy(cp);
      camera.lookAt(lt);
      camera.fov = THREE.MathUtils.lerp(camera.fov, BASE_FOV, dt * 10);
      camera.updateProjectionMatrix();
      slideStatus.textContent = 'وضع الرقص (منظور 3)';
    } else if (isClimbing) {
      climbTimer -= dt;
      const p = 1 - Math.max(0, climbTimer / 0.22);
      playerPos.lerpVectors(climbStartPos, climbTargetPos, p);
      camera.position.set(playerPos.x, playerPos.y + NORMAL_EYE_HEIGHT, playerPos.z);
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      if (climbTimer <= 0) {
        isClimbing = false;
        isGrounded = true;
        jumpsUsed = 0;
        maxAirY = playerPos.y;
      }
    } else {
      const kb = settings.keybinds;
      if (isSprinting && (!keys[kb.forward] || keys[kb.backward])) isSprinting = false;

      let speed = WALK_SPEED;
      let moveVec = new THREE.Vector3();
      if (isPointerLocked) {
        if (isKnocked) {
          moveVec = getMoveDirection();
          speed = KNOCK_CRAWL_SPEED;
        } else if (isSliding) {
          slideTimer -= dt;
          speed = 11.5 + 8.5 * Math.max(0, slideTimer / SLIDE_DURATION);
          moveVec.copy(slideDir);
          if (slideTimer <= 0) {
            isSliding = false;
            slideCooldown = SLIDE_COOLDOWN_TIME;
          }
        } else {
          moveVec = getMoveDirection();
          if (isParachuting) speed = 13.0;
          else if (!isGrounded && velocityY < -5) speed = 12.0;
          else if (isCrouching) speed = CROUCH_SPEED;
          else if (isSprinting && keys[kb.forward]) speed = SPRINT_SPEED;
          if (slideCooldown > 0) slideCooldown = Math.max(0, slideCooldown - dt);
        }
      }

      const curH = isKnocked ? 0.9 : (isSliding ? 1.0 : (isCrouching ? 1.25 : 1.85));
      playerPos.x += moveVec.x * speed * dt;
      playerPos.z += moveVec.z * speed * dt;
      resolveHorizontalCollisions(playerPos, curH);
      if (isPointerLocked) tryLedgeClimb(moveVec);

      playerPos.x = Math.max(-mapBounds.halfW, Math.min(mapBounds.halfW, playerPos.x));
      playerPos.z = Math.max(-mapBounds.halfD, Math.min(mapBounds.halfD, playerPos.z));

      const prevY = playerPos.y;
      velocityY = isParachuting
        ? THREE.MathUtils.lerp(velocityY, -4.5, Math.min(1, dt * 8))
        : velocityY + GRAVITY * dt;
      playerPos.y += velocityY * dt;
      resolveCeilingCollision(playerPos, prevY, curH);

      const floorH = getGroundHeightAt(playerPos);
      if (playerPos.y <= floorH) {
        if (!isGrounded) {
          const fallD = maxAirY - floorH;
          if (!isParachuting && fallD > SAFE_FALL_HEIGHT) {
            const dmg = Math.min(100, Math.round((fallD - SAFE_FALL_HEIGHT) * 6.5));
            if (dmg > 0) socket.emit('fallDamage', { damage: dmg });
          }
        }
        playerPos.y = floorH;
        velocityY = 0;
        isGrounded = true;
        jumpsUsed = 0;
        isParachuting = false;
        canDeployParachute = false;
        maxAirY = floorH;
      } else {
        isGrounded = false;
        if (playerPos.y > maxAirY) maxAirY = playerPos.y;
        canDeployParachute =
          !isParachuting &&
          !isKnocked &&
          (maxAirY - floorH >= THREE_STORIES_HEIGHT) &&
          (playerPos.y - floorH >= 2.0) &&
          velocityY < -1.2;
      }

      parachutePrompt.classList.toggle('hidden', !canDeployParachute);
      localChuteMesh.visible = isParachuting;
      if (isParachuting) {
        localChuteMesh.position.set(playerPos.x, playerPos.y + 2.35, playerPos.z);
        localChuteMesh.rotation.y = yaw;
      }

      let nearKnocked = null;
      if (!isKnocked && myTeam !== 'solo') {
        for (const rp of remotePlayers.values()) {
          if (rp.alive && rp.isKnocked && rp.team === myTeam) {
            if (rp.rig.root.position.distanceTo(playerPos) < 3.0) {
              nearKnocked = rp;
              break;
            }
          }
        }
      }
      if (nearKnocked) {
        if (keys[settings.keybinds.revive]) {
          reviveTimer += dt;
          const pct = Math.min(100, Math.round((reviveTimer / 3.5) * 100));
          revivePrompt.textContent = `❤️ جاري إحياء ${nearKnocked.name}... (${pct}%)`;
          if (reviveTimer >= 3.5) {
            socket.emit('revivePlayer', { targetId: nearKnocked.id });
            reviveTimer = 0;
          }
        } else {
          reviveTimer = 0;
          revivePrompt.textContent = `❤️ اضغط مطولاً E لإحياء ${nearKnocked.name}`;
        }
        revivePrompt.classList.remove('hidden');
      } else {
        reviveTimer = 0;
        revivePrompt.classList.add('hidden');
      }

      let inHeal = false;
      for (const hpPad of currentHealPads) {
        const dx = playerPos.x - hpPad.x;
        const dz = playerPos.z - hpPad.z;
        if (dx * dx + dz * dz < 4.84 && Math.abs(playerPos.y - hpPad.y) < 1.6) {
          inHeal = true;
          break;
        }
      }
      if (inHeal && myHp < 100 && isGrounded && !isKnocked) {
        if (healTimer === 0) healEntryHp = myHp;
        healTimer = Math.min(60, healTimer + dt);
        const targetHp = Math.min(100, Math.round(healEntryHp + (100 - healEntryHp) * (healTimer / 60)));
        if (targetHp > myHp) socket.emit('healProgress', { amount: targetHp - myHp });
        healPrompt.textContent = `💚 نقطة علاج — ${Math.floor(healTimer)} / 60 ثانية (${myHp}/100)`;
        healPrompt.classList.remove('hidden');
      } else {
        healTimer = 0;
        healPrompt.classList.add('hidden');
      }

      const targetEye = isKnocked
        ? KNOCK_EYE_HEIGHT
        : (isSliding ? SLIDE_EYE_HEIGHT : (isCrouching ? CROUCH_EYE_HEIGHT : NORMAL_EYE_HEIGHT));
      currentEyeHeight += (targetEye - currentEyeHeight) * Math.min(1, dt * 14);

      const sc = SCOPES[currentScopeIdx];
      const targetFov = isAiming
        ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) / sc.zoom))
        : BASE_FOV;
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * settings.adsSpeed));
      camera.updateProjectionMatrix();

      const useLensOverlay = isAiming && sc.id !== 'holo' && activeSlot !== 'knife' && !isKnocked;
      scopeOverlay.classList.toggle('hidden', !useLensOverlay);
      scopeLabelOverlay.textContent = sc.label;
      holoReticle.classList.toggle('hidden', !(isAiming && sc.id === 'holo' && activeSlot !== 'knife' && !isKnocked));
      crosshair.classList.toggle('hidden', useLensOverlay || isKnocked);
      gunHolder.visible = !useLensOverlay && !isKnocked;

      if (moveVec.lengthSq() > 0 && isGrounded && !isSliding) bobTimer += dt * (isSprinting ? 14 : 9);
      else bobTimer = 0;

      gunRecoilZ = Math.max(-0.2, gunRecoilZ - dt * 0.55);
      if (gunRecoilZ < 0 && activeSlot !== 'knife') gunRecoilZ = 0;
      if (activeSlot === 'knife' && gunRecoilZ < 0) gunRecoilZ = Math.min(0, gunRecoilZ + dt * 0.7);
      gunRecoilPitch = Math.max(0, gunRecoilPitch - dt * 0.45);

      if (inspectTimer > 0) {
        updateInspectAnimation(dt);
      } else {
        const tx = isAiming && sc.id === 'holo' ? 0 : 0.25;
        const ty = isAiming && sc.id === 'holo' ? -0.14 : -0.24;
        const tz = isAiming && sc.id === 'holo' ? -0.34 : -0.45;
        gunHolder.position.x = THREE.MathUtils.lerp(gunHolder.position.x, tx + Math.cos(bobTimer * 0.5) * 0.008, Math.min(1, dt * settings.adsSpeed));
        gunHolder.position.y = THREE.MathUtils.lerp(gunHolder.position.y, ty + Math.abs(Math.sin(bobTimer)) * 0.011, Math.min(1, dt * settings.adsSpeed));
        gunHolder.position.z = tz + gunRecoilZ;
        gunHolder.rotation.set(gunRecoilPitch, 0, isSliding ? 0.25 : 0);
      }

      camera.position.set(playerPos.x, playerPos.y + currentEyeHeight, playerPos.z);
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, isSliding ? -0.08 : 0, dt * 12);

      slideStatus.textContent = isKnocked
        ? '🩸 ساقط (Knock)'
        : (isParachuting ? '🪂 باراشوت' : (isSliding ? 'تزحلق' : (isCrouching ? 'جلوس (C)' : (isSprinting ? 'ركض تلقائي' : 'عادي'))));

      tryShoot(now, false);
    }
  }

  for (const rp of remotePlayers.values()) {
    const prevP = rp.rig.root.position.clone();
    rp.rig.root.position.lerp(rp.targetPos, Math.min(1, dt * 16));
    rp.rig.root.rotation.y = lerpAngle(rp.rig.root.rotation.y, rp.targetYaw, Math.min(1, dt * 16));
    if (rp.isDancing) {
      rp.danceTimer += dt;
      applyDancePose(rp.rig, rp.danceTimer, rp.danceId);
    } else {
      const spd = dt > 0 ? prevP.distanceTo(rp.rig.root.position) / dt : 0;
      if (spd > 0.4) rp.walkPhase += dt * 11;
      applyMovementPose(
        rp.rig,
        {
          isSliding: rp.isSliding,
          isCrouching: rp.isCrouching,
          isKnocked: rp.isKnocked,
          isParachuting: rp.isParachuting,
          micOpen: rp.micOpen,
          activeSlot: rp.activeSlot,
          moveSpeed: spd,
          walkPhase: rp.walkPhase
        },
        dt
      );
    }
  }

  for (const rb of remoteBots.values()) {
    if (!rb.alive) continue;
    const prevP = rb.rig.root.position.clone();
    rb.rig.root.position.lerp(rb.targetPos, Math.min(1, dt * 12));
    rb.rig.root.rotation.y = lerpAngle(rb.rig.root.rotation.y, rb.targetYaw, Math.min(1, dt * 12));
    const spd = dt > 0 ? prevP.distanceTo(rb.rig.root.position) / dt : 0;
    if (spd > 0.3) rb.walkPhase += dt * 10;
    applyMovementPose(
      rb.rig,
      { isSliding: false, isCrouching: false, isKnocked: false, isParachuting: false, micOpen: false, activeSlot: 'primary', moveSpeed: spd, walkPhase: rb.walkPhase },
      dt
    );
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);