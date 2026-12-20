import { clamp, round2 } from './math';
import { getTaxTable } from './taxTables';
import type {
  CrossProvinceReport,
  CrossProvinceScenario,
  TaxYear,
  TaxpayerInput,
} from './types';

export function evaluateCrossProvince(
  taxpayer: TaxpayerInput,
  taxYear: TaxYear,
  qcTaxPayableBeforeTransfer = 0
): CrossProvinceReport {
  const table = getTaxTable(taxYear);
  const { payroll } = table;
  const isQC = taxpayer.residenceProvince === 'QC';

  const hasQCWorkSlips = taxpayer.t4Slips.some(
    (t4) => t4.provinceOfEmployment === 'QC' || t4.hasRL1
  );
  const hasNonQCWorkSlips = taxpayer.t4Slips.some(
    (t4) => t4.provinceOfEmployment !== 'QC'
  );

  let scenario: CrossProvinceScenario;
  const agenciesToFile: ('CRA' | 'Revenu Québec')[] = isQC
    ? ['CRA', 'Revenu Québec']
    : ['CRA'];

  if (isQC) {
    if (hasQCWorkSlips && hasNonQCWorkSlips) {
      scenario = 'MIXED_PROVINCE_WORK';
    } else if (hasNonQCWorkSlips) {
      scenario = 'QC_RESIDENT_ON_WORK';
    } else {
      scenario = 'QC_RESIDENT_QC_WORK';
    }
  } else {
    if (hasQCWorkSlips && hasNonQCWorkSlips) {
      scenario = 'MIXED_PROVINCE_WORK';
    } else if (hasQCWorkSlips) {
      scenario = 'ON_RESIDENT_QC_WORK';
    } else {
      scenario = 'ON_RESIDENT_ON_WORK';
    }
  }

  const hasOutOfProvinceEmployment = isQC
    ? hasNonQCWorkSlips
    : hasQCWorkSlips || taxpayer.t4Slips.some((t4) => t4.provinceOfEmployment === 'OTHER');

  // 5.2 Form RC381 — CPP / QPP Reconciliation
  const totalPensionableEarnings = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) =>
        sum +
        (t4.box26_cppQppPensionableEarnings > 0
          ? t4.box26_cppQppPensionableEarnings
          : t4.box14_employmentIncome),
      0
    )
  );

  const cpp1Paid = round2(taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box16_cpp), 0));
  const cpp2Paid = round2(taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box16A_cpp2), 0));
  const qpp1Paid = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) => sum + Math.max(0, t4.box17_qpp > 0 ? t4.box17_qpp : t4.rl1BoxBA_qpp),
      0
    )
  );
  const qpp2Paid = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) => sum + Math.max(0, t4.box17A_qpp2 > 0 ? t4.box17A_qpp2 : t4.rl1BoxBB_qpp2),
      0
    )
  );

  const totalTier1Paid = round2(cpp1Paid + qpp1Paid);
  const totalTier2Paid = round2(cpp2Paid + qpp2Paid);

  const tier1BaseRate = isQC ? payroll.qpp.baseRate : payroll.cpp.baseRate;
  const tier1TotalRate = isQC ? payroll.qpp.totalRate : payroll.cpp.totalRate;
  const maxTier1 = isQC ? payroll.qpp.maxQpp1 : payroll.cpp.maxCpp1;
  const tier2Rate = isQC ? payroll.qpp.qpp2Rate : payroll.cpp.cpp2Rate;
  const maxTier2 = isQC ? payroll.qpp.maxQpp2 : payroll.cpp.maxCpp2;

  const requiredTier1 = round2(
    Math.min(
      maxTier1,
      Math.max(0, Math.min(totalPensionableEarnings, payroll.ympe) - payroll.basicExemption) *
        tier1TotalRate
    )
  );
  const requiredTier2 = round2(
    Math.min(
      maxTier2,
      Math.max(0, Math.min(totalPensionableEarnings, payroll.yampe) - payroll.ympe) * tier2Rate
    )
  );

  const effectiveRequiredTier1 =
    requiredTier1 === 0 && totalTier1Paid > 0 && totalPensionableEarnings === 0
      ? maxTier1
      : requiredTier1;
  const effectiveRequiredTier2 =
    requiredTier2 === 0 && totalTier2Paid > 0 && totalPensionableEarnings === 0
      ? maxTier2
      : requiredTier2;

  const allowableTier1 = round2(Math.min(totalTier1Paid, effectiveRequiredTier1));
  const allowableTier2 = round2(Math.min(totalTier2Paid, effectiveRequiredTier2));

  const allowableTier1Base =
    tier1TotalRate > 0 ? round2(allowableTier1 * (tier1BaseRate / tier1TotalRate)) : 0;
  const allowableTier1Enhanced = round2(allowableTier1 - allowableTier1Base);
  const allowableTier2Enhanced = round2(allowableTier2);
  const totalEnhancedDeduction = round2(allowableTier1Enhanced + allowableTier2Enhanced);

  const cppQppOverpayment = round2(
    Math.max(0, totalTier1Paid - effectiveRequiredTier1) +
      Math.max(0, totalTier2Paid - effectiveRequiredTier2)
  );

  // 5.3 EI Overpayment Reconciliation (CRA Line 45000)
  const totalEiInsurableEarnings = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) =>
        sum +
        (t4.box24_eiInsurableEarnings > 0
          ? t4.box24_eiInsurableEarnings
          : t4.box14_employmentIncome),
      0
    )
  );
  const totalEiPaid = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) => sum + Math.max(0, t4.box18_ei, t4.rl1BoxC_ei),
      0
    )
  );
  const residentEiRate = isQC ? payroll.ei.qcRate : payroll.ei.fedRate;
  const requiredEi = round2(Math.min(totalEiInsurableEarnings, payroll.ei.mie) * residentEiRate);
  const eiOverpayment = round2(Math.max(0, totalEiPaid - requiredEi));

  // 5.4 Schedule R — QPIP on Outside-QC Employment
  const totalQpipEligibleEmploymentIncome = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box14_employmentIncome), 0)
  );
  const qpipPaidOnSlips = round2(
    taxpayer.t4Slips.reduce(
      (sum, t4) => sum + Math.max(0, t4.box55_qpip, t4.rl1BoxH_qpip),
      0
    )
  );

  let scheduleRQpipPayable = 0;
  let allowableQpipCredit = 0;
  if (isQC && totalQpipEligibleEmploymentIncome > payroll.qpip.minEarnings) {
    const requiredQpip = round2(
      Math.min(totalQpipEligibleEmploymentIncome, payroll.qpip.mie) * payroll.qpip.rate
    );
    scheduleRQpipPayable = round2(Math.max(0, requiredQpip - qpipPaidOnSlips));
    allowableQpipCredit = round2(
      Math.min(payroll.qpip.max, qpipPaidOnSlips + scheduleRQpipPayable)
    );
  } else {
    scheduleRQpipPayable = 0;
    allowableQpipCredit = round2(Math.min(payroll.qpip.max, qpipPaidOnSlips));
  }

  // 5.5 Tax Withheld, RL-1 Box E, RL-1 Box J & Line 43800 ↔ TP-1 Line 454
  const federalBox22TaxWithheld = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box22_incomeTaxDeducted), 0) +
      taxpayer.t4aSlips.reduce((sum, t4a) => sum + Math.max(0, t4a.box22_incomeTaxDeducted), 0)
  );
  const outOfProvinceTaxWithheld = round2(
    taxpayer.t4Slips
      .filter((t4) => t4.provinceOfEmployment !== 'QC')
      .reduce((sum, t4) => sum + Math.max(0, t4.box22_incomeTaxDeducted), 0) +
      taxpayer.t4aSlips
        .filter((t4a) => t4a.provinceOfPayer !== 'QC')
        .reduce((sum, t4a) => sum + Math.max(0, t4a.box22_incomeTaxDeducted), 0)
  );
  const rl1BoxEQuebecTaxWithheld = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.rl1BoxE_quebecTaxDeducted), 0) +
      taxpayer.t4aSlips.reduce((sum, t4a) => sum + Math.max(0, t4a.rl1BoxE_quebecTaxDeducted), 0)
  );
  const rl1BoxJPrivateHealthBenefit = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.rl1BoxJ_privateHealthPlan), 0)
  );

  let craLine43700TaxDeducted: number;
  let maxLine43800Transfer = 0;
  let actualLine43800Transfer = 0;
  let actualLine43800Percent = 0;

  if (!isQC) {
    craLine43700TaxDeducted = round2(federalBox22TaxWithheld + rl1BoxEQuebecTaxWithheld);
  } else {
    craLine43700TaxDeducted = round2(federalBox22TaxWithheld);
    maxLine43800Transfer = round2(outOfProvinceTaxWithheld * 0.45);
    if (taxpayer.autoLine43800) {
      actualLine43800Transfer = round2(
        clamp(qcTaxPayableBeforeTransfer - rl1BoxEQuebecTaxWithheld, 0, maxLine43800Transfer)
      );
    } else {
      const pct = clamp(taxpayer.manualLine43800Percent, 0, 45);
      actualLine43800Transfer = round2(outOfProvinceTaxWithheld * (pct / 100));
    }
    actualLine43800Percent =
      outOfProvinceTaxWithheld > 0
        ? round2((actualLine43800Transfer / outOfProvinceTaxWithheld) * 100)
        : 0;
  }

  const notes = buildCrossProvinceNotes({
    isQC,
    scenario,
    cppQppOverpayment,
    eiOverpayment,
    scheduleRQpipPayable,
    allowableQpipCredit,
    rl1BoxEQuebecTaxWithheld,
    rl1BoxJPrivateHealthBenefit,
    actualLine43800Transfer,
    maxLine43800Transfer,
    outOfProvinceTaxWithheld,
  });

  return {
    scenario,
    agenciesToFile,
    hasOutOfProvinceEmployment,
    hasQCWorkSlips,
    hasNonQCWorkSlips,
    totalPensionableEarnings,
    cpp1Paid,
    cpp2Paid,
    qpp1Paid,
    qpp2Paid,
    requiredTier1,
    requiredTier2,
    allowableTier1Base,
    allowableTier1Enhanced,
    allowableTier2Enhanced,
    totalEnhancedDeduction,
    cppQppOverpayment,
    totalEiInsurableEarnings,
    totalEiPaid,
    requiredEi,
    eiOverpayment,
    totalQpipEligibleEmploymentIncome,
    qpipPaidOnSlips,
    scheduleRQpipPayable,
    allowableQpipCredit,
    federalBox22TaxWithheld,
    outOfProvinceTaxWithheld,
    rl1BoxEQuebecTaxWithheld,
    rl1BoxJPrivateHealthBenefit,
    maxLine43800Transfer,
    actualLine43800Transfer,
    actualLine43800Percent,
    craLine43700TaxDeducted,
    notes,
  };
}

