const express = require('express');
const http = require('http');
const fs = require('fs');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.json());

const publicDir = path.join(__dirname, 'public');
const audioDir = path.join(publicDir, 'audio');
const dataDir = path.join(__dirname, 'data');
const usersFile = path.join(dataDir, 'users.json');

if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, JSON.stringify({ users: {} }, null, 2));

app.use(express.static(publicDir));

// قراءة وحفظ حسابات الجيميل والأصدقاء
function readUsersDB() {
  try {
    return JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  } catch {
    return { users: {} };
  }
}

function writeUsersDB(db) {
  try {
    fs.writeFileSync(usersFile, JSON.stringify(db, null, 2));
  } catch {}
}

function generatePlayerId() {
  return 'ID-' + Math.floor(100000 + Math.random() * 900000);
}

// خريطة المستخدمين المتصلين حالياً لعرض حالة الأصدقاء والغرفة
const onlineByPlayerId = new Map(); // playerId -> { socketId, name, roomCode, gmail }

app.get('/api/audio-tracks', (req, res) => {
  try {
    const files = fs.readdirSync(audioDir)
      .filter(f => f.toLowerCase().endsWith('.mp3'))
      .sort();
    res.json({ tracks: files });
  } catch {
    res.json({ tracks: [] });
  }
});

// تسجيل الدخول بالجيميل وحفظ الـ ID والأصدقاء
app.post('/api/auth/login', (req, res) => {
  const rawGmail = String(req.body?.gmail || '').trim().toLowerCase();
  const rawName = String(req.body?.name || '').trim().slice(0, 18);

  if (!rawGmail || !rawGmail.includes('@')) {
    return res.status(400).json({ error: 'يرجى إدخال بريد Gmail صحيح' });
  }

  const db = readUsersDB();
  let user = db.users[rawGmail];
  if (!user) {
    let pid = generatePlayerId();
    const existingIds = new Set(Object.values(db.users).map(u => u.playerId));
    while (existingIds.has(pid)) pid = generatePlayerId();

    user = {
      gmail: rawGmail,
      playerId: pid,
      name: rawName || rawGmail.split('@')[0].slice(0, 16),
      friends: []
    };
    db.users[rawGmail] = user;
    writeUsersDB(db);
  } else if (rawName) {
    user.name = rawName;
    writeUsersDB(db);
  }

  res.json({ user });
});

// إضافة صديق عبر الـ ID أو الجيميل
app.post('/api/friends/add', (req, res) => {
  const gmail = String(req.body?.gmail || '').trim().toLowerCase();
  const query = String(req.body?.query || '').trim();
  if (!gmail || !query) {
    return res.status(400).json({ error: 'بيانات غير مكتملة' });
  }

  const db = readUsersDB();
  const me = db.users[gmail];
  if (!me) return res.status(404).json({ error: 'يجب تسجيل الدخول بالجيميل أولاً' });

  const qLower = query.toLowerCase();
  const qUpper = query.toUpperCase();
  const target = Object.values(db.users).find(
    u => u.gmail.toLowerCase() === qLower || u.playerId.toUpperCase() === qUpper
  );

  if (!target) {
    return res.status(404).json({ error: 'لم يتم العثور على لاعب بهذا الـ ID أو الجيميل' });
  }
  if (target.playerId === me.playerId) {
    return res.status(400).json({ error: 'لا يمكنك إضافة نفسك' });
  }

  if (!me.friends.includes(target.playerId)) {
    me.friends.push(target.playerId);
    writeUsersDB(db);
  }

  res.json({ ok: true, added: { playerId: target.playerId, name: target.name } });
});

app.get('/api/friends/:gmail', (req, res) => {
  const gmail = String(req.params.gmail || '').trim().toLowerCase();
  const db = readUsersDB();
  const me = db.users[gmail];
  if (!me) return res.json({ friends: [] });

  const list = me.friends.map(fid => {
    const u = Object.values(db.users).find(x => x.playerId === fid);
    const live = onlineByPlayerId.get(fid);
    return {
      playerId: fid,
      name: live?.name || u?.name || fid,
      gmail: u?.gmail || '',
      online: Boolean(live),
      roomCode: live?.roomCode || null
    };
  });

  res.json({ friends: list });
});

