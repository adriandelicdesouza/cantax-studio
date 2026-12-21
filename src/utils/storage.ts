import {
  TAX_YEARS,
  createBlankHousehold,
  createBlankTaxpayer,
  getTaxpayerNameParts,
  type EmploymentProvince,
  type HouseholdInput,
  type MaritalStatus,
  type Province,
  type TaxYear,
  type TaxpayerInput,
} from '../engine';

export const STORAGE_KEY = 'cantax_studio_v2';

const VALID_PROVINCES: Province[] = ['ON', 'QC'];
const VALID_MARITAL: MaritalStatus[] = [
  'single',
  'married',
  'common_law',
  'separated',
  'divorced',
  'widowed',
];

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function sanitizeTaxpayer(raw: unknown): TaxpayerInput {
  const base = createBlankTaxpayer('ON');
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;

  const province = VALID_PROVINCES.includes(r.residenceProvince as Province)
    ? (r.residenceProvince as Province)
    : base.residenceProvince;
  const maritalStatus = VALID_MARITAL.includes(r.maritalStatus as MaritalStatus)
    ? (r.maritalStatus as MaritalStatus)
    : base.maritalStatus;

  const t4Slips = Array.isArray(r.t4Slips)
    ? r.t4Slips.map((s, idx) => {
        const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        const prov: EmploymentProvince =
          x.provinceOfEmployment === 'ON' ||
          x.provinceOfEmployment === 'QC' ||
          x.provinceOfEmployment === 'OTHER'
            ? x.provinceOfEmployment
            : 'ON';
        return {
          id: str(x.id, `t4-${idx + 1}`),
          employerName: str(x.employerName, ''),
          provinceOfEmployment: prov,
          box14_employmentIncome: num(x.box14_employmentIncome),
          box16_cpp: num(x.box16_cpp),
          box16A_cpp2: num(x.box16A_cpp2),
          box17_qpp: num(x.box17_qpp),
          box17A_qpp2: num(x.box17A_qpp2),
          box18_ei: num(x.box18_ei),
          box20_rpp: num(x.box20_rpp),
          box22_incomeTaxDeducted: num(x.box22_incomeTaxDeducted),
          box24_eiInsurableEarnings: num(x.box24_eiInsurableEarnings),
          box26_cppQppPensionableEarnings: num(x.box26_cppQppPensionableEarnings),
          box44_unionDues: num(x.box44_unionDues),
          box55_qpip: num(x.box55_qpip),
          box56_qpipInsurableEarnings: num(x.box56_qpipInsurableEarnings),
          hasRL1: bool(x.hasRL1, prov === 'QC'),
          rl1BoxA_employmentIncome: num(x.rl1BoxA_employmentIncome),
          rl1BoxBA_qpp: num(x.rl1BoxBA_qpp),
          rl1BoxBB_qpp2: num(x.rl1BoxBB_qpp2),
          rl1BoxC_ei: num(x.rl1BoxC_ei),
          rl1BoxE_quebecTaxDeducted: num(x.rl1BoxE_quebecTaxDeducted),
          rl1BoxH_qpip: num(x.rl1BoxH_qpip),
          rl1BoxJ_privateHealthPlan: num(x.rl1BoxJ_privateHealthPlan),
        };
      })
    : [];

  const t4aSlips = Array.isArray(r.t4aSlips)
    ? r.t4aSlips.map((s, idx) => {
        const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        const prov: EmploymentProvince =
          x.provinceOfPayer === 'ON' ||
          x.provinceOfPayer === 'QC' ||
          x.provinceOfPayer === 'OTHER'
            ? x.provinceOfPayer
            : 'ON';
        return {
          id: str(x.id, `t4a-${idx + 1}`),
          payerName: str(x.payerName, ''),
          provinceOfPayer: prov,
          box16_pension: num(x.box16_pension),
          box20_selfEmployedCommissions: num(x.box20_selfEmployedCommissions),
          box22_incomeTaxDeducted: num(x.box22_incomeTaxDeducted),
          box28_otherIncome: num(x.box28_otherIncome),
          box48_feesForServices: num(x.box48_feesForServices),
          rl1BoxE_quebecTaxDeducted: num(x.rl1BoxE_quebecTaxDeducted),
        };
      })
    : [];

  const t5Slips = Array.isArray(r.t5Slips)
    ? r.t5Slips.map((s, idx) => {
        const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          id: str(x.id, `t5-${idx + 1}`),
          payerName: str(x.payerName, ''),
          box13_interest: num(x.box13_interest),
          box24_actualEligibleDividends: num(x.box24_actualEligibleDividends),
          box10_actualNonEligibleDividends: num(x.box10_actualNonEligibleDividends),
          box15_foreignIncome: num(x.box15_foreignIncome),
          box16_foreignTaxPaid: num(x.box16_foreignTaxPaid),
        };
      })
    : [];

  const t3Slips = Array.isArray(r.t3Slips)
    ? r.t3Slips.map((s, idx) => {
        const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          id: str(x.id, `t3-${idx + 1}`),
          trustName: str(x.trustName, ''),
          box21_capitalGains: num(x.box21_capitalGains),
          box26_otherIncome: num(x.box26_otherIncome),
          box49_actualEligibleDividends: num(x.box49_actualEligibleDividends),
          box23_actualNonEligibleDividends: num(x.box23_actualNonEligibleDividends),
          box25_foreignNonBusinessIncome: num(x.box25_foreignNonBusinessIncome),
          box34_foreignNonBusinessTax: num(x.box34_foreignNonBusinessTax),
        };
      })
    : [];

  const t5008Slips = Array.isArray(r.t5008Slips)
    ? r.t5008Slips.map((s, idx) => {
        const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          id: str(x.id, `t5008-${idx + 1}`),
          securityName: str(x.securityName, ''),
          box20_costBase: num(x.box20_costBase),
          box21_proceeds: num(x.box21_proceeds),
          outlaysExpenses: num(x.outlaysExpenses),
        };
      })
    : [];

  const legacyName = str(r.name, '');
  const hasExplicitName =
    typeof r.firstName === 'string' ||
    typeof r.middleName === 'string' ||
    typeof r.lastName === 'string';
  const parts = getTaxpayerNameParts({
    name: legacyName,
    firstName: hasExplicitName ? str(r.firstName, '') : undefined,
    middleName: hasExplicitName ? str(r.middleName, '') : undefined,
    lastName: hasExplicitName ? str(r.lastName, '') : undefined,
  });

  return {
    name: parts.fullName || legacyName,
    firstName: parts.first,
    middleName: parts.middle,
    lastName: parts.last,
    birthYear: num(r.birthYear, 0),
    birthMonth: num(r.birthMonth, 0) || undefined,
    birthDay: num(r.birthDay, 0) || undefined,
    sin: str(r.sin, '') || undefined,
    mailingAddress: str(r.mailingAddress, '') || undefined,
    poBox: str(r.poBox, '') || undefined,
    rr: str(r.rr, '') || undefined,
    city: str(r.city, '') || undefined,
    mailingProvince: str(r.mailingProvince, '') || undefined,
    postalCode: str(r.postalCode, '') || undefined,
    email: str(r.email, '') || undefined,
    phone: str(r.phone, '') || undefined,
    language: r.language === 'fr' ? 'fr' : r.language === 'en' ? 'en' : undefined,
    currentProvince: str(r.currentProvince, '') || undefined,
    residenceProvince: province,
    maritalStatus,
    maritalStatusChanged: typeof r.maritalStatusChanged === 'boolean' ? r.maritalStatusChanged : undefined,
    maritalStatusChangeDate: str(r.maritalStatusChangeDate, '') || undefined,
    canadianCitizen: typeof r.canadianCitizen === 'boolean' ? r.canadianCitizen : undefined,
    electionsCanadaConsent:
      typeof r.electionsCanadaConsent === 'boolean' ? r.electionsCanadaConsent : undefined,
    residencyStatusChanged:
      typeof r.residencyStatusChanged === 'boolean' ? r.residencyStatusChanged : undefined,
    residencyChangeDate: str(r.residencyChangeDate, '') || undefined,
    residencyChangeType:
      r.residencyChangeType === 'immigrated' || r.residencyChangeType === 'emigrated'
        ? r.residencyChangeType
        : undefined,
    foreignPropertyOver100k:
      typeof r.foreignPropertyOver100k === 'boolean' ? r.foreignPropertyOver100k : undefined,
    soldPrincipalResidence:
      typeof r.soldPrincipalResidence === 'boolean' ? r.soldPrincipalResidence : undefined,
    deceasedTaxpayer: typeof r.deceasedTaxpayer === 'boolean' ? r.deceasedTaxpayer : undefined,
    deceasedDate: str(r.deceasedDate, '') || undefined,
    craOnlineMail: typeof r.craOnlineMail === 'boolean' ? r.craOnlineMail : undefined,
    t4Slips,
    t4aSlips,
    t5Slips,
    t3Slips,
    t5008Slips,
    rrspContribution: num(r.rrspContribution),
    rrspDeductionLimit: num(r.rrspDeductionLimit, 0),
    fhsaContribution: num(r.fhsaContribution),
    fhsaAnnualRoom: num(r.fhsaAnnualRoom, 0),
    childcareExpenses: num(r.childcareExpenses),
    movingExpenses: num(r.movingExpenses),
    carryingCharges: num(r.carryingCharges),
    otherDeductions: num(r.otherDeductions),
    wageLossReplacementContributions: num(r.wageLossReplacementContributions, 0) || undefined,
    eligibleTuition: num(r.eligibleTuition),
    medicalExpenses: num(r.medicalExpenses),
    charitableDonations: num(r.charitableDonations),
    homeBuyersAmount: bool(r.homeBuyersAmount, false),
    autoLine43800: bool(r.autoLine43800, true),
    manualLine43800Percent: num(r.manualLine43800Percent, 45),
  };
}

