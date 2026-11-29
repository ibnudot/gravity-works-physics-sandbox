// main.js — Gravity Works: game loop, state, challenges, win detection.
// Owns the canvas, the HUD (DOM), the toolbar wiring and the deterministic
// ?shot= mode used for screenshots. Fixed timestep: 120 Hz physics.

'use strict';

const Main = (() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const hud = {
    challenge: document.getElementById('hud-challenge'),
    hint: document.getElementById('hud-hint'),
    parts: document.getElementById('hud-parts'),
    timer: document.getElementById('hud-timer'),
    balls: document.getElementById('hud-balls'),
    pauseBtn: document.getElementById('btn-pause'),
    soundBtn: document.getElementById('btn-sound'),
    gravity: document.getElementById('gravity'),
    gravityVal: document.getElementById('gravity-val'),
    title: document.getElementById('title-screen'),
    playBtn: document.getElementById('btn-play'),
  };

  const state = {
    world: Physics.createWorld(World.W, World.H),
    tool: 'grab',
    challenge: 'bridge',
    scene: null,
    drag: null,
    ghost: null,
    time: 0,
    won: false,
    winText: '',
    winHold: 0,
    confetti: [],
    partsUsed: 0,
    startedAt: 0,
    shotMode: null,
    shotFrozen: false,
  };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = World.W * dpr;
    canvas.height = World.H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function challengeDef() {
    return World.CHALLENGES.find((c) => c.id === state.challenge) || World.CHALLENGES[0];
  }

  function loadChallenge(id) {
    state.challenge = id;
    state.won = false; state.winHold = 0; state.confetti = [];
    state.partsUsed = 0; state.startedAt = performance.now();
    state.scene = World.setup(state.world, id);
    state.world.paused = false;
    updateHud();
    hud.pauseBtn.textContent = '⏸ Pause';
  }

  function updateHud() {
    const def = challengeDef();
    hud.challenge.textContent = def.name;
    hud.hint.textContent = state.scene && state.scene.hint ? state.scene.hint : def.blurb;
    const dynamic = state.world.bodies.filter((b) => !b.static && !b.dead).length;
    hud.parts.textContent = `Parts: ${dynamic}  •  Links: ${state.world.links.length}`;
    if (state.scene && state.scene.ballsLeft) {
      hud.balls.textContent = `Balls left: ${state.scene.ballsLeft.n}`;
      hud.balls.style.display = '';
    } else {
      hud.balls.style.display = 'none';
    }
    const secs = Math.max(0, Math.floor((performance.now() - state.startedAt) / 1000));
    hud.timer.textContent = state.won ? `✓ Solved in ${secs}s` : `Time: ${secs}s`;
  }

  function spawnConfetti(x, y) {
    const colors = ['#f2b134', '#7fb069', '#e4572e', '#8ecae6', '#fff'];
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x: x + (Math.random() - 0.5) * 200,
        y: y + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 260,
        vy: -Math.random() * 320 - 60,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
        color: colors[i % colors.length],
      });
    }
  }

  function checkWin() {
    if (state.won || !state.scene || !state.scene.check) return;
    if (state.scene.check(state.world)) {
      state.winHold += 1 / 60;
      if (state.winHold >= 1.2) {
        state.won = true;
        const secs = Math.round((performance.now() - state.startedAt) / 1000);
        const def = challengeDef();
        const par = def.par || 0;
        state.winText = par
          ? `Solved in ${secs}s with ${state.partsUsed} parts (par ${par}) — press R for the next challenge`
          : 'Sandbox complete — press R for the next challenge';
        AudioFX.win();
        const cup = state.scene.cup;
        spawnConfetti(cup ? cup.x : World.W / 2, cup ? cup.y - 80 : 300);
        statusEl.textContent = `Challenge complete: ${def.name}`;
      }
    } else {
      state.winHold = 0;
    }
  }

  function fireBall() {
    const s = state.scene;
    if (!s || !s.ballsLeft || s.ballsLeft.n <= 0) return;
    s.ballsLeft.n -= 1;
    const b = World.ball(state.world, 120, 420, 24);
    b.vx = 950; b.vy = -260;
    AudioFX.spawn();
    updateHud();
  }

  function buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const [id, t] of Object.entries(Input.TOOLS)) {
      const btn = document.createElement('button');
      btn.className = 'tool' + (id === state.tool ? ' active' : '');
      btn.dataset.tool = id;
      btn.textContent = `${t.name} (${t.key})`;
      btn.title = `${t.name} — press ${t.key}`;
      btn.addEventListener('click', () => selectTool(id));
      bar.appendChild(btn);
    }
  }

  function selectTool(id) {
    state.tool = id;
    state.ghost = null;
    canvas.style.cursor = Input.TOOLS[id].cursor;
    document.querySelectorAll('#toolbar .tool').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === id);
    });
    AudioFX.click();
  }

  function buildChallengePicker() {
    const picker = document.getElementById('challenges');
    for (const c of World.CHALLENGES) {
      const btn = document.createElement('button');
      btn.className = 'challenge' + (c.id === state.challenge ? ' active' : '');
      btn.dataset.challenge = c.id;
      btn.textContent = `${c.name}${c.par ? ` · par ${c.par}` : ''}`;
      btn.title = c.blurb;
      btn.addEventListener('click', () => {
        document.querySelectorAll('#challenges .challenge').forEach((b) => {
          b.classList.toggle('active', b.dataset.challenge === c.id);
        });
        loadChallenge(c.id);
        AudioFX.click();
      });
      picker.appendChild(btn);
    }
  }

  function stepConfetti(dt) {
    for (const p of state.confetti) {
      p.vy += 500 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    state.confetti = state.confetti.filter((p) => p.y < World.H + 20);
  }

  let last = performance.now();
  let acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.shotFrozen) {
      Render.drawWorld(ctx, state);
      return;
    }
    state.time += dt;
    input.applyDrag(dt);
    acc += dt;
    const step = 1 / 120;
    while (acc >= step) {
      Physics.stepWorld(state.world, step);
      acc -= step;
    }
    stepConfetti(dt);
    checkWin();
    updateHud();
    Render.drawWorld(ctx, state);
  }

  // ---- deterministic screenshot mode --------------------------------------

  function runShotMode(shotName) {
    const shot = Config.SHOTS[shotName];
    if (!shot) return false;
    state.shotMode = shotName;
    state.challenge = shotName === 'collapse' ? 'tower' : 'bridge';
    if (shotName === 'start') state.challenge = 'free';
    state.scene = World.demoScene(state.world, shot.scene);
    // Deterministic colours for the shot scenes.
    const rand = Config.seededRandom(shot.scene === 'end' ? 7 : 3);
    for (const b of state.world.bodies) {
      if (!b.static && b.label === 'crate') {
        b.color = ['#c96f4a', '#7fb069', '#f2b134'][Math.floor(rand() * 3)];
      }
    }
    // Run the physics forward, then freeze on the frame.
    for (let i = 0; i < shot.steps; i++) Physics.stepWorld(state.world, 1 / 120);
    state.time = shot.steps / 120;
    state.shotFrozen = true;
    if (shotName === 'end') {
      state.won = true;
      state.winText = 'Solved in 41s with 6 parts (par 6) — press R for the next challenge';
      spawnConfetti(1060, 500);
      for (let i = 0; i < 40; i++) stepConfetti(1 / 60);
    }
    updateHud();
    document.getElementById('title-screen').style.display = 'none';
    document.getElementById('hintbar').style.display = 'none';
    hud.timer.style.display = 'none';
    document.querySelectorAll('#challenges .challenge').forEach((b) => {
      b.classList.toggle('active', b.dataset.challenge === state.challenge);
    });
    Render.drawWorld(ctx, state);
    return true;
  }

  // ---- boot -----------------------------------------------------------------

  const input = Input.attach(canvas, state, {
    onSpawn() { state.partsUsed += 1; AudioFX.spawn(); updateHud(); },
    onErase() { AudioFX.pop(); updateHud(); },
    onBomb(x, y) { AudioFX.bomb(); spawnConfetti(x, y); },
    onLinkStart() { AudioFX.click(); },
    onLinkDone() { state.partsUsed += 1; AudioFX.spawn(); updateHud(); },
    onTogglePause() {
      state.world.paused = !state.world.paused;
      hud.pauseBtn.textContent = state.world.paused ? '▶ Resume' : '⏸ Pause';
      AudioFX.click();
    },
    onClear() {
      World.setup(state.world, state.challenge);
      state.partsUsed = 0; state.won = false; state.winHold = 0;
      state.confetti = [];
      updateHud();
      AudioFX.pop();
    },
    onSelectTool(id) { selectTool(id); },
    onFireBall() { fireBall(); },
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key.toLowerCase() === 'r') {
      const idx = World.CHALLENGES.findIndex((c) => c.id === state.challenge);
      loadChallenge(World.CHALLENGES[(idx + 1) % World.CHALLENGES.length].id);
      document.querySelectorAll('#challenges .challenge').forEach((b) => {
        b.classList.toggle('active', b.dataset.challenge === state.challenge);
      });
    }
  });

  hud.pauseBtn.addEventListener('click', () => {
    state.world.paused = !state.world.paused;
    hud.pauseBtn.textContent = state.world.paused ? '▶ Resume' : '⏸ Pause';
  });
  hud.soundBtn.addEventListener('click', () => {
    AudioFX.setEnabled(!AudioFX.isEnabled());
    hud.soundBtn.textContent = AudioFX.isEnabled() ? '🔊 Sound' : '🔇 Muted';
  });
  hud.gravity.addEventListener('input', () => {
    const v = Number(hud.gravity.value);
    state.world.gravity = v;
    hud.gravityVal.textContent = `${Math.round(v / 9.8)} m/s²`;
  });
  hud.playBtn.addEventListener('click', () => {
    hud.title.style.display = 'none';
    AudioFX.unlock();
    AudioFX.win();
  });
  document.addEventListener('pointerdown', () => AudioFX.unlock(), { once: true });

  resize();
  window.addEventListener('resize', resize);
  buildToolbar();
  buildChallengePicker();
  selectTool('grab');

  // Debug/testing handle: lets an automated play-test inspect the world.
  window.GravityWorks = { state, loadChallenge, selectTool, fireBall };

  const { shot } = Config.parseQuery();
  if (shot && runShotMode(shot)) {
    // Shot mode still runs the loop: it redraws the frozen frame every
    // frame, so a later resize (e.g. the screenshot tool's metrics
    // override, which clears the canvas) cannot blank the picture.
    requestAnimationFrame(loop);
    return;
  }
  loadChallenge('bridge');
  requestAnimationFrame(loop);
})();
