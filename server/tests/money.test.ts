import { describe, expect, it } from 'vitest';
import { calculateTotals, fromCents, roundMoney, toCents } from '../src/utils/money.js';

describe('money helpers', () => {
  it('converts between dollars and integer cents', () => {
    expect(toCents(54.99)).toBe(5499);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(fromCents(5499)).toBe(54.99);
    expect(fromCents(30)).toBe(0.3);
  });

  it('rounds half-up to 2 decimal places', () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(2.675)).toBe(2.68);
    expect(roundMoney(10.999)).toBe(11);
    expect(roundMoney(10.994)).toBe(10.99);
    expect(roundMoney(64.5)).toBe(64.5);
    expect(roundMoney(99_999_999.99)).toBe(99_999_999.99);
  });
});

describe('calculateTotals', () => {
  it('returns zero totals for an empty cart', () => {
    expect(calculateTotals([], 10)).toEqual({ subtotal: 0, discount: 0, total: 0 });
  });

  it('sums line totals without floating point drift', () => {
    const totals = calculateTotals([
      { price: 0.1, quantity: 1 },
      { price: 0.2, quantity: 1 },
    ]);
    expect(totals).toEqual({ subtotal: 0.3, discount: 0, total: 0.3 });
  });

  it('applies a 10% promo discount (SAVE10)', () => {
    const totals = calculateTotals(
      [
        { price: 54.99, quantity: 2 },
        { price: 39.99, quantity: 1 },
      ],
      10,
    );
    expect(totals.subtotal).toBe(149.97);
    expect(totals.discount).toBe(15);
    expect(totals.total).toBe(134.97);
  });

  it('rounds the discount to the nearest cent', () => {
    const totals = calculateTotals([{ price: 12.99, quantity: 1 }], 10);
    expect(totals).toEqual({ subtotal: 12.99, discount: 1.3, total: 11.69 });
  });

  it('never produces a negative total or more than 100% discount', () => {
    const totals = calculateTotals([{ price: 20, quantity: 3 }], 150);
    expect(totals).toEqual({ subtotal: 60, discount: 60, total: 0 });
  });

  it('ignores negative discount percentages', () => {
    const totals = calculateTotals([{ price: 20, quantity: 1 }], -10);
    expect(totals).toEqual({ subtotal: 20, discount: 0, total: 20 });
  });
});
