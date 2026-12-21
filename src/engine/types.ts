export type TaxYear = 2023 | 2024 | 2025 | 2026;
export type Province = 'ON' | 'QC';
export type EmploymentProvince = 'ON' | 'QC' | 'OTHER';
export type MaritalStatus =
  | 'single'
  | 'married'
  | 'common_law'
  | 'separated'
  | 'divorced'
  | 'widowed';

export type CrossProvinceScenario =
  | 'ON_RESIDENT_ON_WORK'
  | 'QC_RESIDENT_QC_WORK'
  | 'QC_RESIDENT_ON_WORK'
  | 'ON_RESIDENT_QC_WORK'
  | 'MIXED_PROVINCE_WORK';

export interface TaxBracket {
  upTo: number; // Infinity for top bracket
  rate: number; // decimal, e.g., 0.14
}

export interface LineItem {
  line: string;
  label: string;
  amount: number;
  section: string;
  note?: string;
}

export interface T4Slip {
  id: string;
  employerName: string;
  provinceOfEmployment: EmploymentProvince;
  box14_employmentIncome: number;
  box16_cpp: number;
  box16A_cpp2: number;
  box17_qpp: number;
  box17A_qpp2: number;
  box18_ei: number;
  box20_rpp: number;
  box22_incomeTaxDeducted: number;
  box24_eiInsurableEarnings: number;
  box26_cppQppPensionableEarnings: number;
  box44_unionDues: number;
  box55_qpip: number;
  box56_qpipInsurableEarnings: number;
  // Linked Revenu Québec RL-1 fields
  hasRL1: boolean;
  rl1BoxA_employmentIncome: number;
  rl1BoxBA_qpp: number;
  rl1BoxBB_qpp2: number;
  rl1BoxC_ei: number;
  rl1BoxE_quebecTaxDeducted: number;
  rl1BoxH_qpip: number;
  rl1BoxJ_privateHealthPlan: number; // Taxable on QC TP-1 Line 101 ONLY (never Fed/ON)
}

export interface T4ASlip {
  id: string;
  payerName: string;
  provinceOfPayer: EmploymentProvince;
  box16_pension: number; // Eligible for pension income credit & splitting (age 65+)
  box20_selfEmployedCommissions: number;
  box22_incomeTaxDeducted: number;
  box28_otherIncome: number;
  box48_feesForServices: number;
  rl1BoxE_quebecTaxDeducted: number;
}

export interface T5Slip {
  id: string;
  payerName: string;
  box13_interest: number;
  box24_actualEligibleDividends: number;
  box10_actualNonEligibleDividends: number;
  box15_foreignIncome: number;
  box16_foreignTaxPaid: number;
}

export interface T3Slip {
  id: string;
  trustName: string;
  box21_capitalGains: number;
  box26_otherIncome: number;
  box49_actualEligibleDividends: number;
  box23_actualNonEligibleDividends: number;
  box25_foreignNonBusinessIncome: number;
  box34_foreignNonBusinessTax: number;
}

export interface T5008Slip {
  id: string;
  securityName: string;
  box20_costBase: number;
  box21_proceeds: number;
  outlaysExpenses: number;
}

