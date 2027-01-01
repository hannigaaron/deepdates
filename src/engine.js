// Spiellogik ohne DOM, damit sie testbar bleibt.
import { CARDS, DECKS } from './questions.js';

export const MIX_SIZE = 20;
export const MAX_PLAYERS = 12;

// decks: passende Decks in Anzeigereihenfolge. mix: Decks, aus denen der Bunte Mix zieht.
export const OCCASIONS = {
  date: { title: 'Date', home: 'Euer Date', text: 'Nur ihr zwei.', min: 2, max: 2,
    decks: ['warm', 'du', 'wenn', 'liebe', 'haut', 'nacht'], mix: ['warm', 'du', 'echt', 'wenn', 'liebe'] },
  talk: { title: 'Deep Talk', home: 'Euer Deep Talk', text: 'Ehrlich reden, ab zwei.', min: 2, max: MAX_PLAYERS,
    decks: ['echt', 'du', 'wenn', 'wunde', 'liebe', 'wir'], mix: ['warm', 'du', 'echt', 'wenn', 'liebe', 'wunde'] },
  gruppe: { title: 'Gruppe', home: 'Eure Runde', text: 'Freunde, ab drei.', min: 3, max: MAX_PLAYERS,
    decks: ['warm', 'runde', 'echt', 'volle', 'wenn'], mix: ['warm', 'runde', 'echt', 'volle', 'wenn'] },
  party: { title: 'Party', home: 'Eure Party', text: 'Direkt und frech, ab drei.', min: 3, max: MAX_PLAYERS,
    decks: ['runde', 'volle', 'wenn', 'nacht', 'haut'], mix: ['warm', 'runde', 'volle', 'wenn'] },
};

export const modeFor = (count) => (count > 2 ? 'g' : 'p');
export const clampCount = (occasion, count) =>
  Math.min(OCCASIONS[occasion].max, Math.max(OCCASIONS[occasion].min, count));

/** Wer fragt und wer antwortet bei Karte pos. Jede Person kommt reihum dran. */
export const turnAt = (pos, first, count) => ({
  asks: (pos + first) % count,
  answers: (pos + first + 1) % count,
});

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** mode: 'p' zu zweit, 'g' in der Runde */
export const fits = (card, mode) => !card.mode || card.mode === mode;
export const deckCards = (deckId, mode) => CARDS.filter((c) => c.deck.id === deckId && fits(c, mode));

/** Passende Decks zum Anlass zuerst, der Rest getrennt. Leere Decks fallen weg. */
export function decksFor(occasion, mode) {
  const { decks } = OCCASIONS[occasion];
  const visible = DECKS.filter((d) => deckCards(d.id, mode).length > 0);
  return {
    match: decks.map((id) => visible.find((d) => d.id === id)).filter(Boolean),
    rest: visible.filter((d) => !decks.includes(d.id)),
  };
}

/** Ungesehene Karten zuerst, danach die bekannten. */
const freshFirst = (cards, seen, rnd) => {
  const mixed = shuffle(cards, rnd);
  return [...mixed.filter((c) => !seen.has(c.id)), ...mixed.filter((c) => seen.has(c.id))];
};

export const buildDeck = (deckId, mode, seen, rnd) =>
  freshFirst(deckCards(deckId, mode), seen, rnd).map((c) => c.id);

/** Bunter Mix: 20 Karten, von leicht nach tief. 18+ kommt nie ungefragt vor. */
export function buildMix(occasion, mode, seen, unlocked, rnd) {
  const { mix } = OCCASIONS[occasion];
  const pool = CARDS.filter((c) => mix.includes(c.deck.id) && fits(c, mode) && (c.deck.free || unlocked));
  return freshFirst(pool, seen, rnd)
    .slice(0, MIX_SIZE)
    .sort((a, b) => a.deck.depth - b.deck.depth)
    .map((c) => c.id);
}

const DAILY = CARDS.filter((c) => c.deck.free && !c.mode);
/** Gleiche Frage für alle am selben Kalendertag. Schrittweite 7 mischt die Decks. */
export function dailyCard(date = new Date()) {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  return DAILY[(day * 7) % DAILY.length];
}
