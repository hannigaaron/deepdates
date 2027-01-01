import { expect, test } from 'vitest';
import { CARDS, DECKS, byId } from '../src/questions.js';
import { buildDeck, buildMix, dailyCard, deckCards, fits, MIX_SIZE } from '../src/engine.js';

const none = new Set();

test('50 Fragen gratis, 100 im Vollzugang', () => {
  expect(CARDS.filter((c) => c.deck.free)).toHaveLength(50);
  expect(CARDS.filter((c) => !c.deck.free)).toHaveLength(100);
});

test('keine doppelten Fragen, keine leeren Felder, keine Gedankenstriche', () => {
  expect(byId.size).toBe(150);
  expect(new Set(CARDS.map((c) => c.q)).size).toBe(150);
  expect(new Set(CARDS.map((c) => c.more)).size).toBe(150);
  for (const c of CARDS) {
    expect(c.q.length).toBeGreaterThan(10);
    expect(c.more).toMatch(/[.?]$/);
    expect(c.q + c.more).not.toMatch(/[–—;]/);
    expect([undefined, 'p', 'g']).toContain(c.mode);
  }
});

test('Mix ohne Kauf enthält nur Gratisfragen und nie 18+', () => {
  for (const mode of ['p', 'g']) {
    for (let i = 0; i < 50; i++) {
      const free = buildMix(mode, none, false).map((id) => byId.get(id));
      expect(free).toHaveLength(MIX_SIZE);
      expect(free.every((c) => c.deck.free && fits(c, mode))).toBe(true);
      const full = buildMix(mode, none, true).map((id) => byId.get(id));
      expect(full.some((c) => c.deck.adult)).toBe(false);
      const depths = full.map((c) => c.deck.depth);
      expect(depths).toEqual([...depths].sort((a, b) => a - b));
    }
  }
});

test('ungesehene Karten kommen zuerst', () => {
  const all = deckCards('warm', 'p').map((c) => c.id);
  const seen = new Set(all.slice(0, 10));
  const order = buildDeck('warm', 'p', seen);
  expect(new Set(order.slice(0, 5))).toEqual(new Set(all.slice(10)));
  expect(order).toHaveLength(15);
});

test('Paarfragen fehlen in der Runde', () => {
  expect(deckCards('nacht', 'p')).toHaveLength(20);
  expect(deckCards('nacht', 'g')).toHaveLength(18);
  expect(DECKS.filter((d) => deckCards(d.id, 'g').length).map((d) => d.id)).not.toContain('du');
});

test('Frage des Tages wechselt täglich und wiederholt sich erst nach 30 Tagen', () => {
  const ids = Array.from({ length: 30 }, (_, i) => dailyCard(new Date(2027, 0, 1 + i)).id);
  expect(new Set(ids).size).toBe(30);
  expect(dailyCard(new Date(2027, 0, 1, 0, 5)).id).toBe(dailyCard(new Date(2027, 0, 1, 23, 55)).id);
});
