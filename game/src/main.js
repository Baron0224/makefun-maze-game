// Boot and the one loop: fixed-step play, HUD numbers that count the run
// (time, steps, map filled, keys, chalk, waystars), overlays for title,
// pause and the Dawn Gate, and ?shot= scenes for screenshots.

import { BEST_KEY, CELL, LEVELS } from './config.js';
import {
  createWorld, levelGrade, levelTime, mapFraction,
  EVENT_BRAZIER, EVENT_BUMP, EVENT_CHALK, EVENT_DEADEND, EVENT_FLARE, EVENT_GATE,
  EVENT_KEY, EVENT_SNARE, EVENT_STAR, EVENT_WARDEN, EVENT_WIN,
} from './world.js';
import { cameraFor, drawMain, drawMinimap } from './render.js';
import { ACTION_CHALK, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import {
  isMuted, setMuted, soundBrazier, soundBump, soundChalk, soundDeadEnd, soundGate,
  soundKey, soundSnare, soundStar, soundWarden, soundWin,
} from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = params.get('seed') || `EMBER-${Math.floor(Math.random() * 900 + 100)}`;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const minimapCtx = minimap.getContext('2d');
const el = (id) => document.getElementById(id);
const overlay = el('overlay');
const overlayTitle = el('overlay-title');
const overlayBody = el('overlay-body');
const overlayButton = el('overlay-button');

const world = createWorld(seed);
let screen = 'title'; // title | play | paused | finish | complete
let lastStepCount = 0;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
}

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best time then lasts this visit only.
  }
}

function showOverlay(title, bodyHtml, buttonText) {
  overlayTitle.textContent = title;
  overlayBody.innerHTML = bodyHtml;
  overlayButton.textContent = buttonText;
  overlay.hidden = false;
}

function hideOverlay() {
  overlay.hidden = true;
}

function titleOverlay() {
  const best = readBest();
  showOverlay(
    'EMBERWAY',
    `<p>Five descents. One lantern. A map that only exists where you have walked.</p>
     <p>Reach each <b>Dawn Gate</b>. Brass keys open shortcut gates, chalk marks your
     turns, braziers burn seconds off the clock — and wardens and thorn snares
     punish the wrong turn.</p>
     <p class="controls">WASD / arrows — walk &nbsp;·&nbsp; click a corridor — walk there<br>
     Space — chalk mark &nbsp;·&nbsp; P — pause &nbsp;·&nbsp; R — restart descent &nbsp;·&nbsp; M — mute</p>
     <p>Seed <b>${seed}</b>${best > 0 ? ` · Best full run ${formatTime(best)}` : ''}</p>`,
    'Begin the descent',
  );
}

function finishOverlay() {
  const state = world.state;
  const last = state.levelIndex >= LEVELS.length - 1;
  const grade = levelGrade(state);
  if (last) {
    const total = state.totalTime + levelTime(state);
    const best = readBest();
    if (best === 0 || total < best) saveBest(total);
    showOverlay(
      'DAWN, AT LAST',
      `<p>All five descents mapped. The cartographer\'s ledger closes:</p>
       <p class="big">Grade ${grade} · ${formatTime(total)}</p>
       <p>${state.totalSteps + state.steps} steps · ${state.totalStars + state.stars} waystars ·
       final map ${Math.round(mapFraction(state) * 100)}% drawn</p>
       <p>Run it again faster — the maze remembers nothing, but you do.</p>`,
      'New run',
    );
    screen = 'complete';
    return;
  }
  showOverlay(
    `${state.def.name} — mapped`,
    `<p class="big">Grade ${grade} · ${formatTime(levelTime(state))} <span class="muted">(par ${formatTime(state.def.par)})</span></p>
     <p>${state.steps} steps · ${state.stars}/${state.def.stars} waystars · ${state.gatesOpened} gates opened ·
     map ${Math.round(mapFraction(state) * 100)}% drawn by hand, now revealed in full</p>
     <p>Next: <b>${LEVELS[state.levelIndex + 1].name}</b> — larger, darker, better patrolled.</p>`,
    'Descend',
  );
  screen = 'finish';
}

