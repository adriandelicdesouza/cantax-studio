import { calcProgressiveTax, clamp, round2 } from './math';
import { calculateOHP, getTaxTable } from './taxTables';
import type {
  CrossProvinceReport,
  LineItem,
  OntarioON428Result,
  TaxYear,
} from './types';

export interface OntarioCalcContext {
  taxYear: TaxYear;
  age: number;
  netIncome: number;
  taxableIncome: number;
  grossedUpEligibleDividends: number;
  grossedUpNonEligibleDividends: number;
  eligiblePensionAfterSplit: number;
  crossProvince: CrossProvinceReport;
  spouseNetIncome: number | null;
  claimSpousalAmount: boolean;
  claimedMedicalExpenses: number;
  claimedCharitableDonations: number;
}

export function calculateOntarioON428(ctx: OntarioCalcContext): OntarioON428Result {
  const { ontario: on } = getTaxTable(ctx.taxYear);

  const basicOntarioTax = calcProgressiveTax(ctx.taxableIncome, on.brackets);

  const bpa = on.bpa;
  const ageAmount =
    ctx.age >= 65
      ? round2(
          Math.max(
            0,
            on.ageAmountMax - Math.max(0, ctx.netIncome - on.ageAmountThreshold) * 0.15
          )
        )
      : 0;
  const spousalAmount =
    ctx.claimSpousalAmount && ctx.spouseNetIncome !== null
      ? round2(clamp(on.spousalMax + on.spousalExemption - ctx.spouseNetIncome, 0, on.spousalMax))
      : 0;
  const baseCppQpp = ctx.crossProvince.allowableTier1Base;
  const eiPremiums = round2(
    Math.min(ctx.crossProvince.totalEiPaid, ctx.crossProvince.requiredEi)
  );
  const qpipPremiums = ctx.crossProvince.allowableQpipCredit;
  const pensionAmount = round2(Math.min(ctx.eligiblePensionAfterSplit, on.pensionAmountMax));

  const medicalThreshold = Math.min(on.medicalMaxThreshold, ctx.netIncome * 0.03);
  const medicalAmount = round2(Math.max(0, ctx.claimedMedicalExpenses - medicalThreshold));

  const nonRefundableCreditsBase = round2(
    bpa +
      ageAmount +
      spousalAmount +
      baseCppQpp +
      eiPremiums +
      qpipPremiums +
      pensionAmount +
      medicalAmount
  );

  const nonRefundableCredits = round2(nonRefundableCreditsBase * on.creditRate);

  const donations = Math.max(0, ctx.claimedCharitableDonations);
  const donationCredit = round2(
    Math.min(200, donations) * on.donationLowRate +
      Math.max(0, donations - 200) * on.donationHighRate
  );

  const dividendTaxCredit = round2(
    ctx.grossedUpEligibleDividends * on.eligibleDtcRate +
      ctx.grossedUpNonEligibleDividends * on.nonEligibleDtcRate
  );

  const taxAfterCredits = round2(
    Math.max(0, basicOntarioTax - nonRefundableCredits - donationCredit - dividendTaxCredit)
  );

  // 2-tier Ontario surtax
  const surtaxTier1 = round2(Math.max(0, taxAfterCredits - on.surtaxT1) * 0.2);
  const surtaxTier2 = round2(Math.max(0, taxAfterCredits - on.surtaxT2) * 0.36);
  const totalSurtax = round2(surtaxTier1 + surtaxTier2);

  // Ontario Tax Reduction
  const taxWithSurtax = round2(taxAfterCredits + totalSurtax);
  const taxReduction = round2(clamp(on.taxReductionBasic * 2 - taxWithSurtax, 0, taxWithSurtax));

  // Ontario Health Premium
  const healthPremium = calculateOHP(ctx.taxableIncome);

  const totalOntarioTax = round2(Math.max(0, taxWithSurtax - taxReduction) + healthPremium);

  const lines: LineItem[] = [
    { line: 'Taxable', label: 'Ontario taxable income', amount: ctx.taxableIncome, section: 'Ontario Tax on Taxable Income' },
    { line: 'Basic', label: 'Basic Ontario tax', amount: basicOntarioTax, section: 'Ontario Tax on Taxable Income' },

    { line: '58040', label: 'Ontario basic personal amount', amount: bpa, section: 'Ontario Non-Refundable Credits' },
    { line: '58080', label: 'Ontario age amount (65+)', amount: ageAmount, section: 'Ontario Non-Refundable Credits' },
    { line: '58120', label: 'Ontario spouse or common-law partner amount', amount: spousalAmount, section: 'Ontario Non-Refundable Credits' },
    { line: '58240', label: 'Base CPP or QPP contributions', amount: baseCppQpp, section: 'Ontario Non-Refundable Credits' },
    { line: '58300', label: 'Employment insurance premiums', amount: eiPremiums, section: 'Ontario Non-Refundable Credits' },
    { line: '58305', label: 'QPIP premiums paid', amount: qpipPremiums, section: 'Ontario Non-Refundable Credits' },
    { line: '58360', label: 'Ontario pension income amount', amount: pensionAmount, section: 'Ontario Non-Refundable Credits' },
    { line: '58689', label: 'Ontario allowable medical expenses', amount: medicalAmount, section: 'Ontario Non-Refundable Credits' },
    { line: '61500', label: 'Ontario non-refundable tax credits (5.05%)', amount: nonRefundableCredits, section: 'Ontario Non-Refundable Credits' },
    { line: '58969', label: 'Ontario donations tax credit', amount: donationCredit, section: 'Ontario Non-Refundable Credits' },
    { line: '61520', label: 'Ontario dividend tax credit', amount: dividendTaxCredit, section: 'Ontario Non-Refundable Credits' },

    { line: 'BasicNet', label: 'Ontario tax after credits', amount: taxAfterCredits, section: 'Surtax, Reduction & OHP' },
    { line: 'Surtax1', label: `Ontario surtax tier 1 (20% over $${on.surtaxT1.toLocaleString('en-CA')})`, amount: surtaxTier1, section: 'Surtax, Reduction & OHP' },
    { line: 'Surtax2', label: `Ontario surtax tier 2 (+36% over $${on.surtaxT2.toLocaleString('en-CA')})`, amount: surtaxTier2, section: 'Surtax, Reduction & OHP' },
    { line: 'Surtax', label: 'Total Ontario surtax', amount: totalSurtax, section: 'Surtax, Reduction & OHP' },
    { line: 'Reduction', label: 'Ontario tax reduction', amount: taxReduction, section: 'Surtax, Reduction & OHP' },
    { line: 'OHP', label: 'Ontario Health Premium', amount: healthPremium, section: 'Surtax, Reduction & OHP' },
    { line: '42800', label: 'Total Ontario tax (carried to CRA Line 42800)', amount: totalOntarioTax, section: 'Surtax, Reduction & OHP' },
  ];

  return {
    taxableIncome: ctx.taxableIncome,
    basicOntarioTax,
    nonRefundableCreditsBase,
    nonRefundableCredits,
    dividendTaxCredit,
    donationCredit,
    taxAfterCredits,
    surtaxTier1,
    surtaxTier2,
    totalSurtax,
    taxReduction,
    healthPremium,
    totalOntarioTax,
    lines,
  };
}