export function applyLine43800Transfer(
  report: CrossProvinceReport,
  taxpayer: TaxpayerInput,
  qcTaxPayableBeforeTransfer: number
): CrossProvinceReport {
  if (taxpayer.residenceProvince !== 'QC') {
    return report;
  }

  const actualLine43800Transfer = taxpayer.autoLine43800
    ? round2(
        clamp(
          qcTaxPayableBeforeTransfer - report.rl1BoxEQuebecTaxWithheld,
          0,
          report.maxLine43800Transfer
        )
      )
    : round2(
        report.outOfProvinceTaxWithheld * (clamp(taxpayer.manualLine43800Percent, 0, 45) / 100)
      );

  const actualLine43800Percent =
    report.outOfProvinceTaxWithheld > 0
      ? round2((actualLine43800Transfer / report.outOfProvinceTaxWithheld) * 100)
      : 0;

  const notes = buildCrossProvinceNotes({
    isQC: true,
    scenario: report.scenario,
    cppQppOverpayment: report.cppQppOverpayment,
    eiOverpayment: report.eiOverpayment,
    scheduleRQpipPayable: report.scheduleRQpipPayable,
    allowableQpipCredit: report.allowableQpipCredit,
    rl1BoxEQuebecTaxWithheld: report.rl1BoxEQuebecTaxWithheld,
    rl1BoxJPrivateHealthBenefit: report.rl1BoxJPrivateHealthBenefit,
    actualLine43800Transfer,
    maxLine43800Transfer: report.maxLine43800Transfer,
    outOfProvinceTaxWithheld: report.outOfProvinceTaxWithheld,
  });

  return {
    ...report,
    actualLine43800Transfer,
    actualLine43800Percent,
    notes,
  };
}

