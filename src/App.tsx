import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BenchmarkType,
  ForecastScenarioId,
  MEDICATIONS,
} from './data/pharmaData';
import { buildCsvReport } from './utils/pricingMath';
import { Header } from './components/Header';
import { BenchmarkSimulator } from './components/BenchmarkSimulator';
import { VarianceAnalytics } from './components/VarianceAnalytics';
import { HistoricalTrends } from './components/HistoricalTrends';
import { PredictiveForecast } from './components/PredictiveForecast';
import { DecisionLayers } from './components/DecisionLayers';
import { RegulatorySources } from './components/RegulatorySources';

export default function App() {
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

  const handleSelectCitation = useCallback((id: number) => {
    setHighlightedCitationId(id);
    const el = document.getElementById(`citation-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      const section = document.getElementById('sources');
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedCitationId(null);
    }, 3500);
  }, []);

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
      <Header onExportCsv={handleExportCsv} exportConfirmed={exportConfirmed} />

      <main className="flex-1">
        <BenchmarkSimulator
          medications={MEDICATIONS}
          selectedMed={selectedMed}
          onSelectMed={handleSelectMed}
          activeBenchmark={activeBenchmark}
          onChangeBenchmark={handleChangeBenchmark}
          includeAmp340b={includeAmp340b}
          onToggleAmp340b={handleToggleAmp340b}
          adjustmentPct={adjustmentPct}
          onChangeAdjustment={setAdjustmentPct}
          dispensingFee={dispensingFee}
          onChangeDispensingFee={setDispensingFee}
          unitScope={unitScope}
          onChangeUnitScope={setUnitScope}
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

        <RegulatorySources highlightedCitationId={highlightedCitationId} />
      </main>

      <footer className="border-t border-slate-200 bg-[#F8FAFC] py-8">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-900 mr-2">RxBench</span>
            <span>Pharmaceutical Pricing Benchmark &amp; Variance Analytics · Data references cited [1]–[10]</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#benchmarks" className="hover:text-slate-900 transition-colors">
              Benchmarks
            </a>
            <a href="#variance" className="hover:text-slate-900 transition-colors">
              Variance
            </a>
            <a href="#trends" className="hover:text-slate-900 transition-colors">
              Trends
            </a>
            <a href="#forecast" className="hover:text-slate-900 transition-colors">
              Forecast
            </a>
            <a href="#decisions" className="hover:text-slate-900 transition-colors">
              Decisions
            </a>
            <a href="#sources" className="hover:text-slate-900 transition-colors">
              Sources
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
