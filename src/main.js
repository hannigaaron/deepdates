import './style.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { byId, CARDS, DECKS } from './questions.js';
import { buildDeck, buildMix, dailyCard, deckCards, visibleDecks } from './engine.js';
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

const names = () => state.names.split(',').map((n) => n.trim()).filter(Boolean);
const open = (deck) => deck.free || isUnlocked();
const toggleSaved = (id) =>
  save({ saved: state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [...state.saved, id] });

/* ---------- Start ---------- */

function home() {
  const daily = dailyCard();
  const s = state.session;
  const decks = visibleDecks(state.mode);
  app.className = 'home';
  app.innerHTML = `
    <header>
      <span class="brand">Deep Dates<i></i></span>
      <nav>
        <button class="round" data-do="saved" aria-label="Gemerkte Fragen">${ICONS.heart}${state.saved.length ? `<b>${state.saved.length}</b>` : ''}</button>
        <button class="round" data-do="menu" aria-label="Menü">${ICONS.menu}</button>
      </nav>
    </header>
    <section class="hero">
      <div class="intro">
        <h1>Fragen, die ihr euch sonst nicht stellt.</h1>
        <div class="switch" role="group" aria-label="Wer spielt?">
          <button data-mode="p" aria-pressed="${state.mode === 'p'}">Zu zweit</button>
          <button data-mode="g" aria-pressed="${state.mode === 'g'}">In der Runde</button>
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
        ${s ? `<button class="ghost" data-do="resume">Weiter bei Karte ${s.pos + 1} von ${s.ids.length}</button>` : ''}
        <p>20 Karten, von leicht nach tief. Ohne 18+.</p>
      </div>
    </section>
    <section aria-labelledby="decks-title">
      <h2 id="decks-title">Alle Decks</h2>
      <div class="decks">${decks.map(deckTile).join('')}</div>
    </section>
    ${isUnlocked() ? '' : `
    <section class="offer">
      <div><h2>${PAID_COUNT} weitere Fragen</h2><p>Fünf Decks, einmal zahlen, kein Abo.</p></div>
      <button class="cta dark" data-do="paywall">Freischalten für ${esc(price())}</button>
    </section>`}`;
}

function deckTile(deck) {
  const cards = deckCards(deck.id, state.mode);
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
  // Startspieler auslosen, damit nicht immer dieselbe Person beginnt.
  save({ session: { ids, title, pos: 0, first: Math.floor(Math.random() * 12) } });
  play();
}

function openDeck(id) {
  const deck = DECKS.find((d) => d.id === id);
  if (!open(deck)) return paywall(deck);
  if (deck.adult && !state.adult) return adultGate(deck);
  start(buildDeck(id, state.mode, new Set(state.seen)), deck.title);
}

function play(dir = 1) {
  const s = state.session;
  const card = byId.get(s.ids[s.pos]);
  if (!card) return finish();
  if (!state.seen.includes(card.id)) save({ seen: [...state.seen, card.id] });
  const who = names();
  const turn = who.length ? `${who[(s.pos + s.first) % who.length]} antwortet` : s.title;
  const tone = card.deck.free ? 'white' : 'black';
  app.className = 'game';
  app.innerHTML = `
    <header>
      <button class="round" data-do="quit" aria-label="Spiel verlassen">${ICONS.close}</button>
      <p class="turn">${esc(turn)}</p>
      <span class="count">${s.pos + 1} von ${s.ids.length}</span>
    </header>
    <div class="bar"><i style="width:${((s.pos + 1) / s.ids.length) * 100}%"></i></div>
    <div class="table">
      <div class="under"></div>
      <div class="flip ${dir > 0 ? 'in' : 'in-back'}" id="flip">
        <div class="card ${tone} front">
          <small>${card.deck.title}</small>
          <strong class="${sizeOf(card.q)}" id="question" tabindex="-1">${card.q}</strong>
          <small>Antippen zum Nachhaken</small>
        </div>
        <div class="card pink rear" aria-hidden="true">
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
    <div class="card pink"><small>${esc(s.title)}</small>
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
  const sample = deckCards((deck ?? paid[0]).id, deck ? state.mode : 'p')[0];
  const draw = () => show('Alle Decks freischalten', `
    <div class="card black sample"><small>${sample.deck.title}</small><strong class="m">${sample.q}</strong></div>
    <ul class="list">${paid.map((d) => `<li><b>${d.title}${d.adult ? ' <em>18+</em>' : ''}</b><span>${d.cards.length} Fragen</span></li>`).join('')}</ul>
    <button class="cta" data-do="buy">Einmalig ${esc(price())} zahlen</button>
    <p class="fine">Kein Abo. ${PAID_COUNT} Fragen dauerhaft.${__PREVIEW__ ? ' <b>Vorschau: Es wird kein Geld abgebucht.</b>' : ''}</p>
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
    <label for="names">Namen, mit Komma getrennt</label>
    <input id="names" autocomplete="off" maxlength="200" placeholder="Mia, Ben" value="${esc(state.names)}">
    <p class="fine">Die Karte zeigt dann, wer antwortet.</p>
    ${canRemind ? `<label class="check"><input type="checkbox" id="remind" ${state.reminder ? 'checked' : ''}> Frage des Tages um 19 Uhr</label>` : ''}
    <button class="ghost" data-do="reset-seen">Gespielte Fragen zurücksetzen</button>
    <button class="ghost" data-do="restore">Kauf wiederherstellen</button>
    ${__PREVIEW__ && isUnlocked() ? '<button class="ghost" data-do="relock">Vorschau: Decks wieder sperren</button>' : ''}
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
  menu,
  saved: savedSheet,
  paywall: () => paywall(),
  close: () => sheet.close(),
  mix: () => start(buildMix(state.mode, new Set(state.seen), isUnlocked()), 'Bunter Mix'),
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
  const { do: name, mode, deck, adult, unsave } = b.dataset;
  if (mode) {
    save({ mode });
    home();
    $(`[data-mode=${mode}]`).focus({ preventScroll: true });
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

sheet.addEventListener('input', (e) => {
  if (e.target.id === 'names') save({ names: e.target.value });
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
    else if (app.classList.contains('home')) App.exitApp();
    else home();
  });
}

home();
initPurchases()
  .catch(() => {}) // Ohne Store bleibt die Gratisversion spielbar.
  .then(() => {
    if (app.classList.contains('home')) home();
  });
if (canRemind && state.reminder) scheduleReminders().catch(() => {});