export interface TaxpayerInput {
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  birthYear: number;
  birthMonth?: number; // 1-12
  birthDay?: number;   // 1-31
  sin?: string;        // Optional, strictly local-only (9 digits)
  mailingAddress?: string;
  poBox?: string;
  rr?: string;
  city?: string;
  mailingProvince?: string;
  postalCode?: string;
  email?: string;
  phone?: string;
  language?: 'en' | 'fr';
  currentProvince?: string;
  residenceProvince: Province;
  maritalStatus: MaritalStatus;
  maritalStatusChanged?: boolean;
  maritalStatusChangeDate?: string;
  canadianCitizen?: boolean;
  electionsCanadaConsent?: boolean;
  residencyStatusChanged?: boolean;
  residencyChangeDate?: string;
  residencyChangeType?: 'immigrated' | 'emigrated';
  foreignPropertyOver100k?: boolean;
  soldPrincipalResidence?: boolean;
  deceasedTaxpayer?: boolean;
  deceasedDate?: string;
  craOnlineMail?: boolean;
  t4Slips: T4Slip[];
  t4aSlips: T4ASlip[];
  t5Slips: T5Slip[];
  t3Slips: T3Slip[];
  t5008Slips: T5008Slip[];
  rrspContribution: number;
  rrspDeductionLimit: number;
  fhsaContribution: number;
  fhsaAnnualRoom: number;
  childcareExpenses: number;
  movingExpenses: number;
  carryingCharges: number;
  otherDeductions: number;
  wageLossReplacementContributions?: number;
  eligibleTuition: number;
  medicalExpenses: number;
  charitableDonations: number;
  homeBuyersAmount: boolean;
  // Cross-province Line 43800 transfer (QC residents with non-QC tax withheld)
  autoLine43800: boolean;
  manualLine43800Percent: number; // 0 to 45
}

export interface OptimizationSettings {
  pensionSplitRatio: number; // 0 to 0.50
  pensionSplitFrom: 'primary' | 'spouse';
  medicalClaimant: 'auto' | 'primary' | 'spouse';
  donationClaimant: 'auto' | 'primary' | 'spouse';
}

export interface HouseholdInput {
  taxYear: TaxYear;
  filingMode: 'individual' | 'coupled';
  primary: TaxpayerInput;
  spouse: TaxpayerInput;
  optimization: OptimizationSettings;
}

export interface CrossProvinceReport {
  scenario: CrossProvinceScenario;
  agenciesToFile: ('CRA' | 'Revenu Québec')[];
  hasOutOfProvinceEmployment: boolean;
  hasQCWorkSlips: boolean;
  hasNonQCWorkSlips: boolean;
  // Form RC381 (CPP / QPP Reconciliation)
  totalPensionableEarnings: number;
  cpp1Paid: number;
  cpp2Paid: number;
  qpp1Paid: number;
  qpp2Paid: number;
  requiredTier1: number;
  requiredTier2: number;
  allowableTier1Base: number;       // CRA Line 30800
  allowableTier1Enhanced: number;   // Part of Fed Line 22215 / QC Line 248
  allowableTier2Enhanced: number;   // Part of Fed Line 22215 / QC Line 248
  totalEnhancedDeduction: number;   // Fed Line 22215 & QC TP-1 Line 248
  cppQppOverpayment: number;        // CRA Line 44800 (or QC Line 452)
  // EI Reconciliation (CRA Line 45000)
  totalEiInsurableEarnings: number;
  totalEiPaid: number;
  requiredEi: number;
  eiOverpayment: number;            // CRA Line 45000
  // QPIP & Revenu Québec Schedule R (TP-1 Line 439 & Fed Line 31205)
  totalQpipEligibleEmploymentIncome: number;
  qpipPaidOnSlips: number;
  scheduleRQpipPayable: number;     // TP-1 Line 439 (QC residents only)
  allowableQpipCredit: number;      // CRA Line 31205
  // Income Tax Withheld & Transfer (Line 43800 ↔ TP-1 Line 454)
  federalBox22TaxWithheld: number;
  outOfProvinceTaxWithheld: number; // Base for 45% Line 43800 cap
  rl1BoxEQuebecTaxWithheld: number;
  rl1BoxJPrivateHealthBenefit: number;
  maxLine43800Transfer: number;     // 45% of outOfProvinceTaxWithheld
  actualLine43800Transfer: number;  // Applied to CRA 43800 & TP-1 454
  actualLine43800Percent: number;
  craLine43700TaxDeducted: number;  // Includes RL-1 Box E when ON resident!
  notes: string[];
}

export interface OntarioON428Result {
  taxableIncome: number;
  basicOntarioTax: number;
  nonRefundableCreditsBase: number;
  nonRefundableCredits: number;
  dividendTaxCredit: number;
  donationCredit: number;
  taxAfterCredits: number;
  surtaxTier1: number;
  surtaxTier2: number;
  totalSurtax: number;
  taxReduction: number;
  healthPremium: number;
  totalOntarioTax: number;          // Feeds CRA T1 Line 42800
  lines: LineItem[];
}

