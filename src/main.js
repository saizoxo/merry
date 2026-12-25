import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/karla';
import './style.css';
import { gift } from './gift.js';
import { icon } from './icons.js';
import { MusicBox } from './music.js';
import { createWorld } from './world.js';
import { makePostcard } from './postcard.js';
import { swipeDirection } from './swipe.js';
import { makeFilm } from './film.js';
import songUrl from './assets/two.mp3';

const STORAGE_KEY = 'a-little-christmas:v1';
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function safely(fn) {
  try {
    fn();
  } catch {
    return;
  }
}

const canvas = $('stage');
const body = document.body;
const tag = $('tag');
const tagClose = $('tag-close');
const tagAction = $('tag-action');
const tagActionLabel = $('tag-action-label');
const tagActionIcon = $('tag-action-icon');
const tagKicker = $('tag-kicker');
const tagTitle = $('tag-title');
const tagText = $('tag-text');
const tagMark = $('tag-mark');
const hintEl = $('hint');
const hoverTip = $('hover-tip');
const toastEl = $('toast');
const garlandEl = $('garland');
const letter = $('letter');
const letterPaper = letter.querySelector('.letter__paper');
const readLetterBtn = $('read-letter');
const soundToggle = $('sound-toggle');
const shakeBtn = $('shake');
const postcardBtn = $('postcard');
const postcardLabel = $('postcard-label');
const hideAgainBtn = $('hide-again');
const openFilmBtn = $('open-film');
const filmDialog = $('film');
const filmClose = $('film-close');
const filmKicker = $('film-kicker');
const filmTitle = $('film-title');
const filmLead = $('film-lead');
const filmStatus = $('film-status');
const filmMake = $('film-make');
const filmSongOwn = $('film-song-own');
const filmSongLullaby = $('film-song-lullaby');
const filmSongOwnName = $('film-song-own-name');
const filmSongOwnSub = $('film-song-own-sub');
const filmSongLullabyName = $('film-song-lullaby-name');
const filmSongLullabySub = $('film-song-lullaby-sub');

const items = gift.items;
const itemById = new Map(items.map((item) => [item.id, item]));
const indexById = new Map(items.map((item, i) => [item.id, i]));
const ids = items.map((item) => item.id);
const trinkets = new Map();
const music = new MusicBox();
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

let state = loadState();
let world = null;
let entered = false;
let current = null;
let currentHint = null;
let hangLock = false;
let pendingFinale = false;
let reducedMotion = motionQuery.matches;
let soundOn = false;
let soundPref = true;
let soundBusy = false;
let toastTimer = 0;
let shakeTimer = 0;
let postcardBusy = false;
let postcardTimer = 0;
let hideConfirmTimer = 0;
let song = null;
let songToastAt = 0;
let filmMode = 'song';
let filmBusy = false;
let motionReady = false;
let motionAsked = false;
let lastAcc = null;
let lastMotionAt = 0;
let motionEnergy = 0;
let lastSensorShake = 0;

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { hung: [] };
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.hung) ? parsed.hung : [];
    const seen = new Set();
    const hung = [];
    list.forEach((id) => {
      if (ids.includes(id) && !seen.has(id)) {
        seen.add(id);
        hung.push(id);
      }
    });
    return { hung };
  } catch (error) {
    return { hung: [] };
  }
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ hung: state.hung }));
  } catch (error) {
    return;
  }
}

function isHung(id) {
  return state.hung.includes(id);
}

function allHung() {
  return ids.every((id) => state.hung.includes(id));
}

function nextUnhung(afterId) {
  const start = ids.indexOf(afterId);
  for (let k = 1; k <= ids.length; k += 1) {
    const id = ids[(start + k) % ids.length];
    if (!isHung(id)) return id;
  }
  return afterId;
}

