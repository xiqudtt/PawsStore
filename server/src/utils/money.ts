export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Invalid money amount: ${amount}`);
  }
  const decimal = String(amount);

  return decimal.includes('e') ? Math.round(amount * 100) : Math.round(Number(`${decimal}e2`));
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export interface PricedItem {
  price: number;
  quantity: number;
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  total: number;
}

export function calculateTotals(items: PricedItem[], discountPercentage = 0): CartTotals {
  const subtotalCents = items.reduce((sum, item) => sum + toCents(item.price) * item.quantity, 0);
  const percentage = Math.min(100, Math.max(0, discountPercentage));
  const discountCents = Math.round((subtotalCents * percentage) / 100);
  const totalCents = subtotalCents - discountCents;

  return {
    subtotal: fromCents(subtotalCents),
    discount: fromCents(discountCents),
    total: fromCents(totalCents),
  };
}
