export type BenchmarkType = 'AWP' | 'WAC' | 'NADAC' | 'AMP' | '340B';

export const COMMERCIAL_BENCHMARKS: readonly BenchmarkType[] = ['AWP', 'WAC', 'NADAC'];
export const ALL_BENCHMARKS: readonly BenchmarkType[] = ['AWP', 'WAC', 'NADAC', 'AMP', '340B'];

export type ForecastScenarioId = 'baseline' | 'competitive_erosion' | 'inflation_pressure';

export interface WholesaleDatasetRecord {
  id: string;
  sourceName: string;
  publisher: string;
  citationId: number;
  isFederalAmp340b?: boolean;
  awpUnit: number | null;
  wacUnit: number | null;
  nadacUnit: number | null;
  ampUnit: number | null;
  price340bUnit: number | null;
  federalCeilingUnit: number | null;
  effectiveDate: string;
  updateCadence: string;
  methodologyNote: string;
}

export interface HistoricalPricePoint {
  month: string; // e.g. "Jan 25"
  isoDate: string; // "2025-01"
  awp: number;
  wac: number;
  nadac: number;
  amp: number;
  price340b: number;
  eventNote?: string;
}

export interface ForecastScenarioConfig {
  id: ForecastScenarioId;
  label: string;
  shortDesc: string;
  annualAwpDriftDelta: number; // additive annual percentage point shift
  annualWacDriftDelta: number;
  annualNadacDriftDelta: number;
  annualAmpDriftDelta: number;
  annual340bDriftDelta: number;
  volatilityMultiplier: number;
  regulatoryCitationId: number;
}

export interface MedicationBenchmark {
  id: string;
  brandName: string;
  genericName: string;
  strengthForm: string;
  ndc11: string;
  manufacturer: string;
  therapeuticClass: string;
  marketTier: 'Single-Source Brand' | 'Brand-Only Specialty Biologic' | 'Multi-Source Generic';
  selectionRationale: string;
  unitLabel: string;
  packageSize: number;
  packageDescription: string;
  typicalSupplyDays: number;
  defaultAnnualRxVolume: number;
  precisionDecimals: number;
  baseAwp: number;
  baseWac: number;
  baseNadac: number;
  baseAmp: number;
  statutoryUraUnit: number;
  base340b: number;
  isPennyPriced340b: boolean;
  publicDataNote: string;
  typicalContractPreset: {
    benchmark: BenchmarkType;
    adjustmentPct: number;
    dispensingFee: number;
    label: string;
  };
  clinicalPricingSummary: string;
  stakeholderDefaults: {
    gpo: {
      basis: 'WAC' | 'NADAC';
      invoiceDiscountPct: number;
      complianceRebatePct: number;
      promptPayPct: number;
      monthlyFeeUsd: number;
      minCompliancePct: number;
    };
    pbm: {
      benchmark: BenchmarkType;
      adjustmentPct: number;
      dispensingFee: number;
      gerBerClawbackPct: number;
      costToDispense: number;
    };
    manufacturer: {
      unitCogs: number;
      commercialRebatePct: number;
      wholesalerFeePct: number;
      commercialMixPct: number;
      stat340bMedicaidMixPct: number;
      federalMedicareMixPct: number;
      federalNetPriceUnit: number;
      upfrontCapexMillions: number;
      annualFixedSgaMillions: number;
      annualTargetUnits: number;
      annualPriceErosionPct: number;
      waccPct: number;
    };
  };
  datasets: WholesaleDatasetRecord[];
  history: HistoricalPricePoint[];
  scenarios: ForecastScenarioConfig[];
}

export interface RegulatoryCitation {
  id: number;
  shortCode: string;
  organization: string;
  title: string;
  statutoryBasis: string;
  cadence: string;
  pricingScope: string;
  referenceUrl: string;
  complianceNote: string;
}

