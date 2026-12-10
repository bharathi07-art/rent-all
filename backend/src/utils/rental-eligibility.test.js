import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rentalPeriodComplete } from './rental-eligibility.js';

describe('rentalPeriodComplete', () => {
  const start = new Date('2026-01-01T12:00:00.000Z');

  it('does not allow purchase before the full rental period has elapsed', () => {
    const justBeforeDue = new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000 - 1);
    assert.equal(rentalPeriodComplete(start, 3, justBeforeDue), false);
  });

  it('allows purchase at the exact end of the rental period', () => {
    const due = new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000);
    assert.equal(rentalPeriodComplete(start, 3, due), true);
  });
});