const PORT = process.env.PORT || 3000;
const TICK_RATE = 20;
const MAX_PLAYERS_PER_ROOM = 16;

const PLAYER_COLORS = [
  '#ff4757', '#1e90ff', '#2ed573', '#ffa502',
  '#a55eea', '#00d2d3', '#ff6b81', '#eccc68',
  '#7bed9f', '#70a1ff', '#ff7f50', '#e84393'
];

// خرائط مكبرة 100 ضعف مساحةً (10 أضعاف الطول × 10 أضعاف العرض)
const MAPS_META = {
  classic: {
    name: 'الساحة الكلاسيكية (100×)',
    isLarge: false,
    halfW: 390,
    halfD: 390,
    spawns: [
      { x: -250, y: 0, z: -250 }, { x: 250, y: 0, z: 250 },
      { x: -250, y: 0, z: 250 }, { x: 250, y: 0, z: -250 },
      { x: 0, y: 0, z: -280 }, { x: 0, y: 0, z: 280 },
      { x: -280, y: 0, z: 0 }, { x: 280, y: 0, z: 0 }
    ],
    cornerHeals: [
      { x: -350, y: 0, z: -350 }, { x: 350, y: 0, z: -350 },
      { x: -350, y: 0, z: 350 }, { x: 350, y: 0, z: 350 }
    ]
  },
  urban: {
    name: 'المجمع الحضري (100×)',
    isLarge: true,
    halfW: 500,
    halfD: 500,
    spawns: [
      { x: -360, y: 0, z: -360 }, { x: 360, y: 0, z: 360 },
      { x: -360, y: 0, z: 360 }, { x: 360, y: 0, z: -360 },
      { x: -120, y: 0, z: 0 }, { x: 120, y: 0, z: 0 }
    ]
  },
  desert: {
    name: 'القلعة الصحراوية (100×)',
    isLarge: true,
    halfW: 600,
    halfD: 600,
    spawns: [
      { x: -420, y: 0, z: 0 }, { x: 420, y: 0, z: 0 },
      { x: 0, y: 0, z: -420 }, { x: 0, y: 0, z: 420 },
      { x: -220, y: 0, z: -220 }, { x: 220, y: 0, z: 220 }
    ]
  },
  neon: {
    name: 'الحي الليلي النيون (100×)',
    isLarge: false,
    halfW: 450,
    halfD: 450,
    spawns: [
      { x: 0, y: 0, z: -340 }, { x: 0, y: 0, z: 340 },
      { x: -340, y: 0, z: 0 }, { x: 340, y: 0, z: 0 }
    ],
    cornerHeals: [
      { x: -400, y: 0, z: -400 }, { x: 400, y: 0, z: -400 },
      { x: -400, y: 0, z: 400 }, { x: 400, y: 0, z: 400 }
    ]
  },
  harbor: {
    name: 'المرفأ الصناعي (100×)',
    isLarge: true,
    halfW: 630,
    halfD: 530,
    spawns: [
      { x: -460, y: 0, z: -360 }, { x: 460, y: 0, z: 360 },
      { x: -460, y: 0, z: 360 }, { x: 460, y: 0, z: -360 }
    ]
  }
};

function generateHealPads(mapId) {
  const meta = MAPS_META[mapId] || MAPS_META.classic;
  if (!meta.isLarge && meta.cornerHeals) {
    return meta.cornerHeals.map((p, idx) => ({ id: `h_${idx}`, ...p }));
  }
  const pads = [];
  for (let i = 0; i < 10; i++) {
    pads.push({
      id: `h_${i}`,
      x: Math.round((Math.random() * 2 - 1) * (meta.halfW - 60)),
      y: 0,
      z: Math.round((Math.random() * 2 - 1) * (meta.halfD - 60))
    });
  }
  return pads;
}