export const REGULATORY_CITATIONS: RegulatoryCitation[] = [
  {
    id: 1,
    shortCode: 'MEDI-SPAN',
    organization: 'Wolters Kluwer Clinical Drug Information',
    title: 'Medi-Span Price Rx — National Drug Pricing Compendium',
    statutoryBasis: 'Commercial Compendium Benchmark (AWP = 1.20× WAC Post-2009 Settlement Standard)',
    cadence: 'Daily / Weekly Compendium Updates',
    pricingScope: 'AWP, WAC, Direct Price (DP), Federal Upper Limit (FUL)',
    referenceUrl: 'https://www.wolterskluwer.com/en/solutions/medi-span',
    complianceNote:
      'AWP represents a published sticker benchmark rather than an actual transaction price; payers apply negotiated discounts (typically AWP - 15% to AWP - 20% for brand retail).'
  },
  {
    id: 2,
    shortCode: 'FDB-MED',
    organization: 'First Databank (FDB)',
    title: 'FDB MedKnowledge — Wholesale Acquisition Cost & AWP Reference File',
    statutoryBasis: 'First DataBank / Medi-Span AWP Litigation Settlement (2009) & State Medicaid Compendium Recognition',
    cadence: 'Weekly Compendium Releases',
    pricingScope: 'WAC, Historical AWP, Suggested Wholesale Price (SWP), CMS FUL',
    referenceUrl: 'https://www.fdbhealth.com/solutions/medknowledge-drug-database',
    complianceNote:
      'Minor unit-level variances against Medi-Span arise from NDC package-size rounding rules and legacy generic AWP baseline retention.'
  },
  {
    id: 3,
    shortCode: 'RED-BOOK',
    organization: 'Merative (Micromedex)',
    title: 'Merative Micromedex RED BOOK Online — Pharmaceutical Pricing Database',
    statutoryBasis: 'Recognized National Compendium under Medicare Part B / Commercial PBM Contracts',
    cadence: 'Weekly Updates',
    pricingScope: 'AWP, WAC, Direct Price, Package Unit Pricing',
    referenceUrl: 'https://www.merative.com/clinical-decision-support',
    complianceNote:
      'Widely referenced by health plans, pharmacy benefit managers (PBMs), and hospital group purchasing organizations (GPOs) for contract benchmarking.'
  },
  {
    id: 4,
    shortCode: 'CMS-NADAC',
    organization: 'Centers for Medicare & Medicaid Services (CMS)',
    title: 'National Average Drug Acquisition Cost (NADAC) Retail Pharmacy Price Survey',
    statutoryBasis: 'Social Security Act §1927(f) (42 U.S.C. §1396r-8(f)) & CMS Covered Outpatient Drug Final Rule (CMS-2345-FC)',
    cadence: 'Weekly Interim Adjustments & Monthly Full Survey File',
    pricingScope: 'Actual Retail Community Pharmacy Invoice Acquisition Cost (Excludes Off-Invoice Rebates)',
    referenceUrl: 'https://data.medicaid.gov/dataset/dfa2ab14-06c2-457a-9e36-5cb6d80f8d93',
    complianceNote:
      'Public federal benchmark constructed from voluntary monthly nationwide surveys of retail community pharmacy purchase invoices conducted by Myers and Stauffer LC for CMS.'
  },
  {
    id: 5,
    shortCode: 'VA-FSS',
    organization: 'U.S. Department of Veterans Affairs (OPAL)',
    title: 'Pharmaceutical Federal Supply Schedule (FSS) & Big Four Pricing Database',
    statutoryBasis: 'Veterans Health Care Act of 1992, 38 U.S.C. §8126 (Federal Ceiling Price ≥ 24% off Non-FAMP)',
    cadence: 'Bi-Monthly / Annual Statutory Reset',
    pricingScope: 'FSS Contract Price, Big Four Statutory Ceiling Price (VA, DoD, PHS, Coast Guard)',
    referenceUrl: 'https://www.va.gov/opal/nac/fss/pharmPrices.asp',
    complianceNote:
      'Included as a federal statutory reference ceiling to contextualize commercial AWP/WAC/NADAC spreads against statutorily discounted public-sector acquisition rates.'
  },
  {
    id: 6,
    shortCode: 'SSA-1927',
    organization: 'U.S. Congress / CMS Center for Medicaid & CHIP Services',
    title: 'Statutory Definition of Wholesale Acquisition Cost (WAC) & Medicaid Drug Rebate Program',
    statutoryBasis: 'Social Security Act §1927(k)(11) (42 U.S.C. §1396r-8(k)(11)); Deficit Reduction Act of 2005',
    cadence: 'Statutory Authority (Ongoing)',
    pricingScope: 'Manufacturer List Price to Wholesalers/Direct Purchasers Excluding Prompt-Pay or Other Discounts',
    referenceUrl: 'https://www.medicaid.gov/medicaid/prescription-drugs/medicaid-drug-rebate-program',
    complianceNote:
      'Defines WAC in federal law as the manufacturer list price for a drug or biological to wholesalers or direct purchasers in the United States, not including prompt pay or other discounts, rebates, or reductions.'
  },
  {
    id: 7,
    shortCode: 'IRA-2022',
    organization: 'Centers for Medicare & Medicaid Services (CMS)',
    title: 'Medicare Drug Price Negotiation Program & Medicare Part D/B Inflation Rebates',
    statutoryBasis: 'Inflation Reduction Act of 2022, Pub. L. 117-169 (§§11001–11003)',
    cadence: 'Annual Negotiation Cycles (Initial Price Applicability Year 2026+)',
    pricingScope: 'Maximum Fair Price (MFP) Benchmarks (e.g., Eliquis $231 / 30-day supply) & CPI-U Rebate Caps',
    referenceUrl: 'https://www.cms.gov/inflation-reduction-act-and-medicare/medicare-drug-price-negotiation',
    complianceNote:
      'Effective January 1, 2026, CMS established a Medicare Part D Maximum Fair Price (MFP) of $231.00 per 30-day supply ($3.85/tablet) for Eliquis (apixaban), while CPI-U inflation rebates constrain annual commercial WAC increases.'
  },
  {
    id: 8,
    shortCode: 'CMS-AMP',
    organization: 'Centers for Medicare & Medicaid Services (CMS)',
    title: 'Average Manufacturer Price (AMP) — Medicaid Drug Rebate Program Benchmark',
    statutoryBasis: 'Social Security Act §1927(k)(1) (42 U.S.C. §1396r-8(k)(1)) & 42 CFR §447.504',
    cadence: 'Monthly & Quarterly Manufacturer Filings to CMS',
    pricingScope: 'Average Price Paid to Manufacturers by Wholesalers for Drugs Distributed to Retail Community Pharmacies',
    referenceUrl: 'https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-C/part-447/subpart-I/section-447.504',
    complianceNote:
      'Raw manufacturer-reported AMP values are statutorily confidential under 42 U.S.C. §1396r-8(b)(3)(D); benchmarks shown are modeled estimates derived from WAC/NADAC retail distribution spreads.'
  },
  {
    id: 9,
    shortCode: 'HRSA-340B',
    organization: 'Health Resources and Services Administration (HRSA / OPAIS)',
    title: '340B Drug Pricing Program Ceiling Price & Penny Pricing Policy',
    statutoryBasis: 'Public Health Service Act §340B(a)(1) (42 U.S.C. §256b), 42 CFR §10.10 & ARPA 2021 (100% AMP Cap Removal)',
    cadence: 'Quarterly Statutory Calculation (AMP minus Prior-Quarter Medicaid URA)',
    pricingScope: '340B Covered Entity Ceiling Price: max($0.01, AMP - URA); 23.1% Brand / 13% Generic Minimum Rebate + CPI-U Penalty',
    referenceUrl: 'https://www.hrsa.gov/opa/program-requirements/340b-drug-pricing',
    complianceNote:
      'Official HRSA OPAIS 340B ceiling prices are restricted to registered covered entities. When cumulative CPI-U inflation rebates push URA ≥ AMP (as seen on legacy high-inflation biologics like Humira), HRSA enforces the $0.01 statutory Penny Pricing floor.'
  },
  {
    id: 10,
    shortCode: 'COD-GTN',
    organization: 'CMS / Myers & Stauffer & NCPA',
    title: 'Pharmacy Cost-of-Dispensing (COD) Surveys & Gross-to-Net (GTN) Channel Accounting',
    statutoryBasis: '42 CFR §447.518 (Professional Dispensing Fee Standards) & SEC Form 10-K Manufacturer Gross-to-Net Disclosures',
    cadence: 'Annual / State Biennial Surveys',
    pricingScope: 'Retail Pharmacy Cost to Dispense ($10–$14/Rx), Wholesaler PVA Rebates, PBM Effective Rate True-Ups (GER/BER), & Manufacturer GTN Waterfall',
    referenceUrl: 'https://www.medicaid.gov/medicaid/prescription-drugs/pharmacy-pricing',
    complianceNote:
      'State Medicaid cost-of-dispensing studies conducted by Myers & Stauffer typically document $10.50–$13.50 per retail prescription. Manufacturer go/no-go DCF inputs represent configurable illustrative unit-economics assumptions anchored to public WAC, 340B, and federal ceiling benchmarks.'
  }
];

