import { beforeEach, expect, test, vi } from 'vitest';

const active = { entitlements: { active: { alle_decks: {} } } };
const none = { entitlements: { active: {} } };
const sdk = {
  configure: vi.fn(), getCustomerInfo: vi.fn(), getOfferings: vi.fn(),
  purchasePackage: vi.fn(), restorePurchases: vi.fn(),
};
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'ios' } }));
vi.mock('@revenuecat/purchases-capacitor', () => ({ Purchases: sdk }));

const pack = { product: { priceString: '4,99 €' } };
async function boot(info = none, key = 'appl_test') {
  vi.resetModules();
  vi.stubEnv('VITE_RC_IOS_KEY', key);
  sdk.getCustomerInfo.mockResolvedValue({ customerInfo: info });
  sdk.getOfferings.mockResolvedValue({ current: { lifetime: pack, availablePackages: [pack] } });
  const p = await import('../src/purchases.js');
  await p.initPurchases();
  return p;
}
beforeEach(() => vi.clearAllMocks());

test('früherer Kauf ist nach dem Start offen', async () => {
  expect((await boot(active)).isUnlocked()).toBe(true);
});

test('Kauf schaltet frei', async () => {
  const p = await boot();
  expect(p.isUnlocked()).toBe(false);
  sdk.purchasePackage.mockResolvedValue({ customerInfo: active });
  expect(await p.buy()).toBe('ok');
  expect(p.isUnlocked()).toBe(true);
});

test('Abbruch und Fehler schalten nichts frei', async () => {
  const p = await boot();
  sdk.purchasePackage.mockRejectedValueOnce({ code: '1' });
  expect(await p.buy()).toBe('cancelled');
  sdk.purchasePackage.mockRejectedValueOnce({ code: '2' });
  expect(await p.buy()).toBe('error');
  expect(p.isUnlocked()).toBe(false);
});

test('Wiederherstellen', async () => {
  const p = await boot();
  sdk.restorePurchases.mockResolvedValueOnce({ customerInfo: none });
  expect(await p.restore()).toBe('none');
  sdk.restorePurchases.mockResolvedValueOnce({ customerInfo: active });
  expect(await p.restore()).toBe('ok');
});

test('ohne Schlüssel bleibt alles gesperrt', async () => {
  const p = await boot(active, '');
  expect(await p.buy()).toBe('unavailable');
  expect(await p.restore()).toBe('unavailable');
  expect(p.isUnlocked()).toBe(false);
});
