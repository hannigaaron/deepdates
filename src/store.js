// Alles bleibt auf dem Gerät. Kein Konto, kein Server.
const KEY = 'deepdates';
const defaults = {
  occasion: null, count: 2, players: [], seen: [], saved: [], adult: false, reminder: false,
  session: null, previewUnlocked: false,
};

function load() {
  try {
    const stored = { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
    // Spielstände aus der ersten Vorschau kannten noch keinen Anlass.
    return stored.occasion ? stored : { ...stored, session: null };
  } catch {
    return { ...defaults };
  }
}

export const state = load();

export function save(patch = {}) {
  Object.assign(state, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Privater Modus: Das Spiel läuft weiter, merkt sich nur nichts.
  }
}
