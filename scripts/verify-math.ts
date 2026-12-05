import assert from 'node:assert/strict';
import { MEDICATIONS } from '../src/data/pharmaData.ts';
import {
  applyAdjustment,
  buildCsvReport,
  calc340bCeilingFromAmpUra,
  calcPercentChange,
  computeVarianceStats,
  formatCompactCurrency,
  formatCurrency,
  formatSignedPct,
  roundHalfUp,
} from '../src/utils/pricingMath.ts';
import { runFullMathAudit } from '../src/utils/mathVerification.ts';

function runEdgeCaseUnitTests() {
  // 1. Half-up rounding edge cases (IEEE-754 traps)
  assert.equal(roundHalfUp(0.0225 * 90, 2), 2.03, '0.0225 * 90 must round half-up to 2.03');
  assert.equal(roundHalfUp(1.005, 2), 1.01, '1.005 must round half-up to 1.01');
  assert.equal(roundHalfUp(2.675, 2), 2.68, '2.675 must round half-up to 2.68');
  assert.equal(formatCurrency(0.0225 * 90, 2), '$2.03');
  assert.equal(formatCurrency(0.028, 4), '$0.0280');
  assert.equal(formatCompactCurrency(2887977.6), '$2.89M');
  assert.equal(formatSignedPct(-0.0001, 1), '0.0%');

  // 2. Statutory HRSA 340B formula & Penny Pricing checks
  assert.equal(calc340bCeilingFromAmpUra(9.75, 6.32, 2), 3.43, 'Eliquis AMP - URA = $3.43');
  assert.equal(calc340bCeilingFromAmpUra(3392.08, 3580.0, 2), 0.01, 'Humira URA >= AMP triggers $0.01 HRSA Penny Pricing');
  assert.equal(calc340bCeilingFromAmpUra(0.031, 0.004, 4), 0.027, 'Atorvastatin 13% generic URA = $0.0270');

  // 3. Adjustment bounds
  assert.equal(applyAdjustment(100, -20), 80);
  assert.equal(applyAdjustment(100, 0), 100);
  assert.equal(applyAdjustment(100, 20), 120);
  assert.equal(applyAdjustment(10, -120), 0);

  // 4. Even & odd median and sample stdDev
  const evenStats = computeVarianceStats([10, 20, 30, 40]);
  assert.equal(evenStats.mean, 25);
  assert.equal(evenStats.median, 25);
  assert.equal(evenStats.range, 30);
  assert.ok(Math.abs(evenStats.stdDev - Math.sqrt(500 / 3)) < 1e-12);

  const emptyStats = computeVarianceStats([]);
  assert.equal(emptyStats.count, 0);
  assert.equal(emptyStats.mean, 0);

  // 5. Percent change zero-division safety
  assert.equal(calcPercentChange(0, 100), 0);
  assert.equal(calcPercentChange(100, 125), 25);
  assert.equal(calcPercentChange(100, 80), -20);

  // 6. CSV report includes AMP & 340B columns when enabled
  const eliquisCsv = buildCsvReport(MEDICATIONS[0], '340B', 0, 1.75, true);
  assert.ok(eliquisCsv.includes('AMP Unit ($)'), 'CSV should include AMP column');
  assert.ok(eliquisCsv.includes('340B Unit ($)'), 'CSV should include 340B column');
  assert.ok(eliquisCsv.includes('9.75'), 'Eliquis CSV should include AMP 9.75');
  assert.ok(eliquisCsv.includes('3.43'), 'Eliquis CSV should include 340B 3.43');
}

runEdgeCaseUnitTests();
const report = runFullMathAudit(MEDICATIONS);

console.log(`RxBench Mathematical Verification Suite (${report.verifiedAtIso})`);
for (const cat of report.categories) {
  console.log(`  [${cat.failed === 0 ? 'PASS' : 'FAIL'}] ${cat.label}: ${cat.passed}/${cat.checksRun} checks`);
}
console.log(`Total: ${report.passedChecks}/${report.totalChecks} checks passed (${report.failedChecks} failed).`);

if (!report.isHealthy) {
  console.error('\nFailed mathematical checks:');
  for (const f of report.failures) {
    console.error(`  - [${f.category}] ${f.checkName}: actual=${f.actual}, expected=${f.expected}`);
  }
  process.exit(1);
}
