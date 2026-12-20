import { describe, expect, it } from 'vitest';
import {
  TAX_TABLES,
  TAX_YEARS,
  calculateFederalBPA,
  calculateHouseholdReturn,
  calculateOHP,
  calculateOntarioON428,
  createEmptyT4,
  createEmptyTaxpayer,
  evaluateCrossProvince,
  round2,
} from '../index';

describe('Statutory Tax Tables (2023–2026)', () => {
  it('tracks the exact Federal lowest bracket rate change across 2023–2026', () => {
    expect(TAX_TABLES[2023].federal.brackets[0].rate).toBe(0.15);
    expect(TAX_TABLES[2023].federal.creditRate).toBe(0.15);

    expect(TAX_TABLES[2024].federal.brackets[0].rate).toBe(0.15);
    expect(TAX_TABLES[2024].federal.creditRate).toBe(0.15);

    expect(TAX_TABLES[2025].federal.brackets[0].rate).toBe(0.145);
    expect(TAX_TABLES[2025].federal.creditRate).toBe(0.145);

    expect(TAX_TABLES[2026].federal.brackets[0].rate).toBe(0.14);
    expect(TAX_TABLES[2026].federal.creditRate).toBe(0.14);
  });

  it('tracks 2026 QPP1 6.30% and QPIP 0.430% payroll updates', () => {
    expect(TAX_TABLES[2025].payroll.qpp.totalRate).toBe(0.064);
    expect(TAX_TABLES[2026].payroll.qpp.totalRate).toBe(0.063);
    expect(TAX_TABLES[2026].payroll.qpp.baseRate).toBe(0.053);
    expect(TAX_TABLES[2026].payroll.qpip.rate).toBe(0.0043);
    expect(TAX_TABLES[2026].payroll.qpip.max).toBe(442.9);
  });

  it('computes Federal BPA clawback accurately below B3, at midpoint, and above B4', () => {
    for (const year of TAX_YEARS) {
      const { bpaMax, bpaMin, bpaClawbackStart, bpaClawbackEnd } = TAX_TABLES[year].federal;
      expect(calculateFederalBPA(bpaClawbackStart - 1000, year)).toBe(bpaMax);
      expect(calculateFederalBPA(bpaClawbackStart, year)).toBe(bpaMax);
      expect(calculateFederalBPA(bpaClawbackEnd, year)).toBe(bpaMin);
      expect(calculateFederalBPA(bpaClawbackEnd + 50000, year)).toBe(bpaMin);

      const midpoint = (bpaClawbackStart + bpaClawbackEnd) / 2;
      const expectedMid = round2((bpaMax + bpaMin) / 2);
      expect(calculateFederalBPA(midpoint, year)).toBe(expectedMid);
    }
  });

  it('calculates Ontario Health Premium (OHP) exactly at all key points', () => {
    expect(calculateOHP(0)).toBe(0);
    expect(calculateOHP(20000)).toBe(0);
    expect(calculateOHP(22500)).toBe(150);
    expect(calculateOHP(25000)).toBe(300);
    expect(calculateOHP(37250)).toBe(375);
    expect(calculateOHP(48300)).toBe(525);
    expect(calculateOHP(72300)).toBe(675);
    expect(calculateOHP(200300)).toBe(825);
    expect(calculateOHP(250000)).toBe(900);
  });

  it('triggers Ontario 2-tier surtax at surtaxT1 (20%) and surtaxT2 (+36%)', () => {
    const year = 2025;
    const onTable = TAX_TABLES[year].ontario;
    const emptyTp = createEmptyTaxpayer('Tester', 'ON', 1990);
    const cp = evaluateCrossProvince(emptyTp, year, 0);

    // Below surtaxT1
    const low = calculateOntarioON428({
      taxYear: year,
      age: 35,
      netIncome: 60000,
      taxableIncome: 60000,
      grossedUpEligibleDividends: 0,
      grossedUpNonEligibleDividends: 0,
      eligiblePensionAfterSplit: 0,
      crossProvince: cp,
      spouseNetIncome: null,
      claimSpousalAmount: false,
      claimedMedicalExpenses: 0,
      claimedCharitableDonations: 0,
    });
    expect(low.taxAfterCredits).toBeLessThan(onTable.surtaxT1);
    expect(low.surtaxTier1).toBe(0);
    expect(low.surtaxTier2).toBe(0);

    // Between surtaxT1 and surtaxT2
    const mid = calculateOntarioON428({
      taxYear: year,
      age: 35,
      netIncome: 95000,
      taxableIncome: 95000,
      grossedUpEligibleDividends: 0,
      grossedUpNonEligibleDividends: 0,
      eligiblePensionAfterSplit: 0,
      crossProvince: cp,
      spouseNetIncome: null,
      claimSpousalAmount: false,
      claimedMedicalExpenses: 0,
      claimedCharitableDonations: 0,
    });
    expect(mid.taxAfterCredits).toBeGreaterThan(onTable.surtaxT1);
    expect(mid.taxAfterCredits).toBeLessThan(onTable.surtaxT2);
    expect(mid.surtaxTier1).toBe(round2((mid.taxAfterCredits - onTable.surtaxT1) * 0.2));
    expect(mid.surtaxTier2).toBe(0);

    // Above surtaxT2
    const high = calculateOntarioON428({
      taxYear: year,
      age: 35,
      netIncome: 150000,
      taxableIncome: 150000,
      grossedUpEligibleDividends: 0,
      grossedUpNonEligibleDividends: 0,
      eligiblePensionAfterSplit: 0,
      crossProvince: cp,
      spouseNetIncome: null,
      claimSpousalAmount: false,
      claimedMedicalExpenses: 0,
      claimedCharitableDonations: 0,
    });
    expect(high.taxAfterCredits).toBeGreaterThan(onTable.surtaxT2);
    expect(high.surtaxTier1).toBe(round2((high.taxAfterCredits - onTable.surtaxT1) * 0.2));
    expect(high.surtaxTier2).toBe(round2((high.taxAfterCredits - onTable.surtaxT2) * 0.36));
    expect(high.totalSurtax).toBe(round2(high.surtaxTier1 + high.surtaxTier2));
  });

  it('applies exact 16.5% Quebec federal abatement on Basic Federal Tax', () => {
    const primary = createEmptyTaxpayer('QC Resident', 'QC', 1990);
    primary.t4Slips = [
      {
        ...createEmptyT4('t4-1', 'QC'),
        box14_employmentIncome: 90000,
        box17_qpp: 4339.2,
        box18_ei: 860.67,
        box22_incomeTaxDeducted: 12000,
        rl1BoxE_quebecTaxDeducted: 14000,
        rl1BoxH_qpip: 444.6,
        box55_qpip: 444.6,
      },
    ];

    const result = calculateHouseholdReturn({
      taxYear: 2025,
      filingMode: 'individual',
      primary,
      spouse: createEmptyTaxpayer('Spouse', 'QC', 1991),
      optimization: {
        pensionSplitRatio: 0,
        pensionSplitFrom: 'primary',
        medicalClaimant: 'auto',
        donationClaimant: 'auto',
      },
    });

    const fed = result.primary.federal;
    expect(fed.basicFederalTaxLine42900).toBeGreaterThan(0);
    expect(fed.quebecAbatementLine44000).toBe(round2(fed.basicFederalTaxLine42900 * 0.165));
    expect(fed.netFederalTaxLine42000).toBe(
      round2(fed.basicFederalTaxLine42900 - fed.quebecAbatementLine44000)
    );
  });
});
