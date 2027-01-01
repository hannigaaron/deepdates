import './style.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { byId, CARDS, DECKS } from './questions.js';
import { buildDeck, buildMix, clampCount, dailyCard, deckCards, decksFor, modeFor, OCCASIONS, turnAt } from './engine.js';
import { state, save } from './store.js';
import { buy, initPurchases, isUnlocked, preparePrice, price, resetPreview, restore } from './purchases.js';
import { canRemind, scheduleReminders, setReminder } from './reminders.js';

const $ = (s, root = document) => root.querySelector(s);
const app = $('#app');
const sheet = $('#sheet');
const native = Capacitor.isNativePlatform();
const PAID_COUNT = CARDS.filter((c) => !c.deck.free).length;
const PRIVACY = import.meta.env.VITE_PRIVACY_URL;
const IMPRINT = import.meta.env.VITE_IMPRINT_URL;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONS = {
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  heart: icon('<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'),
  share: icon('<path d="M12 15V4M8 7.5 12 3.5l4 4M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12"/>'),
  back: icon('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
  minus: icon('<path d="M6 12h12"/>'),
  plus: icon('<path d="M12 6v12M6 12h12"/>'),
  date: icon('<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'),
  talk: icon('<path d="M20 11.5a7.5 7 0 0 1-11 6.2L4.5 19l1.3-3.8A7 7 0 1 1 20 11.5z"/>'),
  gruppe: icon('<circle cx="12" cy="8" r="3"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M6.5 19a5.5 5.5 0 0 1 11 0M2 16.5A3.5 3.5 0 0 1 5 15M22 16.5A3.5 3.5 0 0 0 19 15"/>'),
  party: icon('<path d="M5 20 9 9l6 6zM14 4v2M19 5l-2 2M20 11h-2M14 10a4 4 0 0 1 4-1"/>'),
  menu: icon('<path d="M4 8h16M4 16h16"/>'),
};

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
const buzz = () => native && Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});

