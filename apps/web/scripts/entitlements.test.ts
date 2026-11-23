import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatValidity, isEntitlementActive } from '@ai-course/core/entitlements';

const now = new Date('2026-06-01T12:00:00Z');

test('бессрочный доступ действует, пока не отозван', () => {
  assert.equal(isEntitlementActive({ revokedAt: null, validUntil: null }, now), true);
  assert.equal(
    isEntitlementActive({ revokedAt: new Date('2026-05-01'), validUntil: null }, now),
    false,
  );
});

test('срочный доступ действует до указанного момента', () => {
  assert.equal(
    isEntitlementActive({ revokedAt: null, validUntil: new Date('2026-07-01') }, now),
    true,
  );
  assert.equal(
    isEntitlementActive({ revokedAt: null, validUntil: new Date('2026-05-01') }, now),
    false,
  );
});

test('момент окончания считается уже истёкшим', () => {
  assert.equal(
    isEntitlementActive({ revokedAt: null, validUntil: new Date(now.getTime()) }, now),
    false,
  );
});

test('отзыв сильнее срока', () => {
  assert.equal(
    isEntitlementActive(
      { revokedAt: new Date('2026-05-01'), validUntil: new Date('2027-01-01') },
      now,
    ),
    false,
  );
});

test('срок показывается человеку однозначно', () => {
  assert.equal(formatValidity(null), 'бессрочно');
  assert.match(formatValidity(new Date('2027-01-01')), /^до /);
});