export interface QuebecTP1Result {
  employmentIncomeLine101: number;  // Includes RL-1 Box J
  totalIncomeLine199: number;
  workerDeductionLine201: number;
  enhancedQppDeductionLine248: number;
  netIncomeLine275: number;
  taxableIncomeLine299: number;
  grossQuebecTax: number;
  bpaCreditLine350: number;
  scheduleBBaseAmount: number;
  scheduleBClawback: number;
  scheduleBCredit: number;
  medicalCreditLine381: number;
  donationCreditLine395: number;
  homeBuyersCredit: number;
  totalNonRefundableCredits: number;
  dividendTaxCreditLine415: number;
  spousalTransferInLine431: number;
  unusedCreditsAvailableForSpouse: number;
  taxAfterCredits: number;
  scheduleRQpipLine439: number;
  totalTaxPayableLine450: number;
  taxWithheldLine451: number;       // RL-1 Box E
  taxTransferredLine454: number;    // From CRA Line 43800
  netBalance: number;               // >0 refund (Line 474), <0 owing (Line 479)
  refundLine474: number;
  balanceOwingLine479: number;
  lines: LineItem[];
}

export interface FederalT1Result {
  employmentIncomeLine10100: number; // Excludes RL-1 Box J
  grossedUpEligibleDividends: number;
  grossedUpNonEligibleDividends: number;
  taxableCapitalGainsLine12700: number;
  totalIncomeLine15000: number;
  pensionSplitDeductionLine21000: number;
  pensionSplitIncomeLine11600: number;
  enhancedCppQppLine22215: number;
  netIncomeLine23600: number;
  taxableIncomeLine26000: number;
  grossFederalTax: number;
  bpaAmountLine30000: number;
  ageAmountLine30100: number;
  spousalAmountLine30300: number;
  cppQppBaseCreditLine30800: number;
  eiCreditLine31200: number;
  qpipCreditLine31205: number;
  canadaEmploymentLine31260: number;
  homeBuyersLine31270: number;
  pensionAmountLine31400: number;
  tuitionLine32300: number;
  medicalAmountLine33099: number;
  donationsCreditLine34900: number;
  totalNonRefundableCreditsLine35000: number;
  dividendTaxCreditLine40425: number;
  foreignTaxCreditLine40500: number;
  basicFederalTaxLine42900: number;
  quebecAbatementLine44000: number;
  netFederalTaxLine42000: number;
  provincialTaxLine42800: number;   // ON428 total (0 for QC residents)
  totalPayableLine43500: number;
  taxDeductedLine43700: number;
  taxTransferLine43800: number;     // Subtracted from CRA credits (QC only)
  cppQppOverpaymentLine44800: number;
  eiOverpaymentLine45000: number;
  totalCreditsLine48200: number;
  netBalance: number;               // >0 refund (Line 48400), <0 owing (Line 48500)
  refundLine48400: number;
  balanceOwingLine48500: number;
  lines: LineItem[];
}

export interface TaxpayerReturnResult {
  residenceProvince: Province;
  age: number;
  totalIncome: number;
  netIncome: number;
  taxableIncome: number;
  totalTaxPayable: number;          // Fed net + ON428 (or QC net + Sch R)
  effectiveTaxRate: number;         // % of totalIncome
  combinedMarginalRate: number;     // Finite-difference +$100 delta (%)
  combinedRefundOrOwing: number;    // >0 refund, <0 owing
  crossProvince: CrossProvinceReport;
  federal: FederalT1Result;
  ontario: OntarioON428Result | null;
  quebec: QuebecTP1Result | null;
}

export interface HouseholdReturnResult {
  taxYear: TaxYear;
  filingMode: 'individual' | 'coupled';
  primary: TaxpayerReturnResult;
  spouse: TaxpayerReturnResult | null;
  combinedTotalIncome: number;
  combinedTaxableIncome: number;
  combinedTotalTax: number;
  combinedFederalBalance: number;
  combinedQuebecBalance: number;
  combinedNetBalance: number;
  effectiveMedicalClaimant: 'primary' | 'spouse';
  effectiveDonationClaimant: 'primary' | 'spouse';
}

