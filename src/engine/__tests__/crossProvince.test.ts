import { describe, expect, it } from 'vitest';
import { calculateHouseholdReturn, getPresetById, round2 } from '../index';

describe('ON ↔ QC Cross-Province Filing Rules', () => {
  it('reconciles Live QC / Work ON (Toronto-Montreal commuter) accurately', () => {
    const input = getPresetById('qc-live-on-work');
    const result = calculateHouseholdReturn(input);
    const { primary } = result;

    expect(primary.crossProvince.scenario).toBe('QC_RESIDENT_ON_WORK');
    expect(primary.crossProvince.agenciesToFile).toEqual(['CRA', 'Revenu Québec']);
    expect(primary.quebec).not.toBeNull();
    expect(primary.ontario).toBeNull();

    // Line 43800 ↔ TP-1 Line 454 transfer within 45% cap
    expect(primary.crossProvince.maxLine43800Transfer).toBe(round2(22500 * 0.45));
    expect(primary.crossProvince.actualLine43800Transfer).toBeGreaterThan(0);
    expect(primary.crossProvince.actualLine43800Transfer).toBeLessThanOrEqual(
      primary.crossProvince.maxLine43800Transfer
    );
    expect(primary.federal.taxTransferLine43800).toBe(primary.quebec!.taxTransferredLine454);

    // Schedule R QPIP payable on TP-1 Line 439 & credited on CRA Line 31205
    expect(primary.crossProvince.scheduleRQpipPayable).toBeGreaterThan(0);
    expect(primary.quebec!.scheduleRQpipLine439).toBe(primary.federal.qpipCreditLine31205);

    // EI overpayment refunded on CRA Line 45000 (ON rate 1.64% vs QC rate 1.31%)
    expect(primary.crossProvince.eiOverpayment).toBeGreaterThan(0);
    expect(primary.federal.eiOverpaymentLine45000).toBe(primary.crossProvince.eiOverpayment);
  });

  it('reconciles Live ON / Work QC accurately (CRA only, Box E credited, QPP refunded, Box J excluded)', () => {
    const input = getPresetById('on-live-qc-work');
    const result = calculateHouseholdReturn(input);
    const { primary } = result;

    expect(primary.crossProvince.scenario).toBe('ON_RESIDENT_QC_WORK');
    expect(primary.crossProvince.agenciesToFile).toEqual(['CRA']);
    expect(primary.quebec).toBeNull();
    expect(primary.ontario).not.toBeNull();

    // RL-1 Box E added directly to CRA Line 43700
    expect(primary.crossProvince.craLine43700TaxDeducted).toBe(11200 + 13800);
    expect(primary.federal.taxDeductedLine43700).toBe(25000);

    // Excess QPP over CPP refunded on CRA Line 44800
    expect(primary.crossProvince.cppQppOverpayment).toBeGreaterThan(0);
    expect(primary.federal.cppQppOverpaymentLine44800).toBe(
      primary.crossProvince.cppQppOverpayment
    );

    // QPIP paid on QC slip credited on CRA Line 31205
    expect(primary.crossProvince.allowableQpipCredit).toBeGreaterThan(0);
    expect(primary.federal.qpipCreditLine31205).toBe(primary.crossProvince.allowableQpipCredit);

    // RL-1 Box J ($2,400) strictly excluded from Federal T1 Line 10100
    expect(primary.crossProvince.rl1BoxJPrivateHealthBenefit).toBe(2400);
    expect(primary.federal.employmentIncomeLine10100).toBe(92000);
  });

  it('reconciles Mixed ON + QC mid-year job switch accurately', () => {
    const input = getPresetById('mixed-on-qc');
    const result = calculateHouseholdReturn(input);
    const { primary } = result;

    expect(primary.crossProvince.scenario).toBe('MIXED_PROVINCE_WORK');
    expect(primary.crossProvince.agenciesToFile).toEqual(['CRA', 'Revenu Québec']);

    // RC381 CPP/QPP overpayment and EI overpayment from 2 employers
    expect(primary.crossProvince.cppQppOverpayment).toBeGreaterThan(0);
    expect(primary.crossProvince.eiOverpayment).toBeGreaterThan(0);

    // Line 43800 max transfer strictly 45% of ON T4 Box 22 ($11,000), never QC RL-1 Box E ($6,800) or QC Box 22 ($5,200)
    expect(primary.crossProvince.outOfProvinceTaxWithheld).toBe(11000);
    expect(primary.crossProvince.maxLine43800Transfer).toBe(round2(11000 * 0.45));
    expect(primary.crossProvince.actualLine43800Transfer).toBeLessThanOrEqual(
      round2(11000 * 0.45)
    );

    // RL-1 Box J ($1,100) included on QC TP-1 Line 101 ONLY, excluded from CRA Line 10100
    expect(primary.federal.employmentIncomeLine10100).toBe(55000 + 52000);
    expect(primary.quebec!.employmentIncomeLine101).toBe(55000 + 52000 + 1100);
  });

  it('supports manual Line 43800 transfer percentage clamped to 0–45%', () => {
    const input = getPresetById('qc-live-on-work');
    input.primary.autoLine43800 = false;
    input.primary.manualLine43800Percent = 30;

    const res30 = calculateHouseholdReturn(input);
    expect(res30.primary.crossProvince.actualLine43800Transfer).toBe(round2(22500 * 0.3));
    expect(res30.primary.federal.taxTransferLine43800).toBe(
      res30.primary.quebec!.taxTransferredLine454
    );

    // Test clamping above 45%
    input.primary.manualLine43800Percent = 80;
    const resClamped = calculateHouseholdReturn(input);
    expect(resClamped.primary.crossProvince.actualLine43800Transfer).toBe(round2(22500 * 0.45));
  });
});
