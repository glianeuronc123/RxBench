import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BenchmarkType,
  ForecastScenarioId,
  MEDICATIONS,
} from './data/pharmaData';
import { buildCsvReport } from './utils/pricingMath';
import { Header, NAV_ITEMS, WorkspaceTabId } from './components/Header';
import { BenchmarkSimulator } from './components/BenchmarkSimulator';
import { VarianceAnalytics } from './components/VarianceAnalytics';
import { HistoricalTrends } from './components/HistoricalTrends';
import { PredictiveForecast } from './components/PredictiveForecast';
import { DecisionLayers } from './components/DecisionLayers';
import { RegulatorySources } from './components/RegulatorySources';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('benchmarks');
  const [previousTab, setPreviousTab] = useState<WorkspaceTabId | null>(null);
  const [selectedMedId, setSelectedMedId] = useState<string>(MEDICATIONS[0].id);
  const [activeBenchmark, setActiveBenchmark] = useState<BenchmarkType>('AWP');
  const [includeAmp340b, setIncludeAmp340b] = useState<boolean>(true);
  const [adjustmentPct, setAdjustmentPct] = useState<number>(-15);
  const [dispensingFee, setDispensingFee] = useState<number>(1.75);
  const [unitScope, setUnitScope] = useState<'unit' | 'package'>('unit');
  const [scenarioId, setScenarioId] = useState<ForecastScenarioId>('baseline');
  const [annualVolume, setAnnualVolume] = useState<number>(
    MEDICATIONS[0].defaultAnnualRxVolume
  );
  const [highlightedCitationId, setHighlightedCitationId] = useState<number | null>(
    null
  );
  const [exportConfirmed, setExportConfirmed] = useState<boolean>(false);

  const highlightTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);

  const selectedMed = useMemo(
    () => MEDICATIONS.find((m) => m.id === selectedMedId) ?? MEDICATIONS[0],
    [selectedMedId]
  );

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  const handleSelectTab = useCallback((nextTab: WorkspaceTabId) => {
    setActiveTab(nextTab);
    if (nextTab !== 'sources') {
      setPreviousTab(null);
    }
  }, []);

  const handleToggleAmp340b = useCallback(() => {
    setIncludeAmp340b((prev) => {
      const next = !prev;
      if (!next) {
        setActiveBenchmark((curr) =>
          curr === 'AMP' || curr === '340B' ? 'AWP' : curr
        );
      }
      return next;
    });
  }, []);

  const handleChangeBenchmark = useCallback((b: BenchmarkType) => {
    if (b === 'AMP' || b === '340B') {
      setIncludeAmp340b(true);
    }
    setActiveBenchmark(b);
  }, []);

  const handleSelectMed = useCallback((id: string) => {
    const next = MEDICATIONS.find((m) => m.id === id);
    if (!next) return;
    setSelectedMedId(next.id);
    setAnnualVolume(next.defaultAnnualRxVolume);
    setScenarioId('baseline');
  }, []);

  const handleApplyTypicalContract = useCallback(() => {
    const preset = selectedMed.typicalContractPreset;
    setActiveBenchmark(preset.benchmark);
    setAdjustmentPct(preset.adjustmentPct);
    setDispensingFee(preset.dispensingFee);
  }, [selectedMed]);

  const handleResetControls = useCallback(() => {
    setAdjustmentPct(0);
    setDispensingFee(0);
  }, []);

  const handleSelectCitation = useCallback(
    (id: number) => {
      setHighlightedCitationId(id);
      if (activeTab !== 'sources') {
        setPreviousTab(activeTab);
        setActiveTab('sources');
      }
      window.setTimeout(() => {
        const el = document.getElementById(`citation-${id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedCitationId(null);
      }, 4500);
    },
    [activeTab]
  );

  const handleReturnFromSources = useCallback(() => {
    if (previousTab) {
      setActiveTab(previousTab);
      setPreviousTab(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [previousTab]);

  const handleExportCsv = useCallback(() => {
    const csv = buildCsvReport(
      selectedMed,
      activeBenchmark,
      adjustmentPct,
      dispensingFee,
      includeAmp340b
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `rxbench-${selectedMed.id}-${activeBenchmark.toLowerCase()}-${adjustmentPct >= 0 ? 'plus' : 'minus'}${Math.abs(adjustmentPct)}pct.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setExportConfirmed(true);
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
    }
    exportTimerRef.current = window.setTimeout(() => {
      setExportConfirmed(false);
    }, 2400);
  }, [selectedMed, activeBenchmark, adjustmentPct, dispensingFee, includeAmp340b]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onExportCsv={handleExportCsv}
        exportConfirmed={exportConfirmed}
      />

      {/* Persistent Global Medication Context */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Compact Title + Global Scope Toggles */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
            <div>
              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Pharmaceutical Pricing Benchmark &amp; Decision Workbench
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Compare AWP, WAC, NADAC, AMP, and 340B pricing across national datasets, forecast trends, and model GPO, PBM, and launch economics.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleAmp340b}
                aria-pressed={includeAmp340b}
                className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  includeAmp340b
                    ? 'bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                AMP &amp; 340B: {includeAmp340b ? 'On' : 'Off'}
              </button>

              <div
                role="group"
                aria-label="Pricing scope"
                className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200"
              >
                <button
                  type="button"
                  onClick={() => setUnitScope('unit')}
                  aria-pressed={unitScope === 'unit'}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    unitScope === 'unit'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Unit
                </button>
                <button
                  type="button"
                  onClick={() => setUnitScope('package')}
                  aria-pressed={unitScope === 'package'}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    unitScope === 'package'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Package ({selectedMed.packageSize} {selectedMed.unitLabel}s)
                </button>
              </div>
            </div>
          </div>

          {/* 3-Medication Selector Strip — Illustrative Case Study Archetypes */}
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              3 Illustrative Case Examples — Selected to Contrast Distinct U.S. Drug Pricing Mechanics
            </span>
            <span className="text-xs text-slate-500">
              Single-Source Brand · Brand-Only Specialty Biologic · Multi-Source Generic
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {MEDICATIONS.map((med) => {
              const isSelected = med.id === selectedMed.id;
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => handleSelectMed(med.id)}
                  aria-pressed={isSelected}
                  className={`text-left px-4 py-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-[#F8FAFC] text-slate-900 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-base font-bold truncate">
                        {med.brandName}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        NDC {med.ndc11}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-0.5 truncate ${
                        isSelected ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {med.marketTier} · {med.genericName} {med.strengthForm}
                    </p>
                  </div>
                  <p
                    className={`text-xs leading-relaxed mt-2.5 pt-2.5 border-t ${
                      isSelected
                        ? 'border-slate-700 text-slate-200'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {med.selectionRationale}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Workspace Viewport */}
      <main className="flex-1">
        {activeTab === 'benchmarks' && (
          <>
            <BenchmarkSimulator
              selectedMed={selectedMed}
              activeBenchmark={activeBenchmark}
              onChangeBenchmark={handleChangeBenchmark}
              includeAmp340b={includeAmp340b}
              adjustmentPct={adjustmentPct}
              onChangeAdjustment={setAdjustmentPct}
              dispensingFee={dispensingFee}
              onChangeDispensingFee={setDispensingFee}
              unitScope={unitScope}
              onApplyTypicalContract={handleApplyTypicalContract}
              onResetControls={handleResetControls}
              onSelectCitation={handleSelectCitation}
            />

            <VarianceAnalytics
              selectedMed={selectedMed}
              activeBenchmark={activeBenchmark}
              includeAmp340b={includeAmp340b}
              adjustmentPct={adjustmentPct}
              onSelectAdjustment={setAdjustmentPct}
              unitScope={unitScope}
              onSelectCitation={handleSelectCitation}
            />
          </>
        )}

        {activeTab === 'trends' && (
          <HistoricalTrends
            medications={MEDICATIONS}
            selectedMed={selectedMed}
            onSelectMed={handleSelectMed}
            activeBenchmark={activeBenchmark}
            onChangeBenchmark={handleChangeBenchmark}
            includeAmp340b={includeAmp340b}
            onToggleAmp340b={handleToggleAmp340b}
            adjustmentPct={adjustmentPct}
            unitScope={unitScope}
            onSelectCitation={handleSelectCitation}
          />
        )}

        {activeTab === 'forecast' && (
          <PredictiveForecast
            selectedMed={selectedMed}
            activeBenchmark={activeBenchmark}
            includeAmp340b={includeAmp340b}
            adjustmentPct={adjustmentPct}
            dispensingFee={dispensingFee}
            unitScope={unitScope}
            scenarioId={scenarioId}
            onChangeScenario={setScenarioId}
            annualVolume={annualVolume}
            onChangeAnnualVolume={setAnnualVolume}
            onSelectCitation={handleSelectCitation}
          />
        )}

        {activeTab === 'decisions' && (
          <DecisionLayers
            selectedMed={selectedMed}
            activeBenchmark={activeBenchmark}
            includeAmp340b={includeAmp340b}
            adjustmentPct={adjustmentPct}
            dispensingFee={dispensingFee}
            annualVolume={annualVolume}
            onChangeAnnualVolume={setAnnualVolume}
            onSelectCitation={handleSelectCitation}
          />
        )}

        {activeTab === 'sources' && (
          <RegulatorySources
            highlightedCitationId={highlightedCitationId}
            previousTabLabel={
              previousTab
                ? NAV_ITEMS.find((n) => n.id === previousTab)?.tabLabel ?? null
                : null
            }
            onReturnToPrevious={handleReturnFromSources}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-900 mr-2">RxBench</span>
            <span>Pharmaceutical Pricing Benchmark &amp; Decision Analytics · Citations [1]–[10]</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  handleSelectTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                {item.navLabel}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
