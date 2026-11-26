(() => {
  'use strict';

  const DEFAULT_CONFIG = {
    brandName: 'GUARDian',
    partnerBadge: 'USV',
    roarSub: 'I AM THE TIGER',
    roarMain: 'BORN TO ROAR',
    resetSeconds: 9
  };

  const STORAGE_KEY = 'guardian_roar_launch_config_v1';
  const CHARGE_DURATION_MS = 1800;
  const MIN_HOLD_MS = 350;
  const RELEASE_DEBOUNCE_MS = 95;

  const audio = new window.RoarAudioEngine();

  // DOM Elements
  const body = document.body;
  const canvas = document.getElementById('fxCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const stage = document.getElementById('stage');

  const enterFullscreenBtn = document.getElementById('enterFullscreenBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const muteBtn = document.getElementById('muteBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsForm = document.getElementById('settingsForm');
  const resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
  const bypassRotateBtn = document.getElementById('bypassRotateBtn');

  const launchCore = document.getElementById('launchCore');
  const chargePctEl = document.getElementById('chargePct');
  const coreStatusEl = document.getElementById('coreStatusText');
  const coreProgressFill = document.getElementById('coreProgressFill');
  const palmScanner = document.getElementById('palmScanner');
  const palmLabel = document.getElementById('palmLabel');
  const resetBtn = document.getElementById('resetBtn');
  const toastMsg = document.getElementById('toastMsg');
  const iosHint = document.getElementById('iosHint');
  const dismissIosHint = document.getElementById('dismissIosHint');

  // Config-bound elements
  const brandTitleDisplay = document.getElementById('brandTitleDisplay');
  const guardianLogoImg = document.getElementById('guardianLogoImg');
  const brandLeft = document.getElementById('brandLeft');
  const partnerBadgeDisplay = document.getElementById('partnerBadgeDisplay');
  const usvLogoImg = document.getElementById('usvLogoImg');
  const partnerBadgeText = document.getElementById('partnerBadgeText');
  const splashHeadlineTop = document.getElementById('splashHeadlineTop');
  const splashHeadlineBottom = document.getElementById('splashHeadlineBottom');
  const coreBrandText = document.getElementById('coreBrandText');
  const coreBrandLogoImg = document.getElementById('coreBrandLogoImg');
  const roarSubDisplay = document.getElementById('roarSubDisplay');
  const roarMainDisplay = document.getElementById('roarMainDisplay');

  const cfgBrandName = document.getElementById('cfgBrandName');
  const cfgPartnerBadge = document.getElementById('cfgPartnerBadge');
  const cfgRoarSub = document.getElementById('cfgRoarSub');
  const cfgRoarMain = document.getElementById('cfgRoarMain');
  const cfgResetSec = document.getElementById('cfgResetSec');

  // App State
  let config = loadConfig();
  let appState = 'splash'; // 'splash' | 'ready' | 'charging' | 'roar'
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = window.innerWidth;
  let height = window.innerHeight;

  const activePointers = new Map();
  let releaseTimer = null;
  let chargeStartTime = 0;
  let chargeProgress = 0;
  let overdriveTriggered = false;

  let roarStartTime = 0;
  let roarAutoResetTimer = null;
  let roarResetReadyTimer = null;
  let toastTimer = null;
  let wakeLock = null;

  // Palm & Core spatial coordinates (strictly keeping main animation ABOVE palm)
  let palmCenterX = width * 0.5;
  let palmCenterY = height * 0.78;
  let palmTopY = height * 0.68;
  let coreCenterY = height * 0.34;

  // Visual FX Entities
  const particles = [];
  const shockwaves = [];
  const slashEffects = [];
  let flashAlpha = 0;
  let shakeIntensity = 0;

  // Prepared Alpha-Keyed Tiger Bitmaps
  const tigerAssets = {
    idle: null,
    roar: null
  };

  // ---------- Config Management (Local Only) ----------
  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfig(next) {
    config = { ...DEFAULT_CONFIG, ...next };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (_) {
      // Ignore storage quota issues
    }
    applyConfig();
  }

  function applyConfig() {
    const isDefaultGuardian = config.brandName.trim().toLowerCase() === 'guardian';
    brandLeft.classList.toggle('brand-pill-logo', isDefaultGuardian);
    guardianLogoImg.classList.toggle('hidden', !isDefaultGuardian);
    brandTitleDisplay.classList.toggle('hidden', isDefaultGuardian);
    brandTitleDisplay.textContent = config.brandName;

    const isDefaultUsv = config.partnerBadge.trim().toUpperCase() === 'USV';
    partnerBadgeDisplay.classList.toggle('partner-badge-logo', isDefaultUsv);
    usvLogoImg.classList.toggle('hidden', !isDefaultUsv);
    partnerBadgeText.classList.toggle('hidden', isDefaultUsv);
    partnerBadgeText.textContent = config.partnerBadge;

    splashHeadlineTop.textContent = config.roarSub;
    splashHeadlineBottom.textContent = config.roarMain;
    coreBrandLogoImg.classList.toggle('hidden', !isDefaultGuardian);
    coreBrandText.classList.toggle('hidden', isDefaultGuardian);
    coreBrandText.textContent = config.brandName;
    roarSubDisplay.textContent = config.roarSub;
    roarMainDisplay.textContent = config.roarMain;
    document.title = `${config.brandName} — ${config.roarMain}`;

    cfgBrandName.value = config.brandName;
    cfgPartnerBadge.value = config.partnerBadge;
    cfgRoarSub.value = config.roarSub;
    cfgRoarMain.value = config.roarMain;
    cfgResetSec.value = String(config.resetSeconds);
  }

  // ---------- Corner-BFS Background Keying for Crisp Tiger Cutout ----------
  function loadAndKeyTiger(src, keyName) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const off = document.createElement('canvas');
        off.width = img.naturalWidth;
        off.height = img.naturalHeight;
        const octx = off.getContext('2d', { willReadFrequently: true });
        octx.drawImage(img, 0, 0);

        const imgData = octx.getImageData(0, 0, off.width, off.height);
        const data = imgData.data;
        const w = off.width;
        const h = off.height;
        const total = w * h;

        // Sample corner pixel background color
        const bgR = data[0];
        const bgG = data[1];
        const bgB = data[2];

        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const seedCorner = (x, y) => {
          const idx = y * w + x;
          if (!visited[idx]) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        seedCorner(0, 0);
        seedCorner(w - 1, 0);
        seedCorner(0, h - 1);
        seedCorner(w - 1, h - 1);

        const hardCutoff = 36;
        const featherBand = 32;

        while (head < tail) {
          const idx = queue[head++];
          const p = idx * 4;
          const dr = data[p] - bgR;
          const dg = data[p + 1] - bgG;
          const db = data[p + 2] - bgB;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);

          if (dist < hardCutoff + featherBand) {
            if (dist <= hardCutoff) {
              data[p + 3] = 0;
            } else {
              const alphaFactor = (dist - hardCutoff) / featherBand;
              data[p + 3] = Math.round(data[p + 3] * alphaFactor);
            }

            // Propagate only while still close to background
            if (dist < hardCutoff + 18) {
              const x = idx % w;
              const y = (idx - x) / w;
              if (x > 0) {
                const n = idx - 1;
                if (!visited[n]) { visited[n] = 1; queue[tail++] = n; }
              }
              if (x < w - 1) {
                const n = idx + 1;
                if (!visited[n]) { visited[n] = 1; queue[tail++] = n; }
              }
              if (y > 0) {
                const n = idx - w;
                if (!visited[n]) { visited[n] = 1; queue[tail++] = n; }
              }
              if (y < h - 1) {
                const n = idx + w;
                if (!visited[n]) { visited[n] = 1; queue[tail++] = n; }
              }
            }
          }
        }

        octx.putImageData(imgData, 0, 0);
        tigerAssets[keyName] = off;
      } catch (_) {
        tigerAssets[keyName] = img;
      }
    };
    img.src = src;
  }

  // ---------- Fullscreen & Wake Lock ----------
  async function requestAppFullscreen() {
    const docEl = document.documentElement;
    const req =
      docEl.requestFullscreen ||
      docEl.webkitRequestFullscreen ||
      docEl.webkitRequestFullScreen ||
      docEl.msRequestFullscreen;

    if (req) {
      try {
        await req.call(docEl, { navigationUI: 'hide' });
      } catch (_) {
        // Fallback if options unsupported
        try {
          await req.call(docEl);
        } catch (__) {
          // iPad Safari non-standalone fallback
        }
      }
    }

    // Attempt Screen Orientation lock (supported on Android Chrome fullscreen)
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }

    // Keep screen awake during event
    if ('wakeLock' in navigator && !wakeLock) {
      navigator.wakeLock.request('screen').then((lock) => {
        wakeLock = lock;
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
        });
      }).catch(() => {});
    }

    // If running in iOS Safari tab (not standalone PWA), gently show tip once
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.navigator.standalone === true ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches;

    if (isIos && !isStandalone && !sessionStorage.getItem('ios_hint_dismissed')) {
      iosHint.classList.add('visible');
      setTimeout(() => iosHint.classList.remove('visible'), 8500);
    }
  }

  function toggleFullscreen() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document).catch(() => {});
    } else {
      requestAppFullscreen();
    }
  }

  // ---------- State Transitions ----------
  function setAppState(nextState) {
    appState = nextState;
    body.classList.remove('state-splash', 'state-ready', 'state-charging', 'state-roar', 'is-overdrive', 'roar-reset-ready');
    body.classList.add(`state-${nextState}`);
  }

  function showToast(text) {
    toastMsg.textContent = text;
    toastMsg.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMsg.classList.remove('visible');
    }, 2400);
  }

  function enterReadyState() {
    clearTimeout(roarAutoResetTimer);
    clearTimeout(roarResetReadyTimer);
    clearTimeout(releaseTimer);
    activePointers.clear();
    audio.stopChargeHum(true);
    chargeProgress = 0;
    overdriveTriggered = false;
    palmLabel.textContent = 'PLACE HAND HERE';
    coreProgressFill.style.width = '0%';
    chargePctEl.textContent = '0%';
    coreStatusEl.textContent = 'HAND DETECTED • IGNITING LAUNCH';
    setAppState('ready');
  }

  function enterChargingState() {
    clearTimeout(releaseTimer);
    chargeStartTime = performance.now();
    chargeProgress = 0;
    overdriveTriggered = false;
    palmLabel.textContent = 'HAND LOCKED • KEEP STEADY';
    coreStatusEl.textContent = 'HAND DETECTED • IGNITING LAUNCH';
    setAppState('charging');
    audio.playBiometricLock();
    audio.startChargeHum();

    // Initial upward shockwave from palm
    spawnShockwave(palmCenterX, palmTopY, '#2ec4ff', 3.5);
    spawnBurst(palmCenterX, palmTopY, 32, 'upward');
  }

  function enterRoarState() {
    clearTimeout(roarAutoResetTimer);
    clearTimeout(roarResetReadyTimer);
    activePointers.clear();
    audio.stopChargeHum(true);

    roarStartTime = performance.now();
    setAppState('roar');
    audio.playTigerRoar();

    flashAlpha = 0.85;
    shakeIntensity = 24;

    // Full-screen explosion of shockwaves, claw slashes, and golden-cyan embers
    const mouthY = height * 0.50;
    spawnShockwave(width * 0.5, mouthY, '#ffd24d', 5);
    spawnShockwave(width * 0.5, mouthY, '#2ec4ff', 3.5);
    spawnBurst(width * 0.5, mouthY, 130, 'radial');
    spawnClawSlashes();

    roarResetReadyTimer = setTimeout(() => {
      if (appState === 'roar') {
        body.classList.add('roar-reset-ready');
      }
    }, 4200);

    if (config.resetSeconds > 0) {
      roarAutoResetTimer = setTimeout(() => {
        if (appState === 'roar') {
          enterReadyState();
        }
      }, config.resetSeconds * 1000);
    }
  }

  // ---------- Pointer / Multi-Touch Hand Detection ----------
  function isControlTarget(target) {
    return Boolean(
      target.closest('.top-controls') ||
      target.closest('.settings-modal') ||
      target.closest('.ios-hint') ||
      target.closest('.launch-cta') ||
      target.closest('.reset-pill') ||
      target.closest('.rotate-guard')
    );
  }

  function updatePalmCoordinates() {
    if (activePointers.size === 0) {
      const rect = palmScanner.getBoundingClientRect();
      palmCenterX = rect.left + rect.width / 2;
      palmCenterY = rect.top + rect.height / 2;
      palmTopY = rect.top;
    } else {
      let sumX = 0;
      let sumY = 0;
      let minY = height;
      activePointers.forEach((pt) => {
        sumX += pt.x;
        sumY += pt.y;
        if (pt.y < minY) minY = pt.y;
      });
      palmCenterX = sumX / activePointers.size;
      palmCenterY = sumY / activePointers.size;
      palmTopY = minY;
    }

    // Strictly position the main launch core ABOVE the palm so nothing key is obscured!
    const safeCeiling = Math.max(height * 0.34, Math.min(palmTopY - 36, height * 0.62));
    coreCenterY = Math.max(height * 0.25, Math.min(safeCeiling * 0.56, height * 0.36));
    launchCore.style.top = `${coreCenterY}px`;
  }

  stage.addEventListener('pointerdown', (e) => {
    if (isControlTarget(e.target)) return;
    e.preventDefault();
    audio.unlock();

    if (appState === 'splash') return;
    if (appState === 'roar') {
      if (body.classList.contains('roar-reset-ready')) {
        enterReadyState();
      }
      return;
    }

    activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      radius: Math.max(e.width || 24, e.height || 24)
    });

    try {
      stage.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore if synthetic
    }

    updatePalmCoordinates();

    if (appState === 'ready') {
      enterChargingState();
    } else if (appState === 'charging') {
      clearTimeout(releaseTimer);
      spawnBurst(e.clientX, e.clientY, 8, 'upward');
    }
  }, { passive: false });

  stage.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    e.preventDefault();
    activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      radius: Math.max(e.width || 24, e.height || 24)
    });
    updatePalmCoordinates();
  }, { passive: false });

  function handlePointerEnd(e) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
    updatePalmCoordinates();

    if (appState === 'charging' && activePointers.size === 0) {
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        if (appState === 'charging' && activePointers.size === 0) {
          const heldMs = performance.now() - chargeStartTime;
          if (heldMs >= MIN_HOLD_MS) {
            enterRoarState();
          } else {
            enterReadyState();
            showToast('Hold your hand on the scanner briefly, then lift to roar!');
          }
        }
      }, RELEASE_DEBOUNCE_MS);
    }
  }

  stage.addEventListener('pointerup', handlePointerEnd);
  stage.addEventListener('pointercancel', handlePointerEnd);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- Particle & Shockwave Generators ----------
  function spawnShockwave(x, y, color, lineWidth = 3) {
    shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius: Math.max(width, height) * 1.15,
      speed: Math.max(width, height) * 0.92,
      alpha: 0.95,
      color,
      lineWidth
    });
  }

  function spawnBurst(x, y, count, mode) {
    for (let i = 0; i < count; i++) {
      let vx, vy, size, color, life;
      const isGold = Math.random() > 0.42;
      color = isGold
        ? (Math.random() > 0.4 ? '#ffd24d' : '#ff7b00')
        : (Math.random() > 0.35 ? '#7ee3ff' : '#2ec4ff');

      if (mode === 'upward') {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
        const speed = 180 + Math.random() * 520;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
        size = 2 + Math.random() * 4.5;
        life = 0.7 + Math.random() * 0.85;
      } else {
        const angle = Math.random() * Math.PI * 2;
        const speed = 140 + Math.random() * (Math.max(width, height) * 0.55);
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
        size = 2.5 + Math.random() * 5.5;
        life = 0.8 + Math.random() * 1.25;
      }

      particles.push({
        x,
        y,
        vx,
        vy,
        size,
        color,
        life,
        maxLife: life,
        drag: mode === 'radial' ? 0.965 : 0.985
      });
    }
  }

  function spawnClawSlashes() {
    slashEffects.length = 0;
    const offsets = [-90, 0, 90];
    offsets.forEach((off, i) => {
      slashEffects.push({
        x1: width * 0.15 + off,
        y1: height * 0.82,
        x2: width * 0.85 + off,
        y2: height * 0.14,
        delay: i * 0.045,
        progress: 0,
        alpha: 1
      });
    });
  }

  // ---------- Canvas 60fps Render Loop ----------
  let lastFrame = performance.now();

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updatePalmCoordinates();
  }

  function drawAmbientParticles(dt) {
    if (particles.length < 48 && Math.random() < 0.45) {
      particles.push({
        x: Math.random() * width,
        y: height + 10,
        vx: (Math.random() - 0.5) * 28,
        vy: -(32 + Math.random() * 68),
        size: 1.2 + Math.random() * 2.4,
        color: Math.random() > 0.35 ? '#2ec4ff' : '#f7941d',
        life: 3.5 + Math.random() * 3,
        maxLife: 6.5,
        drag: 1
      });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.3);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * ratio), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.radius += s.speed * dt;
      s.alpha = Math.max(0, 1 - s.radius / s.maxRadius);
      if (s.alpha <= 0.01) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = s.alpha * 0.85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * (0.4 + s.alpha);
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawChargingLaunchAnimation(now, dt) {
    const elapsed = now - chargeStartTime;
    chargeProgress = Math.min(1, elapsed / CHARGE_DURATION_MS);
    const pct = Math.round(chargeProgress * 100);
    chargePctEl.textContent = `${pct}%`;
    coreProgressFill.style.width = `${pct}%`;
    audio.updateChargeHum(chargeProgress);

    if (chargeProgress >= 1 && !overdriveTriggered) {
      overdriveTriggered = true;
      body.classList.add('is-overdrive');
      coreStatusEl.textContent = '100% CHARGED • LIFT HAND TO ROAR!';
      palmLabel.textContent = 'LIFT HAND NOW TO UNLEASH!';
      audio.playChargedChime();
      spawnShockwave(width * 0.5, coreCenterY, '#ffd24d', 4.5);
      spawnBurst(width * 0.5, coreCenterY, 55, 'radial');
    }

    const cx = width * 0.5;
    const cy = coreCenterY;
    const intensity = 0.35 + chargeProgress * 0.85;

    // 1. Full-screen radial light wings & energy beams centered ABOVE the palm
    ctx.save();
    const rayCount = 16;
    const rotOffset = now * 0.00045 * (1 + chargeProgress);
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2 + rotOffset;
      // Keep strongest beams sweeping horizontally & upward across entire viewport
      const beamLen = Math.max(width, height) * (0.65 + 0.35 * Math.sin(now * 0.004 + i));
      const grad = ctx.createLinearGradient(cx, cy, cx + Math.cos(angle) * beamLen, cy + Math.sin(angle) * beamLen);
      const isGolden = i % 2 === 0;
      grad.addColorStop(0, isGolden ? `rgba(255, 210, 77, ${0.32 * intensity})` : `rgba(46, 196, 255, ${0.38 * intensity})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle - 0.045) * beamLen, cy + Math.sin(angle - 0.045) * beamLen);
      ctx.lineTo(cx + Math.cos(angle + 0.045) * beamLen, cy + Math.sin(angle + 0.045) * beamLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Glowing plasma energy conduits shooting UPWARD from palm top into upper Brand Launch Core
    ctx.save();
    for (let k = 0; k < 5; k++) {
      const spread = (k - 2) * 34;
      const startX = palmCenterX + spread;
      const startY = palmTopY - 8;
      const midX = (startX + cx) * 0.5 + Math.sin(now * 0.012 + k * 1.4) * 48;
      const midY = (startY + cy) * 0.5;

      ctx.strokeStyle = k % 2 === 0 ? '#7ee3ff' : '#ffd24d';
      ctx.lineWidth = 2 + chargeProgress * 3.5;
      ctx.globalAlpha = 0.45 + 0.45 * chargeProgress;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(midX, midY, cx + (k - 2) * 18, cy + 54);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Full-screen perimeter energy border frame
    ctx.save();
    ctx.strokeStyle = overdriveTriggered ? 'rgba(255, 210, 77, 0.7)' : 'rgba(46, 196, 255, 0.55)';
    ctx.lineWidth = 3 + chargeProgress * 4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 24;
    ctx.strokeRect(10, 10, width - 20, height - 20);
    ctx.restore();

    // 4. Biometric fingertip lock rings around active touches
    activePointers.forEach((pt) => {
      ctx.save();
      ctx.strokeStyle = overdriveTriggered ? '#ffd24d' : '#7ee3ff';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 26 + Math.sin(now * 0.015) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 5. Continuous upward golden/cyan particle emission from palm & core
    if (Math.random() < 0.75) {
      spawnBurst(palmCenterX + (Math.random() - 0.5) * 120, palmTopY - 10, 3, 'upward');
    }
    if (overdriveTriggered && Math.random() < 0.55) {
      spawnBurst(cx, cy, 2, 'radial');
    }
    if (Math.random() < 0.045 + chargeProgress * 0.04) {
      spawnShockwave(cx, cy, overdriveTriggered ? '#ffd24d' : '#2ec4ff', 2.5);
    }

    // Subtle staring tiger silhouette emerging behind the upper core as charge nears 100%
    if (tigerAssets.idle && chargeProgress > 0.25) {
      const asset = tigerAssets.idle;
      const imgW = asset.width || asset.naturalWidth;
      const imgH = asset.height || asset.naturalHeight;
      if (imgW && imgH) {
        const targetH = Math.min(height * 0.56, width * 0.45);
        const targetW = (imgW / imgH) * targetH;
        ctx.save();
        ctx.globalAlpha = (chargeProgress - 0.25) * 0.48;
        ctx.drawImage(asset, cx - targetW / 2, cy - targetH * 0.5, targetW, targetH);
        ctx.restore();
      }
    }
  }

  function drawRoarAnimation(now, dt) {
    const elapsedSec = (now - roarStartTime) / 1000;

    // 1. Intense background energy aura behind the tiger
    const cx = width * 0.5;
    const cy = height * 0.48;
    const auraRadius = Math.max(width, height) * 0.55;
    const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, auraRadius);
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 7);
    aura.addColorStop(0, `rgba(46, 196, 255, ${0.42 + pulse * 0.18})`);
    aura.addColorStop(0.45, `rgba(247, 148, 29, ${0.22 + pulse * 0.12})`);
    aura.addColorStop(1, 'rgba(4, 13, 29, 0)');
    ctx.save();
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 2. Tiger asset selection & dynamic lunge + roar vibration
    const useRoar = elapsedSec >= 0.16;
    const asset = useRoar ? (tigerAssets.roar || tigerAssets.idle) : (tigerAssets.idle || tigerAssets.roar);

    if (asset) {
      const imgW = asset.width || asset.naturalWidth;
      const imgH = asset.height || asset.naturalHeight;
      if (imgW && imgH) {
        // Spring lunge scale: 0.78 -> 1.14 -> 1.03 breathing
        let scale = 1.02;
        if (elapsedSec < 0.22) {
          const t = elapsedSec / 0.22;
          scale = 0.76 + 0.38 * (1 - Math.pow(1 - t, 3));
        } else if (elapsedSec < 0.9) {
          const t = (elapsedSec - 0.22) / 0.68;
          scale = 1.14 - 0.11 * t;
        } else {
          scale = 1.03 + Math.sin(elapsedSec * 2.2) * 0.025;
        }

        // Roar vibration synced to vocal roar peak (0.18s - 2.6s)
        let vibX = 0;
        let vibY = 0;
        if (elapsedSec >= 0.16 && elapsedSec <= 2.6) {
          const amp = Math.max(0, 1 - (elapsedSec - 0.16) / 2.45) * 9;
          vibX = (Math.random() - 0.5) * amp;
          vibY = (Math.random() - 0.5) * amp;
        }

        const baseH = Math.min(height * 0.78, width * 0.62);
        const drawH = baseH * scale;
        const drawW = (imgW / imgH) * drawH;
        const drawX = cx - drawW / 2 + vibX;
        const drawY = cy - drawH / 2 + vibY;

        ctx.save();
        if (elapsedSec < 2.8) {
          ctx.shadowColor = 'rgba(46, 196, 255, 0.75)';
          ctx.shadowBlur = 32;
        }
        ctx.drawImage(asset, drawX, drawY, drawW, drawH);

        // Glowing cyan eye flares overlaid during roar peak
        if (useRoar && elapsedSec < 3.4) {
          const eyeAlpha = Math.min(0.85, (3.4 - elapsedSec) * 0.4);
          const eyeOffsetX = drawW * 0.088;
          const eyeY = drawY + drawH * 0.36;
          [-1, 1].forEach((dir) => {
            const ex = cx + vibX + dir * eyeOffsetX;
            const eg = ctx.createRadialGradient(ex, eyeY, 2, ex, eyeY, drawH * 0.08);
            eg.addColorStop(0, `rgba(190, 248, 255, ${eyeAlpha})`);
            eg.addColorStop(0.4, `rgba(46, 196, 255, ${eyeAlpha * 0.6})`);
            eg.addColorStop(1, 'rgba(46, 196, 255, 0)');
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(ex, eyeY, drawH * 0.08, 0, Math.PI * 2);
            ctx.fill();
          });
        }
        ctx.restore();
      }
    }

    // 3. Sonic roar shockwave pulses erupting from the tiger's open mouth during roar
    if (elapsedSec > 0.18 && elapsedSec < 2.5 && Math.random() < 0.18) {
      spawnShockwave(cx, cy + height * 0.06, Math.random() > 0.45 ? '#ffd24d' : '#2ec4ff', 3);
    }
    if (elapsedSec > 0.18 && elapsedSec < 2.4 && Math.random() < 0.6) {
      spawnBurst(cx, cy + height * 0.06, 4, 'radial');
    }

    // 4. Diagonal claw slash streaks
    for (let i = slashEffects.length - 1; i >= 0; i--) {
      const sl = slashEffects[i];
      if (elapsedSec < sl.delay) continue;
      sl.progress = Math.min(1, sl.progress + dt * 5.2);
      if (sl.progress >= 1) {
        sl.alpha -= dt * 1.4;
      }
      if (sl.alpha <= 0) {
        slashEffects.splice(i, 1);
        continue;
      }
      const curX = sl.x1 + (sl.x2 - sl.x1) * sl.progress;
      const curY = sl.y1 + (sl.y2 - sl.y1) * sl.progress;
      ctx.save();
      ctx.globalAlpha = Math.max(0, sl.alpha);
      ctx.strokeStyle = '#7ee3ff';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#2ec4ff';
      ctx.shadowBlur = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(curX, curY);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderFrame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    ctx.clearRect(0, 0, width, height);

    // Apply screen shake offset if active
    ctx.save();
    if (shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * shakeIntensity;
      const sy = (Math.random() - 0.5) * shakeIntensity;
      ctx.translate(sx, sy);
      shakeIntensity *= Math.pow(0.88, dt * 60);
    }

    if (appState === 'charging') {
      drawChargingLaunchAnimation(now, dt);
    } else if (appState === 'roar') {
      drawRoarAnimation(now, dt);
    }

    drawAmbientParticles(dt);
    drawShockwaves(dt);

    // Explosion flash overlay
    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(210, 245, 255, ${flashAlpha})`;
      ctx.fillRect(-30, -30, width + 60, height + 60);
      flashAlpha *= Math.pow(0.84, dt * 60);
    }

    ctx.restore();
    requestAnimationFrame(renderFrame);
  }

  // ---------- UI Button Bindings ----------
  enterFullscreenBtn.addEventListener('click', () => {
    audio.unlock();
    requestAppFullscreen();
    enterReadyState();
  });

  fullscreenBtn.addEventListener('click', () => {
    audio.unlock();
    toggleFullscreen();
  });

  muteBtn.addEventListener('click', () => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    soundOnIcon.classList.toggle('hidden', nextMuted);
    soundOffIcon.classList.toggle('hidden', !nextMuted);
  });

  resetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    enterReadyState();
  });

  dismissIosHint.addEventListener('click', () => {
    iosHint.classList.remove('visible');
    sessionStorage.setItem('ios_hint_dismissed', '1');
  });

  bypassRotateBtn.addEventListener('click', () => {
    body.classList.add('allow-portrait');
  });

  settingsBtn.addEventListener('click', () => {
    applyConfig();
    settingsModal.classList.remove('hidden');
  });

  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });

  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.add('hidden');
    }
  });

  resetDefaultsBtn.addEventListener('click', () => {
    saveConfig(DEFAULT_CONFIG);
    showToast('Default branding restored');
  });

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveConfig({
      brandName: cfgBrandName.value.trim() || DEFAULT_CONFIG.brandName,
      partnerBadge: cfgPartnerBadge.value.trim() || DEFAULT_CONFIG.partnerBadge,
      roarSub: cfgRoarSub.value.trim() || DEFAULT_CONFIG.roarSub,
      roarMain: cfgRoarMain.value.trim() || DEFAULT_CONFIG.roarMain,
      resetSeconds: Math.max(0, Math.min(60, parseInt(cfgResetSec.value, 10) || 0))
    });
    settingsModal.classList.add('hidden');
    showToast('Settings applied');
  });

  // ---------- Service Worker Registration (Offline Support) ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore if opened directly via file://
      });
    });
  }

  // ---------- Init ----------
  applyConfig();
  loadAndKeyTiger('./assets/tiger-idle.jpg', 'idle');
  loadAndKeyTiger('./assets/tiger-roar.jpg', 'roar');

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(renderFrame);
})();
