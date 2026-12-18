"use strict";
/* Sigil Tide — Duel of the Drowned Court.
   An original three-lane card duel: spend Tide to deploy champions, then call the Clash.
   Unopposed champions strike the enemy hull (30). Sink Admiral Vess before she sinks you.
   Static files only, no network. Mouse + keyboard. Sound is synthesized with WebAudio. */

const HOUSES = {
  tide:  { label: "Tide",  glyph: "≈" },
  ember: { label: "Ember", glyph: "▲" },
  thorn: { label: "Thorn", glyph: "♣" },
  star:  { label: "Star",  glyph: "★" },
};

/* ability: surge n = on deploy, deal n to the champion opposite (or 1 to hull if lane is open)
            bloom n = on deploy, heal your hull n
            swift   = strikes first in a clash; a kill takes no return damage
            aegis   = takes 1 less damage from every hit
            pierce  = excess clash damage spills onto the enemy hull
            drain   = hull damage it deals also heals your hull
            rally   = your other champions have +1 power while this lives          */
const POOL = [
  { id: "kelp",    name: "Kelp Squire",     house: "tide",  cost: 1, power: 2,  health: 2,  ability: "bloom", amount: 2, text: "<b>Bloom</b> — heal hull 2" },
  { id: "mist",    name: "Mist Herald",     house: "tide",  cost: 2, power: 2,  health: 3,  ability: "surge", amount: 1, text: "<b>Surge 1</b> — zap opposite" },
  { id: "oracle",  name: "Drowned Oracle",  house: "tide",  cost: 3, power: 3,  health: 4,  ability: "bloom", amount: 3, text: "<b>Bloom</b> — heal hull 3" },
  { id: "pup",     name: "Leviathan Pup",   house: "tide",  cost: 5, power: 5,  health: 7,  ability: null,    amount: 0, text: "Small tide, big teeth." },
  { id: "levi",    name: "Tide Leviathan",  house: "tide",  cost: 8, power: 8,  health: 9,  ability: "drain", amount: 0, text: "<b>Drain</b> — hull hits heal you" },
  { id: "imp",     name: "Cinder Imp",      house: "ember", cost: 1, power: 3,  health: 1,  ability: "swift", amount: 0, text: "<b>Swift</b> — strikes first" },
  { id: "ash",     name: "Ash Duelist",     house: "ember", cost: 2, power: 3,  health: 2,  ability: "swift", amount: 0, text: "<b>Swift</b> — strikes first" },
  { id: "magma",   name: "Magma Brute",     house: "ember", cost: 4, power: 5,  health: 4,  ability: "pierce", amount: 0, text: "<b>Pierce</b> — excess hits hull" },
  { id: "phoenix", name: "Phoenix Herald",  house: "ember", cost: 6, power: 6,  health: 5,  ability: "surge", amount: 2, text: "<b>Surge 2</b> — zap opposite" },
  { id: "colossus",name: "Ember Colossus",  house: "ember", cost: 9, power: 10, health: 8,  ability: "pierce", amount: 0, text: "<b>Pierce</b> — excess hits hull" },
  { id: "bramble", name: "Bramble Guard",   house: "thorn", cost: 2, power: 1,  health: 5,  ability: "aegis", amount: 0, text: "<b>Aegis</b> — takes 1 less" },
  { id: "knight",  name: "Thorn Knight",    house: "thorn", cost: 3, power: 3,  health: 5,  ability: "aegis", amount: 0, text: "<b>Aegis</b> — takes 1 less" },
  { id: "warden",  name: "Grove Warden",    house: "thorn", cost: 5, power: 4,  health: 8,  ability: "bloom", amount: 3, text: "<b>Bloom</b> — heal hull 3" },
  { id: "treant",  name: "Ancient Treant",  house: "thorn", cost: 8, power: 6,  health: 12, ability: "aegis", amount: 0, text: "<b>Aegis</b> — takes 1 less" },
  { id: "sprite",  name: "Comet Sprite",    house: "star",  cost: 1, power: 2,  health: 1,  ability: "swift", amount: 0, text: "<b>Swift</b> — strikes first" },
  { id: "archer",  name: "Star Archer",     house: "star",  cost: 3, power: 4,  health: 2,  ability: "surge", amount: 2, text: "<b>Surge 2</b> — zap opposite" },
  { id: "captain", name: "Moon Captain",    house: "star",  cost: 4, power: 4,  health: 4,  ability: "rally", amount: 0, text: "<b>Rally</b> — allies +1 power" },
  { id: "dragon",  name: "Astral Dragon",   house: "star",  cost: 7, power: 7,  health: 6,  ability: "drain", amount: 0, text: "<b>Drain</b> — hull hits heal you" },
];
const BY_ID = Object.fromEntries(POOL.map((c) => [c.id, c]));
const DECK_RECIPE = [
  "kelp", "kelp", "imp", "imp", "sprite", "mist", "ash", "ash", "bramble", "bramble",
  "oracle", "knight", "knight", "archer", "magma", "captain", "pup", "warden",
  "phoenix", "dragon", "levi", "treant", "colossus", "oracle",
];
const LANE_NAMES = ["Port Lane", "Bell Lane", "Starboard Lane"];
const MAX_HP = 30;

