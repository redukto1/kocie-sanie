(() => {
  'use strict';

  const PEER_PREFIX = 'kocie-sanie-2026-';
  const PEER_OPTIONS = {
    debug: 1,
    pingInterval: 5000,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
      ],
    },
  };

  const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const DISCONNECT_GRACE_MS = 10_000;
  const VALID_DURATIONS = new Set([60, 90, 120]);

  const ROSTER = [
    { id: 'ja', name: 'Ja', color: '#e11d48', avatar: './assets/avatars/avatar_ja.png?v=2' },
    { id: 'inez', name: 'Inez', color: '#8b5cf6', avatar: './assets/avatars/avatar_inez.png?v=2' },
    { id: 'tymek', name: 'Tymek', color: '#0ea5e9', avatar: './assets/avatars/avatar_tymek.png?v=2' },
    { id: 'mamiszon', name: 'Mamiszon', color: '#f59e0b', avatar: './assets/avatars/avatar_mamiszon.png?v=2' },
    { id: 'tatiszon', name: 'Tatiszon', color: '#10b981', avatar: './assets/avatars/avatar_tatiszon.png?v=2' },
  ];

  // Calibrated normalized facial landmark coordinates from cutouts_grid.png
  const FACE_RIG = {
    ja:       { lx: 0.34,  ly: 0.425, rx: 0.56,  ry: 0.425, er: 0.068, mx: 0.45,  my: 0.525, tone: '#f4cdb1', isCat: false },
    inez:     { lx: 0.415, ly: 0.425, rx: 0.675, ry: 0.425, er: 0.072, mx: 0.545, my: 0.515, tone: '#f6d2ba', isCat: false },
    tymek:    { lx: 0.36,  ly: 0.415, rx: 0.585, ry: 0.415, er: 0.068, mx: 0.475, my: 0.498, tone: '#f4cfb4', isCat: false },
    mamiszon: { lx: 0.405, ly: 0.395, rx: 0.625, ry: 0.395, er: 0.066, mx: 0.515, my: 0.475, tone: '#f5cfba', isCat: false },
    tatiszon: { lx: 0.39,  ly: 0.44,  rx: 0.61,  ry: 0.44,  er: 0.066, mx: 0.50,  my: 0.515, tone: '#ecc2a5', isCat: false },
    astrid:   { lx: 0.40,  ly: 0.41,  rx: 0.585, ry: 0.41,  er: 0.062, mx: 0.492, my: 0.505, tone: '#9e8f7e', isCat: true },
    brownie:  { lx: 0.38,  ly: 0.375, rx: 0.575, ry: 0.395, er: 0.062, mx: 0.46,  my: 0.47,  tone: '#262426', isCat: true },
    misia:    { lx: 0.395, ly: 0.445, rx: 0.605, ry: 0.425, er: 0.066, mx: 0.515, my: 0.525, tone: '#f5efe7', isCat: true },
  };

  const LOGICAL_W = 1600;
  const LOGICAL_H = 900;
  const GROUND_Y = 770;
  const SLEIGH_Y = 148;
  const DASH_DURATION = 0.22;
  const DASH_COOLDOWN = 1.8;
  const TURBO_DURATION = 5.0;

  // Web Audio Synthesizer
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    toggle() {
      this.muted = !this.muted;
      return this.muted;
    }
    tone(freq, dur, type = 'sine', vol = 0.14, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
      }
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    join() {
      this.tone(523.25, 0.12, 'triangle', 0.15, 0);
      this.tone(659.25, 0.16, 'triangle', 0.15, 0.08);
      this.tone(783.99, 0.22, 'triangle', 0.15, 0.16);
    }
    countdown(go = false) {
      if (go) {
        this.tone(523.25, 0.12, 'triangle', 0.18, 0);
        this.tone(659.25, 0.12, 'triangle', 0.18, 0.06);
        this.tone(783.99, 0.14, 'triangle', 0.18, 0.12);
        this.tone(1046.5, 0.35, 'triangle', 0.2, 0.18);
      } else {
        this.tone(440, 0.16, 'sine', 0.16, 0);
      }
    }
    catch(combo = 1) {
      const semi = Math.min(combo - 1, 8);
      const base = 523.25 * Math.pow(2, semi / 12);
      this.tone(base, 0.13, 'triangle', 0.13, 0, base * 1.25);
    }
    golden() {
      [587.33, 739.99, 880, 1174.66].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.14, i * 0.055));
    }
    catTreat() {
      this.tone(440, 0.14, 'triangle', 0.14, 0, 880);
      this.tone(659.25, 0.18, 'triangle', 0.14, 0.08, 1318.5);
      this.tone(1046.5, 0.22, 'sine', 0.12, 0.16);
    }
    explosion() {
      const ctx = this.ensure();
      if (!ctx) return;
      this.tone(140, 0.38, 'sawtooth', 0.2, 0, 36);
      this.tone(95, 0.42, 'square', 0.12, 0.02, 28);
      // Noise burst for bomb boom
      const bufferSize = Math.floor(ctx.sampleRate * 0.35);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.35);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      noise.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      noise.start();
    }
    shatter() {
      [1950, 2400, 1650, 2850].forEach((f, i) => {
        this.tone(f, 0.11, 'triangle', 0.09, i * 0.025, f * 0.65);
      });
    }
    splash() {
      this.tone(320, 0.18, 'sine', 0.15, 0, 110);
      this.tone(240, 0.22, 'triangle', 0.1, 0.05, 85);
    }
    dash() {
      this.tone(260, 0.12, 'sine', 0.08, 0, 580);
    }
    catDrop(isBad = false) {
      if (isBad) this.tone(380, 0.08, 'triangle', 0.04, 0, 240);
      else this.tone(680, 0.07, 'sine', 0.035, 0, 880);
    }
    frenzy() {
      [659.25, 659.25, 783.99, 1046.5, 987.77, 1174.66].forEach((n, i) => this.tone(n, 0.18, 'triangle', 0.16, i * 0.09));
    }
    victory() {
      [[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.38], [783.99, 0.56], [1046.5, 0.7]]
        .forEach(([f, d]) => this.tone(f, 0.32, 'triangle', 0.17, d));
    }
  }

  const sfx = new SoundFX();

  // DOM refs
  const screens = {
    lobby: document.getElementById('lobbyScreen'),
    game: document.getElementById('gameScreen'),
    results: document.getElementById('resultsScreen'),
  };
  const bgSnowCanvas = document.getElementById('bgSnow');
  const bgSnowCtx = bgSnowCanvas.getContext('2d');
  const lobbyRosterEl = document.getElementById('lobbyRoster');
  const qrImageEl = document.getElementById('qrImage');
  const qrLoadingEl = document.getElementById('qrLoading');
  const connStatusEl = document.getElementById('connStatus');
  const roomCodeTextEl = document.getElementById('roomCodeText');
  const joinUrlTextEl = document.getElementById('joinUrlText');
  const startBtn = document.getElementById('startBtn');
  const lobbyStatusEl = document.getElementById('lobbyStatus');
  const durButtons = Array.from(document.querySelectorAll('.dur-btn'));
  const muteBtns = [
    document.getElementById('muteBtnLobby'),
    document.getElementById('muteBtnGame'),
  ];
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const toggleTouchBtn = document.getElementById('toggleTouchBtn');
  const backToLobbyBtn = document.getElementById('backToLobbyBtn');
  const playAgainBtn = document.getElementById('playAgainBtn');
  const resultsLobbyBtn = document.getElementById('resultsLobbyBtn');

  const tvRotateOverlay = document.getElementById('tvRotateOverlay');
  const tvDismissRotateBtn = document.getElementById('tvDismissRotateBtn');
  const tvMobileControls = document.getElementById('tvMobileControls');
  const tvModeTouchBtn = document.getElementById('tvModeTouchBtn');
  const tvModeTiltBtn = document.getElementById('tvModeTiltBtn');
  const tvCalibrateBtn = document.getElementById('tvCalibrateBtn');
  const tvTiltStatus = document.getElementById('tvTiltStatus');
  const tvDpad = document.getElementById('tvDpad');
  const tvBtnLeft = document.getElementById('tvBtnLeft');
  const tvBtnRight = document.getElementById('tvBtnRight');
  const tvTiltGauge = document.getElementById('tvTiltGauge');
  const tvTiltThumb = document.getElementById('tvTiltThumb');
  const tvDashBtn = document.getElementById('tvDashBtn');
  const tvDashFill = tvDashBtn ? tvDashBtn.querySelector('.tv-dash-fill') : null;
  const gameScreenEl = document.getElementById('gameScreen');
  const hintChipEl = document.querySelector('.hint-chip');

  const hudScoresEl = document.getElementById('hudScores');
  const hudTimerEl = document.getElementById('hudTimer');
  const frenzyBannerEl = document.getElementById('frenzyBanner');
  const countdownOverlayEl = document.getElementById('countdownOverlay');
  const countdownNumberEl = document.getElementById('countdownNumber');
  const countdownSubEl = document.getElementById('countdownSub');
  const podiumGridEl = document.getElementById('podiumGrid');
  const otherRanksEl = document.getElementById('otherRanks');

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Preload transparent cutout sprites
  const images = {};
  function preloadImage(key, src) {
    const img = new Image();
    img.src = src;
    images[key] = img;
  }
  preloadImage('cat_astrid', './assets/avatars/cat_astrid.png?v=2');
  preloadImage('cat_brownie', './assets/avatars/cat_brownie.png?v=2');
  preloadImage('cat_misia', './assets/avatars/cat_misia.png?v=2');
  ROSTER.forEach((r) => preloadImage(`av_${r.id}`, r.avatar));

  // Room & PeerJS state
  let peer = null;
  let roomCode = '';
  let duration = 90;
  let phase = 'lobby';
  let controllerHostClientId = null;
  let lastResults = null;
  const phoneClients = new Map();
  const connToClientId = new WeakMap();
  const localKeyboardIds = new Set();
  const knownTakenIds = new Set();

  // Game world state
  let gamePlayers = [];
  let items = [];
  let particles = [];
  let smokeParticles = [];
  let popups = [];
  let snowflakes = [];
  let bgFlakes = [];
  let stars = [];
  let pines = [];
  let cabins = [];
  let sleigh = { x: LOGICAL_W / 2, vx: 210, dir: 1, bobT: 0, trail: [] };
  const cats = [
    {
      id: 'astrid', name: 'Astrid', imgKey: 'cat_astrid', offsetX: -94,
      hop: 0, bubble: '', bubbleT: 0, color: '#38bdf8',
      blinkTimer: 2.1, blinkDur: 0, expr: 'idle', exprTimer: 0,
      throwAnim: 0, throwSide: 1,
      pawColor: '#f8fafc', pawArm: '#9c8d7b', pawStroke: '#473c32', padColor: '#fda4af',
    },
    {
      id: 'misia', name: 'Misia', imgKey: 'cat_misia', offsetX: 0,
      hop: 0, bubble: '', bubbleT: 0, color: '#fbbf24',
      blinkTimer: 3.4, blinkDur: 0, expr: 'idle', exprTimer: 0,
      throwAnim: 0, throwSide: -1,
      pawColor: '#ffffff', pawArm: '#f1ede6', pawStroke: '#334155', padColor: '#fda4af',
    },
    {
      id: 'brownie', name: 'Brownie', imgKey: 'cat_brownie', offsetX: 94,
      hop: 0, bubble: '', bubbleT: 0, color: '#f43f5e',
      blinkTimer: 2.8, blinkDur: 0, expr: 'idle', exprTimer: 0,
      throwAnim: 0, throwSide: 1,
      pawColor: '#1f1e22', pawArm: '#17161a', pawStroke: '#52525b', padColor: '#fb7185',
    },
  ];
  let timeLeft = 90;
  let countdownVal = 3;
  let countdownTimer = 0;
  let dropTimer = 0.6;
  let frenzyTriggered = false;
  let screenShake = 0;
  let lastHudBroadcast = 0;
  let lastFrame = performance.now();
  let animTime = 0;

  const keys = { left: false, right: false, dash: false };

  // Built-in mobile Touch / Tilt controls on the main page
  const isTouchDevice = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    || ('ontouchstart' in window)
    || (navigator.maxTouchPoints > 0);
  if (isTouchDevice && hintChipEl) {
    hintChipEl.textContent = 'Kliknij postać, by zagrać na tym telefonie (lub QR na innych)';
  }
  let touchControlsForced = false;
  let tvRotateDismissed = false;
  let tvControlMode = 'touch'; // 'touch' | 'tilt'
  let tvTouchDir = 0;
  let tvDashQueued = false;
  let tvDashReadyAt = 0;
  let tvDashRaf = null;
  let tvTiltListening = false;
  let tvTiltZero = null;
  let tvLastRawTilt = 0;
  const TILT_DEADZONE = 6;
  const TILT_MAX = 24;

  function generateRoomCode() {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    return code;
  }

  function setConnStatus(cls, text) {
    connStatusEl.className = `conn-pill ${cls}`;
    connStatusEl.textContent = text;
  }

  function getPlayersSnapshot() {
    const now = Date.now();
    return ROSTER.map((r) => {
      let owner = null;
      for (const c of phoneClients.values()) {
        if (c.avatarId === r.id) {
          const expired = !c.connected && c.disconnectedAt && now - c.disconnectedAt > DISCONNECT_GRACE_MS;
          if (!expired) { owner = c; break; }
        }
      }
      return {
        id: r.id,
        name: r.name,
        color: r.color,
        avatar: r.avatar,
        taken: Boolean(owner),
        connected: Boolean(owner?.connected),
        clientId: owner?.clientId || null,
        isHost: Boolean(owner && owner.clientId === controllerHostClientId),
      };
    });
  }

  function ensureControllerHost() {
    const current = controllerHostClientId ? phoneClients.get(controllerHostClientId) : null;
    if (current && current.connected && current.avatarId) return;
    let nextHost = null;
    for (const c of phoneClients.values()) {
      if (c.connected && c.avatarId) { nextHost = c.clientId; break; }
    }
    controllerHostClientId = nextHost;
  }

  function sendConn(conn, payload) {
    if (conn && conn.open) {
      try { conn.send(payload); } catch {}
    }
  }

  function broadcastPhones(payload) {
    for (const c of phoneClients.values()) {
      if (c.connected && c.conn && c.conn.open) sendConn(c.conn, payload);
    }
  }

  function releaseExpiredAvatars() {
    const now = Date.now();
    let changed = false;
    for (const c of phoneClients.values()) {
      if (!c.connected && c.avatarId && c.disconnectedAt && now - c.disconnectedAt > DISCONNECT_GRACE_MS) {
        c.avatarId = null;
        changed = true;
      }
    }
    if (changed) syncPlayersAndBroadcast();
  }

  function syncPlayersAndBroadcast() {
    ensureControllerHost();
    const players = getPlayersSnapshot();
    const prevTaken = new Set(knownTakenIds);
    knownTakenIds.clear();
    players.forEach((p) => {
      if (p.taken) {
        knownTakenIds.add(p.id);
        localKeyboardIds.delete(p.id);
        if (!prevTaken.has(p.id) && phase === 'lobby') sfx.join();
      }
    });
    renderLobby();
    broadcastPhones({
      type: 'players_update',
      roomCode,
      phase,
      duration,
      controllerHostClientId,
      players,
    });
  }

  function findClientByAvatar(avatarId) {
    for (const c of phoneClients.values()) {
      if (c.avatarId === avatarId && c.connected && c.conn && c.conn.open) return c;
    }
    return null;
  }

  function handlePhoneMessage(conn, msg) {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'phone_join') {
      releaseExpiredAvatars();
      const incomingId = typeof msg.clientId === 'string' && msg.clientId.trim()
        ? msg.clientId.trim().slice(0, 64)
        : `c_${Math.random().toString(36).slice(2, 12)}`;

      connToClientId.set(conn, incomingId);
      let client = phoneClients.get(incomingId);
      if (!client) {
        client = { clientId: incomingId, conn, avatarId: null, connected: true, disconnectedAt: null };
        phoneClients.set(incomingId, client);
      } else {
        if (client.conn && client.conn !== conn) { try { client.conn.close(); } catch {} }
        client.conn = conn;
        client.connected = true;
        client.disconnectedAt = null;
      }

      ensureControllerHost();
      sendConn(conn, {
        type: 'room_state',
        roomCode,
        clientId: incomingId,
        avatarId: client.avatarId,
        phase,
        duration,
        controllerHostClientId,
        isHost: incomingId === controllerHostClientId,
        roster: ROSTER,
        players: getPlayersSnapshot(),
        lastResults,
      });
      syncPlayersAndBroadcast();
      return;
    }

    const clientId = connToClientId.get(conn);
    if (!clientId) return;
    const client = phoneClients.get(clientId);
    if (!client) return;

    if (msg.type === 'select_avatar') {
      const avatarId = msg.avatarId;
      if (!ROSTER.some((r) => r.id === avatarId)) return;
      releaseExpiredAvatars();
      const now = Date.now();
      let blocked = false;
      for (const other of phoneClients.values()) {
        if (other.clientId !== clientId && other.avatarId === avatarId) {
          const expired = !other.connected && other.disconnectedAt && now - other.disconnectedAt > DISCONNECT_GRACE_MS;
          if (!expired) { blocked = true; break; }
        }
      }
      if (blocked) {
        sendConn(conn, { type: 'select_rejected', avatarId, message: 'Ta postać jest już zajęta!' });
        return;
      }
      client.avatarId = avatarId;
      ensureControllerHost();
      sendConn(conn, { type: 'avatar_selected', avatarId, isHost: clientId === controllerHostClientId });
      syncPlayersAndBroadcast();
      return;
    }

    if (msg.type === 'release_avatar') {
      client.avatarId = null;
      ensureControllerHost();
      sendConn(conn, { type: 'avatar_selected', avatarId: null, isHost: false });
      syncPlayersAndBroadcast();
      return;
    }

    if (msg.type === 'set_duration') {
      const d = Number(msg.duration);
      if (VALID_DURATIONS.has(d)) {
        duration = d;
        updateDurationUI();
        syncPlayersAndBroadcast();
      }
      return;
    }

    if (msg.type === 'host_command') {
      if (clientId !== controllerHostClientId) return;
      if (msg.command === 'start' && phase === 'lobby') startGame();
      else if (msg.command === 'restart' && (phase === 'results' || phase === 'playing')) startGame();
      else if (msg.command === 'lobby') returnToLobby();
      return;
    }

    if (msg.type === 'input') {
      if (!client.avatarId) return;
      const gp = gamePlayers.find((p) => p.id === client.avatarId);
      if (gp) {
        const rawDir = Number(msg.dir);
        gp.inputDir = Number.isFinite(rawDir) ? Math.max(-1, Math.min(1, rawDir)) : 0;
        if (msg.dash) triggerDash(gp);
      }
    }
  }

  async function renderQrForRoom(code) {
    qrLoadingEl.style.display = 'block';
    const joinUrlObj = new URL('./play.html', window.location.href);
    joinUrlObj.searchParams.set('room', code);
    const joinUrl = joinUrlObj.toString();
    joinUrlTextEl.textContent = joinUrl.replace(/^https?:\/\//, '');
    try {
      const dataUrl = await window.QRCode.toDataURL(joinUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#14192d', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });
      qrImageEl.src = dataUrl;
      qrLoadingEl.style.display = 'none';
    } catch (err) {
      console.error('QR generation failed:', err);
      qrLoadingEl.textContent = 'Błąd QR';
    }
  }

  function initHostPeer(preferredCode) {
    if (peer) { try { peer.destroy(); } catch {} }
    roomCode = preferredCode || generateRoomCode();
    sessionStorage.setItem('kocie_tv_room', roomCode);
    roomCodeTextEl.textContent = roomCode;
    setConnStatus('warn', '🟡 Łączenie pokoju…');

    peer = new window.Peer(`${PEER_PREFIX}${roomCode}`, PEER_OPTIONS);
    peer.on('open', () => {
      setConnStatus('ok', '🟢 Gotowy do skanowania');
      renderQrForRoom(roomCode);
      renderLobby();
    });
    peer.on('connection', (conn) => {
      conn.on('data', (data) => handlePhoneMessage(conn, data));
      conn.on('close', () => {
        const cid = connToClientId.get(conn);
        if (!cid) return;
        const client = phoneClients.get(cid);
        if (client && client.conn === conn) {
          client.connected = false;
          client.disconnectedAt = Date.now();
          syncPlayersAndBroadcast();
          setTimeout(releaseExpiredAvatars, DISCONNECT_GRACE_MS + 500);
        }
      });
    });
    peer.on('disconnected', () => {
      setConnStatus('warn', '🟡 Ponowne łączenie…');
      setTimeout(() => { if (peer && !peer.destroyed) { try { peer.reconnect(); } catch {} } }, 1200);
    });
    peer.on('error', (err) => {
      if (err && err.type === 'unavailable-id') initHostPeer(generateRoomCode());
      else setConnStatus('err', '🔴 Problem z siecią — odśwież stronę');
    });
  }

  function initScenery() {
    stars = Array.from({ length: 75 }, () => ({
      x: Math.random() * LOGICAL_W, y: Math.random() * 480,
      r: 0.8 + Math.random() * 2.2, p: Math.random() * Math.PI * 2, s: 1.5 + Math.random() * 2.5,
    }));
    snowflakes = Array.from({ length: 95 }, () => ({
      x: Math.random() * LOGICAL_W, y: Math.random() * LOGICAL_H,
      r: 1.4 + Math.random() * 3.2, vy: 38 + Math.random() * 68, vx: -18 + Math.random() * 36, w: Math.random() * Math.PI * 2,
    }));
    pines = [];
    for (let i = 0; i < 18; i++) {
      pines.push({ x: (i * 98) + (Math.random() * 40 - 20), scale: 0.68 + Math.random() * 0.58, layer: i % 2 });
    }
    cabins = [{ x: 180, scale: 0.9 }, { x: 1380, scale: 1.05 }];
  }
  initScenery();

  function resizeBgSnow() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgSnowCanvas.width = window.innerWidth * dpr;
    bgSnowCanvas.height = window.innerHeight * dpr;
    bgSnowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgFlakes = Array.from({ length: 65 }, () => ({
      x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
      r: 1.5 + Math.random() * 3, vy: 24 + Math.random() * 48, sway: Math.random() * Math.PI * 2,
    }));
  }
  resizeBgSnow();
  window.addEventListener('resize', resizeBgSnow);

  function showScreen(name) {
    phase = name;
    Object.entries(screens).forEach(([k, el]) => {
      const target = (name === 'countdown' || name === 'playing') ? 'game' : name;
      el.classList.toggle('active', k === target);
    });
    updateTvMobileUI();
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  muteBtns.forEach((b) => {
    b.addEventListener('click', () => {
      sfx.toggle();
      const icon = sfx.muted ? '🔇' : '🔊';
      muteBtns.forEach((btn) => { btn.textContent = icon; });
    });
  });

  fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  durButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      duration = Number(btn.dataset.dur);
      updateDurationUI();
      syncPlayersAndBroadcast();
    });
  });

  function updateDurationUI() {
    durButtons.forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.dur) === duration));
  }

  startBtn.addEventListener('click', () => {
    if (isTouchDevice) {
      try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
    }
    startGame();
  });
  playAgainBtn.addEventListener('click', () => {
    if (isTouchDevice) {
      try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
    }
    startGame();
  });
  backToLobbyBtn.addEventListener('click', () => returnToLobby());
  resultsLobbyBtn.addEventListener('click', () => returnToLobby());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      keys.dash = true;
      if (phase === 'playing') e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.dash = false;
  });

  function getActiveRosterEntries() {
    const active = [];
    for (const p of getPlayersSnapshot()) {
      if (p.taken || localKeyboardIds.has(p.id)) {
        active.push({ ...p, isKeyboard: localKeyboardIds.has(p.id) && !p.taken });
      }
    }
    return active;
  }

  function renderLobby() {
    const source = getPlayersSnapshot();
    lobbyRosterEl.innerHTML = '';
    for (const p of source) {
      const isPhone = Boolean(p.taken);
      const isKb = localKeyboardIds.has(p.id) && !isPhone;
      const joined = isPhone || isKb;

      const card = document.createElement('div');
      card.className = `player-card${joined ? ' joined' : ''}${isKb ? ' keyboard' : ''}`;
      card.style.setProperty('--p-color', p.color);

      const statusText = isPhone
        ? (p.connected ? 'Gotowy! ✓' : 'Łączenie…')
        : isKb ? (isTouchDevice ? 'Ten telefon 📱' : 'Klawiatura ⌨️') : 'Wolne';

      card.innerHTML = `
        <div class="player-figure-stage">
          ${p.isHost ? '<div class="host-crown" title="Pilot gry">👑</div>' : ''}
          <img src="${p.avatar}" alt="${p.name}" />
        </div>
        <div class="player-name">${p.name}</div>
        <div class="player-status">${statusText}</div>
      `;

      card.addEventListener('click', () => {
        if (isPhone) return;
        if (localKeyboardIds.has(p.id)) localKeyboardIds.delete(p.id);
        else { localKeyboardIds.add(p.id); sfx.join(); }
        renderLobby();
      });

      lobbyRosterEl.appendChild(card);
    }

    const activeCount = getActiveRosterEntries().length;
    startBtn.disabled = activeCount === 0;
    if (activeCount === 0) {
      lobbyStatusEl.textContent = isTouchDevice
        ? 'Kliknij postać, by zagrać na tym telefonie, lub zeskanuj QR na innych'
        : 'Zeskanuj kod QR lub kliknij postać, by zagrać z klawiatury';
    } else if (activeCount === 1) {
      lobbyStatusEl.textContent = '1 gracz gotowy — możecie zaczynać albo poczekać na resztę!';
    } else {
      lobbyStatusEl.textContent = `${activeCount} graczy gotowych do łapania prezentów!`;
    }
  }

  function startGame() {
    const active = getActiveRosterEntries();
    if (active.length === 0) return;

    sfx.ensure();
    lastResults = null;
    frenzyTriggered = false;
    frenzyBannerEl.classList.add('hidden');
    items = [];
    particles = [];
    smokeParticles = [];
    popups = [];
    screenShake = 0;
    timeLeft = duration;
    dropTimer = 0.5;
    sleigh = { x: LOGICAL_W / 2, vx: 215, dir: 1, bobT: 0, trail: [] };
    cats.forEach((c) => {
      c.hop = 0; c.bubble = ''; c.bubbleT = 0;
      c.expr = 'idle'; c.exprTimer = 0; c.blinkDur = 0;
      c.blinkTimer = 1.6 + Math.random() * 2.5;
      c.throwAnim = 0;
    });
    tvTouchDir = 0;
    tvDashQueued = false;
    tvTiltZero = null;

    const spacing = LOGICAL_W / (active.length + 1);
    gamePlayers = active.map((p, i) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      avatar: p.avatar,
      imgKey: `av_${p.id}`,
      isKeyboard: p.isKeyboard,
      x: spacing * (i + 1),
      vx: 0,
      facing: 1,
      inputDir: 0,
      dashTime: 0,
      dashCooldown: 0,
      dashCount: 0,
      turboTime: 0,
      stunTime: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      treatCount: 0,
      bombCount: 0,
      badCount: 0,
      catchCount: 0,
      bounceT: 0,
      walkPhase: Math.random() * Math.PI * 2,
      blinkTimer: 1.5 + Math.random() * 3.0,
      blinkDur: 0,
      expr: 'idle',
      exprTimer: 0,
    }));

    hudTimerEl.textContent = formatTime(timeLeft);
    hudTimerEl.classList.remove('urgent');
    renderHud();

    showScreen('countdown');
    countdownVal = 3;
    countdownTimer = 0.9;
    countdownNumberEl.textContent = '3';
    countdownSubEl.textContent = 'Łapcie prezenty i smaczki — unikajcie pułapek!';
    countdownOverlayEl.classList.remove('hidden');
    sfx.countdown(false);

    broadcastPhones({
      type: 'phase_change',
      phase: 'countdown',
      timeLeft: duration,
      duration,
      activeAvatarIds: gamePlayers.map((p) => p.id),
    });
  }

  function returnToLobby() {
    lastResults = null;
    frenzyBannerEl.classList.add('hidden');
    countdownOverlayEl.classList.add('hidden');
    showScreen('lobby');
    broadcastPhones({ type: 'phase_change', phase: 'lobby', timeLeft: duration, duration });
    renderLobby();
  }

  function finishGame() {
    showScreen('results');
    frenzyBannerEl.classList.add('hidden');
    sfx.victory();

    const sorted = [...gamePlayers].sort((a, b) => b.score - a.score || b.catchCount - a.catchCount);
    const awardsMap = {};
    sorted.forEach((p) => { awardsMap[p.id] = []; });
    if (sorted[0]) awardsMap[sorted[0].id].push('🏆 Mistrz Prezentów');

    const topTreat = [...gamePlayers].sort((a, b) => b.treatCount - a.treatCount)[0];
    if (topTreat && topTreat.treatCount > 0) awardsMap[topTreat.id].push('🐱 Łowca Smaczków');

    const topBomb = [...gamePlayers].sort((a, b) => b.bombCount - a.bombCount)[0];
    if (topBomb && topBomb.bombCount > 0) awardsMap[topBomb.id].push('💣 Saper Świąteczny');

    const topDash = [...gamePlayers].sort((a, b) => b.dashCount - a.dashCount)[0];
    if (topDash && topDash.dashCount >= 3) awardsMap[topDash.id].push('💨 Śnieżna Błyskawica');

    const resultsPayload = sorted.map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      color: p.color,
      avatar: p.avatar,
      score: p.score,
      catches: p.catchCount,
      treatCount: p.treatCount,
      bombCount: p.bombCount,
      awards: awardsMap[p.id],
    }));

    lastResults = resultsPayload;
    renderResults(resultsPayload);
    broadcastPhones({ type: 'game_results', results: resultsPayload });
  }

  function renderResults(results) {
    podiumGridEl.innerHTML = '';
    otherRanksEl.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉'];

    results.slice(0, 3).forEach((r, idx) => {
      const slot = document.createElement('div');
      slot.className = `podium-slot rank-${idx + 1}`;
      slot.style.setProperty('--p-color', r.color);
      const tags = (r.awards || []).map((a) => `<span class="award-tag">${a}</span>`).join('');
      slot.innerHTML = `
        <div class="podium-medal">${medals[idx]}</div>
        <div class="podium-figure"><img src="${r.avatar}" alt="${r.name}" /></div>
        <div class="podium-name">${r.name}</div>
        <div class="podium-score">${r.score} pkt</div>
        <div class="award-tags">${tags}</div>
      `;
      podiumGridEl.appendChild(slot);
    });

    results.slice(3).forEach((r) => {
      const card = document.createElement('div');
      card.className = 'other-rank-card';
      card.style.setProperty('--p-color', r.color);
      card.innerHTML = `
        <span>#${r.rank}</span>
        <img src="${r.avatar}" alt="${r.name}" />
        <span>${r.name}</span>
        <strong>${r.score} pkt</strong>
      `;
      otherRanksEl.appendChild(card);
    });
  }

  function renderHud() {
    const sorted = [...gamePlayers].sort((a, b) => b.score - a.score);
    const leaderId = sorted[0] && sorted[0].score > 0 ? sorted[0].id : null;
    hudScoresEl.innerHTML = '';
    for (const p of gamePlayers) {
      const pill = document.createElement('div');
      pill.className = 'hud-pill';
      pill.style.setProperty('--p-color', p.color);
      const comboTxt = p.combo >= 3 ? `<span class="hp-combo">x${p.combo}</span>` : '';
      pill.innerHTML = `
        <img src="${p.avatar}" alt="${p.name}" />
        <div>
          <div class="hp-name">${p.id === leaderId ? '👑 ' : ''}${p.name}</div>
          <div class="hp-score">${p.score}${comboTxt}</div>
        </div>
      `;
      hudScoresEl.appendChild(pill);
    }
  }

  function triggerDash(p) {
    if (phase !== 'playing') return;
    if (p.dashCooldown > 0 || p.stunTime > 0) return;
    p.dashTime = DASH_DURATION;
    p.dashCooldown = DASH_COOLDOWN;
    p.dashCount++;
    if (Math.abs(p.inputDir) > 0.05) p.facing = p.inputDir > 0 ? 1 : -1;
    sfx.dash();
    spawnBurst(p.x, GROUND_Y + 25, p.color, 10, 180);
  }

  function spawnBurst(x, y, color, count = 14, speed = 220) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        r: 3 + Math.random() * 5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function spawnCatItem() {
    const frenzy = timeLeft <= 20;
    const roll = Math.random();
    let catIdx, type;

    if (roll < 0.38) {
      // Astrid: good gifts & occasional cat treat bonus
      catIdx = 0;
      type = Math.random() < 0.78 ? 'gift' : 'cat_treat';
    } else if (roll < 0.70) {
      // Misia: golden gifts, cat treat, and sneaky ornaments
      catIdx = 1;
      const mr = Math.random();
      if (mr < (frenzy ? 0.44 : 0.40)) type = 'golden_gift';
      else if (mr < (frenzy ? 0.62 : 0.58)) type = 'cat_treat';
      else type = 'ornament';
    } else {
      // Brownie: cheeky smoke bombs, borscht pot, and flapping carp!
      catIdx = 2;
      const br = Math.random();
      if (br < (frenzy ? 0.46 : 0.40)) type = 'smoke_bomb';
      else if (br < 0.71) type = 'borscht_pot';
      else type = 'carp';
    }

    const cat = cats[catIdx];
    cat.throwSide = -cat.throwSide;
    cat.throwAnim = 1.0;

    const x = Math.max(70, Math.min(LOGICAL_W - 70, sleigh.x + cat.offsetX + cat.throwSide * 26));
    const y = SLEIGH_Y + 26;

    const isBad = (type === 'smoke_bomb' || type === 'ornament' || type === 'borscht_pot' || type === 'carp');
    cat.hop = 1.0;
    cat.bubbleT = 0.8;
    cat.expr = isBad ? 'cheeky' : 'meow';
    cat.exprTimer = 0.75;

    if (type === 'gift') cat.bubble = 'Prezent!';
    else if (type === 'golden_gift') cat.bubble = 'Złoty! ✨';
    else if (type === 'cat_treat') cat.bubble = 'Smaczek! 🐱';
    else if (type === 'smoke_bomb') cat.bubble = 'Dymi… 💣';
    else if (type === 'ornament') cat.bubble = 'Bombka! 😹';
    else if (type === 'borscht_pot') cat.bubble = 'Barszcz! 🍲';
    else cat.bubble = 'Karpik! 🐟';

    const giftColors = ['#e11d48', '#2563eb', '#16a34a', '#9333ea', '#ea580c'];
    const ornamentColors = ['#ef4444', '#3b82f6', '#a855f7', '#ec4899'];
    const baseVy = frenzy ? 275 : 210;
    const item = {
      type,
      isBad,
      x, y,
      vx: (Math.random() - 0.5) * 90,
      vy: baseVy + Math.random() * 58,
      rot: type === 'borscht_pot' ? 0 : (Math.random() - 0.5) * 0.6,
      vrot: type === 'borscht_pot' ? (Math.random() - 0.5) * 0.8 : (Math.random() - 0.5) * 2.6,
      age: 0,
      smokeTimer: 0,
      color: type === 'ornament'
        ? ornamentColors[Math.floor(Math.random() * ornamentColors.length)]
        : giftColors[Math.floor(Math.random() * giftColors.length)],
      fromCat: cat.id,
    };

    if (type === 'golden_gift') item.vy *= 1.18;
    if (type === 'cat_treat') item.vy *= 0.92;
    if (type === 'smoke_bomb') item.vy *= 1.06;
    if (type === 'carp') item.vy *= 1.0;

    items.push(item);
    sfx.catDrop(isBad);
  }

  function updateFaceState(entity, dt) {
    if (entity.exprTimer > 0) {
      entity.exprTimer = Math.max(0, entity.exprTimer - dt);
      if (entity.exprTimer <= 0) entity.expr = 'idle';
    }
    if (entity.blinkDur > 0) {
      entity.blinkDur = Math.max(0, entity.blinkDur - dt);
    } else {
      entity.blinkTimer -= dt;
      if (entity.blinkTimer <= 0) {
        entity.blinkDur = 0.14;
        entity.blinkTimer = 2.2 + Math.random() * 2.6;
      }
    }
  }

  function updateGame(dt) {
    animTime += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

    for (const f of snowflakes) {
      f.w += dt * 1.4;
      f.x += (f.vx + Math.sin(f.w) * 18) * dt;
      f.y += f.vy * dt;
      if (f.y > LOGICAL_H + 10) { f.y = -10; f.x = Math.random() * LOGICAL_W; }
      if (f.x < -10) f.x = LOGICAL_W + 10;
      if (f.x > LOGICAL_W + 10) f.x = -10;
    }

    cats.forEach((c) => updateFaceState(c, dt));

    if (phase === 'countdown') {
      gamePlayers.forEach((p) => updateFaceState(p, dt));
      countdownTimer -= dt;
      if (countdownTimer <= 0) {
        countdownVal--;
        if (countdownVal > 0) {
          countdownNumberEl.textContent = String(countdownVal);
          countdownNumberEl.style.animation = 'none';
          void countdownNumberEl.offsetWidth;
          countdownNumberEl.style.animation = 'popIn 0.45s ease-out';
          countdownTimer = 0.85;
          sfx.countdown(false);
        } else {
          countdownOverlayEl.classList.add('hidden');
          phase = 'playing';
          sfx.countdown(true);
          broadcastPhones({
            type: 'phase_change',
            phase: 'playing',
            timeLeft,
            duration,
            activeAvatarIds: gamePlayers.map((p) => p.id),
          });
        }
      }
      return;
    }

    if (phase !== 'playing') return;

    timeLeft -= dt;
    if (timeLeft <= 20 && !frenzyTriggered) {
      frenzyTriggered = true;
      frenzyBannerEl.classList.remove('hidden');
      sfx.frenzy();
    }
    hudTimerEl.textContent = formatTime(timeLeft);
    hudTimerEl.classList.toggle('urgent', timeLeft <= 10);

    if (timeLeft <= 0) {
      timeLeft = 0;
      hudTimerEl.textContent = '00:00';
      finishGame();
      return;
    }

    const frenzy = timeLeft <= 20;
    sleigh.bobT += dt * 3.1;
    const targetSpeed = frenzy ? 385 : 245;
    if (Math.random() < dt * (frenzy ? 0.65 : 0.35)) sleigh.dir *= -1;
    sleigh.vx += (sleigh.dir * targetSpeed - sleigh.vx) * dt * 2.5;
    sleigh.x += sleigh.vx * dt;
    if (sleigh.x < 195) { sleigh.x = 195; sleigh.dir = 1; }
    if (sleigh.x > LOGICAL_W - 195) { sleigh.x = LOGICAL_W - 195; sleigh.dir = -1; }

    sleigh.trail.push({ x: sleigh.x - sleigh.dir * 135, y: SLEIGH_Y + 22 + Math.sin(sleigh.bobT) * 7, life: 0.7 });
    for (let i = sleigh.trail.length - 1; i >= 0; i--) {
      sleigh.trail[i].life -= dt * 1.4;
      if (sleigh.trail[i].life <= 0) sleigh.trail.splice(i, 1);
    }

    cats.forEach((c) => {
      if (c.hop > 0) c.hop = Math.max(0, c.hop - dt * 3.4);
      if (c.bubbleT > 0) c.bubbleT = Math.max(0, c.bubbleT - dt);
      if (c.throwAnim > 0) c.throwAnim = Math.max(0, c.throwAnim - dt * 2.1);
    });

    dropTimer -= dt;
    if (dropTimer <= 0) {
      spawnCatItem();
      const baseInterval = frenzy ? 0.42 : 0.74;
      dropTimer = baseInterval * (0.72 + Math.random() * 0.56);
    }

    for (const p of gamePlayers) {
      updateFaceState(p, dt);

      if (p.isKeyboard) {
        const kbDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        p.inputDir = Math.abs(tvTouchDir) > 0.01 ? tvTouchDir : kbDir;
        if (keys.dash || tvDashQueued) {
          triggerDash(p);
          keys.dash = false;
          tvDashQueued = false;
        }
      }

      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
      if (p.turboTime > 0) p.turboTime = Math.max(0, p.turboTime - dt);
      if (p.stunTime > 0) p.stunTime = Math.max(0, p.stunTime - dt);
      if (p.bounceT > 0) p.bounceT = Math.max(0, p.bounceT - dt * 5);

      const baseSpeed = p.turboTime > 0 ? 740 : 560;
      const moveSpeed = p.dashTime > 0 ? 1180 : p.stunTime > 0 ? 175 : baseSpeed;
      const desiredVx = p.dashTime > 0 ? p.facing * moveSpeed : p.inputDir * moveSpeed;

      p.vx += (desiredVx - p.vx) * Math.min(1, dt * (p.dashTime > 0 ? 22 : 14));
      p.x += p.vx * dt;
      if (Math.abs(p.inputDir) > 0.08 && p.dashTime <= 0) p.facing = p.inputDir > 0 ? 1 : -1;
      p.x = Math.max(66, Math.min(LOGICAL_W - 66, p.x));
      if (Math.abs(p.vx) > 25) p.walkPhase += dt * (Math.abs(p.vx) * 0.022 + 4);
      else p.walkPhase += dt * 2.5;
    }

    let hudDirty = false;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.age += dt;
      it.rot += it.vrot * dt;
      it.x += it.vx * dt;
      it.vy += 185 * dt;
      it.y += it.vy * dt;

      if (it.x < 45) { it.x = 45; it.vx = Math.abs(it.vx); }
      if (it.x > LOGICAL_W - 45) { it.x = LOGICAL_W - 45; it.vx = -Math.abs(it.vx); }

      // Emit continuous rising dark smoke puffs from smoke_bomb!
      if (it.type === 'smoke_bomb') {
        it.smokeTimer -= dt;
        if (it.smokeTimer <= 0) {
          it.smokeTimer = 0.055;
          smokeParticles.push({
            x: it.x + (Math.random() - 0.5) * 18,
            y: it.y - 26,
            vx: (Math.random() - 0.5) * 24,
            vy: -55 - Math.random() * 45,
            r: 9 + Math.random() * 8,
            life: 0.72 + Math.random() * 0.25,
            maxLife: 0.97,
            dark: Math.random() < 0.78,
          });
        }
      } else if (it.type === 'borscht_pot') {
        // Light steam puffs from hot borscht
        it.smokeTimer -= dt;
        if (it.smokeTimer <= 0) {
          it.smokeTimer = 0.14;
          smokeParticles.push({
            x: it.x + (Math.random() - 0.5) * 22,
            y: it.y - 22,
            vx: (Math.random() - 0.5) * 16,
            vy: -42 - Math.random() * 24,
            r: 7 + Math.random() * 5,
            life: 0.55,
            maxLife: 0.55,
            dark: false,
          });
        }
      }

      // Catch collision with chibi character body / basket
      let caughtBy = null;
      for (const p of gamePlayers) {
        const catchRadius = p.turboTime > 0 ? 80 : 62;
        const dx = Math.abs(it.x - p.x);
        const dy = it.y - (GROUND_Y - 8);
        if (dx < catchRadius && dy > -92 && dy < 58) {
          caughtBy = p;
          break;
        }
      }

      if (caughtBy) {
        hudDirty = true;
        caughtBy.bounceT = 1.0;
        const target = findClientByAvatar(caughtBy.id);

        if (it.isBad) {
          caughtBy.combo = 0;
          caughtBy.badCount++;
          caughtBy.expr = 'shock';

          let penalty = 15;
          let stun = 1.0;
          let label = '';
          let kind = 'coal';

          if (it.type === 'smoke_bomb') {
            penalty = 25;
            stun = 1.3;
            caughtBy.bombCount++;
            screenShake = 18;
            sfx.explosion();
            label = 'BUM! -25 💣';
            kind = 'bomb';
            spawnBurst(it.x, it.y, '#f97316', 28, 320);
            spawnBurst(it.x, it.y, '#fde047', 16, 260);
            for (let s = 0; s < 14; s++) {
              smokeParticles.push({
                x: it.x + (Math.random() - 0.5) * 32,
                y: it.y + (Math.random() - 0.5) * 24,
                vx: (Math.random() - 0.5) * 140,
                vy: -80 - Math.random() * 90,
                r: 18 + Math.random() * 16,
                life: 0.9,
                maxLife: 0.9,
                dark: true,
              });
            }
          } else if (it.type === 'ornament') {
            penalty = 10;
            stun = 0.8;
            screenShake = 7;
            sfx.shatter();
            label = 'Bombka! -10';
            kind = 'bad';
            spawnBurst(it.x, it.y, it.color, 20, 260);
            spawnBurst(it.x, it.y, '#e0f2fe', 10, 240);
          } else if (it.type === 'borscht_pot') {
            penalty = 15;
            stun = 1.0;
            screenShake = 10;
            sfx.splash();
            label = 'Barszcz! -15 🍲';
            kind = 'bad';
            spawnBurst(it.x, it.y, '#9f1239', 24, 270);
            spawnBurst(it.x, it.y, '#e11d48', 12, 220);
          } else {
            penalty = 15;
            stun = 1.0;
            screenShake = 10;
            sfx.splash();
            label = 'Karp! -15 🐟';
            kind = 'bad';
            spawnBurst(it.x, it.y, '#38bdf8', 20, 250);
            spawnBurst(it.x, it.y, '#cbd5e1', 10, 210);
          }

          caughtBy.score = Math.max(0, caughtBy.score - penalty);
          caughtBy.stunTime = stun;
          caughtBy.exprTimer = stun;
          addPopup(it.x, it.y - 30, label, '#fb7185');
          if (target) {
            sendConn(target.conn, { type: 'player_event', kind, delta: -penalty, score: caughtBy.score, combo: 0, label });
          }
        } else {
          caughtBy.combo++;
          caughtBy.maxCombo = Math.max(caughtBy.maxCombo, caughtBy.combo);
          caughtBy.catchCount++;
          caughtBy.expr = 'happy';
          caughtBy.exprTimer = 0.9;
          const comboBonus = Math.min(20, Math.floor(caughtBy.combo / 3) * 5);

          let pts = 10;
          let label = '';
          let burstColor = '#fde047';
          let kind = 'catch';

          if (it.type === 'gift') {
            pts = 10 + comboBonus;
            label = `+${pts}`;
            burstColor = it.color;
            sfx.catch(caughtBy.combo);
          } else if (it.type === 'golden_gift') {
            pts = 30 + comboBonus;
            label = `+${pts} ✨`;
            burstColor = '#fbbf24';
            kind = 'golden';
            sfx.golden();
          } else if (it.type === 'cat_treat') {
            pts = 20 + comboBonus;
            caughtBy.treatCount++;
            caughtBy.turboTime = TURBO_DURATION;
            label = `SMACZEK! +${pts} 🐱`;
            burstColor = '#f59e0b';
            kind = 'turbo';
            sfx.catTreat();
          }

          caughtBy.score += pts;
          if (caughtBy.combo >= 3 && it.type !== 'cat_treat') label += ` x${caughtBy.combo}`;
          spawnBurst(it.x, it.y, burstColor, it.type === 'golden_gift' ? 24 : 16, 250);
          addPopup(it.x, it.y - 30, label, burstColor);
          if (target) {
            sendConn(target.conn, { type: 'player_event', kind, delta: pts, score: caughtBy.score, combo: caughtBy.combo, label });
          }
        }

        items.splice(i, 1);
        continue;
      }

      if (it.y > LOGICAL_H + 55) items.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = smokeParticles.length - 1; i >= 0; i--) {
      const sm = smokeParticles[i];
      sm.life -= dt;
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.r += dt * 16;
      if (sm.life <= 0) smokeParticles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life -= dt;
      pp.y -= 68 * dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    if (hudDirty) renderHud();

    if (animTime - lastHudBroadcast > 0.25) {
      lastHudBroadcast = animTime;
      const scores = {};
      gamePlayers.forEach((p) => { scores[p.id] = { score: p.score, combo: p.combo }; });
      broadcastPhones({ type: 'hud_update', timeLeft: Math.ceil(timeLeft), frenzy, scores });
    }
  }

  // Calibrated facial animation overlay drawn right on top of chibi PNG
  function drawFaceOverlay(c, rig, drawX, drawY, drawW, drawH, state) {
    if (!rig) return;
    const isBlinking = state.expr === 'idle' && state.blinkDur > 0;
    if (state.expr === 'idle' && !isBlinking) return;

    const lx = drawX + rig.lx * drawW;
    const ly = drawY + rig.ly * drawH;
    const rx = drawX + rig.rx * drawW;
    const ry = drawY + rig.ry * drawH;
    const erx = rig.er * drawW;
    const ery = erx * (rig.isCat ? 0.85 : 0.92);
    const mx = drawX + rig.mx * drawW;
    const my = drawY + rig.my * drawH;

    const coverEye = (ex, ey) => {
      c.fillStyle = rig.tone;
      c.beginPath();
      c.ellipse(ex, ey, erx * 1.02, ery * 0.95, 0, 0, Math.PI * 2);
      c.fill();
    };

    const ink = rig.isCat && rig.tone === '#262426' ? '#fef08a' : '#2f1a12';

    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';

    if (isBlinking) {
      coverEye(lx, ly);
      coverEye(rx, ry);
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.2, drawW * 0.025);
      for (const [ex, ey] of [[lx, ly], [rx, ry]]) {
        c.beginPath();
        c.arc(ex, ey - ery * 0.15, erx * 0.78, Math.PI * 0.12, Math.PI * 0.88);
        c.stroke();
      }
    } else if (state.expr === 'happy' || state.expr === 'meow') {
      coverEye(lx, ly);
      coverEye(rx, ry);
      // Rosy blush ovals
      c.fillStyle = 'rgba(244, 114, 182, 0.38)';
      c.beginPath();
      c.ellipse(lx - erx * 0.5, ly + ery * 1.25, erx * 0.7, ery * 0.42, 0, 0, Math.PI * 2);
      c.ellipse(rx + erx * 0.5, ry + ery * 1.25, erx * 0.7, ery * 0.42, 0, 0, Math.PI * 2);
      c.fill();
      // Joyful ^ ^ arcs
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.5, drawW * 0.028);
      for (const [ex, ey] of [[lx, ly], [rx, ry]]) {
        c.beginPath();
        c.arc(ex, ey + ery * 0.25, erx * 0.75, Math.PI * 1.12, Math.PI * 1.88);
        c.stroke();
      }
      // Open happy smile / cute meow mouth
      if (state.expr === 'meow') {
        c.fillStyle = '#f43f5e';
        c.strokeStyle = '#3b1d1d';
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(mx, my + drawH * 0.015, erx * 0.55, ery * 0.62, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      } else {
        c.fillStyle = '#e11d48';
        c.strokeStyle = '#3b1d1d';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(mx, my - ery * 0.1, erx * 0.85, 0.05, Math.PI - 0.05);
        c.closePath();
        c.fill();
        c.stroke();
      }
    } else if (state.expr === 'shock') {
      coverEye(lx, ly);
      coverEye(rx, ry);
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.6, drawW * 0.028);
      // > < squinting shock eyes
      const sz = erx * 0.68;
      c.beginPath();
      c.moveTo(lx - sz, ly - sz * 0.65); c.lineTo(lx + sz * 0.6, ly); c.lineTo(lx - sz, ly + sz * 0.65);
      c.moveTo(rx + sz, ry - sz * 0.65); c.lineTo(rx - sz * 0.6, ry); c.lineTo(rx + sz, ry + sz * 0.65);
      c.stroke();
      // Shocked "O" mouth
      c.fillStyle = '#4c1d24';
      c.strokeStyle = '#1f0d12';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(mx, my + ery * 0.1, erx * 0.58, ery * 0.72, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (state.expr === 'cheeky') {
      // Mischievous slanted half-lids for cats dropping traps
      c.fillStyle = rig.tone;
      c.beginPath();
      c.moveTo(lx - erx * 1.1, ly - ery * 0.9);
      c.lineTo(lx + erx * 1.1, ly - ery * 0.35);
      c.lineTo(lx + erx * 1.1, ly - ery * 1.1);
      c.lineTo(lx - erx * 1.1, ly - ery * 1.1);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(rx + erx * 1.1, ry - ery * 0.9);
      c.lineTo(rx - erx * 1.1, ry - ery * 0.35);
      c.lineTo(rx - erx * 1.1, ry - ery * 1.1);
      c.lineTo(rx + erx * 1.1, ry - ery * 1.1);
      c.closePath();
      c.fill();

      c.strokeStyle = ink;
      c.lineWidth = Math.max(2, drawW * 0.024);
      c.beginPath();
      c.moveTo(lx - erx * 0.9, ly - ery * 0.7); c.lineTo(lx + erx * 0.95, ly - ery * 0.2);
      c.moveTo(rx + erx * 0.9, ry - ery * 0.7); c.lineTo(rx - erx * 0.95, ry - ery * 0.2);
      c.stroke();

      // Cheeky smirk
      c.beginPath();
      c.moveTo(mx - erx * 0.5, my + ery * 0.1);
      c.quadraticCurveTo(mx + erx * 0.2, my + ery * 0.55, mx + erx * 0.85, my - ery * 0.2);
      c.stroke();
    }

    c.restore();
  }

  function drawScenery(c) {
    const sky = c.createLinearGradient(0, 0, 0, GROUND_Y + 40);
    sky.addColorStop(0, '#070e23');
    sky.addColorStop(0.45, '#11224a');
    sky.addColorStop(0.85, '#1d3a68');
    sky.addColorStop(1, '#2d517a');
    c.fillStyle = sky;
    c.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    c.save();
    c.globalAlpha = 0.2;
    const aur = c.createLinearGradient(0, 60, LOGICAL_W, 290);
    aur.addColorStop(0, 'rgba(16, 185, 129, 0)');
    aur.addColorStop(0.3, 'rgba(52, 211, 153, 0.85)');
    aur.addColorStop(0.65, 'rgba(139, 92, 246, 0.7)');
    aur.addColorStop(1, 'rgba(56, 189, 248, 0)');
    c.fillStyle = aur;
    c.beginPath();
    c.moveTo(0, 210);
    for (let x = 0; x <= LOGICAL_W; x += 80) c.lineTo(x, 165 + Math.sin(x * 0.004 + animTime * 0.55) * 48);
    c.lineTo(LOGICAL_W, 330);
    for (let x = LOGICAL_W; x >= 0; x -= 80) c.lineTo(x, 260 + Math.cos(x * 0.0035 + animTime * 0.45) * 35);
    c.closePath();
    c.fill();
    c.restore();

    c.save();
    const moonX = 1360, moonY = 125;
    const mg = c.createRadialGradient(moonX, moonY, 18, moonX, moonY, 130);
    mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    mg.addColorStop(0.38, 'rgba(253, 224, 71, 0.28)');
    mg.addColorStop(1, 'rgba(253, 224, 71, 0)');
    c.fillStyle = mg;
    c.beginPath(); c.arc(moonX, moonY, 130, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fef9c3';
    c.beginPath(); c.arc(moonX, moonY, 44, 0, Math.PI * 2); c.fill();
    c.restore();

    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * s.s + s.p));
      c.fillStyle = `rgba(255, 250, 220, ${a.toFixed(2)})`;
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
    }

    c.fillStyle = '#1e3a5f';
    c.beginPath();
    c.moveTo(0, LOGICAL_H); c.lineTo(0, 620);
    c.quadraticCurveTo(380, 520, 780, 610);
    c.quadraticCurveTo(1220, 505, LOGICAL_W, 600);
    c.lineTo(LOGICAL_W, LOGICAL_H); c.closePath(); c.fill();

    for (const cb of cabins) {
      c.save();
      c.translate(cb.x, 650); c.scale(cb.scale, cb.scale);
      c.fillStyle = '#5b3a29'; c.fillRect(-46, -42, 92, 58);
      c.fillStyle = '#f1f5f9';
      c.beginPath(); c.moveTo(-60, -38); c.lineTo(0, -86); c.lineTo(60, -38); c.closePath(); c.fill();
      c.fillStyle = '#fde047'; c.shadowColor = '#f59e0b'; c.shadowBlur = 14;
      c.fillRect(-30, -24, 20, 20); c.fillRect(10, -24, 20, 20);
      c.shadowBlur = 0; c.restore();
    }

    for (const pn of pines) {
      c.save();
      c.translate(pn.x, 680 + pn.layer * 20); c.scale(pn.scale, pn.scale);
      c.fillStyle = pn.layer === 0 ? '#14532d' : '#166534';
      for (let t = 0; t < 3; t++) {
        const y = -t * 36, w = 54 - t * 11;
        c.beginPath(); c.moveTo(-w, y); c.lineTo(0, y - 62); c.lineTo(w, y); c.closePath(); c.fill();
        c.fillStyle = '#e2e8f0';
        c.beginPath(); c.moveTo(-w * 0.45, y - 36); c.lineTo(0, y - 62); c.lineTo(w * 0.45, y - 36); c.closePath(); c.fill();
        c.fillStyle = pn.layer === 0 ? '#14532d' : '#166534';
      }
      c.restore();
    }

    const snowG = c.createLinearGradient(0, 710, 0, LOGICAL_H);
    snowG.addColorStop(0, '#f8fafc'); snowG.addColorStop(0.55, '#dbeafe'); snowG.addColorStop(1, '#bfdbfe');
    c.fillStyle = snowG;
    c.beginPath();
    c.moveTo(0, LOGICAL_H); c.lineTo(0, 735);
    c.quadraticCurveTo(420, 708, 820, 730);
    c.quadraticCurveTo(1220, 750, LOGICAL_W, 718);
    c.lineTo(LOGICAL_W, LOGICAL_H); c.closePath(); c.fill();
  }

  function drawSleighAndCats(c) {
    const sy = SLEIGH_Y + Math.sin(sleigh.bobT) * 7;

    for (const tr of sleigh.trail) {
      c.save();
      c.globalAlpha = Math.max(0, tr.life) * 0.7;
      c.fillStyle = '#fde047';
      c.beginPath(); c.arc(tr.x, tr.y, 4 + tr.life * 6, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    c.save();
    c.translate(sleigh.x, sy);

    // Back velvet rim behind cats
    c.fillStyle = '#881337';
    c.beginPath(); c.roundRect(-146, -10, 292, 34, 16); c.fill();

    // 3 Cat cutouts sitting DIRECTLY inside the open sleigh — NO CIRCLES!
    for (const cat of cats) {
      const img = images[cat.imgKey];
      const cw = 104, ch = 104;
      const cx = cat.offsetX;
      const hopY = Math.sin(cat.hop * Math.PI) * 20;
      const wiggle = Math.sin(animTime * 4.5 + cat.offsetX) * 0.04;

      c.save();
      c.translate(cx, 12 - hopY);
      c.rotate(wiggle);
      const dx = -cw / 2, dy = -ch + 10;
      if (img && img.complete && img.naturalWidth > 0) {
        c.drawImage(img, dx, dy, cw, ch);
      }
      drawFaceOverlay(c, FACE_RIG[cat.id], dx, dy, cw, ch, cat);
      c.restore();

      if (cat.bubbleT > 0 && cat.bubble) {
        c.save();
        c.globalAlpha = Math.min(1, cat.bubbleT * 2.5);
        c.fillStyle = '#fffdf5';
        c.strokeStyle = cat.color;
        c.lineWidth = 3;
        c.beginPath(); c.roundRect(cx - 52, -104 - hopY, 104, 28, 12); c.fill(); c.stroke();
        c.fillStyle = '#0f172a';
        c.font = '800 13px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(cat.bubble, cx, -85 - hopY);
        c.restore();
      }
    }

    // Golden runners
    c.strokeStyle = '#fbbf24';
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-165, 48); c.lineTo(165, 48);
    c.quadraticCurveTo(194, 48, 186, 20);
    c.stroke();
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(-105, 28); c.lineTo(-105, 48); c.moveTo(105, 28); c.lineTo(105, 48); c.stroke();

    // Sleigh front body covering bottom paws nicely
    const bodyGrad = c.createLinearGradient(0, -2, 0, 38);
    bodyGrad.addColorStop(0, '#e11d48');
    bodyGrad.addColorStop(1, '#881337');
    c.fillStyle = bodyGrad;
    c.strokeStyle = '#fbbf24';
    c.lineWidth = 4.5;
    c.beginPath(); c.roundRect(-152, 2, 304, 34, 16); c.fill(); c.stroke();

    // Festive golden decorative trim along sleigh (no cat name labels!)
    c.fillStyle = '#fde68a';
    c.beginPath(); c.roundRect(-132, 16, 264, 5, 3); c.fill();
    c.fillStyle = '#fbbf24';
    for (const gx of [-118, -47, 47, 118]) {
      c.beginPath(); c.arc(gx, 18.5, 4.5, 0, Math.PI * 2); c.fill();
    }

    // Animated cat paws resting on the sleigh rim & swatting/throwing items!
    for (const cat of cats) {
      for (const side of [-1, 1]) {
        const isThrowing = cat.throwAnim > 0 && cat.throwSide === side;
        let armLen = 0;
        let pawAngle = side * 0.12;
        let pawOffsetX = 0;
        let pawOffsetY = 0;
        let showPads = false;
        let showSwoosh = false;

        if (isThrowing) {
          const t = 1 - cat.throwAnim; // 0 -> 1 over ~0.48s
          if (t < 0.30) {
            // Wind-up: paw lifts up & leans slightly outward
            const k = t / 0.30;
            pawOffsetY = -20 * Math.sin(k * Math.PI * 0.5);
            pawOffsetX = side * 6 * k;
            pawAngle = -side * 0.55 * k;
            showPads = k > 0.35;
          } else if (t < 0.72) {
            // Swat/toss sharply downward & outward over sleigh edge
            const k = (t - 0.30) / 0.42;
            const arc = Math.sin(k * Math.PI);
            pawOffsetY = -20 * (1 - k) + 28 * k;
            pawOffsetX = side * (6 + 14 * arc);
            pawAngle = side * (-0.55 + 1.3 * k);
            armLen = 22 * Math.sin(k * Math.PI * 0.85);
            showPads = true;
            showSwoosh = k > 0.12 && k < 0.88;
          } else {
            // Smooth return to resting position on sleigh rim
            const k = (t - 0.72) / 0.28;
            pawOffsetY = 28 * (1 - k);
            pawOffsetX = side * 6 * (1 - k);
            pawAngle = side * 0.75 * (1 - k);
          }
        }

        const baseX = cat.offsetX + side * 22;
        const baseY = 4;

        c.save();
        c.translate(baseX + pawOffsetX, baseY + pawOffsetY);
        c.rotate(pawAngle);

        // Little furry arm connecting paw back into sleigh rim
        if (armLen > 1) {
          c.fillStyle = cat.pawArm;
          c.strokeStyle = cat.pawStroke;
          c.lineWidth = 2;
          c.beginPath();
          c.roundRect(-8, -armLen - 4, 16, armLen + 10, 8);
          c.fill();
          c.stroke();
        }

        // Motion swoosh lines during throw swat
        if (showSwoosh) {
          c.save();
          c.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          c.lineWidth = 3;
          c.lineCap = 'round';
          for (let s = 0; s < 3; s++) {
            const syLine = -26 + s * 9;
            c.beginPath();
            c.moveTo(side * -14, syLine);
            c.quadraticCurveTo(side * -2, syLine - 5, side * 12, syLine + 1);
            c.stroke();
          }
          c.restore();
        }

        // Cute rounded cat paw
        c.fillStyle = cat.pawColor;
        c.strokeStyle = cat.pawStroke;
        c.lineWidth = 2.2;
        c.beginPath();
        c.ellipse(0, 0, 11.5, 9.5, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        if (showPads) {
          // Pink toe beans when tossing!
          c.fillStyle = cat.padColor;
          c.beginPath();
          c.ellipse(0, 2.2, 4.2, 3.2, 0, 0, Math.PI * 2);
          c.arc(-5, -2.5, 2, 0, Math.PI * 2);
          c.arc(0, -4, 2.1, 0, Math.PI * 2);
          c.arc(5, -2.5, 2, 0, Math.PI * 2);
          c.fill();
        } else {
          // Subtle resting claw/toe lines
          c.strokeStyle = cat.pawStroke;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(-4, 2); c.lineTo(-4, 7.5);
          c.moveTo(4, 2); c.lineTo(4, 7.5);
          c.stroke();
        }

        c.restore();
      }
    }

    c.restore();
  }

  function drawItem(c, it) {
    c.save();
    c.translate(it.x, it.y);

    if (it.type === 'gift') {
      c.rotate(it.rot);
      c.fillStyle = it.color; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(-22, -22, 44, 44, 7); c.fill(); c.stroke();
      c.fillStyle = '#fde047';
      c.fillRect(-5, -22, 10, 44); c.fillRect(-22, -5, 44, 10);
      c.beginPath(); c.arc(-8, -24, 7, 0, Math.PI * 2); c.arc(8, -24, 7, 0, Math.PI * 2); c.fill();
    } else if (it.type === 'golden_gift') {
      c.rotate(it.rot);
      c.shadowColor = '#fbbf24'; c.shadowBlur = 24;
      const g = c.createLinearGradient(-26, -26, 26, 26);
      g.addColorStop(0, '#fef08a'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#fde047');
      c.fillStyle = g; c.strokeStyle = '#fffbeb'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(-25, -25, 50, 50, 8); c.fill(); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = '#e11d48';
      c.fillRect(-6, -25, 12, 50); c.fillRect(-25, -6, 50, 12);
      c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('✨', 0, -33);
    } else if (it.type === 'cat_treat') {
      // Adorable cat-head-shaped golden biscuit bonus!
      c.rotate(Math.sin(it.age * 5) * 0.16);
      c.shadowColor = '#fbbf24'; c.shadowBlur = 22;
      c.fillStyle = '#f59e0b';
      c.strokeStyle = '#fef3c7';
      c.lineWidth = 3.5;
      // Left & right cat ears
      c.beginPath();
      c.moveTo(-22, -8); c.lineTo(-24, -29); c.lineTo(-6, -18); c.closePath();
      c.moveTo(22, -8); c.lineTo(24, -29); c.lineTo(6, -18); c.closePath();
      c.fill(); c.stroke();
      // Cat head biscuit body
      const bg = c.createRadialGradient(-6, -6, 4, 0, 2, 26);
      bg.addColorStop(0, '#fde68a'); bg.addColorStop(1, '#d97706');
      c.fillStyle = bg;
      c.beginPath(); c.ellipse(0, 2, 24, 20, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.shadowBlur = 0;
      // Cute inner ears
      c.fillStyle = '#fda4af';
      c.beginPath();
      c.moveTo(-18, -12); c.lineTo(-20, -23); c.lineTo(-10, -16); c.closePath();
      c.moveTo(18, -12); c.lineTo(20, -23); c.lineTo(10, -16); c.closePath();
      c.fill();
      // Tiny biscuit face
      c.fillStyle = '#78350f';
      c.beginPath(); c.arc(-8, -1, 2.8, 0, Math.PI * 2); c.arc(8, -1, 2.8, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f43f5e';
      c.beginPath(); c.arc(0, 4, 2.6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#78350f'; c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(-12, 3); c.lineTo(-20, 1); c.moveTo(-12, 6); c.lineTo(-20, 8);
      c.moveTo(12, 3); c.lineTo(20, 1); c.moveTo(12, 6); c.lineTo(20, 8);
      c.stroke();
    } else if (it.type === 'smoke_bomb') {
      // Suspicious gift-shaped bomb with sparking fuse & pulsing red glow
      c.rotate(Math.sin(it.age * 10) * 0.12);
      c.shadowColor = '#ef4444';
      c.shadowBlur = 12 + Math.sin(animTime * 18) * 8;
      c.fillStyle = '#1f2937';
      c.strokeStyle = '#ef4444';
      c.lineWidth = 3;
      c.beginPath(); c.roundRect(-22, -18, 44, 42, 7); c.fill(); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = '#991b1b';
      c.fillRect(-5, -18, 10, 42);
      c.fillRect(-22, -2, 44, 10);
      // Burning fuse on top
      c.strokeStyle = '#d6d3d1'; c.lineWidth = 3.5;
      c.beginPath(); c.moveTo(0, -18); c.quadraticCurveTo(6, -30, 14, -28); c.stroke();
      // Spark flare
      c.fillStyle = Math.sin(animTime * 30) > 0 ? '#fde047' : '#f97316';
      c.beginPath(); c.arc(14, -28, 7 + Math.sin(animTime * 35) * 2.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fef2f2';
      c.font = '900 16px Fredoka, sans-serif';
      c.textAlign = 'center';
      c.fillText('💣', 0, 8);
    } else if (it.type === 'ornament') {
      // Glossy glass Christmas bauble (bombka)
      c.rotate(it.rot * 0.5);
      c.fillStyle = '#cbd5e1';
      c.fillRect(-7, -27, 14, 9);
      c.strokeStyle = '#e2e8f0'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, -30, 5, 0, Math.PI * 2); c.stroke();

      const og = c.createRadialGradient(-8, -6, 3, 0, 2, 24);
      og.addColorStop(0, '#fff');
      og.addColorStop(0.28, it.color);
      og.addColorStop(1, '#1e1b4b');
      c.fillStyle = og;
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 2, 22, 0, Math.PI * 2); c.fill(); c.stroke();
      // Zigzag festive band
      c.strokeStyle = '#fde68a'; c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-18, 4); c.lineTo(-9, -4); c.lineTo(0, 6); c.lineTo(9, -4); c.lineTo(18, 4);
      c.stroke();
    } else if (it.type === 'borscht_pot') {
      // Classic Polish enamel pot with steaming ruby-red barszcz + uszko!
      c.rotate(Math.sin(it.age * 4) * 0.1);
      // Handles
      c.strokeStyle = '#cbd5e1'; c.lineWidth = 4.5;
      c.beginPath();
      c.arc(-25, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
      c.stroke();
      c.beginPath();
      c.arc(25, 0, 7, -Math.PI * 0.5, Math.PI * 0.5);
      c.stroke();
      // Pot body
      c.fillStyle = '#fef2f2'; c.strokeStyle = '#334155'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(-24, -10, 48, 34, 8); c.fill(); c.stroke();
      c.fillStyle = '#be123c';
      c.fillRect(-22, 4, 44, 6);
      // Ruby-red borscht surface
      c.fillStyle = '#881337';
      c.beginPath(); c.ellipse(0, -10, 22, 9, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e11d48';
      c.beginPath(); c.ellipse(0, -11, 18, 6, 0, 0, Math.PI * 2); c.fill();
      // Tiny floating uszko dumpling
      c.fillStyle = '#fde68a';
      c.beginPath(); c.ellipse(4, -12, 6, 4, 0.2, 0, Math.PI * 2); c.fill();
    } else if (it.type === 'carp') {
      // Flapping Christmas carp (karp)
      const flap = Math.sin(it.age * 16) * 0.35;
      c.rotate(Math.sin(it.age * 6) * 0.25);
      // Tail fin
      c.save();
      c.translate(22, 0);
      c.rotate(flap);
      c.fillStyle = '#64748b';
      c.strokeStyle = '#1e293b'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(18, -14); c.lineTo(15, 0); c.lineTo(18, 14); c.closePath(); c.fill(); c.stroke();
      c.restore();
      // Body
      const fg = c.createLinearGradient(0, -16, 0, 16);
      fg.addColorStop(0, '#475569'); fg.addColorStop(0.55, '#94a3b8'); fg.addColorStop(1, '#e2e8f0');
      c.fillStyle = fg;
      c.strokeStyle = '#1e293b'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(-2, 0, 27, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // Dorsal fin
      c.fillStyle = '#64748b';
      c.beginPath(); c.moveTo(-10, -14); c.lineTo(2, -23); c.lineTo(12, -12); c.closePath(); c.fill(); c.stroke();
      // Eye & gill
      c.fillStyle = '#fef08a';
      c.beginPath(); c.arc(-18, -3, 4.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#0f172a';
      c.beginPath(); c.arc(-19, -3, 2.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#334155'; c.lineWidth = 2;
      c.beginPath(); c.arc(-10, 0, 8, -0.7, 0.7); c.stroke();
    }

    c.restore();
  }

  function drawPlayer(c, p, isLeader) {
    const drawW = 132;
    const drawH = 176;
    const bob = Math.abs(Math.sin(p.walkPhase)) * (Math.abs(p.vx) > 30 ? 9 : 2.5);
    const tilt = Math.max(-0.14, Math.min(0.14, p.vx * 0.00022));
    const stretch = 1 + p.bounceT * 0.13;
    const footY = GROUND_Y + 68;

    c.save();
    c.translate(p.x, footY);

    // Glowing snow shadow halo in player's color
    c.fillStyle = p.turboTime > 0
      ? 'rgba(251, 191, 36, 0.45)'
      : `rgba(15, 23, 42, 0.28)`;
    c.beginPath(); c.ellipse(0, 2, 54, 14, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = p.color;
    c.lineWidth = 3.5;
    c.globalAlpha = 0.75;
    c.beginPath(); c.ellipse(0, 2, 46, 10, 0, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;

    // Turbo golden sparkle ring around character
    if (p.turboTime > 0) {
      c.save();
      c.strokeStyle = '#fde047';
      c.lineWidth = 5;
      c.globalAlpha = 0.55 + Math.sin(animTime * 16) * 0.3;
      c.beginPath(); c.ellipse(0, -82, 74, 92, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // Full-body chibi sprite transform (anchored at feet)
    c.translate(0, -bob);
    c.rotate(tilt);
    c.scale(stretch, 1 / Math.sqrt(stretch));

    const dx = -drawW / 2;
    const dy = -drawH;
    const img = images[p.imgKey];
    if (img && img.complete && img.naturalWidth > 0) {
      c.drawImage(img, dx, dy, drawW, drawH);
    }

    // Animated facial expressions directly over chibi head!
    drawFaceOverlay(c, FACE_RIG[p.id], dx, dy, drawW, drawH, p);

    // Subtle woven catch tray at waist level (never covers face!)
    const trayW = p.turboTime > 0 ? 114 : 84;
    c.fillStyle = '#b45309';
    c.strokeStyle = p.turboTime > 0 ? '#fde047' : '#fed7aa';
    c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(-trayW / 2, -52, trayW, 13, 6); c.fill(); c.stroke();

    c.restore();

    // Leader crown above hat
    if (isLeader) {
      c.save();
      c.font = '32px sans-serif';
      c.textAlign = 'center';
      c.fillText('👑', p.x, footY - drawH - bob - 6);
      c.restore();
    }

    // Dizzy stars when stunned
    if (p.stunTime > 0) {
      for (let s = 0; s < 3; s++) {
        const ang = animTime * 8 + (s * Math.PI * 2) / 3;
        c.font = '22px sans-serif';
        c.textAlign = 'center';
        c.fillText('⭐', p.x + Math.cos(ang) * 48, footY - drawH * 0.72 + Math.sin(ang) * 14);
      }
    }

    // Nameplate & dash cooldown bar under feet
    c.save();
    c.fillStyle = 'rgba(11, 19, 43, 0.88)';
    c.strokeStyle = p.color;
    c.lineWidth = 2;
    c.beginPath(); c.roundRect(p.x - 48, footY + 14, 96, 24, 12); c.fill(); c.stroke();
    c.fillStyle = '#fff';
    c.font = '800 13px Fredoka, sans-serif';
    c.textAlign = 'center';
    c.fillText(p.name, p.x, footY + 31);

    if (p.dashCooldown > 0) {
      const pct = 1 - p.dashCooldown / DASH_COOLDOWN;
      c.fillStyle = 'rgba(15, 23, 42, 0.7)';
      c.fillRect(p.x - 36, footY + 42, 72, 6);
      c.fillStyle = '#38bdf8';
      c.fillRect(p.x - 36, footY + 42, 72 * pct, 6);
    }
    c.restore();
  }

  function renderGame() {
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * screenShake * 1.4,
        (Math.random() - 0.5) * screenShake * 1.4
      );
    }

    drawScenery(ctx);
    drawSleighAndCats(ctx);

    // Smoke & steam trail behind items
    for (const sm of smokeParticles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (sm.life / sm.maxLife) * (sm.dark ? 0.62 : 0.48));
      ctx.fillStyle = sm.dark ? '#334155' : '#f8fafc';
      ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (const it of items) drawItem(ctx, it);

    const sorted = [...gamePlayers].sort((a, b) => b.score - a.score);
    const leaderId = sorted[0] && sorted[0].score > 0 ? sorted[0].id : null;
    for (const p of gamePlayers) drawPlayer(ctx, p, p.id === leaderId);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    for (const f of snowflakes) {
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }

    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (const pp of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.font = '700 30px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(11, 19, 43, 0.9)';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function renderBgSnow(dt) {
    const w = window.innerWidth, h = window.innerHeight;
    bgSnowCtx.clearRect(0, 0, w, h);
    bgSnowCtx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    for (const f of bgFlakes) {
      f.sway += dt * 1.1; f.y += f.vy * dt; f.x += Math.sin(f.sway) * 18 * dt;
      if (f.y > h + 8) { f.y = -8; f.x = Math.random() * w; }
      bgSnowCtx.beginPath(); bgSnowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2); bgSnowCtx.fill();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    if (phase === 'lobby' || phase === 'results') renderBgSnow(dt);
    else { updateGame(dt); renderGame(); }
    requestAnimationFrame(loop);
  }

  // Built-in mobile Touch / Tilt / Rotate controls on the main page
  function shouldShowTvMobileControls() {
    const inGame = phase === 'countdown' || phase === 'playing';
    if (!inGame) return false;
    const hasLocal = gamePlayers.some((p) => p.isKeyboard);
    return touchControlsForced || (isTouchDevice && hasLocal);
  }

  function updateTvMobileUI() {
    const showCtrl = shouldShowTvMobileControls();
    if (tvMobileControls) tvMobileControls.classList.toggle('hidden', !showCtrl);
    if (toggleTouchBtn) {
      toggleTouchBtn.style.opacity = showCtrl ? '1' : '0.72';
    }
    const isPortrait = window.innerHeight > window.innerWidth;
    const showRotate = showCtrl && isPortrait && !tvRotateDismissed;
    if (tvRotateOverlay) tvRotateOverlay.classList.toggle('hidden', !showRotate);
    if (gameScreenEl) {
      gameScreenEl.classList.toggle('portrait-dock', showCtrl && isPortrait && tvRotateDismissed);
    }
    if (!showCtrl) {
      tvTouchDir = 0;
      if (tvBtnLeft) tvBtnLeft.classList.remove('active');
      if (tvBtnRight) tvBtnRight.classList.remove('active');
    }
  }

  function onTvDeviceOrientation(e) {
    if (tvControlMode !== 'tilt' || !shouldShowTvMobileControls()) return;
    if (e.beta === null && e.gamma === null) return;

    const angle = (screen.orientation && typeof screen.orientation.angle === 'number')
      ? screen.orientation.angle
      : (typeof window.orientation === 'number' ? window.orientation : 0);

    let rawTilt = 0;
    if (angle === 90) rawTilt = Number(e.beta || 0);
    else if (angle === 270 || angle === -90) rawTilt = -Number(e.beta || 0);
    else rawTilt = Number(e.gamma || 0);

    tvLastRawTilt = rawTilt;
    if (tvTiltZero === null) tvTiltZero = rawTilt;

    const delta = rawTilt - tvTiltZero;
    let dir = 0;
    if (Math.abs(delta) > TILT_DEADZONE) {
      const sign = delta > 0 ? 1 : -1;
      dir = sign * Math.min(1, (Math.abs(delta) - TILT_DEADZONE) / (TILT_MAX - TILT_DEADZONE));
    }
    tvTouchDir = dir;
    if (tvTiltThumb) tvTiltThumb.style.left = `${50 + dir * 40}%`;
  }

  async function setTvControlMode(mode) {
    if (tvTiltStatus) tvTiltStatus.textContent = '';
    if (mode === 'tilt') {
      if (typeof DeviceOrientationEvent === 'undefined') {
        if (tvTiltStatus) tvTiltStatus.textContent = 'Brak czujnika przechylenia';
        return;
      }
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        try {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm !== 'granted') {
            if (tvTiltStatus) tvTiltStatus.textContent = 'Brak zgody na czujnik ruchu';
            return;
          }
        } catch {
          if (tvTiltStatus) tvTiltStatus.textContent = 'Nie udało się włączyć czujnika';
          return;
        }
      }
      tvControlMode = 'tilt';
      tvTiltZero = null;
      tvTouchDir = 0;
      if (!tvTiltListening) {
        window.addEventListener('deviceorientation', onTvDeviceOrientation, true);
        tvTiltListening = true;
      }
      if (tvDpad) tvDpad.classList.add('hidden');
      if (tvTiltGauge) tvTiltGauge.classList.remove('hidden');
      if (tvCalibrateBtn) tvCalibrateBtn.classList.remove('hidden');
      if (tvModeTouchBtn) tvModeTouchBtn.classList.remove('active');
      if (tvModeTiltBtn) tvModeTiltBtn.classList.add('active');
      if (tvTiltThumb) tvTiltThumb.style.left = '50%';
      try { navigator.vibrate?.(20); } catch {}
    } else {
      tvControlMode = 'touch';
      tvTouchDir = 0;
      if (tvTiltGauge) tvTiltGauge.classList.add('hidden');
      if (tvCalibrateBtn) tvCalibrateBtn.classList.add('hidden');
      if (tvDpad) tvDpad.classList.remove('hidden');
      if (tvModeTiltBtn) tvModeTiltBtn.classList.remove('active');
      if (tvModeTouchBtn) tvModeTouchBtn.classList.add('active');
      try { navigator.vibrate?.(15); } catch {}
    }
  }

  if (toggleTouchBtn) {
    toggleTouchBtn.addEventListener('click', () => {
      touchControlsForced = !shouldShowTvMobileControls();
      tvRotateDismissed = false;
      updateTvMobileUI();
    });
  }
  if (tvDismissRotateBtn) {
    tvDismissRotateBtn.addEventListener('click', () => {
      tvRotateDismissed = true;
      updateTvMobileUI();
    });
  }
  if (tvModeTouchBtn) tvModeTouchBtn.addEventListener('click', () => setTvControlMode('touch'));
  if (tvModeTiltBtn) tvModeTiltBtn.addEventListener('click', () => setTvControlMode('tilt'));
  if (tvCalibrateBtn) {
    tvCalibrateBtn.addEventListener('click', () => {
      tvTiltZero = tvLastRawTilt;
      tvTouchDir = 0;
      if (tvTiltThumb) tvTiltThumb.style.left = '50%';
      if (tvTiltStatus) {
        tvTiltStatus.textContent = 'Wyzerowano! ✓';
        setTimeout(() => { tvTiltStatus.textContent = ''; }, 1100);
      }
      try { navigator.vibrate?.(15); } catch {}
    });
  }

  if (tvDpad) {
    let activePtr = null;
    const setFromEvent = (e) => {
      const rect = tvDpad.getBoundingClientRect();
      const dir = (e.clientX - rect.left) < rect.width / 2 ? -1 : 1;
      tvTouchDir = dir;
      if (tvBtnLeft) tvBtnLeft.classList.toggle('active', dir < 0);
      if (tvBtnRight) tvBtnRight.classList.toggle('active', dir > 0);
    };
    tvDpad.addEventListener('pointerdown', (e) => {
      if (tvControlMode !== 'touch') return;
      e.preventDefault();
      activePtr = e.pointerId;
      tvDpad.setPointerCapture?.(e.pointerId);
      setFromEvent(e);
      try { navigator.vibrate?.(10); } catch {}
    });
    tvDpad.addEventListener('pointermove', (e) => {
      if (tvControlMode !== 'touch' || e.pointerId !== activePtr) return;
      e.preventDefault();
      setFromEvent(e);
    });
    const endTvDpad = (e) => {
      if (e.pointerId !== activePtr) return;
      activePtr = null;
      tvTouchDir = 0;
      if (tvBtnLeft) tvBtnLeft.classList.remove('active');
      if (tvBtnRight) tvBtnRight.classList.remove('active');
    };
    tvDpad.addEventListener('pointerup', endTvDpad);
    tvDpad.addEventListener('pointercancel', endTvDpad);
  }

  function animateTvDashCooldown() {
    const remaining = tvDashReadyAt - Date.now();
    if (remaining <= 0) {
      if (tvDashFill) tvDashFill.style.transform = 'scaleX(0)';
      tvDashRaf = null;
      return;
    }
    if (tvDashFill) tvDashFill.style.transform = `scaleX(${(remaining / (DASH_COOLDOWN * 1000)).toFixed(3)})`;
    tvDashRaf = requestAnimationFrame(animateTvDashCooldown);
  }

  if (tvDashBtn) {
    tvDashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const now = Date.now();
      if (now < tvDashReadyAt) return;
      tvDashReadyAt = now + DASH_COOLDOWN * 1000;
      tvDashQueued = true;
      try { navigator.vibrate?.(30); } catch {}
      if (!tvDashRaf) tvDashRaf = requestAnimationFrame(animateTvDashCooldown);
    });
  }

  window.addEventListener('resize', updateTvMobileUI);
  window.addEventListener('orientationchange', () => {
    tvTiltZero = null;
    updateTvMobileUI();
  });

  const savedRoom = sessionStorage.getItem('kocie_tv_room');
  const validSaved = savedRoom && /^[A-Z]{4}$/.test(savedRoom) ? savedRoom : null;
  renderLobby();
  initHostPeer(validSaved);
  requestAnimationFrame(loop);
})();
