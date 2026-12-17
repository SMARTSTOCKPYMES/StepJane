import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('DRAFT_firestore.rules', 'utf8');

test('Firestore rules enforce global deny-all safety net', () => {
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('Firestore rules enforce email_verified == true and 2-coordinator cap', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /emails\.size\(\) <= 2/);
  assert.match(rules, /stephanyortizcantos68@gmail\.com/);
});

test('Firestore rules enforce paymentMethod transferencia, status transitions, and PII isolation', () => {
  assert.match(rules, /data\.paymentMethod == 'transferencia'/);
  assert.match(rules, /incoming\(\)\.status == 'pendiente_pago'/);
  assert.match(rules, /match \/users\/\{userId\}\/private\/\{docId\}/);
  assert.match(rules, /allow list: if isVerifiedUser\(\) && \(resource\.data\.ownerId == request\.auth\.uid \|\| isAdmin\(\)\);/);
});
