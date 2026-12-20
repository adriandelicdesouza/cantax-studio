import { round2 } from './math';
import type { TaxYear, YearTaxTable } from './types';

const COMMON_FEDERAL_DIVIDENDS = {
  eligibleDividendGrossUp: 1.38,
  eligibleDividendDtcRate: 0.150198,
  nonEligibleDividendGrossUp: 1.15,
  nonEligibleDividendDtcRate: 0.090301,
  pensionAmountMax: 2000,
  homeBuyersAmount: 10000,
  fhsaAnnualLimit: 8000,
  fhsaLifetimeLimit: 40000,
  capitalGainsInclusionRate: 0.5,
  quebecAbatementRate: 0.165,
} as const;

const COMMON_ONTARIO = {
  creditRate: 0.0505,
  eligibleDtcRate: 0.1,
  nonEligibleDtcRate: 0.029863,
  donationLowRate: 0.0505,
  donationHighRate: 0.1116,
} as const;

const COMMON_QUEBEC = {
  creditRate: 0.14,
  workerDeductionRate: 0.06,
  scheduleBClawbackRate: 0.1875,
  eligibleDtcRate: 0.117,
  nonEligibleDtcRate: 0.0342,
  donationLowRate: 0.2,
  donationMidRate: 0.24,
  donationHighRate: 0.2575,
  homeBuyersCredit: 1400,
  medicalRate: 0.2,
  medicalIncomeThresholdRate: 0.03,
} as const;

export const TAX_YEARS: TaxYear[] = [2023, 2024, 2025, 2026];

