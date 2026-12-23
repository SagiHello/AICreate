(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // UI refs
  const hud = document.getElementById("hud");
  const scoreVal = document.getElementById("score-val");
  const distVal = document.getElementById("dist-val");
  const comboPill = document.getElementById("combo-pill");
  const comboVal = document.getElementById("combo-val");
  const turboBox = document.getElementById("turbo-box");
  const turboFill = document.getElementById("turbo-fill");
  const turboPct = document.getElementById("turbo-pct");
  const turboToast = document.getElementById("turbo-toast");
  const hearts = Array.from(document.querySelectorAll(".heart"));

  const startOverlay = document.getElementById("start-overlay");
  const startBest = document.getElementById("start-best");
  const startBestVal = document.getElementById("start-best-val");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const newBestBadge = document.getElementById("new-best-badge");

  const finalScore = document.getElementById("final-score");
  const finalBest = document.getElementById("final-best");
  const finalDist = document.getElementById("final-dist");
  const finalFish = document.getElementById("final-fish");

  const playBtn = document.getElementById("play-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const restartPauseBtn = document.getElementById("restart-pause-btn");
  const retryBtn = document.getElementById("retry-btn");
  const bellBtn = document.getElementById("bell-btn");
  const muteBtn = document.getElementById("mute-btn");
  const pauseBtn = document.getElementById("pause-btn");

  const BEST_KEY = "pelican_bike_best_v1";
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let groundY = Math.floor(height * 0.76);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    groundY = Math.floor(height * 0.77);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  // State
  let mode = "title"; // title | playing | paused | gameover
  let score = 0;
  let distance = 0;
  let fishCount = 0;
  let combo = 1;
  let comboTimer = 0;
  let turboCharge = 0;
  let turboTime = 0;
  let baseSpeed = 370;
  let worldX = 0;
  let time = 0;
  let shake = 0;
  let holdingJump = false;

  const pelican = {
    x: 180,
    y: groundY,
    vy: 0,
    jumpsLeft: 2,
    onGround: true,
    wheelAngle: 0,
    pedalAngle: 0,
    pitch: 0,
    squash: 0,
    wingFlap: 0,
    beakOpen: 0,
    pouchFull: 0,
    hearts: 3,
    invuln: 0,
    bellWave: 0,
  };

  let obstacles = [];
  let fishes = [];
  let ramps = [];
  let particles = [];
  let popups = [];
  let spawnObstacleTimer = 1.4;
  let spawnFishTimer = 0.8;
  let spawnRampTimer = 4.5;

  // Parallax clouds & palms
  const clouds = Array.from({ length: 7 }, (_, i) => ({
    x: (i / 7) * 1600,
    y: 55 + Math.random() * 140,
    scale: 0.7 + Math.random() * 0.7,
    speed: 14 + Math.random() * 16,
  }));

  const palms = Array.from({ length: 9 }, (_, i) => ({
    x: i * 240 + Math.random() * 90,
    h: 110 + Math.random() * 55,
    lean: -0.18 + Math.random() * 0.36,
  }));

  function syncBest() {
    if (bestScore > 0) {
      startBest.classList.remove("hidden");
      startBestVal.textContent = bestScore.toLocaleString();
    }
  }
  syncBest();

  function updateHUD() {
    scoreVal.textContent = Math.floor(score).toLocaleString();
    distVal.textContent = `${Math.floor(distance)}m`;
    comboVal.textContent = `x${combo}`;
    comboPill.classList.toggle("hot", combo >= 4);

    const pct = turboTime > 0 ? Math.ceil((turboTime / 4.2) * 100) : Math.min(100, Math.floor(turboCharge));
    turboFill.style.width = `${pct}%`;
    turboPct.textContent = turboTime > 0 ? "狂飙中!" : `${pct}%`;
    const ready = turboCharge >= 100 && turboTime <= 0;
    turboBox.classList.toggle("ready", ready || turboTime > 0);
    turboToast.classList.toggle("hidden", !(ready && mode === "playing"));

    hearts.forEach((h, i) => h.classList.toggle("active", i < pelican.hearts));
  }

  function addParticles(x, y, color, count = 10, minSpd = 60, maxSpd = 240, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = minSpd + Math.random() * (maxSpd - minSpd);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        gravity: 420,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        size: size * (0.6 + Math.random() * 0.7),
        color,
      });
    }
  }

  function addPopup(x, y, text, color = "#ff6b4a", scale = 1) {
    popups.push({
      x,
      y,
      vy: -65,
      text,
      color,
      scale,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  function ringBell() {
    window.pelicanAudio.unlock();
    window.pelicanAudio.playBell();
    pelican.bellWave = 1;
    addPopup(pelican.x + 36, pelican.y - 96, "叮铃铃!", "#ffb830", 1.05);

    // 车铃声会让前方近处的螃蟹吓一跳往后退一点点
    for (const o of obstacles) {
      if (o.type === "crab" && o.x > pelican.x && o.x - pelican.x < 260) {
        o.x += 26;
        o.vy = -180;
      }
    }
  }

  function jump() {
    if (mode !== "playing") return;
    window.pelicanAudio.unlock();
    if (pelican.jumpsLeft > 0) {
      const isDouble = !pelican.onGround;
      pelican.vy = isDouble ? -590 : -670;
      pelican.onGround = false;
      pelican.jumpsLeft -= 1;
      pelican.squash = -0.18;
      pelican.wingFlap = isDouble ? 1.0 : 0.45;
      window.pelicanAudio.playJump(isDouble);

      if (isDouble) {
        addParticles(pelican.x - 10, pelican.y - 45, "#ffffff", 10, 50, 170, 5);
        addPopup(pelican.x, pelican.y - 92, "扑棱!", "#18a999", 0.92);
      } else {
        addParticles(pelican.x - 22, groundY - 4, "#f4d58d", 8, 40, 140, 4);
      }
    }
  }

  function activateTurbo() {
    if (mode !== "playing" || turboCharge < 100 || turboTime > 0) return;
    window.pelicanAudio.unlock();
    turboCharge = 0;
    turboTime = 4.2;
    shake = 0.25;
    window.pelicanAudio.playTurbo();
    addParticles(pelican.x - 30, pelican.y - 30, "#ff6b4a", 24, 120, 340, 6);
    addPopup(pelican.x + 20, pelican.y - 110, "🔥 鹈鹕涡轮狂飙！", "#ff5858", 1.3);
    updateHUD();
  }

  function spawnFishArc(startX, peakY, count = 5, goldenIdx = -1) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const arc = Math.sin(t * Math.PI);
      const isGold = i === goldenIdx || (goldenIdx === -1 && Math.random() < 0.14);
      fishes.push({
        x: startX + i * 54,
        y: groundY - 48 - arc * peakY,
        golden: isGold,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function spawnObstacle() {
    const r = Math.random();
    const x = width + 90;
    if (r < 0.42) {
      obstacles.push({
        type: "crab",
        x,
        y: groundY,
        vy: 0,
        w: 44,
        h: 32,
        phase: Math.random() * Math.PI * 2,
        smashed: false,
      });
    } else if (r < 0.74) {
      obstacles.push({
        type: "crate",
        x,
        y: groundY,
        vy: 0,
        w: 46,
        h: 48,
        phase: 0,
        smashed: false,
      });
    } else {
      // 空中淘气海鸥
      obstacles.push({
        type: "gull",
        x,
        y: groundY - (108 + Math.random() * 58),
        vy: 0,
        w: 48,
        h: 28,
        phase: Math.random() * Math.PI * 2,
        smashed: false,
      });
    }
  }

  function spawnRamp() {
    const x = width + 110;
    ramps.push({
      x,
      w: 92,
      h: 34,
      used: false,
    });
    // 跳台后面放一串空中弧线鱼群（最中间是一条大金鱼！）
    spawnFishArc(x + 120, 155, 6, 3);
  }

  function startGame() {
    window.pelicanAudio.unlock();
    mode = "playing";
    score = 0;
    distance = 0;
    fishCount = 0;
    combo = 1;
    comboTimer = 0;
    turboCharge = 25;
    turboTime = 0;
    baseSpeed = 380;

    pelican.x = Math.min(220, Math.max(120, width * 0.22));
    pelican.y = groundY;
    pelican.vy = 0;
    pelican.jumpsLeft = 2;
    pelican.onGround = true;
    pelican.pitch = 0;
    pelican.squash = 0;
    pelican.hearts = 3;
    pelican.invuln = 0;
    pelican.pouchFull = 0;

    obstacles = [];
    fishes = [];
    ramps = [];
    particles = [];
    popups = [];
    spawnObstacleTimer = 1.25;
    spawnFishTimer = 0.5;
    spawnRampTimer = 4.2;

    // 起始送一排鱼热身
    spawnFishArc(width * 0.58, 70, 5, 2);

    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    window.pelicanAudio.playBell();
    updateHUD();
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      pauseOverlay.classList.remove("hidden");
      turboToast.classList.add("hidden");
    } else if (mode === "paused") {
      mode = "playing";
      pauseOverlay.classList.add("hidden");
      updateHUD();
    }
  }

  function endGame() {
    mode = "gameover";
    hud.classList.add("hidden");
    turboToast.classList.add("hidden");

    const finalPts = Math.floor(score);
    const isNew = finalPts > bestScore;
    if (isNew) {
      bestScore = finalPts;
      localStorage.setItem(BEST_KEY, String(bestScore));
    }

    newBestBadge.classList.toggle("hidden", !isNew);
    finalScore.textContent = finalPts.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalDist.textContent = `${Math.floor(distance)}m`;
    finalFish.textContent = `${fishCount} 条`;
    gameoverOverlay.classList.remove("hidden");
    syncBest();
  }

  // Controls
  playBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  restartPauseBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  bellBtn.addEventListener("click", ringBell);

  muteBtn.addEventListener("click", () => {
    window.pelicanAudio.unlock();
    const muted = window.pelicanAudio.toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyM") {
      muteBtn.click();
      return;
    }
    if (e.code === "KeyB" && mode === "playing") {
      ringBell();
      return;
    }
    if (e.code === "KeyP" || e.code === "Escape") {
      if (mode === "playing" || mode === "paused") togglePause();
      return;
    }
    if ((mode === "title" || mode === "gameover") && (e.code === "Space" || e.code === "Enter")) {
      startGame();
      return;
    }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      if (!e.repeat) jump();
      holdingJump = true;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyE") {
      activateTurbo();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      holdingJump = false;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "playing") return;
    if (e.button === 2) {
      activateTurbo();
    } else {
      holdingJump = true;
      jump();
    }
  });

  window.addEventListener("pointerup", () => {
    holdingJump = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Update loop
  function update(dt) {
    time += dt;
    const isTurbo = turboTime > 0;
    const speed = mode === "playing" ? (baseSpeed + Math.min(280, distance * 0.25)) * (isTurbo ? 1.55 : 1) : 210;

    if (mode === "title" || mode === "playing") {
      worldX += speed * dt;
      pelican.wheelAngle += (speed / 24) * dt;
      pelican.pedalAngle += (speed / 34) * dt;
    }

    for (const c of clouds) {
      c.x -= c.speed * dt;
      if (c.x < -160) c.x = width + 160;
    }

    for (const p of palms) {
      p.x -= speed * 0.42 * dt;
      if (p.x < -120) p.x = width + 140 + Math.random() * 140;
    }

    if (mode === "title") {
      pelican.x = Math.min(220, Math.max(120, width * 0.22));
      pelican.y = groundY;
      pelican.pitch = Math.sin(time * 3) * 0.03;
      pelican.wingFlap = Math.max(0, pelican.wingFlap - dt * 2.5);
      return;
    }

    if (mode !== "playing") return;

    // Playing physics
    distance += (speed * dt) / 28;
    score += dt * (isTurbo ? 36 : 15) * combo;

    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        comboTimer = 0;
      }
    }

    if (turboTime > 0) {
      turboTime = Math.max(0, turboTime - dt);
      if (Math.random() < dt * 32) {
        addParticles(pelican.x - 42, pelican.y - 18, Math.random() < 0.5 ? "#ff6b4a" : "#ffbe3b", 1, 60, 180, 5);
      }
    }

    pelican.invuln = Math.max(0, pelican.invuln - dt);
    pelican.beakOpen = Math.max(0, pelican.beakOpen - dt * 3.8);
    pelican.pouchFull = Math.max(0, pelican.pouchFull - dt * 0.5);
    pelican.wingFlap = Math.max(0, pelican.wingFlap - dt * 2.6);
    pelican.bellWave = Math.max(0, pelican.bellWave - dt * 2.2);
    pelican.squash *= Math.pow(0.002, dt);
    shake = Math.max(0, shake - dt);

    // Gravity + 滑翔效果（下降时按住跳跃键展翅缓降）
    const gliding = holdingJump && pelican.vy > 0 && !pelican.onGround;
    const gravity = gliding ? 520 : 1850;
    pelican.vy += gravity * dt;
    if (gliding) {
      pelican.vy = Math.min(pelican.vy, 175);
      pelican.wingFlap = Math.max(pelican.wingFlap, 0.65);
    }

    pelican.y += pelican.vy * dt;

    if (pelican.y >= groundY) {
      if (!pelican.onGround) {
        pelican.squash = 0.22;
        addParticles(pelican.x, groundY - 2, "#f4d58d", 6, 30, 120, 3.5);
      }
      pelican.y = groundY;
      pelican.vy = 0;
      pelican.onGround = true;
      pelican.jumpsLeft = 2;
    }

    const targetPitch = pelican.onGround
      ? (isTurbo ? -0.14 : Math.sin(pelican.pedalAngle * 2) * 0.025)
      : Math.max(-0.34, Math.min(0.28, pelican.vy * 0.00048));
    pelican.pitch += (targetPitch - pelican.pitch) * Math.min(1, dt * 11);

    // Spawners
    spawnObstacleTimer -= dt;
    if (spawnObstacleTimer <= 0) {
      spawnObstacle();
      const pace = Math.max(0.72, 1.55 - distance * 0.0011);
      spawnObstacleTimer = pace + Math.random() * 0.6;
    }

    spawnFishTimer -= dt;
    if (spawnFishTimer <= 0) {
      const pattern = Math.random();
      if (pattern < 0.5) {
        spawnFishArc(width + 60, 75, 4);
      } else {
        spawnFishArc(width + 60, 15, 3);
      }
      spawnFishTimer = 1.35 + Math.random() * 0.9;
    }

    spawnRampTimer -= dt;
    if (spawnRampTimer <= 0) {
      spawnRamp();
      spawnRampTimer = 5.5 + Math.random() * 3.5;
    }

    // Update ramps
    for (let i = ramps.length - 1; i >= 0; i--) {
      const rm = ramps[i];
      rm.x -= speed * dt;
      if (!rm.used && Math.abs(pelican.x - (rm.x + rm.w * 0.55)) < 46 && pelican.y >= groundY - 18) {
        rm.used = true;
        pelican.vy = -860;
        pelican.onGround = false;
        pelican.jumpsLeft = 1;
        pelican.wingFlap = 1;
        window.pelicanAudio.playRamp();
        addParticles(rm.x + rm.w, groundY - rm.h, "#ffb830", 14, 90, 260, 4.5);
        addPopup(pelican.x + 10, pelican.y - 105, "起飞咯! +100", "#18a999", 1.15);
        score += 100 * combo;
      }
      if (rm.x < -140) ramps.splice(i, 1);
    }

    // Update fishes
    for (let i = fishes.length - 1; i >= 0; i--) {
      const f = fishes[i];
      f.x -= speed * dt;
      f.phase += dt * 6;
      const fy = f.y + Math.sin(f.phase) * 7;

      // 靠近鹈鹕大嘴自动吸进去！
      const mouthX = pelican.x + 34;
      const mouthY = pelican.y - 68;
      const dist = Math.hypot(f.x - mouthX, fy - mouthY);
      if (dist < (isTurbo ? 95 : 64)) {
        fishes.splice(i, 1);
        fishCount += 1;
        combo = Math.min(12, combo + 1);
        comboTimer = 3.6;
        pelican.beakOpen = 1;
        pelican.pouchFull = Math.min(1, pelican.pouchFull + 0.45);
        const pts = (f.golden ? 150 : 50) * combo;
        score += pts;
        if (!isTurbo) {
          turboCharge = Math.min(100, turboCharge + (f.golden ? 22 : 10));
        }
        window.pelicanAudio.playFish(combo, f.golden);
        addParticles(mouthX, mouthY, f.golden ? "#ffd166" : "#56cfe1", 10, 50, 180, 4);
        addPopup(mouthX + 12, mouthY - 14, f.golden ? `金鱼 +${pts}` : `+${pts}`, f.golden ? "#d97706" : "#0ea5e9", f.golden ? 1.15 : 0.95);
      } else if (f.x < -60) {
        fishes.splice(i, 1);
      }
    }

    // Update obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.phase += dt * 7;
      if (o.smashed) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vy += 1200 * dt;
        if (o.y > height + 80 || o.x > width + 200) obstacles.splice(i, 1);
        continue;
      }

      const extraSpd = o.type === "gull" ? 130 : o.type === "crab" ? Math.sin(o.phase) * 45 : 0;
      o.x -= (speed + extraSpd) * dt;
      if (o.type === "crab") {
        o.y += o.vy * dt;
        o.vy += 900 * dt;
        if (o.y > groundY) {
          o.y = groundY;
          o.vy = 0;
        }
      }

      // 碰撞盒检测
      const px = pelican.x;
      const py = pelican.y - 40;
      const ox = o.x;
      const oy = o.type === "gull" ? o.y : o.y - o.h * 0.5;
      const hitX = Math.abs(px - ox) < 34 + o.w * 0.35;
      const hitY = Math.abs(py - oy) < 34 + o.h * 0.38;

      if (hitX && hitY) {
        if (isTurbo) {
          // 涡轮模式直接撞飞！
          o.smashed = true;
          o.vx = 520;
          o.vy = -480;
          score += 200 * combo;
          shake = 0.16;
          window.pelicanAudio.playSmash();
          addParticles(ox, oy, "#ff6b4a", 16, 80, 300, 5);
          addPopup(ox, oy - 30, `撞飞! +${200 * combo}`, "#ff5858", 1.15);
        } else if (pelican.invuln <= 0) {
          pelican.hearts -= 1;
          pelican.invuln = 1.6;
          combo = 1;
          comboTimer = 0;
          shake = 0.28;
          o.smashed = true;
          o.vx = 260;
          o.vy = -340;
          window.pelicanAudio.playHit();
          addParticles(px, py, "#ff4d6d", 18, 90, 280, 5);
          addPopup(px, py - 55, "哎哟!", "#ff4d6d", 1.2);
          if (pelican.hearts <= 0) {
            endGame();
            return;
          }
        }
      }

      if (o.x < -120) obstacles.splice(i, 1);
    }

    // Update particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
      if (pop.life <= 0) popups.splice(i, 1);
    }

    if (Math.floor(score) > bestScore) {
      bestScore = Math.floor(score);
    }
    updateHUD();
  }

  // ===== 渲染 =====
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mixColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r},${g},${b})`;
  }

  function drawSkyAndOcean() {
    // 随距离在 晴天 -> 黄金日落 -> 蔚蓝黄昏 间循环过渡
    const cycle = (Math.sin(distance * 0.004 - Math.PI / 2) + 1) * 0.5;
    const skyTop = mixColor([68, 184, 245], [255, 118, 87], cycle);
    const skyBot = mixColor([198, 240, 255], [255, 214, 133], cycle);

    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, skyTop);
    grad.addColorStop(1, skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 太阳 + 光晕
    const sunX = width * 0.78;
    const sunY = lerp(height * 0.2, height * 0.44, cycle);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 120);
    sunGlow.addColorStop(0, "rgba(255, 245, 180, 0.95)");
    sunGlow.addColorStop(0.45, "rgba(255, 200, 95, 0.35)");
    sunGlow.addColorStop(1, "rgba(255, 200, 95, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 120, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff5b8";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
    ctx.fill();

    // 云朵
    ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(26, -8, 32, 0, Math.PI * 2);
      ctx.arc(58, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 远海
    const seaTop = groundY - 98;
    const seaGrad = ctx.createLinearGradient(0, seaTop, 0, groundY);
    seaGrad.addColorStop(0, mixColor([22, 148, 209], [66, 108, 178], cycle));
    seaGrad.addColorStop(1, mixColor([42, 194, 218], [160, 124, 160], cycle));
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaTop, width, 98);

    // 海浪反光波纹
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 3; row++) {
      const y = seaTop + 20 + row * 22;
      const offset = -((worldX * (0.14 + row * 0.06)) % 120);
      for (let x = offset; x < width + 120; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 25, y - 5, x + 50, y);
        ctx.stroke();
      }
    }

    // 远景椰子树
    for (const p of palms) {
      drawPalmTree(p.x, groundY - 12, p.h, p.lean);
    }

    // 阳光海滨木栈道 / 沿海公路
    ctx.fillStyle = "#f4d58d";
    ctx.fillRect(0, groundY - 14, width, 24);

    // 公路主体
    ctx.fillStyle = "#4b5563";
    ctx.fillRect(0, groundY, width, height - groundY);

    // 路面顶边白线
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(0, groundY, width, 6);

    // 滚动虚线车道线
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    const dashOffset = -(worldX % 96);
    for (let x = dashOffset; x < width + 96; x += 96) {
      ctx.fillRect(x, groundY + 34, 48, 6);
    }

    // 下方沙滩边装饰
    ctx.fillStyle = "#e6be72";
    ctx.fillRect(0, groundY + 76, width, height - (groundY + 76));
  }

  function drawPalmTree(x, baseY, h, lean) {
    ctx.save();
    ctx.translate(x, baseY);
    const topX = lean * h;
    const topY = -h;

    // 树干
    ctx.strokeStyle = "#8d5b3e";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(topX * 0.35, topY * 0.55, topX, topY);
    ctx.stroke();

    // 椰叶
    ctx.translate(topX, topY);
    const leaves = [-2.6, -2.0, -1.2, -0.4, 0.25, 0.85];
    ctx.fillStyle = "#2b9348";
    for (const a of leaves) {
      ctx.save();
      ctx.rotate(a + Math.sin(time * 2.2 + x * 0.01) * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(28, -14, 54, 4);
      ctx.quadraticCurveTo(26, 2, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRamps() {
    for (const rm of ramps) {
      ctx.save();
      ctx.translate(rm.x, groundY);
      ctx.fillStyle = "#d97706";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rm.w, -rm.h);
      ctx.lineTo(rm.w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 跳台加速箭头条纹
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, -5);
      ctx.lineTo(rm.w - 10, -rm.h + 5);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFishes() {
    for (const f of fishes) {
      const fy = f.y + Math.sin(f.phase) * 7;
      ctx.save();
      ctx.translate(f.x, fy);
      ctx.rotate(Math.sin(f.phase) * 0.14);

      if (f.golden) {
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#ffb830";
      }

      // 鱼尾
      ctx.fillStyle = f.golden ? "#f59e0b" : "#0ea5e9";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(22, -9);
      ctx.lineTo(22, 9);
      ctx.closePath();
      ctx.fill();

      // 鱼身
      ctx.fillStyle = f.golden ? "#ffd166" : "#72efdd";
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 鱼眼
      ctx.fillStyle = "#1b2a41";
      ctx.beginPath();
      ctx.arc(-7, -2, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      ctx.save();
      ctx.translate(o.x, o.y);
      if (o.smashed) {
        ctx.rotate(o.phase * 2.5);
      }

      if (o.type === "crab") {
        // 横行大红螃蟹
        const bob = Math.abs(Math.sin(o.phase * 1.6)) * 4;
        ctx.translate(0, -14 - bob);
        // 蟹脚
        ctx.strokeStyle = "#d92d20";
        ctx.lineWidth = 3;
        for (const side of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.moveTo(side * 12, 2 + k * 2);
            ctx.lineTo(side * (22 + k * 2), 11 + Math.sin(o.phase * 2 + k) * 3);
            ctx.stroke();
          }
        }
        // 大螯
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(-18, -11, 7, 0.3, Math.PI * 1.85);
        ctx.arc(18, -11, 7, 1.3, Math.PI * 2.85);
        ctx.fill();
        // 蟹壳
        ctx.fillStyle = "#f04438";
        ctx.beginPath();
        ctx.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // 眼睛
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(-7, -11, 4.5, 0, Math.PI * 2);
        ctx.arc(7, -11, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(-7, -11, 2, 0, Math.PI * 2);
        ctx.arc(7, -11, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === "crate") {
        // 港口木箱
        ctx.translate(0, -o.h * 0.5);
        ctx.fillStyle = "#c88a4b";
        ctx.strokeStyle = "#6b4226";
        ctx.lineWidth = 3;
        ctx.fillRect(-22, -22, 44, 44);
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.beginPath();
        ctx.moveTo(-22, -22);
        ctx.lineTo(22, 22);
        ctx.moveTo(22, -22);
        ctx.lineTo(-22, 22);
        ctx.stroke();
      } else {
        // 俯冲海鸥
        const flap = Math.sin(o.phase * 1.8) * 14;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        // 翅膀
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.quadraticCurveTo(8, -22 + flap, 24, -6 + flap);
        ctx.quadraticCurveTo(10, -4, -4, -2);
        ctx.fill();
        ctx.stroke();
        // 身体
        ctx.beginPath();
        ctx.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 尖嘴
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.moveTo(-19, -2);
        ctx.lineTo(-32, 2);
        ctx.lineTo(-19, 5);
        ctx.closePath();
        ctx.fill();
        // 眼睛
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-11, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawWheel(x, y, r, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // 轮胎
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    // 轮圈
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
    ctx.stroke();
    // 辐条
    ctx.strokeStyle = "rgba(226, 232, 240, 0.85)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
      ctx.lineTo(-Math.cos(a) * (r - 4), -Math.sin(a) * (r - 4));
      ctx.stroke();
    }
    // 轮毂
    ctx.fillStyle = "#ff6b4a";
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 核心亮点：手绘风格动画骑车鹈鹕！
  function drawPelicanOnBike() {
    if (pelican.invuln > 0 && Math.floor(pelican.invuln * 16) % 2 === 0) return;

    const isTurbo = turboTime > 0;
    const scaleX = 1 + pelican.squash * 0.4;
    const scaleY = 1 - pelican.squash * 0.4;

    // 地面投影
    const alt = Math.max(0, groundY - pelican.y);
    const shadowScale = Math.max(0.35, 1 - alt / 320);
    ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
    ctx.beginPath();
    ctx.ellipse(pelican.x, groundY + 4, 48 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(pelican.x, pelican.y);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(pelican.pitch);

    if (isTurbo) {
      ctx.shadowBlur = 22;
      ctx.shadowColor = "#ff6b4a";
    }

    const rWheel = 21;
    const rearX = -32;
    const frontX = 34;
    const wheelY = -rWheel;
    const crankX = -4;
    const crankY = -23;
    const seatX = -18;
    const seatY = -50;
    const stemX = 24;
    const stemY = -54;

    // 车轮
    drawWheel(rearX, wheelY, rWheel, pelican.wheelAngle);
    drawWheel(frontX, wheelY, rWheel, pelican.wheelAngle);

    // 远侧蹬车脚（在车架后面）
    const p2x = crankX + Math.cos(pelican.pedalAngle + Math.PI) * 12;
    const p2y = crankY + Math.sin(pelican.pedalAngle + Math.PI) * 12;
    ctx.strokeStyle = "#e07a18";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(seatX + 4, seatY + 2);
    ctx.lineTo((seatX + p2x) * 0.5 + 8, (seatY + p2y) * 0.5 - 2);
    ctx.lineTo(p2x, p2y);
    ctx.stroke();

    // 自行车车架（亮珊瑚红）
    ctx.strokeStyle = isTurbo ? "#ff3cac" : "#ff595e";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    // 后三角
    ctx.moveTo(rearX, wheelY);
    ctx.lineTo(crankX, crankY);
    ctx.lineTo(seatX, seatY);
    ctx.lineTo(rearX, wheelY);
    // 前三角 + 前叉
    ctx.moveTo(seatX, seatY);
    ctx.lineTo(stemX, stemY);
    ctx.lineTo(crankX, crankY);
    ctx.moveTo(stemX, stemY);
    ctx.lineTo(frontX, wheelY);
    ctx.stroke();

    // 车把 + 小车铃
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(stemX, stemY);
    ctx.lineTo(stemX - 2, stemY - 12);
    ctx.lineTo(stemX - 11, stemY - 13);
    ctx.stroke();

    // 车铃金色圆帽
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(stemX - 5, stemY - 15, 4.2, Math.PI, 0);
    ctx.fill();

    // 按铃声波圆环
    if (pelican.bellWave > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 184, 48, ${pelican.bellWave})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(stemX - 4, stemY - 16, 12 + (1 - pelican.bellWave) * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 车座
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(seatX - 2, seatY - 2, 11, 4.2, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // ===== 鹈鹕本体 =====
    const bob = Math.sin(pelican.pedalAngle * 2) * 2.2;
    ctx.save();
    ctx.translate(seatX + 3, seatY - 16 + bob);

    // 飘扬的红色小围巾
    const scarfWave = Math.sin(time * 16) * 5;
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(-18, -24 + scarfWave, -36, -16 - scarfWave * 0.7);
    ctx.stroke();

    // 鹈鹕圆润白身体 + 尾羽
    ctx.fillStyle = "#fffdf7";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 23, 17, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 翘尾羽
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.lineTo(-34, -10);
    ctx.lineTo(-27, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 优雅弯曲的脖子 + 头
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.quadraticCurveTo(18, -24, 15, -36);
    ctx.arc(15, -40, 12, 0.2, Math.PI * 1.9);
    ctx.quadraticCurveTo(4, -26, -2, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 头顶呆毛
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(12, -51);
    ctx.quadraticCurveTo(4, -59, -1, -54);
    ctx.moveTo(16, -51);
    ctx.quadraticCurveTo(11, -61, 6, -58);
    ctx.stroke();

    // 标志性超长鹈鹕大嘴 + 弹力大喉囊！
    const jawAngle = pelican.beakOpen * 0.34;
    const pouchBulge = 13 + pelican.pouchFull * 13 + pelican.beakOpen * 5;

    ctx.save();
    ctx.translate(23, -41);

    // 下嘴 + 鼓鼓喉囊
    ctx.save();
    ctx.rotate(jawAngle);
    ctx.fillStyle = "#ff9f1c";
    ctx.strokeStyle = "#9a3412";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(36, 2);
    ctx.quadraticCurveTo(26, pouchBulge + 4, 8, pouchBulge);
    ctx.quadraticCurveTo(-2, pouchBulge - 4, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 上嘴（带微勾嘴尖）
    ctx.save();
    ctx.rotate(-jawAngle * 0.5);
    ctx.fillStyle = "#ffb703";
    ctx.strokeStyle = "#9a3412";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-1, -4);
    ctx.lineTo(38, -1);
    ctx.quadraticCurveTo(41, 1, 36, 4);
    ctx.lineTo(-1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 眼睛 / 涡轮帅气墨镜
    if (isTurbo) {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(13, -46, 13, 7, 3);
      ctx.fill();
      ctx.strokeStyle = "#38f2ff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(19, -43, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(20, -44, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 翅膀（平时前伸扶车把，起跳/滑翔时大幅张开拍打！）
    ctx.save();
    if (pelican.wingFlap > 0.05) {
      const flapY = Math.sin(time * 28) * 18 * pelican.wingFlap;
      ctx.translate(-2, -6);
      ctx.rotate(-0.6 - pelican.wingFlap * 0.55);
      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-6, -12 + flapY * 0.35, 24, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // 翅膀扶着车把！
      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(16, -8, 28, -4);
      ctx.quadraticCurveTo(14, 7, -4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore(); // end pelican body

    // 近侧蹬车腿 + 橙色蹼脚（紧跟脚踏板圆周运动！）
    const p1x = crankX + Math.cos(pelican.pedalAngle) * 12;
    const p1y = crankY + Math.sin(pelican.pedalAngle) * 12;
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(seatX + 4, seatY + 2);
    ctx.lineTo((seatX + p1x) * 0.5 + 10, (seatY + p1y) * 0.5 - 3);
    ctx.lineTo(p1x, p1y);
    ctx.stroke();

    // 蹼脚 + 踏板
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.ellipse(p1x + 4, p1y + 1, 8, 3.8, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 牙盘圆心
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(crankX, crankY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawEffects() {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pop of popups) {
      const a = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(17 * pop.scale)}px -apple-system, "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    update(dt);

    ctx.save();
    if (shake > 0) {
      const mag = shake * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawSkyAndOcean();
    drawRamps();
    drawFishes();
    drawObstacles();
    drawPelicanOnBike();
    drawEffects();
    ctx.restore();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
