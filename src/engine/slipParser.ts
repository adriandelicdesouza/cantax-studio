import { round2 } from './math';
import { createEmptyT4 } from './presets';
import { TAX_YEARS } from './taxTables';
import type {
  EmploymentProvince,
  HouseholdInput,
  Province,
  T3Slip,
  T4ASlip,
  T4Slip,
  T5008Slip,
  T5Slip,
  TaxYear,
  TaxpayerInput,
} from './types';

export type ParsedDocumentType =
  | 'T4'
  | 'RL1'
  | 'T4A'
  | 'T5'
  | 'T3'
  | 'T5008'
  | 'RRSP'
  | 'FHSA'
  | 'T2202'
  | 'DONATION'
  | 'MEDICAL'
  | 'NOA'
  | 'JSON_BACKUP'
  | 'UNKNOWN';

export interface ParsedFieldPreview {
  label: string;
  value: string;
}

export interface ParsedDocumentResult {
  id: string;
  fileName: string;
  docType: ParsedDocumentType;
  label: string;
  confidence: 'high' | 'medium' | 'low';
  detectedTaxYear?: TaxYear;
  detectedProvince?: Province;
  detectedName?: string;
  detectedFirstName?: string;
  detectedMiddleName?: string;
  detectedLastName?: string;
  detectedAddress?: string;
  detectedPoBox?: string;
  detectedRr?: string;
  detectedCity?: string;
  detectedMailingProvince?: string;
  detectedPostalCode?: string;
  detectedEmail?: string;
  t4Slips?: T4Slip[];
  rl1Data?: Partial<T4Slip>;
  t4aSlips?: T4ASlip[];
  t5Slips?: T5Slip[];
  t3Slips?: T3Slip[];
  t5008Slips?: T5008Slip[];
  deductionsPatch?: Partial<
    Pick<
      TaxpayerInput,
      | 'rrspContribution'
      | 'rrspDeductionLimit'
      | 'fhsaContribution'
      | 'fhsaAnnualRoom'
      | 'eligibleTuition'
      | 'charitableDonations'
      | 'medicalExpenses'
    >
  >;
  importedHousehold?: HouseholdInput;
  warnings: string[];
  extractedFields: ParsedFieldPreview[];
}

/**
 * Parse a monetary number supporting English ("12,345.67") and French ("12 345,67") formats.
 */
export function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/\$/g, '').replace(/\u00a0/g, ' ');
  // Handle negative in parentheses e.g. (1,234.56)
  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1);
  }
  // French format: spaces as thousands, comma as decimal (e.g. "98 000,50" or "4339,20")
  if (/^\d{1,3}(?: \d{3})*,\d{1,2}$/.test(cleaned) || /^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/ /g, '').replace(',', '.');
  } else {
    cleaned = cleaned.replace(/[, ]/g, '');
  }
  const value = parseFloat(cleaned);
  if (!Number.isFinite(value)) return 0;
  return round2(negative ? -value : value);
}

const AMOUNT_PATTERN =
  '(?:\\$?\\s*(?:\\d{1,3}(?:[,\\s]\\d{3})+|\\d+)(?:[.,]\\d{1,2})?)';

function matchFirstAmount(text: string, patterns: RegExp[]): number {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = parseAmount(m[1]);
      if (val > 0) return val;
    }
  }
  return 0;
}

function matchFromFormFields(
  formFields: Record<string, string> | undefined,
  keyPatterns: RegExp[]
): number {
  if (!formFields) return 0;
  for (const [k, v] of Object.entries(formFields)) {
    if (!v) continue;
    for (const re of keyPatterns) {
      if (re.test(k)) {
        const val = parseAmount(v);
        if (val > 0) return val;
      }
    }
  }
  return 0;
}