function buildCrossProvinceNotes(params: {
  isQC: boolean;
  scenario: CrossProvinceScenario;
  cppQppOverpayment: number;
  eiOverpayment: number;
  scheduleRQpipPayable: number;
  allowableQpipCredit: number;
  rl1BoxEQuebecTaxWithheld: number;
  rl1BoxJPrivateHealthBenefit: number;
  actualLine43800Transfer: number;
  maxLine43800Transfer: number;
  outOfProvinceTaxWithheld: number;
}): string[] {
  const notes: string[] = [];

  if (params.isQC) {
    notes.push(
      'Dec 31 Quebec resident: file both a Federal CRA T1 (with 16.5% Quebec abatement on Line 44000) and a Revenu Québec TP-1 return.'
    );
  } else {
    notes.push(
      'Dec 31 Ontario resident: file a single CRA T1 + Form ON428 return. Do not file a Revenu Québec TP-1 return even if you worked in Quebec.'
    );
  }

  if (params.cppQppOverpayment > 0) {
    notes.push(
      `Form RC381 reconciles CPP/QPP contributions and refunds $${params.cppQppOverpayment.toFixed(2)} of excess contributions on CRA Line 44800.`
    );
  }

  if (params.eiOverpayment > 0) {
    notes.push(
      `EI overpayment of $${params.eiOverpayment.toFixed(2)} (from out-of-province EI rates or multiple employers) is refunded on CRA Line 45000.`
    );
  }

  if (params.isQC && params.scheduleRQpipPayable > 0) {
    notes.push(
      `Revenu Québec Schedule R assesses $${params.scheduleRQpipPayable.toFixed(2)} in QPIP premiums (TP-1 Line 439) on outside-QC employment; credited on CRA Line 31205.`
    );
  } else if (!params.isQC && params.allowableQpipCredit > 0) {
    notes.push(
      `QPIP premiums of $${params.allowableQpipCredit.toFixed(2)} deducted by a QC employer are claimed as a non-refundable credit on CRA Line 31205 and Ontario ON428.`
    );
  }

  if (!params.isQC && params.rl1BoxEQuebecTaxWithheld > 0) {
    notes.push(
      `RL-1 Box E Quebec income tax withheld ($${params.rl1BoxEQuebecTaxWithheld.toFixed(2)}) is added directly to CRA Line 43700.`
    );
  }

  if (params.isQC && params.outOfProvinceTaxWithheld > 0) {
    notes.push(
      `CRA Line 43800 ↔ TP-1 Line 454 transfers $${params.actualLine43800Transfer.toFixed(2)} (max 45% cap: $${params.maxLine43800Transfer.toFixed(2)}) from outside-QC Box 22 withholdings to Revenu Québec.`
    );
  }

  if (params.rl1BoxJPrivateHealthBenefit > 0) {
    if (params.isQC) {
      notes.push(
        `RL-1 Box J private health plan benefit ($${params.rl1BoxJPrivateHealthBenefit.toFixed(2)}) is taxable on Revenu Québec TP-1 Line 101 only and excluded from Federal T1 Line 10100.`
      );
    } else {
      notes.push(
        `RL-1 Box J private health plan benefit ($${params.rl1BoxJPrivateHealthBenefit.toFixed(2)}) is Quebec-only and completely excluded from Federal T1 and Ontario ON428.`
      );
    }
  }

  return notes;
}