function buildStatic() {
  document.title = gift.brand;
  $('brand-mark').innerHTML = icon('snowflake');
  $('enter-icon').innerHTML = icon('arrow');
  $('shake-icon').innerHTML = icon('shake');
  tagClose.innerHTML = icon('close');
  $('letter-close').innerHTML = icon('close');
  filmClose.innerHTML = icon('close');
  tagMark.innerHTML = icon('star');

  const title = $('intro-title');
  const a = document.createElement('span');
  const b = document.createElement('span');
  const c = document.createElement('em');
  a.textContent = gift.headline[0];
  b.textContent = gift.headline[1];
  c.textContent = gift.headlineEm;
  title.replaceChildren(a, b, c);

  $('intro-sub').textContent = gift.intro;
  $('enter-label').textContent = gift.enter;
  $('guide').textContent = gift.guide;
  $('letter-kicker').textContent = gift.letterKicker;

  const letterTitle = $('letter-title');
  const em = document.createElement('em');
  em.textContent = gift.letterTitleEm;
  letterTitle.replaceChildren(document.createTextNode(gift.letterTitleTop), document.createElement('br'), em);

  const letterBody = $('letter-body');
  const paragraphs = gift.letter.map((text) => {
    const p = document.createElement('p');
    p.textContent = text;
    return p;
  });
  letterBody.replaceChildren(...paragraphs);
  $('letter-sign').textContent = gift.promise;
  $('letter-ps').textContent = gift.signoff;
  postcardLabel.textContent = 'Save the postcard';
  $('postcard-icon').innerHTML = icon('save');
}

function buildAmbientSnow() {
  const svg = $('ambient-snow');
  const ns = 'http://www.w3.org/2000/svg';
  const count = window.innerWidth <= 720 ? 18 : 28;
  for (let i = 0; i < count; i += 1) {
    const c = document.createElementNS(ns, 'circle');
    const r = 0.9 + Math.random() * 2.1;
    const dur = 18 + Math.random() * 22;
    c.setAttribute('cx', String(Math.random() * 1440));
    c.setAttribute('cy', String(Math.random() * 900));
    c.setAttribute('r', r.toFixed(2));
    c.style.setProperty('--o', (0.12 + Math.random() * 0.4).toFixed(2));
    c.style.setProperty('--dur', `${dur.toFixed(1)}s`);
    c.style.setProperty('--delay', `${(-Math.random() * dur).toFixed(1)}s`);
    c.style.setProperty('--drift', `${((Math.random() * 2 - 1) * 80).toFixed(0)}px`);
    c.style.setProperty('--fall', `${(980 + Math.random() * 280).toFixed(0)}px`);
    svg.appendChild(c);
  }
}

function buildGarland() {
  items.forEach((item, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'trinket';
    btn.dataset.id = item.id;
    btn.style.setProperty('--trinket', item.color);
    const disc = document.createElement('span');
    disc.className = 'trinket__disc';
    disc.setAttribute('aria-hidden', 'true');
    disc.innerHTML = icon(item.id);
    btn.appendChild(disc);
    btn.addEventListener('click', () => onTrinket(item.id));
    garlandEl.appendChild(btn);
    trinkets.set(item.id, btn);
  });
  updateGarland();
}

function updateGarland(animateId = null) {
  items.forEach((item, i) => {
    const btn = trinkets.get(item.id);
    if (!btn) return;
    const found = isHung(item.id);
    btn.classList.toggle('is-found', found);
    btn.setAttribute(
      'aria-label',
      found
        ? `${item.titleCap}, wish ${i + 1} of seven, on the tree. Open to read it again.`
        : `Wish ${i + 1} of seven, ${item.title}. Not on the tree yet. Show a hint.`
    );
    if (animateId === item.id) {
      btn.classList.remove('is-new');
      void btn.offsetWidth;
      btn.classList.add('is-new');
      window.setTimeout(() => btn.classList.remove('is-new'), 800);
    }
  });
}

function updateCompletionUi() {
  const complete = allHung();
  body.classList.toggle('is-complete', complete);
  $('guide').textContent = complete ? 'All seven wishes are on our tree now. Stay as long as you like, gudiya.' : gift.guide;
  hideAgainBtn.hidden = state.hung.length === 0;
  openFilmBtn.hidden = state.hung.length === 0;
}

