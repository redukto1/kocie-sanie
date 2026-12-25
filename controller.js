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
  const DASH_COOLDOWN_MS = 1800;
  const CONNECT_TIMEOUT_MS = 10_000;
  const TILT_DEADZONE = 6;
  const TILT_MAX = 24;
  const TILT_SEND_INTERVAL_MS = 40;

  const screens = {
    join: document.getElementById('joinScreen'),
    pick: document.getElementById('pickScreen'),
    ready: document.getElementById('readyScreen'),
    pad: document.getElementById('padScreen'),
    results: document.getElementById('resultsScreen'),
  };

  const rotateOverlay = document.getElementById('rotateOverlay');
  const dismissRotateBtn = document.getElementById('dismissRotateBtn');

  const roomInput = document.getElementById('roomInput');
  const joinBtn = document.getElementById('joinBtn');
  const joinStatus = document.getElementById('joinStatus');
  const joinError = document.getElementById('joinError');
  const pickRoomCode = document.getElementById('pickRoomCode');
  const pickGrid = document.getElementById('pickGrid');
  const pickMsg = document.getElementById('pickMsg');

  const readyFigure = document.getElementById('readyFigure');
  const readyAvatarImg = document.getElementById('readyAvatarImg');
  const readyName = document.getElementById('readyName');
  const readyRoleBadge = document.getElementById('readyRoleBadge');
  const hostLobbyPanel = document.getElementById('hostLobbyPanel');
  const waitText = document.getElementById('waitText');
  const hostStartBtn = document.getElementById('hostStartBtn');
  const changeAvatarBtn = document.getElementById('changeAvatarBtn');
  const durBtns = Array.from(document.querySelectorAll('.c-dur-btn'));

  const padScreen = document.getElementById('padScreen');
  const padAvatarImg = document.getElementById('padAvatarImg');
  const padName = document.getElementById('padName');
  const padScore = document.getElementById('padScore');
  const padCombo = document.getElementById('padCombo');
  const padTimer = document.getElementById('padTimer');
  const padFeedback = document.getElementById('padFeedback');
  const modeTouchBtn = document.getElementById('modeTouchBtn');
  const modeTiltBtn = document.getElementById('modeTiltBtn');
  const dpad = document.getElementById('dpad');
  const tiltPanel = document.getElementById('tiltPanel');
  const tiltThumb = document.getElementById('tiltThumb');
  const calibrateBtn = document.getElementById('calibrateBtn');
  const tiltStatus = document.getElementById('tiltStatus');
  const btnLeft = document.getElementById('btnLeft');
  const btnRight = document.getElementById('btnRight');
  const btnDash = document.getElementById('btnDash');
  const dashFill = btnDash.querySelector('.dash-fill');

  const resMedal = document.getElementById('resMedal');
  const resRank = document.getElementById('resRank');
  const resScore = document.getElementById('resScore');
  const resAwards = document.getElementById('resAwards');
  const hostResultsPanel = document.getElementById('hostResultsPanel');
  const hostRestartBtn = document.getElementById('hostRestartBtn');
  const hostLobbyBtn = document.getElementById('hostLobbyBtn');

  let peer = null;
  let conn = null;
  let connectTimer = null;
  let reconnectTimer = null;
  let manualDisconnect = false;

  let roomCode = new URLSearchParams(location.search).get('room') || '';
  roomCode = roomCode.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

  let clientId = sessionStorage.getItem('kocie_client_id');
  if (!clientId) {
    clientId = `p_${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem('kocie_client_id', clientId);
  }

  let activeScreen = 'join';
  let myAvatarId = null;
  let isHost = false;
  let phase = 'lobby';
  let duration = 90;
  let players = [];
  let currentDir = 0;
  let lastSentDir = 0;
  let dashReadyAt = 0;
  let dashRaf = null;
  let flashTimer = null;

  // Orientation & Tilt state
  let rotateDismissed = false;
  let controlMode = 'touch'; // 'touch' | 'tilt'
  let tiltListening = false;
  let tiltZero = null;
  let lastRawTilt = 0;
  let lastTiltSendTime = 0;

  function show(name) {
    activeScreen = name;
    Object.entries(screens).forEach(([k, el]) => {
      el.classList.toggle('active', k === name);
    });
    updateRotateOverlay();
    if (name !== 'pad') {
      sendDir(0, true);
    } else {
      tryLockLandscape();
    }
  }

  function tryLockLandscape() {
    try {
      screen.orientation?.lock?.('landscape').catch(() => {});
    } catch {}
  }

  function updateRotateOverlay() {
    const isPortrait = window.innerHeight > window.innerWidth;
    const shouldShow = (activeScreen === 'pad') && isPortrait && !rotateDismissed;
    rotateOverlay.classList.toggle('hidden', !shouldShow);
  }

  window.addEventListener('resize', updateRotateOverlay);
  window.addEventListener('orientationchange', () => {
    tiltZero = null; // recalibrate cleanly after rotation
    updateRotateOverlay();
  });

  dismissRotateBtn.addEventListener('click', () => {
    rotateDismissed = true;
    updateRotateOverlay();
  });

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function vibrate(pattern) {
    try { navigator.vibrate?.(pattern); } catch {}
  }

  function flash(kind, text) {
    padFeedback.textContent = text || '';
    document.body.classList.remove('flash-good', 'flash-bad', 'flash-gold');
    if (kind === 'bomb' || kind === 'bad' || kind === 'coal') {
      document.body.classList.add('flash-bad');
      vibrate(kind === 'bomb' ? [120, 40, 160] : [70, 35, 90]);
    } else if (kind === 'golden' || kind === 'turbo') {
      document.body.classList.add('flash-gold');
      vibrate([40, 20, 40]);
    } else {
      document.body.classList.add('flash-good');
      vibrate(25);
    }
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      document.body.classList.remove('flash-good', 'flash-bad', 'flash-gold');
    }, 240);
  }

  function sendMsg(payload) {
    if (conn && conn.open) {
      try { conn.send(payload); } catch {}
    }
  }

  function sendDir(dir, force = false) {
    const clamped = Math.max(-1, Math.min(1, Number(dir) || 0));
    currentDir = clamped;
    if (controlMode === 'touch') {
      btnLeft.classList.toggle('active', clamped < -0.1);
      btnRight.classList.toggle('active', clamped > 0.1);
    }
    if (force || Math.abs(clamped - lastSentDir) >= 0.05 || (clamped === 0 && lastSentDir !== 0)) {
      lastSentDir = clamped;
      sendMsg({ type: 'input', dir: clamped, dash: false });
    }
  }

  // Tilt handling (landscape-aware!)
  function onDeviceOrientation(e) {
    if (controlMode !== 'tilt' || activeScreen !== 'pad') return;
    if (e.beta === null && e.gamma === null) return;

    const angle = (screen.orientation && typeof screen.orientation.angle === 'number')
      ? screen.orientation.angle
      : (typeof window.orientation === 'number' ? window.orientation : 90);

    let rawTilt = 0;
    if (angle === 90) rawTilt = Number(e.beta || 0);
    else if (angle === 270 || angle === -90) rawTilt = -Number(e.beta || 0);
    else rawTilt = Number(e.gamma || 0);

    lastRawTilt = rawTilt;
    if (tiltZero === null) {
      tiltZero = rawTilt;
    }

    const delta = rawTilt - tiltZero;
    let dir = 0;
    if (Math.abs(delta) > TILT_DEADZONE) {
      const sign = delta > 0 ? 1 : -1;
      dir = sign * Math.min(1, (Math.abs(delta) - TILT_DEADZONE) / (TILT_MAX - TILT_DEADZONE));
    }

    // Update live visual gauge (10%..90%)
    tiltThumb.style.left = `${50 + dir * 40}%`;

    const now = performance.now();
    if (dir === 0 && lastSentDir !== 0) {
      lastTiltSendTime = now;
      sendDir(0, true);
    } else if (now - lastTiltSendTime >= TILT_SEND_INTERVAL_MS) {
      lastTiltSendTime = now;
      sendDir(Number(dir.toFixed(2)), false);
    }
  }

  async function setControlMode(mode) {
    if (mode === 'tilt') {
      tiltStatus.textContent = '';
      if (typeof DeviceOrientationEvent === 'undefined') {
        tiltStatus.textContent = 'Twoje urządzenie nie obsługuje czujnika przechylenia.';
        return;
      }
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        try {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm !== 'granted') {
            padFeedback.textContent = 'Brak zgody na czujnik ruchu — zostań przy dotyku.';
            return;
          }
        } catch {
          padFeedback.textContent = 'Nie udało się włączyć czujnika ruchu.';
          return;
        }
      }
      controlMode = 'tilt';
      tiltZero = null;
      sendDir(0, true);
      if (!tiltListening) {
        window.addEventListener('deviceorientation', onDeviceOrientation, true);
        tiltListening = true;
      }
      dpad.classList.add('hidden');
      tiltPanel.classList.remove('hidden');
      modeTouchBtn.classList.remove('active');
      modeTiltBtn.classList.add('active');
      tiltThumb.style.left = '50%';
      vibrate(25);
    } else {
      controlMode = 'touch';
      sendDir(0, true);
      tiltPanel.classList.add('hidden');
      dpad.classList.remove('hidden');
      modeTiltBtn.classList.remove('active');
      modeTouchBtn.classList.add('active');
      vibrate(15);
    }
  }

  modeTouchBtn.addEventListener('click', () => setControlMode('touch'));
  modeTiltBtn.addEventListener('click', () => setControlMode('tilt'));
  calibrateBtn.addEventListener('click', () => {
    tiltZero = lastRawTilt;
    tiltThumb.style.left = '50%';
    sendDir(0, true);
    tiltStatus.textContent = 'Wyzerowano środek! ✓';
    setTimeout(() => { tiltStatus.textContent = ''; }, 1200);
    vibrate(20);
  });

  function handleHostMessage(msg) {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'room_state') {
      clearTimeout(connectTimer);
      joinStatus.textContent = '';
      joinError.textContent = '';
      roomCode = msg.roomCode;
      myAvatarId = msg.avatarId || null;
      phase = msg.phase || 'lobby';
      duration = msg.duration || 90;
      isHost = Boolean(msg.isHost);
      players = msg.players || [];
      pickRoomCode.textContent = roomCode;
      updateDurationUI();
      renderRoute(msg.lastResults);
    } else if (msg.type === 'players_update') {
      players = msg.players || [];
      duration = msg.duration || duration;
      isHost = msg.controllerHostClientId === clientId;
      updateDurationUI();
      renderPicker();
      syncReadyUI();
      hostResultsPanel.classList.toggle('hidden', !isHost);
    } else if (msg.type === 'avatar_selected') {
      myAvatarId = msg.avatarId || null;
      isHost = Boolean(msg.isHost);
      pickMsg.textContent = '';
      renderRoute();
    } else if (msg.type === 'select_rejected') {
      pickMsg.textContent = msg.message || 'Ta postać jest już zajęta!';
      vibrate([40, 30, 40]);
    } else if (msg.type === 'phase_change') {
      phase = msg.phase;
      if (msg.timeLeft !== undefined) padTimer.textContent = formatTime(msg.timeLeft);
      if (phase === 'countdown') {
        padScore.textContent = '0 pkt';
        padCombo.classList.add('hidden');
        padFeedback.textContent = 'Przygotuj się!';
        tiltZero = null;
        sendDir(0, true);
        tryLockLandscape();
      }
      renderRoute();
    } else if (msg.type === 'hud_update') {
      padTimer.textContent = formatTime(msg.timeLeft);
      const me = myAvatarId && msg.scores ? msg.scores[myAvatarId] : null;
      if (me) {
        padScore.textContent = `${me.score} pkt`;
        if (me.combo >= 3) { padCombo.textContent = `x${me.combo}`; padCombo.classList.remove('hidden'); }
        else padCombo.classList.add('hidden');
      }
    } else if (msg.type === 'player_event') {
      padScore.textContent = `${msg.score} pkt`;
      if (msg.combo >= 3) { padCombo.textContent = `x${msg.combo}`; padCombo.classList.remove('hidden'); }
      else padCombo.classList.add('hidden');
      flash(msg.kind, msg.label);
    } else if (msg.type === 'game_results') {
      phase = 'results';
      sendDir(0, true);
      renderResults(msg.results || []);
      if (myAvatarId) show('results');
    }
  }

  function cleanupPeer() {
    clearTimeout(connectTimer);
    clearTimeout(reconnectTimer);
    if (conn) { try { conn.close(); } catch {} conn = null; }
    if (peer) { try { peer.destroy(); } catch {} peer = null; }
  }

  function connect(code) {
    const clean = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (clean.length !== 4) {
      joinError.textContent = 'Wpisz 4 litery kodu z TV.';
      joinStatus.textContent = '';
      return;
    }
    manualDisconnect = false;
    roomCode = clean;
    cleanupPeer();
    joinError.textContent = '';
    joinStatus.textContent = `Łączenie z pokojem ${roomCode}…`;

    connectTimer = setTimeout(() => {
      if (!conn || !conn.open) {
        joinStatus.textContent = '';
        joinError.textContent = `Nie udało się połączyć z pokojem ${roomCode}. Sprawdź kod na TV i spróbuj ponownie.`;
        show('join');
      }
    }, CONNECT_TIMEOUT_MS);

    peer = new window.Peer(PEER_OPTIONS);
    peer.on('open', () => {
      conn = peer.connect(`${PEER_PREFIX}${roomCode}`, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        clearTimeout(connectTimer);
        joinStatus.textContent = '';
        sendMsg({ type: 'phone_join', roomCode, clientId });
      });
      conn.on('data', (data) => handleHostMessage(data));
      conn.on('close', () => {
        if (!manualDisconnect && roomCode && phase !== 'results') {
          joinStatus.textContent = 'Utracono połączenie — ponowne łączenie…';
          reconnectTimer = setTimeout(() => connect(roomCode), 1600);
        }
      });
    });
    peer.on('error', (err) => {
      clearTimeout(connectTimer);
      joinStatus.textContent = '';
      if (err && err.type === 'peer-unavailable') {
        joinError.textContent = `Nie znaleziono pokoju ${roomCode}. Sprawdź kod na ekranie TV.`;
        show('join');
      } else {
        joinError.textContent = 'Błąd połączenia. Kliknij „Dołącz do gry”, aby spróbować ponownie.';
      }
    });
  }

  function getMyPlayer() {
    return players.find((p) => p.id === myAvatarId) || null;
  }

  function renderPicker() {
    pickGrid.innerHTML = '';
    for (const p of players) {
      const takenByOther = p.taken && p.id !== myAvatarId;
      const card = document.createElement('div');
      card.className = `pick-card${takenByOther ? ' taken' : ''}`;
      card.style.setProperty('--p-color', p.color);
      card.innerHTML = `
        <img src="${p.avatar}" alt="${p.name}" />
        <strong>${p.name}</strong>
        <span>${takenByOther ? 'Zajęte' : 'Wybierz'}</span>
      `;
      if (!takenByOther) {
        card.addEventListener('click', () => {
          sendMsg({ type: 'select_avatar', avatarId: p.id });
          vibrate(20);
        });
      }
      pickGrid.appendChild(card);
    }
  }

  function syncReadyUI() {
    const me = getMyPlayer();
    if (!me) return;
    readyFigure.style.setProperty('--p-color', me.color);
    padScreen.style.setProperty('--p-color', me.color);
    readyAvatarImg.src = me.avatar;
    padAvatarImg.src = me.avatar;
    readyName.textContent = me.name;
    padName.textContent = me.name;
    hostLobbyPanel.classList.toggle('hidden', !isHost);
    waitText.classList.toggle('hidden', isHost);
    readyRoleBadge.textContent = isHost ? '👑 Pilot gry — gotowy!' : 'Gotowy do gry! ✓';
  }

  function updateDurationUI() {
    durBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.dur) === duration));
  }

  function renderResults(results) {
    const mine = results.find((r) => r.id === myAvatarId);
    const medals = ['🥇', '🥈', '🥉'];
    if (mine) {
      resMedal.textContent = medals[mine.rank - 1] || '🎄';
      resRank.textContent = `${mine.rank}. miejsce — ${mine.name}`;
      resScore.textContent = `${mine.score} pkt`;
      resAwards.innerHTML = (mine.awards || []).map((a) => `<span>${a}</span>`).join('');
    } else {
      resMedal.textContent = '🎄';
      resRank.textContent = 'Koniec rundy!';
      resScore.textContent = '';
      resAwards.innerHTML = '';
    }
    hostResultsPanel.classList.toggle('hidden', !isHost);
  }

  function renderRoute(lastResults) {
    if (!myAvatarId) { renderPicker(); show('pick'); return; }
    syncReadyUI();
    if (phase === 'countdown' || phase === 'playing') show('pad');
    else if (phase === 'results') { if (lastResults) renderResults(lastResults); show('results'); }
    else show('ready');
  }

  joinBtn.addEventListener('click', () => connect(roomInput.value));
  roomInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') connect(roomInput.value); });
  durBtns.forEach((b) => b.addEventListener('click', () => { sendMsg({ type: 'set_duration', duration: Number(b.dataset.dur) }); vibrate(15); }));
  hostStartBtn.addEventListener('click', () => { tryLockLandscape(); sendMsg({ type: 'host_command', command: 'start' }); vibrate(30); });
  hostRestartBtn.addEventListener('click', () => { tryLockLandscape(); sendMsg({ type: 'host_command', command: 'restart' }); vibrate(30); });
  hostLobbyBtn.addEventListener('click', () => { sendMsg({ type: 'host_command', command: 'lobby' }); vibrate(20); });
  changeAvatarBtn.addEventListener('click', () => sendMsg({ type: 'release_avatar' }));

  // D-Pad with smooth thumb sliding
  function dirFromPointerEvent(e) {
    const rect = dpad.getBoundingClientRect();
    return (e.clientX - rect.left) < rect.width / 2 ? -1 : 1;
  }

  let activePointerId = null;
  dpad.addEventListener('pointerdown', (e) => {
    if (controlMode !== 'touch') return;
    e.preventDefault();
    activePointerId = e.pointerId;
    dpad.setPointerCapture?.(e.pointerId);
    sendDir(dirFromPointerEvent(e), true);
    vibrate(10);
  });
  dpad.addEventListener('pointermove', (e) => {
    if (controlMode !== 'touch' || e.pointerId !== activePointerId) return;
    e.preventDefault();
    sendDir(dirFromPointerEvent(e), false);
  });
  const endDpad = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    sendDir(0, true);
  };
  dpad.addEventListener('pointerup', endDpad);
  dpad.addEventListener('pointercancel', endDpad);

  function animateDashCooldown() {
    const remaining = dashReadyAt - Date.now();
    if (remaining <= 0) { dashFill.style.transform = 'scaleX(0)'; dashRaf = null; return; }
    dashFill.style.transform = `scaleX(${(remaining / DASH_COOLDOWN_MS).toFixed(3)})`;
    dashRaf = requestAnimationFrame(animateDashCooldown);
  }

  btnDash.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const now = Date.now();
    if (now < dashReadyAt) return;
    dashReadyAt = now + DASH_COOLDOWN_MS;
    sendMsg({ type: 'input', dir: currentDir, dash: true });
    vibrate(35);
    if (!dashRaf) dashRaf = requestAnimationFrame(animateDashCooldown);
  });

  if (roomCode.length === 4) {
    roomInput.value = roomCode;
    connect(roomCode);
  }
})();