let uid = 1;
function makeCard(id) {
  const base = BY_ID[id];
  return { ...base, uid: uid++, hp: base.health, justPlayed: false };
}
function shuffledDeck() {
  const deck = DECK_RECIPE.map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function newDuelist() {
  return { hp: MAX_HP, deck: shuffledDeck(), hand: [], board: [null, null, null], tide: 3, tideMax: 3, fatigue: 0 };
}

const S = {
  phase: "title", // title | deploy | ai | clash | end
  round: 1,
  hero: newDuelist(),
  enemy: newDuelist(),
  selected: -1,
  laneCursor: 1,
  damageDealt: 0,
  cardsPlayed: 0,
  log: [],
  muted: false,
};

/* ---------------- sound (synthesized, no files) ---------------- */
let audioCtx = null;
function tone(freq, dur, type = "sine", gain = 0.12, when = 0) {
  if (S.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime + when;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch (e) { /* audio is decoration; never break the game for it */ }
}
const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.06),
  deploy: () => { tone(180, 0.16, "sine", 0.2); tone(360, 0.12, "triangle", 0.1, 0.05); },
  clash:  () => { tone(110, 0.22, "sawtooth", 0.1); tone(70, 0.3, "sine", 0.22, 0.02); },
  zap:    () => tone(1180, 0.14, "square", 0.05),
  heal:   () => { tone(523, 0.16, "sine", 0.09); tone(784, 0.22, "sine", 0.09, 0.1); },
  hurt:   () => tone(140, 0.28, "sawtooth", 0.13),
  win:    () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.13, i * 0.14)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.13, i * 0.17)),
};

