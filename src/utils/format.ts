import type { CrossProvinceScenario } from '../engine';

const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const cadWholeFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number, whole = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return whole ? cadWholeFormatter.format(safe) : cadFormatter.format(safe);
}

export function formatSignedCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (safe > 0) return `+${cadFormatter.format(safe)}`;
  if (safe < 0) return `-${cadFormatter.format(Math.abs(safe))}`;
  return cadFormatter.format(0);
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals)}%`;
}

export function getScenarioMeta(scenario: CrossProvinceScenario): {
  label: string;
  shortLabel: string;
  tone: 'emerald' | 'amber' | 'indigo';
  summary: string;
} {
  switch (scenario) {
    case 'QC_RESIDENT_ON_WORK':
      return {
        label: 'Quebec Resident · Out-of-Province Employment',
        shortLabel: 'Live QC · Work ON',
        tone: 'amber',
        summary:
          'File both CRA T1 & Revenu Québec TP-1. Triggers Line 43800 ↔ TP-1 Line 454 transfer, Schedule R QPIP, and CRA Line 45000 EI refund.',
      };
    case 'ON_RESIDENT_QC_WORK':
      return {
        label: 'Ontario Resident · Quebec Employment (T4 + RL-1)',
        shortLabel: 'Live ON · Work QC',
        tone: 'amber',
        summary:
          'File CRA T1 + ON428 only. RL-1 Box E credits on CRA Line 43700, QPP overpayment refunds on Line 44800, and RL-1 Box J is excluded.',
      };
    case 'MIXED_PROVINCE_WORK':
      return {
        label: 'Mixed Multi-Province Employment (ON + QC Slips)',
        shortLabel: 'Mixed ON + QC',
        tone: 'amber',
        summary:
          'Multiple provincial slips trigger Form RC381 CPP/QPP reconciliation, EI overpayment check, and strict out-of-province Line 43800 capping.',
      };
    case 'QC_RESIDENT_QC_WORK':
      return {
        label: 'Quebec Resident · Quebec Employment',
        shortLabel: 'Standard QC',
        tone: 'indigo',
        summary:
          'Standard dual-return filing with CRA T1 (16.5% Quebec abatement) and Revenu Québec TP-1.',
      };
    case 'ON_RESIDENT_ON_WORK':
    default:
      return {
        label: 'Ontario Resident · Ontario Employment',
        shortLabel: 'Standard ON',
        tone: 'emerald',
        summary:
          'Single harmonized CRA T1 General + Ontario Form ON428 filing (includes surtax, reduction, and OHP).',
      };
  }
}
