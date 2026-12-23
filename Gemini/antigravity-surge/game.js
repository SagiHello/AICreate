(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const hud = document.getElementById("hud");
  const scoreEl = document.getElementById("score-val");
  const bestEl = document.getElementById("best-val");
  const comboPill = document.getElementById("combo-pill");
  const comboVal = document.getElementById("combo-val");
  const comboBar = document.getElementById("combo-bar");
  const waveEl = document.getElementById("wave-val");
  const overdriveWrap = document.querySelector(".overdrive-wrap");
  const overdriveFill = document.getElementById("overdrive-fill");
  const overdrivePct = document.getElementById("overdrive-pct");
  const shieldPips = Array.from(document.querySelectorAll(".shield-pip"));
  const novaToast = document.getElementById("nova-ready-toast");

  const startOverlay = document.getElementById("start-overlay");
  const startBest = document.getElementById("start-best");
  const startBestVal = document.getElementById("start-best-val");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const newBestTag = document.getElementById("new-best-tag");

  const finalScoreEl = document.getElementById("final-score");
  const finalBestEl = document.getElementById("final-best");
  const finalWaveEl = document.getElementById("final-wave");
  const finalComboEl = document.getElementById("final-combo");
  const finalDeflectsEl = document.getElementById("final-deflects");
  const finalShardsEl = document.getElementById("final-shards");

  const playBtn = document.getElementById("play-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const restartPauseBtn = document.getElementById("restart-pause-btn");
  const retryBtn = document.getElementById("retry-btn");
  const muteBtn = document.getElementById("mute-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const iconSoundOn = document.getElementById("icon-sound-on");
  const iconSoundOff = document.getElementById("icon-sound-off");

  const BEST_KEY = "antigravity_orbital_surge_best_v1";
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  // Input state
  const keys = new Set();
  const pointer = {
    x: width / 2,
    y: height / 2,
    active: false,
    down: false,
  };
  let controlMode = "pointer"; // "pointer" or "keyboard"

  // Starfield background
  const stars = Array.from({ length: 130 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.6 + Math.random() * 1.8,
    speed: 6 + Math.random() * 24,
    alpha: 0.2 + Math.random() * 0.65,
    hue: Math.random() < 0.7 ? 200 : Math.random() < 0.5 ? 290 : 45,
  }));

  // Game state
  let mode = "title"; // "title" | "playing" | "paused" | "gameover"
  let score = 0;
  let wave = 1;
  let elapsed = 0;
  let combo = 1;
  let maxCombo = 1;
  let comboTimer = 0;
  const COMBO_DURATION = 4.2;
  let overdrive = 0;
  let deflectKills = 0;
  let shardsCollected = 0;
  let shakeTime = 0;
  let shakeIntensity = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let flashColor = "#38f2ff";
  let enemySpawnTimer = 0;
  let shardSpawnTimer = 0;
  let attractAngle = 0;

  const player = {
    x: width / 2,
    y: height / 2,
    vx: 0,
    vy: 0,
    radius: 15,
    angle: 0,
    shields: 3,
    invuln: 0,
    pulseCooldown: 0,
    pulseMaxCooldown: 0.72,
    trail: [],
  };

  let enemies = [];
  let shards = [];
  let particles = [];
  let shockwaves = [];
  let popups = [];

  function syncBestUI() {
    bestEl.textContent = bestScore.toLocaleString();
    if (bestScore > 0) {
      startBest.classList.remove("hidden");
      startBestVal.textContent = bestScore.toLocaleString();
    }
  }
  syncBestUI();

  function updateHUD() {
    scoreEl.textContent = Math.floor(score).toLocaleString();
    bestEl.textContent = bestScore.toLocaleString();
    waveEl.textContent = String(wave);

    comboVal.textContent = `x${combo}`;
    const comboPct = combo > 1 ? Math.max(0, (comboTimer / COMBO_DURATION) * 100) : 0;
    comboBar.style.width = `${comboPct}%`;
    comboPill.classList.toggle("hot", combo >= 4);

    const od = Math.min(100, Math.floor(overdrive));
    overdriveFill.style.width = `${od}%`;
    overdrivePct.textContent = `${od}%`;
    const ready = od >= 100;
    overdriveWrap.classList.toggle("ready", ready);
    novaToast.classList.toggle("hidden", !(ready && mode === "playing"));

    shieldPips.forEach((pip, idx) => {
      pip.classList.toggle("active", idx < player.shields);
    });
  }

  function addShake(intensity, duration = 0.22) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTime = Math.max(shakeTime, duration);
  }

  function spawnParticles(x, y, color, count = 16, speedMin = 60, speedMax = 260, size = 3) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: size * (0.6 + Math.random() * 0.8),
        color,
      });
    }
  }

  function spawnShockwave(x, y, maxRadius, color, lineWidth = 4) {
    shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius,
      color,
      lineWidth,
      alpha: 1,
    });
  }

  function spawnPopup(x, y, text, color = "#ffbe3b", scale = 1) {
    popups.push({
      x,
      y,
      vy: -55,
      text,
      color,
      scale,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function spawnShard(x, y, bonus = false) {
    const pad = 64;
    const sx = x ?? pad + Math.random() * Math.max(100, width - pad * 2);
    const sy = y ?? pad + Math.random() * Math.max(100, height - pad * 2);
    shards.push({
      x: sx,
      y: sy,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      radius: bonus ? 10 : 8,
      bonus,
      phase: Math.random() * Math.PI * 2,
      life: 14,
    });
  }

  function spawnEnemy(forcedType = null) {
    // Pick spawn edge
    const side = Math.floor(Math.random() * 4);
    const margin = 36;
    let x, y;
    if (side === 0) {
      x = Math.random() * width;
      y = -margin;
    } else if (side === 1) {
      x = width + margin;
      y = Math.random() * height;
    } else if (side === 2) {
      x = Math.random() * width;
      y = height + margin;
    } else {
      x = -margin;
      y = Math.random() * height;
    }

    const r = Math.random();
    let type = forcedType;
    if (!type) {
      if (wave >= 3 && r < 0.24) type = "orbiter";
      else if (wave >= 2 && r < 0.48) type = "dasher";
      else type = "seeker";
    }

    const speedScale = 1 + (wave - 1) * 0.085;
    const cfg = {
      seeker: {
        radius: 13,
        speed: 132 * speedScale,
        color: "#ff3cac",
        glow: "rgba(255, 60, 172, 0.65)",
      },
      dasher: {
        radius: 11,
        speed: 185 * speedScale,
        color: "#ff6b4a",
        glow: "rgba(255, 107, 74, 0.7)",
      },
      orbiter: {
        radius: 16,
        speed: 115 * speedScale,
        color: "#b45cff",
        glow: "rgba(180, 92, 255, 0.7)",
      },
    }[type];

    const ang = Math.atan2(player.y - y, player.x - x);
    enemies.push({
      x,
      y,
      vx: Math.cos(ang) * cfg.speed,
      vy: Math.sin(ang) * cfg.speed,
      radius: cfg.radius,
      baseSpeed: cfg.speed,
      type,
      color: cfg.color,
      glow: cfg.glow,
      deflected: 0, // > 0 means launched by antigravity pulse and lethal to other enemies!
      spin: Math.random() * Math.PI * 2,
      dashTimer: 1.5 + Math.random() * 1.4,
    });
  }

  function triggerPulse() {
    if (mode !== "playing" || player.pulseCooldown > 0) return;
    player.pulseCooldown = player.pulseMaxCooldown;
    window.soundEngine.playPulse();

    const PULSE_RADIUS = 250;
    spawnShockwave(player.x, player.y, PULSE_RADIUS, "#38f2ff", 5);
    spawnParticles(player.x, player.y, "#38f2ff", 20, 90, 260, 2.5);
    addShake(4.5, 0.14);

    // Repel enemies strongly (turning them into deflected projectiles!)
    let repelledAny = false;
    for (const e of enemies) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PULSE_RADIUS && dist > 0.001) {
        const force = 620 + (1 - dist / PULSE_RADIUS) * 340;
        e.vx = (dx / dist) * force;
        e.vy = (dy / dist) * force;
        e.deflected = 1.15;
        repelledAny = true;
        spawnParticles(e.x, e.y, "#38f2ff", 8, 50, 180, 2);
      }
    }

    // Pull shards strongly inward!
    for (const s of shards) {
      const dx = player.x - s.x;
      const dy = player.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PULSE_RADIUS * 1.55 && dist > 0.001) {
        s.vx = (dx / dist) * 560;
        s.vy = (dy / dist) * 560;
      }
    }

    if (repelledAny) {
      overdrive = Math.min(100, overdrive + 4);
    }
  }

  function triggerSupernova() {
    if (mode !== "playing" || overdrive < 100) return;
    overdrive = 0;
    window.soundEngine.playSupernova();
    addShake(16, 0.45);
    hitStop = 0.06;
    flashColor = "#38f2ff";
    flashAlpha = 0.42;

    const maxR = Math.hypot(width, height) * 0.65;
    spawnShockwave(player.x, player.y, maxR, "#38f2ff", 9);
    spawnShockwave(player.x, player.y, maxR * 0.72, "#ff3cac", 5);

    let cleared = 0;
    for (const e of enemies) {
      cleared++;
      spawnParticles(e.x, e.y, e.color, 18, 80, 320, 3.2);
      spawnShard(e.x, e.y, true);
    }
    enemies = [];

    const bonus = (300 + cleared * 120) * combo;
    score += bonus;
    spawnPopup(player.x, player.y - 26, `SUPERNOVA +${bonus.toLocaleString()}`, "#38f2ff", 1.35);
    updateHUD();
  }

  function startGame() {
    window.soundEngine.unlock();
    mode = "playing";
    score = 0;
    wave = 1;
    elapsed = 0;
    combo = 1;
    maxCombo = 1;
    comboTimer = 0;
    overdrive = 20;
    deflectKills = 0;
    shardsCollected = 0;
    enemySpawnTimer = 0.5;
    shardSpawnTimer = 0.2;

    player.x = width / 2;
    player.y = height / 2;
    player.vx = 0;
    player.vy = 0;
    player.shields = 3;
    player.invuln = 1.4;
    player.pulseCooldown = 0;
    player.trail = [];

    pointer.x = width / 2;
    pointer.y = height / 2;

    enemies = [];
    shards = [];
    particles = [];
    shockwaves = [];
    popups = [];

    // Seed initial shards so the arena is instantly rewarding
    for (let i = 0; i < 6; i++) {
      spawnShard();
    }
    for (let i = 0; i < 3; i++) {
      spawnEnemy("seeker");
    }

    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    updateHUD();
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      pauseOverlay.classList.remove("hidden");
      novaToast.classList.add("hidden");
    } else if (mode === "paused") {
      mode = "playing";
      pauseOverlay.classList.add("hidden");
      updateHUD();
    }
  }

  function endGame() {
    mode = "gameover";
    hud.classList.add("hidden");
    novaToast.classList.add("hidden");

    const roundedScore = Math.floor(score);
    const isNewBest = roundedScore > bestScore;
    if (isNewBest) {
      bestScore = roundedScore;
      localStorage.setItem(BEST_KEY, String(bestScore));
    }

    newBestTag.classList.toggle("hidden", !isNewBest);
    finalScoreEl.textContent = roundedScore.toLocaleString();
    finalBestEl.textContent = bestScore.toLocaleString();
    finalWaveEl.textContent = String(wave);
    finalComboEl.textContent = `x${maxCombo}`;
    finalDeflectsEl.textContent = String(deflectKills);
    finalShardsEl.textContent = String(shardsCollected);

    gameoverOverlay.classList.remove("hidden");
    syncBestUI();
  }

  // Event listeners
  playBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  restartPauseBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);

  muteBtn.addEventListener("click", () => {
    window.soundEngine.unlock();
    const muted = window.soundEngine.toggleMute();
    iconSoundOn.classList.toggle("hidden", muted);
    iconSoundOff.classList.toggle("hidden", !muted);
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === "KeyM") {
      muteBtn.click();
      return;
    }

    if (e.code === "Escape" || e.code === "KeyP") {
      if (mode === "playing" || mode === "paused") togglePause();
      return;
    }

    if (mode === "gameover" && (e.code === "Space" || e.code === "Enter")) {
      startGame();
      return;
    }

    if (mode === "title" && (e.code === "Space" || e.code === "Enter")) {
      startGame();
      return;
    }

    keys.add(e.code);

    if (
      ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code
      )
    ) {
      controlMode = "keyboard";
    }

    if (e.code === "Space") {
      window.soundEngine.unlock();
      triggerPulse();
    }

    if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyE") {
      window.soundEngine.unlock();
      triggerSupernova();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    controlMode = "pointer";
  });

  canvas.addEventListener("pointerdown", (e) => {
    window.soundEngine.unlock();
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    controlMode = "pointer";

    if (e.button === 2) {
      triggerSupernova();
    } else {
      pointer.down = true;
      triggerPulse();
    }
  });

  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Attract mode background simulation when on title screen
  function updateAttract(dt) {
    attractAngle += dt * 0.75;
    const cx = width / 2;
    const cy = height / 2;
    const targetX = cx + Math.cos(attractAngle) * Math.min(width * 0.24, 240);
    const targetY = cy + Math.sin(attractAngle * 1.4) * Math.min(height * 0.2, 140);
    player.vx = (targetX - player.x) * 4;
    player.vy = (targetY - player.y) * 4;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.angle = Math.atan2(player.vy, player.vx);

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 26) player.trail.shift();

    if (Math.random() < dt * 2.2 && shards.length < 16) {
      spawnShard();
    }
    if (Math.random() < dt * 1.2) {
      spawnShockwave(player.x, player.y, 170, "rgba(56, 242, 255, 0.55)", 2.5);
    }

    for (const s of shards) {
      s.phase += dt * 4;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 20 || s.x > width - 20) s.vx *= -1;
      if (s.y < 20 || s.y > height - 20) s.vy *= -1;
    }
  }

  function updateStars(dt) {
    for (const st of stars) {
      st.y += st.speed * dt;
      if (st.y > height + 4) {
        st.y = -4;
        st.x = Math.random() * width;
      }
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8.5) + 120 * dt;
      sw.alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);
      if (sw.radius >= sw.maxRadius || sw.alpha <= 0.02) {
        shockwaves.splice(i, 1);
      }
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
      if (pop.life <= 0) popups.splice(i, 1);
    }

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeIntensity = 0;
    }

    if (flashAlpha > 0) {
      flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    }
  }

  function updatePlaying(dt) {
    elapsed += dt;
    score += dt * 10 * combo;

    // Progressive wave system every 18 seconds
    const targetWave = 1 + Math.floor(elapsed / 18);
    if (targetWave > wave) {
      wave = targetWave;
      window.soundEngine.playWaveUp();
      spawnPopup(width / 2, height * 0.24, `WAVE ${wave}`, "#38f2ff", 1.5);
      // Reward surviving to a new wave with a burst of shards
      for (let i = 0; i < 3; i++) spawnShard(undefined, undefined, true);
    }

    // Combo decay
    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        comboTimer = 0;
      }
    }

    // Cooldowns
    player.pulseCooldown = Math.max(0, player.pulseCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    // Player movement
    const maxSpeed = 460;
    if (controlMode === "keyboard") {
      let ix = 0;
      let iy = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
      const len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
        player.vx += (ix * maxSpeed - player.vx) * Math.min(1, dt * 12);
        player.vy += (iy * maxSpeed - player.vy) * Math.min(1, dt * 12);
      } else {
        player.vx *= Math.pow(0.015, dt);
        player.vy *= Math.pow(0.015, dt);
      }
    } else if (pointer.active) {
      const dx = pointer.x - player.x;
      const dy = pointer.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const desired = Math.min(maxSpeed * 1.15, dist * 7.5);
        player.vx += ((dx / dist) * desired - player.vx) * Math.min(1, dt * 14);
        player.vy += ((dy / dist) * desired - player.vy) * Math.min(1, dt * 14);
      } else {
        player.vx *= Math.pow(0.01, dt);
        player.vy *= Math.pow(0.01, dt);
      }
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Keep ship inside viewport bounds
    const pad = player.radius + 8;
    player.x = Math.max(pad, Math.min(width - pad, player.x));
    player.y = Math.max(pad, Math.min(height - pad, player.y));

    if (Math.hypot(player.vx, player.vy) > 12) {
      player.angle = Math.atan2(player.vy, player.vx);
    }

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 22) player.trail.shift();

    // Spawners
    shardSpawnTimer -= dt;
    if (shardSpawnTimer <= 0 && shards.length < 14) {
      spawnShard();
      shardSpawnTimer = Math.max(0.7, 1.55 - wave * 0.06);
    }

    enemySpawnTimer -= dt;
    const maxEnemies = Math.min(24, 6 + wave * 2);
    if (enemySpawnTimer <= 0 && enemies.length < maxEnemies) {
      spawnEnemy();
      if (wave >= 4 && Math.random() < 0.35) spawnEnemy();
      enemySpawnTimer = Math.max(0.45, 1.45 - wave * 0.09);
    }

    // Update shards & collect
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.phase += dt * 5;
      s.life -= dt;

      // Gentle magnetic pull near ship
      const dx = player.x - s.x;
      const dy = player.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 130 && dist > 0.001) {
        const pull = (1 - dist / 130) * 900;
        s.vx += (dx / dist) * pull * dt;
        s.vy += (dy / dist) * pull * dt;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.22, dt);
      s.vy *= Math.pow(0.22, dt);

      // Keep shards inside arena
      if (s.x < 16 || s.x > width - 16) s.vx *= -0.8;
      if (s.y < 16 || s.y > height - 16) s.vy *= -0.8;
      s.x = Math.max(16, Math.min(width - 16, s.x));
      s.y = Math.max(16, Math.min(height - 16, s.y));

      if (dist < player.radius + s.radius + 8) {
        shards.splice(i, 1);
        shardsCollected++;
        combo = Math.min(16, combo + 1);
        maxCombo = Math.max(maxCombo, combo);
        comboTimer = COMBO_DURATION;

        const pts = (s.bonus ? 100 : 50) * combo;
        score += pts;
        overdrive = Math.min(100, overdrive + (s.bonus ? 9 : 6));

        window.soundEngine.playShard(combo);
        spawnParticles(s.x, s.y, s.bonus ? "#34f5a5" : "#ffbe3b", 12, 60, 210, 2.6);
        spawnPopup(s.x, s.y - 10, `+${pts}`, s.bonus ? "#34f5a5" : "#ffbe3b", combo >= 5 ? 1.15 : 0.95);
      } else if (s.life <= 0) {
        shards.splice(i, 1);
      }
    }

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.spin += dt * (e.deflected > 0 ? 12 : 3.2);

      if (e.deflected > 0) {
        e.deflected -= dt;
        e.vx *= Math.pow(0.55, dt);
        e.vy *= Math.pow(0.55, dt);

        // Bounce deflected enemies off arena edges for trick shots!
        if (e.x < e.radius && e.vx < 0) e.vx *= -0.85;
        if (e.x > width - e.radius && e.vx > 0) e.vx *= -0.85;
        if (e.y < e.radius && e.vy < 0) e.vy *= -0.85;
        if (e.y > height - e.radius && e.vy > 0) e.vy *= -0.85;
      } else {
        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (e.type === "seeker") {
          const desiredVx = (dx / dist) * e.baseSpeed;
          const desiredVy = (dy / dist) * e.baseSpeed;
          e.vx += (desiredVx - e.vx) * Math.min(1, dt * 3.2);
          e.vy += (desiredVy - e.vy) * Math.min(1, dt * 3.2);
        } else if (e.type === "dasher") {
          e.dashTimer -= dt;
          if (e.dashTimer <= 0) {
            e.dashTimer = 1.9 + Math.random() * 0.9;
            e.vx = (dx / dist) * e.baseSpeed * 2.15;
            e.vy = (dy / dist) * e.baseSpeed * 2.15;
            spawnParticles(e.x, e.y, e.color, 6, 30, 110, 2);
          } else {
            e.vx += ((dx / dist) * e.baseSpeed * 0.75 - e.vx) * Math.min(1, dt * 1.9);
            e.vy += ((dy / dist) * e.baseSpeed * 0.75 - e.vy) * Math.min(1, dt * 1.9);
          }
        } else if (e.type === "orbiter") {
          // Swirl inward toward the player
          const tx = -dy / dist;
          const ty = dx / dist;
          const desiredVx = ((dx / dist) * 0.62 + tx * 0.78) * e.baseSpeed * 1.3;
          const desiredVy = ((dy / dist) * 0.62 + ty * 0.78) * e.baseSpeed * 1.3;
          e.vx += (desiredVx - e.vx) * Math.min(1, dt * 3.4);
          e.vy += (desiredVy - e.vy) * Math.min(1, dt * 3.4);
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }

    // Enemy-to-enemy deflect collisions!
    const deadIndices = new Set();
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (deadIndices.has(i)) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        if (deadIndices.has(j)) continue;
        const b = enemies[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < a.radius + b.radius + 4) {
          if (a.deflected > 0 || b.deflected > 0) {
            deadIndices.add(i);
            deadIndices.add(j);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;

            deflectKills += 2;
            combo = Math.min(16, combo + 2);
            maxCombo = Math.max(maxCombo, combo);
            comboTimer = COMBO_DURATION;
            const pts = 250 * combo;
            score += pts;
            overdrive = Math.min(100, overdrive + 14);

            window.soundEngine.playDeflectKill();
            addShake(8, 0.2);
            hitStop = 0.03;
            spawnShockwave(mx, my, 95, "#ff3cac", 3.5);
            spawnParticles(mx, my, "#ff3cac", 22, 80, 300, 3.2);
            spawnParticles(mx, my, "#38f2ff", 12, 80, 260, 2.5);
            spawnPopup(mx, my - 12, `SLINGSHOT +${pts}`, "#38f2ff", 1.25);
            spawnShard(mx, my, true);
          }
        }
      }
    }

    if (deadIndices.size > 0) {
      enemies = enemies.filter((_, idx) => !deadIndices.has(idx));
    }

    // Player-enemy collisions
    if (player.invuln <= 0) {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.deflected > 0.2) continue; // recently deflected enemies won't hurt you
        const dist = Math.hypot(player.x - e.x, player.y - e.y);
        if (dist < player.radius + e.radius - 3) {
          enemies.splice(i, 1);
          player.shields -= 1;
          player.invuln = 1.65;
          combo = 1;
          comboTimer = 0;

          window.soundEngine.playHit();
          addShake(14, 0.34);
          hitStop = 0.05;
          flashColor = "#ff3cac";
          flashAlpha = 0.34;

          spawnShockwave(player.x, player.y, 180, "#ff3cac", 5);
          spawnParticles(player.x, player.y, "#ff3cac", 28, 90, 340, 3.4);

          // Knock back nearby enemies for breathing room
          for (const other of enemies) {
            const dx = other.x - player.x;
            const dy = other.y - player.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d < 220) {
              other.vx = (dx / d) * 420;
              other.vy = (dy / d) * 420;
            }
          }

          if (player.shields <= 0) {
            endGame();
            return;
          }
          break;
        }
      }
    }

    if (Math.floor(score) > bestScore) {
      bestScore = Math.floor(score);
    }

    updateHUD();
  }

  // Rendering
  function drawBackground() {
    // Deep nebula gradient
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8
    );
    bgGrad.addColorStop(0, "#0b1430");
    bgGrad.addColorStop(0.55, "#060b1c");
    bgGrad.addColorStop(1, "#03050d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cosmic grid
    ctx.save();
    ctx.strokeStyle = "rgba(56, 242, 255, 0.045)";
    ctx.lineWidth = 1;
    const grid = 64;
    const offsetY = (performance.now() * 0.015) % grid;
    for (let x = 0; x < width; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = offsetY; y < height; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();

    // Parallax stars
    for (const st of stars) {
      ctx.fillStyle = `hsla(${st.hue}, 90%, 82%, ${st.alpha})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShards() {
    for (const s of shards) {
      const pulse = 1 + Math.sin(s.phase) * 0.16;
      const color = s.bonus ? "#34f5a5" : "#ffbe3b";
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.phase * 0.45);
      ctx.shadowBlur = 16;
      ctx.shadowColor = color;
      ctx.fillStyle = color;

      const r = s.radius * pulse;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r * 1.25);
      ctx.lineTo(-r * 0.9, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.spin);

      const isDeflected = e.deflected > 0;
      const mainColor = isDeflected ? "#38f2ff" : e.color;

      ctx.shadowBlur = isDeflected ? 22 : 16;
      ctx.shadowColor = isDeflected ? "#38f2ff" : e.glow;
      ctx.strokeStyle = mainColor;
      ctx.fillStyle = isDeflected ? "rgba(56, 242, 255, 0.25)" : "rgba(255, 60, 172, 0.18)";
      ctx.lineWidth = 2.4;

      if (e.type === "seeker") {
        // Sharp 3-blade drone
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3;
          const x = Math.cos(a) * e.radius * 1.15;
          const y = Math.sin(a) * e.radius * 1.15;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.type === "dasher") {
        // Sleek diamond spear
        ctx.beginPath();
        ctx.moveTo(e.radius * 1.35, 0);
        ctx.lineTo(0, e.radius * 0.85);
        ctx.lineTo(-e.radius * 1.15, 0);
        ctx.lineTo(0, -e.radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Hexagonal orbiter
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6;
          const x = Math.cos(a) * e.radius;
          const y = Math.sin(a) * e.radius;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Glowing core
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer() {
    // Motion trail
    if (player.trail.length > 1) {
      for (let i = 1; i < player.trail.length; i++) {
        const t = i / player.trail.length;
        ctx.strokeStyle = `rgba(56, 242, 255, ${t * 0.45})`;
        ctx.lineWidth = t * 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(player.trail[i - 1].x, player.trail[i - 1].y);
        ctx.lineTo(player.trail[i].x, player.trail[i].y);
        ctx.stroke();
      }
    }

    // Pulse readiness aura ring
    if (mode === "playing") {
      const readyRatio = 1 - player.pulseCooldown / player.pulseMaxCooldown;
      ctx.save();
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * readyRatio);
      ctx.strokeStyle = readyRatio >= 0.99 ? "rgba(56, 242, 255, 0.55)" : "rgba(142, 164, 200, 0.25)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Blink during invulnerability
    if (player.invuln > 0 && Math.floor(player.invuln * 16) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    ctx.shadowBlur = 24;
    ctx.shadowColor = "#38f2ff";

    // Ship hull
    ctx.fillStyle = "#08172e";
    ctx.strokeStyle = "#38f2ff";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner thruster core
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawEffects() {
    for (const sw of shockwaves) {
      ctx.save();
      ctx.globalAlpha = sw.alpha;
      ctx.strokeStyle = sw.color;
      ctx.shadowBlur = 18;
      ctx.shadowColor = sw.color;
      ctx.lineWidth = sw.lineWidth * sw.alpha + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pop of popups) {
      const a = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(15 * pop.scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    if (flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - rawDt);
    } else {
      updateStars(rawDt);
      if (mode === "title") {
        updateAttract(rawDt);
        updateEffects(rawDt);
      } else if (mode === "playing") {
        updatePlaying(rawDt);
        updateEffects(rawDt);
      } else if (mode === "gameover") {
        updateEffects(rawDt);
      }
    }

    ctx.save();
    if (shakeTime > 0 && shakeIntensity > 0) {
      const sx = (Math.random() - 0.5) * shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawShards();
    drawEnemies();
    drawPlayer();
    drawEffects();
    ctx.restore();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