/* ---------------- helpers ---------------- */
const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function addLog(text, cls = "") {
  S.log.unshift({ text, cls });
  S.log = S.log.slice(0, 8);
}
let toastTimer = null;
function toast(text, ms = 1500) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
}
function floater(text, laneEl, cls = "") {
  if (!laneEl) return;
  const stage = $("#stage").getBoundingClientRect();
  const r = laneEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floater " + cls;
  el.textContent = text;
  el.style.left = (r.left - stage.left + r.width / 2 - 24) + "px";
  el.style.top = (r.top - stage.top + r.height / 2 - 20) + "px";
  $("#floaters").appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function effectivePower(card, owner) {
  const rally = owner.board.filter((c) => c && c !== card && c.ability === "rally").length;
  return card.power + rally;
}
function laneEl(side, lane) {
  return document.querySelector(`#${side}-lanes .lane[data-lane="${lane}"]`);
}

/* ---------------- card DOM ---------------- */
function cardEl(card, opts = {}) {
  const el = document.createElement("div");
  el.className = "card " + card.house + (opts.enemy ? " enemy-card" : "");
  if (card.justPlayed) el.classList.add("just-played");
  const house = HOUSES[card.house];
  el.innerHTML =
    `<div class="art"><div class="glyph">${house.glyph}</div></div>` +
    `<div class="name-plate"><div class="cname">${card.name}</div>` +
    `<div class="chouse">${house.glyph} ${house.label} house</div></div>` +
    `<div class="cost" title="Tide cost">${card.cost}</div>` +
    (opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : "") +
    `<div class="ability">${card.text}</div>` +
    `<div class="stat power"><small>PWR</small>${opts.powerShown ?? card.power}</div>` +
    `<div class="stat health${card.hp < card.health ? " hurt" : ""}"><small>HP</small>${card.hp}</div>`;
  return el;
}

/* ---------------- rendering ---------------- */
function render() {
  const h = S.hero, e = S.enemy;
  $("#enemy-hp-num").textContent = Math.max(0, e.hp);
  $("#hero-hp-num").textContent = Math.max(0, h.hp);
  $("#enemy-hp-fill").style.width = Math.max(0, (e.hp / MAX_HP) * 100) + "%";
  $("#hero-hp-fill").style.width = Math.max(0, (h.hp / MAX_HP) * 100) + "%";
  $("#enemy-hp-label").textContent = `HULL ${Math.max(0, e.hp)} / ${MAX_HP}`;
  $("#hero-hp-label").textContent = `HULL ${Math.max(0, h.hp)} / ${MAX_HP}`;
  $("#enemy-deck").textContent = e.deck.length;
  $("#hero-deck").textContent = h.deck.length;
  $("#enemy-hand-count").textContent = e.hand.length;
  $("#hero-hand-count").textContent = h.hand.length;
  $("#enemy-tide").textContent = `${e.tide} / ${e.tideMax}`;
  $("#hero-damage").textContent = S.damageDealt;
  $("#round-label").textContent = "ROUND " + S.round;
  $("#phase-label").textContent =
    S.phase === "deploy" ? "Your deploy" :
    S.phase === "ai" ? "Vess deploys…" :
    S.phase === "clash" ? "★ The Clash!" :
    S.phase === "end" ? "Duel over" : "—";
  $("#tide-num").textContent = `${h.tide} / ${h.tideMax}`;
  $("#tide-orbs").innerHTML = Array.from({ length: h.tideMax }, (_, i) =>
    `<span class="orb${i < h.tide ? " full" : ""}"></span>`).join("");
  $("#end-turn").disabled = S.phase !== "deploy";
  $("#enemy-intent").textContent =
    S.phase === "ai" ? "Vess is deploying…" :
    S.phase === "clash" ? "The bell tolls — clash!" :
    e.hand.length === 0 ? "Vess has no cards left" : "Vess is watching…";
  $("#log").innerHTML = S.log.map((l) => `<li class="${l.cls}">${l.text}</li>`).join("");

  // enemy hand: face-down backs
  $("#enemy-hand").innerHTML = e.hand.map((_, i) => {
    const tilt = (i - (e.hand.length - 1) / 2) * 4;
    return `<div class="card-back" style="--tilt:${tilt}deg">≈</div>`;
  }).join("");

  // lanes
  for (const [side, who] of [["enemy", e], ["hero", h]]) {
    const wrap = $(`#${side}-lanes`);
    wrap.innerHTML = "";
    who.board.forEach((card, lane) => {
      const el = document.createElement("div");
      el.className = "lane";
      el.dataset.lane = lane;
      const canTarget = side === "hero" && S.phase === "deploy" && S.selected >= 0 && !card;
      if (canTarget) el.classList.add("targetable");
      if (side === "hero" && lane === S.laneCursor && S.phase === "deploy") el.classList.add("cursor");
      el.innerHTML = `<span class="lane-name">${LANE_NAMES[lane]}</span>` +
        (card ? "" : `<span class="lane-empty">${HOUSES[["tide", "star", "ember"][lane]].glyph}</span>`);
      if (card) el.appendChild(cardEl(card, { enemy: side === "enemy", powerShown: effectivePower(card, who) }));
      if (side === "hero") el.addEventListener("click", () => deploySelected(lane));
      wrap.appendChild(el);
    });
  }

  // hero hand: fanned, playable cards glow
  const hand = $("#hero-hand");
  hand.innerHTML = "";
  h.hand.forEach((card, i) => {
    const playable = S.phase === "deploy" && card.cost <= h.tide && h.board.some((c) => !c);
    const el = cardEl(card, { keyHint: String(i + 1) });
    el.classList.add(playable ? "playable" : "unplayable");
    if (i === S.selected) el.classList.add("selected");
    const tilt = (i - (h.hand.length - 1) / 2) * 3.2;
    const lift = Math.abs(i - (h.hand.length - 1) / 2) * 7;
    el.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    el.style.zIndex = String(i + 1);
    el.addEventListener("click", () => selectCard(i));
    hand.appendChild(el);
  });
}

/* ---------------- game flow ---------------- */
function drawCards(who, n, label) {
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) {
      who.fatigue += 2;
      who.hp -= who.fatigue;
      addLog(`${label} deck is empty — fatigue −${who.fatigue} hull!`, "bad");
      continue;
    }
    if (who.hand.length < 7) who.hand.push(who.deck.pop());
  }
}
function startDuel() {
  S.hero = newDuelist();
  S.enemy = newDuelist();
  S.round = 1; S.selected = -1; S.laneCursor = 1;
  S.damageDealt = 0; S.cardsPlayed = 0; S.log = [];
  drawCards(S.hero, 5, "Your");
  drawCards(S.enemy, 5, "Vess's");
  S.phase = "deploy";
  $("#title-screen").classList.add("hidden");
  $("#end-screen").classList.add("hidden");
  addLog("The Sunken Bell tolls. Round 1 — deploy!", "gold");
  addLog("Glowing cards are affordable. Pick one, click a lane.");
  toast("⚓ Round 1 — your deploy");
  render();
}
function selectCard(i) {
  if (S.phase !== "deploy") return;
  const card = S.hero.hand[i];
  if (!card) return;
  if (card.cost > S.hero.tide) { toast(`Not enough Tide — ${card.name} costs ${card.cost}`); return; }
  if (!S.hero.board.some((c) => !c)) { toast("All three lanes are full — call the Clash!"); return; }
  S.selected = S.selected === i ? -1 : i;
  sfx.select();
  render();
}
function onDeployAbilities(card, owner, foe, lane, ownerLabel) {
  if (card.ability === "bloom") {
    owner.hp = Math.min(MAX_HP, owner.hp + card.amount);
    addLog(`${card.name} blooms — ${ownerLabel} hull +${card.amount}.`, "good");
    sfx.heal();
  }
  if (card.ability === "surge") {
    const target = foe.board[lane];
    sfx.zap();
    if (target) {
      target.hp -= card.amount;
      addLog(`${card.name} surges ${target.name} for ${card.amount}.`, owner === S.hero ? "good" : "bad");
      if (target.hp <= 0) {
        foe.board[lane] = null;
        addLog(`${target.name} is swept away!`, "gold");
      }
    } else {
      foe.hp -= 1;
      if (owner === S.hero) S.damageDealt += 1;
      addLog(`${card.name} surges the open lane — hull −1.`, owner === S.hero ? "good" : "bad");
    }
  }
}
function deploySelected(lane) {
  if (S.phase !== "deploy" || S.selected < 0) return;
  const h = S.hero;
  if (h.board[lane]) { toast("That lane is occupied."); return; }
  const [card] = h.hand.splice(S.selected, 1);
  S.selected = -1;
  h.tide -= card.cost;
  card.justPlayed = true;
  h.board[lane] = card;
  S.cardsPlayed++;
  sfx.deploy();
  addLog(`You deploy ${card.name} (${card.power}/${card.health}) to ${LANE_NAMES[lane]}.`, "good");
  onDeployAbilities(card, h, S.enemy, lane, "your");
  setTimeout(() => { card.justPlayed = false; }, 500);
  render();
  checkEnd();
}
function aiDeployOne() {
  const e = S.enemy, h = S.hero;
  let best = null;
  e.hand.forEach((card, handIdx) => {
    if (card.cost > e.tide) return;
    e.board.forEach((occupant, lane) => {
      if (occupant) return;
      const foeCard = h.board[lane];
      let score = card.cost * 2 + card.power + card.health * 0.4;
      if (!foeCard) score += 4 + card.power * 0.6;               // open lane = hull damage
      else {
        if (card.power >= foeCard.hp) score += 5;                // trades up / kills
        if (card.health > effectivePower(foeCard, h)) score += 3; // survives the clash
        if (card.ability === "surge" && card.amount >= foeCard.hp) score += 6;
      }
      if (card.ability === "bloom" && e.hp < 18) score += 3;
      if (!best || score > best.score) best = { card, handIdx, lane, score };
    });
  });
  if (!best) return false;
  const [card] = e.hand.splice(best.handIdx, 1);
  e.tide -= card.cost;
  card.justPlayed = true;
  e.board[best.lane] = card;
  sfx.deploy();
  addLog(`Vess deploys ${card.name} (${card.power}/${card.health}) to ${LANE_NAMES[best.lane]}.`, "bad");
  onDeployAbilities(card, e, h, best.lane, "Vess's");
  setTimeout(() => { card.justPlayed = false; }, 500);
  render();
  return true;
}
function hitChampion(attacker, attackerOwner, defender, defenderOwner, lane) {
  let dmg = effectivePower(attacker, attackerOwner);
  if (defender.ability === "aegis") dmg = Math.max(0, dmg - 1);
  const excess = Math.max(0, dmg - defender.hp);
  defender.hp -= dmg;
  if (attacker.ability === "pierce" && excess > 0 && defender.hp <= 0) {
    defenderOwner.hp -= excess;
    if (attackerOwner === S.hero) S.damageDealt += excess;
    addLog(`${attacker.name} pierces through for ${excess} hull damage!`, attackerOwner === S.hero ? "good" : "bad");
  }
  return dmg;
}
async function clashLane(lane) {
  const h = S.hero, e = S.enemy;
  const mine = h.board[lane], theirs = e.board[lane];
  if (!mine && !theirs) return;
  const heroLane = laneEl("hero", lane), enemyLane = laneEl("enemy", lane);
  const heroCardEl = heroLane && heroLane.querySelector(".card");
  const enemyCardEl = enemyLane && enemyLane.querySelector(".card");

  if (mine && theirs) {
    if (heroCardEl) heroCardEl.classList.add("lunge-up");
    if (enemyCardEl) enemyCardEl.classList.add("lunge-down");
    sfx.clash();
    await sleep(430);
    const mineSwift = mine.ability === "swift", theirsSwift = theirs.ability === "swift";
    if (mineSwift && !theirsSwift) {
      const d = hitChampion(mine, h, theirs, e, lane);
      floater("−" + d, enemyLane);
      if (theirs.hp > 0) floater("−" + hitChampion(theirs, e, mine, h, lane), heroLane);
      else addLog(`${mine.name} strikes first and fells ${theirs.name}!`, "good");
    } else if (theirsSwift && !mineSwift) {
      const d = hitChampion(theirs, e, mine, h, lane);
      floater("−" + d, heroLane);
      if (mine.hp > 0) floater("−" + hitChampion(mine, h, theirs, e, lane), enemyLane);
      else addLog(`${theirs.name} strikes first and fells ${mine.name}!`, "bad");
    } else {
      const d1 = hitChampion(mine, h, theirs, e, lane);
      const d2 = hitChampion(theirs, e, mine, h, lane);
      floater("−" + d1, enemyLane);
      floater("−" + d2, heroLane);
      addLog(`${LANE_NAMES[lane]}: ${mine.name} and ${theirs.name} trade blows.`);
    }
    if (heroCardEl) heroCardEl.classList.add("shake");
    if (enemyCardEl) enemyCardEl.classList.add("shake");
    await sleep(420);
  } else if (mine) {
    if (heroCardEl) heroCardEl.classList.add("lunge-up");
    sfx.clash();
    await sleep(430);
    const dmg = effectivePower(mine, h);
    e.hp -= dmg;
    S.damageDealt += dmg;
    floater("−" + dmg + " HULL", enemyLane);
    addLog(`${mine.name} strikes Vess's hull for ${dmg}!`, "good");
    if (mine.ability === "drain") {
      h.hp = Math.min(MAX_HP, h.hp + dmg);
      floater("+" + dmg, heroLane, "heal");
      addLog(`${mine.name} drains — your hull +${dmg}.`, "good");
    }
    await sleep(380);
  } else if (theirs) {
    if (enemyCardEl) enemyCardEl.classList.add("lunge-down");
    sfx.hurt();
    await sleep(430);
    const dmg = effectivePower(theirs, e);
    h.hp -= dmg;
    floater("−" + dmg + " HULL", heroLane);
    addLog(`${theirs.name} strikes your hull for ${dmg}!`, "bad");
    if (theirs.ability === "drain") {
      e.hp = Math.min(MAX_HP, e.hp + dmg);
      floater("+" + dmg, enemyLane, "heal");
      addLog(`${theirs.name} drains — Vess's hull +${dmg}.`, "bad");
    }
    await sleep(380);
  }
  for (const [who, side] of [[h, "hero"], [e, "enemy"]]) {
    const card = who.board[lane];
    if (card && card.hp <= 0) {
      const el = laneEl(side, lane) && laneEl(side, lane).querySelector(".card");
      if (el) el.classList.add("dying");
      addLog(`${card.name} goes down with the tide.`, side === "hero" ? "bad" : "good");
      await sleep(480);
      who.board[lane] = null;
    }
  }
  render();
}
async function endTurn() {
  if (S.phase !== "deploy") return;
  S.selected = -1;
  S.phase = "ai";
  render();
  toast("♛ Admiral Vess deploys…", 1100);
  await sleep(750);
  while (aiDeployOne()) {
    if (checkEnd()) return;
    await sleep(720);
  }
  addLog("Vess is done. The bell tolls — CLASH!", "gold");
  S.phase = "clash";
  render();
  toast("★ THE CLASH ★", 1100);
  await sleep(650);
  for (let lane = 0; lane < 3; lane++) await clashLane(lane);
  if (checkEnd()) return;
  S.round++;
  for (const who of [S.hero, S.enemy]) {
    who.tideMax = Math.min(10, who.tideMax + 1);
    who.tide = who.tideMax;
  }
  drawCards(S.hero, S.hero.hand.length === 0 ? 2 : 1, "Your");
  drawCards(S.enemy, S.enemy.hand.length === 0 ? 2 : 1, "Vess's");
  if (checkEnd()) return;
  S.phase = "deploy";
  addLog(`Round ${S.round} — Tide rises to ${S.hero.tideMax}. Your deploy.`, "gold");
  toast(`⚓ Round ${S.round} — Tide ${S.hero.tideMax}`);
  render();
}
function checkEnd() {
  if (S.phase === "end") return true;
  const h = S.hero, e = S.enemy;
  if (e.hp > 0 && h.hp > 0) return false;
  S.phase = "end";
  const won = e.hp <= 0 && h.hp > 0;
  const screen = $("#end-screen");
  screen.classList.remove("hidden");
  screen.classList.toggle("lost", !won);
  $("#end-glyph").textContent = won ? "♛" : "≈";
  $("#end-title").textContent = won ? "VICTORY" : "SUNK";
  $("#end-story").textContent = won
    ? "Admiral Vess's hull splinters and the Sunken Bell rings once — for you. The Drowned Court has a new keeper, Tidecaller."
    : "Your hull gives way and the tide takes the deck. Admiral Vess keeps her bell… this time. Shuffle up and challenge her again.";
  $("#end-stats").innerHTML =
    `<div class="stat-box"><div class="v">${S.round}</div><div class="k">Rounds</div></div>` +
    `<div class="stat-box"><div class="v">${S.damageDealt}</div><div class="k">Hull damage dealt</div></div>` +
    `<div class="stat-box"><div class="v">${S.cardsPlayed}</div><div class="k">Champions deployed</div></div>` +
    `<div class="stat-box"><div class="v">${Math.max(0, h.hp)} – ${Math.max(0, e.hp)}</div><div class="k">Final hull</div></div>`;
  if (won) sfx.win(); else sfx.lose();
  render();
  return true;
}