function generatePlanePath(mapId) {
  const meta = MAPS_META[mapId] || MAPS_META.classic;
  const edgeX = meta.halfW * 0.92;
  const edgeZ = meta.halfD * 0.92;
  const diag = Math.random() > 0.5;
  const flip = Math.random() > 0.5 ? 1 : -1;
  return {
    startX: diag ? -edgeX * flip : (Math.random() * 0.5 - 0.25) * edgeX,
    startZ: diag ? -edgeZ * flip : -edgeZ * flip,
    endX: diag ? edgeX * flip : (Math.random() * 0.5 - 0.25) * edgeX,
    endZ: diag ? edgeZ * flip : edgeZ * flip,
    y: 95,
    duration: 28,
    startedAt: Date.now()
  };
}

function createBotsForRoom(room, count) {
  room.bots.clear();
  const meta = MAPS_META[room.mapId] || MAPS_META.classic;
  const charIds = ['m1', 'm2', 'm3', 'm4', 'm5', 'f1', 'f2', 'f3', 'f4', 'f5'];
  const n = Math.max(0, Math.min(50, Number(count) || 0));

  for (let i = 0; i < n; i++) {
    const id = `bot_${i + 1}`;
    const bx = (Math.random() * 2 - 1) * (meta.halfW - 45);
    const bz = (Math.random() * 2 - 1) * (meta.halfD - 45);
    room.bots.set(id, {
      id,
      isBot: true,
      name: `بوت_${i + 1}`,
      color: '#fb923c',
      charId: charIds[i % charIds.length],
      suitId: i % 10,
      x: bx,
      y: 0,
      z: bz,
      yaw: Math.random() * Math.PI * 2,
      tx: bx + (Math.random() * 80 - 40),
      tz: bz + (Math.random() * 80 - 40),
      hp: 100,
      alive: true,
      respawnsLeft: 2, // يعيد إحياء نفسه مرتين فقط، والثالثة يموت نهائياً
      permanentlyDead: false,
      lastShotAt: 0
    });
  }
}

const rooms = new Map();

function getOrCreateRoom(roomCode, requestedMapId, botCount = 10) {
  if (!rooms.has(roomCode)) {
    const validMap = MAPS_META[requestedMapId] ? requestedMapId : 'classic';
    const room = {
      mapId: validMap,
      phase: 'waiting',
      botCount: Math.max(0, Math.min(50, Number(botCount) || 0)),
      healPads: generateHealPads(validMap),
      planePath: null,
      players: new Map(),
      bots: new Map()
    };
    rooms.set(roomCode, room);
  }
  return rooms.get(roomCode);
}

function pickColor(room) {
  const used = new Set([...room.players.values()].map(p => p.color));
  for (const c of PLAYER_COLORS) {
    if (!used.has(c)) return c;
  }
  return PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];
}

function getRandomSpawn(mapId) {
  const meta = MAPS_META[mapId] || MAPS_META.classic;
  const sp = meta.spawns[Math.floor(Math.random() * meta.spawns.length)];
  return {
    x: sp.x + (Math.random() * 8 - 4),
    y: sp.y,
    z: sp.z + (Math.random() * 8 - 4)
  };
}

function respawnPlayer(roomCode, player) {
  const r = rooms.get(roomCode);
  if (!r || !r.players.has(player.id)) return;
  const sp = getRandomSpawn(r.mapId);
  Object.assign(player, {
    x: sp.x, y: sp.y, z: sp.z, hp: 100, alive: true,
    isKnocked: false, bleedTimer: 0,
    isSliding: false, isCrouching: false, isDancing: false,
    isParachuting: false, inPlane: false
  });
  io.to(roomCode).emit('playerRespawned', {
    id: player.id, x: player.x, y: player.y, z: player.z, hp: 100
  });
}

function broadcastLobbyState(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  io.to(roomCode).emit('lobbyState', {
    roomCode,
    mapId: room.mapId,
    phase: room.phase,
    botCount: room.botCount,
    players: [...room.players.values()]
  });
}

