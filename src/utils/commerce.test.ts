import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsUrl,
  calculateLoyaltyTier,
  calculateOrderTotals,
  canAddCoordinator,
  isBirthdayDiscountActive,
  validateComboSelection,
  validateEcuadorianCedula,
} from './commerce';
import type { ComboDefinition } from '../types/stepjane';

test('validateEcuadorianCedula accepts valid IDs and rejects invalid ones', () => {
  assert.equal(validateEcuadorianCedula('1710034065').valid, true);
  assert.equal(validateEcuadorianCedula('0926687856').valid, true);
  assert.equal(validateEcuadorianCedula('1710034069').valid, false);
  assert.equal(validateEcuadorianCedula('9910034065').valid, false);
  assert.equal(validateEcuadorianCedula('12345').valid, false);
});

test('calculateOrderTotals computes discount, 15% IVA, shipping, and total accurately', () => {
  const totals = calculateOrderTotals({
    itemsSubtotal: 20,
    shippingCost: 2.5,
    discountPercent: 10,
    tipAmount: 1,
  });
  assert.equal(totals.subtotal, 20);
  assert.equal(totals.discountAmount, 2);
  assert.equal(totals.taxableBase, 18);
  assert.equal(totals.iva15, 2.7);
  assert.equal(totals.shippingCost, 2.5);
  assert.equal(totals.tipAmount, 1);
  assert.equal(totals.total, 24.2);
});

test('validateComboSelection enforces exact product counts for Step Jane combos', () => {
  const princess: ComboDefinition = {
    id: 'princess',
    name: 'Combo Princess',
    price: 8,
    requiredCount: 6,
    bonusItems: ['Crema Facial'],
    tagline: '6 productos + Crema Facial',
    highlight: 'Favorito',
  };
  assert.equal(validateComboSelection(princess, { p1: 3, p2: 3 }).valid, true);
  assert.equal(validateComboSelection(princess, { p1: 4, p2: 1 }).valid, false);
  assert.equal(validateComboSelection(princess, { p1: 7 }).valid, false);
});

test('canAddCoordinator enforces maximum 2 coordinator emails', () => {
  const one = ['stephanyortizcantos68@gmail.com'];
  assert.equal(canAddCoordinator(one, 'stephanyortizcantos68@gmail.com').allowed, false);
  assert.equal(canAddCoordinator(one, 'coordinadora2@stepjane.com').allowed, true);

  const two = ['stephanyortizcantos68@gmail.com', 'coordinadora2@stepjane.com'];
  assert.equal(canAddCoordinator(two, 'tercera@stepjane.com').allowed, false);
});

test('loyalty tier, birthday month check, and Google Maps link work deterministically', () => {
  assert.equal(calculateLoyaltyTier(50).discountPercent, 0);
  assert.equal(calculateLoyaltyTier(150).discountPercent, 5);
  assert.equal(calculateLoyaltyTier(350).discountPercent, 10);

  assert.equal(isBirthdayDiscountActive('2002-12-05', new Date('2026-12-16')), true);
  assert.equal(isBirthdayDiscountActive('2002-05-05', new Date('2026-12-16')), false);

  assert.equal(buildGoogleMapsUrl(-2.189413, -79.889066), 'https://www.google.com/maps?q=-2.189413,-79.889066');
});