const mode = () => modeFor(state.count);
/** Namen der Runde. Leere Felder werden zu „Person 2“, ganz ohne Namen bleibt die Liste leer. */
function roster() {
  const list = Array.from({ length: state.count }, (_, i) => (state.players[i] ?? '').trim());
  return list.some(Boolean) ? list.map((n, i) => n || `Person ${i + 1}`) : [];
}
const listing = (n) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`);
const open = (deck) => deck.free || isUnlocked();
const toggleSaved = (id) =>
  save({ saved: state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [...state.saved, id] });

// Gleiche Form wie assets/icon.svg, mit Kontur für den weißen Hintergrund.
const LOGO = '<svg viewBox="225 190 575 645" aria-hidden="true"><rect x="322" y="232" width="420" height="560" rx="78" fill="#ff4d94" transform="rotate(14 532 512)"/><g transform="rotate(-7 502 512)"><rect x="292" y="232" width="420" height="560" rx="78" fill="#fff" stroke="#0b0b0c" stroke-width="26"/><g fill="#0b0b0c"><ellipse cx="502" cy="440" rx="138" ry="92"/><circle cx="376" cy="448" r="50"/><circle cx="412" cy="384" r="54"/><circle cx="498" cy="358" r="62"/><circle cx="584" cy="384" r="54"/><circle cx="628" cy="448" r="50"/><circle cx="582" cy="504" r="52"/><circle cx="500" cy="518" r="54"/><circle cx="420" cy="504" r="50"/><circle cx="414" cy="614" r="30"/><circle cx="364" cy="684" r="18"/></g><path d="M502 480c-13-7-38-25-38-49a20.5 20.5 0 0 1 38-11 20.5 20.5 0 0 1 38 11c0 24-25 42-38 49z" fill="#ff4d94"/></g></svg>';
const brand = `<span class="brand">${LOGO}Deep Dates</span>`;
const resumeButton = () => {
  const s = state.session;
  return s ? `<button class="ghost" data-do="resume">Weiter bei Karte ${s.pos + 1} von ${s.ids.length}</button>` : '';
};

/* ---------- Einstieg: Anlass, dann Mitspieler ---------- */

function chooseOccasion() {
  app.className = 'setup';
  app.innerHTML = `
    <header>${brand}</header>
    <div class="ask"><h1>Was habt ihr heute vor?</h1><p>Die Fragen richten sich danach.</p></div>
    <div class="occasions">${Object.entries(OCCASIONS).map(([id, o], i) => `
      <button class="occasion ${i % 3 ? 'white' : 'black'}" data-occasion="${id}">
        ${ICONS[id]}<strong>${o.title}</strong><span>${o.text}</span>
      </button>`).join('')}</div>
    ${resumeButton()}`;
  scrollTo(0, 0);
}

function choosePlayers() {
  const o = OCCASIONS[state.occasion];
  app.className = 'setup';
  app.innerHTML = `
    <header><button class="round" data-do="occasion" aria-label="Zurück zum Anlass">${ICONS.back}</button><b>${o.title}</b></header>
    <div class="ask"><h1>${o.max === 2 ? 'Wer seid ihr zwei?' : 'Wer spielt mit?'}</h1><p>Die Karte zeigt, wer fragt und wer antwortet. Namen sind freiwillig.</p></div>
    <form id="players">
      ${o.max === 2 ? '' : `<div class="stepper">
        <span id="count-label">Mitspieler</span>
        <button type="button" class="round" data-do="fewer" aria-label="Eine Person weniger">${ICONS.minus}</button>
        <output id="count" aria-live="polite" aria-labelledby="count-label"></output>
        <button type="button" class="round" data-do="more" aria-label="Eine Person mehr">${ICONS.plus}</button>
      </div>`}
      <div id="rows"></div>
      <button class="cta">Weiter zu den Decks</button>
    </form>`;
  playerRows();
  scrollTo(0, 0);
}

function playerRows() {
  const { min, max } = OCCASIONS[state.occasion];
  $('#rows').innerHTML = Array.from({ length: state.count }, (_, i) => `
    <div class="row">
      <input id="player-${i}" data-player="${i}" aria-label="Name von Person ${i + 1}" placeholder="Person ${i + 1}"
        maxlength="16" autocomplete="off" autocapitalize="words" enterkeyhint="${i + 1 < state.count ? 'next' : 'done'}" value="${esc(state.players[i] ?? '')}">
      ${state.count > min ? `<button type="button" class="round" data-remove="${i}" aria-label="Person ${i + 1} entfernen">${ICONS.close}</button>` : ''}
    </div>`).join('');
  if (max === 2) return;
  $('#count').textContent = state.count;
  $('[data-do=fewer]').disabled = state.count <= min;
  $('[data-do=more]').disabled = state.count >= max;
}

function setCount(count) {
  save({ count: clampCount(state.occasion, count) });
  playerRows();
}

/* ---------- Decks ---------- */

function home() {
  const daily = dailyCard();
  const o = OCCASIONS[state.occasion];
  const { match, rest } = decksFor(state.occasion, mode());
  const who = roster();
  app.className = 'home';
  app.innerHTML = `
    <header>
      ${brand}
      <nav>
        <button class="round" data-do="saved" aria-label="Gemerkte Fragen">${ICONS.heart}${state.saved.length ? `<b>${state.saved.length}</b>` : ''}</button>
        <button class="round" data-do="menu" aria-label="Menü">${ICONS.menu}</button>
      </nav>
    </header>
    <section class="hero">
      <div class="intro">
        <h1>${o.home}</h1>
        <p>${who.length ? esc(listing(who)) : `${state.count} Personen`}</p>
        <div class="change">
          <button data-do="occasion">Anlass ändern</button>
          <button data-do="players">Mitspieler ändern</button>
        </div>
      </div>
      <div class="fan"><span></span><span></span>
        <button class="card white" data-do="daily">
          <small>Frage des Tages</small>
          <strong class="${sizeOf(daily.q)}">${daily.q}</strong>
          <small>Antippen und antworten</small>
        </button>
      </div>
      <div class="start">
        <button class="cta" data-do="mix">Bunten Mix starten</button>
        ${resumeButton()}
        <p>20 Karten, von leicht nach tief. Ohne 18+.</p>
      </div>
    </section>
    <section aria-labelledby="decks-title">
      <h2 id="decks-title">Passt dazu</h2>
      <div class="decks">${match.map(deckTile).join('')}</div>
    </section>
    ${rest.length ? `<section aria-labelledby="rest-title">
      <h2 id="rest-title">Weitere Decks</h2>
      <div class="decks">${rest.map(deckTile).join('')}</div>
    </section>` : ''}
    ${isUnlocked() ? '' : `
    <section class="offer">
      <div><h2>${PAID_COUNT} weitere Fragen</h2><p>${DECKS.filter((d) => !d.free).length} Decks, einmal zahlen, kein Abo.</p></div>
      <button class="cta" data-do="paywall">Freischalten für ${esc(price())}</button>
    </section>`}`;
}

function deckTile(deck) {
  const cards = deckCards(deck.id, mode());
  const seen = cards.filter((c) => state.seen.includes(c.id)).length;
  const locked = !open(deck);
  return `<button class="deck ${deck.free ? 'white' : 'black'}" data-deck="${deck.id}">
    <span class="tags">${deck.adult ? '<em>18+</em>' : ''}${locked ? `<i title="Gesperrt">${ICONS.lock}</i>` : ''}</span>
    <strong>${deck.title}</strong>
    <span>${deck.text}</span>
    <small>${locked ? `${cards.length} Fragen` : `${seen} von ${cards.length} gespielt`}</small>
  </button>`;
}

/* ---------- Spiel ---------- */

const sizeOf = (text) => (text.length > 85 ? 's' : text.length > 55 ? 'm' : 'l');

function start(ids, title) {
  const players = roster();
  // Startperson auslosen, damit nicht immer dieselbe beginnt.
  save({ session: { ids, title, players, pos: 0, first: Math.floor(Math.random() * state.count) } });
  play();
}

function openDeck(id) {
  const deck = DECKS.find((d) => d.id === id);
  if (!open(deck)) return paywall(deck);
  if (deck.adult && !state.adult) return adultGate(deck);
  start(buildDeck(id, mode(), new Set(state.seen)), deck.title);
}

function play(dir = 1) {
  const s = state.session;
  const card = byId.get(s.ids[s.pos]);
  if (!card) return finish();
  if (!state.seen.includes(card.id)) save({ seen: [...state.seen, card.id] });
  const who = s.players;
  const t = turnAt(s.pos, s.first, who.length || 2);
  const [front, rear] = card.deck.free ? ['white', 'black'] : ['black', 'white'];
  app.className = 'game';
  app.innerHTML = `
    <header>
      <button class="round" data-do="quit" aria-label="Spiel verlassen">${ICONS.close}</button>
      <p class="title">${esc(s.title)}</p>
      <span class="count">${s.pos + 1} von ${s.ids.length}</span>
    </header>
    <div class="bar"><i style="width:${((s.pos + 1) / s.ids.length) * 100}%"></i></div>
    ${who.length ? `<p class="turn"><span>${esc(who[t.asks])}</span> fragt <span>${esc(who[t.answers])}</span></p>` : ''}
    <div class="table">
      <div class="under"></div>
      <div class="flip ${dir > 0 ? 'in' : 'in-back'}" id="flip">
        <div class="card ${front} front">
          <small>${card.deck.title}</small>
          <strong class="${sizeOf(card.q)}" id="question" tabindex="-1">${card.q}</strong>
          <small>Antippen zum Nachhaken</small>
        </div>
        <div class="card ${rear} rear" aria-hidden="true">
          <small>Nachhaken</small>
          <strong class="${sizeOf(card.more)}">${card.more}</strong>
          <small>Antippen für die Frage</small>
        </div>
      </div>
    </div>
    <footer>
      <button class="round" data-do="prev" aria-label="Vorherige Karte" ${s.pos ? '' : 'disabled'}>${ICONS.back}</button>
      <button class="round like" data-do="like" aria-label="Frage merken" aria-pressed="${state.saved.includes(card.id)}">${ICONS.heart}</button>
      <button class="round" data-do="share" aria-label="Frage teilen">${ICONS.share}</button>
      <button class="cta" data-do="next">${s.pos + 1 === s.ids.length ? 'Fertig' : 'Nächste'}</button>
    </footer>`;
  swipe($('#flip'));
  $('#question').focus({ preventScroll: true });
}

function flip() {
  const el = $('#flip');
  const on = el.classList.toggle('turned');
  $('.front', el).setAttribute('aria-hidden', on);
  $('.rear', el).setAttribute('aria-hidden', !on);
  buzz();
}

function step(by) {
  const s = state.session;
  if (!s || s.pos + by < 0) return;
  save({ session: { ...s, pos: s.pos + by } });
  buzz();
  play(by);
}

function swipe(el) {
  let x0 = null;
  let dx = 0;
  el.addEventListener('pointerdown', (e) => {
    x0 = e.clientX;
    dx = 0;
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
  });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    el.style.translate = `${dx}px`;
    el.style.rotate = `${dx / 28}deg`;
  });
  const end = (e) => {
    if (x0 === null) return;
    x0 = null;
    el.classList.remove('drag');
    const back = dx > 0;
    if (e.type === 'pointerup' && Math.abs(dx) > 80 && !(back && state.session.pos === 0)) {
      return step(back ? -1 : 1);
    }
    el.style.translate = el.style.rotate = '';
    if (e.type === 'pointerup' && Math.abs(dx) < 8) flip();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function finish() {
  const s = state.session;
  const liked = s.ids.filter((id) => state.saved.includes(id)).length;
  save({ session: null });
  app.className = 'end';
  app.innerHTML = `
    <div class="card black"><small>${esc(s.title)}</small>
      <strong class="l">Ihr habt ${s.ids.length === 1 ? 'eine Frage' : `${s.ids.length} Fragen`} gespielt.</strong>
      <small>${liked ? `${liked} davon gemerkt` : 'Legt die Handys weg und redet weiter.'}</small></div>
    ${isUnlocked() ? '' : `<button class="cta" data-do="paywall">${PAID_COUNT} weitere Fragen ansehen</button>`}
    <button class="${isUnlocked() ? 'cta' : 'ghost'}" data-do="home">Zurück zu den Decks</button>`;
}

/* ---------- Dialoge ---------- */

function show(title, body) {
  sheet.innerHTML = `<button class="round x" data-do="close" aria-label="Schließen">${ICONS.close}</button>
    <h2 id="sheet-title">${title}</h2>${body}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