function detectTaxYear(text: string, fileName: string): TaxYear | undefined {
  const combined = `${fileName}\n${text.slice(0, 1200)}`;
  const explicit = combined.match(
    /(?:tax\s*year|year|ann[ée]e(?:\s*d['’]imposition)?)\s*[:#-]?\s*(202[3-6])\b/i
  );
  if (explicit) {
    const yr = parseInt(explicit[1], 10) as TaxYear;
    if (TAX_YEARS.includes(yr)) return yr;
  }
  const years = Array.from(combined.matchAll(/\b(202[3-6])\b/g)).map(
    (m) => parseInt(m[1], 10) as TaxYear
  );
  if (years.length > 0) {
    // Prefer the most recent year in 2023-2026 mentioned near the top
    const valid = years.filter((y) => TAX_YEARS.includes(y));
    if (valid.length > 0) return valid[0];
  }
  return undefined;
}

function detectEmploymentProvince(text: string): EmploymentProvince {
  const m = text.match(
    /(?:box|case|line)?\s*10\b[^\n]{0,45}\b(ON|QC|AB|BC|MB|NB|NL|NS|NT|NU|PE|SK|YT)\b/i
  );
  if (m) {
    const p = m[1].toUpperCase();
    if (p === 'ON') return 'ON';
    if (p === 'QC') return 'QC';
    return 'OTHER';
  }
  if (/province\s+of\s+employment[^\n]{0,30}\b(QC|Qu[ée]bec)\b/i.test(text)) return 'QC';
  if (/province\s+of\s+employment[^\n]{0,30}\b(ON|Ontario)\b/i.test(text)) return 'ON';
  if (/\brelev[ée]\s*1\b|\brl-?1\b|\brevenu\s+qu[ée]bec\b/i.test(text)) return 'QC';
  return 'ON';
}

function detectEntityName(text: string, fallback: string, labels: RegExp[]): string {
  for (const re of labels) {
    const m = text.match(re);
    if (m && m[1]) {
      const cleaned = m[1].replace(/\s+/g, ' ').trim().slice(0, 80);
      if (cleaned.length >= 2 && !/^\d+$/.test(cleaned)) {
        return cleaned;
      }
    }
  }
  return fallback;
}

function detectResidenceProvinceFromText(text: string): Province | undefined {
  // Check explicit Canadian postal code prefix in employee/taxpayer address (G/H/J = QC; K/L/M/N/P = ON)
  const postalMatch = text.match(/\b([GHJKLMNP])\d[A-Z]\s?\d[A-Z]\d\b/i);
  if (postalMatch) {
    const firstLetter = postalMatch[1].toUpperCase();
    if (firstLetter === 'G' || firstLetter === 'H' || firstLetter === 'J') return 'QC';
    return 'ON';
  }
  if (/\b(?:ottawa|toronto|mississauga|hamilton|london|kitchener|waterloo|kingston|windsor)\s*,?\s*(?:ON|Ontario)\b/i.test(text)) {
    return 'ON';
  }
  if (/\b(?:gatineau|montr[ée]al|qu[ée]bec|laval|longueuil|sherbrooke|trois-rivi[èe]res)\s*,?\s*(?:QC|Qu[ée]bec)\b/i.test(text)) {
    return 'QC';
  }
  if (/province\s+of\s+residence[^\n]{0,30}\b(QC|Qu[ée]bec)\b/i.test(text)) return 'QC';
  if (/province\s+of\s+residence[^\n]{0,30}\b(ON|Ontario)\b/i.test(text)) return 'ON';
  return undefined;
}

interface DetectedNameParts {
  fullName: string;
  firstName: string;
  middleName: string;
  lastName: string;
}

function detectEmployeeNameParts(text: string): DetectedNameParts | undefined {
  // Pattern 1: Explicit Last name + First name (+ optional Middle name/initial) — standard CRA T4 layout
  const lastM = text.match(/(?:last\s+name|nom\s+de\s+famille)[^\n:]{0,20}[:\n]\s*([A-Za-zÀ-ÿ'’\- ]{2,50})/i);
  const firstM = text.match(/(?:first\s+name|pr[ée]nom)[^\n:]{0,20}[:\n]\s*([A-Za-zÀ-ÿ'’\- ]{2,50})/i);
  const midM = text.match(/(?:middle\s+name|initial|deuxi[èe]me\s+pr[ée]nom)[^\n:]{0,20}[:\n]\s*([A-Za-zÀ-ÿ'’.\- ]{1,30})/i);
  if (firstM?.[1] && lastM?.[1]) {
    const firstName = firstM[1].replace(/\s+/g, ' ').trim();
    const lastName = lastM[1].replace(/\s+/g, ' ').trim();
    const middleName = midM?.[1] ? midM[1].replace(/\s+/g, ' ').trim() : '';
    if (firstName.length >= 2 && lastName.length >= 2 && !/initial|name|nom/i.test(firstName)) {
      return {
        firstName,
        middleName,
        lastName,
        fullName: [firstName, middleName, lastName].filter(Boolean).join(' '),
      };
    }
  }

  // Pattern 2: Single Employee's name / Recipient's name line
  const single = detectEntityName(text, '', [
    /employee['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /nom\s+de\s+l['’]employ[ée][^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /recipient['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /taxpayer['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
  ]);
  if (single) {
    // Handle "LAST NAME, FIRST [MIDDLE]" format accurately (preserves multi-word last names!)
    if (single.includes(',')) {
      const [rawLast, rawFirstMid] = single.split(',').map((s) => s.trim());
      if (rawLast && rawFirstMid) {
        const fmTokens = rawFirstMid.split(/\s+/).filter(Boolean);
        const firstName = fmTokens[0] ?? '';
        const middleName = fmTokens.slice(1).join(' ');
        return {
          firstName,
          middleName,
          lastName: rawLast,
          fullName: [firstName, middleName, rawLast].filter(Boolean).join(' '),
        };
      }
    }
    const tokens = single.split(/\s+/).filter(Boolean);
    const firstName = tokens[0] ?? '';
    const lastName = tokens.length > 1 ? tokens[tokens.length - 1] : '';
    const middleName = tokens.length > 2 ? tokens.slice(1, -1).join(' ') : '';
    return {
      firstName,
      middleName,
      lastName,
      fullName: single,
    };
  }
  return undefined;
}

interface DetectedAddressParts {
  mailingAddress?: string;
  poBox?: string;
  rr?: string;
  city?: string;
  mailingProvince?: string;
  postalCode?: string;
  email?: string;
}

function detectAddressParts(text: string): DetectedAddressParts {
  const out: DetectedAddressParts = {};

  const postalM = text.match(/\b([ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ])\s?(\d[ABCEGHJKLMNPRSTVWXYZ]\d)\b/i);
  if (postalM) {
    out.postalCode = `${postalM[1].toUpperCase()} ${postalM[2].toUpperCase()}`;
  }

  const poM = text.match(/\b(?:P\.?\s*O\.?\s*Box|C\.?\s*P\.?)\s*[:#-]?\s*([A-Za-z0-9-]{1,15})/i);
  if (poM) out.poBox = poM[1].trim();

  const rrM = text.match(/\bR\.?\s*R\.?\s*[:#-]?\s*(\d{1,4})\b/i);
  if (rrM) out.rr = rrM[1].trim();

  const emailM = text.match(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/);
  if (emailM) out.email = emailM[1].trim();

  // Match "City, ON K1A 0B1" or "City QC J8X 3A1"
  const cityProvM = text.match(
    /(?:^|\n|,)\s*([A-Za-zÀ-ÿ'’.\- ]{2,35}?),?\s+(ON|QC|AB|BC|MB|NB|NL|NS|NT|NU|PE|SK|YT)\s+[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ]\s?\d[ABCEGHJKLMNPRSTVWXYZ]\d\b/i
  );
  if (cityProvM) {
    out.city = cityProvM[1].trim();
    out.mailingProvince = cityProvM[2].toUpperCase();
  }

  // Match street address line right before city/postal or labeled Mailing address
  const addrM = text.match(
    /(?:mailing\s+address|address|adresse)[^\n:]{0,25}[:\n]\s*([^\n]{5,80})/i
  );
  if (addrM) {
    out.mailingAddress = addrM[1].trim();
  } else if (cityProvM) {
    const streetBeforeCity = text.match(
      /(?:^|\n)\s*(\d{1,6}(?:-\d{1,5})?\s+[A-Za-zÀ-ÿ0-9'’.\- ]{3,55})(?:,|\n)\s*[A-Za-zÀ-ÿ'’.\- ]{2,35},?\s+(?:ON|QC|AB|BC|MB|NB|NL|NS|NT|NU|PE|SK|YT)\s+[ABCEGHJKLMNPRSTVXY]\d/i
    );
    if (streetBeforeCity) {
      out.mailingAddress = streetBeforeCity[1].trim();
    }
  }

  return out;
}

function fmtCad(n: number): string {
  return `$${n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function extractT4Box(
  text: string,
  formFields: Record<string, string> | undefined,
  boxCode: string,
  labelHints: string[]
): number {
  const escapedBox = boxCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fromFields = matchFromFormFields(formFields, [
    new RegExp(`(?:^|[^0-9])box[_\\s-]*${escapedBox}(?:$|[^0-9A-Za-z])`, 'i'),
    new RegExp(`t4[_\\s-]*${escapedBox}(?:$|[^0-9A-Za-z])`, 'i'),
  ]);
  if (fromFields > 0) return fromFields;

  const patterns: RegExp[] = [
    new RegExp(
      `(?:box|case)\\s*${escapedBox}\\b[^\\n\\d$]{0,55}(${AMOUNT_PATTERN})`,
      'i'
    ),
    new RegExp(
      `(?:^|\\n)\\s*${escapedBox}\\s+(?:[A-Za-zÀ-ÿ'’/\\-()., ]{0,50}?)[:\\s]+(${AMOUNT_PATTERN})`,
      'i'
    ),
    new RegExp(
      `(?:^|\\n)\\s*${escapedBox}\\s*\\n\\s*(${AMOUNT_PATTERN})`,
      'i'
    ),
  ];

  for (const hint of labelHints) {
    patterns.push(new RegExp(`${hint}[^\\n\\d$]{0,35}(${AMOUNT_PATTERN})`, 'i'));
  }

  return matchFirstAmount(text, patterns);
}

function extractRL1Box(
  text: string,
  formFields: Record<string, string> | undefined,
  boxCode: string,
  labelHints: string[]
): number {
  const escaped = boxCode.replace(/\./g, '\\.?');
  const fromFields = matchFromFormFields(formFields, [
    new RegExp(`rl1[_\\s-]*(?:box|case)?[_\\s-]*${escaped}(?:$|[^A-Za-z0-9])`, 'i'),
    new RegExp(`(?:^|[^A-Za-z])case[_\\s-]*${escaped}(?:$|[^A-Za-z0-9])`, 'i'),
  ]);
  if (fromFields > 0) return fromFields;

  const patterns: RegExp[] = [
    new RegExp(
      `(?:box|case)\\s*${escaped}\\b[^\\n\\d$]{0,55}(${AMOUNT_PATTERN})`,
      'i'
    ),
    new RegExp(
      `(?:^|\\n)\\s*${escaped}\\s*[-:]\\s*(?:[A-Za-zÀ-ÿ'’/\\-()., ]{0,55}?)[:\\s]+(${AMOUNT_PATTERN})`,
      'i'
    ),
  ];
  for (const hint of labelHints) {
    patterns.push(new RegExp(`${hint}[^\\n\\d$]{0,35}(${AMOUNT_PATTERN})`, 'i'));
  }
  return matchFirstAmount(text, patterns);
}

function parseT4(
  fileName: string,
  text: string,
  formFields?: Record<string, string>,
  suffix = '1'
): ParsedDocumentResult | null {
  const employerName = detectEntityName(
    text,
    fileName.replace(/\.[^.]+$/, ''),
    [
      /employer['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
      /nom\s+de\s+l['’]employeur[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    ]
  );

  const provinceOfEmployment = detectEmploymentProvince(text);
  const box14 = extractT4Box(text, formFields, '14', [
    'employment\\s+income',
    "revenus\\s+d['’]emploi",
  ]);
  const box16 = extractT4Box(text, formFields, '16', [
    "employee['’]?s?\\s+cpp\\s+contributions",
    'cotisations\\s+au\\s+rpc',
  ]);
  const box16A = extractT4Box(text, formFields, '16A', [
    "employee['’]?s?\\s+second\\s+cpp",
    'cpp2',
  ]);
  const box17 = extractT4Box(text, formFields, '17', [
    "employee['’]?s?\\s+qpp\\s+contributions",
    'cotisations\\s+au\\s+rrq',
  ]);
  const box17A = extractT4Box(text, formFields, '17A', [
    "employee['’]?s?\\s+second\\s+qpp",
    'qpp2',
  ]);
  const box18 = extractT4Box(text, formFields, '18', [
    "employee['’]?s?\\s+ei\\s+premiums",
    "cotisations\\s+[àa]\\s+l['’]ae",
  ]);
  const box20 = extractT4Box(text, formFields, '20', ['rpp\\s+contributions', 'cotisations\\s+rpa']);
  const box22 = extractT4Box(text, formFields, '22', [
    'income\\s+tax\\s+deducted',
    'imp[ôo]t\\s+sur\\s+le\\s+revenu\\s+retenu',
  ]);
  const box24 = extractT4Box(text, formFields, '24', [
    'ei\\s+insurable\\s+earnings',
    "gains\\s+assurables\\s+d['’]ae",
  ]);
  const box26 = extractT4Box(text, formFields, '26', [
    'cpp/qpp\\s+pensionable\\s+earnings',
    'gains\\s+ouvrant\\s+droit\\s+[àa]\\s+pension',
  ]);
  const box44 = extractT4Box(text, formFields, '44', ['union\\s+dues', 'cotisations\\s+syndicales']);
  const box55 = extractT4Box(text, formFields, '55', [
    "employee['’]?s?\\s+ppip\\s+premiums",
    'cotisations\\s+au\\s+rqap',
  ]);
  const box56 = extractT4Box(text, formFields, '56', ['ppip\\s+insurable\\s+earnings']);

  if (box14 === 0 && box22 === 0 && box16 === 0 && box17 === 0) {
    return null;
  }

  const slip: T4Slip = {
    ...createEmptyT4(`t4-import-${Date.now()}-${suffix}`, provinceOfEmployment),
    employerName,
    provinceOfEmployment,
    box14_employmentIncome: box14,
    box16_cpp: box16,
    box16A_cpp2: box16A,
    box17_qpp: box17,
    box17A_qpp2: box17A,
    box18_ei: box18,
    box20_rpp: box20,
    box22_incomeTaxDeducted: box22,
    box24_eiInsurableEarnings: box24,
    box26_cppQppPensionableEarnings: box26,
    box44_unionDues: box44,
    box55_qpip: box55,
    box56_qpipInsurableEarnings: box56,
    hasRL1: provinceOfEmployment === 'QC',
  };

  const fields: ParsedFieldPreview[] = [
    { label: 'Employer', value: employerName },
    { label: 'Province (Box 10)', value: provinceOfEmployment },
    { label: 'Employment Income (Box 14)', value: fmtCad(box14) },
  ];
  if (box22 > 0) fields.push({ label: 'Tax Deducted (Box 22)', value: fmtCad(box22) });
  if (box16 > 0) fields.push({ label: 'CPP (Box 16)', value: fmtCad(box16) });
  if (box16A > 0) fields.push({ label: 'CPP2 (Box 16A)', value: fmtCad(box16A) });
  if (box17 > 0) fields.push({ label: 'QPP (Box 17)', value: fmtCad(box17) });
  if (box17A > 0) fields.push({ label: 'QPP2 (Box 17A)', value: fmtCad(box17A) });
  if (box18 > 0) fields.push({ label: 'EI (Box 18)', value: fmtCad(box18) });
  if (box55 > 0) fields.push({ label: 'QPIP (Box 55)', value: fmtCad(box55) });
  if (box20 > 0) fields.push({ label: 'RPP (Box 20)', value: fmtCad(box20) });
  if (box44 > 0) fields.push({ label: 'Union Dues (Box 44)', value: fmtCad(box44) });

  const employeeNameParts = detectEmployeeNameParts(text);
  const residenceProvince = detectResidenceProvinceFromText(text);
  const addrParts = detectAddressParts(text);
  if (employeeNameParts) fields.unshift({ label: 'Employee', value: employeeNameParts.fullName });
  if (addrParts.mailingAddress) fields.push({ label: 'Address', value: addrParts.mailingAddress });
  if (addrParts.city) fields.push({ label: 'City', value: addrParts.city });
  if (addrParts.postalCode) fields.push({ label: 'Postal Code', value: addrParts.postalCode });
  if (residenceProvince) fields.push({ label: 'Detected Residence', value: residenceProvince });

  return {
    id: `doc-t4-${Date.now()}-${suffix}`,
    fileName,
    docType: 'T4',
    label: `T4 — ${employerName} (${fmtCad(box14)})`,
    confidence: box14 > 0 && (box22 > 0 || box16 > 0 || box17 > 0) ? 'high' : 'medium',
    detectedTaxYear: detectTaxYear(text, fileName),
    detectedProvince: residenceProvince,
    detectedName: employeeNameParts?.fullName,
    detectedFirstName: employeeNameParts?.firstName,
    detectedMiddleName: employeeNameParts?.middleName,
    detectedLastName: employeeNameParts?.lastName,
    detectedAddress: addrParts.mailingAddress,
    detectedPoBox: addrParts.poBox,
    detectedRr: addrParts.rr,
    detectedCity: addrParts.city,
    detectedMailingProvince: addrParts.mailingProvince,
    detectedPostalCode: addrParts.postalCode,
    detectedEmail: addrParts.email,
    t4Slips: [slip],
    warnings: [],
    extractedFields: fields,
  };
}

function parseRL1(
  fileName: string,
  text: string,
  formFields?: Record<string, string>,
  suffix = '1'
): ParsedDocumentResult | null {
  const employerName = detectEntityName(
    text,
    fileName.replace(/\.[^.]+$/, ''),
    [
      /nom\s+de\s+l['’]employeur[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
      /employer['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    ]
  );

  const boxA = extractRL1Box(text, formFields, 'A', [
    'employment\\s+income',
    "revenus\\s+d['’]emploi",
  ]);
  const boxBA = extractRL1Box(text, formFields, 'B.A', [
    'qpp\\s+contributions',
    'cotisations\\s+au\\s+rrq',
  ]);
  const boxBB = extractRL1Box(text, formFields, 'B.B', ['second\\s+qpp', 'qpp2', 'rrq2']);
  const boxC = extractRL1Box(text, formFields, 'C', [
    'ei\\s+premiums',
    "cotisations\\s+[àa]\\s+l['’]assurance-emploi",
  ]);
  const boxE = extractRL1Box(text, formFields, 'E', [
    'qu[ée]bec\\s+income\\s+tax\\s+withheld',
    'imp[ôo]t\\s+du\\s+qu[ée]bec\\s+retenu',
  ]);
  const boxH = extractRL1Box(text, formFields, 'H', ['qpip\\s+premium', 'cotisation\\s+au\\s+rqap']);
  const boxJ = extractRL1Box(text, formFields, 'J', [
    'private\\s+health\\s+services\\s+plan',
    "r[ée]gime\\s+priv[ée]\\s+d['’]assurance\\s+maladie",
  ]);

  if (boxA === 0 && boxE === 0 && boxBA === 0 && boxJ === 0) {
    return null;
  }

  const rl1Data: Partial<T4Slip> = {
    employerName,
    provinceOfEmployment: 'QC',
    hasRL1: true,
    rl1BoxA_employmentIncome: boxA,
    rl1BoxBA_qpp: boxBA,
    rl1BoxBB_qpp2: boxBB,
    rl1BoxC_ei: boxC,
    rl1BoxE_quebecTaxDeducted: boxE,
    rl1BoxH_qpip: boxH,
    rl1BoxJ_privateHealthPlan: boxJ,
  };

  const fields: ParsedFieldPreview[] = [{ label: 'Employer', value: employerName }];
  if (boxA > 0) fields.push({ label: 'RL-1 Box A (Income)', value: fmtCad(boxA) });
  if (boxE > 0) fields.push({ label: 'RL-1 Box E (QC Tax)', value: fmtCad(boxE) });
  if (boxBA > 0) fields.push({ label: 'RL-1 Box B.A (QPP)', value: fmtCad(boxBA) });
  if (boxBB > 0) fields.push({ label: 'RL-1 Box B.B (QPP2)', value: fmtCad(boxBB) });
  if (boxC > 0) fields.push({ label: 'RL-1 Box C (EI)', value: fmtCad(boxC) });
  if (boxH > 0) fields.push({ label: 'RL-1 Box H (QPIP)', value: fmtCad(boxH) });
  if (boxJ > 0) fields.push({ label: 'RL-1 Box J (Health Plan)', value: fmtCad(boxJ) });

  const rl1Employee = detectEmployeeNameParts(text);
  const rl1Prov = detectResidenceProvinceFromText(text);
  const rl1Addr = detectAddressParts(text);

  return {
    id: `doc-rl1-${Date.now()}-${suffix}`,
    fileName,
    docType: 'RL1',
    label: `Relevé 1 (RL-1) — ${employerName} (Box E: ${fmtCad(boxE)})`,
    confidence: boxE > 0 || boxA > 0 ? 'high' : 'medium',
    detectedTaxYear: detectTaxYear(text, fileName),
    detectedProvince: rl1Prov,
    detectedName: rl1Employee?.fullName,
    detectedFirstName: rl1Employee?.firstName,
    detectedMiddleName: rl1Employee?.middleName,
    detectedLastName: rl1Employee?.lastName,
    detectedAddress: rl1Addr.mailingAddress,
    detectedPoBox: rl1Addr.poBox,
    detectedRr: rl1Addr.rr,
    detectedCity: rl1Addr.city,
    detectedMailingProvince: rl1Addr.mailingProvince,
    detectedPostalCode: rl1Addr.postalCode,
    detectedEmail: rl1Addr.email,
    rl1Data,
    warnings: [],
    extractedFields: fields,
  };
}

function parseT4A(
  fileName: string,
  text: string,
  formFields?: Record<string, string>
): ParsedDocumentResult | null {
  const payerName = detectEntityName(text, fileName.replace(/\.[^.]+$/, ''), [
    /payer['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /nom\s+du\s+payeur[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
  ]);
  const box16 = extractT4Box(text, formFields, '016', ['pension\\s+or\\s+superannuation']) ||
    extractT4Box(text, formFields, '16', ['pension\\s+or\\s+superannuation', 'prestations\\s+de\\s+retraite']);
  const box20 = extractT4Box(text, formFields, '020', ['self-employed\\s+commissions']) ||
    extractT4Box(text, formFields, '20', ['self-employed\\s+commissions']);
  const box22 = extractT4Box(text, formFields, '022', ['income\\s+tax\\s+deducted']) ||
    extractT4Box(text, formFields, '22', ['income\\s+tax\\s+deducted']);
  const box28 = extractT4Box(text, formFields, '028', ['other\\s+income']) ||
    extractT4Box(text, formFields, '28', ['other\\s+income']);
  const box48 = extractT4Box(text, formFields, '048', ['fees\\s+for\\s+services']) ||
    extractT4Box(text, formFields, '48', ['fees\\s+for\\s+services']);
  const rl1BoxE = extractRL1Box(text, formFields, 'E', ['qu[ée]bec\\s+income\\s+tax']);

  if (box16 + box20 + box28 + box48 === 0) return null;

  const slip: T4ASlip = {
    id: `t4a-import-${Date.now()}`,
    payerName,
    provinceOfPayer: detectEmploymentProvince(text),
    box16_pension: box16,
    box20_selfEmployedCommissions: box20,
    box22_incomeTaxDeducted: box22,
    box28_otherIncome: box28,
    box48_feesForServices: box48,
    rl1BoxE_quebecTaxDeducted: rl1BoxE,
  };

  const fields: ParsedFieldPreview[] = [{ label: 'Payer', value: payerName }];
  if (box16 > 0) fields.push({ label: 'Pension (Box 16)', value: fmtCad(box16) });
  if (box20 > 0) fields.push({ label: 'Commissions (Box 20)', value: fmtCad(box20) });
  if (box28 > 0) fields.push({ label: 'Other Income (Box 28)', value: fmtCad(box28) });
  if (box48 > 0) fields.push({ label: 'Fees for Services (Box 48)', value: fmtCad(box48) });
  if (box22 > 0) fields.push({ label: 'Tax Deducted (Box 22)', value: fmtCad(box22) });

  return {
    id: `doc-t4a-${Date.now()}`,
    fileName,
    docType: 'T4A',
    label: `T4A — ${payerName} (${fmtCad(box16 + box20 + box28 + box48)})`,
    confidence: 'high',
    detectedTaxYear: detectTaxYear(text, fileName),
    t4aSlips: [slip],
    warnings: [],
    extractedFields: fields,
  };
}

function parseT5(
  fileName: string,
  text: string,
  formFields?: Record<string, string>
): ParsedDocumentResult | null {
  const payerName = detectEntityName(text, fileName.replace(/\.[^.]+$/, ''), [
    /payer['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /financial\s+institution[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
  ]);

  const box13 = extractT4Box(text, formFields, '13', [
    'interest\\s+from\\s+canadian\\s+sources',
    'int[ée]r[êe]ts\\s+de\\s+source\\s+canadienne',
  ]);
  let box24 = extractT4Box(text, formFields, '24', [
    'actual\\s+amount\\s+of\\s+eligible\\s+dividends',
    'montant\\s+r[ée]el\\s+des\\s+dividendes\\s+d[ée]termin[ée]s',
  ]);
  let box10 = extractT4Box(text, formFields, '10', [
    'actual\\s+amount\\s+of\\s+dividends\\s+other\\s+than\\s+eligible',
    'non-eligible\\s+dividends',
  ]);
  // Fallback from taxable dividend boxes (25 & 11) if actual boxes missing
  if (box24 === 0) {
    const box25 = extractT4Box(text, formFields, '25', ['taxable\\s+amount\\s+of\\s+eligible\\s+dividends']);
    if (box25 > 0) box24 = round2(box25 / 1.38);
  }
  if (box10 === 0) {
    const box11 = extractT4Box(text, formFields, '11', ['taxable\\s+amount\\s+of\\s+dividends\\s+other']);
    if (box11 > 0) box10 = round2(box11 / 1.15);
  }
  const box15 = extractT4Box(text, formFields, '15', ['foreign\\s+income', 'revenus\\s+[ée]trangers']);
  const box16 = extractT4Box(text, formFields, '16', ['foreign\\s+tax\\s+paid', 'imp[ôo]t\\s+[ée]tranger\\s+pay[ée]']);

  if (box13 + box24 + box10 + box15 === 0) return null;

  const slip: T5Slip = {
    id: `t5-import-${Date.now()}`,
    payerName,
    box13_interest: box13,
    box24_actualEligibleDividends: box24,
    box10_actualNonEligibleDividends: box10,
    box15_foreignIncome: box15,
    box16_foreignTaxPaid: box16,
  };

  const fields: ParsedFieldPreview[] = [{ label: 'Institution', value: payerName }];
  if (box13 > 0) fields.push({ label: 'Interest (Box 13)', value: fmtCad(box13) });
  if (box24 > 0) fields.push({ label: 'Eligible Dividends (Box 24)', value: fmtCad(box24) });
  if (box10 > 0) fields.push({ label: 'Non-Eligible Div (Box 10)', value: fmtCad(box10) });
  if (box15 > 0) fields.push({ label: 'Foreign Income (Box 15)', value: fmtCad(box15) });
  if (box16 > 0) fields.push({ label: 'Foreign Tax (Box 16)', value: fmtCad(box16) });

  return {
    id: `doc-t5-${Date.now()}`,
    fileName,
    docType: 'T5',
    label: `T5 — ${payerName} (${fmtCad(box13 + box24 + box10 + box15)})`,
    confidence: 'high',
    detectedTaxYear: detectTaxYear(text, fileName),
    t5Slips: [slip],
    warnings: [],
    extractedFields: fields,
  };
}

function parseT3(
  fileName: string,
  text: string,
  formFields?: Record<string, string>
): ParsedDocumentResult | null {
  const trustName = detectEntityName(text, fileName.replace(/\.[^.]+$/, ''), [
    /trust['’]?s?\s+name[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
    /nom\s+de\s+la\s+fiducie[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
  ]);
  const box21 = extractT4Box(text, formFields, '21', ['capital\\s+gains', 'gains\\s+en\\s+capital']);
  const box26 = extractT4Box(text, formFields, '26', ['other\\s+income', 'autres\\s+revenus']);
  const box49 = extractT4Box(text, formFields, '49', ['actual\\s+amount\\s+of\\s+eligible\\s+dividends']);
  const box23 = extractT4Box(text, formFields, '23', ['actual\\s+amount\\s+of\\s+dividends\\s+other']);
  const box25 = extractT4Box(text, formFields, '25', ['foreign\\s+non-business\\s+income']);
  const box34 = extractT4Box(text, formFields, '34', ['foreign\\s+non-business\\s+income\\s+tax']);

  if (box21 + box26 + box49 + box23 + box25 === 0) return null;

  const slip: T3Slip = {
    id: `t3-import-${Date.now()}`,
    trustName,
    box21_capitalGains: box21,
    box26_otherIncome: box26,
    box49_actualEligibleDividends: box49,
    box23_actualNonEligibleDividends: box23,
    box25_foreignNonBusinessIncome: box25,
    box34_foreignNonBusinessTax: box34,
  };

  const fields: ParsedFieldPreview[] = [{ label: 'Trust', value: trustName }];
  if (box21 > 0) fields.push({ label: 'Capital Gains (Box 21)', value: fmtCad(box21) });
  if (box49 > 0) fields.push({ label: 'Eligible Dividends (Box 49)', value: fmtCad(box49) });
  if (box23 > 0) fields.push({ label: 'Non-Eligible Div (Box 23)', value: fmtCad(box23) });
  if (box26 > 0) fields.push({ label: 'Other Income (Box 26)', value: fmtCad(box26) });
  if (box25 > 0) fields.push({ label: 'Foreign Income (Box 25)', value: fmtCad(box25) });

  return {
    id: `doc-t3-${Date.now()}`,
    fileName,
    docType: 'T3',
    label: `T3 — ${trustName} (${fmtCad(box21 + box26 + box49 + box23 + box25)})`,
    confidence: 'high',
    detectedTaxYear: detectTaxYear(text, fileName),
    t3Slips: [slip],
    warnings: [],
    extractedFields: fields,
  };
}

function parseT5008(
  fileName: string,
  text: string,
  formFields?: Record<string, string>
): ParsedDocumentResult | null {
  const securityName = detectEntityName(text, fileName.replace(/\.[^.]+$/, ''), [
    /(?:security|description|issuer)[^\n:]{0,20}[:\n]\s*([^\n]{2,70})/i,
  ]);
  const box20 = extractT4Box(text, formFields, '20', [
    'cost\\s+or\\s+book\\s+value',
    'adjusted\\s+cost\\s+base',
    'prix\\s+de\\s+base\\s+rajust[ée]',
  ]);
  const box21 = extractT4Box(text, formFields, '21', [
    'proceeds\\s+of\\s+disposition',
    'produit\\s+de\\s+disposition',
  ]);
  const outlays = matchFirstAmount(text, [
    new RegExp(`(?:outlays|commissions?|expenses?)[^\\n\\d$]{0,30}(${AMOUNT_PATTERN})`, 'i'),
  ]);

  if (box20 === 0 && box21 === 0) return null;

  const slip: T5008Slip = {
    id: `t5008-import-${Date.now()}`,
    securityName,
    box20_costBase: box20,
    box21_proceeds: box21,
    outlaysExpenses: outlays,
  };

  return {
    id: `doc-t5008-${Date.now()}`,
    fileName,
    docType: 'T5008',
    label: `T5008 — ${securityName} (Gain: ${fmtCad(box21 - box20 - outlays)})`,
    confidence: 'high',
    detectedTaxYear: detectTaxYear(text, fileName),
    t5008Slips: [slip],
    warnings: [],
    extractedFields: [
      { label: 'Security', value: securityName },
      { label: 'Cost / ACB (Box 20)', value: fmtCad(box20) },
      { label: 'Proceeds (Box 21)', value: fmtCad(box21) },
      ...(outlays > 0 ? [{ label: 'Outlays', value: fmtCad(outlays) }] : []),
    ],
  };
}

export function parseTaxDocumentText(
  fileName: string,
  text: string,
  formFields?: Record<string, string>
): ParsedDocumentResult[] {
  const normalized = text.replace(/\r\n/g, '\n');
  const results: ParsedDocumentResult[] = [];
  const lowerName = fileName.toLowerCase();

  const hasT4 =
    /\bT4\b(?!A|FHSA|RSP|RIF)|statement\s+of\s+remuneration\s+paid|[ée]tat\s+de\s+la\s+r[ée]mun[ée]ration\s+pay[ée]e/i.test(
      normalized
    ) || /\bt4\b(?!a|fhsa)/i.test(lowerName);

  const hasRL1 =
    /\brelev[ée]\s*1\b|\bRL-?1\b|imp[ôo]t\s+du\s+qu[ée]bec\s+retenu|case\s+b\.a|box\s+b\.a/i.test(
      normalized
    ) || /rl-?1|releve[\s_-]?1/i.test(lowerName);

  const hasT4A =
    /\bT4A\b|statement\s+of\s+pension,\s+retirement,\s+annuity/i.test(normalized) ||
    /t4a/i.test(lowerName);

  const hasT5 =
    /\bT5\b(?!008)|statement\s+of\s+investment\s+income|[ée]tat\s+des\s+revenus\s+de\s+placements/i.test(
      normalized
    ) || /\bt5\b(?!008)/i.test(lowerName);

  const hasT3 =
    /\bT3\b|statement\s+of\s+trust\s+income/i.test(normalized) || /\bt3\b/i.test(lowerName);

  const hasT5008 =
    /\bT5008\b|statement\s+of\s+securities\s+transactions|proceeds\s+of\s+disposition/i.test(
      normalized
    ) || /t5008/i.test(lowerName);

  const hasFHSA =
    /\bT4FHSA\b|\bFHSA\b|first\s+home\s+savings\s+account|\bCELIAPP\b/i.test(normalized) ||
    /fhsa|celiapp/i.test(lowerName);

  const hasNOA =
    /notice\s+of\s+assessment|avis\s+de\s+cotisation|rrsp\s+deduction\s+limit/i.test(normalized) ||
    /\bnoa\b|notice.of.assessment/i.test(lowerName);

  const hasRRSP =
    (!hasNOA && /\bRRSP\b|\bREER\b|registered\s+retirement\s+savings/i.test(normalized)) ||
    /rrsp|reer/i.test(lowerName);

  const hasT2202 =
    /\bT2202\b|tuition\s+and\s+enrolment\s+certificate|frais\s+de\s+scolarit[ée]/i.test(normalized) ||
    /t2202|tuition/i.test(lowerName);

  const hasDonation =
    /official\s+donation\s+receipt|charitable\s+donation|eligible\s+amount\s+of\s+gift|re[çc]u\s+officiel\s+de\s+don/i.test(
      normalized
    ) || /donation|charity/i.test(lowerName);

  // Extract T4 & RL-1 (and auto-link if both appear in the same PDF!)
  const t4Res = hasT4 ? parseT4(fileName, normalized, formFields, '1') : null;
  const rl1Res = hasRL1 ? parseRL1(fileName, normalized, formFields, '2') : null;

  if (t4Res && rl1Res && t4Res.t4Slips?.[0] && rl1Res.rl1Data) {
    const mergedT4: T4Slip = {
      ...t4Res.t4Slips[0],
      provinceOfEmployment: 'QC',
      hasRL1: true,
      rl1BoxA_employmentIncome:
        rl1Res.rl1Data.rl1BoxA_employmentIncome || t4Res.t4Slips[0].box14_employmentIncome,
      rl1BoxBA_qpp: rl1Res.rl1Data.rl1BoxBA_qpp || t4Res.t4Slips[0].box17_qpp,
      rl1BoxBB_qpp2: rl1Res.rl1Data.rl1BoxBB_qpp2 || t4Res.t4Slips[0].box17A_qpp2,
      rl1BoxC_ei: rl1Res.rl1Data.rl1BoxC_ei || t4Res.t4Slips[0].box18_ei,
      rl1BoxE_quebecTaxDeducted: rl1Res.rl1Data.rl1BoxE_quebecTaxDeducted || 0,
      rl1BoxH_qpip: rl1Res.rl1Data.rl1BoxH_qpip || t4Res.t4Slips[0].box55_qpip,
      rl1BoxJ_privateHealthPlan: rl1Res.rl1Data.rl1BoxJ_privateHealthPlan || 0,
    };
    results.push({
      ...t4Res,
      label: `T4 + RL-1 — ${mergedT4.employerName} (${fmtCad(mergedT4.box14_employmentIncome)})`,
      t4Slips: [mergedT4],
      extractedFields: [
        ...t4Res.extractedFields,
        ...rl1Res.extractedFields.filter((f) => f.label !== 'Employer'),
      ],
    });
  } else {
    if (t4Res) results.push(t4Res);
    if (rl1Res) results.push(rl1Res);
  }

  if (hasT4A) {
    const r = parseT4A(fileName, normalized, formFields);
    if (r) results.push(r);
  }
  if (hasT5) {
    const r = parseT5(fileName, normalized, formFields);
    if (r) results.push(r);
  }
  if (hasT3) {
    const r = parseT3(fileName, normalized, formFields);
    if (r) results.push(r);
  }
  if (hasT5008) {
    const r = parseT5008(fileName, normalized, formFields);
    if (r) results.push(r);
  }

  // Notice of Assessment -> RRSP Deduction Limit
  if (hasNOA) {
    const limit = matchFirstAmount(normalized, [
      new RegExp(`rrsp\\s+deduction\\s+limit[^\\n\\d$]{0,45}(${AMOUNT_PATTERN})`, 'i'),
      new RegExp(`maximum\\s+d[ée]ductible\\s+au\\s+titre\\s+des\\s+reer[^\\n\\d$]{0,45}(${AMOUNT_PATTERN})`, 'i'),
    ]);
    if (limit > 0) {
      results.push({
        id: `doc-noa-${Date.now()}`,
        fileName,
        docType: 'NOA',
        label: `Notice of Assessment — RRSP Limit ${fmtCad(limit)}`,
        confidence: 'high',
        detectedTaxYear: detectTaxYear(normalized, fileName),
        deductionsPatch: { rrspDeductionLimit: limit },
        warnings: [],
        extractedFields: [{ label: 'RRSP Deduction Limit', value: fmtCad(limit) }],
      });
    }
  }

  // FHSA receipt
  if (hasFHSA) {
    const amt = matchFirstAmount(normalized, [
      new RegExp(`(?:box|case)\\s*18\\b[^\\n\\d$]{0,45}(${AMOUNT_PATTERN})`, 'i'),
      new RegExp(`(?:fhsa|celiapp)[^\\n\\d$]{0,45}(?:contribution|cotisation|total)[^\\n\\d$]{0,30}(${AMOUNT_PATTERN})`, 'i'),
      new RegExp(`(?:total\\s+contributions?|contribution\\s+amount)[^\\n\\d$]{0,30}(${AMOUNT_PATTERN})`, 'i'),
    ]);
    if (amt > 0) {
      results.push({
        id: `doc-fhsa-${Date.now()}`,
        fileName,
        docType: 'FHSA',
        label: `FHSA Receipt — ${fmtCad(amt)}`,
        confidence: 'high',
        detectedTaxYear: detectTaxYear(normalized, fileName),
        deductionsPatch: { fhsaContribution: amt, fhsaAnnualRoom: Math.max(8000, amt) },
        warnings: [],
        extractedFields: [{ label: 'FHSA Contribution', value: fmtCad(amt) }],
      });
    }
  }

  // RRSP receipt
  if (hasRRSP && !hasNOA) {
    const amt = matchFirstAmount(normalized, [
      new RegExp(`(?:total\\s+(?:rrsp|reer)?\\s*contributions?|contribution\\s+amount|montant\\s+de\\s+la\\s+cotisation)[^\\n\\d$]{0,35}(${AMOUNT_PATTERN})`, 'i'),
      new RegExp(`(?:rrsp|reer)[^\\n\\d$]{0,35}(${AMOUNT_PATTERN})`, 'i'),
    ]);
    if (amt > 0) {
      results.push({
        id: `doc-rrsp-${Date.now()}`,
        fileName,
        docType: 'RRSP',
        label: `RRSP Contribution Receipt — ${fmtCad(amt)}`,
        confidence: 'high',
        detectedTaxYear: detectTaxYear(normalized, fileName),
        deductionsPatch: { rrspContribution: amt },
        warnings: [],
        extractedFields: [{ label: 'RRSP Contribution', value: fmtCad(amt) }],
      });
    }
  }

  // T2202 Tuition
  if (hasT2202) {
    const amt = matchFirstAmount(normalized, [
      new RegExp(`(?:eligible\\s+tuition\\s+fees|total\\s+eligible\\s+tuition|frais\\s+de\\s+scolarit[ée]\\s+admissibles)[^\\n\\d$]{0,40}(${AMOUNT_PATTERN})`, 'i'),
      new RegExp(`(?:box|column)\\s*A\\b[^\\n\\d$]{0,40}(${AMOUNT_PATTERN})`, 'i'),
    ]);
    if (amt > 0) {
      results.push({
        id: `doc-t2202-${Date.now()}`,
        fileName,
        docType: 'T2202',
        label: `T2202 Tuition — ${fmtCad(amt)}`,
        confidence: 'high',
        detectedTaxYear: detectTaxYear(normalized, fileName),
        deductionsPatch: { eligibleTuition: amt },
        warnings: [],
        extractedFields: [{ label: 'Eligible Tuition (Line 32300)', value: fmtCad(amt) }],
      });
    }
  }

  // Charitable Donation Receipt
  if (hasDonation) {
    const amt = matchFirstAmount(normalized, [
      new RegExp(`(?:eligible\\s+amount\\s+of\\s+gift|montant\\s+admissible\\s+du\\s+don|donation\\s+amount|total\\s+gift)[^\\n\\d$]{0,35}(${AMOUNT_PATTERN})`, 'i'),
    ]);
    if (amt > 0) {
      results.push({
        id: `doc-don-${Date.now()}`,
        fileName,
        docType: 'DONATION',
        label: `Charitable Donation Receipt — ${fmtCad(amt)}`,
        confidence: 'high',
        detectedTaxYear: detectTaxYear(normalized, fileName),
        deductionsPatch: { charitableDonations: amt },
        warnings: [],
        extractedFields: [{ label: 'Eligible Donation', value: fmtCad(amt) }],
      });
    }
  }

  if (results.length === 0) {
    const isEmpty = normalized.trim().length < 10;
    results.push({
      id: `doc-unknown-${Date.now()}`,
      fileName,
      docType: 'UNKNOWN',
      label: `${fileName} — Unrecognized or Scanned Document`,
      confidence: 'low',
      warnings: [
        isEmpty
          ? 'No selectable text was found in this PDF (it may be a scanned image). Because CanTax Studio runs 100% locally with zero cloud OCR, please enter values manually or drop a digital PDF/CSV.'
          : 'Could not confidently match a Canadian tax slip (T4, RL-1, T4A, T5, T3, T5008, RRSP, FHSA, T2202, NOA, or Donation receipt).',
      ],
      extractedFields: [],
    });
  }

  return results;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvTaxDocument(fileName: string, csvText: string): ParsedDocumentResult[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [
      {
        id: `doc-csv-err-${Date.now()}`,
        fileName,
        docType: 'UNKNOWN',
        label: `${fileName} — Empty CSV`,
        confidence: 'low',
        warnings: ['CSV file has fewer than 2 rows (needs a header row and at least one data row).'],
        extractedFields: [],
      },
    ];
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (pats: RegExp[]) => headers.findIndex((h) => pats.some((p) => p.test(h)));

  const secCol = findCol([/security|symbol|ticker|description|name|asset/]);
  const costCol = findCol([/cost|acb|book\s*value|box\s*20/]);
  const procCol = findCol([/proceeds|sale|box\s*21/]);
  const outCol = findCol([/outlay|commission|fee|expense/]);

  if (procCol !== -1 && costCol !== -1) {
    const slips: T5008Slip[] = [];
    for (let i = 1; i < lines.length; i++) {
      const row = splitCsvLine(lines[i]);
      const proceeds = parseAmount(row[procCol]);
      const costBase = parseAmount(row[costCol]);
      const outlays = outCol !== -1 ? parseAmount(row[outCol]) : 0;
      if (proceeds === 0 && costBase === 0) continue;
      slips.push({
        id: `t5008-csv-${Date.now()}-${i}`,
        securityName: (secCol !== -1 ? row[secCol] : '') || `Security #${i}`,
        box20_costBase: costBase,
        box21_proceeds: proceeds,
        outlaysExpenses: outlays,
      });
    }

    if (slips.length > 0) {
      const totalProceeds = round2(slips.reduce((s, x) => s + x.box21_proceeds, 0));
      const totalCost = round2(slips.reduce((s, x) => s + x.box20_costBase, 0));
      const totalGain = round2(
        slips.reduce((s, x) => s + (x.box21_proceeds - x.box20_costBase - x.outlaysExpenses), 0)
      );
      return [
        {
          id: `doc-csv-t5008-${Date.now()}`,
          fileName,
          docType: 'T5008',
          label: `T5008 CSV — ${slips.length} transaction${slips.length > 1 ? 's' : ''} (Net Gain: ${fmtCad(totalGain)})`,
          confidence: 'high',
          t5008Slips: slips,
          warnings: [],
          extractedFields: [
            { label: 'Transactions', value: String(slips.length) },
            { label: 'Total Cost / ACB', value: fmtCad(totalCost) },
            { label: 'Total Proceeds', value: fmtCad(totalProceeds) },
            { label: 'Net Capital Gain', value: fmtCad(totalGain) },
          ],
        },
      ];
    }
  }

  // Fallback: run text parser on CSV content
  return parseTaxDocumentText(fileName, csvText);
}

export function applyParsedDocumentsToHousehold(
  household: HouseholdInput,
  docs: ParsedDocumentResult[],
  target: 'primary' | 'spouse' = 'primary',
  options: { updateTaxYear?: boolean } = {}
): HouseholdInput {
  let next: HouseholdInput = {
    ...household,
    primary: {
      ...household.primary,
      t4Slips: [...household.primary.t4Slips],
      t4aSlips: [...household.primary.t4aSlips],
      t5Slips: [...household.primary.t5Slips],
      t3Slips: [...household.primary.t3Slips],
      t5008Slips: [...household.primary.t5008Slips],
    },
    spouse: {
      ...household.spouse,
      t4Slips: [...household.spouse.t4Slips],
      t4aSlips: [...household.spouse.t4aSlips],
      t5Slips: [...household.spouse.t5Slips],
      t3Slips: [...household.spouse.t3Slips],
      t5008Slips: [...household.spouse.t5008Slips],
    },
  };

  // If a full JSON backup is in the list, replace household state directly
  const jsonBackup = docs.find((d) => d.docType === 'JSON_BACKUP' && d.importedHousehold);
  if (jsonBackup?.importedHousehold) {
    return jsonBackup.importedHousehold;
  }

  const tp = target === 'primary' ? next.primary : next.spouse;

  // Apply T4 slips first so standalone RL-1 slips can link onto them
  for (const doc of docs) {
    if (options.updateTaxYear && doc.detectedTaxYear) {
      next = { ...next, taxYear: doc.detectedTaxYear };
    }
    if (!tp.name && (doc.detectedName || doc.detectedFirstName || doc.detectedLastName)) {
      const first = doc.detectedFirstName ?? '';
      const middle = doc.detectedMiddleName ?? '';
      const last = doc.detectedLastName ?? '';
      tp.firstName = first;
      tp.middleName = middle;
      tp.lastName = last;
      tp.name = doc.detectedName || [first, middle, last].filter(Boolean).join(' ');
    }
    if (!tp.mailingAddress && doc.detectedAddress) tp.mailingAddress = doc.detectedAddress;
    if (!tp.poBox && doc.detectedPoBox) tp.poBox = doc.detectedPoBox;
    if (!tp.rr && doc.detectedRr) tp.rr = doc.detectedRr;
    if (!tp.city && doc.detectedCity) tp.city = doc.detectedCity;
    if (!tp.mailingProvince && doc.detectedMailingProvince) {
      tp.mailingProvince = doc.detectedMailingProvince;
    }
    if (!tp.postalCode && doc.detectedPostalCode) tp.postalCode = doc.detectedPostalCode;
    if (!tp.email && doc.detectedEmail) tp.email = doc.detectedEmail;
    if (doc.detectedProvince && tp.t4Slips.length === 0 && !tp.name) {
      tp.residenceProvince = doc.detectedProvince;
    } else if (doc.detectedProvince && household.primary.t4Slips.length === 0 && target === 'primary') {
      tp.residenceProvince = doc.detectedProvince;
    }
    if (doc.t4Slips?.length) {
      tp.t4Slips.push(...doc.t4Slips);
    }
    if (doc.t4aSlips?.length) {
      tp.t4aSlips.push(...doc.t4aSlips);
    }
    if (doc.t5Slips?.length) {
      tp.t5Slips.push(...doc.t5Slips);
    }
    if (doc.t3Slips?.length) {
      tp.t3Slips.push(...doc.t3Slips);
    }
    if (doc.t5008Slips?.length) {
      tp.t5008Slips.push(...doc.t5008Slips);
    }
    if (doc.deductionsPatch) {
      const p = doc.deductionsPatch;
      if (p.rrspContribution) {
        tp.rrspContribution = round2(tp.rrspContribution + p.rrspContribution);
        if (tp.rrspDeductionLimit < tp.rrspContribution) {
          tp.rrspDeductionLimit = tp.rrspContribution;
        }
      }
      if (p.rrspDeductionLimit) {
        tp.rrspDeductionLimit = round2(Math.max(tp.rrspDeductionLimit, p.rrspDeductionLimit));
      }
      if (p.fhsaContribution) {
        tp.fhsaContribution = round2(tp.fhsaContribution + p.fhsaContribution);
        if (tp.fhsaAnnualRoom < tp.fhsaContribution) {
          tp.fhsaAnnualRoom = Math.min(8000, Math.max(8000, tp.fhsaContribution));
        }
      }
      if (p.fhsaAnnualRoom) {
        tp.fhsaAnnualRoom = round2(Math.max(tp.fhsaAnnualRoom, p.fhsaAnnualRoom));
      }
      if (p.eligibleTuition) {
        tp.eligibleTuition = round2(tp.eligibleTuition + p.eligibleTuition);
      }
      if (p.charitableDonations) {
        tp.charitableDonations = round2(tp.charitableDonations + p.charitableDonations);
      }
      if (p.medicalExpenses) {
        tp.medicalExpenses = round2(tp.medicalExpenses + p.medicalExpenses);
      }
    }
  }

  // Now link standalone RL-1 slips to matching T4 slips, or create a new QC T4+RL-1
  for (const doc of docs) {
    if (doc.docType !== 'RL1' || !doc.rl1Data) continue;
    const rl1 = doc.rl1Data;
    const boxA = rl1.rl1BoxA_employmentIncome ?? 0;

    const matchIdx = tp.t4Slips.findIndex((t4) => {
      if (t4.rl1BoxE_quebecTaxDeducted > 0) return false;
      const sameEmployer =
        rl1.employerName &&
        t4.employerName &&
        t4.employerName.toLowerCase() === rl1.employerName.toLowerCase();
      const closeIncome =
        boxA > 0 &&
        t4.box14_employmentIncome > 0 &&
        Math.abs(t4.box14_employmentIncome - boxA) <= Math.max(500, boxA * 0.05);
      return Boolean(sameEmployer || closeIncome);
    });

    if (matchIdx !== -1) {
      const existing = tp.t4Slips[matchIdx];
      tp.t4Slips[matchIdx] = {
        ...existing,
        provinceOfEmployment: 'QC',
        hasRL1: true,
        rl1BoxA_employmentIncome: boxA || existing.box14_employmentIncome,
        rl1BoxBA_qpp: rl1.rl1BoxBA_qpp || existing.box17_qpp,
        rl1BoxBB_qpp2: rl1.rl1BoxBB_qpp2 || existing.box17A_qpp2,
        rl1BoxC_ei: rl1.rl1BoxC_ei || existing.box18_ei,
        rl1BoxE_quebecTaxDeducted: rl1.rl1BoxE_quebecTaxDeducted || 0,
        rl1BoxH_qpip: rl1.rl1BoxH_qpip || existing.box55_qpip,
        rl1BoxJ_privateHealthPlan: rl1.rl1BoxJ_privateHealthPlan || 0,
      };
    } else {
      tp.t4Slips.push({
        ...createEmptyT4(`t4-rl1-${Date.now()}`, 'QC'),
        employerName: rl1.employerName || 'Quebec Employer (RL-1)',
        provinceOfEmployment: 'QC',
        box14_employmentIncome: boxA,
        box17_qpp: rl1.rl1BoxBA_qpp || 0,
        box17A_qpp2: rl1.rl1BoxBB_qpp2 || 0,
        box18_ei: rl1.rl1BoxC_ei || 0,
        box55_qpip: rl1.rl1BoxH_qpip || 0,
        hasRL1: true,
        rl1BoxA_employmentIncome: boxA,
        rl1BoxBA_qpp: rl1.rl1BoxBA_qpp || 0,
        rl1BoxBB_qpp2: rl1.rl1BoxBB_qpp2 || 0,
        rl1BoxC_ei: rl1.rl1BoxC_ei || 0,
        rl1BoxE_quebecTaxDeducted: rl1.rl1BoxE_quebecTaxDeducted || 0,
        rl1BoxH_qpip: rl1.rl1BoxH_qpip || 0,
        rl1BoxJ_privateHealthPlan: rl1.rl1BoxJ_privateHealthPlan || 0,
      });
    }
  }

  return next;
}