/* ---------------- input ---------------- */
$("#play-btn").addEventListener("click", startDuel);
$("#again-btn").addEventListener("click", startDuel);
$("#end-turn").addEventListener("click", endTurn);
document.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (key === "m") { S.muted = !S.muted; toast(S.muted ? "🔇 Sound off" : "🔊 Sound on"); return; }
  if (S.phase === "title" && (key === "enter" || key === " ")) { ev.preventDefault(); startDuel(); return; }
  if (S.phase === "end" && (key === "r" || key === "enter")) { startDuel(); return; }
  if (S.phase !== "deploy") return;
  if (/^[1-7]$/.test(key)) selectCard(Number(key) - 1);
  else if (key === "q") deploySelected(0);
  else if (key === "w") deploySelected(1);
  else if (key === "e") deploySelected(2);
  else if (key === "arrowleft") { S.laneCursor = Math.max(0, S.laneCursor - 1); render(); }
  else if (key === "arrowright") { S.laneCursor = Math.min(2, S.laneCursor + 1); render(); }
  else if (key === "enter") { if (S.selected >= 0) deploySelected(S.laneCursor); else endTurn(); }
  else if (key === " ") { ev.preventDefault(); endTurn(); }
  else if (key === "escape") { S.selected = -1; render(); }
});

