import { Prisma } from "@prisma/client";

export const Decimal = Prisma.Decimal;
export type DecimalValue = Prisma.Decimal;

// Financial arithmetic must use this module. Never use JS floating point for money.
Decimal.set({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

export type DecimalInput = Prisma.Decimal | string | number;

export function D(value: DecimalInput | null | undefined): Prisma.Decimal {
  if (value === null || value === undefined) return new Decimal(0);
  return new Decimal(value);
}

export function round2(value: DecimalInput): Prisma.Decimal {
  return D(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function round4(value: DecimalInput): Prisma.Decimal {
  return D(value).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
}

export function add(...values: DecimalInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((total, value) => total.plus(D(value)), new Decimal(0));
}

export function sub(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return D(a).minus(D(b));
}

export function mul(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return D(a).times(D(b));
}

export function div(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  const divisor = D(b);
  if (divisor.isZero()) {
    throw new Error("Division by zero in financial calculation");
  }
  return D(a).dividedBy(divisor);
}

export function sum(values: DecimalInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((total, value) => total.plus(D(value)), new Decimal(0));
}

export function neg(value: DecimalInput): Prisma.Decimal {
  return D(value).negated();
}

export function abs(value: DecimalInput): Prisma.Decimal {
  return D(value).abs();
}

export function isZero(value: DecimalInput): boolean {
  return D(value).isZero();
}

export function isNegative(value: DecimalInput): boolean {
  return D(value).isNegative() && !D(value).isZero();
}

export function gt(a: DecimalInput, b: DecimalInput): boolean {
  return D(a).greaterThan(D(b));
}

export function gte(a: DecimalInput, b: DecimalInput): boolean {
  return D(a).greaterThanOrEqualTo(D(b));
}

export function lt(a: DecimalInput, b: DecimalInput): boolean {
  return D(a).lessThan(D(b));
}

export function lte(a: DecimalInput, b: DecimalInput): boolean {
  return D(a).lessThanOrEqualTo(D(b));
}

export function eq(a: DecimalInput, b: DecimalInput): boolean {
  return D(a).equals(D(b));
}

export function min(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return Decimal.min(D(a), D(b));
}

export function max(a: DecimalInput, b: DecimalInput): Prisma.Decimal {
  return Decimal.max(D(a), D(b));
}

export function toDbMoney(value: DecimalInput): Prisma.Decimal {
  return round2(value);
}

export function toDbUnitCost(value: DecimalInput): Prisma.Decimal {
  return round4(value);
}

/** Convert a Decimal to a plain string suitable for Server Action responses. */
export function decimalString(value: DecimalInput | null | undefined): string {
  if (value === null || value === undefined) return "0";
  return D(value).toFixed(2);
}

export function decimalString4(value: DecimalInput | null | undefined): string {
  if (value === null || value === undefined) return "0";
  return D(value).toFixed(4);
}
