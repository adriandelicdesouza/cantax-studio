# CanTax Studio — Complete Build Specification (`SPEC.md`)

> **Target:** Headless Linux homeserver SSH coding agent  
> **Scope:** 100% client-side, privacy-first Canadian Personal Income Tax web app (**Federal CRA T1**, **Ontario ON428**, **Revenu Québec TP-1**, and **ON ↔ QC Cross-Province Filing Rules**) for tax years **2023, 2024, 2025, and 2026**.  
> **Important:** All calculations run locally in the browser. Zero backend, zero telemetry, zero network calls at runtime. Include an explicit disclaimer in the UI footer and printed report that CanTax Studio is an estimation/planning tool and not NETFILE-certified tax filing software.

---

## 1. Overview, Scope & Git Bootstrap

### 1.1 Tech Stack
| Layer | Package / Tool | Version / Notes |
| --- | --- | --- |
| Runtime | Node.js LTS | `>= 20.x` (22.x LTS recommended) |
| Language | TypeScript | `^5.7` (`strict: true`, `noEmit: true`) |
| UI | React + React DOM | `^19.0` |
| Bundler | Vite + `@vitejs/plugin-react` | `^6.0` |
| Styling | Tailwind CSS v4 + `@tailwindcss/vite` | `^4.0` |
| Icons | `lucide-react` | `^0.475` |
| Tests | Vitest | `^3.0` |

### 1.2 `package.json`
```json
{
  "name": "cantax-studio",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview --host 0.0.0.0 --port 4173",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "lucide-react": "^0.475.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.7.2",
    "vite": "^6.0.0",
    "vitest": "^3.0.0"
  }
}
```

### 1.3 `.gitignore`
```gitignore
node_modules/
dist/
coverage/
.env
.env.*
*.log
.DS_Store
```

