import type { TaxBracket } from './types';

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  const v = (sign * Math.round((Math.abs(n) + Number.EPSILON) * 100)) / 100;
  return v === 0 ? 0 : v;
}

export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

export function calcProgressiveTax(income: number, brackets: TaxBracket[]): number {
  const taxable = Math.max(0, income);
  if (taxable <= 0) return 0;

  let tax = 0;
  let prevCap = 0;

  for (const bracket of brackets) {
    if (taxable <= prevCap) break;
    const upper = Math.min(taxable, bracket.upTo);
    const slice = Math.max(0, upper - prevCap);
    tax += slice * bracket.rate;
    prevCap = bracket.upTo;
  }

  return round2(tax);
}

export function getBracketMarginalRate(income: number, brackets: TaxBracket[]): number {
  const taxable = Math.max(0, income);
  for (const bracket of brackets) {
    if (taxable <= bracket.upTo) {
      return bracket.rate;
    }
  }
  return brackets[brackets.length - 1]?.rate ?? 0;
}

export const getMarginalRate = getBracketMarginalRate;

export interface TaxpayerNameParts {
  first: string;
  middle: string;
  last: string;
  firstAndMiddle: string;
  fullName: string;
}

export function getTaxpayerNameParts(tp: {
  name?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
}): TaxpayerNameParts {
  const hasExplicit =
    tp.firstName !== undefined || tp.middleName !== undefined || tp.lastName !== undefined;

  if (hasExplicit) {
    const first = (tp.firstName ?? '').trim();
    const middle = (tp.middleName ?? '').trim();
    const last = (tp.lastName ?? '').trim();
    const firstAndMiddle = [first, middle].filter(Boolean).join(' ');
    const fullName = [first, middle, last].filter(Boolean).join(' ');
    if (fullName || !tp.name?.trim()) {
      return { first, middle, last, firstAndMiddle, fullName };
    }
  }

  const trimmed = (tp.name ?? '').trim();
  if (!trimmed) {
    return { first: '', middle: '', last: '', firstAndMiddle: '', fullName: '' };
  }
  const tokens = trimmed.split(/\s+/);
  if (tokens.length === 1) {
    return {
      first: tokens[0],
      middle: '',
      last: '',
      firstAndMiddle: tokens[0],
      fullName: tokens[0],
    };
  }
  if (tokens.length === 2) {
    return {
      first: tokens[0],
      middle: '',
      last: tokens[1],
      firstAndMiddle: tokens[0],
      fullName: trimmed,
    };
  }
  const first = tokens[0];
  const last = tokens[tokens.length - 1];
  const middle = tokens.slice(1, -1).join(' ');
  return {
    first,
    middle,
    last,
    firstAndMiddle: [first, middle].filter(Boolean).join(' '),
    fullName: trimmed,
  };
}
