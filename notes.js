'use strict';

// Only total and today's touches are stored. Rounds and the current counter
// are calculated from total, so the numbers can never disagree.
//   rounds  = floor(total / 108)
//   counter = total % 108          (0 to 107)
// No upper limit is set: 10 lakh a day and 5 crore in total are far below
// what JavaScript can count exactly (about 9,00,000 crore).

const KEY = 'notes-data';
const BACKUP = 'notes-data-backup';
const ROUND = 108;

const $ = (id) => document.getElementById(id);

let canSave = true;

// Local calendar date, e.g. "2026-12-22"
function dateKey() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;

// Returns valid data, or null if the text is missing or damaged
function parse(raw) {
  try {
    const d = JSON.parse(raw);
    if (d && isCount(d.total) && isCount(d.today) && d.today <= d.total && typeof d.day === 'string') {
      return { total: d.total, today: d.today, day: d.day };
    }
  } catch (e) { /* damaged text */ }
  return null;
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const data = parse(raw);
    if (data) return data;
    // Keep a copy of damaged data so it can be recovered by hand
    if (raw !== null) localStorage.setItem(KEY + '-damaged', raw);
    return parse(localStorage.getItem(BACKUP));
  } catch (e) {
    canSave = false;
    return null;
  }
}

function save() {
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    localStorage.setItem(BACKUP, raw);
    canSave = true;
  } catch (e) {
    canSave = false;
  }
  $('warning').hidden = canSave;
}

let state = read() || { total: 0, today: 0, day: dateKey() };

// Picks up changes from other tabs and resets "today" on a new date
function refresh() {
  if (canSave) state = read() || state;
  if (state.day !== dateKey()) {
    state.day = dateKey();
    state.today = 0;
  }
}

// Indian digit grouping: 5,00,00,000
const format = (n) => n.toLocaleString('en-IN');

function show() {
  $('count').textContent = state.total % ROUND;
  $('rounds').textContent = format(Math.floor(state.total / ROUND));
  $('today').textContent = format(state.today);
  $('total').textContent = format(state.total);
}

function update() {
  refresh();
  save();
  show();
}

// "click" fires exactly once for a tap or a mouse click, so there is
// no touchstart handler that could count the same tap twice.
$('pad').addEventListener('click', () => {
  refresh();
  state.total += 1;
  state.today += 1;
  save();
  show();
});

// Screens
function showStats(open) {
  update();
  $('home').hidden = open;
  $('stats').hidden = !open;
}
$('open').addEventListener('click', () => showStats(true));
$('back').addEventListener('click', () => showStats(false));

// Elapsed-time timer (uses timestamps, so it stays right after the phone sleeps)
let start = Date.now();

function tick() {
  const s = Math.max(0, Math.floor((Date.now() - start) / 1000));
  $('timer').textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  // Midnight passed while the page was open
  if (state.day !== dateKey()) update();
}

$('reset').addEventListener('click', () => {
  start = Date.now();
  tick();
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); tick(); } });
window.addEventListener('storage', () => { refresh(); show(); });

setInterval(tick, 250);
update();
tick();
