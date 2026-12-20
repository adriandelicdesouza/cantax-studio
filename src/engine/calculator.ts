import { applyLine43800Transfer, evaluateCrossProvince } from './crossProvince';
import { calculateFederalT1, computeFederalNetIncome } from './federal';
import { clamp, round2 } from './math';
import { calculateOntarioON428 } from './ontario';
import { calculateQuebecTP1, computeQuebecNetIncome } from './quebec';
import type {
  HouseholdInput,
  HouseholdReturnResult,
  TaxpayerInput,
  TaxpayerReturnResult,
} from './types';

function evaluateCore(
  input: HouseholdInput,
  medicalClaimant: 'primary' | 'spouse',
  donationClaimant: 'primary' | 'spouse'
): HouseholdReturnResult {
  const { taxYear, filingMode, primary, spouse, optimization } = input;
  const isCoupled = filingMode === 'coupled';

  const calcAge = (birthYear: number): number =>
    birthYear >= 1900 && birthYear <= taxYear ? taxYear - birthYear : 0;

  const primaryAge = calcAge(primary.birthYear);
  const spouseAge = calcAge(spouse.birthYear);

  // Pension splitting (coupled, transferor age >= 65)
  let primarySplitIn = 0;
  let primarySplitOut = 0;
  let spouseSplitIn = 0;
  let spouseSplitOut = 0;

  if (isCoupled) {
    const ratio = clamp(optimization.pensionSplitRatio, 0, 0.5);
    if (ratio > 0) {
      if (optimization.pensionSplitFrom === 'primary' && primaryAge >= 65) {
        const eligible = round2(
          primary.t4aSlips.reduce((sum, s) => sum + Math.max(0, s.box16_pension), 0)
        );
        const split = round2(eligible * ratio);
        primarySplitOut = split;
        spouseSplitIn = split;
      } else if (optimization.pensionSplitFrom === 'spouse' && spouseAge >= 65) {
        const eligible = round2(
          spouse.t4aSlips.reduce((sum, s) => sum + Math.max(0, s.box16_pension), 0)
        );
        const split = round2(eligible * ratio);
        spouseSplitOut = split;
        primarySplitIn = split;
      }
    }
  }

  // Pass 1 cross-province reports (before QC Line 43800 transfer)
  const primaryCP1 = evaluateCrossProvince(primary, taxYear, 0);
  const spouseCP1 = isCoupled ? evaluateCrossProvince(spouse, taxYear, 0) : null;

  // Net income previews
  const primaryFedPrev = computeFederalNetIncome(
    primary,
    taxYear,
    primaryCP1,
    primarySplitIn,
    primarySplitOut
  );
  const spouseFedPrev = isCoupled
    ? computeFederalNetIncome(spouse, taxYear, spouseCP1!, spouseSplitIn, spouseSplitOut)
    : null;

  const primaryQcPrev =
    primary.residenceProvince === 'QC'
      ? computeQuebecNetIncome(primary, taxYear, primaryCP1, primarySplitIn, primarySplitOut)
      : null;
  const spouseQcPrev =
    isCoupled && spouse.residenceProvince === 'QC'
      ? computeQuebecNetIncome(spouse, taxYear, spouseCP1!, spouseSplitIn, spouseSplitOut)
      : null;

  const primaryQcNet = primaryQcPrev?.netIncomeLine275 ?? primaryFedPrev.netIncomeLine23600;
  const spouseQcNet = isCoupled
    ? (spouseQcPrev?.netIncomeLine275 ?? spouseFedPrev!.netIncomeLine23600)
    : 0;
  const familyNetIncome = round2(primaryQcNet + spouseQcNet);

  // Pooled medical & donations
  const totalMedical = round2(
    Math.max(0, primary.medicalExpenses) + (isCoupled ? Math.max(0, spouse.medicalExpenses) : 0)
  );
  const totalDonations = round2(
    Math.max(0, primary.charitableDonations) +
      (isCoupled ? Math.max(0, spouse.charitableDonations) : 0)
  );

  const primaryMedical = !isCoupled || medicalClaimant === 'primary' ? totalMedical : 0;
  const spouseMedical = isCoupled && medicalClaimant === 'spouse' ? totalMedical : 0;
  const primaryDonations = !isCoupled || donationClaimant === 'primary' ? totalDonations : 0;
  const spouseDonations = isCoupled && donationClaimant === 'spouse' ? totalDonations : 0;

  // Spousal amount eligibility (only one spouse claims; higher net income claims)
  const primaryClaimsSpousal =
    isCoupled && primaryFedPrev.netIncomeLine23600 >= spouseFedPrev!.netIncomeLine23600;
  const spouseClaimsSpousal = isCoupled && !primaryClaimsSpousal;

  // Quebec Pass 1 (before Schedule A transfer & Line 43800 transfer)
  const primaryQcPass1 =
    primary.residenceProvince === 'QC'
      ? calculateQuebecTP1(primary, {
          taxYear,
          age: primaryAge,
          crossProvince: primaryCP1,
          pensionSplitIn: primarySplitIn,
          pensionSplitOut: primarySplitOut,
          familyNetIncome,
          claimedMedicalExpenses: primaryMedical,
          claimedCharitableDonations: primaryDonations,
          spousalTransferInLine431: 0,
        })
      : null;

  const spouseQcPass1 =
    isCoupled && spouse.residenceProvince === 'QC'
      ? calculateQuebecTP1(spouse, {
          taxYear,
          age: spouseAge,
          crossProvince: spouseCP1!,
          pensionSplitIn: spouseSplitIn,
          pensionSplitOut: spouseSplitOut,
          familyNetIncome,
          claimedMedicalExpenses: spouseMedical,
          claimedCharitableDonations: spouseDonations,
          spousalTransferInLine431: 0,
        })
      : null;

  // Schedule A unused non-refundable credit transfer between QC spouses
  const primaryQcTransferIn =
    isCoupled && primary.residenceProvince === 'QC' && spouseQcPass1
      ? spouseQcPass1.unusedCreditsAvailableForSpouse
      : 0;
  const spouseQcTransferIn =
    isCoupled && spouse.residenceProvince === 'QC' && primaryQcPass1
      ? primaryQcPass1.unusedCreditsAvailableForSpouse
      : 0;

  const primaryQcPass2 =
    primary.residenceProvince === 'QC'
      ? calculateQuebecTP1(primary, {
          taxYear,
          age: primaryAge,
          crossProvince: primaryCP1,
          pensionSplitIn: primarySplitIn,
          pensionSplitOut: primarySplitOut,
          familyNetIncome,
          claimedMedicalExpenses: primaryMedical,
          claimedCharitableDonations: primaryDonations,
          spousalTransferInLine431: primaryQcTransferIn,
        })
      : null;

  const spouseQcPass2 =
    isCoupled && spouse.residenceProvince === 'QC'
      ? calculateQuebecTP1(spouse, {
          taxYear,
          age: spouseAge,
          crossProvince: spouseCP1!,
          pensionSplitIn: spouseSplitIn,
          pensionSplitOut: spouseSplitOut,
          familyNetIncome,
          claimedMedicalExpenses: spouseMedical,
          claimedCharitableDonations: spouseDonations,
          spousalTransferInLine431: spouseQcTransferIn,
        })
      : null;

  // Pass 2 cross-province Line 43800 ↔ TP-1 Line 454 transfer
  const primaryCP = primaryQcPass2
    ? applyLine43800Transfer(primaryCP1, primary, primaryQcPass2.totalTaxPayableLine450)
    : primaryCP1;

  const spouseCP = isCoupled
    ? spouseQcPass2
      ? applyLine43800Transfer(spouseCP1!, spouse, spouseQcPass2.totalTaxPayableLine450)
      : spouseCP1!
    : null;

  // Final Quebec TP-1
  const primaryQc =
    primary.residenceProvince === 'QC'
      ? calculateQuebecTP1(primary, {
          taxYear,
          age: primaryAge,
          crossProvince: primaryCP,
          pensionSplitIn: primarySplitIn,
          pensionSplitOut: primarySplitOut,
          familyNetIncome,
          claimedMedicalExpenses: primaryMedical,
          claimedCharitableDonations: primaryDonations,
          spousalTransferInLine431: primaryQcTransferIn,
        })
      : null;

  const spouseQc =
    isCoupled && spouse.residenceProvince === 'QC'
      ? calculateQuebecTP1(spouse, {
          taxYear,
          age: spouseAge,
          crossProvince: spouseCP!,
          pensionSplitIn: spouseSplitIn,
          pensionSplitOut: spouseSplitOut,
          familyNetIncome,
          claimedMedicalExpenses: spouseMedical,
          claimedCharitableDonations: spouseDonations,
          spousalTransferInLine431: spouseQcTransferIn,
        })
      : null;

  // Ontario ON428
  const primaryOn =
    primary.residenceProvince === 'ON'
      ? calculateOntarioON428({
          taxYear,
          age: primaryAge,
          netIncome: primaryFedPrev.netIncomeLine23600,
          taxableIncome: primaryFedPrev.taxableIncomeLine26000,
          grossedUpEligibleDividends: primaryFedPrev.summary.grossedUpEligibleDividends,
          grossedUpNonEligibleDividends: primaryFedPrev.summary.grossedUpNonEligibleDividends,
          eligiblePensionAfterSplit: primaryFedPrev.eligiblePensionAfterSplit,
          crossProvince: primaryCP,
          spouseNetIncome: isCoupled ? spouseFedPrev!.netIncomeLine23600 : null,
          claimSpousalAmount: primaryClaimsSpousal,
          claimedMedicalExpenses: primaryMedical,
          claimedCharitableDonations: primaryDonations,
        })
      : null;

  const spouseOn =
    isCoupled && spouse.residenceProvince === 'ON'
      ? calculateOntarioON428({
          taxYear,
          age: spouseAge,
          netIncome: spouseFedPrev!.netIncomeLine23600,
          taxableIncome: spouseFedPrev!.taxableIncomeLine26000,
          grossedUpEligibleDividends: spouseFedPrev!.summary.grossedUpEligibleDividends,
          grossedUpNonEligibleDividends: spouseFedPrev!.summary.grossedUpNonEligibleDividends,
          eligiblePensionAfterSplit: spouseFedPrev!.eligiblePensionAfterSplit,
          crossProvince: spouseCP!,
          spouseNetIncome: primaryFedPrev.netIncomeLine23600,
          claimSpousalAmount: spouseClaimsSpousal,
          claimedMedicalExpenses: spouseMedical,
          claimedCharitableDonations: spouseDonations,
        })
      : null;

  // Federal T1
  const primaryFed = calculateFederalT1(primary, {
    taxYear,
    age: primaryAge,
    crossProvince: primaryCP,
    pensionSplitIn: primarySplitIn,
    pensionSplitOut: primarySplitOut,
    spouseNetIncome: isCoupled ? spouseFedPrev!.netIncomeLine23600 : null,
    claimSpousalAmount: primaryClaimsSpousal,
    claimedMedicalExpenses: primaryMedical,
    claimedCharitableDonations: primaryDonations,
    provincialTaxLine42800: primaryOn?.totalOntarioTax ?? 0,
  });

  const spouseFed = isCoupled
    ? calculateFederalT1(spouse, {
        taxYear,
        age: spouseAge,
        crossProvince: spouseCP!,
        pensionSplitIn: spouseSplitIn,
        pensionSplitOut: spouseSplitOut,
        spouseNetIncome: primaryFedPrev.netIncomeLine23600,
        claimSpousalAmount: spouseClaimsSpousal,
        claimedMedicalExpenses: spouseMedical,
        claimedCharitableDonations: spouseDonations,
        provincialTaxLine42800: spouseOn?.totalOntarioTax ?? 0,
      })
    : null;

  const buildTaxpayerResult = (
    tp: TaxpayerInput,
    age: number,
    cp: typeof primaryCP,
    fed: typeof primaryFed,
    on: typeof primaryOn,
    qc: typeof primaryQc
  ): TaxpayerReturnResult => {
    const totalIncome = fed.totalIncomeLine15000;
    const netIncome = fed.netIncomeLine23600;
    const taxableIncome = fed.taxableIncomeLine26000;
    const totalTaxPayable =
      tp.residenceProvince === 'QC' && qc
        ? round2(fed.netFederalTaxLine42000 + qc.totalTaxPayableLine450)
        : fed.totalPayableLine43500;
    const effectiveTaxRate = totalIncome > 0 ? round2((totalTaxPayable / totalIncome) * 100) : 0;
    const combinedRefundOrOwing = round2(fed.netBalance + (qc?.netBalance ?? 0));

    return {
      residenceProvince: tp.residenceProvince,
      age,
      totalIncome,
      netIncome,
      taxableIncome,
      totalTaxPayable,
      effectiveTaxRate,
      combinedMarginalRate: 0,
      combinedRefundOrOwing,
      crossProvince: cp,
      federal: fed,
      ontario: on,
      quebec: qc,
    };
  };

  const primaryResult = buildTaxpayerResult(
    primary,
    primaryAge,
    primaryCP,
    primaryFed,
    primaryOn,
    primaryQc
  );
  const spouseResult = isCoupled
    ? buildTaxpayerResult(spouse, spouseAge, spouseCP!, spouseFed!, spouseOn, spouseQc)
    : null;

  const combinedTotalIncome = round2(
    primaryResult.totalIncome + (spouseResult?.totalIncome ?? 0)
  );
  const combinedTaxableIncome = round2(
    primaryResult.taxableIncome + (spouseResult?.taxableIncome ?? 0)
  );
  const combinedTotalTax = round2(
    primaryResult.totalTaxPayable + (spouseResult?.totalTaxPayable ?? 0)
  );
  const combinedFederalBalance = round2(
    primaryResult.federal.netBalance + (spouseResult?.federal.netBalance ?? 0)
  );
  const combinedQuebecBalance = round2(
    (primaryResult.quebec?.netBalance ?? 0) + (spouseResult?.quebec?.netBalance ?? 0)
  );
  const combinedNetBalance = round2(combinedFederalBalance + combinedQuebecBalance);

  return {
    taxYear,
    filingMode,
    primary: primaryResult,
    spouse: spouseResult,
    combinedTotalIncome,
    combinedTaxableIncome,
    combinedTotalTax,
    combinedFederalBalance,
    combinedQuebecBalance,
    combinedNetBalance,
    effectiveMedicalClaimant: medicalClaimant,
    effectiveDonationClaimant: donationClaimant,
  };
}