### 1.4 Config Files
- **`tsconfig.json`**: `target: "ES2022"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`, `module: "ESNext"`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`, `isolatedModules: true`, `skipLibCheck: true`, `noEmit: true`, `include: ["src"]`.
- **`vite.config.ts`**: plugins `[react(), tailwindcss()]`, optional `server: { host: '0.0.0.0', port: 5173 }`.
- **`vitest.config.ts`**: `test: { environment: 'node', include: ['src/engine/__tests__/**/*.test.ts'] }`.
- **`index.html`**: `<title>CanTax Studio — Canadian Personal Income Tax (ON & QC, 2023–2026)</title>`, root `<div id="root"></div>`, `<script type="module" src="/src/main.tsx"></script>`.

### 1.5 Homeserver Git Bootstrap & Commit Sequence
```bash
mkdir -p cantax-studio && cd cantax-studio
git init -b main
# Place SPEC.md here, create package.json, tsconfig.json, vite.config.ts, vitest.config.ts, index.html, .gitignore
npm install
```
Suggested atomic commits:
1. `chore: scaffold Vite React TypeScript Tailwind v4 and Vitest`
2. `feat(engine): add types and 2023-2026 Federal, Ontario, Quebec, and payroll tax tables`
3. `feat(engine): implement ON-QC cross-province reconciliation (RC381, Line 43800, Schedule R, EI)`
4. `feat(engine): implement Federal T1, Ontario ON428, Quebec TP-1, and household coupling`
5. `feat(engine): add RRSP/FHSA optimizer, spousal optimizer, multi-year lab, and 5 presets`
6. `test(engine): add comprehensive Vitest suite for 2023-2026 tables, cross-province, and optimizer`
7. `feat(ui): build guided tax interview, live refund sidebar, cross-province lab, and optimizer`
8. `feat(ui): add line-by-line filing report, localStorage persistence, JSON I/O, and print CSS`

---

## 2. Architecture & Directory Layout

**Architectural invariant:** `src/engine/` MUST remain 100% pure, deterministic TypeScript with zero React, DOM, or `localStorage` imports. Use a shared `round2(n: number): number` helper (`Math.round((n + Number.EPSILON) * 100) / 100`) and guard against `-0` (`v === 0 ? 0 : v`).

```text
cantax-studio/
├── SPEC.md
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── src/
│   ├── main.tsx
│   ├── index.css
│   ├── App.tsx
│   ├── engine/
│   │   ├── types.ts
│   │   ├── math.ts                 # round2, clamp, calcProgressiveTax, getMarginalRate
│   │   ├── taxTables.ts            # 2023–2026 statutory tables + calculateOHP
│   │   ├── crossProvince.ts        # RC381, EI diff, Schedule R QPIP, Line 43800/454, Box E/J
│   │   ├── federal.ts              # CRA T1 General line-by-line calculator
│   │   ├── ontario.ts              # Ontario Form ON428 + Surtax + Tax Reduction + OHP
│   │   ├── quebec.ts               # Revenu Québec TP-1 + Sch B + Sch R + Sch A transfer
│   │   ├── calculator.ts           # Household coordinator (individual & coupled, marginal rate)
│   │   ├── optimizer.ts            # RRSP/FHSA sweet spots, spousal sweep, 2023–2026 comparison
│   │   ├── presets.ts              # 5 realistic QA & demo household presets
│   │   ├── index.ts                # Barrel exports
│   │   └── __tests__/
│   │       ├── taxTables.test.ts
│   │       ├── crossProvince.test.ts
│   │       └── slipsAndOptimizer.test.ts
│   ├── components/
│   │   ├── Header.tsx
│   │   ├── RefundSidebar.tsx
│   │   ├── ProfileStep.tsx
│   │   ├── SlipsStep.tsx
│   │   ├── DeductionsCreditsStep.tsx
│   │   ├── CrossProvinceStep.tsx
│   │   ├── OptimizerStep.tsx
│   │   └── SummaryReportStep.tsx
│   └── utils/
│       ├── format.ts               # CAD currency & % formatting helpers
│       └── storage.ts              # Versioned localStorage save/load & JSON validation
└── dist/                           # Generated by `npm run build`
```

---

## 3. Complete TypeScript Data Models (`src/engine/types.ts`)

```ts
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
  birthYear: number;
  residenceProvince: Province;
  maritalStatus: MaritalStatus;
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
```

---

## 4. Authoritative 2023–2026 Statutory Tax Tables (`src/engine/taxTables.ts`)

Use these **exact** verified figures. Do not hardcode `0.15` for federal credits — the lowest federal rate changed mid-year in **2025 (`14.5%`)** and full-year in **2026 (`14.0%`)**.

### 4.1 Federal Parameters (CRA)
| Parameter | 2023 | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: |
| Bracket 1 (upTo @ rate) | $53,359 @ **15.0%** | $55,867 @ **15.0%** | $57,375 @ **14.5%** | $58,523 @ **14.0%** |
| Bracket 2 (upTo @ rate) | $106,717 @ 20.5% | $111,733 @ 20.5% | $114,750 @ 20.5% | $117,045 @ 20.5% |
| Bracket 3 (upTo @ rate) | $165,430 @ 26.0% | $173,205 @ 26.0% | $177,882 @ 26.0% | $181,440 @ 26.0% |
| Bracket 4 (upTo @ rate) | $235,675 @ 29.0% | $246,752 @ 29.0% | $253,414 @ 29.0% | $258,482 @ 29.0% |
| Bracket 5 (above B4) | ∞ @ 33.0% | ∞ @ 33.0% | ∞ @ 33.0% | ∞ @ 33.0% |
| Non-refundable credit rate | **15.0%** | **15.0%** | **14.5%** | **14.0%** |
| BPA Max | $15,000 | $15,705 | $16,129 | $16,452 |
| BPA Min (floor) | $13,521 | $14,156 | $14,538 | $14,829 |
| BPA Clawback start (B3) | $165,430 | $173,205 | $177,882 | $181,440 |
| BPA Clawback end (B4) | $235,675 | $246,752 | $253,414 | $258,482 |
| Canada Employment Amount | $1,368 | $1,433 | $1,471 | $1,501 |
| Age Amount Max (65+) | $8,396 | $8,790 | $9,028 | $9,208 |
| Age Amount Threshold (15% clawback) | $42,335 | $44,325 | $45,522 | $46,432 |
| Pension Income Amount Max | $2,000 | $2,000 | $2,000 | $2,000 |
| Medical Expense Max Threshold | $2,635 | $2,759 | $2,834 | $2,890 |
| Home Buyers' Amount | $10,000 | $10,000 | $10,000 | $10,000 |
| RRSP Dollar Limit | $30,780 | $31,560 | $32,490 | $33,810 |
| FHSA Annual / Lifetime | $8,000 / $40,000 | $8,000 / $40,000 | $8,000 / $40,000 | $8,000 / $40,000 |
| Capital Gains Inclusion Rate | **50%** | **50%** | **50%** | **50%** |
| Quebec Federal Abatement | 16.5% | 16.5% | 16.5% | 16.5% |

- *Capital Gains note:* The Budget 2024 proposed hike to 66.67% was officially **cancelled on March 21, 2025**, so `0.50` applies to all four years (2023–2026).
- **Dividends (all years 2023–2026):**
  - Eligible: gross-up `1.38` (`+38%`), Federal DTC `0.150198` of grossed-up taxable dividend.
  - Non-eligible: gross-up `1.15` (`+15%`), Federal DTC `0.090301` of grossed-up taxable dividend.
- **Federal Donations (Line 34900):**
  - First `$200`: `creditRate` (`15%` / `14.5%` / `14%`).
  - Amount over `$200`: `33%` on `min(excessOver200, max(0, taxableIncome - bracket4Top))`, remainder at `29%`.

### 4.2 Payroll Parameters (CPP, CPP2, QPP, QPP2, EI, QPIP)
| Parameter | 2023 | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: |
| Basic Exemption (CPP/QPP) | $3,500 | $3,500 | $3,500 | $3,500 |
| YMPE | $66,600 | $68,500 | $71,300 | $74,600 |
| YAMPE | $66,600 | $73,200 | $81,200 | $85,000 |
| CPP1 Total / Base / Enhanced | 5.95% / 4.95% / 1.00% | 5.95% / 4.95% / 1.00% | 5.95% / 4.95% / 1.00% | 5.95% / 4.95% / 1.00% |
| CPP1 Employee Max | $3,754.45 | $3,867.50 | $4,034.10 | $4,230.45 |
| CPP2 Rate / Employee Max | — / $0.00 | 4.00% / $188.00 | 4.00% / $396.00 | 4.00% / $416.00 |
| QPP1 Total / Base / Enhanced | 6.40% / 5.40% / 1.00% | 6.40% / 5.40% / 1.00% | 6.40% / 5.40% / 1.00% | **6.30%** / **5.30%** / 1.00% |
| QPP1 Employee Max | $4,038.40 | $4,160.00 | $4,339.20 | $4,479.30 |
| QPP2 Rate / Employee Max | — / $0.00 | 4.00% / $188.00 | 4.00% / $396.00 | 4.00% / $416.00 |
| EI Max Insurable Earnings (MIE) | $61,500 | $63,200 | $65,700 | $68,900 |
| EI Fed Rate / Max (Outside QC) | 1.63% / $1,002.45 | 1.66% / $1,049.12 | 1.64% / $1,077.48 | 1.63% / $1,123.07 |
| EI QC Rate / Max | 1.27% / $781.05 | 1.32% / $834.24 | 1.31% / $860.67 | 1.30% / $895.70 |
| QPIP MIE | $91,000 | $94,000 | $98,000 | $103,000 |
| QPIP Rate / Employee Max | 0.494% / $449.54 | 0.494% / $464.36 | 0.494% / $484.12 | **0.430%** / **$442.90** |
| QPIP Minimum Earnings Threshold | $2,000 | $2,000 | $2,000 | $2,000 |

### 4.3 Ontario Parameters (ON428)
| Parameter | 2023 | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: |
| Bracket 1 (5.05%) | $49,231 | $51,446 | $52,886 | $53,891 |
| Bracket 2 (9.15%) | $98,463 | $102,894 | $105,775 | $107,785 |
| Bracket 3 (11.16%) | $150,000 | $150,000 | $150,000 | $150,000 |
| Bracket 4 (12.16%) | $220,000 | $220,000 | $220,000 | $220,000 |
| Bracket 5 (13.16%) | ∞ | ∞ | ∞ | ∞ |
| Non-refundable credit rate | 5.05% | 5.05% | 5.05% | 5.05% |
| BPA (Line 58040) | $11,865 | $12,399 | $12,747 | $12,989 |
| Spousal Max / Base Exemption | $10,075 / $1,008 | $10,528 / $1,053 | $10,823 / $1,082 | $11,029 / $1,103 |
| Age Amount Max / Threshold (15%) | $5,793 / $43,127 | $6,054 / $45,068 | $6,223 / $46,330 | $6,341 / $47,210 |
| Pension Income Amount Max | $1,641 | $1,714 | $1,762 | $1,796 |
| Medical Expense Max Threshold | $2,685 | $2,806 | $2,885 | $2,940 |
| Surtax Threshold 1 (20%) | $5,315 | $5,554 | $5,710 | $5,818 |
| Surtax Threshold 2 (+36%) | $6,802 | $7,108 | $7,307 | $7,446 |
| Ontario Tax Reduction Basic | $274 | $286 | $294 | $300 |
| ON Eligible / Non-Elig DTC | 10.0% / 2.9863% | 10.0% / 2.9863% | 10.0% / 2.9863% | 10.0% / 2.9863% |
| ON Donations (≤$200 / >$200) | 5.05% / 11.16% | 5.05% / 11.16% | 5.05% / 11.16% | 5.05% / 11.16% |

*(Spousal ON428 Line 58120 formula: `clamp(spousalMax + spousalExemption - spouseNetIncome, 0, spousalMax)` — which gives full `spousalMax` when `spouseNetIncome <= spousalExemption`, then phases out dollar-for-dollar to `$0` at `spousalMax + spousalExemption`.)*

**Exact Ontario Health Premium (`calculateOHP(taxableIncome)`):**
```ts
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
```

### 4.4 Quebec Parameters (Revenu Québec TP-1)
| Parameter | 2023 | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: |
| Bracket 1 (14.00%) | $49,275 | $51,780 | $53,255 | $54,345 |
| Bracket 2 (19.00%) | $98,540 | $103,545 | $106,495 | $108,680 |
| Bracket 3 (24.00%) | $119,910 | $126,000 | $129,590 | $132,245 |
| Bracket 4 (25.75%) | ∞ | ∞ | ∞ | ∞ |
| Non-refundable credit rate | 14.00% | 14.00% | 14.00% | 14.00% |
| BPA (Line 350) | $17,183 | $18,056 | $18,571 | $18,952 |
| Worker Deduction Max (Line 201, 6%) | $1,315 | $1,380 | $1,420 | $1,450 |
| Age Amount Max (Sch B) | $3,614 | $3,798 | $3,906 | $3,986 |
| Retirement Income Amount Max (Sch B) | $3,211 | $3,374 | $3,470 | $3,541 |
| Schedule B Clawback Threshold (18.75%) | $38,945 | $40,925 | $42,090 | $42,955 |
| QC Eligible / Ordinary DTC (on grossed-up) | 11.70% / 3.42% | 11.70% / 3.42% | 11.70% / 3.42% | 11.70% / 3.42% |
| QC Donations (≤$200 / >$200 / top) | 20% / 24% / 25.75% | 20% / 24% / 25.75% | 20% / 24% / 25.75% | 20% / 24% / 25.75% |
| QC Home Buyers' Tax Credit | $1,400 | $1,400 | $1,400 | $1,400 |

- **Quebec Medical Expenses (Line 381):** Strictly `max(0, medicalExpenses - 0.03 * combinedFamilyNetIncome) * 0.20` — **no fixed dollar cap**.
- **Quebec Spousal Credit:** No standalone Spousal Amount line — unused non-refundable credits are transferred via **Schedule A / Line 431**.
- **Quebec QPP/EI:** Base QPP/CPP and EI are built into the higher BPA (Line 350). **Enhanced QPP/CPP** (1% tier + CPP2/QPP2) IS deductible on **TP-1 Line 248**.

---

## 5. Cross-Province Filing Rules Engine (`src/engine/crossProvince.ts`)

### 5.1 Dec 31 Residency Rule & Scenario Classification
Determine `hasQCWorkSlips` (`t4.provinceOfEmployment === 'QC' || t4.hasRL1`) and `hasNonQCWorkSlips` (`t4.provinceOfEmployment !== 'QC'`).
- `residenceProvince === 'ON'`:
  - Only ON/non-QC slips (or no T4s) → `ON_RESIDENT_ON_WORK` (File: `['CRA']`)
  - Only QC slips → `ON_RESIDENT_QC_WORK` (File: `['CRA']`)
  - Both QC and non-QC slips → `MIXED_PROVINCE_WORK` (File: `['CRA']`)
- `residenceProvince === 'QC'`:
  - Only QC slips (or no T4s) → `QC_RESIDENT_QC_WORK` (File: `['CRA', 'Revenu Québec']`)
  - Only non-QC slips → `QC_RESIDENT_ON_WORK` (File: `['CRA', 'Revenu Québec']`)
  - Both QC and non-QC slips → `MIXED_PROVINCE_WORK` (File: `['CRA', 'Revenu Québec']`)

### 5.2 Form RC381 — Inter-Provincial CPP & QPP Reconciliation
1. Aggregate across all `t4Slips`:
   - `totalPensionableEarnings = sum(t4.box26_cppQppPensionableEarnings > 0 ? t4.box26_cppQppPensionableEarnings : t4.box14_employmentIncome)`
   - `cpp1Paid = sum(t4.box16_cpp)`, `cpp2Paid = sum(t4.box16A_cpp2)`
   - `qpp1Paid = sum(t4.box17_qpp > 0 ? t4.box17_qpp : t4.rl1BoxBA_qpp)`
   - `qpp2Paid = sum(t4.box17A_qpp2 > 0 ? t4.box17A_qpp2 : t4.rl1BoxBB_qpp2)`
   - `totalTier1Paid = cpp1Paid + qpp1Paid`, `totalTier2Paid = cpp2Paid + qpp2Paid`
2. Target resident plan rates:
   - If `ON`: `tier1BaseRate = cpp.baseRate (0.0495)`, `tier1EnhancedRate = 0.01`, `tier1TotalRate = 0.0595`, `maxTier1 = cpp.maxCpp1`, `maxTier2 = cpp.maxCpp2`
   - If `QC`: `tier1BaseRate = qpp.baseRate (0.054 or 0.053)`, `tier1EnhancedRate = 0.01`, `tier1TotalRate = qpp.totalRate`, `maxTier1 = qpp.maxQpp1`, `maxTier2 = qpp.maxQpp2`
3. Compute required contributions:
   - `requiredTier1 = round2(min(maxTier1, max(0, min(totalPensionableEarnings, ympe) - 3500) * tier1TotalRate))`
   - `requiredTier2 = round2(min(maxTier2, max(0, min(totalPensionableEarnings, yampe) - ympe) * 0.04))`
4. Compute allowable vs overpayment:
   - `allowableTier1 = min(totalTier1Paid, requiredTier1)` (if user has T4s where `box26` wasn't filled properly and paid > 0, cap at `maxTier1` when `requiredTier1 === 0`).
   - `allowableTier2 = min(totalTier2Paid, requiredTier2)`
   - Split Tier 1 proportionally:
     - `allowableTier1Base = round2(allowableTier1 * (tier1BaseRate / tier1TotalRate))` → **CRA Line 30800**
     - `allowableTier1Enhanced = round2(allowableTier1 - allowableTier1Base)`
     - `allowableTier2Enhanced = round2(allowableTier2)`
     - `totalEnhancedDeduction = round2(allowableTier1Enhanced + allowableTier2Enhanced)` → **CRA Line 22215 & TP-1 Line 248**
   - `cppQppOverpayment = round2(max(0, totalTier1Paid - requiredTier1) + max(0, totalTier2Paid - requiredTier2))` → **CRA Line 44800** *(Note: ON residents who worked in QC automatically receive the 0.45% / 0.35% QPP-over-CPP excess refunded here!)*

### 5.3 EI Overpayment Reconciliation (CRA Line 45000)
- `totalEiInsurableEarnings = sum(t4.box24_eiInsurableEarnings > 0 ? t4.box24_eiInsurableEarnings : t4.box14_employmentIncome)`
- `totalEiPaid = sum(max(t4.box18_ei, t4.rl1BoxC_ei))`
- `residentEiRate = residenceProvince === 'QC' ? ei.qcRate : ei.fedRate`
- `requiredEi = round2(min(totalEiInsurableEarnings, ei.mie) * residentEiRate)`
- `eiOverpayment = round2(max(0, totalEiPaid - requiredEi))` → **CRA Line 45000**
- *Allowable EI credit (Line 31200):* `round2(min(totalEiPaid, requiredEi))`.

### 5.4 Schedule R — QPIP on Outside-QC Employment (TP-1 Line 439 & Fed Line 31205)
- `totalQpipEligibleEmploymentIncome = sum(t4.box14_employmentIncome)`
- `qpipPaidOnSlips = sum(max(t4.box55_qpip, t4.rl1BoxH_qpip))`
- If `residenceProvince === 'QC'` and `totalQpipEligibleEmploymentIncome > 2000`:
  - `requiredQpip = round2(min(totalQpipEligibleEmploymentIncome, qpip.mie) * qpip.rate)`
  - `scheduleRQpipPayable = round2(max(0, requiredQpip - qpipPaidOnSlips))` → **TP-1 Line 439**
  - `allowableQpipCredit = round2(min(qpip.max, qpipPaidOnSlips + scheduleRQpipPayable))` → **CRA Line 31205**
- Else (ON resident or ≤ $2,000 earnings):
  - `scheduleRQpipPayable = 0`
  - `allowableQpipCredit = round2(min(qpip.max, qpipPaidOnSlips))` → **CRA Line 31205**

### 5.5 Tax Withheld, RL-1 Box E, RL-1 Box J & Line 43800 ↔ TP-1 Line 454 Transfer
- `federalBox22TaxWithheld = sum(t4.box22_incomeTaxDeducted) + sum(t4a.box22_incomeTaxDeducted)`
- `outOfProvinceTaxWithheld = sum(t4 where provinceOfEmployment !== 'QC': box22) + sum(t4a where provinceOfPayer !== 'QC': box22)`
- `rl1BoxEQuebecTaxWithheld = sum(t4.rl1BoxE_quebecTaxDeducted) + sum(t4a.rl1BoxE_quebecTaxDeducted)`
- `rl1BoxJPrivateHealthBenefit = sum(t4.rl1BoxJ_privateHealthPlan)`
- **If `residenceProvince === 'ON'`:**
  - `craLine43700TaxDeducted = round2(federalBox22TaxWithheld + rl1BoxEQuebecTaxWithheld)` (RL-1 Box E credited directly on CRA return!).
  - `maxLine43800Transfer = 0`, `actualLine43800Transfer = 0`.
- **If `residenceProvince === 'QC'`:**
  - `craLine43700TaxDeducted = round2(federalBox22TaxWithheld)`
  - `maxLine43800Transfer = round2(outOfProvinceTaxWithheld * 0.45)` *(Strictly NEVER include RL-1 Box E in this base!)*
  - Pass 1 computes `qcTaxPayableBeforeTransfer` from `calculateQuebecTP1()`.
  - If `autoLine43800`:
    `actualLine43800Transfer = round2(clamp(qcTaxPayableBeforeTransfer - rl1BoxEQuebecTaxWithheld, 0, maxLine43800Transfer))`
  - Else:
    `actualLine43800Transfer = round2(outOfProvinceTaxWithheld * (clamp(manualLine43800Percent, 0, 45) / 100))`
  - Subtract `actualLine43800Transfer` from CRA credits via **Line 43800** and add the exact same dollar amount to Revenu Québec **TP-1 Line 454**.
- **RL-1 Box J:** Add `rl1BoxJPrivateHealthBenefit` to **TP-1 Line 101** only. Exclude completely from Federal T1 Line 10100 and Ontario ON428.

---

## 6. Line-by-Line Calculation Specification

### 6.1 Shared Helpers (`src/engine/math.ts`)
- `round2(n)`: round to nearest cent, eliminate `-0`.
- `clamp(v, min, max)`: numeric clamp.
- `calcProgressiveTax(income, brackets)`: sum bracket slices over `max(0, income)`.
- `getBracketMarginalRate(income, brackets)`: rate of the bracket containing `income`.

### 6.2 Federal T1 General (`src/engine/federal.ts`)
1. **Total Income (Line 15000):**
   - `10100`: sum of `t4.box14_employmentIncome` (NO Box J)
   - `11500`: sum of `t4a.box16_pension`
   - `11600` / `21000`: pension split received / deducted (when coupled & transferor age ≥ 65)
   - `12000`: `eligibleDiv * 1.38 + nonEligibleDiv * 1.15` (from T5 & T3)
   - `12100`: T5 `box13_interest` + T5 `box15_foreignIncome` + T3 `box25_foreignNonBusinessIncome`
   - `12700`: `max(0, sum(t5008 proceeds - costBase - outlays) + sum(t3.box21_capitalGains)) * 0.50`
   - `13000`: T4A `box20` + `box28` + `box48` + T3 `box26`
2. **Net Income (Line 23600) & Taxable Income (Line 26000):**
   - Deductions: `20700` RPP (`t4.box20_rpp`), `20800` RRSP (`min(rrspContribution, rrspDeductionLimit, fed.rrspDollarLimit)`), `20805` FHSA (`min(fhsaContribution, fhsaAnnualRoom, 8000)`), `21000` pension split out, `21200` union dues (`t4.box44_unionDues`), `21400` childcare, `21900` moving, `22100` carrying charges, `22215` enhanced CPP/QPP, `23200` other deductions.
   - `netIncome = max(0, totalIncome - totalDeductions)`; `taxableIncome = netIncome`.
3. **Gross Federal Tax:** `calcProgressiveTax(taxableIncome, fed.brackets)`.
4. **Non-Refundable Tax Credits (Line 35000):**
   - `30000` BPA: linear interpolation from `bpaMax` (≤ B3) down to `bpaMin` (≥ B4).
   - `30100` Age (if age ≥ 65): `max(0, ageMax - max(0, netIncome - ageThreshold) * 0.15)`.
   - `30300` Spousal (if coupled): `max(0, bpaAmount - spouseNetIncome)`.
   - `30800` Base CPP/QPP, `31200` Allowable EI, `31205` Allowable QPIP.
   - `31260` Canada Employment: `min(employmentIncome, fed.canadaEmploymentMax)`.
   - `31270` Home Buyers': `homeBuyersAmount ? 10000 : 0`.
   - `31400` Pension Income: `min(eligiblePensionAfterSplit, 2000)`.
   - `32300` Tuition: `eligibleTuition`.
   - `33099` Medical (claimed on effective claimant): `max(0, householdMedical - min(fed.medicalMaxThreshold, netIncome * 0.03))`.
   - Sum above × `fed.creditRate` (`0.15` / `0.145` / `0.14`), plus `34900` Donations (`≤$200` × `creditRate` + excess at `33%`/`29%`).
5. **Net Federal Tax:**
   - `40425` DTC: `grossedUpElig * 0.150198 + grossedUpNonElig * 0.090301`
   - `40500` Foreign Tax Credit: `min(foreignTaxPaid, basicTaxBeforeFTC * (foreignIncome / max(1, netIncome)))`
   - `42900` Basic Federal Tax = `max(0, grossFedTax - credits35000 - dtc - ftc)`
   - `44000` Quebec Abatement (QC only) = `round2(basicFederalTax * 0.165)`
   - `42000` Net Federal Tax = `round2(max(0, basicFederalTax - quebecAbatement))`
6. **Total Payable & Final Balance:**
   - `42800` Provincial Tax = ON428 total (0 for QC)
   - `43500` Total Payable = `42000 + 42800`
   - `48200` Total Credits = `43700 (tax deducted) - 43800 (QC transfer) + 44800 (CPP/QPP overpay) + 45000 (EI overpay)`
   - `netBalance = round2(48200 - 43500)` → `48400` refund (`max(0, netBalance)`) / `48500` owing (`max(0, -netBalance)`).

### 6.3 Ontario ON428 (`src/engine/ontario.ts`)
- Basic ON Tax = `calcProgressiveTax(taxableIncome, on.brackets)`.
- Non-refundable credit base: BPA + Age (15% clawback) + Spousal (Line 58120 formula) + Base CPP/QPP + EI + QPIP + Pension (Line 58360) + Medical (excess over `min(on.medicalMaxThreshold, netIncome * 0.03)`). Note: Ontario has **no** Canada Employment Amount and **no** provincial tuition credit (post-2017).
- Credits = `base * 0.0505` + Donations (`≤$200` × `5.05%` + excess × `11.16%`) + ON DTC (`grossedUpElig * 0.10 + grossedUpNonElig * 0.029863`).
- `taxAfterCredits = max(0, basicONTax - credits)`.
- **2-Tier Surtax:** `surtaxT1 = max(0, taxAfterCredits - on.surtaxT1) * 0.20`; `surtaxT2 = max(0, taxAfterCredits - on.surtaxT2) * 0.36`.
- **Ontario Tax Reduction:** `taxWithSurtax = taxAfterCredits + surtaxT1 + surtaxT2`; `taxReduction = clamp(on.taxReductionBasic * 2 - taxWithSurtax, 0, taxWithSurtax)`.
- **Ontario Health Premium:** `calculateOHP(taxableIncome)`.
- **Total ON Tax (Line 42800):** `round2(max(0, taxWithSurtax - taxReduction) + healthPremium)`.

### 6.4 Revenu Québec TP-1 (`src/engine/quebec.ts`)
- `101`: `t4.box14_employmentIncome + rl1BoxJPrivateHealthBenefit`.
- `199` Total Income: same investment/pension/CG components as Federal + `rl1BoxJ`.
- Deductions:
  - `201` Deduction for Workers: `min(qc.workerDeductionMax, workIncome * 0.06)`.
  - `205` RPP, `214` RRSP, `215` FHSA, `248` Enhanced QPP/CPP, union dues (`397` or deduction), childcare, moving, carrying charges, pension split out (`250`), other deductions.
- `275` Net Income & `299` Taxable Income = `max(0, totalIncome - totalDeductions)`.
- Gross QC Tax = `calcProgressiveTax(taxableIncome, qc.brackets)`.
- Non-refundable credits (14% rate):
  - `350` BPA = `qc.bpa * 0.14`.
  - **Schedule B:** `base = (age >= 65 ? qc.ageAmountMax : 0) + min(eligiblePension, qc.pensionAmountMax)`; `clawback = max(0, familyNetIncome - qc.scheduleBThreshold) * 0.1875`; `scheduleBCredit = max(0, base - clawback) * 0.14`.
  - `381` Medical: `max(0, householdMedical - 0.03 * familyNetIncome) * 0.20`.
  - `395` Donations: first `$200` × `20%`, excess at `25.75%` (matching taxable income > B3) and `24%` remainder.
  - Home Buyers': `homeBuyersAmount ? 1400 : 0`.
- `415` QC Dividend Tax Credit: `grossedUpElig * 0.1170 + grossedUpNonElig * 0.0342`.
- **Schedule A / Line 431 Transfer:** Any unused non-refundable credit from the lower-income spouse transfers to reduce the other spouse's QC tax payable.
- `439` Schedule R QPIP Payable (from `crossProvince.scheduleRQpipPayable`).
- `450` Total Tax Payable = `max(0, grossQCTax - totalCredits - dtc - spousalTransferIn) + scheduleRQpipPayable`.
- `451` QC Tax Withheld (`rl1BoxE`) + `454` Tax Transferred from CRA Line 43800.
- `netBalance = round2(451 + 454 - 450)` → `474` refund / `479` owing.

### 6.5 Household Coordinator (`src/engine/calculator.ts`)
- Handles both `'individual'` and `'coupled'` modes.
- Resolves `medicalClaimant` and `donationClaimant` when set to `'auto'` by evaluating both options and picking the lower combined total tax.
- Computes each taxpayer's `combinedMarginalRate` via finite difference: rerun with `+$100` on `otherDeductions` negated (`+$100` income on `t4a.box28_otherIncome`) and return `round2(deltaTax)`. This automatically captures ON surtax amplification, QC abatement, BPA clawback, and OHP transitions.

---

## 7. Optimizer & Multi-Year Lab (`src/engine/optimizer.ts`)

1. **`optimizeRrspFhsa(household, who)`:**
   - Computes remaining `fhsaRoomAvailable` and `rrspRoomAvailable` (capped at `fed.rrspDollarLimit`).
   - Evaluates tax savings at `$1,000` steps up to `min(availableRoom, 40000)` allocating **FHSA first**, then **RRSP**.
   - Detects exact **bracket-drop sweet spots** (e.g., bringing taxable income to federal/provincial bracket ceilings) and returns top 3 sweet spots + full curve for chart rendering.
2. **`optimizeHousehold(household)`:**
   - Only meaningful in `coupled` mode. Sweeps `pensionSplitRatio` (`0` to `0.50` in `0.05` steps, plus `0.01` fine sweep around best, testing both `primary` and `spouse` as source when eligible age ≥ 65), `medicalClaimant` (`primary` | `spouse`), and `donationClaimant` (`primary` | `spouse`).
   - Returns `{ currentTax, optimizedTax, savings, recommended, explanations[] }`.
3. **`compareMultiYear(household)`:**
   - Runs `calculateHouseholdReturn({ ...household, taxYear: y })` for `y ∈ [2023, 2024, 2025, 2026]`.
   - Returns `MultiYearComparisonRow[]` with concise `payrollDeltaNote` (e.g., `"2025: 14.5% lowest fed rate, CPP2/QPP2 $396 max"`).

---

## 8. Built-In Demo & QA Presets (`src/engine/presets.ts`)

Include these 5 realistic scenarios (default tax year `2025` or `2026`):
1. **`qc-live-on-work` — Ottawa–Gatineau Commuter (Live QC, Work ON):** Primary age 34, QC resident, 1 ON T4 (`$98,000` Box 14, `$4,034.10` CPP, `$396` CPP2, `$1,077.48` EI, `$22,500` Box 22 tax, `hasRL1: false`), `$6,000` RRSP (`$24,000` limit), `$4,000` FHSA (`$8,000` room), `autoLine43800: true`.
2. **`on-live-qc-work` — Gatineau Employer / Ottawa Home (Live ON, Work QC):** Primary age 36, ON resident, 1 QC T4 + RL-1 (`$92,000` Box 14/A, `$4,339.20` QPP/B.A, `$396` QPP2/B.B, `$860.67` EI/C, `$11,200` Box 22, `$13,800` RL-1 Box E, `$484.12` QPIP/H, `$2,400` RL-1 Box J).
3. **`mixed-on-qc` — Mid-Year Job Switch (ON + QC T4s):** Primary age 32, QC resident, T4 #1 ON (`$55,000`, `$2,990` CPP, `$902` EI, `$11,000` Box 22) + T4 #2 QC w/ RL-1 (`$52,000`, `$3,104` QPP, `$681` EI, `$5,200` Box 22, `$6,800` RL-1 Box E, `$256.88` QPIP/H, `$1,100` Box J).
4. **`on-family` — Ontario Coupled Family:** Primary (`$145,000` ON T4, T5 `$1,200` interest + `$4,000` eligible + `$2,000` non-eligible dividends, T5008 `$30,000` proceeds / `$20,000` cost, `$12,000` RRSP, `$8,000` FHSA, `$3,500` medical, `$2,000` donations) + Spouse (`$58,000` ON T4, `$1,800` medical, `$500` donations).
5. **`qc-retired-couple` — Quebec Retired Couple (65+):** Primary age 69 (`$78,000` T4A pension, T3 `$6,000` capital gains + `$2,000` eligible dividends) + Spouse age 67 (`$22,000` T4A pension), coupled mode with `pensionSplitRatio: 0`.

---

## 9. Frontend UI/UX, Persistence & Print/PDF Spec

### 9.1 Design Principles
- Clean, high-trust financial UI (slate/indigo palette, emerald for refunds, rose for balances owing, amber for cross-province alerts).
- `tabular-nums` on every currency/percentage value.
- Responsive layout: single-column mobile, two-column desktop (main interview panel + sticky `RefundSidebar`).
- Zero horizontal overflow at `375px` mobile and `1440px` desktop.

### 9.2 Component Checklist
- **`Header.tsx`**: **CanTax Studio** logo, `100% Local & Private` shield badge, Tax Year pill selector (`2023–2026`), Filing Mode toggle (`Individual` / `Coupled`), Preset dropdown (5 scenarios), JSON Export, JSON Import, Print/PDF button.
- **`RefundSidebar.tsx`**: Sticky summary showing combined Net Refund / Balance Owing, split CRA T1 vs Revenu Québec TP-1 (for QC) or CRA + ON428 breakdown (for ON), Effective Rate, Combined Marginal Rate, Total/Taxable Income, and clickable Cross-Province scenario pill.
- **`ProfileStep.tsx`**: Dec 31 province (`ON`/`QC`), name, birth year, marital status, spouse section (when coupled), concise Dec 31 residency rule banner.
- **`SlipsStep.tsx`**: Primary/Spouse tabs (when coupled) and add/edit/delete cards for **T4 + Linked RL-1** (auto-expands RL-1 section with Boxes A, B.A, B.B, C, E, H, J whenever province is `QC` or toggled), **T4A**, **T5** (showing live grossed-up dividend), **T3**, and **T5008** (showing live gain/loss & 50% taxable gain).
- **`DeductionsCreditsStep.tsx`**: RRSP (progress bar vs room & annual cap), FHSA ($8,000 tracker), childcare/moving/carrying charges/other, tuition, medical expenses, charitable donations, First-Time Home Buyers' checkbox.
- **`CrossProvinceStep.tsx`**: Scenario banner & agencies to file with; interactive **Line 43800 ↔ TP-1 Line 454** auto-optimize toggle + `0–45%` slider showing live CRA vs RQ balance; cards for **Form RC381**, **Schedule R QPIP**, **EI Overpayment (Line 45000)**, **RL-1 Box E**, and **RL-1 Box J**.
- **`OptimizerStep.tsx`**: **RRSP & FHSA Simulator** (slider + bracket-drop sweet-spot buttons + SVG/CSS bar chart), **Spousal Optimizer** (Current vs Optimized tax + 1-click **"Apply Optimal Strategy"**), and **2023–2026 Multi-Year Comparison** table + visual bar chart.
- **`SummaryReportStep.tsx`**: Searchable/filterable line-by-line tables for CRA T1 General, Ontario ON428 (if ON), and Revenu Québec TP-1 (if QC), with section subtotals, Print/PDF button, and JSON backup button.

### 9.3 Persistence & Print CSS
- **`src/utils/storage.ts`**: Auto-save/load `HouseholdInput` under `localStorage` key `cantax_studio_v1` with schema validation fallback to default preset (`qc-live-on-work`). Support JSON file export & validated import.
- **`src/index.css`**: `@import "tailwindcss";` plus `@media print` rules hiding `.no-print` header/nav/sidebar controls and styling crisp black-on-white filing summary tables with `break-inside: avoid`.

---

## 10. Mandatory Vitest Test Suite & Definition of Done

### 10.1 Required Tests (`src/engine/__tests__/`)
1. **`taxTables.test.ts`**:
   - Federal lowest bracket rate: `0.15` (2023, 2024) → `0.145` (2025) → `0.14` (2026).
   - Federal BPA clawback: below B3 = max, above B4 = min, midpoint linearly interpolated.
   - `calculateOHP` exact checks: `$20,000 → $0`, `$22,500 → $150`, `$25,000 → $300`, `$37,250 → $375`, `$48,300 → $525`, `$72,300 → $675`, `$200,300 → $825`, `$250,000 → $900`.
   - Ontario 2-tier surtax triggers at `surtaxT1` (20%) and `surtaxT2` (+36%).
   - Quebec 16.5% federal abatement equals `round2(basicFederalTax * 0.165)`.
2. **`crossProvince.test.ts`**:
   - `qc-live-on-work`: `scenario === 'QC_RESIDENT_ON_WORK'`, `agenciesToFile` includes CRA & Revenu Québec, `0 < actualLine43800Transfer <= maxLine43800Transfer`, `federal.taxTransferLine43800 === quebec.taxTransferredLine454`, `scheduleRQpipPayable > 0`, `quebec.scheduleRQpipLine439 === federal.qpipCreditLine31205`, `eiOverpayment > 0`.
   - `on-live-qc-work`: `scenario === 'ON_RESIDENT_QC_WORK'`, `quebec === null`, `craLine43700TaxDeducted === box22 + rl1BoxE`, `cppQppOverpayment > 0` on Line 44800, `allowableQpipCredit > 0` on Line 31205, RL-1 Box J **not** included in `federal.employmentIncomeLine10100`.
   - `mixed-on-qc`: `scenario === 'MIXED_PROVINCE_WORK'`, `cppQppOverpayment > 0`, `eiOverpayment > 0`, Line 43800 cap strictly `<= 45%` of ON T4 Box 22 only (excludes QC RL-1 Box E).
3. **`slipsAndOptimizer.test.ts`**:
   - T5 eligible dividends grossed up by `1.38`, non-eligible by `1.15`; Fed, ON, and QC DTC applied accurately.
   - T5008 capital gains use `50%` inclusion rate across all years 2023–2026.
   - RRSP/FHSA contributions strictly reduce net tax payable.
   - `optimizeHousehold` on `qc-retired-couple` strictly lowers combined household tax (`savings > 0`).
   - All 5 presets compute cleanly across all 4 years (`2023`, `2024`, `2025`, `2026`) with zero `NaN` values and finite positive tax totals.

### 10.2 Final Verification Commands (Homeserver)
```bash
npm run typecheck    # Must exit 0 with zero TypeScript errors
npm test             # Must pass 100% of Vitest specs
npm run build        # Must succeed cleanly and emit dist/
git status           # Confirm clean working tree after committing
```
To serve on your LAN from the homeserver:
```bash
npm run preview      # Serves dist/ on http://<homeserver-ip>:4173
```
*(Or point Nginx/Caddy at `cantax-studio/dist/` as a static site — no Node process required in production.)*