function handlePlayerFatalOrKnock(roomCode, room, target, attacker, { isHeadshot = false, weaponId = 'rifle', cause = null } = {}) {
  const isSniperHeadshot = weaponId === 'sniper' && isHeadshot;
  const hasAliveTeammate = target.team !== 'solo' && [...room.players.values()].some(
    p => p.id !== target.id && p.team === target.team && p.alive && !p.isKnocked
  );

  // السقوط (Knock) إذا كان لديه زميل حي ولم تكن طلقة قناصة في الرأس
  if (!target.isKnocked && hasAliveTeammate && !isSniperHeadshot && cause !== 'fall') {
    target.isKnocked = true;
    target.hp = 100; // نقاط النزيف
    target.isSliding = false;
    target.isDancing = false;
    target.isParachuting = false;
    io.to(roomCode).emit('playerKnocked', {
      id: target.id,
      name: target.name,
      attackerName: attacker?.name || 'العدو'
    });
    return;
  }

  // موت فعلي
  target.alive = false;
  target.isKnocked = false;
  target.deaths += 1;
  target.isSliding = false;
  target.isCrouching = false;
  target.isDancing = false;
  target.isParachuting = false;

  if (attacker && attacker.id !== target.id) {
    attacker.kills += 1;
    // العملات: 10 للقتل + 10 للرأس أو +5 للجسم
    const bonus = isHeadshot ? 10 : 5;
    io.to(attacker.id).emit('coinReward', {
      coins: 10 + bonus,
      isHeadshot,
      isBotKill: false
    });
  }

  io.to(roomCode).emit('playerKilled', {
    killerId: attacker?.id || target.id,
    killerName: cause === 'fall' ? 'الجاذبية' : (attacker?.name || 'العدو'),
    killerColor: cause === 'fall' ? '#94a3b8' : (attacker?.color || '#ff4757'),
    victimId: target.id,
    victimName: target.name,
    victimColor: target.color,
    isHeadshot,
    cause
  });

  setTimeout(() => respawnPlayer(roomCode, target), 3000);
}

