/*
 * Platform shell for the LittleJS platformer example.
 *
 * Why this file exists: the game files beside it (game*.js, tiles, level data) are Frank Force's LittleJS
 * `examples/platformer` at v1.31.0, kept as the engine ships them so the credits and the MIT licence stay
 * true and an engine update is a straight file copy. Everything the platform needs lives here instead:
 *
 *   - the best score, kept per person in host.kv (private scope). No portal table, no localStorage.
 *   - an agent command surface (getState, setPaused), declared in index.html's robutler:widget meta.
 *   - the about panel.
 *
 * The bridge is untrusted in both directions (apps run in user space, and a command arrives from whoever
 * drives the frame), so every handler validates its arguments as hostile input and returns plain data.
 * The app makes no network calls: the engine loads only this bundle's own files, and the engine's
 * Newgrounds and Box2D paths are never called by the game (the sandbox CSP would refuse them anyway).
 *
 * Without the host (the file opened on its own, or the static local server) the game still runs and the
 * best score simply lives for the session.
 */

import * as LJS from './vendor/littlejs/littlejs.esm.min.js';
import * as Game from './game.js';

const BEST_KEY = 'best';
const MAX_SCORE = 1e9; // a stored value above this is not a score this game can produce

const host = typeof window !== 'undefined' ? window.host : undefined;
const bestEl = document.getElementById('best');
const aboutBtn = document.getElementById('about');
const creditsEl = document.getElementById('credits');
const verEl = document.getElementById('ver');

let best = 0;
let hostReady = false;
let saving = false;

function toScore(v) {
  // A stored or incoming value is hostile until proven a small non-negative integer.
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_SCORE ? Math.floor(v) : 0;
}

function showBest() { bestEl.textContent = String(best); }

function currentScore() { return toScore(Game.score); }

async function saveBest() {
  if (!hostReady || saving) return;
  saving = true;
  try {
    await host.kv.set(BEST_KEY, best, { scope: 'private' });
    // events are optional: a bus that refuses the event must not surface as an unhandled rejection
    if (typeof host.emit === 'function') Promise.resolve(host.emit({ type: 'best.improved', best })).catch(() => {});
  } catch (_) {
    /* a refused write leaves the session best on screen; the next improvement retries */
  } finally {
    saving = false;
  }
}

// Score is a live ES module binding in game.js; sample it rather than patching the game's code.
setInterval(() => {
  const s = currentScore();
  if (s > best) {
    best = s;
    showBest();
    saveBest();
  }
}, 500);

aboutBtn.addEventListener('click', () => {
  const on = !creditsEl.classList.contains('on');
  creditsEl.classList.toggle('on', on);
  aboutBtn.setAttribute('aria-expanded', String(on));
});
verEl.textContent = typeof LJS.engineVersion === 'string' ? LJS.engineVersion : '';

async function connectHost() {
  if (!host || typeof host.ready !== 'function') return;
  try { await host.ready(); } catch (_) { return; }
  hostReady = !!(host.kv && typeof host.kv.get === 'function');

  if (hostReady) {
    try {
      const stored = toScore(await host.kv.get(BEST_KEY, { scope: 'private' }));
      if (stored > best) { best = stored; showBest(); }
    } catch (_) { /* no stored best yet, or the store is unavailable here */ }
  }

  if (host.commands && typeof host.commands.handle === 'function') {
    host.commands.handle('getState', () => ({
      score: currentScore(),
      deaths: toScore(Game.deaths),
      best,
      paused: !!LJS.paused,
      engine: typeof LJS.engineVersion === 'string' ? LJS.engineVersion : '',
    }));

    host.commands.handle('setPaused', (args) => {
      const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
      if (typeof a.paused !== 'boolean') return { ok: false, error: 'paused must be true or false' };
      LJS.setPaused(a.paused);
      return { ok: true, paused: !!LJS.paused };
    });
  }
}

showBest();
connectHost();