async function paywall(deck) {
  const paid = DECKS.filter((d) => !d.free);
  const sample = deckCards((deck ?? paid[0]).id, deck ? mode() : 'p')[0];
  const draw = () => show('Alle Decks freischalten', `
    <div class="card black sample"><small>${sample.deck.title}</small><strong class="m">${sample.q}</strong></div>
    <ul class="list">${paid.map((d) => `<li><b>${d.title}${d.adult ? ' <em>18+</em>' : ''}</b><span>${d.cards.length} Fragen</span></li>`).join('')}</ul>
    <button class="cta" data-do="buy">Einmalig ${esc(price())} zahlen</button>
    <p class="fine">Kein Abo. ${PAID_COUNT} Fragen dauerhaft.${__PREVIEW__ ? ' <b>Testversion: Es wird kein Geld abgebucht.</b>' : ''}</p>
    <button class="ghost" data-do="restore">Kauf wiederherstellen</button>`);
  const before = price();
  draw();
  await preparePrice();
  if (price() !== before && $('[data-do=buy]', sheet)) draw();
}

function adultGate(deck) {
  show('Nur für Erwachsene', `
    <p>„${deck.title}“ enthält offene Fragen zu Sex und Körper.</p>
    <p>Jede Person darf jede Karte überspringen, ohne einen Grund zu nennen.</p>
    <button class="cta" data-adult="${deck.id}">Wir sind alle mindestens 18</button>
    <button class="ghost" data-do="close">Zurück</button>`);
}

