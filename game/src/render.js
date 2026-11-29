// render.js — Gravity Works: everything drawn on the canvas.
// Warm workshop look: deep slate sky, paper grid, wooden planks, steel ball.
// Draws bodies, ropes/springs/pins, the challenge goal markers, the drag
// preview ghost, and the win banner. The toolbar and HUD are DOM (index.html).

'use strict';

const Render = (() => {
  const SKY_TOP = '#20242e', SKY_BOT = '#2e3442', GRID = 'rgba(255,255,255,0.045)';

  function drawBackground(ctx, w, h, time) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, SKY_TOP); g.addColorStop(1, SKY_BOT);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // faint blueprint grid
    ctx.strokeStyle = GRID; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += 40) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    // drifting dust motes
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 24; i++) {
      const x = (i * 173.3 + time * 12) % w;
      const y = (i * 97.7) % h;
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBody(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = b.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    if (b.kind === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // hub + spoke so spin is visible
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.radius * 0.9, 0); ctx.stroke();
      if (b.motor) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('M', 0, 1);
      }
    } else {
      const hw = b.w / 2, hh = b.h / 2;
      ctx.beginPath(); ctx.roundRect(-hw, -hh, b.w, b.h, 4); ctx.fill(); ctx.stroke();
      if (b.label === 'plank') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.moveTo(-hw + 8, 0); ctx.lineTo(hw - 8, 0); ctx.stroke();
        ctx.beginPath();
        ctx.arc(-hw + 10, 0, 2, 0, Math.PI * 2);
        ctx.arc(hw - 10, 0, 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      }
      if (b.label === 'crate') {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh);
        ctx.moveTo(hw, -hh); ctx.lineTo(-hw, hh);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawLink(ctx, link) {
    if (link.dead) return;
    const { a, b } = link;
    ctx.save();
    if (link.kind === 'rope') {
      ctx.strokeStyle = link.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (link.kind === 'spring') {
      ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 3;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const coils = 7;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? 1 : -1) * 8;
        ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      ctx.lineTo(b.x, b.y); ctx.stroke();
    } else { // pin
      ctx.strokeStyle = link.color; ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e8e3d3';
      ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.stroke();
    }
    ctx.restore();
  }

  function drawGoal(ctx, state) {
    const ch = state.challenge;
    if (ch === 'tower' && state.scene && state.scene.lineY != null) {
      ctx.save();
      ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(60, state.scene.lineY); ctx.lineTo(1220, state.scene.lineY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e4572e'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('REACH THIS LINE', 170, state.scene.lineY - 10);
      ctx.restore();
    }
    if (ch === 'bridge' && state.scene && state.scene.cup) {
      const cup = state.scene.cup;
      ctx.save();
      // flag pole + waving flag above the cup
      const wave = Math.sin(state.time * 4) * 4;
      ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cup.x + 60, cup.y - 60); ctx.lineTo(cup.x + 60, cup.y - 130); ctx.stroke();
      ctx.fillStyle = '#f2b134';
      ctx.beginPath();
      ctx.moveTo(cup.x + 60, cup.y - 130);
      ctx.lineTo(cup.x + 96, cup.y - 118 + wave);
      ctx.lineTo(cup.x + 60, cup.y - 104);
      ctx.closePath(); ctx.fill();
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('GOAL', cup.x, cup.y - 142);
      ctx.restore();
    }
    if (ch === 'knockdown' && state.scene && state.scene.targets) {
      ctx.save();
      ctx.fillStyle = 'rgba(228,87,46,0.9)'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      for (const t of state.scene.targets) {
        if (!t.dead && t.y < 700) {
          ctx.beginPath(); ctx.arc(t.x, t.y - t.h / 2 - 16, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText('!', t.x, t.y - t.h / 2 - 11);
          ctx.fillStyle = 'rgba(228,87,46,0.9)';
        }
      }
      ctx.restore();
    }
  }

  function drawGhost(ctx, ghost) {
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ghost.color;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    if (ghost.kind === 'circle') {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.translate(ghost.x, ghost.y); ctx.rotate(ghost.angle || 0);
      ctx.beginPath(); ctx.roundRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h, 4); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawDragLine(ctx, drag) {
    if (!drag || !drag.body) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(drag.body.x, drag.body.y); ctx.lineTo(drag.x, drag.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(drag.x, drag.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawWinBanner(ctx, w, h, text, sub) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,0.72)';
    ctx.fillRect(0, h / 2 - 86, w, 172);
    ctx.fillStyle = '#f2b134'; ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 - 28);
    ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
    ctx.fillText(sub, w / 2, h / 2 + 34);
    ctx.restore();
  }

  function drawConfetti(ctx, pieces) {
    ctx.save();
    for (const p of pieces) {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.restore();
  }

  function drawWorld(ctx, state) {
    const { world, time } = state;
    drawBackground(ctx, World.W, World.H, time);
    drawGoal(ctx, state);
    for (const l of world.links) drawLink(ctx, l);
    for (const b of world.bodies) {
      if (!b.dead) drawBody(ctx, b);
    }
    drawGhost(ctx, state.ghost);
    drawDragLine(ctx, state.drag);
    if (state.confetti.length) drawConfetti(ctx, state.confetti);
    if (state.won) drawWinBanner(ctx, World.W, World.H, 'GOAL!', state.winText);
  }

  return { drawWorld, drawBackground };
})();