export const MEDICATIONS: MedicationBenchmark[] = [
  {
    id: 'eliquis-5mg',
    brandName: 'Eliquis',
    genericName: 'Apixaban',
    strengthForm: '5 mg Oral Tablet',
    ndc11: '00003-0894-21',
    manufacturer: 'Bristol-Myers Squibb / Pfizer',
    therapeuticClass: 'Direct Factor Xa Inhibitor (Anticoagulant)',
    marketTier: 'Single-Source Brand',
    selectionRationale:
      'Demonstrates single-source brand pricing where list AWP/WAC track tightly while 2026 IRA Medicare MFP and 340B statutory discounts create steep federal-to-commercial spreads.',
    unitLabel: 'tablet',
    packageSize: 60,
    packageDescription: '60-tablet bottle (30-day supply at BID dosing)',
    typicalSupplyDays: 30,
    defaultAnnualRxVolume: 4800,
    precisionDecimals: 2,
    baseAwp: 12.12,
    baseWac: 10.10,
    baseNadac: 9.68,
    baseAmp: 9.75,
    statutoryUraUnit: 6.32,
    base340b: 3.43,
    isPennyPriced340b: false,
    publicDataNote:
      'Verified against 2025–2026 BMS WAC ($606.00/60 tabs = $10.10/tab), 1.20× AWP ($12.12/tab), CMS NADAC (~$9.68/tab), 2026 Medicare Part D MFP ($231.00/30-day = $3.85/tab), and modeled statutory AMP ($9.75/tab) minus URA ($6.32/tab) = $3.43/tab 340B ceiling.',
    typicalContractPreset: {
      benchmark: 'AWP',
      adjustmentPct: -18,
      dispensingFee: 1.75,
      label: 'Commercial Retail Brand (AWP - 18%)'
    },
    clinicalPricingSummary:
      'High-volume single-source oral anticoagulant carrying a public 2025–2026 WAC of $606.00 per 60-tablet bottle ($10.10/tab) and 1.20× compendium AWP ($12.12/tab). Statutory 340B ceiling modeling (AMP $9.75 minus 23.1% base + CPI-U URA $6.32 = $3.43/tab) sits below the $3.85/tab 2026 CMS Medicare MFP.',
    stakeholderDefaults: {
      gpo: {
        basis: 'WAC',
        invoiceDiscountPct: -4.5,
        complianceRebatePct: 1.5,
        promptPayPct: 1.5,
        monthlyFeeUsd: 350,
        minCompliancePct: 85,
      },
      pbm: {
        benchmark: 'AWP',
        adjustmentPct: -18,
        dispensingFee: 1.75,
        gerBerClawbackPct: 1.5,
        costToDispense: 12.5,
      },
      manufacturer: {
        unitCogs: 0.42,
        commercialRebatePct: 38,
        wholesalerFeePct: 5,
        commercialMixPct: 48,
        stat340bMedicaidMixPct: 18,
        federalMedicareMixPct: 34,
        federalNetPriceUnit: 3.85,
        upfrontCapexMillions: 320,
        annualFixedSgaMillions: 95,
        annualTargetUnits: 90_000_000,
        annualPriceErosionPct: 4.0,
        waccPct: 10.0,
      },
    },
    datasets: [
      {
        id: 'medispan',
        sourceName: 'Medi-Span Price Rx',
        publisher: 'Wolters Kluwer',
        citationId: 1,
        awpUnit: 12.12,
        wacUnit: 10.10,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-15',
        updateCadence: 'Weekly',
        methodologyNote: 'Standard 1.20× WAC markup; 60-tablet bottle list ($727.20 AWP / $606.00 WAC).'
      },
      {
        id: 'fdb',
        sourceName: 'FDB MedKnowledge',
        publisher: 'First Databank',
        citationId: 2,
        awpUnit: 12.15,
        wacUnit: 10.10,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-18',
        updateCadence: 'Weekly',
        methodologyNote: 'Package-level AWP rounding ($729.00 / 60); identical manufacturer WAC ($10.10).'
      },
      {
        id: 'redbook',
        sourceName: 'Micromedex Red Book',
        publisher: 'Merative',
        citationId: 3,
        awpUnit: 12.10,
        wacUnit: 10.09,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-12',
        updateCadence: 'Weekly',
        methodologyNote: 'Direct wholesale unit reference; -$0.02 AWP variance vs Medi-Span.'
      },
      {
        id: 'cms-nadac',
        sourceName: 'CMS Medicaid NADAC',
        publisher: 'CMS / Myers & Stauffer',
        citationId: 4,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: 9.68,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-20',
        updateCadence: 'Weekly Survey',
        methodologyNote: 'National retail pharmacy invoice mean (~4.16% below WAC due to prompt-pay terms).'
      },
      {
        id: 'cms-amp',
        sourceName: 'CMS Statutory AMP (Est.)',
        publisher: 'CMS MDRP Benchmark',
        citationId: 8,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: 9.75,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'Modeled retail-channel AMP ($585.00 / 60 tabs; ~96.5% of WAC after wholesaler fees).'
      },
      {
        id: 'hrsa-340b',
        sourceName: 'HRSA 340B Ceiling (Est.)',
        publisher: 'HRSA OPAIS Formula',
        citationId: 9,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: 3.43,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'AMP ($9.75) minus statutory brand URA ($6.32 incl. 23.1% base + CPI-U penalty) = $3.43/tab.'
      },
      {
        id: 'cms-mfp',
        sourceName: 'CMS IRA Medicare MFP',
        publisher: 'CMS Medicare Part D',
        citationId: 7,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: 3.85,
        effectiveDate: '2026-01-01',
        updateCadence: 'Statutory Annual (IPAY 2026)',
        methodologyNote: 'Negotiated Medicare Maximum Fair Price ($231.00 / 60-tab 30-day supply); 61.9% below WAC.'
      }
    ],
    history: [
      { month: 'Jan 25', isoDate: '2025-01', awp: 11.88, wac: 9.90, nadac: 9.51, amp: 9.55, price340b: 3.62, eventNote: 'Early 2025 WAC $594/mo ($9.90/tab); CMS NADAC ~$9.51/tab; Q1 340B ~$3.62/tab' },
      { month: 'Feb 25', isoDate: '2025-02', awp: 11.88, wac: 9.90, nadac: 9.50, amp: 9.55, price340b: 3.62 },
      { month: 'Mar 25', isoDate: '2025-03', awp: 11.88, wac: 9.90, nadac: 9.52, amp: 9.55, price340b: 3.62 },
      { month: 'Apr 25', isoDate: '2025-04', awp: 11.88, wac: 9.90, nadac: 9.49, amp: 9.55, price340b: 3.58 },
      { month: 'May 25', isoDate: '2025-05', awp: 11.88, wac: 9.90, nadac: 9.51, amp: 9.55, price340b: 3.58 },
      { month: 'Jun 25', isoDate: '2025-06', awp: 11.88, wac: 9.90, nadac: 9.53, amp: 9.55, price340b: 3.58 },
      { month: 'Jul 25', isoDate: '2025-07', awp: 12.12, wac: 10.10, nadac: 9.69, amp: 9.75, price340b: 3.54, eventNote: 'Mid-2025 WAC adjusted to $606.00 / 60-tab bottle ($10.10/tab); AMP rises to $9.75' },
      { month: 'Aug 25', isoDate: '2025-08', awp: 12.12, wac: 10.10, nadac: 9.70, amp: 9.75, price340b: 3.54 },
      { month: 'Sep 25', isoDate: '2025-09', awp: 12.12, wac: 10.10, nadac: 9.68, amp: 9.75, price340b: 3.54 },
      { month: 'Oct 25', isoDate: '2025-10', awp: 12.12, wac: 10.10, nadac: 9.71, amp: 9.75, price340b: 3.46, eventNote: 'Q4 340B ceiling reflects prior-quarter CPI-U inflation rebate step-up ($3.46/tab)' },
      { month: 'Nov 25', isoDate: '2025-11', awp: 12.12, wac: 10.10, nadac: 9.69, amp: 9.75, price340b: 3.46 },
      { month: 'Dec 25', isoDate: '2025-12', awp: 12.12, wac: 10.10, nadac: 9.72, amp: 9.75, price340b: 3.46 },
      { month: 'Jan 26', isoDate: '2026-01', awp: 12.12, wac: 10.10, nadac: 9.67, amp: 9.75, price340b: 3.45, eventNote: 'CMS IRA MFP ($231/mo) effective Jan 1, 2026; commercial WAC held flat at $606' },
      { month: 'Feb 26', isoDate: '2026-02', awp: 12.12, wac: 10.10, nadac: 9.69, amp: 9.75, price340b: 3.45 },
      { month: 'Mar 26', isoDate: '2026-03', awp: 12.12, wac: 10.10, nadac: 9.68, amp: 9.75, price340b: 3.45 },
      { month: 'Apr 26', isoDate: '2026-04', awp: 12.12, wac: 10.10, nadac: 9.70, amp: 9.75, price340b: 3.44 },
      { month: 'May 26', isoDate: '2026-05', awp: 12.12, wac: 10.10, nadac: 9.66, amp: 9.75, price340b: 3.44 },
      { month: 'Jun 26', isoDate: '2026-06', awp: 12.12, wac: 10.10, nadac: 9.68, amp: 9.75, price340b: 3.44 },
      { month: 'Jul 26', isoDate: '2026-07', awp: 12.12, wac: 10.10, nadac: 9.69, amp: 9.75, price340b: 3.43 },
      { month: 'Aug 26', isoDate: '2026-08', awp: 12.12, wac: 10.10, nadac: 9.67, amp: 9.75, price340b: 3.43 },
      { month: 'Sep 26', isoDate: '2026-09', awp: 12.12, wac: 10.10, nadac: 9.66, amp: 9.75, price340b: 3.43 },
      { month: 'Oct 26', isoDate: '2026-10', awp: 12.12, wac: 10.10, nadac: 9.69, amp: 9.75, price340b: 3.43 },
      { month: 'Nov 26', isoDate: '2026-11', awp: 12.12, wac: 10.10, nadac: 9.68, amp: 9.75, price340b: 3.43 },
      { month: 'Dec 26', isoDate: '2026-12', awp: 12.12, wac: 10.10, nadac: 9.68, amp: 9.75, price340b: 3.43 }
    ],
    scenarios: [
      {
        id: 'baseline',
        label: 'Baseline OLS Trend',
        shortDesc: 'Continues observed 24-month commercial WAC/NADAC/AMP and quarterly 340B URA trajectory.',
        annualAwpDriftDelta: 0,
        annualWacDriftDelta: 0,
        annualNadacDriftDelta: 0,
        annualAmpDriftDelta: 0,
        annual340bDriftDelta: 0,
        volatilityMultiplier: 1.0,
        regulatoryCitationId: 4
      },
      {
        id: 'competitive_erosion',
        label: 'IRA MFP Commercial Spillover',
        shortDesc: 'Models commercial net/AMP compression (-12% NADAC / -6% WAC & AMP) referencing the $231/mo MFP.',
        annualAwpDriftDelta: -6.0,
        annualWacDriftDelta: -6.0,
        annualNadacDriftDelta: -12.0,
        annualAmpDriftDelta: -6.5,
        annual340bDriftDelta: -8.0,
        volatilityMultiplier: 1.35,
        regulatoryCitationId: 7
      },
      {
        id: 'inflation_pressure',
        label: 'Pre-LOE List Adjustment',
        shortDesc: 'Models CPI-U bounded list increase (+3.8% WAC/AMP) which deepens 340B inflation penalty (-5% 340B).',
        annualAwpDriftDelta: 3.8,
        annualWacDriftDelta: 3.8,
        annualNadacDriftDelta: 3.2,
        annualAmpDriftDelta: 3.6,
        annual340bDriftDelta: -5.0,
        volatilityMultiplier: 1.25,
        regulatoryCitationId: 9
      }
    ]
  },
  {
    id: 'humira-40mg',
    brandName: 'Humira',
    genericName: 'Adalimumab (Citrate-Free)',
    strengthForm: '40 mg/0.4 mL Prefilled Pen',
    ndc11: '00074-0554-02',
    manufacturer: 'AbbVie Inc.',
    therapeuticClass: 'TNF-Alpha Antagonist (Specialty Biologic)',
    marketTier: 'Brand-Only Specialty Biologic',
    selectionRationale:
      'Demonstrates a brand-only reference biologic holding high list WAC against biosimilars, driving deep commercial PBM rebates and triggering the $0.01 HRSA 340B penny pricing floor.',
    unitLabel: 'pen',
    packageSize: 2,
    packageDescription: '2-pen carton (28-day maintenance supply)',
    typicalSupplyDays: 28,
    defaultAnnualRxVolume: 640,
    precisionDecimals: 2,
    baseAwp: 4153.57,
    baseWac: 3461.31,
    baseNadac: 3367.18,
    baseAmp: 3392.08,
    statutoryUraUnit: 3580.00,
    base340b: 0.01,
    isPennyPriced340b: true,
    publicDataNote:
      'Verified against AbbVie 2024–2026 WAC ($6,922.62/carton = $3,461.31/pen), 1.20× AWP ($4,153.57/pen), CMS NADAC ($3,367.18/pen), modeled AMP ($3,392.08/pen), and HRSA $0.01/pen 340B Penny Pricing floor following post-ARPA 100% AMP cap removal.',
    typicalContractPreset: {
      benchmark: 'AWP',
      adjustmentPct: -19,
      dispensingFee: 0.0,
      label: 'Specialty Pharmacy Network (AWP - 19%)'
    },
    clinicalPricingSummary:
      'Reference specialty biologic with an official AbbVie WAC held flat at $6,922.62 per 2-pen carton ($3,461.31/pen) and CMS NADAC at $3,367.18/pen. Because decades of cumulative CPI-U inflation rebates push statutory Medicaid URA above AMP, HRSA 42 CFR §10.10 enforces the $0.01/pen 340B Penny Pricing floor.',
    stakeholderDefaults: {
      gpo: {
        basis: 'WAC',
        invoiceDiscountPct: -3.2,
        complianceRebatePct: 1.0,
        promptPayPct: 1.25,
        monthlyFeeUsd: 550,
        minCompliancePct: 80,
      },
      pbm: {
        benchmark: 'AWP',
        adjustmentPct: -19,
        dispensingFee: 0.0,
        gerBerClawbackPct: 2.0,
        costToDispense: 45.0,
      },
      manufacturer: {
        unitCogs: 185.0,
        commercialRebatePct: 58,
        wholesalerFeePct: 4.5,
        commercialMixPct: 62,
        stat340bMedicaidMixPct: 22,
        federalMedicareMixPct: 16,
        federalNetPriceUnit: 2284.5,
        upfrontCapexMillions: 185,
        annualFixedSgaMillions: 65,
        annualTargetUnits: 220_000,
        annualPriceErosionPct: 9.0,
        waccPct: 10.5,
      },
    },
    datasets: [
      {
        id: 'medispan',
        sourceName: 'Medi-Span Price Rx',
        publisher: 'Wolters Kluwer',
        citationId: 1,
        awpUnit: 4153.57,
        wacUnit: 3461.31,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-15',
        updateCadence: 'Weekly',
        methodologyNote: '2-pen carton list $8,307.14 AWP / $6,922.62 official AbbVie WAC (exact 1.20× ratio).'
      },
      {
        id: 'fdb',
        sourceName: 'FDB MedKnowledge',
        publisher: 'First Databank',
        citationId: 2,
        awpUnit: 4153.58,
        wacUnit: 3461.31,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-18',
        updateCadence: 'Weekly',
        methodologyNote: 'Matches AbbVie WAC ($6,922.62/carton); $0.01/pen AWP rounding differential.'
      },
      {
        id: 'redbook',
        sourceName: 'Micromedex Red Book',
        publisher: 'Merative',
        citationId: 3,
        awpUnit: 4150.10,
        wacUnit: 3458.42,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-10',
        updateCadence: 'Weekly',
        methodologyNote: 'Minor compendium unit variance (-0.08% vs Medi-Span).'
      },
      {
        id: 'cms-nadac',
        sourceName: 'CMS Medicaid NADAC',
        publisher: 'CMS / Myers & Stauffer',
        citationId: 4,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: 3367.18,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-20',
        updateCadence: 'Weekly Survey',
        methodologyNote: 'Verified CMS NADAC benchmark ($6,734.36/carton); 2.72% below WAC, excluding PBM rebates.'
      },
      {
        id: 'cms-amp',
        sourceName: 'CMS Statutory AMP (Est.)',
        publisher: 'CMS MDRP Benchmark',
        citationId: 8,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: 3392.08,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'Modeled retail/specialty AMP ($6,784.16/carton; ~98.0% of WAC).'
      },
      {
        id: 'hrsa-340b',
        sourceName: 'HRSA 340B Penny Price',
        publisher: 'HRSA OPAIS Formula',
        citationId: 9,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: 0.01,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'URA ($3,580.00) ≥ AMP ($3,392.08) under post-ARPA CPI-U penalty → HRSA $0.01 Penny Pricing floor.'
      },
      {
        id: 'va-fss',
        sourceName: 'VA Federal Supply Schedule',
        publisher: 'U.S. Dept. of Veterans Affairs',
        citationId: 5,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: 2284.50,
        effectiveDate: '2026-10-01',
        updateCadence: 'Annual / Statutory',
        methodologyNote: 'Big Four federal statutory ceiling (38 U.S.C. §8126); 34.0% below commercial WAC.'
      }
    ],
    history: [
      { month: 'Jan 25', isoDate: '2025-01', awp: 4153.57, wac: 3461.31, nadac: 3379.40, amp: 3392.08, price340b: 0.01, eventNote: 'AbbVie holds 2025 WAC flat ($6,922.62/carton); 340B remains at $0.01 HRSA Penny Pricing' },
      { month: 'Feb 25', isoDate: '2025-02', awp: 4153.57, wac: 3461.31, nadac: 3378.10, amp: 3392.08, price340b: 0.01 },
      { month: 'Mar 25', isoDate: '2025-03', awp: 4153.57, wac: 3461.31, nadac: 3380.25, amp: 3392.08, price340b: 0.01 },
      { month: 'Apr 25', isoDate: '2025-04', awp: 4153.57, wac: 3461.31, nadac: 3376.80, amp: 3392.08, price340b: 0.01 },
      { month: 'May 25', isoDate: '2025-05', awp: 4153.57, wac: 3461.31, nadac: 3375.60, amp: 3392.08, price340b: 0.01 },
      { month: 'Jun 25', isoDate: '2025-06', awp: 4153.57, wac: 3461.31, nadac: 3374.90, amp: 3392.08, price340b: 0.01 },
      { month: 'Jul 25', isoDate: '2025-07', awp: 4153.57, wac: 3461.31, nadac: 3375.40, amp: 3392.08, price340b: 0.01 },
      { month: 'Aug 25', isoDate: '2025-08', awp: 4153.57, wac: 3461.31, nadac: 3373.20, amp: 3392.08, price340b: 0.01 },
      { month: 'Sep 25', isoDate: '2025-09', awp: 4153.57, wac: 3461.31, nadac: 3372.80, amp: 3392.08, price340b: 0.01 },
      { month: 'Oct 25', isoDate: '2025-10', awp: 4153.57, wac: 3461.31, nadac: 3371.90, amp: 3392.08, price340b: 0.01 },
      { month: 'Nov 25', isoDate: '2025-11', awp: 4153.57, wac: 3461.31, nadac: 3371.40, amp: 3392.08, price340b: 0.01 },
      { month: 'Dec 25', isoDate: '2025-12', awp: 4153.57, wac: 3461.31, nadac: 3372.10, amp: 3392.08, price340b: 0.01 },
      { month: 'Jan 26', isoDate: '2026-01', awp: 4153.57, wac: 3461.31, nadac: 3370.40, amp: 3392.08, price340b: 0.01, eventNote: 'Major commercial PBMs expand formulary exclusions favoring low-WAC biosimilars' },
      { month: 'Feb 26', isoDate: '2026-02', awp: 4153.57, wac: 3461.31, nadac: 3369.80, amp: 3392.08, price340b: 0.01 },
      { month: 'Mar 26', isoDate: '2026-03', awp: 4153.57, wac: 3461.31, nadac: 3370.15, amp: 3392.08, price340b: 0.01 },
      { month: 'Apr 26', isoDate: '2026-04', awp: 4153.57, wac: 3461.31, nadac: 3368.90, amp: 3392.08, price340b: 0.01 },
      { month: 'May 26', isoDate: '2026-05', awp: 4153.57, wac: 3461.31, nadac: 3369.20, amp: 3392.08, price340b: 0.01 },
      { month: 'Jun 26', isoDate: '2026-06', awp: 4153.57, wac: 3461.31, nadac: 3368.45, amp: 3392.08, price340b: 0.01, eventNote: 'myAbbVie Assist phases down new brand Humira enrollments mid-2026' },
      { month: 'Jul 26', isoDate: '2026-07', awp: 4153.57, wac: 3461.31, nadac: 3368.70, amp: 3392.08, price340b: 0.01 },
      { month: 'Aug 26', isoDate: '2026-08', awp: 4153.57, wac: 3461.31, nadac: 3367.85, amp: 3392.08, price340b: 0.01 },
      { month: 'Sep 26', isoDate: '2026-09', awp: 4153.57, wac: 3461.31, nadac: 3368.10, amp: 3392.08, price340b: 0.01 },
      { month: 'Oct 26', isoDate: '2026-10', awp: 4153.57, wac: 3461.31, nadac: 3367.50, amp: 3392.08, price340b: 0.01 },
      { month: 'Nov 26', isoDate: '2026-11', awp: 4153.57, wac: 3461.31, nadac: 3367.18, amp: 3392.08, price340b: 0.01 },
      { month: 'Dec 26', isoDate: '2026-12', awp: 4153.57, wac: 3461.31, nadac: 3367.18, amp: 3392.08, price340b: 0.01 }
    ],
    scenarios: [
      {
        id: 'baseline',
        label: 'Baseline OLS Trend',
        shortDesc: 'Flat list WAC/AWP/AMP ($6,922.62/carton WAC) with 340B anchored at $0.01 HRSA Penny Pricing.',
        annualAwpDriftDelta: 0,
        annualWacDriftDelta: 0,
        annualNadacDriftDelta: 0,
        annualAmpDriftDelta: 0,
        annual340bDriftDelta: 0,
        volatilityMultiplier: 1.0,
        regulatoryCitationId: 9
      },
      {
        id: 'competitive_erosion',
        label: 'Biosimilar Parity Reset',
        shortDesc: 'Models list/AMP compression (-14% WAC & AMP / -18% NADAC) matching low-WAC biosimilars.',
        annualAwpDriftDelta: -14.0,
        annualWacDriftDelta: -14.0,
        annualNadacDriftDelta: -18.0,
        annualAmpDriftDelta: -14.0,
        annual340bDriftDelta: 0,
        volatilityMultiplier: 1.6,
        regulatoryCitationId: 5
      },
      {
        id: 'inflation_pressure',
        label: 'Specialty CPI Adjustment',
        shortDesc: 'Models +3.0% specialty biologic CPI-U list/AMP adjustment while 340B remains pinned at $0.01 floor.',
        annualAwpDriftDelta: 3.0,
        annualWacDriftDelta: 3.0,
        annualNadacDriftDelta: 2.6,
        annualAmpDriftDelta: 3.0,
        annual340bDriftDelta: 0,
        volatilityMultiplier: 1.15,
        regulatoryCitationId: 7
      }
    ]
  },
  {
    id: 'atorvastatin-20mg',
    brandName: 'Atorvastatin Calcium',
    genericName: 'Atorvastatin Calcium (Generic Lipitor)',
    strengthForm: '20 mg Oral Tablet',
    ndc11: '00378-3951-77',
    manufacturer: 'Viatris / Multi-Source Generic',
    therapeuticClass: 'HMG-CoA Reductase Inhibitor (Statin)',
    marketTier: 'Multi-Source Generic',
    selectionRationale:
      'Demonstrates multi-source generic competition where legacy published AWP stays elevated while actual retail NADAC, AMP, and 13% generic 340B compress to pennies per tablet.',
    unitLabel: 'tablet',
    packageSize: 90,
    packageDescription: '90-tablet bottle (90-day maintenance fill)',
    typicalSupplyDays: 90,
    defaultAnnualRxVolume: 28500,
    precisionDecimals: 4,
    baseAwp: 2.48,
    baseWac: 0.145,
    baseNadac: 0.028,
    baseAmp: 0.031,
    statutoryUraUnit: 0.0040,
    base340b: 0.027,
    isPennyPriced340b: false,
    publicDataNote:
      'Verified against CMS NADAC multi-source generic range ($0.027–$0.037/tab; $0.0280/tab), generic WAC ($0.145/tab), legacy AWP ($2.48/tab), modeled generic AMP ($0.0310/tab), and statutory 13% generic 340B ceiling ($0.0310 × 0.87 = $0.0270/tab).',
    typicalContractPreset: {
      benchmark: 'NADAC',
      adjustmentPct: 5,
      dispensingFee: 10.50,
      label: 'Cost-Plus Medicaid (NADAC + 5% + Fee)'
    },
    clinicalPricingSummary:
      'High-volume multi-source generic demonstrating an 88.6× divergence between legacy published AWP ($2.48/tab) and CMS NADAC ($0.0280/tab). Under statutory non-innovator generic rules (13% URA), modeled AMP ($0.0310/tab) produces a 340B ceiling price of $0.0270/tab ($2.43 per 90-tablet bottle).',
    stakeholderDefaults: {
      gpo: {
        basis: 'NADAC',
        invoiceDiscountPct: -6.0,
        complianceRebatePct: 12.0,
        promptPayPct: 2.0,
        monthlyFeeUsd: 250,
        minCompliancePct: 88,
      },
      pbm: {
        benchmark: 'NADAC',
        adjustmentPct: 5,
        dispensingFee: 10.5,
        gerBerClawbackPct: 2.5,
        costToDispense: 12.5,
      },
      manufacturer: {
        unitCogs: 0.0165,
        commercialRebatePct: 65,
        wholesalerFeePct: 12,
        commercialMixPct: 72,
        stat340bMedicaidMixPct: 18,
        federalMedicareMixPct: 10,
        federalNetPriceUnit: 0.0225,
        upfrontCapexMillions: 14,
        annualFixedSgaMillions: 3.2,
        annualTargetUnits: 420_000_000,
        annualPriceErosionPct: 5.5,
        waccPct: 9.5,
      },
    },
    datasets: [
      {
        id: 'medispan',
        sourceName: 'Medi-Span Price Rx',
        publisher: 'Wolters Kluwer',
        citationId: 1,
        awpUnit: 2.48,
        wacUnit: 0.145,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-15',
        updateCadence: 'Weekly',
        methodologyNote: 'Legacy generic AWP remains anchored near historical pre-LOE list ($223.20 / 90-ct).'
      },
      {
        id: 'fdb',
        sourceName: 'FDB MedKnowledge',
        publisher: 'First Databank',
        citationId: 2,
        awpUnit: 2.62,
        wacUnit: 0.158,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-18',
        updateCadence: 'Weekly',
        methodologyNote: '+5.6% AWP spread across labeler NDCs; WAC reflects alternate 90-count generic pack.'
      },
      {
        id: 'redbook',
        sourceName: 'Micromedex Red Book',
        publisher: 'Merative',
        citationId: 3,
        awpUnit: 2.39,
        wacUnit: 0.136,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-12',
        updateCadence: 'Weekly',
        methodologyNote: 'Multi-source generic labeler average (-3.6% AWP variance vs Medi-Span).'
      },
      {
        id: 'cms-nadac',
        sourceName: 'CMS Medicaid NADAC',
        publisher: 'CMS / Myers & Stauffer',
        citationId: 4,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: 0.028,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-11-20',
        updateCadence: 'Weekly Survey',
        methodologyNote: 'Verified retail pharmacy invoice mean ($2.52 / 90 tabs); 98.9% below AWP and 80.7% below WAC.'
      },
      {
        id: 'cms-amp',
        sourceName: 'CMS Statutory AMP (Est.)',
        publisher: 'CMS MDRP Benchmark',
        citationId: 8,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: 0.031,
        price340bUnit: null,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'Modeled generic retail-channel AMP ($2.79 / 90 tabs), tracking close to net wholesale invoice.'
      },
      {
        id: 'hrsa-340b',
        sourceName: 'HRSA 340B Ceiling (Est.)',
        publisher: 'HRSA OPAIS Formula',
        citationId: 9,
        isFederalAmp340b: true,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: 0.027,
        federalCeilingUnit: null,
        effectiveDate: '2026-10-01',
        updateCadence: 'Quarterly Statutory',
        methodologyNote: 'Non-innovator generic statutory formula: AMP ($0.0310) minus 13% URA ($0.0040) = $0.0270/tab.'
      },
      {
        id: 'va-fss',
        sourceName: 'VA Federal Supply Schedule',
        publisher: 'U.S. Dept. of Veterans Affairs',
        citationId: 5,
        awpUnit: null,
        wacUnit: null,
        nadacUnit: null,
        ampUnit: null,
        price340bUnit: null,
        federalCeilingUnit: 0.0225,
        effectiveDate: '2026-10-01',
        updateCadence: 'Competitive Contract',
        methodologyNote: 'National VA generic bulk contract ($2.03 / 90 tabs); 19.6% below retail NADAC.'
      }
    ],
    history: [
      { month: 'Jan 25', isoDate: '2025-01', awp: 2.48, wac: 0.162, nadac: 0.0365, amp: 0.0402, price340b: 0.0350, eventNote: 'Early 2025 generic NADAC $0.0365/tab; modeled generic 340B at 87% of AMP ($0.0350)' },
      { month: 'Feb 25', isoDate: '2025-02', awp: 2.48, wac: 0.162, nadac: 0.0358, amp: 0.0394, price340b: 0.0343 },
      { month: 'Mar 25', isoDate: '2025-03', awp: 2.48, wac: 0.160, nadac: 0.0352, amp: 0.0387, price340b: 0.0337 },
      { month: 'Apr 25', isoDate: '2025-04', awp: 2.48, wac: 0.160, nadac: 0.0346, amp: 0.0381, price340b: 0.0331 },
      { month: 'May 25', isoDate: '2025-05', awp: 2.48, wac: 0.158, nadac: 0.0341, amp: 0.0375, price340b: 0.0326 },
      { month: 'Jun 25', isoDate: '2025-06', awp: 2.48, wac: 0.158, nadac: 0.0335, amp: 0.0369, price340b: 0.0321 },
      { month: 'Jul 25', isoDate: '2025-07', awp: 2.48, wac: 0.155, nadac: 0.0330, amp: 0.0363, price340b: 0.0316 },
      { month: 'Aug 25', isoDate: '2025-08', awp: 2.48, wac: 0.155, nadac: 0.0324, amp: 0.0356, price340b: 0.0310 },
      { month: 'Sep 25', isoDate: '2025-09', awp: 2.48, wac: 0.152, nadac: 0.0319, amp: 0.0351, price340b: 0.0305 },
      { month: 'Oct 25', isoDate: '2025-10', awp: 2.48, wac: 0.152, nadac: 0.0314, amp: 0.0345, price340b: 0.0300 },
      { month: 'Nov 25', isoDate: '2025-11', awp: 2.48, wac: 0.150, nadac: 0.0309, amp: 0.0340, price340b: 0.0296 },
      { month: 'Dec 25', isoDate: '2025-12', awp: 2.48, wac: 0.150, nadac: 0.0305, amp: 0.0336, price340b: 0.0292 },
      { month: 'Jan 26', isoDate: '2026-01', awp: 2.48, wac: 0.148, nadac: 0.0301, amp: 0.0332, price340b: 0.0289, eventNote: 'Expanded multi-source ANDA supply compresses NADAC near $0.03/tab & 340B below $0.029' },
      { month: 'Feb 26', isoDate: '2026-02', awp: 2.48, wac: 0.148, nadac: 0.0298, amp: 0.0329, price340b: 0.0286 },
      { month: 'Mar 26', isoDate: '2026-03', awp: 2.48, wac: 0.148, nadac: 0.0296, amp: 0.0327, price340b: 0.0284 },
      { month: 'Apr 26', isoDate: '2026-04', awp: 2.48, wac: 0.146, nadac: 0.0293, amp: 0.0324, price340b: 0.0282 },
      { month: 'May 26', isoDate: '2026-05', awp: 2.48, wac: 0.146, nadac: 0.0291, amp: 0.0322, price340b: 0.0280 },
      { month: 'Jun 26', isoDate: '2026-06', awp: 2.48, wac: 0.146, nadac: 0.0289, amp: 0.0320, price340b: 0.0278 },
      { month: 'Jul 26', isoDate: '2026-07', awp: 2.48, wac: 0.145, nadac: 0.0287, amp: 0.0317, price340b: 0.0276 },
      { month: 'Aug 26', isoDate: '2026-08', awp: 2.48, wac: 0.145, nadac: 0.0285, amp: 0.0315, price340b: 0.0274 },
      { month: 'Sep 26', isoDate: '2026-09', awp: 2.48, wac: 0.145, nadac: 0.0284, amp: 0.0314, price340b: 0.0273 },
      { month: 'Oct 26', isoDate: '2026-10', awp: 2.48, wac: 0.145, nadac: 0.0282, amp: 0.0312, price340b: 0.0271 },
      { month: 'Nov 26', isoDate: '2026-11', awp: 2.48, wac: 0.145, nadac: 0.0281, amp: 0.0311, price340b: 0.0271 },
      { month: 'Dec 26', isoDate: '2026-12', awp: 2.48, wac: 0.145, nadac: 0.0280, amp: 0.0310, price340b: 0.0270 }
    ],
    scenarios: [
      {
        id: 'baseline',
        label: 'Baseline OLS Trend',
        shortDesc: 'Continues gradual multi-source generic NADAC, AMP, and 340B deflation with static legacy AWP.',
        annualAwpDriftDelta: 0,
        annualWacDriftDelta: 0,
        annualNadacDriftDelta: 0,
        annualAmpDriftDelta: 0,
        annual340bDriftDelta: 0,
        volatilityMultiplier: 1.0,
        regulatoryCitationId: 4
      },
      {
        id: 'competitive_erosion',
        label: 'GPO Mega-Contract Floor',
        shortDesc: 'Models wholesaler generic contract deflation (-12% NADAC/AMP/340B) approaching VA FSS floor.',
        annualAwpDriftDelta: 0,
        annualWacDriftDelta: -8.0,
        annualNadacDriftDelta: -12.0,
        annualAmpDriftDelta: -12.0,
        annual340bDriftDelta: -12.0,
        volatilityMultiplier: 1.15,
        regulatoryCitationId: 5
      },
      {
        id: 'inflation_pressure',
        label: 'API Supply Tightening',
        shortDesc: 'Models active pharmaceutical ingredient disruption (+18% NADAC/AMP spike; 340B capped by CPI-U penalty).',
        annualAwpDriftDelta: 0,
        annualWacDriftDelta: 6.5,
        annualNadacDriftDelta: 18.0,
        annualAmpDriftDelta: 18.0,
        annual340bDriftDelta: 4.5,
        volatilityMultiplier: 1.8,
        regulatoryCitationId: 9
      }
    ]
  }
];

export const VARIANCE_BAND_STEPS = [-20, -15, -10, -5, 0, 5, 10, 15, 20] as const;
