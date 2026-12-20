import { calculateHouseholdReturn } from './calculator';
import { clamp, round2 } from './math';
import { TAX_YEARS, getTaxTable } from './taxTables';
import type {
  HouseholdInput,
  MultiYearComparisonRow,
  OptimizationSettings,
  RrspFhsaRecommendation,
  SpousalOptimizationResult,
  TaxYear,
  TaxpayerInput,
} from './types';

function applyAdditionalContribution(
  household: HouseholdInput,
  who: 'primary' | 'spouse',
  addFhsa: number,
  addRrsp: number
): HouseholdInput {
  const patch = (tp: TaxpayerInput): TaxpayerInput => ({
    ...tp,
    fhsaContribution: round2(tp.fhsaContribution + addFhsa),
    rrspContribution: round2(tp.rrspContribution + addRrsp),
  });
  return who === 'primary'
    ? { ...household, primary: patch(household.primary) }
    : { ...household, spouse: patch(household.spouse) };
}

export function optimizeRrspFhsa(
  household: HouseholdInput,
  who: 'primary' | 'spouse' = 'primary'
): RrspFhsaRecommendation {
  const effectiveWho: 'primary' | 'spouse' =
    who === 'spouse' && household.filingMode === 'coupled' ? 'spouse' : 'primary';

  const target = effectiveWho === 'primary' ? household.primary : household.spouse;
  const table = getTaxTable(household.taxYear);
  const { federal: fed, ontario: on, quebec: qc } = table;

  const fhsaCap = Math.min(Math.max(0, target.fhsaAnnualRoom), fed.fhsaAnnualLimit);
  const rrspCap = Math.min(Math.max(0, target.rrspDeductionLimit), fed.rrspDollarLimit);

  const fhsaRoomAvailable = round2(Math.max(0, fhsaCap - Math.max(0, target.fhsaContribution)));
  const rrspRoomAvailable = round2(Math.max(0, rrspCap - Math.max(0, target.rrspContribution)));
  const totalAvailable = round2(fhsaRoomAvailable + rrspRoomAvailable);

  const baseResult = calculateHouseholdReturn(household);
  const baseTax = baseResult.combinedTotalTax;
  const baseTarget = effectiveWho === 'primary' ? baseResult.primary : baseResult.spouse!;
  const currentTaxableIncome = baseTarget.taxableIncome;

  const evalContribution = (amount: number) => {
    const contrib = round2(clamp(amount, 0, totalAvailable));
    const fhsaPart = round2(Math.min(contrib, fhsaRoomAvailable));
    const rrspPart = round2(Math.min(Math.max(0, contrib - fhsaPart), rrspRoomAvailable));
    const sim = calculateHouseholdReturn(
      applyAdditionalContribution(household, effectiveWho, fhsaPart, rrspPart)
    );
    const taxSavings = round2(Math.max(0, baseTax - sim.combinedTotalTax));
    const effectiveRate = contrib > 0 ? round2((taxSavings / contrib) * 100) : 0;
    return {
      totalContribution: contrib,
      fhsaPart,
      rrspPart,
      taxSavings,
      effectiveRate,
      simMarginal:
        effectiveWho === 'primary'
          ? sim.primary.combinedMarginalRate
          : (sim.spouse?.combinedMarginalRate ?? 0),
    };
  };

  // Curve in $1,000 steps up to min(availableRoom, 40000)
  const maxCurve = Math.min(totalAvailable, 40000);
  const curve: { contribution: number; taxSavings: number; marginalRate: number }[] = [
    {
      contribution: 0,
      taxSavings: 0,
      marginalRate: baseTarget.combinedMarginalRate,
    },
  ];

  let prevSavings = 0;
  let prevContrib = 0;
  for (let step = 1000; step <= maxCurve; step += 1000) {
    const res = evalContribution(step);
    const stepDelta = step - prevContrib;
    const stepRate = stepDelta > 0 ? round2(((res.taxSavings - prevSavings) / stepDelta) * 100) : 0;
    curve.push({
      contribution: step,
      taxSavings: res.taxSavings,
      marginalRate: stepRate,
    });
    prevSavings = res.taxSavings;
    prevContrib = step;
  }

  if (maxCurve > 0 && maxCurve % 1000 !== 0) {
    const res = evalContribution(maxCurve);
    const stepDelta = maxCurve - prevContrib;
    const stepRate = stepDelta > 0 ? round2(((res.taxSavings - prevSavings) / stepDelta) * 100) : 0;
    curve.push({
      contribution: maxCurve,
      taxSavings: res.taxSavings,
      marginalRate: stepRate,
    });
  }

  // Candidate bracket-drop sweet spots
  const candidates: { label: string; amount: number }[] = [];

  if (fhsaRoomAvailable > 0) {
    candidates.push({
      label: 'Max Out Remaining FHSA',
      amount: fhsaRoomAvailable,
    });
  }

  // Federal bracket ceilings
  for (const b of fed.brackets) {
    if (Number.isFinite(b.upTo) && currentTaxableIncome > b.upTo) {
      const drop = round2(currentTaxableIncome - b.upTo);
      if (drop >= 250 && drop <= totalAvailable) {
        candidates.push({
          label: `Drop to Federal $${b.upTo.toLocaleString('en-CA')} Bracket`,
          amount: drop,
        });
      }
    }
  }

  // Provincial bracket ceilings
  const provBrackets = target.residenceProvince === 'QC' ? qc.brackets : on.brackets;
  const provName = target.residenceProvince === 'QC' ? 'Quebec' : 'Ontario';
  for (const b of provBrackets) {
    if (Number.isFinite(b.upTo) && currentTaxableIncome > b.upTo) {
      const drop = round2(currentTaxableIncome - b.upTo);
      if (drop >= 250 && drop <= totalAvailable) {
        candidates.push({
          label: `Drop to ${provName} $${b.upTo.toLocaleString('en-CA')} Bracket`,
          amount: drop,
        });
      }
    }
  }

  if (totalAvailable > 0) {
    candidates.push({
      label: 'Use All Remaining FHSA + RRSP Room',
      amount: totalAvailable,
    });
  }

  // Deduplicate nearby amounts (within $100) and evaluate
  const evaluatedSpots: RrspFhsaRecommendation['sweetSpots'] = [];
  for (const cand of candidates) {
    const roundedAmt = round2(cand.amount);
    if (roundedAmt <= 0) continue;
    const alreadyExists = evaluatedSpots.some(
      (s) => Math.abs(s.totalContribution - roundedAmt) < 100
    );
    if (alreadyExists) continue;

    const r = evalContribution(roundedAmt);
    if (r.taxSavings > 0) {
      evaluatedSpots.push({
        label: cand.label,
        totalContribution: r.totalContribution,
        fhsaPart: r.fhsaPart,
        rrspPart: r.rrspPart,
        taxSavings: r.taxSavings,
        effectiveRate: r.effectiveRate,
      });
    }
  }

  // Sort by highest effective tax-savings rate, then by larger savings
  evaluatedSpots.sort((a, b) => {
    if (Math.abs(b.effectiveRate - a.effectiveRate) > 0.25) {
      return b.effectiveRate - a.effectiveRate;
    }
    return b.taxSavings - a.taxSavings;
  });

  const sweetSpots = evaluatedSpots.slice(0, 3);
  const topSpot = sweetSpots[0];

  return {
    fhsaRoomAvailable,
    rrspRoomAvailable,
    recommendedFhsa: topSpot?.fhsaPart ?? 0,
    recommendedRrsp: topSpot?.rrspPart ?? 0,
    estimatedTaxSavings: topSpot?.taxSavings ?? 0,
    effectiveReturnPercent: topSpot?.effectiveRate ?? 0,
    sweetSpots,
    curve,
  };
}

