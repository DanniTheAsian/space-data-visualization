#!/usr/bin/env node
// Builds the compact `public/data/sighting-context/settlement3-by-id.json`
// lookup consumed by SettlementChart.jsx, from the per-year three-category GHS-SMOD
// settlement files (scripts/build-settlement-3tier.py), joined strictly by observation id against
// whatever is actually in the live map dataset -- NOT every id present in the
// settlement files (see src/lib/settlementStats.js's buildSettlementLookup
// docstring: a prior investigation found 11,949 settlement-file ids that did
// not belong to the currently integrated dataset at all).
//
// Reproducible: re-reads the live `uap_clean.json` every run, so it stays
// correct across any future dataset expansion with no hardcoded id count.
// No scientific methodology is touched here -- this only repackages the
// already-computed classification into a smaller, id-keyed shape.
//
// Usage:
//   node scripts/build-settlement-lookup.js
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildSettlementLookup } from '../src/lib/settlementStats.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MAP_PATH = path.join(ROOT, 'public', 'processed_data', 'uap_clean.json');
const SETTLEMENT_DIR = path.join(ROOT, 'public', 'data', 'sighting-context', 'settlement3');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'sighting-context', 'settlement3-by-id.json');

function main() {
  const sightings = JSON.parse(readFileSync(MAP_PATH, 'utf-8'));
  const integratedIds = new Set(sightings.map((s) => String(s.id)));
  console.log(`Integrated dataset: ${sightings.length.toLocaleString('en-US')} records, ${integratedIds.size.toLocaleString('en-US')} unique ids`);

  const settlementById = new Map();
  const files = readdirSync(SETTLEMENT_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  for (const file of files) {
    const data = JSON.parse(readFileSync(path.join(SETTLEMENT_DIR, file), 'utf-8'));
    for (const [id, rec] of Object.entries(data.byId ?? {})) {
      settlementById.set(id, rec);
    }
  }
  console.log(`Settlement classification files: ${files.length} year files, ${settlementById.size.toLocaleString('en-US')} unique ids total`);

  const onlyInSettlement = [...settlementById.keys()].filter((id) => !integratedIds.has(id)).length;
  console.log(`  of which NOT part of the integrated dataset (excluded): ${onlyInSettlement.toLocaleString('en-US')}`);

  const lookup = buildSettlementLookup(integratedIds, settlementById);

  const counts = { classified: 0, unknown_pre_1975: 0, water: 0, noRecordAtAll: 0 };
  for (const id of integratedIds) {
    const tier = lookup[id];
    if (tier === undefined) counts.noRecordAtAll += 1;
    else if (tier === 'unknown_pre_1975') counts.unknown_pre_1975 += 1;
    else if (tier === 'water') counts.water += 1;
    else counts.classified += 1;
  }

  writeFileSync(OUT_PATH, JSON.stringify(lookup), 'utf-8');

  console.log();
  console.log('=== Reconciliation (restricted to the integrated dataset) ===');
  console.log(`  classified (one of the 3 displayed categories or water): ${counts.classified + counts.water}`);
  console.log(`    of which water: ${counts.water}`);
  console.log(`  unknown_pre_1975: ${counts.unknown_pre_1975}`);
  console.log(`  no settlement record at all: ${counts.noRecordAtAll}`);
  const sum = counts.classified + counts.water + counts.unknown_pre_1975 + counts.noRecordAtAll;
  console.log(`  sum check: ${sum} (should equal ${integratedIds.size})`);
  console.log();
  console.log(`Wrote ${Object.keys(lookup).length.toLocaleString('en-US')} entries -> ${OUT_PATH}`);
}

main();