io.on('connection', (socket) => {
  let currentRoomCode = null;
  let myPlayerId = null;

  function removeCurrentPlayer() {
    if (!currentRoomCode) return;
    const code = currentRoomCode;
    currentRoomCode = null;
    socket.leave(code);
    const room = rooms.get(code);
    if (!room) return;

    const player = room.players.get(socket.id);
    if (player) {
      room.players.delete(socket.id);
      socket.to(code).emit('playerLeft', { id: socket.id, name: player.name });
      if (myPlayerId && onlineByPlayerId.has(myPlayerId)) {
        const entry = onlineByPlayerId.get(myPlayerId);
        entry.roomCode = null;
      }
    }

    if (room.players.size === 0) {
      rooms.delete(code);
    } else {
      broadcastLobbyState(code);
    }
  }

  socket.on('registerUser', ({ playerId, gmail, name }) => {
    if (!playerId) return;
    myPlayerId = playerId;
    onlineByPlayerId.set(playerId, {
      socketId: socket.id,
      name: name || playerId,
      gmail: gmail || '',
      roomCode: currentRoomCode
    });
  });

  socket.on('joinRoom', ({ name, roomCode, mapId, botCount, team, loadout, playerId }) => {
    if (currentRoomCode) removeCurrentPlayer();

    const cleanCode = String(roomCode || 'ARENA1').trim().toUpperCase().slice(0, 16) || 'ARENA1';
    const cleanName = String(name || 'لاعب').trim().slice(0, 18) || 'لاعب';
    const requestedMap = MAPS_META[mapId] ? mapId : 'classic';
    const room = getOrCreateRoom(cleanCode, requestedMap, botCount);

    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
      socket.emit('joinError', 'الغرفة ممتلئة حالياً!');
      return;
    }

    currentRoomCode = cleanCode;
    socket.join(cleanCode);
    if (playerId) {
      myPlayerId = playerId;
      onlineByPlayerId.set(playerId, { socketId: socket.id, name: cleanName, roomCode: cleanCode });
    }

    const spawn = getRandomSpawn(room.mapId);
    const player = {
      id: socket.id,
      playerId: playerId || '',
      name: cleanName,
      color: pickColor(room),
      team: ['blue', 'red', 'solo'].includes(team) ? team : 'blue',
      x: spawn.x, y: spawn.y, z: spawn.z, yaw: 0, pitch: 0,
      isSliding: false, isCrouching: false, isDancing: false,
      isParachuting: false, isKnocked: false, inPlane: false,
      micOpen: false,
      activeSlot: 'primary',
      hp: 100, alive: true, kills: 0, deaths: 0, lastShotAt: 0,
      charId: loadout?.charId || 'm1',
      suitId: Number.isFinite(loadout?.suitId) ? loadout.suitId : 0,
      weaponId: loadout?.weaponId || 'rifle',
      knifeId: loadout?.knifeId || 'karambit',
      skinId: loadout?.skinId || 'default',
      danceId: loadout?.danceId || 'rai',
      level: Math.max(1, Number(loadout?.level) || 1)
    };

    room.players.set(socket.id, player);
    const otherPlayers = [...room.players.values()].filter(p => p.id !== socket.id);

    socket.emit('init', {
      id: socket.id,
      roomCode: cleanCode,
      mapId: room.mapId,
      phase: room.phase,
      botCount: room.botCount,
      healPads: room.healPads,
      planePath: room.planePath,
      self: player,
      players: otherPlayers,
      bots: [...room.bots.values()]
    });

    socket.to(cleanCode).emit('playerJoined', player);
    broadcastLobbyState(cleanCode);
  });

  socket.on('updateLoadout', (loadout) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.players.get(socket.id);
    if (!player) return;

    if (loadout.charId) player.charId = loadout.charId;
    if (Number.isFinite(loadout.suitId)) player.suitId = loadout.suitId;
    if (loadout.weaponId) player.weaponId = loadout.weaponId;
    if (loadout.knifeId) player.knifeId = loadout.knifeId;
    if (loadout.skinId) player.skinId = loadout.skinId;
    if (loadout.danceId) player.danceId = loadout.danceId;
    if (loadout.team && ['blue', 'red', 'solo'].includes(loadout.team)) player.team = loadout.team;
    if (Number.isFinite(loadout.level)) player.level = loadout.level;

    io.to(currentRoomCode).emit('playerLoadoutUpdated', {
      id: player.id,
      charId: player.charId,
      suitId: player.suitId,
      weaponId: player.weaponId,
      knifeId: player.knifeId,
      skinId: player.skinId,
      danceId: player.danceId,
      team: player.team,
      level: player.level
    });
    broadcastLobbyState(currentRoomCode);
  });

  socket.on('changeRoomConfig', ({ mapId, botCount }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room || room.phase !== 'waiting') return;

    if (mapId && MAPS_META[mapId]) {
      room.mapId = mapId;
      room.healPads = generateHealPads(mapId);
    }
    if (Number.isFinite(Number(botCount))) {
      room.botCount = Math.max(0, Math.min(50, Number(botCount)));
    }

    io.to(currentRoomCode).emit('roomMapChanged', {
      mapId: room.mapId,
      botCount: room.botCount,
      healPads: room.healPads,
      players: [...room.players.values()]
    });
    broadcastLobbyState(currentRoomCode);
  });

  socket.on('startMatch', () => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;

    if (room.phase !== 'playing') {
      room.phase = 'playing';
      room.planePath = generatePlanePath(room.mapId);
      createBotsForRoom(room, room.botCount);

      for (const p of room.players.values()) {
        p.x = room.planePath.startX;
        p.y = room.planePath.y;
        p.z = room.planePath.startZ;
        p.hp = 100;
        p.alive = true;
        p.isKnocked = false;
        p.inPlane = true;
      }

      io.to(currentRoomCode).emit('matchStarted', {
        mapId: room.mapId,
        healPads: room.healPads,
        planePath: room.planePath,
        players: [...room.players.values()],
        bots: [...room.bots.values()]
      });
    } else {
      socket.emit('matchStarted', {
        mapId: room.mapId,
        healPads: room.healPads,
        planePath: room.planePath,
        players: [...room.players.values()],
        bots: [...room.bots.values()]
      });
    }
  });

  socket.on('leaveRoom', () => removeCurrentPlayer());

  socket.on('playerUpdate', (data) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.players.get(socket.id);
    if (!player || !player.alive) return;

    const meta = MAPS_META[room.mapId] || MAPS_META.classic;
    if (Number.isFinite(data.x) && Number.isFinite(data.y) && Number.isFinite(data.z)) {
      player.x = Math.max(-meta.halfW, Math.min(meta.halfW, data.x));
      player.y = Math.max(0, Math.min(120, data.y));
      player.z = Math.max(-meta.halfD, Math.min(meta.halfD, data.z));
      player.yaw = Number(data.yaw) || 0;
      player.pitch = Number(data.pitch) || 0;
      player.isSliding = Boolean(data.isSliding);
      player.isCrouching = Boolean(data.isCrouching);
      player.isDancing = Boolean(data.isDancing);
      player.isParachuting = Boolean(data.isParachuting);
      player.inPlane = Boolean(data.inPlane);
      if (data.activeSlot) player.activeSlot = data.activeSlot;
      if (data.danceId) player.danceId = data.danceId;
    }
  });

  // إحياء صديق ساقط (Knock)
  socket.on('revivePlayer', ({ targetId }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const reviver = room?.players.get(socket.id);
    const target = room?.players.get(targetId);
    if (!reviver || !target || !reviver.alive || reviver.isKnocked || !target.alive || !target.isKnocked) return;
    if (reviver.team === 'solo' || reviver.team !== target.team) return;

    const dx = reviver.x - target.x;
    const dz = reviver.z - target.z;
    if (dx * dx + dz * dz > 12) return;

    target.isKnocked = false;
    target.hp = 45;
    io.to(currentRoomCode).emit('playerRevived', {
      id: target.id,
      hp: target.hp,
      reviverName: reviver.name
    });
  });

  socket.on('healProgress', ({ amount }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.players.get(socket.id);
    if (!player || !player.alive || player.isKnocked) return;
    player.hp = Math.min(100, Math.round(player.hp + Math.max(0, Math.min(100, Number(amount) || 0))));
    io.to(player.id).emit('playerHealed', { hp: player.hp });
  });

  socket.on('fallDamage', ({ damage }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.players.get(socket.id);
    if (!player || !player.alive) return;

    const cleanDmg = Math.max(0, Math.min(100, Math.round(Number(damage) || 0)));
    if (cleanDmg <= 0) return;

    player.hp = Math.max(0, player.hp - cleanDmg);
    io.to(player.id).emit('playerDamaged', { hp: player.hp, attackerId: null });
    if (player.hp <= 0) {
      handlePlayerFatalOrKnock(currentRoomCode, room, player, null, { cause: 'fall' });
    }
  });

  socket.on('shoot', (data) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const shooter = room?.players.get(socket.id);
    if (!shooter || !shooter.alive || shooter.isKnocked || shooter.inPlane) return;

    const now = Date.now();
    if (now - shooter.lastShotAt < 65) return;
    shooter.lastShotAt = now;

    if (!data.isMelee) {
      socket.to(currentRoomCode).emit('playerShot', {
        shooterId: socket.id,
        origin: data.origin,
        hitPoints: data.hitPoints || [],
        wallHits: data.wallHits || [],
        weaponId: data.weaponId
      });
    }

    const hits = Array.isArray(data.playerHits) ? data.playerHits : [];
    for (const h of hits) {
      // 1. فحص إصابة بوت AI
      if (String(h.id).startsWith('bot_')) {
        const bot = room.bots.get(h.id);
        if (!bot || !bot.alive) continue;
        const dmg = Math.max(1, Math.min(100, Math.round(Number(h.damage) || 20)));
        bot.hp = Math.max(0, bot.hp - dmg);
        socket.emit('hitConfirm', {
          isHeadshot: Boolean(h.isHeadshot),
          targetPos: { x: bot.x, y: bot.y + 1.1, z: bot.z }
        });

        if (bot.hp <= 0) {
          bot.alive = false;
          shooter.kills += 1;
          const bonus = h.isHeadshot ? 10 : 5;
          socket.emit('coinReward', { coins: 10 + bonus, isHeadshot: Boolean(h.isHeadshot), isBotKill: true });

          io.to(currentRoomCode).emit('playerKilled', {
            killerId: shooter.id,
            killerName: shooter.name,
            killerColor: shooter.color,
            victimId: bot.id,
            victimName: bot.name,
            victimColor: bot.color,
            isHeadshot: Boolean(h.isHeadshot)
          });

          if (bot.respawnsLeft > 0) {
            bot.respawnsLeft -= 1;
            const roomRef = currentRoomCode;
            setTimeout(() => {
              const r = rooms.get(roomRef);
              if (!r) return;
              const meta = MAPS_META[r.mapId] || MAPS_META.classic;
              bot.x = (Math.random() * 2 - 1) * (meta.halfW - 45);
              bot.z = (Math.random() * 2 - 1) * (meta.halfD - 45);
              bot.hp = 100;
              bot.alive = true;
            }, 3500);
          } else {
            // المرة الثالثة: لا يعود البوت
            bot.permanentlyDead = true;
          }
        }
        continue;
      }

      // 2. إصابة لاعب بشري
      const target = room.players.get(h.id);
      if (!target || !target.alive || target.id === shooter.id || target.inPlane) continue;
      if (shooter.team !== 'solo' && shooter.team === target.team) continue;

      const dmg = Math.max(1, Math.min(100, Math.round(Number(h.damage) || 12)));
      target.hp = Math.max(0, target.hp - dmg);

      socket.emit('hitConfirm', {
        isHeadshot: Boolean(h.isHeadshot),
        targetPos: { x: target.x, y: target.y + 1.1, z: target.z }
      });
      io.to(target.id).emit('playerDamaged', {
        hp: target.hp,
        attackerId: shooter.id,
        hitPos: { x: target.x, y: target.y + 1.1, z: target.z }
      });

      if (target.hp <= 0) {
        handlePlayerFatalOrKnock(currentRoomCode, room, target, shooter, {
          isHeadshot: Boolean(h.isHeadshot),
          weaponId: data.weaponId
        });
        break;
      }
    }
  });

  socket.on('throwGrenade', (data) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const thrower = room?.players.get(socket.id);
    if (!thrower || !thrower.alive || thrower.isKnocked) return;

    io.to(currentRoomCode).emit('grenadeThrown', {
      id: data.id,
      throwerId: socket.id,
      type: data.type,
      origin: data.origin,
      velocity: data.velocity
    });
  });

  socket.on('grenadeDamage', ({ targetId, damage, cause }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const attacker = room?.players.get(socket.id);
    if (!attacker) return;

    if (String(targetId).startsWith('bot_')) {
      const bot = room.bots.get(targetId);
      if (!bot || !bot.alive) return;
      bot.hp = Math.max(0, bot.hp - (Number(damage) || 50));
      socket.emit('hitConfirm', { isHeadshot: false });
      if (bot.hp <= 0) {
        bot.alive = false;
        attacker.kills += 1;
        socket.emit('coinReward', { coins: 15, isHeadshot: false, isBotKill: true });
        if (bot.respawnsLeft > 0) {
          bot.respawnsLeft -= 1;
          setTimeout(() => { bot.hp = 100; bot.alive = true; }, 3500);
        } else {
          bot.permanentlyDead = true;
        }
      }
      return;
    }

    const target = room.players.get(targetId);
    if (!target || !target.alive) return;
    const dmg = Math.max(1, Math.min(100, Math.round(Number(damage) || 0)));
    target.hp = Math.max(0, target.hp - dmg);
    io.to(target.id).emit('playerDamaged', { hp: target.hp, attackerId: attacker.id });
    if (attacker.id !== target.id) socket.emit('hitConfirm', { isHeadshot: false });

    if (target.hp <= 0) {
      handlePlayerFatalOrKnock(currentRoomCode, room, target, attacker, { cause: cause || 'grenade' });
    }
  });

  // إشارات المايك الصوتي (WebRTC Signaling)
  socket.on('voiceStatus', ({ enabled }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const p = room?.players.get(socket.id);
    if (p) {
      p.micOpen = Boolean(enabled);
      socket.to(currentRoomCode).emit('voicePeerStatus', { id: socket.id, enabled: p.micOpen });
    }
  });

  socket.on('voiceOffer', ({ targetId, offer }) => {
    io.to(targetId).emit('voiceOffer', { fromId: socket.id, offer });
  });

  socket.on('voiceAnswer', ({ targetId, answer }) => {
    io.to(targetId).emit('voiceAnswer', { fromId: socket.id, answer });
  });

  socket.on('voiceIce', ({ targetId, candidate }) => {
    io.to(targetId).emit('voiceIce', { fromId: socket.id, candidate });
  });

  socket.on('disconnect', () => {
    removeCurrentPlayer();
    if (myPlayerId) onlineByPlayerId.delete(myPlayerId);
  });
});