function resetHideConfirm() {
  window.clearTimeout(hideConfirmTimer);
  hideConfirmTimer = 0;
  hideAgainBtn.classList.remove('is-confirming');
  hideAgainBtn.textContent = 'Hide again';
}

function hideGiftsAgain() {
  if (hangLock || pendingFinale || letter.open || !state.hung.length) return;
  if (!hideAgainBtn.classList.contains('is-confirming')) {
    hideAgainBtn.classList.add('is-confirming');
    hideAgainBtn.textContent = 'Tap again to hide';
    window.clearTimeout(hideConfirmTimer);
    hideConfirmTimer = window.setTimeout(resetHideConfirm, 2800);
    return;
  }
  resetHideConfirm();
  if (current) closeTag({ restoreFocus: false });
  state.hung = [];
  saveState();
  hideHint();
  world?.setState({ hung: [] });
  updateGarland();
  updateCompletionUi();
  showToast('the wishes are hidden again. happy hunting, gudiya.', false, 2600);
  window.requestAnimationFrame(() => {
    if (current || letter.open || body.classList.contains('mode-finale')) return;
    (trinkets.get(ids[0]) || readLetterBtn).focus({ preventScroll: true });
  });
}

function showToast(message, isError = false, duration = 2500) {
  window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.toggle('is-error', isError);
  toastEl.classList.add('is-visible');
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, duration);
}

function hideHint() {
  currentHint = null;
  hintEl.classList.remove('is-visible');
}

function showHint(id) {
  if (hangLock || pendingFinale || current) return;
  if (currentHint === id) {
    hideHint();
    return;
  }
  const item = itemById.get(id);
  if (!item) return;
  currentHint = id;
  const num = indexById.get(id) + 1;
  const label = document.createElement('span');
  label.textContent = `Wish ${num} of 7 · ${item.hint}`;
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'hint__open';
  openBtn.textContent = 'Open it';
  openBtn.setAttribute('aria-label', `Open wish ${num}: ${item.title}`);
  openBtn.addEventListener('click', () => {
    hideHint();
    openTag(id, 'fresh');
  });
  hintEl.replaceChildren(label, openBtn);
  hintEl.classList.add('is-visible');
}

function onTrinket(id) {
  if (hangLock || pendingFinale || current || letter.open) return;
  if (isHung(id)) {
    hideHint();
    openTag(id, 'read');
    return;
  }
  showHint(id);
}

function hideHover() {
  hoverTip.classList.remove('is-visible');
}

function handleHover(info) {
  if (!info || !entered || current || pendingFinale || hangLock || letter.open) {
    hideHover();
    return;
  }
  const item = itemById.get(info.id);
  if (!item) {
    hideHover();
    return;
  }
  hoverTip.textContent = item.title;
  hoverTip.style.left = `${clamp(info.x, 72, window.innerWidth - 72).toFixed(0)}px`;
  hoverTip.style.top = `${clamp(info.y, 74, window.innerHeight - 24).toFixed(0)}px`;
  hoverTip.classList.add('is-visible');
}

function openTag(id, mode) {
  if (!entered || current || hangLock || pendingFinale || letter.open) return;
  const item = itemById.get(id);
  if (!item) return;
  const readOnly = mode === 'read' || isHung(id);
  hideHint();
  hideHover();
  current = { id, mode: readOnly ? 'read' : 'fresh' };
  safely(() => music.playWish(id));
  const num = indexById.get(id) + 1;
  tagKicker.textContent = readOnly ? `wish ${WORDS[num - 1]} of seven · on our tree` : `wish ${WORDS[num - 1]} of seven`;
  tagTitle.textContent = item.title;
  tagText.textContent = item.wish;
  tagText.scrollTop = 0;
  tagMark.style.setProperty('--mark-color', item.color);
  tagMark.innerHTML = icon(item.id);
  tagAction.hidden = readOnly;
  tagAction.disabled = false;
  tagActionLabel.textContent = 'Hang it on the tree';
  tagActionIcon.innerHTML = icon('arrow');
  tag.classList.add('is-visible');
  tag.setAttribute('aria-hidden', 'false');
  body.classList.add('note-open');
  world?.setNoteOpen(true);
  window.requestAnimationFrame(() => {
    if (!current) return;
    tagText.scrollTop = 0;
    const focusEl = readOnly ? tagClose : tagAction;
    focusEl.focus({ preventScroll: true });
  });
}