export const TAX_TABLES: Record<TaxYear, YearTaxTable> = {
  2023: {
    year: 2023,
    federal: {
      ...COMMON_FEDERAL_DIVIDENDS,
      brackets: [
        { upTo: 53359, rate: 0.15 },
        { upTo: 106717, rate: 0.205 },
        { upTo: 165430, rate: 0.26 },
        { upTo: 235675, rate: 0.29 },
        { upTo: Infinity, rate: 0.33 },
      ],
      creditRate: 0.15,
      bpaMax: 15000,
      bpaMin: 13521,
      bpaClawbackStart: 165430,
      bpaClawbackEnd: 235675,
      canadaEmploymentMax: 1368,
      ageAmountMax: 8396,
      ageAmountThreshold: 42335,
      medicalMaxThreshold: 2635,
      rrspDollarLimit: 30780,
    },
    payroll: {
      basicExemption: 3500,
      ympe: 66600,
      yampe: 66600,
      cpp: {
        totalRate: 0.0595,
        baseRate: 0.0495,
        enhancedRate: 0.01,
        maxCpp1: 3754.45,
        cpp2Rate: 0,
        maxCpp2: 0,
      },
      qpp: {
        totalRate: 0.064,
        baseRate: 0.054,
        enhancedRate: 0.01,
        maxQpp1: 4038.4,
        qpp2Rate: 0,
        maxQpp2: 0,
      },
      ei: {
        mie: 61500,
        fedRate: 0.0163,
        fedMax: 1002.45,
        qcRate: 0.0127,
        qcMax: 781.05,
      },
      qpip: {
        mie: 91000,
        rate: 0.00494,
        max: 449.54,
        minEarnings: 2000,
      },
    },
    ontario: {
      ...COMMON_ONTARIO,
      brackets: [
        { upTo: 49231, rate: 0.0505 },
        { upTo: 98463, rate: 0.0915 },
        { upTo: 150000, rate: 0.1116 },
        { upTo: 220000, rate: 0.1216 },
        { upTo: Infinity, rate: 0.1316 },
      ],
      bpa: 11865,
      spousalMax: 10075,
      spousalExemption: 1008,
      ageAmountMax: 5793,
      ageAmountThreshold: 43127,
      pensionAmountMax: 1641,
      medicalMaxThreshold: 2685,
      surtaxT1: 5315,
      surtaxT2: 6802,
      taxReductionBasic: 274,
    },
    quebec: {
      ...COMMON_QUEBEC,
      brackets: [
        { upTo: 49275, rate: 0.14 },
        { upTo: 98540, rate: 0.19 },
        { upTo: 119910, rate: 0.24 },
        { upTo: Infinity, rate: 0.2575 },
      ],
      bpa: 17183,
      workerDeductionMax: 1315,
      ageAmountMax: 3614,
      pensionAmountMax: 3211,
      scheduleBThreshold: 38945,
    },
  },
  2024: {
    year: 2024,
    federal: {
      ...COMMON_FEDERAL_DIVIDENDS,
      brackets: [
        { upTo: 55867, rate: 0.15 },
        { upTo: 111733, rate: 0.205 },
        { upTo: 173205, rate: 0.26 },
        { upTo: 246752, rate: 0.29 },
        { upTo: Infinity, rate: 0.33 },
      ],
      creditRate: 0.15,
      bpaMax: 15705,
      bpaMin: 14156,
      bpaClawbackStart: 173205,
      bpaClawbackEnd: 246752,
      canadaEmploymentMax: 1433,
      ageAmountMax: 8790,
      ageAmountThreshold: 44325,
      medicalMaxThreshold: 2759,
      rrspDollarLimit: 31560,
    },
    payroll: {
      basicExemption: 3500,
      ympe: 68500,
      yampe: 73200,
      cpp: {
        totalRate: 0.0595,
        baseRate: 0.0495,
        enhancedRate: 0.01,
        maxCpp1: 3867.5,
        cpp2Rate: 0.04,
        maxCpp2: 188.0,
      },
      qpp: {
        totalRate: 0.064,
        baseRate: 0.054,
        enhancedRate: 0.01,
        maxQpp1: 4160.0,
        qpp2Rate: 0.04,
        maxQpp2: 188.0,
      },
      ei: {
        mie: 63200,
        fedRate: 0.0166,
        fedMax: 1049.12,
        qcRate: 0.0132,
        qcMax: 834.24,
      },
      qpip: {
        mie: 94000,
        rate: 0.00494,
        max: 464.36,
        minEarnings: 2000,
      },
    },
    ontario: {
      ...COMMON_ONTARIO,
      brackets: [
        { upTo: 51446, rate: 0.0505 },
        { upTo: 102894, rate: 0.0915 },
        { upTo: 150000, rate: 0.1116 },
        { upTo: 220000, rate: 0.1216 },
        { upTo: Infinity, rate: 0.1316 },
      ],
      bpa: 12399,
      spousalMax: 10528,
      spousalExemption: 1053,
      ageAmountMax: 6054,
      ageAmountThreshold: 45068,
      pensionAmountMax: 1714,
      medicalMaxThreshold: 2806,
      surtaxT1: 5554,
      surtaxT2: 7108,
      taxReductionBasic: 286,
    },
    quebec: {
      ...COMMON_QUEBEC,
      brackets: [
        { upTo: 51780, rate: 0.14 },
        { upTo: 103545, rate: 0.19 },
        { upTo: 126000, rate: 0.24 },
        { upTo: Infinity, rate: 0.2575 },
      ],
      bpa: 18056,
      workerDeductionMax: 1380,
      ageAmountMax: 3798,
      pensionAmountMax: 3374,
      scheduleBThreshold: 40925,
    },
  },
  2025: {
    year: 2025,
    federal: {
      ...COMMON_FEDERAL_DIVIDENDS,
      brackets: [
        { upTo: 57375, rate: 0.145 },
        { upTo: 114750, rate: 0.205 },
        { upTo: 177882, rate: 0.26 },
        { upTo: 253414, rate: 0.29 },
        { upTo: Infinity, rate: 0.33 },
      ],
      creditRate: 0.145,
      bpaMax: 16129,
      bpaMin: 14538,
      bpaClawbackStart: 177882,
      bpaClawbackEnd: 253414,
      canadaEmploymentMax: 1471,
      ageAmountMax: 9028,
      ageAmountThreshold: 45522,
      medicalMaxThreshold: 2834,
      rrspDollarLimit: 32490,
    },
    payroll: {
      basicExemption: 3500,
      ympe: 71300,
      yampe: 81200,
      cpp: {
        totalRate: 0.0595,
        baseRate: 0.0495,
        enhancedRate: 0.01,
        maxCpp1: 4034.1,
        cpp2Rate: 0.04,
        maxCpp2: 396.0,
      },
      qpp: {
        totalRate: 0.064,
        baseRate: 0.054,
        enhancedRate: 0.01,
        maxQpp1: 4339.2,
        qpp2Rate: 0.04,
        maxQpp2: 396.0,
      },
      ei: {
        mie: 65700,
        fedRate: 0.0164,
        fedMax: 1077.48,
        qcRate: 0.0131,
        qcMax: 860.67,
      },
      qpip: {
        mie: 98000,
        rate: 0.00494,
        max: 484.12,
        minEarnings: 2000,
      },
    },
    ontario: {
      ...COMMON_ONTARIO,
      brackets: [
        { upTo: 52886, rate: 0.0505 },
        { upTo: 105775, rate: 0.0915 },
        { upTo: 150000, rate: 0.1116 },
        { upTo: 220000, rate: 0.1216 },
        { upTo: Infinity, rate: 0.1316 },
      ],
      bpa: 12747,
      spousalMax: 10823,
      spousalExemption: 1082,
      ageAmountMax: 6223,
      ageAmountThreshold: 46330,
      pensionAmountMax: 1762,
      medicalMaxThreshold: 2885,
      surtaxT1: 5710,
      surtaxT2: 7307,
      taxReductionBasic: 294,
    },
    quebec: {
      ...COMMON_QUEBEC,
      brackets: [
        { upTo: 53255, rate: 0.14 },
        { upTo: 106495, rate: 0.19 },
        { upTo: 129590, rate: 0.24 },
        { upTo: Infinity, rate: 0.2575 },
      ],
      bpa: 18571,
      workerDeductionMax: 1420,
      ageAmountMax: 3906,
      pensionAmountMax: 3470,
      scheduleBThreshold: 42090,
    },
  },
  2026: {
    year: 2026,
    federal: {
      ...COMMON_FEDERAL_DIVIDENDS,
      brackets: [
        { upTo: 58523, rate: 0.14 },
        { upTo: 117045, rate: 0.205 },
        { upTo: 181440, rate: 0.26 },
        { upTo: 258482, rate: 0.29 },
        { upTo: Infinity, rate: 0.33 },
      ],
      creditRate: 0.14,
      bpaMax: 16452,
      bpaMin: 14829,
      bpaClawbackStart: 181440,
      bpaClawbackEnd: 258482,
      canadaEmploymentMax: 1501,
      ageAmountMax: 9208,
      ageAmountThreshold: 46432,
      medicalMaxThreshold: 2890,
      rrspDollarLimit: 33810,
    },
    payroll: {
      basicExemption: 3500,
      ympe: 74600,
      yampe: 85000,
      cpp: {
        totalRate: 0.0595,
        baseRate: 0.0495,
        enhancedRate: 0.01,
        maxCpp1: 4230.45,
        cpp2Rate: 0.04,
        maxCpp2: 416.0,
      },
      qpp: {
        totalRate: 0.063,
        baseRate: 0.053,
        enhancedRate: 0.01,
        maxQpp1: 4479.3,
        qpp2Rate: 0.04,
        maxQpp2: 416.0,
      },
      ei: {
        mie: 68900,
        fedRate: 0.0163,
        fedMax: 1123.07,
        qcRate: 0.013,
        qcMax: 895.7,
      },
      qpip: {
        mie: 103000,
        rate: 0.0043,
        max: 442.9,
        minEarnings: 2000,
      },
    },
    ontario: {
      ...COMMON_ONTARIO,
      brackets: [
        { upTo: 53891, rate: 0.0505 },
        { upTo: 107785, rate: 0.0915 },
        { upTo: 150000, rate: 0.1116 },
        { upTo: 220000, rate: 0.1216 },
        { upTo: Infinity, rate: 0.1316 },
      ],
      bpa: 12989,
      spousalMax: 11029,
      spousalExemption: 1103,
      ageAmountMax: 6341,
      ageAmountThreshold: 47210,
      pensionAmountMax: 1796,
      medicalMaxThreshold: 2940,
      surtaxT1: 5818,
      surtaxT2: 7446,
      taxReductionBasic: 300,
    },
    quebec: {
      ...COMMON_QUEBEC,
      brackets: [
        { upTo: 54345, rate: 0.14 },
        { upTo: 108680, rate: 0.19 },
        { upTo: 132245, rate: 0.24 },
        { upTo: Infinity, rate: 0.2575 },
      ],
      bpa: 18952,
      workerDeductionMax: 1450,
      ageAmountMax: 3986,
      pensionAmountMax: 3541,
      scheduleBThreshold: 42955,
    },
  },
};

