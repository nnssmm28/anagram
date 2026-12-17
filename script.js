const $ = (id) => document.getElementById(id);
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Prefer scrambles with no letters in their original positions and no original adjacent pairs (in either direction).
function scramble(word) {
  let best = null,
    score = Infinity;
  for (let k = 0; k < 600; k++) {
    const a = shuffle([...word]);
    if (valid.has(a.join(""))) continue;
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === word[i]) n += 4;
      if (
        i &&
        (word.includes(a[i - 1] + a[i]) || word.includes(a[i] + a[i - 1]))
      )
        n += 3;
    }
    if (n < score) {
      best = a;
      score = n;
    }
    if (n === 0) break;
  }
  return best || [...word].reverse();
}
const valid = new Set(WORDS);
const signature = (w) => [...w].sort().join("");
const groups = new Map();
for (const w of valid) {
  const k = signature(w);
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(w);
}
const representative = (w) =>
  typeof w === "string" ? groups.get(signature(w))?.[0] : undefined;
const dictionary = [...groups.values()].map((a) => a[0]);
const puzzleValid = (w) => dictionary.includes(w);
const alternatives = (w) => groups.get(signature(w)) || [];
let saved;
try {
  saved = JSON.parse(localStorage.getItem("anagram-v1"));
} catch {}
let s =
  saved && typeof saved === "object"
    ? saved
    : { solved: [], word: null, letters: [], mode: "play" };
const clean = (a) => [
  ...new Set(Array.isArray(a) ? a.map(representative).filter(Boolean) : []),
];
const oldWord = s.word;
s.word = representative(s.word) || null;
s.solved = clean(s.solved);
// Preserve the original target for active hints and the actual submitted answer.
s.target =
  valid.has(s.target) && representative(s.target) === s.word
    ? s.target
    : valid.has(oldWord)
      ? oldWord
      : s.word;
s.answerWord =
  valid.has(s.answerWord) && representative(s.answerWord) === s.word
    ? s.answerWord
    : s.target;
s.seen = clean([
  ...(Array.isArray(s.seen) ? s.seen : []),
  ...s.solved,
  ...(s.word ? [s.word] : []),
]);
s.queue = clean(s.queue).filter((w) => !s.seen.includes(w));
s.retry = clean([...(Array.isArray(s.retry) ? s.retry : []), ...s.seen]).filter(
  (w) => !s.solved.includes(w) && w !== s.word,
);
const queued = new Set([...s.seen, ...s.queue]);
s.queue.push(...shuffle(dictionary.filter((w) => !queued.has(w))));
if (s.mode === "play" && s.solved.includes(s.word)) s.word = null;
if (!Array.isArray(s.slots) || s.slots.length !== 8) {
  s.slots = Array(8).fill(null);
  s.fixed = [];
  if (s.word && s.mode === "play") s.letters = scramble(s.target);
  delete s.picked;
}
if (!Array.isArray(s.fixed)) s.fixed = [];
let selected = null;
function save() {
  try {
    localStorage.setItem("anagram-v1", JSON.stringify(s));
  } catch {}
}

// Records are stored with the existing puzzle state; historical solves are not invented.
s.stats =
  s.stats && typeof s.stats === "object"
    ? s.stats
    : { days: {}, count: 0, unassisted: 0, totalMs: 0, best: null };