function closeTag({ restoreFocus = true } = {}) {
  if (!current) return;
  const closedId = current.id;
  current = null;
  tag.classList.remove('is-visible');
  tag.setAttribute('aria-hidden', 'true');
  body.classList.remove('note-open');
  world?.setNoteOpen(false);
  hideHint();
  if (restoreFocus) {
    const targetEl = trinkets.get(closedId) || readLetterBtn;
    window.requestAnimationFrame(() => {
      if (current || !entered || letter.open || body.classList.contains('mode-finale')) return;
      targetEl.focus({ preventScroll: true });
    });
  }
}

async function hangCurrent() {
  if (!current || current.mode !== 'fresh' || hangLock || pendingFinale) return;
  const { id } = current;
  hangLock = true;
  garlandEl.setAttribute('aria-busy', 'true');
  tagAction.disabled = true;
  tagActionLabel.textContent = 'Hanging it on the tree';
  closeTag({ restoreFocus: false });

  let ok = true;
  if (world) {
    try {
      ok = await world.hangItem(id);
    } catch (error) {
      ok = false;
    }
  }

  if (!ok) {
    hangLock = false;
    garlandEl.removeAttribute('aria-busy');
    updateGarland();
    showToast('couldn’t reach the tree. try once more.', true);
    window.requestAnimationFrame(() => {
      trinkets.get(id)?.focus({ preventScroll: true });
    });
    return;
  }

  if (!state.hung.includes(id)) state.hung.push(id);
  saveState();
  const count = state.hung.length;
  const finished = count === ids.length;
  if (finished) pendingFinale = true;
  safely(() => music.chime(count - 1));
  updateGarland(id);
  updateCompletionUi();
  showToast(`wish ${WORDS[count - 1]} is on the tree.`, false, finished ? 1600 : 2300);

  if (finished) {
    window.setTimeout(() => {
      if (!pendingFinale || letter.open) return;
      pendingFinale = false;
      hangLock = false;
      garlandEl.removeAttribute('aria-busy');
      openFinale(true);
    }, 1000);
    return;
  }

  hangLock = false;
  garlandEl.removeAttribute('aria-busy');
  const nextId = nextUnhung(id);
  window.requestAnimationFrame(() => {
    if (current || letter.open || body.classList.contains('mode-finale')) return;
    (trinkets.get(nextId) || trinkets.get(id))?.focus({ preventScroll: true });
  });
}

function showLetterDialog() {
  if (letterPaper) letterPaper.scrollTop = 0;
  if (typeof letter.showModal === 'function') {
    try {
      if (!letter.open) letter.showModal();
    } catch (error) {
      letter.setAttribute('open', '');
    }
  } else {
    letter.setAttribute('open', '');
  }
}

function closeLetter() {
  if (typeof letter.close === 'function') {
    try {
      letter.close();
      return;
    } catch (error) {
      letter.removeAttribute('open');
    }
  } else {
    letter.removeAttribute('open');
  }
  onLetterClosed();
}

function openFinale(firstTime) {
  hideHint();
  hideHover();
  if (current) closeTag({ restoreFocus: false });
  body.classList.remove('mode-landing', 'mode-explore', 'note-open');
  body.classList.add('mode-finale');
  world?.setNoteOpen(false);
  world?.setMode('finale');
  if (firstTime) {
    world?.celebrate();
    safely(() => music.fanfare());
  } else {
    safely(() => music.chime(6));
  }
  showLetterDialog();
}