function savedSheet() {
  const cards = state.saved.map((id) => byId.get(id)).filter((c) => c && open(c.deck));
  show('Gemerkte Fragen', cards.length
    ? `<ul class="list saved">${cards.map((c) => `<li><span><small>${c.deck.title}</small>${c.q}</span>
        <button class="round" data-unsave="${c.id}" aria-label="Aus der Liste entfernen">${ICONS.close}</button></li>`).join('')}</ul>
      <button class="cta" data-do="play-saved">Diese Fragen spielen</button>`
    : '<p>Tippe im Spiel auf das Herz. Die Frage landet dann hier.</p>');
}

function menu() {
  show('Einstellungen', `
    ${canRemind ? `<label class="check"><input type="checkbox" id="remind" ${state.reminder ? 'checked' : ''}> Frage des Tages um 19 Uhr</label>` : ''}
    <button class="ghost" data-do="reset-seen">Gespielte Fragen zurücksetzen</button>
    <button class="ghost" data-do="restore">Kauf wiederherstellen</button>
    ${__PREVIEW__ && isUnlocked() ? '<button class="ghost" data-do="relock">Testversion: Decks wieder sperren</button>' : ''}
    ${PRIVACY || IMPRINT ? `<p class="links">${PRIVACY ? `<a href="${esc(PRIVACY)}" target="_blank" rel="noopener">Datenschutz</a>` : ''}${IMPRINT ? `<a href="${esc(IMPRINT)}" target="_blank" rel="noopener">Impressum</a>` : ''}</p>` : ''}
    <p class="fine">Namen und gemerkte Fragen bleiben auf diesem Gerät.</p>`);
}

async function shareCard() {
  const s = state.session;
  const text = `„${byId.get(s.ids[s.pos]).q}“\nAus Deep Dates`;
  if (native) return Share.share({ text }).catch(() => {});
  try {
    await navigator.clipboard.writeText(text);
    toast('Frage kopiert');
  } catch {
    toast('Kopieren hat nicht geklappt');
  }
}