export function getTaxTable(year: TaxYear): YearTaxTable {
  return TAX_TABLES[year];
}

export function calculateFederalBPA(netIncome: number, year: TaxYear): number {
  const { bpaMax, bpaMin, bpaClawbackStart, bpaClawbackEnd } = TAX_TABLES[year].federal;
  if (netIncome <= bpaClawbackStart) return bpaMax;
  if (netIncome >= bpaClawbackEnd) return bpaMin;
  const fraction = (netIncome - bpaClawbackStart) / (bpaClawbackEnd - bpaClawbackStart);
  return round2(bpaMax - (bpaMax - bpaMin) * fraction);
}

export function calculateOHP(taxableIncome: number): number {
  const inc = Math.max(0, taxableIncome);
  if (inc <= 20000) return 0;
  if (inc <= 25000) return round2((inc - 20000) * 0.06);
  if (inc <= 36000) return 300;
  if (inc <= 38500) return round2(300 + (inc - 36000) * 0.06);
  if (inc <= 48000) return 450;
  if (inc <= 48600) return round2(450 + (inc - 48000) * 0.25);
  if (inc <= 72000) return 600;
  if (inc <= 72600) return round2(600 + (inc - 72000) * 0.25);
  if (inc <= 200000) return 750;
  if (inc <= 200600) return round2(750 + (inc - 200000) * 0.25);
  return 900;
}