function onLetterClosed() {
  if (!body.classList.contains('mode-finale')) return;
  body.classList.remove('mode-finale');
  body.classList.add('mode-explore');
  world?.setMode('explore');
  updateCompletionUi();
  updateGarland();
  window.requestAnimationFrame(() => {
    if (body.classList.contains('is-complete') && !current && !letter.open) {
      readLetterBtn.focus({ preventScroll: true });
    }
  });
}

function updateSoundUi() {
  soundToggle.innerHTML = icon(soundOn ? 'soundOn' : 'soundOff');
  soundToggle.classList.toggle('is-on', soundOn);
  soundToggle.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  soundToggle.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on');
}

async function enableAudio() {
  if (soundBusy) return soundOn;
  soundBusy = true;
  try {
    await music.start();
    if (soundPref && music.started) {
      music.setMuted(false);
      soundOn = true;
      if (song && !song.paused) safely(() => music.setHoldDuck(true, 0.2));
    } else {
      music.setMuted(true);
      soundOn = false;
    }
  } catch (error) {
    soundOn = false;
  }
  soundBusy = false;
  updateSoundUi();
  return soundOn;
}

async function toggleSound() {
  if (soundOn) {
    soundPref = false;
    soundOn = false;
    music.setMuted(true);
    if (song && !song.paused) {
      song.pause();
      safely(() => music.setHoldDuck(false, 0.8));
    }
    updateSoundUi();
    return;
  }
  soundPref = true;
  await enableAudio();
}

function notifySong(message, isError = false) {
  const now = performance.now();
  if (now - songToastAt < 400) return;
  songToastAt = now;
  showToast(message, isError, 3000);
}

function toggleSong() {
  if (!soundPref) {
    notifySong('sound is off. turn it on to hear our song.');
    return;
  }
  if (!song) {
    song = new Audio(songUrl);
    song.preload = 'auto';
    song.addEventListener('ended', () => {
      safely(() => music.setHoldDuck(false, 1.2));
      notifySong('our song finished. the swipes bring it back whenever you like.');
    });
  }
  if (song.paused) {
    if (song.ended) song.currentTime = 0;
    let started;
    try {
      started = song.play();
    } catch (error) {
      notifySong('couldn’t play our song here.', true);
      return;
    }
    if (started && typeof started.then === 'function') {
      started.then(() => {
        safely(() => music.setHoldDuck(true, 0.3));
        notifySong('our song. repeat the swipes to pause it.');
      }).catch(() => {
        notifySong('couldn’t play our song here.', true);
      });
    }
  } else {
    song.pause();
    safely(() => music.setHoldDuck(false, 1));
    notifySong('our song paused.');
  }
}

const SONG_SWIPES = ['left', 'left', 'down', 'down', 'down', 'left', 'left', 'up', 'right', 'right', 'up', 'up'];
const swipe = { id: null, pts: [], lastX: 0, lastY: 0, step: 0, lastAt: 0 };

function detachSwipe() {
  window.removeEventListener('pointermove', onSwipeMove);
  window.removeEventListener('pointerup', onSwipeUp);
  window.removeEventListener('pointercancel', onSwipeCancel);
  swipe.id = null;
  swipe.pts = [];
}

function onSwipeDown(e) {
  if (!e.isPrimary || swipe.id !== null) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (current || letter.open || hangLock || pendingFinale) return;
  if (!body.classList.contains('mode-landing') && !body.classList.contains('mode-explore')) return;
  swipe.id = e.pointerId;
  swipe.pts = [[e.clientX, e.clientY]];
  swipe.lastX = e.clientX;
  swipe.lastY = e.clientY;
  window.addEventListener('pointermove', onSwipeMove, { passive: true });
  window.addEventListener('pointerup', onSwipeUp);
  window.addEventListener('pointercancel', onSwipeCancel);
}

function onSwipeMove(e) {
  if (e.pointerId !== swipe.id) return;
  const gap = Math.hypot(e.clientX - swipe.lastX, e.clientY - swipe.lastY);
  if (gap < 6) return;
  if (swipe.pts.length >= 64) {
    swipe.lastX = e.clientX;
    swipe.lastY = e.clientY;
    return;
  }
  swipe.lastX = e.clientX;
  swipe.lastY = e.clientY;
  swipe.pts.push([e.clientX, e.clientY]);
}

