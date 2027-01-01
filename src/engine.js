// Spiellogik ohne DOM, damit sie testbar bleibt.
import { CARDS, DECKS } from './questions.js';

export const MIX_SIZE = 20;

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
export const visibleDecks = (mode) => DECKS.filter((d) => deckCards(d.id, mode).length > 0);

/** Ungesehene Karten zuerst, danach die bekannten. */
const freshFirst = (cards, seen, rnd) => {
  const mixed = shuffle(cards, rnd);
  return [...mixed.filter((c) => !seen.has(c.id)), ...mixed.filter((c) => seen.has(c.id))];
};

export const buildDeck = (deckId, mode, seen, rnd) =>
  freshFirst(deckCards(deckId, mode), seen, rnd).map((c) => c.id);

/** Bunter Mix: 20 Karten, von leicht nach tief. 18+ kommt nie ungefragt vor. */
export function buildMix(mode, seen, unlocked, rnd) {
  const pool = CARDS.filter((c) => fits(c, mode) && !c.deck.adult && (c.deck.free || unlocked));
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