const MESSAGES = {
  unavailable: 'Der Store ist gerade nicht erreichbar',
  error: 'Das hat nicht geklappt. Versuch es noch einmal.',
  none: 'Kein früherer Kauf gefunden',
};

async function checkout(button, action, done) {
  button.disabled = true;
  const result = await action();
  button.disabled = false;
  if (result === 'ok') {
    sheet.close();
    home();
    toast(done);
  } else if (MESSAGES[result]) toast(MESSAGES[result]);
}

/* ---------- Eingaben ---------- */

const actions = {
  home,
  occasion: chooseOccasion,
  players: choosePlayers,
  fewer: () => setCount(state.count - 1),
  more: () => setCount(state.count + 1),
  menu,
  saved: savedSheet,
  paywall: () => paywall(),
  close: () => sheet.close(),
  mix: () => start(buildMix(state.occasion, mode(), new Set(state.seen), isUnlocked()), 'Bunter Mix'),
  daily: () => start([dailyCard().id], 'Frage des Tages'),
  resume: () => play(),
  quit: home,
  next: () => step(1),
  prev: () => step(-1),
  like: (b) => {
    const s = state.session;
    toggleSaved(s.ids[s.pos]);
    b.setAttribute('aria-pressed', state.saved.includes(s.ids[s.pos]));
    buzz();
  },
  share: shareCard,
  'play-saved': () => {
    const ids = state.saved.filter((id) => byId.has(id) && open(byId.get(id).deck));
    sheet.close();
    start(ids, 'Gemerkte Fragen');
  },
  'reset-seen': () => {
    save({ seen: [] });
    sheet.close();
    home();
    toast('Alle Fragen gelten wieder als neu');
  },
  buy: (b) => checkout(b, buy, 'Alle Decks sind offen'),
  restore: (b) => checkout(b, restore, 'Kauf wiederhergestellt'),
  relock: () => {
    resetPreview();
    save({ session: null });
    sheet.close();
    home();
  },
};

document.addEventListener('click', (e) => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('button');
  if (!b) return;
  const { do: name, occasion, remove, deck, adult, unsave } = b.dataset;
  if (occasion) {
    save({ occasion, count: clampCount(occasion, state.count) });
    choosePlayers();
  } else if (remove) {
    save({ players: state.players.filter((_, i) => i !== Number(remove)) });
    setCount(state.count - 1);
  } else if (deck) openDeck(deck);
  else if (adult) {
    save({ adult: true });
    sheet.close();
    openDeck(adult);
  } else if (unsave) {
    toggleSaved(unsave);
    savedSheet();
  } else actions[name]?.(b);
});

app.addEventListener('input', (e) => {
  const { player } = e.target.dataset;
  if (player === undefined) return;
  const players = Array.from({ length: Math.max(state.players.length, state.count) }, (_, i) => state.players[i] ?? '');
  players[player] = e.target.value;
  save({ players });
});
// Enter springt zum nächsten Namen, beim letzten geht es weiter.
app.addEventListener('keydown', (e) => {
  const { player } = e.target.dataset;
  if (e.key !== 'Enter' || player === undefined) return;
  const next = $(`#player-${Number(player) + 1}`);
  if (!next) return;
  e.preventDefault();
  next.focus();
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  home();
  scrollTo(0, 0);
});
sheet.addEventListener('change', async (e) => {
  if (e.target.id !== 'remind') return;
  const wanted = e.target.checked;
  const on = await setReminder(wanted).catch(() => false);
  save({ reminder: on });
  e.target.checked = on;
  if (wanted && !on) toast('Erlaube Mitteilungen in den Einstellungen deines Handys');
});
sheet.addEventListener('close', () => {
  if (app.classList.contains('home')) home();
});

document.addEventListener('keydown', (e) => {
  if (!app.classList.contains('game') || sheet.open) return;
  if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    flip();
  }
});

if (native) {
  App.addListener('backButton', () => {
    if (sheet.open) sheet.close();
    else if ($('[data-occasion]')) App.exitApp();
    else if (app.classList.contains('game') || app.classList.contains('end')) home();
    else chooseOccasion();
  });
}

chooseOccasion();
initPurchases()
  .catch(() => {}) // Ohne Store bleibt die Gratisversion spielbar.
  .then(() => {
    if (app.classList.contains('home')) home();
  });
if (canRemind && state.reminder) scheduleReminders().catch(() => {});
