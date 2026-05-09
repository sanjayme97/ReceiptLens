export function calcMismatch(
  itemSum: number,
  tax: number,
  tip: number,
  discount: number,
  total: number | null,
  itemCount: number
): boolean {
  if (total === null || itemCount === 0) return false;
  const expected = itemSum + tax + tip - discount;
  return Math.abs(expected - total) > 0.5;
}