/* ---------------- title fan + screenshot states ----------------
   ?screen=table|win|loss builds a fixed mid-duel position so screenshots show the real
   table, hands, costs, hull totals and both end screens. Normal play ignores the param. */
function buildTitleFan() {
  const fan = $("#title-fan");
  const showcase = ["levi", "phoenix", "treant", "dragon", "oracle"];
  fan.innerHTML = "";
  showcase.forEach((id, i) => {
    const el = cardEl(makeCard(id));
    el.style.transform = `rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 12}px)`;
    el.style.zIndex = String(5 - Math.abs(i - 2));
    fan.appendChild(el);
  });
}
function screenshotState(kind) {
  S.hero = newDuelist(); S.enemy = newDuelist();
  const h = S.hero, e = S.enemy;
  h.deck = h.deck.slice(0, 11); e.deck = e.deck.slice(0, 12);
  h.board = [makeCard("knight"), makeCard("captain"), null];
  h.board[0].hp = 3;
  e.board = [makeCard("ash"), makeCard("bramble"), makeCard("archer")];
  e.board[1].hp = 4;
  h.hand = ["magma", "oracle", "sprite", "pup", "levi"].map(makeCard);
  e.hand = ["mist", "imp", "warden", "kelp"].map(makeCard);
  h.tideMax = 8; h.tide = 6; e.tideMax = 8; e.tide = 2;
  h.hp = 21; e.hp = 17;
  S.round = 6; S.damageDealt = 19; S.cardsPlayed = 7;
  S.phase = "deploy"; S.selected = 0; S.laneCursor = 2;
  S.log = [
    { text: "Round 6 — Tide rises to 8. Your deploy.", cls: "gold" },
    { text: "Star Archer strikes your hull for 4!", cls: "bad" },
    { text: "Moon Captain and Bramble Guard trade blows.", cls: "" },
    { text: "You deploy Moon Captain (4/4) to Bell Lane.", cls: "good" },
    { text: "Vess deploys Star Archer (4/2) to Starboard Lane.", cls: "bad" },
    { text: "Thorn Knight strikes first and fells Cinder Imp!", cls: "good" },
  ];
  $("#title-screen").classList.add("hidden");
  render();
  if (kind === "win") { e.hp = 0; h.hp = 14; S.phase = "clash"; checkEnd(); }
  if (kind === "loss") { h.hp = 0; e.hp = 9; S.phase = "clash"; checkEnd(); }
}
buildTitleFan();
const screenParam = new URLSearchParams(location.search).get("screen");
if (screenParam === "table" || screenParam === "win" || screenParam === "loss") {
  screenshotState(screenParam);
} else {
  drawCards(S.hero, 5, "Your");
  drawCards(S.enemy, 5, "Vess's");
  addLog("The Sunken Bell tolls. Round 1 — deploy!", "gold");
  render();
}