// حلقة الذكاء الاصطناعي للبوتات + نزيف الساقطين + بث الحالة
setInterval(() => {
  const now = Date.now();
  for (const [roomCode, room] of rooms.entries()) {
    if (room.players.size === 0) continue;
    const meta = MAPS_META[room.mapId] || MAPS_META.classic;

    // 1. نزيف اللاعبين الساقطين (Knock)
    for (const p of room.players.values()) {
      if (p.alive && p.isKnocked) {
        p.hp = Math.max(0, p.hp - 5);
        io.to(p.id).emit('playerDamaged', { hp: p.hp, attackerId: null });
        if (p.hp <= 0) {
          handlePlayerFatalOrKnock(roomCode, room, p, null, { cause: 'bleed' });
        }
      }
    }

    // 2. حركة وقتال البوتات AI
    if (room.phase === 'playing' && room.bots.size > 0) {
      for (const bot of room.bots.values()) {
        if (!bot.alive) continue;

        let nearest = null;
        let bestDist = 60;
        for (const p of room.players.values()) {
          if (!p.alive || p.inPlane || p.isKnocked) continue;
          const d = Math.hypot(p.x - bot.x, p.z - bot.z);
          if (d < bestDist) {
            bestDist = d;
            nearest = p;
          }
        }

        if (nearest) {
          const dx = nearest.x - bot.x;
          const dz = nearest.z - bot.z;
          bot.yaw = Math.atan2(-dx, -dz);

          if (bestDist > 16) {
            bot.x += (dx / bestDist) * 2.2;
            bot.z += (dz / bestDist) * 2.2;
          }

          if (bestDist < 48 && now - bot.lastShotAt > 1150) {
            bot.lastShotAt = now;
            if (Math.random() < 0.35) {
              const dmg = 6;
              nearest.hp = Math.max(0, nearest.hp - dmg);
              io.to(nearest.id).emit('playerDamaged', { hp: nearest.hp, attackerId: bot.id });
              if (nearest.hp <= 0) {
                handlePlayerFatalOrKnock(roomCode, room, nearest, bot, { cause: 'bot' });
              }
            }
          }
        } else {
          const dx = bot.tx - bot.x;
          const dz = bot.tz - bot.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 4) {
            bot.tx = Math.max(-meta.halfW + 30, Math.min(meta.halfW - 30, bot.x + (Math.random() * 120 - 60)));
            bot.tz = Math.max(-meta.halfD + 30, Math.min(meta.halfD - 30, bot.z + (Math.random() * 120 - 60)));
          } else {
            bot.yaw = Math.atan2(-dx, -dz);
            bot.x += (dx / dist) * 1.8;
            bot.z += (dz / dist) * 1.8;
          }
        }
      }
    }
  }
}, 500);

// بث المواقع بمعدل 20 مرة/ثانية
setInterval(() => {
  for (const [roomCode, room] of rooms.entries()) {
    if (room.players.size === 0) continue;

    const playersSnap = [];
    for (const p of room.players.values()) {
      playersSnap.push({
        id: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
        isSliding: p.isSliding, isCrouching: p.isCrouching, isDancing: p.isDancing,
        isParachuting: p.isParachuting, isKnocked: p.isKnocked, inPlane: p.inPlane,
        micOpen: p.micOpen, activeSlot: p.activeSlot, danceId: p.danceId,
        hp: p.hp, alive: p.alive, kills: p.kills, deaths: p.deaths
      });
    }

    const botsSnap = [];
    for (const b of room.bots.values()) {
      if (!b.permanentlyDead) {
        botsSnap.push({
          id: b.id, x: b.x, y: b.y, z: b.z, yaw: b.yaw,
          alive: b.alive, hp: b.hp
        });
      }
    }

    io.to(roomCode).emit('stateUpdate', { players: playersSnap, bots: botsSnap });
  }
}, 1000 / TICK_RATE);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});