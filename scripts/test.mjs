import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

// npm test                         every test file (as before)
// npm test -- --tier=fast          every file except the deep sweeps listed in tests/deep-tests.json
// npm test -- --tier=deep          only those deep sweeps
// npm test -- --shard=2/4          one of four shards, balanced by tests/test-weights.json (file -> measured ms)
// TEST_TIER and TEST_SHARD do the same from the environment. Every other argument goes to `node --test`.
// tower-seals always runs alone, in its own process, in whichever shard holds it (it times generation).

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ISOLATED = 'tests/tower-seals.test.ts';
export const TIERS = ['full', 'fast', 'deep'];
export const DEFAULT_WEIGHT_MS = 2000;
// tower-seals runs alone while the runner's other cores (node --test runs about three files at once on CI) wait.
export const ISOLATED_WEIGHT_FACTOR = 3;

export function listTestFiles(dir = root) {
  return readdirSync(resolve(dir, 'tests')).filter((name) => name.endsWith('.test.ts')).sort().map((name) => `tests/${name}`);
}

export function readTiers(dir = root) {
  const weights = JSON.parse(readFileSync(resolve(dir, 'tests/test-weights.json'), 'utf8'));
  const deep = JSON.parse(readFileSync(resolve(dir, 'tests/deep-tests.json'), 'utf8')).files;
  return { weights, deep };
}

export function parseShard(text) {
  const match = /^(\d+)\/(\d+)$/.exec(String(text));
  const index = match && Number(match[1]), total = match && Number(match[2]);
  if (!match || total < 1 || index < 1 || index > total) throw new Error(`--shard must be i/n with 1 <= i <= n, got ${text}`);
  return { index, total };
}

export function selectTier(files, deep, tier) {
  if (!TIERS.includes(tier)) throw new Error(`--tier must be one of ${TIERS.join(', ')}, got ${tier}`);
  const deepSet = new Set(deep);
  if (tier === 'full') return files.slice();
  return files.filter((file) => deepSet.has(file) === (tier === 'deep'));
}

// Greedy longest-first bin packing: heaviest file into the lightest shard (ties: lowest shard, then file name).
// Deterministic for a given file list and weight table, so every shard computes the same plan independently.
export function planShards(files, weights, total) {
  const weight = (file) => (Number.isFinite(weights[file]) && weights[file] > 0 ? weights[file] : DEFAULT_WEIGHT_MS)
    * (file === ISOLATED ? ISOLATED_WEIGHT_FACTOR : 1);
  const order = files.slice().sort((a, b) => weight(b) - weight(a) || (a < b ? -1 : a > b ? 1 : 0));
  const shards = Array.from({ length: total }, () => ({ files: [], ms: 0 }));
  for (const file of order) {
    let target = shards[0];
    for (const shard of shards) if (shard.ms < target.ms) target = shard;
    target.files.push(file);
    target.ms += weight(file);
  }
  for (const shard of shards) shard.files.sort();
  return shards;
}

export function parseArgs(argv, env = {}) {
  let tier = env.TEST_TIER || 'full', shard = env.TEST_SHARD || null;
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--tier=')) tier = arg.slice(7);
    else if (arg === '--tier') tier = argv[++i];
    else if (arg.startsWith('--shard=')) shard = arg.slice(8);
    else if (arg === '--shard') shard = argv[++i];
    else rest.push(arg);
  }
  return { tier, shard: shard ? parseShard(shard) : null, rest };
}

export function planRun({ tier = 'full', shard = null, dir = root } = {}) {
  const all = listTestFiles(dir);
  if (!all.includes(ISOLATED)) throw new Error('Missing required generation performance suite');
  const { weights, deep } = readTiers(dir);
  for (const file of deep) if (!all.includes(file)) throw new Error(`tests/deep-tests.json names a missing file: ${file}`);
  const selected = selectTier(all, deep, tier);
  const files = shard ? planShards(selected, weights, shard.total)[shard.index - 1].files : selected;
  // Slowest first, so a long file never starts last and holds the run open after the others finish.
  const rest = files.filter((file) => file !== ISOLATED).sort((a, b) => (weights[b] ?? DEFAULT_WEIGHT_MS) - (weights[a] ?? DEFAULT_WEIGHT_MS) || (a < b ? -1 : a > b ? 1 : 0));
  return files.includes(ISOLATED) ? [[ISOLATED], rest] : [rest];
}

function main() {
  const { tier, shard, rest } = parseArgs(process.argv.slice(2), process.env);
  const groups = planRun({ tier, shard }).filter((group) => group.length);
  const count = groups.reduce((n, group) => n + group.length, 0);
  console.log(`npm test: tier ${tier}${shard ? `, shard ${shard.index}/${shard.total}` : ''}: ${count} test files`);
  let failed = false;
  for (const group of groups) {
    const result = spawnSync(process.execPath, ['--test', ...rest, ...group], {
      cwd: root, stdio: 'inherit', env: process.env,
    });
    if (result.error) throw result.error;
    if (result.signal) {
      console.error(`Test process terminated by ${result.signal}`);
      process.exit(1);
    }
    failed ||= result.status !== 0;
  }
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