export function optimizeHousehold(household: HouseholdInput): SpousalOptimizationResult {
  const currentRes = calculateHouseholdReturn(household);
  const currentTax = currentRes.combinedTotalTax;

  if (household.filingMode !== 'coupled') {
    return {
      currentTax,
      optimizedTax: currentTax,
      savings: 0,
      recommended: { ...household.optimization },
      explanations: [
        'Switch to Coupled filing mode to optimize spousal pension splitting, medical expenses, and charitable donations.',
      ],
    };
  }

  const calcAge = (birthYear: number): number =>
    birthYear >= 1900 && birthYear <= household.taxYear ? household.taxYear - birthYear : 0;
  const primaryAge = calcAge(household.primary.birthYear);
  const spouseAge = calcAge(household.spouse.birthYear);

  const primaryPension = household.primary.t4aSlips.reduce(
    (sum, s) => sum + Math.max(0, s.box16_pension),
    0
  );
  const spousePension = household.spouse.t4aSlips.reduce(
    (sum, s) => sum + Math.max(0, s.box16_pension),
    0
  );

  const canSplitFromPrimary = primaryAge >= 65 && primaryPension > 0;
  const canSplitFromSpouse = spouseAge >= 65 && spousePension > 0;

  let bestTax = currentTax;
  let bestOpt: OptimizationSettings = {
    pensionSplitRatio: household.optimization.pensionSplitRatio,
    pensionSplitFrom: household.optimization.pensionSplitFrom,
    medicalClaimant: currentRes.effectiveMedicalClaimant,
    donationClaimant: currentRes.effectiveDonationClaimant,
  };

  const evaluateCandidate = (opt: OptimizationSettings) => {
    const res = calculateHouseholdReturn({ ...household, optimization: opt });
    if (res.combinedTotalTax < bestTax - 0.005) {
      bestTax = res.combinedTotalTax;
      bestOpt = opt;
    }
  };

  const claimants: ('primary' | 'spouse')[] = ['primary', 'spouse'];

  // Coarse sweep (0.05 steps)
  const splitSources: { from: 'primary' | 'spouse'; ratios: number[] }[] = [
    { from: household.optimization.pensionSplitFrom, ratios: [0] },
  ];
  if (canSplitFromPrimary) {
    const ratios: number[] = [];
    for (let r = 5; r <= 50; r += 5) ratios.push(r / 100);
    splitSources.push({ from: 'primary', ratios });
  }
  if (canSplitFromSpouse) {
    const ratios: number[] = [];
    for (let r = 5; r <= 50; r += 5) ratios.push(r / 100);
    splitSources.push({ from: 'spouse', ratios });
  }

  for (const med of claimants) {
    for (const don of claimants) {
      for (const src of splitSources) {
        for (const ratio of src.ratios) {
          evaluateCandidate({
            pensionSplitRatio: ratio,
            pensionSplitFrom: src.from,
            medicalClaimant: med,
            donationClaimant: don,
          });
        }
      }
    }
  }

  // Fine sweep (0.01 steps around best ratio)
  if (
    (bestOpt.pensionSplitFrom === 'primary' && canSplitFromPrimary) ||
    (bestOpt.pensionSplitFrom === 'spouse' && canSplitFromSpouse)
  ) {
    const centerPct = Math.round(bestOpt.pensionSplitRatio * 100);
    const minPct = Math.max(0, centerPct - 4);
    const maxPct = Math.min(50, centerPct + 4);
    for (let pct = minPct; pct <= maxPct; pct += 1) {
      evaluateCandidate({
        ...bestOpt,
        pensionSplitRatio: round2(pct / 100),
      });
    }
  }

  const savings = round2(Math.max(0, currentTax - bestTax));
  const explanations: string[] = [];

  if (bestOpt.pensionSplitRatio > 0) {
    const fromLabel =
      bestOpt.pensionSplitFrom === 'primary'
        ? household.primary.name || 'Primary'
        : household.spouse.name || 'Spouse';
    const toLabel =
      bestOpt.pensionSplitFrom === 'primary'
        ? household.spouse.name || 'Spouse'
        : household.primary.name || 'Primary';
    explanations.push(
      `Split ${Math.round(bestOpt.pensionSplitRatio * 100)}% of ${fromLabel}'s eligible T4A pension income to ${toLabel} to equalize marginal tax brackets and preserve Age/Schedule B credits.`
    );
  } else if (canSplitFromPrimary || canSplitFromSpouse) {
    explanations.push(
      'No pension split required — keeping pension income unsplit yields the lowest combined tax.'
    );
  }

  const totalMed = household.primary.medicalExpenses + household.spouse.medicalExpenses;
  if (totalMed > 0) {
    const medName =
      bestOpt.medicalClaimant === 'primary'
        ? household.primary.name || 'Primary'
        : household.spouse.name || 'Spouse';
    explanations.push(
      `Claim pooled medical expenses ($${totalMed.toLocaleString('en-CA')}) on ${medName}'s return to minimize the 3% net-income threshold.`
    );
  }

  const totalDon = household.primary.charitableDonations + household.spouse.charitableDonations;
  if (totalDon > 0) {
    const donName =
      bestOpt.donationClaimant === 'primary'
        ? household.primary.name || 'Primary'
        : household.spouse.name || 'Spouse';
    explanations.push(
      `Pool charitable donations ($${totalDon.toLocaleString('en-CA')}) on ${donName}'s return to maximize the above-$200 high-rate tax credit.`
    );
  }

  if (savings === 0) {
    explanations.push('Your current household allocation is already tax-optimal.');
  }

  return {
    currentTax,
    optimizedTax: bestTax,
    savings,
    recommended: bestOpt,
    explanations,
  };
}

