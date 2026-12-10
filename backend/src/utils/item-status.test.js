import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { updateItemStatus } from './item-status.js';

describe('updateItemStatus', () => {
  it('reports whether remaining stock is available, rented, or sold', () => {
    assert.equal(updateItemStatus({ quantity: 2, reservedQuantity: 0 }).status, 'available');
    assert.equal(updateItemStatus({ quantity: 2, reservedQuantity: 2 }).status, 'rented');
    assert.equal(updateItemStatus({ quantity: 0, reservedQuantity: 0 }).status, 'sold');
  });
});
