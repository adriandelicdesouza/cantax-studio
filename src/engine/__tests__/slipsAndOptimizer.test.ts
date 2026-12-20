import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  TAX_TABLES,
  TAX_YEARS,
  calculateHouseholdReturn,
  compareMultiYear,
  createBlankHousehold,
  createEmptyTaxpayer,
  getPresetById,
  optimizeHousehold,
  optimizeRrspFhsa,
  round2,
} from '../index';

function assertNoNaNDeep(obj: unknown, path = 'root'): void {
  if (typeof obj === 'number') {
    expect(Number.isFinite(obj), `Expected finite number at ${path}, got ${obj}`).toBe(true);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertNoNaNDeep(item, `${path}[${idx}]`));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      assertNoNaNDeep(val, `${path}.${key}`);
    }
  }
}

describe('Investment Slips, Deductions & Optimizers', () => {
  it('grosses up T5 dividends (1.38 / 1.15) and applies Fed, ON, and QC DTCs accurately', () => {
    const makeDivHousehold = (province: 'ON' | 'QC') => {
      const primary = createEmptyTaxpayer('Investor', province, 1985);
      primary.t5Slips = [
        {
          id: 't5-1',
          payerName: 'Canadian Dividend ETF',
          box13_interest: 1000,
          box24_actualEligibleDividends: 10000,
          box10_actualNonEligibleDividends: 5000,
          box15_foreignIncome: 0,
          box16_foreignTaxPaid: 0,
        },
      ];
      return {
        taxYear: 2025 as const,
        filingMode: 'individual' as const,
        primary,
        spouse: createEmptyTaxpayer('Spouse', province, 1986),
        optimization: {
          pensionSplitRatio: 0,
          pensionSplitFrom: 'primary' as const,
          medicalClaimant: 'auto' as const,
          donationClaimant: 'auto' as const,
        },
      };
    };

    const onRes = calculateHouseholdReturn(makeDivHousehold('ON')).primary;
    const qcRes = calculateHouseholdReturn(makeDivHousehold('QC')).primary;

    expect(onRes.federal.grossedUpEligibleDividends).toBe(13800);
    expect(onRes.federal.grossedUpNonEligibleDividends).toBe(5750);

    const fedTable = TAX_TABLES[2025].federal;
    const expectedFedDtc = round2(
      13800 * fedTable.eligibleDividendDtcRate + 5750 * fedTable.nonEligibleDividendDtcRate
    );
    expect(onRes.federal.dividendTaxCreditLine40425).toBe(expectedFedDtc);
    expect(qcRes.federal.dividendTaxCreditLine40425).toBe(expectedFedDtc);

    const onTable = TAX_TABLES[2025].ontario;
    expect(onRes.ontario!.dividendTaxCredit).toBe(
      round2(13800 * onTable.eligibleDtcRate + 5750 * onTable.nonEligibleDtcRate)
    );

    const qcTable = TAX_TABLES[2025].quebec;
    expect(qcRes.quebec!.dividendTaxCreditLine415).toBe(
      round2(13800 * qcTable.eligibleDtcRate + 5750 * qcTable.nonEligibleDtcRate)
    );
  });

  it('applies 50% capital gains inclusion on T5008 across all years 2023–2026', () => {
    const base = getPresetById('on-family');
    // Primary has T5008: $30,000 proceeds - $20,000 cost = $10,000 gain -> $5,000 taxable
    for (const taxYear of TAX_YEARS) {
      const res = calculateHouseholdReturn({ ...base, taxYear });
      expect(res.primary.federal.taxableCapitalGainsLine12700).toBe(5000);
    }
  });

  it('strictly reduces net tax payable with RRSP and FHSA contributions and generates optimizer recommendations', () => {
    const base = getPresetById('qc-live-on-work');
    base.primary.rrspContribution = 0;
    base.primary.fhsaContribution = 0;

    const noContrib = calculateHouseholdReturn(base);

    const withFhsa = calculateHouseholdReturn({
      ...base,
      primary: { ...base.primary, fhsaContribution: 8000 },
    });
    expect(withFhsa.combinedTotalTax).toBeLessThan(noContrib.combinedTotalTax);

    const withBoth = calculateHouseholdReturn({
      ...base,
      primary: { ...base.primary, fhsaContribution: 8000, rrspContribution: 10000 },
    });
    expect(withBoth.combinedTotalTax).toBeLessThan(withFhsa.combinedTotalTax);

    const rec = optimizeRrspFhsa(base, 'primary');
    expect(rec.fhsaRoomAvailable).toBe(8000);
    expect(rec.rrspRoomAvailable).toBe(24000);
    expect(rec.estimatedTaxSavings).toBeGreaterThan(0);
    expect(rec.sweetSpots.length).toBeGreaterThan(0);
    expect(rec.curve.length).toBeGreaterThan(2);
    // Allocates FHSA first
    expect(rec.recommendedFhsa).toBeGreaterThan(0);
  });

  it('strictly lowers combined household tax on qc-retired-couple via optimizeHousehold', () => {
    const retired = getPresetById('qc-retired-couple');
    const opt = optimizeHousehold(retired);

    expect(opt.savings).toBeGreaterThan(0);
    expect(opt.optimizedTax).toBeLessThan(opt.currentTax);
    expect(opt.recommended.pensionSplitRatio).toBeGreaterThan(0);
    expect(opt.recommended.pensionSplitFrom).toBe('primary');
    expect(opt.explanations.length).toBeGreaterThan(0);
  });

  it('computes multi-year comparison across 2023–2026 cleanly', () => {
    const rows = compareMultiYear(getPresetById('on-family'));
    expect(rows.map((r) => r.taxYear)).toEqual([2023, 2024, 2025, 2026]);
    for (const row of rows) {
      expect(row.totalTax).toBeGreaterThan(0);
      expect(row.effectiveRate).toBeGreaterThan(0);
      expect(row.payrollDeltaNote.length).toBeGreaterThan(10);
    }
  });

  it('starts completely blank with createBlankHousehold (zero income, zero tax, age 0)', () => {
    const blank = createBlankHousehold();
    expect(blank.primary.name).toBe('');
    expect(blank.primary.birthYear).toBe(0);
    expect(blank.primary.t4Slips).toHaveLength(0);
    expect(blank.primary.rrspDeductionLimit).toBe(0);
    expect(blank.primary.fhsaAnnualRoom).toBe(0);

    const res = calculateHouseholdReturn(blank);
    assertNoNaNDeep(res, 'blank');
    expect(res.primary.age).toBe(0);
    expect(res.combinedTotalIncome).toBe(0);
    expect(res.combinedTotalTax).toBe(0);
    expect(res.combinedNetBalance).toBe(0);
  });

  it('computes all 5 presets across all 4 years (2023–2026) with zero NaNs and positive tax', () => {
    for (const preset of PRESETS) {
      for (const taxYear of TAX_YEARS) {
        const input = { ...preset.build(), taxYear };
        const result = calculateHouseholdReturn(input);
        assertNoNaNDeep(result, `${preset.id}@${taxYear}`);
        expect(result.combinedTotalIncome).toBeGreaterThan(0);
        expect(result.combinedTotalTax).toBeGreaterThan(0);
      }
    }
  });
});