export interface RrspFhsaRecommendation {
  fhsaRoomAvailable: number;
  rrspRoomAvailable: number;
  recommendedFhsa: number;
  recommendedRrsp: number;
  estimatedTaxSavings: number;
  effectiveReturnPercent: number;
  sweetSpots: {
    label: string;
    totalContribution: number;
    fhsaPart: number;
    rrspPart: number;
    taxSavings: number;
    effectiveRate: number;
  }[];
  curve: { contribution: number; taxSavings: number; marginalRate: number }[];
}

export interface SpousalOptimizationResult {
  currentTax: number;
  optimizedTax: number;
  savings: number;
  recommended: OptimizationSettings;
  explanations: string[];
}

export interface MultiYearComparisonRow {
  taxYear: TaxYear;
  totalIncome: number;
  totalTax: number;
  federalTax: number;
  provincialTax: number;
  effectiveRate: number;
  marginalRate: number;
  netBalance: number;
  payrollDeltaNote: string;
}

export interface FederalTaxTable {
  brackets: TaxBracket[];
  creditRate: number;
  bpaMax: number;
  bpaMin: number;
  bpaClawbackStart: number;
  bpaClawbackEnd: number;
  canadaEmploymentMax: number;
  ageAmountMax: number;
  ageAmountThreshold: number;
  pensionAmountMax: number;
  medicalMaxThreshold: number;
  homeBuyersAmount: number;
  rrspDollarLimit: number;
  fhsaAnnualLimit: number;
  fhsaLifetimeLimit: number;
  capitalGainsInclusionRate: number;
  quebecAbatementRate: number;
  eligibleDividendGrossUp: number;
  eligibleDividendDtcRate: number;
  nonEligibleDividendGrossUp: number;
  nonEligibleDividendDtcRate: number;
}

export interface PayrollTaxTable {
  basicExemption: number;
  ympe: number;
  yampe: number;
  cpp: {
    totalRate: number;
    baseRate: number;
    enhancedRate: number;
    maxCpp1: number;
    cpp2Rate: number;
    maxCpp2: number;
  };
  qpp: {
    totalRate: number;
    baseRate: number;
    enhancedRate: number;
    maxQpp1: number;
    qpp2Rate: number;
    maxQpp2: number;
  };
  ei: {
    mie: number;
    fedRate: number;
    fedMax: number;
    qcRate: number;
    qcMax: number;
  };
  qpip: {
    mie: number;
    rate: number;
    max: number;
    minEarnings: number;
  };
}

export interface OntarioTaxTable {
  brackets: TaxBracket[];
  creditRate: number;
  bpa: number;
  spousalMax: number;
  spousalExemption: number;
  ageAmountMax: number;
  ageAmountThreshold: number;
  pensionAmountMax: number;
  medicalMaxThreshold: number;
  surtaxT1: number;
  surtaxT2: number;
  taxReductionBasic: number;
  eligibleDtcRate: number;
  nonEligibleDtcRate: number;
  donationLowRate: number;
  donationHighRate: number;
}

export interface QuebecTaxTable {
  brackets: TaxBracket[];
  creditRate: number;
  bpa: number;
  workerDeductionRate: number;
  workerDeductionMax: number;
  ageAmountMax: number;
  pensionAmountMax: number;
  scheduleBThreshold: number;
  scheduleBClawbackRate: number;
  eligibleDtcRate: number;
  nonEligibleDtcRate: number;
  donationLowRate: number;
  donationMidRate: number;
  donationHighRate: number;
  homeBuyersCredit: number;
  medicalRate: number;
  medicalIncomeThresholdRate: number;
}

export interface YearTaxTable {
  year: TaxYear;
  federal: FederalTaxTable;
  payroll: PayrollTaxTable;
  ontario: OntarioTaxTable;
  quebec: QuebecTaxTable;
}
