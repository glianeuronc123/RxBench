import React, { useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { MEDICATIONS, REGULATORY_CITATIONS } from '../data/pharmaData';
import { MathAuditReport, runFullMathAudit } from '../utils/mathVerification';

interface RegulatorySourcesProps {
  highlightedCitationId: number | null;
  previousTabLabel?: string | null;
  onReturnToPrevious?: () => void;
}

type SourceFilter = 'all' | 'compendia' | 'federal';

export const RegulatorySources: React.FC<RegulatorySourcesProps> = ({
  highlightedCitationId,
  previousTabLabel,
  onReturnToPrevious,
}) => {
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [query, setQuery] = useState<string>('');
  const [auditReport, setAuditReport] = useState<MathAuditReport>(() =>
    runFullMathAudit(MEDICATIONS)
  );

  const filteredCitations = useMemo(() => {
    const base =
      filter === 'compendia'
        ? REGULATORY_CITATIONS.filter((c) => c.id <= 3)
        : filter === 'federal'
        ? REGULATORY_CITATIONS.filter((c) => c.id >= 4)
        : REGULATORY_CITATIONS;

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.organization.toLowerCase().includes(q) ||
        c.statutoryBasis.toLowerCase().includes(q) ||
        c.pricingScope.toLowerCase().includes(q) ||
        c.shortCode.toLowerCase().includes(q)
    );
  }, [filter, query]);

  const handleRerunAudit = () => {
    setAuditReport(runFullMathAudit(MEDICATIONS));
  };

  return (
    <section id="sources" className="py-8 bg-[#F8FAFC]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {previousTabLabel && onReturnToPrevious && (
          <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between gap-3 text-xs text-teal-950">
            <span>
              Viewing citation reference
              {highlightedCitationId ? ` [${highlightedCitationId}]` : ''}.
            </span>
            <button
              type="button"
              onClick={onReturnToPrevious}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-teal-900 bg-white hover:bg-teal-100 border border-teal-300 rounded cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to {previousTabLabel}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Audit Trail &amp; Transparency Registry · Statutory Authorities &amp; National Compendia
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Data Sources, Regulatory Citations &amp; Math Verification
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter sources (e.g. 340B, NADAC)..."
                aria-label="Filter regulatory citations"
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 w-56"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-white rounded-md border border-slate-200">
              {(
                [
                  { id: 'all', label: `All (${REGULATORY_CITATIONS.length})` },
                  { id: 'compendia', label: 'Compendia (3)' },
                  { id: 'federal', label: `Federal & Statutory (${REGULATORY_CITATIONS.length - 3})` },
                ] as { id: SourceFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Structured Citation Registry */}
        <div className="border border-slate-200 rounded-lg bg-white divide-y divide-slate-200 overflow-hidden">
          {filteredCitations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              <p>No regulatory sources match &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="mt-3 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            filteredCitations.map((citation) => {
              const isHighlighted = highlightedCitationId === citation.id;
              return (
                <article
                  key={citation.id}
                  id={`citation-${citation.id}`}
                  className={`p-5 transition-colors ${
                    isHighlighted ? 'bg-teal-50/80' : 'bg-white hover:bg-slate-50/60'
                  }`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-5">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs font-semibold text-teal-800 shrink-0">
                          [{citation.id}]
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {citation.title}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {citation.organization} · {citation.cadence}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                      <p>
                        <span className="font-semibold text-slate-800">Basis:</span>{' '}
                        {citation.statutoryBasis}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-800">Scope:</span>{' '}
                        {citation.pricingScope}
                      </p>
                      <p className="text-slate-500">{citation.complianceNote}</p>
                    </div>

                    <div className="lg:col-span-2 flex lg:justify-end">
                      <a
                        href={citation.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:text-teal-950 hover:underline whitespace-nowrap"
                      >
                        <span>Source Registry</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Live JavaScript Mathematical Verification Audit Table */}
        <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                JavaScript Mathematical Integrity Verification
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated client-side invariant checks validating decimal half-up rounding, unit/package parity, dispersion formulas, Base-100 indexing, OLS forecasts, budget math, and GPO/PBM/Manufacturer DCF models.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  auditReport.isHealthy ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {auditReport.isHealthy ? 'Verified' : 'Attention Required'}:{' '}
                {auditReport.passedChecks}/{auditReport.totalChecks} passed
              </span>
              <button
                type="button"
                onClick={handleRerunAudit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Re-run Checks</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-5">Calculation Domain</th>
                  <th className="py-2.5 px-4 text-right">Checks Executed</th>
                  <th className="py-2.5 px-4 text-right">Passed</th>
                  <th className="py-2.5 px-5 text-right">Verification Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {auditReport.categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-5 font-medium text-slate-900">
                      {cat.label}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {cat.checksRun}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {cat.passed}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono">
                      <span
                        className={
                          cat.failed === 0
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        {cat.failed === 0 ? 'Pass (0 errors)' : `Fail (${cat.failed})`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {auditReport.failures.length > 0 && (
            <div className="p-4 border-t border-red-200 bg-red-50 text-xs text-red-800 space-y-1">
              <p className="font-semibold">Detected Calculation Discrepancies:</p>
              {auditReport.failures.map((f, idx) => (
                <p key={idx} className="font-mono">
                  [{f.category}] {f.checkName} — actual: {f.actual}, expected: {f.expected}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Regulatory Compliance & Methodology Notice */}
        <div className="p-5 bg-white border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
          <p className="font-semibold text-slate-900 mb-1">
            Regulatory Transparency &amp; Benchmark Methodology Disclosure
          </p>
          <p>
            AWP (Average Wholesale Price) is a published compendium reference benchmark and does not represent actual wholesale transaction prices. WAC (Wholesale Acquisition Cost) is defined under Social Security Act §1927(k)(11) as the manufacturer list price to wholesalers excluding prompt-pay discounts or rebates. NADAC (National Average Drug Acquisition Cost) is derived from CMS national retail community pharmacy invoice surveys under Social Security Act §1927(f) and excludes off-invoice manufacturer rebates. AMP (Average Manufacturer Price, SSA §1927(k)(1)) and HRSA 340B Ceiling Prices (42 CFR §10.10, calculated as max($0.01, AMP minus Medicaid URA)) are statutorily confidential in raw government files and are presented here as transparent statutory-formula estimates for analytical benchmarking; live claims adjudication requires licensed weekly compendium feeds, current CMS NADAC releases, and authorized HRSA OPAIS access.
          </p>
        </div>
      </div>
    </section>
  );
};
