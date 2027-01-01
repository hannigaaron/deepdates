// Alles bleibt auf dem Gerät. Kein Konto, kein Server.
const KEY = 'deepdates';
const defaults = {
  mode: 'p', names: '', seen: [], saved: [], adult: false, reminder: false,
  session: null, previewUnlocked: false,
};

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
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
