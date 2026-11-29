// input.js — Gravity Works: mouse + keyboard tools.
// Tools: grab, ball, box, plank, wheel, rope, spring, pin, bomb, erase.
// The rope tool remembers its first click and links the second body it hits.
// Dragging with the grab tool applies a spring force toward the cursor.

'use strict';

const Input = (() => {
  const TOOLS = {
    grab: { name: 'Grab', key: '1', cursor: 'grab' },
    ball: { name: 'Ball', key: '2', cursor: 'crosshair' },
    box: { name: 'Box', key: '3', cursor: 'crosshair' },
    plank: { name: 'Plank', key: '4', cursor: 'crosshair' },
    wheel: { name: 'Wheel', key: '5', cursor: 'crosshair' },
    rope: { name: 'Rope', key: '6', cursor: 'crosshair' },
    spring: { name: 'Spring', key: '7', cursor: 'crosshair' },
    pin: { name: 'Pin', key: '8', cursor: 'crosshair' },
    bomb: { name: 'Bomb', key: '9', cursor: 'crosshair' },
    erase: { name: 'Erase', key: '0', cursor: 'not-allowed' },
  };

  function bodyAt(world, x, y) {
    // Topmost dynamic body under the point (search in reverse draw order).
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      const b = world.bodies[i];
      if (b.dead || b.static) continue;
      if (b.kind === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.radius + 4) return b;
      } else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  function spawnForTool(state, tool, x, y) {
    const world = state.world;
    const colors = ['#f2b134', '#7fb069', '#c96f4a', '#5b8c5a', '#e4572e'];
    const pick = colors[Math.floor(Math.random() * colors.length)];
    switch (tool) {
      case 'ball': {
        const r = 14 + Math.random() * 18;
        return world.addBody(Physics.makeCircle(x, y, r, { color: pick, restitution: 0.5 }));
      }
      case 'box':
        return world.addBody(Physics.makeBox(x, y, 54, 54, { color: pick }));
      case 'plank':
        return world.addBody(Physics.makeBox(x, y, 130, 14, { color: '#b08954', label: 'plank', friction: 0.7 }));
      case 'wheel': {
        const w = Physics.makeCircle(x, y, 30, { color: '#5b8c5a', motor: 7, friction: 0.9 });
        return world.addBody(w);
      }
      default: return null;
    }
  }

  function attach(canvas, state, hooks) {
    let mouse = { x: 0, y: 0, down: false };
    let ropeStart = null;

    function toWorld(ev) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left) * (World.W / r.width),
        y: (ev.clientY - r.top) * (World.H / r.height),
      };
    }

    function ghostFor(tool, x, y) {
      if (tool === 'ball') return { kind: 'circle', x, y, radius: 22, color: '#f2b134' };
      if (tool === 'box') return { kind: 'box', x, y, w: 54, h: 54, color: '#7fb069' };
      if (tool === 'plank') return { kind: 'box', x, y, w: 130, h: 14, angle: 0, color: '#b08954' };
      if (tool === 'wheel') return { kind: 'circle', x, y, radius: 30, color: '#5b8c5a' };
      return null;
    }

    canvas.addEventListener('mousemove', (ev) => {
      const p = toWorld(ev);
      mouse.x = p.x; mouse.y = p.y;
      state.ghost = state.tool === 'grab' ? null : ghostFor(state.tool, p.x, p.y);
      if (state.drag && state.drag.body) {
        state.drag.x = p.x; state.drag.y = p.y;
      }
    });

    canvas.addEventListener('mousedown', (ev) => {
      const p = toWorld(ev);
      mouse.down = true;
      const tool = state.tool;
      if (tool === 'grab') {
        const b = bodyAt(state.world, p.x, p.y);
        if (b) state.drag = { body: b, x: p.x, y: p.y };
        return;
      }
      if (tool === 'erase') {
        const b = bodyAt(state.world, p.x, p.y);
        if (b) { state.world.removeBody(b); hooks.onErase(); }
        return;
      }
      if (tool === 'bomb') {
        Physics.explode(state.world, p.x, p.y, 190, 950);
        hooks.onBomb(p.x, p.y);
        return;
      }
      if (tool === 'rope' || tool === 'spring') {
        const b = bodyAt(state.world, p.x, p.y);
        if (!b) return;
        if (!ropeStart) { ropeStart = b; hooks.onLinkStart(b); return; }
        if (ropeStart === b) { ropeStart = null; return; }
        state.world.addLink(Physics.makeLink(ropeStart, b, tool, { color: tool === 'rope' ? '#e8e3d3' : '#8ecae6' }));
        hooks.onLinkDone();
        ropeStart = null;
        return;
      }
      if (tool === 'pin') {
        const b = bodyAt(state.world, p.x, p.y);
        if (b) {
          state.world.addLink(Physics.makePin(b, p.x, p.y));
          hooks.onLinkDone();
        }
        return;
      }
      const made = spawnForTool(state, tool, p.x, p.y);
      if (made) hooks.onSpawn(made);
    });

    window.addEventListener('mouseup', () => {
      mouse.down = false;
      state.drag = null;
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === ' ') { ev.preventDefault(); hooks.onTogglePause(); return; }
      if (ev.key === 'Escape') { state.drag = null; ropeStart = null; state.ghost = null; return; }
      if (ev.key.toLowerCase() === 'c') { hooks.onClear(); return; }
      if (ev.key.toLowerCase() === 'b' && state.challenge === 'knockdown') { hooks.onFireBall(); return; }
      for (const [id, t] of Object.entries(TOOLS)) {
        if (ev.key === t.key) { hooks.onSelectTool(id); return; }
      }
    });

    // Grab spring: each frame, pull the dragged body toward the cursor.
    function applyDrag(dt) {
      const d = state.drag;
      if (!d || !d.body || d.body.dead) return;
      const b = d.body;
      const k = 60, damp = 8;
      const fx = (d.x - b.x) * k - b.vx * damp;
      const fy = (d.y - b.y) * k - b.vy * damp;
      b.vx += fx * dt * b.invMass * 60;
      b.vy += fy * dt * b.invMass * 60;
    }

    return { applyDrag, clearRopeStart() { ropeStart = null; } };
  }

  return { TOOLS, attach, bodyAt, spawnForTool };
})();