function onSwipeUp(e) {
  if (e.pointerId !== swipe.id) return;
  const pts = swipe.pts.slice();
  const last = pts[pts.length - 1];
  if (Math.hypot(e.clientX - last[0], e.clientY - last[1]) > 0.5) pts.push([e.clientX, e.clientY]);
  detachSwipe();
  const dir = swipeDirection(pts);
  if (!dir) return;
  const now = performance.now();
  if (now - swipe.lastAt > 4000) swipe.step = 0;
  swipe.lastAt = now;
  if (dir === SONG_SWIPES[swipe.step]) {
    swipe.step += 1;
    if (swipe.step >= SONG_SWIPES.length) {
      swipe.step = 0;
      swipe.lastAt = 0;
      toggleSong();
    }
  } else {
    swipe.step = dir === SONG_SWIPES[0] ? 1 : 0;
  }
}

function onSwipeCancel(e) {
  if (e.pointerId === swipe.id) detachSwipe();
}

async function enableMotionShake() {
  if (motionReady || motionAsked) return;
  if (typeof window.DeviceMotionEvent === 'undefined') return;
  motionAsked = true;
  try {
    const Ctor = window.DeviceMotionEvent;
    if (typeof Ctor.requestPermission === 'function') {
      const answer = await Ctor.requestPermission();
      if (answer !== 'granted') return;
    }
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    motionReady = true;
  } catch (error) {
    motionAsked = false;
  }
}

function onDeviceMotion(event) {
  if (!entered || current || letter.open || hangLock || pendingFinale || document.hidden || !body.classList.contains('mode-explore')) {
    lastAcc = null;
    motionEnergy = 0;
    return;
  }
  const now = performance.now();
  const gap = lastMotionAt ? Math.min(60, Math.max(8, now - lastMotionAt)) : 16;
  lastMotionAt = now;
  const acc = event.accelerationIncludingGravity || event.acceleration;
  let punch = 0;
  if (acc && Number.isFinite(acc.x) && Number.isFinite(acc.y) && Number.isFinite(acc.z)) {
    if (lastAcc) {
      punch += Math.hypot(acc.x - lastAcc.x, acc.y - lastAcc.y, acc.z - lastAcc.z) / 14;
    }
    lastAcc = { x: acc.x, y: acc.y, z: acc.z };
  } else {
    lastAcc = null;
  }
  const rr = event.rotationRate;
  if (rr) {
    const a = Number.isFinite(rr.alpha) ? rr.alpha : 0;
    const b = Number.isFinite(rr.beta) ? rr.beta : 0;
    const g = Number.isFinite(rr.gamma) ? rr.gamma : 0;
    punch += Math.hypot(a, b, g) / 520;
  }
  motionEnergy = motionEnergy * Math.exp(-gap / 320) + Math.max(0, punch - 0.34) * (gap / 16);
  if (motionEnergy >= 7.5 && now - lastSensorShake > 1500) {
    motionEnergy = 0;
    lastSensorShake = now;
    shakeWorld();
  }
}

function enterWorld() {
  if (entered) return;
  entered = true;
  enableMotionShake();
  body.classList.remove('mode-landing');
  body.classList.add('mode-explore');
  world?.setMode('explore');
  if (soundPref && !soundOn) enableAudio();
  window.requestAnimationFrame(() => {
    const first = trinkets.get(ids[0]);
    if (first && !current && !letter.open) first.focus({ preventScroll: true });
  });
}

function shakeWorld() {
  if (!entered || current || letter.open || hangLock || pendingFinale) return;
  world?.triggerShake();
  safely(() => music.shake());
  shakeBtn.classList.remove('is-shaking');
  void shakeBtn.offsetWidth;
  shakeBtn.classList.add('is-shaking');
  window.clearTimeout(shakeTimer);
  shakeTimer = window.setTimeout(() => shakeBtn.classList.remove('is-shaking'), 800);
}