const YEAR_NOTES: Record<TaxYear, string> = {
  2023: '2023: 15.0% lowest fed rate, no CPP2/QPP2 tier',
  2024: '2024: 15.0% lowest fed rate, CPP2/QPP2 introduced ($188 max)',
  2025: '2025: 14.5% lowest fed rate, CPP2/QPP2 $396 max',
  2026: '2026: 14.0% lowest fed rate, QPP1 6.30% & QPIP 0.430%',
};

export function compareMultiYear(household: HouseholdInput): MultiYearComparisonRow[] {
  return TAX_YEARS.map((taxYear) => {
    const res = calculateHouseholdReturn({ ...household, taxYear });
    const federalTax = round2(
      res.primary.federal.netFederalTaxLine42000 +
        (res.spouse?.federal.netFederalTaxLine42000 ?? 0)
    );
    const provincialTax = round2(
      (res.primary.ontario?.totalOntarioTax ?? res.primary.quebec?.totalTaxPayableLine450 ?? 0) +
        (res.spouse?.ontario?.totalOntarioTax ?? res.spouse?.quebec?.totalTaxPayableLine450 ?? 0)
    );
    const effectiveRate =
      res.combinedTotalIncome > 0
        ? round2((res.combinedTotalTax / res.combinedTotalIncome) * 100)
        : 0;

    return {
      taxYear,
      totalIncome: res.combinedTotalIncome,
      totalTax: res.combinedTotalTax,
      federalTax,
      provincialTax,
      effectiveRate,
      marginalRate: res.primary.combinedMarginalRate,
      netBalance: res.combinedNetBalance,
      payrollDeltaNote: YEAR_NOTES[taxYear],
    };
  });
}