s.elapsed = Number.isFinite(s.elapsed) && s.elapsed >= 0 ? s.elapsed : 0;
s.recordMessage = typeof s.recordMessage === "string" ? s.recordMessage : "";
let clockStart = null;
function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function duration(ms) {
  const sec = Math.floor(ms / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}
function elapsed() {
  return (
    s.elapsed +
    (clockStart === null ? 0 : Math.max(0, performance.now() - clockStart))
  );
}
function updateClock() {
  $("timer").textContent = duration(elapsed());
}
function pauseClock() {
  if (clockStart !== null) {
    s.elapsed = elapsed();
    clockStart = null;
  }
  updateClock();
  save();
}
function resumeClock() {
  if (
    s.word &&
    s.mode === "play" &&
    !document.hidden &&
    !$("stats-dialog").open &&
    clockStart === null
  )
    clockStart = performance.now();
  updateClock();
}
function recordSolve() {
  const st = s.stats;
  const day = dateKey();
  const oldMax = Math.max(0, ...Object.values(st.days));
  st.days[day] = (st.days[day] || 0) + 1;
  st.count++;
  st.totalMs += s.elapsed;
  const messages = [];
  if (st.days[day] > oldMax)
    messages.push("Нов дневен рекорд: " + st.days[day]);
  if (!s.fixed.length) {
    st.unassisted++;
    if (!st.best || s.elapsed < st.best.ms) {
      st.best = { ms: s.elapsed, word: s.answerWord };
      messages.push("Најбрзо решение: " + duration(s.elapsed));
    }
  }
  s.recordMessage = messages.length
    ? "Нов личен рекорд! " + messages.join(" · ")
    : "";
}
function streak() {
  let d = new Date();
  if (!s.stats.days[dateKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (s.stats.days[dateKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function showStats() {
  pauseClock();
  const st = s.stats;
  const values = [
    ["Решени денес", st.days[dateKey()] || 0],
    ["Дневен рекорд", Math.max(0, ...Object.values(st.days))],
    [
      "Најбрзо решение",
      st.best ? duration(st.best.ms) : "—",
      st.best?.word || "Без помош",
    ],
    ["Просечно време", st.count ? duration(st.totalMs / st.count) : "—"],
    ["Решени без помош", st.unassisted],
    ["Последователни денови", streak()],
  ];
  $("stats-grid").replaceChildren();
  for (const [label, value, detail] of values) {
    const box = document.createElement("div");
    box.className = "stat";
    const l = document.createElement("span");
    l.textContent = label;
    const v = document.createElement("strong");
    v.textContent = value;
    box.append(l, v);
    if (detail) {
      const x = document.createElement("small");
      x.textContent = detail;
      box.append(x);
    }
    $("stats-grid").append(box);
  }
  $("stats-dialog").showModal();
}
$("records").onclick = showStats;
$("close-stats").onclick = () => $("stats-dialog").close();
$("stats-dialog").addEventListener("close", resumeClock);
document.addEventListener("visibilitychange", () =>
  document.hidden ? pauseClock() : resumeClock(),
);
window.addEventListener("pagehide", pauseClock);
window.addEventListener("pageshow", resumeClock);
window.addEventListener("blur", pauseClock);
window.addEventListener("focus", resumeClock);
setInterval(() => {
  updateClock();
  if (clockStart !== null) {
    const now = performance.now();
    s.elapsed += Math.max(0, now - clockStart);
    clockStart = now;
    save();
  }
}, 1000);

function next() {
  pauseClock();
  s.elapsed = 0;
  s.recordMessage = "";
  selected = null;
  // Skipped or revealed words go to the end of the retry queue.
  if (
    puzzleValid(s.word) &&
    !s.solved.includes(s.word) &&
    !s.retry.includes(s.word)
  )
    s.retry.push(s.word);
  if (dictionary.length && dictionary.every((w) => s.solved.includes(w))) {
    s.solved = [];
    s.seen = [];
    s.retry = [];
    s.queue = shuffle(dictionary);
  }
  s.queue = s.queue.filter(
    (w) => puzzleValid(w) && !s.solved.includes(w) && !s.seen.includes(w),
  );
  s.retry = s.retry.filter((w) => puzzleValid(w) && !s.solved.includes(w));
  s.word = s.queue.shift() || s.retry.shift() || null;
  if (!s.word && dictionary.length) {
    s.retry = shuffle(dictionary.filter((w) => !s.solved.includes(w)));
    s.word = s.retry.shift() || null;
  }
  if (s.word && !s.seen.includes(s.word)) s.seen.push(s.word);
  s.slots = Array(8).fill(null);
  s.fixed = [];
  s.mode = "play";
  s.target = s.word ? shuffle(alternatives(s.word))[0] : null;
  s.answerWord = null;
  if (s.word) s.letters = scramble(s.target);
  render();
  resumeClock();
}
function render() {
  save();
  $("letters").replaceChildren();
  $("answer").replaceChildren();
  const active = !!s.word && s.mode === "play";
  for (let i = 0; i < 8 && s.word; i++) {
    const b = document.createElement("button");
    b.textContent = s.slots.includes(i) ? "" : s.letters[i];
    b.disabled = !active || s.slots.includes(i);
    b.onclick = () => {
      const p =
        selected !== null && !s.fixed.includes(selected)
          ? selected
          : s.slots.indexOf(null);
      if (p >= 0) {
        s.slots[p] = i;
        selected = null;
        render();
      }
    };
    $("letters").append(b);
    const a = document.createElement("button");
    a.textContent =
      s.mode === "revealed" || s.mode === "correct"
        ? (s.mode === "correct" ? s.answerWord : s.target)[i]
        : s.slots[i] != null
          ? s.letters[s.slots[i]]
          : "";
    a.disabled = !active || s.fixed.includes(i);
    a.classList.toggle("fixed", s.fixed.includes(i));
    a.classList.toggle("correct", s.mode === "correct");
    a.classList.toggle("selected", active && selected === i);
    a.setAttribute(
      "aria-label",
      `Позиција ${i + 1}${a.textContent ? ": " + a.textContent : ""}`,
    );
    a.onclick = () => {
      selected = i;
      s.slots[i] = null;
      render();
    };
    $("answer").append(a);
  }
  $("message").classList.remove("error");
  $("message").classList.toggle("correct", s.mode === "correct");
  $("message").textContent = !s.word
    ? "Нема достапни зборови."
    : s.mode === "correct"
      ? "Браво! Точен одговор!"
      : s.mode === "revealed"
        ? "Решение: " + s.target
        : "";
  $("check").disabled = !active || s.slots.includes(null);
  for (const id of ["clear", "skip", "reveal"]) $(id).disabled = !active;
  $("hint").disabled = !active || s.fixed.length >= 3;
  $("hint").textContent = `Помош (${3 - s.fixed.length})`;
  $("next").hidden = !s.word || active;
  $("record-message").textContent = s.mode === "correct" ? s.recordMessage : "";
  $("record-message").hidden = !$("record-message").textContent;
  $("other-solutions").hidden = !(
    s.word &&
    s.mode === "correct" &&
    alternatives(s.word).length > 1
  );
  $("other-list").hidden = true;
  $("other-solutions").setAttribute("aria-expanded", "false");
  $("other-list").textContent = s.word
    ? alternatives(s.word)
        .filter((w) => w !== s.answerWord)
        .join(" · ")
    : "";
  updateClock();
}
$("check").onclick = () => {
  if (s.mode !== "play") return;
  const answer = s.slots.map((i) => s.letters[i]).join("");
  if (
    alternatives(s.word).includes(answer) &&
    s.fixed.every((i) => answer[i] === s.target[i])
  ) {
    s.answerWord = answer;
    pauseClock();
    if (!s.solved.includes(s.word)) {
      s.solved.push(s.word);
      recordSolve();
    }
    s.mode = "correct";
    render();
  } else {
    $("message").textContent = "Обиди се повторно.";
    $("message").classList.add("error");
  }
};
$("clear").onclick = () => {
  selected = null;
  s.slots = s.slots.map((v, i) => (s.fixed.includes(i) ? v : null));
  render();
};
$("skip").onclick = next;
$("reveal").onclick = () => {
  pauseClock();
  s.mode = "revealed";
  render();
};
$("next").onclick = next;
$("hint").onclick = () => {
  if (s.mode !== "play" || s.fixed.length >= 3) return;
  const p = shuffle(
    [...s.target].map((_, i) => i).filter((i) => !s.fixed.includes(i)),
  )[0];
  const reserved = s.fixed.map((i) => s.slots[i]);
  let tile = s.slots[p];
  if (tile == null || s.letters[tile] !== s.target[p]) {
    tile = s.letters.findIndex(
      (l, i) =>
        l === s.target[p] && !reserved.includes(i) && !s.slots.includes(i),
    );
    if (tile < 0)
      tile = s.letters.findIndex(
        (l, i) => l === s.target[p] && !reserved.includes(i),
      );
    const old = s.slots.indexOf(tile);
    if (old >= 0) s.slots[old] = null;
    s.slots[p] = tile;
  }
  s.fixed.push(p);
  if (selected === p) selected = null;
  render();
};
$("other-solutions").onclick = () => {
  const hidden = $("other-list").hidden;
  $("other-list").hidden = !hidden;
  $("other-solutions").setAttribute("aria-expanded", String(hidden));
};
function theme(t) {
  document.documentElement.dataset.theme = t;
  $("theme").textContent = t === "dark" ? "Светла тема" : "Темна тема";
  try {
    localStorage.setItem("anagram-theme", t);
  } catch {}
}
let t = "light";
try {
  t = localStorage.getItem("anagram-theme") || "light";
} catch {}
theme(t);
$("theme").onclick = () =>
  theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
if (s.word) {
  render();
  resumeClock();
} else next();

// Installable offline web app. Local game data stays on this device.
function updateThemeColor() {
  document.querySelector('meta[name="theme-color"]').content =
    document.documentElement.dataset.theme === "dark" ? "#000000" : "#ffffff";
}
updateThemeColor();
new MutationObserver(updateThemeColor).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./sw.js").catch(console.warn),
  );
}
