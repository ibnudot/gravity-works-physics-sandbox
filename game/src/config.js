// config.js — Gravity Works: constants and the ?shot= deterministic scenes.
// Shot scenes let the maker take honest screenshots of the real game:
//   ?shot=start     title + free-play playground
//   ?shot=play      bridge challenge mid-attempt, ball rolling, wheel spinning
//   ?shot=collapse  tower mid-collapse, crates tumbling
//   ?shot=end       ball resting in the goal cup, bridge complete
// A shot scene auto-runs the physics for a fixed number of steps, then
// freezes on the frame — the same seed always gives the same picture.

'use strict';

const Config = (() => {
  const SHOTS = {
    start: { scene: 'start', steps: 90 },
    play: { scene: 'play', steps: 90 },
    collapse: { scene: 'collapse', steps: 70 },
    end: { scene: 'end', steps: 120 },
  };

  function parseQuery() {
    const q = new URLSearchParams(window.location.search);
    return { shot: q.get('shot'), seed: Number(q.get('seed') || 1) };
  }

  // Deterministic pseudo-random for shot scenes (mulberry32).
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  return { SHOTS, parseQuery, seededRandom };
})();