function updateHud() {
  const state = world.state;
  el('level-name').textContent = `Descent ${state.levelIndex + 1} of ${LEVELS.length} — ${state.def.name}`;
  el('stat-time').textContent = formatTime(levelTime(state));
  el('stat-steps').textContent = String(state.steps);
  el('stat-map').textContent = state.finished ? '100%' : `${Math.round(mapFraction(state) * 100)}%`;
  el('stat-keys').textContent = String(state.keys);
  el('stat-chalk').textContent = String(state.chalk);
  el('stat-stars').textContent = `${state.stars}/${state.def.stars}`;
  el('stat-par').textContent = formatTime(state.def.par);
  el('message').textContent = state.message;
  el('seed-line').textContent = `Seed ${seed} · ${isMuted() ? 'muted (M)' : 'sound on (M)'}`;
}

function playEventSounds(events) {
  if (events & EVENT_KEY) soundKey();
  if (events & EVENT_GATE) soundGate();
  if (events & EVENT_STAR) soundStar();
  if (events & EVENT_SNARE) soundSnare();
  if (events & EVENT_WARDEN) soundWarden();
  if (events & EVENT_BRAZIER) soundBrazier();
  if (events & EVENT_DEADEND) soundDeadEnd();
  if (events & EVENT_CHALK || events & EVENT_FLARE) soundChalk();
  if (events & EVENT_BUMP) soundBump();
  if (events & EVENT_WIN) soundWin();
}

function advance() {
  if (screen === 'title') {
    screen = 'play';
    hideOverlay();
  } else if (screen === 'finish') {
    world.nextLevel();
    screen = 'play';
    hideOverlay();
  } else if (screen === 'complete') {
    world.reset();
    screen = 'play';
    hideOverlay();
  } else if (screen === 'paused') {
    screen = 'play';
    hideOverlay();
  }
}

overlayButton.addEventListener('click', advance);
el('new-run').addEventListener('click', () => {
  world.reset();
  screen = 'play';
  hideOverlay();
});
el('mute').addEventListener('click', () => setMuted(!isMuted()));

const input = createInput(canvas, (px, py, rectW, rectH) => {
  if (screen !== 'play') return;
  const cam = cameraFor(world.state);
  const cellX = Math.floor(cam.x + (px / rectW) * (canvas.width / CELL));
  const cellY = Math.floor(cam.y + (py / rectH) * (canvas.height / CELL));
  if (world.walkTo({ x: cellX, y: cellY })) {
    world.state.message = 'Walking there. Any key takes back control.';
  }
});

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) setMuted(!isMuted());
  if (actions & ACTION_CONFIRM && screen !== 'play') advance();
  if (actions & ACTION_PAUSE) {
    if (screen === 'play') {
      screen = 'paused';
      showOverlay('Paused', '<p>The lantern holds its breath. The clock is stopped.</p>', 'Resume');
    } else if (screen === 'paused') advance();
  }
  if (actions & ACTION_RESTART && (screen === 'play' || screen === 'paused')) {
    const keep = {
      chalk: world.state.chalk,
      totalTime: world.state.totalTime,
      totalSteps: world.state.totalSteps,
      totalStars: world.state.totalStars,
    };
    const level = world.state.levelIndex;
    world.reset();
    for (let i = 0; i < level; i += 1) world.nextLevel();
    world.state.chalk = keep.chalk;
    world.state.totalTime = keep.totalTime;
    world.state.totalSteps = keep.totalSteps;
    world.state.totalStars = keep.totalStars;
    world.state.message = 'Descent restarted. The map is blank again.';
    screen = 'play';
    hideOverlay();
  }
  if (actions & ACTION_CHALK && screen === 'play') {
    if (world.dropChalk()) soundChalk();
    else world.state.message = world.state.chalk <= 0 ? 'No chalk left. Find a chalk pile.' : 'Already marked here.';
  }
}

function draw(now) {
  drawMain(ctx, world.state, now);
  drawMinimap(minimapCtx, world.state, now, minimap.width, minimap.height);
  updateHud();
}

if (shot) {
  const staged = stageShot(shot, world);
  if (staged === 'title') {
    screen = 'title';
    titleOverlay();
  } else if (staged === 'finish') {
    finishOverlay();
  } else {
    screen = 'play';
    hideOverlay();
  }
  let painted = 0;
  const paint = () => {
    draw(1200);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  titleOverlay();
  let accumulator = 0;
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'play') {
      while (accumulator >= STEP && screen === 'play') {
        const events = world.step(STEP, input.direction());
        playEventSounds(events);
        if (world.state.steps !== lastStepCount) {
          lastStepCount = world.state.steps;
          if (world.state.steps % 2 === 0) soundStep();
        }
        if (events & EVENT_WIN) finishOverlay();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    draw(now);
  };
  requestAnimationFrame(frame);
}
