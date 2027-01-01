// Einmaliger Kauf über App Store und Google Play, abgewickelt mit RevenueCat.
// Ob freigeschaltet ist, sagt immer der Store, nie der lokale Speicher.
import { Capacitor } from '@capacitor/core';
import { state, save } from './store.js';

export const ENTITLEMENT = 'alle_decks';
const FALLBACK_PRICE = '4,99 €';
const keys = {
  ios: import.meta.env.VITE_RC_IOS_KEY,
  android: import.meta.env.VITE_RC_ANDROID_KEY,
};

let sdk = null;
let pack = null;
let unlocked = false;

export const isUnlocked = () => unlocked;
export const price = () => pack?.product.priceString ?? FALLBACK_PRICE;
const apply = (info) => (unlocked = Boolean(info.entitlements.active[ENTITLEMENT]));

export async function initPurchases() {
  if (__PREVIEW__) {
    unlocked = state.previewUnlocked;
    return;
  }
  const apiKey = keys[Capacitor.getPlatform()];
  if (!apiKey) return;
  const { Purchases } = await import('@revenuecat/purchases-capacitor');
  await Purchases.configure({ apiKey });
  // Wrapper, weil das Plugin ein Proxy ist und sonst als Promise behandelt wird.
  sdk = { Purchases };
  apply((await Purchases.getCustomerInfo()).customerInfo);
}

async function loadPack() {
  if (pack || !sdk) return;
  const offerings = await sdk.Purchases.getOfferings();
  pack = offerings.current?.lifetime ?? offerings.current?.availablePackages[0] ?? null;
}
export const preparePrice = () => loadPack().catch(() => {});

/** 'ok' | 'cancelled' | 'unavailable' | 'error' */
export async function buy() {
  if (__PREVIEW__) {
    save({ previewUnlocked: true });
    unlocked = true;
    return 'ok';
  }
  try {
    await loadPack();
    if (!pack) return 'unavailable';
    const { customerInfo } = await sdk.Purchases.purchasePackage({ aPackage: pack });
    return apply(customerInfo) ? 'ok' : 'error';
  } catch (e) {
    return e?.userCancelled || String(e?.code) === '1' ? 'cancelled' : 'error';
  }
}

/** 'ok' | 'none' | 'unavailable' | 'error' */
export async function restore() {
  if (__PREVIEW__) return unlocked ? 'ok' : 'none';
  if (!sdk) return 'unavailable';
  try {
    return apply((await sdk.Purchases.restorePurchases()).customerInfo) ? 'ok' : 'none';
  } catch {
    return 'error';
  }
}

export function resetPreview() {
  save({ previewUnlocked: false });
  unlocked = false;
}