function addMarginalProbe(taxpayer: TaxpayerInput): TaxpayerInput {
  return {
    ...taxpayer,
    t4aSlips: [
      ...taxpayer.t4aSlips,
      {
        id: '__marginal_probe__',
        payerName: 'Marginal Probe',
        provinceOfPayer: taxpayer.residenceProvince,
        box16_pension: 0,
        box20_selfEmployedCommissions: 0,
        box22_incomeTaxDeducted: 0,
        box28_otherIncome: 100,
        box48_feesForServices: 0,
        rl1BoxE_quebecTaxDeducted: 0,
      },
    ],
  };
}

export function calculateHouseholdReturn(input: HouseholdInput): HouseholdReturnResult {
  const isCoupled = input.filingMode === 'coupled';

  let bestMedical: 'primary' | 'spouse' = 'primary';
  let bestDonation: 'primary' | 'spouse' = 'primary';

  if (isCoupled) {
    const medOptions: ('primary' | 'spouse')[] =
      input.optimization.medicalClaimant === 'auto'
        ? ['primary', 'spouse']
        : [input.optimization.medicalClaimant];
    const donOptions: ('primary' | 'spouse')[] =
      input.optimization.donationClaimant === 'auto'
        ? ['primary', 'spouse']
        : [input.optimization.donationClaimant];

    let bestTax = Infinity;
    for (const m of medOptions) {
      for (const d of donOptions) {
        const res = evaluateCore(input, m, d);
        if (res.combinedTotalTax < bestTax - 0.001) {
          bestTax = res.combinedTotalTax;
          bestMedical = m;
          bestDonation = d;
        }
      }
    }
  }

  const base = evaluateCore(input, bestMedical, bestDonation);

  // Finite-difference +$100 marginal rate for primary
  const primaryBumped = evaluateCore(
    { ...input, primary: addMarginalProbe(input.primary) },
    bestMedical,
    bestDonation
  );
  const primaryMarginal = round2(
    Math.max(0, primaryBumped.primary.totalTaxPayable - base.primary.totalTaxPayable)
  );

  let spouseWithMarginal = base.spouse;
  if (isCoupled && base.spouse) {
    const spouseBumped = evaluateCore(
      { ...input, spouse: addMarginalProbe(input.spouse) },
      bestMedical,
      bestDonation
    );
    const spouseMarginal = round2(
      Math.max(
        0,
        (spouseBumped.spouse?.totalTaxPayable ?? 0) - base.spouse.totalTaxPayable
      )
    );
    spouseWithMarginal = {
      ...base.spouse,
      combinedMarginalRate: spouseMarginal,
    };
  }

  return {
    ...base,
    primary: {
      ...base.primary,
      combinedMarginalRate: primaryMarginal,
    },
    spouse: spouseWithMarginal,
  };
}