function setPostcardLabel(text) {
  window.clearTimeout(postcardTimer);
  postcardLabel.textContent = text;
}

async function savePostcard() {
  if (postcardBusy) return;
  postcardBusy = true;
  postcardBtn.disabled = true;
  setPostcardLabel('Making your postcard');
  await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
  try {
    let snap = null;
    if (world) {
      try {
        snap = world.snapshot(760, 1000);
      } catch (error) {
        snap = null;
      }
    }
    const canvasPostcard = await makePostcard(snap);
    const blob = await new Promise((resolve) => canvasPostcard.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('empty postcard');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'a-little-christmas-postcard.png';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 12000);
    setPostcardLabel('Postcard saved');
  } catch (error) {
    setPostcardLabel('Couldn’t save it here. Try a new tab.');
  } finally {
    postcardBusy = false;
    postcardBtn.disabled = false;
    window.clearTimeout(postcardTimer);
    postcardTimer = window.setTimeout(() => {
      if (!postcardBusy) postcardLabel.textContent = 'Save the postcard';
    }, 4200);
  }
}

function onMotionChange(event) {
  reducedMotion = event.matches;
  world?.setReducedMotion(reducedMotion);
}

buildStatic();
buildAmbientSnow();
buildGarland();
updateCompletionUi();
updateSoundUi();

$('enter').addEventListener('click', enterWorld);
tagClose.addEventListener('click', () => closeTag());
tagAction.addEventListener('click', hangCurrent);
soundToggle.addEventListener('click', toggleSound);
shakeBtn.addEventListener('click', shakeWorld);
hideAgainBtn.addEventListener('click', hideGiftsAgain);
openFilmBtn.addEventListener('click', () => openFilm(true));
filmClose.addEventListener('click', closeFilm);
filmMake.addEventListener('click', startFilmExport);
filmSongOwn.addEventListener('click', () => { if (!filmBusy) setFilmMode('song'); });
filmSongLullaby.addEventListener('click', () => { if (!filmBusy) setFilmMode('lullaby'); });
filmDialog.addEventListener('cancel', (e) => { if (filmBusy) e.preventDefault(); });
filmDialog.addEventListener('click', (e) => { if (e.target === filmDialog && !filmBusy) closeFilm(); });
canvas.addEventListener('pointerdown', onSwipeDown);
readLetterBtn.addEventListener('click', () => {
  if (!allHung() || pendingFinale || hangLock || letter.open) return;
  openFinale(false);
});
$('letter-close').addEventListener('click', closeLetter);
$('wander').addEventListener('click', closeLetter);
postcardBtn.addEventListener('click', savePostcard);
letter.addEventListener('close', onLetterClosed);
letter.addEventListener('click', (event) => {
  if (event.target === letter) closeLetter();
});
canvas.addEventListener('pointerdown', hideHint);

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (letter.open) {
    if (typeof letter.showModal !== 'function') {
      event.preventDefault();
      closeLetter();
    }
    return;
  }
  if (current) {
    event.preventDefault();
    closeTag();
  } else if (currentHint) {
    hideHint();
  }
});

if (typeof motionQuery.addEventListener === 'function') {
  motionQuery.addEventListener('change', onMotionChange);
} else if (typeof motionQuery.addListener === 'function') {
  motionQuery.addListener(onMotionChange);
}

try {
  world = createWorld(canvas, {
    onPick: (id) => {
      if (!hangLock && !pendingFinale) openTag(id, 'fresh');
    },
    onHover: handleHover,
    onWind: (level, dir) => safely(() => music.setWind(level, dir)),
    onWhoosh: (power) => safely(() => music.whoosh(power)),
  });
  world.setReducedMotion(reducedMotion);
  world.setState({ hung: state.hung });
  window.requestAnimationFrame(() => {
    body.classList.remove('is-loading');
    body.classList.add('is-ready');
  });
} catch (error) {
  world = null;
  body.classList.remove('is-loading');
  body.classList.add('no-webgl');
}