export function validateHouseholdInput(raw: unknown): HouseholdInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.primary || typeof obj.primary !== 'object') return null;

  const taxYear = TAX_YEARS.includes(obj.taxYear as TaxYear) ? (obj.taxYear as TaxYear) : 2025;
  const filingMode = obj.filingMode === 'coupled' ? 'coupled' : 'individual';

  const optRaw = (obj.optimization && typeof obj.optimization === 'object'
    ? obj.optimization
    : {}) as Record<string, unknown>;

  const validClaimant = (v: unknown): 'auto' | 'primary' | 'spouse' =>
    v === 'primary' || v === 'spouse' ? v : 'auto';

  return {
    taxYear,
    filingMode,
    primary: sanitizeTaxpayer(obj.primary),
    spouse: sanitizeTaxpayer(obj.spouse),
    optimization: {
      pensionSplitRatio: num(optRaw.pensionSplitRatio, 0),
      pensionSplitFrom: optRaw.pensionSplitFrom === 'spouse' ? 'spouse' : 'primary',
      medicalClaimant: validClaimant(optRaw.medicalClaimant),
      donationClaimant: validClaimant(optRaw.donationClaimant),
    },
  };
}

export function loadHouseholdState(): HouseholdInput {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createBlankHousehold();
    const parsed: unknown = JSON.parse(raw);
    return validateHouseholdInput(parsed) ?? createBlankHousehold();
  } catch {
    return createBlankHousehold();
  }
}

export function saveHouseholdState(input: HouseholdInput): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function exportHouseholdJson(input: HouseholdInput): void {
  const payload = JSON.stringify(input, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cantax-studio-${input.taxYear}-${input.primary.residenceProvince.toLowerCase()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedHouseholdJson(
  rawText: string
): { ok: true; data: HouseholdInput } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawText);
    const validated = validateHouseholdInput(parsed);
    if (!validated) {
      return {
        ok: false,
        error: 'Invalid CanTax Studio JSON structure: missing required taxpayer profile.',
      };
    }
    return { ok: true, data: validated };
  } catch {
    return {
      ok: false,
      error: 'Could not parse JSON file. Please select a valid CanTax Studio backup.',
    };
  }
}
