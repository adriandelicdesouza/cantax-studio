import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  HardDrive,
  Laptop,
  Loader2,
  Lock,
  Scale,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';

export type LegalModalTab = 'how-it-works' | 'privacy' | 'terms' | 'legal';

interface LegalPrivacyModalProps {
  openTab: LegalModalTab | null;
  onSelectTab: (tab: LegalModalTab) => void;
  onClose: () => void;
  onEraseLocalData: () => void;
}

const TABS: { id: LegalModalTab; label: string; icon: typeof ShieldCheck }[] = [
  { id: 'how-it-works', label: 'How Privacy Works', icon: ShieldCheck },
  { id: 'privacy', label: 'Privacy Policy', icon: Lock },
  { id: 'terms', label: 'Terms of Service', icon: FileText },
  { id: 'legal', label: 'Legal & Tax Notice', icon: Scale },
];

export function LegalPrivacyModal({
  openTab,
  onSelectTab,
  onClose,
  onEraseLocalData,
}: LegalPrivacyModalProps) {
  const [erasePhase, setErasePhase] = useState<
    'idle' | 'clearing-storage' | 'wiping-memory' | 'crumpling' | 'done'
  >('idle');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!openTab) {
      clearTimers();
      setErasePhase('idle');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && erasePhase === 'idle') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openTab, onClose, erasePhase]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const handleStartErase = () => {
    if (erasePhase !== 'idle') return;
    clearTimers();
    setErasePhase('clearing-storage');
    onEraseLocalData();

    const t1 = window.setTimeout(() => setErasePhase('wiping-memory'), 1400);
    const t2 = window.setTimeout(() => setErasePhase('crumpling'), 2800);
    const t3 = window.setTimeout(() => setErasePhase('done'), 5200);
    const t4 = window.setTimeout(() => setErasePhase('idle'), 7200);
    timersRef.current = [t1, t2, t3, t4];
  };

  if (!openTab) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy, Terms, and Legal Information"
      onClick={() => {
        if (erasePhase === 'idle') onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                CanTax Studio — Privacy, Terms &amp; Legal Center
              </h2>
              <p className="text-xs text-slate-500">
                Effective December 20, 2026 · 100% Client-Side Architecture
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (erasePhase === 'idle') onClose();
            }}
            disabled={erasePhase !== 'idle'}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        {erasePhase === 'idle' && (
          <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-white px-5 py-2.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = openTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content (replaced by full-box animation during erase) */}
        <div className="flex-1 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-700">
          {erasePhase !== 'idle' ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-8 text-center">
              {(erasePhase === 'clearing-storage' || erasePhase === 'wiping-memory') && (
                <div className="flex flex-col items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 shadow-xs ring-1 ring-rose-200">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                  <div className="space-y-1.5">
                    <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      {erasePhase === 'clearing-storage' ? 'Step 1 of 3' : 'Step 2 of 3'}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      {erasePhase === 'clearing-storage'
                        ? 'Clearing Browser Storage…'
                        : 'Wiping Session Memory…'}
                    </h3>
                    <p className="max-w-sm text-xs text-slate-500">
                      {erasePhase === 'clearing-storage'
                        ? 'Purging cantax_studio_v2 local storage keys and saved tax slips.'
                        : 'Zeroing out in-memory taxpayer profile, SIN, and PDF buffers.'}
                    </p>
                  </div>
                </div>
              )}

              {erasePhase === 'crumpling' && (
                <div className="flex w-full max-w-md flex-col items-center gap-5">
                  <div className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white px-8 pb-5 shadow-inner">
                    {/* Document sheet being crumpled */}
                    <svg
                      viewBox="0 0 80 96"
                      className="animate-cantax-doc-crumple absolute bottom-8 left-16 h-24 w-20 drop-shadow-sm"
                      aria-hidden="true"
                    >
                      <rect
                        x="4"
                        y="4"
                        width="72"
                        height="88"
                        rx="6"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="3"
                      />
                      <rect x="14" y="16" width="36" height="6" rx="2" fill="#f43f5e" opacity="0.7" />
                      <rect x="14" y="30" width="52" height="5" rx="2" fill="#94a3b8" />
                      <rect x="14" y="42" width="44" height="5" rx="2" fill="#94a3b8" />
                      <rect x="14" y="54" width="48" height="5" rx="2" fill="#cbd5e1" />
                      <rect x="14" y="66" width="32" height="5" rx="2" fill="#cbd5e1" />
                    </svg>

                    {/* Crumpled paper ball arcing into the bin */}
                    <svg
                      viewBox="0 0 48 48"
                      className="animate-cantax-ball-toss absolute bottom-12 left-1/2 h-11 w-11 -translate-x-1/2 drop-shadow-md"
                      aria-hidden="true"
                    >
                      <path
                        d="M24 5 L34 9 L42 18 L40 31 L31 41 L17 42 L8 33 L6 19 L14 9 Z"
                        fill="#f8fafc"
                        stroke="#64748b"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M14 14 L23 22 L33 14 M12 28 L22 25 L34 31 M22 22 L21 36"
                        fill="none"
                        stroke="#94a3b8"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>

                    {/* Stylized red trash bin on the right */}
                    <svg
                      viewBox="0 0 96 110"
                      className="animate-cantax-bin-bump ml-36 h-28 w-24 drop-shadow-sm"
                      aria-hidden="true"
                    >
                      {/* Lid (hinged on right so left opens toward incoming paper) */}
                      <g className="animate-cantax-lid-open">
                        <rect x="14" y="20" width="68" height="9" rx="4.5" fill="#be123c" />
                        <rect x="37" y="12" width="22" height="8" rx="4" fill="#e11d48" />
                      </g>
                      {/* Bin body */}
                      <path
                        d="M20 33 L76 33 L70 96 C69.5 101 66 104 61 104 L35 104 C30 104 26.5 101 26 96 Z"
                        fill="#e11d48"
                      />
                      {/* Clean vertical cutouts */}
                      <line x1="36" y1="46" x2="38" y2="90" stroke="#ffe4e6" strokeWidth="4.5" strokeLinecap="round" />
                      <line x1="48" y1="46" x2="48" y2="90" stroke="#ffe4e6" strokeWidth="4.5" strokeLinecap="round" />
                      <line x1="60" y1="46" x2="58" y2="90" stroke="#ffe4e6" strokeWidth="4.5" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="space-y-1.5">
                    <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      Step 3 of 3
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      Shredding &amp; Discarding Return Data…
                    </h3>
                    <p className="text-xs text-slate-500">
                      Crumpling temporary tax calculations and discarding from this device.
                    </p>
                  </div>
                </div>
              )}

              {erasePhase === 'done' && (
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-xs ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-emerald-950">
                      All Data Permanently Erased
                    </h3>
                    <p className="mt-1 text-xs text-emerald-700">
                      This browser now has a completely blank slate.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
          {openTab === 'how-it-works' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <h3 className="text-base font-bold text-emerald-950">
                  The Short Answer: We Literally Never Receive Your Data
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-900">
                  CanTax Studio does <strong>not</strong> have user accounts, a database, or a
                  cloud server that stores tax returns. When you open this website, your browser
                  downloads a blank tax calculator app — just like picking up a pocket calculator or
                  a blank sheet of paper. Everything you type, every PDF slip you drop in, and every
                  filled CRA or Revenu Québec PDF you generate happens{' '}
                  <strong>strictly inside your own device</strong>.
                </p>
              </div>

              {/* Simple Visual Flow */}
              <div>
                <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Where Your Information Goes (Spoiler: Nowhere)
                </h4>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <Laptop className="h-5 w-5 text-indigo-600" />
                    <div className="mt-2 text-xs font-bold text-slate-900">
                      1. Runs Inside Your Browser
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      When you drag a T4 or type your income, your own computer reads the file and
                      does the math. Nothing is uploaded over the internet.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <HardDrive className="h-5 w-5 text-emerald-600" />
                    <div className="mt-2 text-xs font-bold text-slate-900">
                      2. Saved Only on Your Device
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Auto-save uses your browser&apos;s private local storage — like a locked
                      drawer on your own desk. Nobody else opening this URL can ever see it.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <WifiOff className="h-5 w-5 text-amber-600" />
                    <div className="mt-2 text-xs font-bold text-slate-900">
                      3. Even Works Offline
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Once loaded, you could disconnect from Wi-Fi and still drop slips, run the
                      optimizer, and inspect your tax numbers with zero network activity.
                    </p>
                  </div>
                </div>
              </div>

              {/* Plain-English FAQ */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900">
                  Common Questions (In Plain English)
                </h4>

                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-xs font-bold text-slate-900">
                    Can someone else open tax.delicsouza.com and see my tax return?
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    <strong>No — never.</strong> Because nothing is sent to our server, every person
                    who opens the link on their own phone or computer starts with a completely blank
                    page. Even we (the site operators) cannot see your name, income, slips, or
                    refund.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-xs font-bold text-slate-900">
                    Wait — what if I&apos;m using a shared or public computer?
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Because your browser saves your work locally so you don&apos;t lose it if you
                    refresh the page, another person sitting at the{' '}
                    <strong>exact same computer and browser profile</strong> could see it unless you
                    clear it. On a shared device, use a Private/Incognito window or click the erase
                    button below before walking away.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-xs font-bold text-slate-900">
                    What happens when I drop a T4 PDF or download a filled CRA PDF?
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Your browser reads the text from your dropped PDF right in your computer&apos;s
                    memory. When you export a CRA PDF, your browser fetches the{' '}
                    <strong>blank</strong> official CRA form and stamps your numbers onto it locally
                    inside your browser — the filled PDF is never sent anywhere.
                  </p>
                </div>
              </div>

              {/* One-Click Wipe Device Storage */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                <div>
                  <div className="text-xs font-bold text-rose-900">
                    Using a Shared Computer?
                  </div>
                  <p className="mt-0.5 text-[11px] text-rose-800">
                    Permanently wipe all CanTax Studio data saved in this browser&apos;s local
                    storage right now.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartErase}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Erase All Data on This Device
                </button>
              </div>
            </div>
          )}

          {openTab === 'privacy' && (
            <div className="space-y-4 text-xs leading-relaxed">
              <h3 className="text-base font-bold text-slate-900">Privacy Policy</h3>
              <p className="text-slate-500">Last Updated: December 20, 2026</p>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  1. Zero Collection of Personal or Financial Information
                </h4>
                <p>
                  CanTax Studio is designed as a strictly client-side web application. We do{' '}
                  <strong>not</strong> collect, transmit, store, sell, or process any personal,
                  tax, income, slip, or identification information you enter or import into the
                  application. There are no user accounts, no cloud databases, no analytics scripts,
                  no advertising pixels, and no third-party tracking cookies.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  2. Local Browser Storage &amp; Session Isolation
                </h4>
                <p>
                  To prevent accidental loss of work on page refresh, CanTax Studio saves your
                  in-progress inputs solely in your browser&apos;s local storage (key{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                    cantax_studio_v2
                  </code>
                  ). Browser local storage is strictly sandboxed by your web browser to your device,
                  browser profile, and origin. Data is never synchronized across devices or shared
                  between visitors. You may delete this data at any time using the{' '}
                  <strong>Clear</strong> button, the{' '}
                  <strong>Erase All Data on This Device</strong> button, or your browser&apos;s site
                  data settings.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  3. Document Import &amp; PDF Generation
                </h4>
                <p>
                  Files dragged or uploaded into CanTax Studio (PDF tax slips, CSV exports, JSON
                  backups, or blank government PDF templates) are read and parsed entirely inside
                  your browser&apos;s memory using locally bundled JavaScript libraries. Generated
                  PDFs and JSON backups are created directly on your device and saved to your local
                  Downloads folder.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  4. Static Web Hosting &amp; Network Infrastructure
                </h4>
                <p>
                  When your browser initially loads the CanTax Studio application or downloads a
                  blank static CRA form template from this domain, standard web infrastructure
                  (including Cloudflare Tunnel / CDN routing and static HTTP hosting) processes
                  standard technical network requests (such as IP address, requested static file
                  path, and user-agent headers) solely to deliver the static website files securely
                  over HTTPS. None of your tax inputs, slips, or calculated results are ever
                  included in any network request.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  5. Canadian Privacy Alignment (PIPEDA &amp; Quebec Law 25)
                </h4>
                <p>
                  Because CanTax Studio operates exclusively on the user&apos;s own device and never
                  collects or retains personal information on our servers, you maintain complete,
                  exclusive custody and control over your personal tax records at all times.
                </p>
              </section>
            </div>
          )}

          {openTab === 'terms' && (
            <div className="space-y-4 text-xs leading-relaxed">
              <h3 className="text-base font-bold text-slate-900">Terms of Service</h3>
              <p className="text-slate-500">Last Updated: December 20, 2026</p>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">1. Acceptance of Terms</h4>
                <p>
                  By accessing or using CanTax Studio, you agree to these Terms of Service. If you
                  do not agree, please discontinue use of the application.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  2. Estimation &amp; Planning Tool Only (Not Tax Advice or Filing Software)
                </h4>
                <p>
                  CanTax Studio is provided strictly as an{' '}
                  <strong>educational, estimation, and tax-planning tool</strong> for Canadian
                  personal income tax (Federal CRA T1, Ontario ON428, and Revenu Québec TP-1 for
                  2023–2026). It is <strong>not</strong> CRA NETFILE-certified or Revenu Québec
                  NetFile-certified software, does not electronically submit returns to any
                  government agency, and does not constitute professional accounting, tax,
                  financial, or legal advice.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">3. User Responsibility</h4>
                <p>
                  You are solely responsible for verifying all imported slip figures, personal
                  identification details, statutory limits, deductions, credits, and exported PDF
                  entries against your official tax slips, CRA / Revenu Québec notices, and
                  certified tax filing software or a qualified CPA before filing any tax return.
                  Automated PDF text extraction is provided as a convenience and may misread
                  non-standard slip layouts.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  4. Disclaimer of Warranties (&ldquo;As-Is&rdquo;)
                </h4>
                <p>
                  CanTax Studio is provided on an <strong>&ldquo;AS IS&rdquo;</strong> and{' '}
                  <strong>&ldquo;AS AVAILABLE&rdquo;</strong> basis, without warranties of any kind,
                  whether express or implied, including but not limited to implied warranties of
                  merchantability, fitness for a particular purpose, accuracy, or completeness.
                  Tax legislation, indexation factors, and government forms may change without
                  notice.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">5. Limitation of Liability</h4>
                <p>
                  To the maximum extent permitted by applicable Canadian federal and provincial law,
                  the creators, maintainers, and host operators of CanTax Studio shall not be liable
                  for any direct, indirect, incidental, consequential, or special damages —
                  including tax penalties, interest charges, reassessment balances, or lost refunds
                  — arising from your use of or reliance upon this application or any PDFs generated
                  by it.
                </p>
              </section>
            </div>
          )}

          {openTab === 'legal' && (
            <div className="space-y-4 text-xs leading-relaxed">
              <h3 className="text-base font-bold text-slate-900">
                Legal Notice, Government Forms &amp; Tax Disclaimer
              </h3>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  1. No Government Affiliation or Endorsement
                </h4>
                <p>
                  CanTax Studio is an independent project and is <strong>not</strong> affiliated
                  with, endorsed by, sponsored by, or certified by the{' '}
                  <strong>Canada Revenue Agency (CRA)</strong>, the Government of Canada, the
                  Government of Ontario, or <strong>Revenu Québec</strong>.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  2. Official CRA Forms Reproduction Notice
                </h4>
                <p>
                  Blank CRA T1 General (<code className="font-mono">5006-R</code>,{' '}
                  <code className="font-mono">5005-R</code>), Ontario Tax (
                  <code className="font-mono">5006-C</code> / ON428), and Form{' '}
                  <code className="font-mono">RC381</code> templates bundled in CanTax Studio are
                  unmodified official public forms published by the Canada Revenue Agency on{' '}
                  <code className="font-mono">canada.ca</code> for tax years 2023–2025, reproduced
                  strictly for personal non-commercial estimation and planning convenience. Always
                  verify you are submitting the official form version required by CRA or Revenu
                  Québec for your tax year.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">
                  3. Tax Year Scope &amp; Projections (2023–2026)
                </h4>
                <p>
                  Statutory brackets, credits, and payroll ceilings for 2023–2026 reflect published
                  CRA, Ontario, and Revenu Québec parameters (including the federal lowest bracket
                  rate transition of 15.0% → 14.5% → 14.0%, 50% capital gains inclusion, CPP2/QPP2,
                  and 2026 QPP/QPIP rate updates). For tax year 2026, prior to CRA publishing the
                  official 2026 paper package, CRA PDF exports populate the latest published 2025
                  official CRA package with an explicit planning notice.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">4. Open Source Transparency</h4>
                <p>
                  The complete source code for CanTax Studio — including all tax tables, calculation
                  formulas, document parsers, and PDF generators — is publicly inspectable on GitHub
                  at{' '}
                  <a
                    href="https://github.com/adriandelicdesouza/cantax-studio"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-indigo-700 underline hover:text-indigo-900"
                  >
                    github.com/adriandelicdesouza/cantax-studio
                  </a>
                  , allowing anyone to audit the zero-backend privacy guarantee directly.
                </p>
              </section>
            </div>
          )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-[11px] text-slate-500">
            Zero servers · Zero tracking · Open source
          </span>
          <button
            type="button"
            onClick={() => {
              if (erasePhase === 'idle') onClose();
            }}
            disabled={erasePhase !== 'idle'}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
