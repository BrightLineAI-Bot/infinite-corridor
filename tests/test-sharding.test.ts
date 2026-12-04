import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ISOLATED, TIERS, DEFAULT_WEIGHT_MS, listTestFiles, readTiers, selectTier, planShards, planRun, parseArgs, parseShard,
} from '../scripts/test.mjs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const all = listTestFiles();
const { weights, deep } = readTiers();
const SHARDS = 6;

test('every test file runs in exactly one of the six shards, in every tier', () => {
  for (const tier of TIERS) {
    const selected = selectTier(all, deep, tier);
    const seen = new Map<string, number>();
    for (let index = 1; index <= SHARDS; index++) {
      const groups = planRun({ tier, shard: { index, total: SHARDS } });
      for (const file of groups.flat()) {
        assert.ok(!seen.has(file), `${tier}: ${file} is in shard ${seen.get(file)} and shard ${index}`);
        seen.set(file, index);
      }
    }
    assert.deepEqual([...seen.keys()].sort(), selected, `${tier}: the shards' union is the tier`);
  }
  assert.deepEqual(selectTier(all, deep, 'full'), all);
  assert.deepEqual(planRun({ tier: 'full' }).flat().sort(), all, 'plain npm test still runs every file');
});

test('fast and deep split the full suite with no overlap; the deep tier is a small set of files that exist', () => {
  const fast = selectTier(all, deep, 'fast'), deepFiles = selectTier(all, deep, 'deep');
  assert.equal(fast.length + deepFiles.length, all.length);
  assert.deepEqual([...fast, ...deepFiles].sort(), all);
  assert.ok(!deep.includes('tests/prototype.test.ts'), 'the release assertions run on every pull request');
  assert.equal(new Set(deep).size, deep.length, 'no duplicates in tests/deep-tests.json');
  for (const file of deep) assert.ok(all.includes(file), `${file} exists`);
  assert.ok(deep.length > 0 && deep.length <= all.length * 0.1, `deep tier is ${deep.length} of ${all.length} files`);
});

test('tower-seals runs alone, in its own process, in exactly one shard of the tier that holds it', () => {
  for (const tier of TIERS) {
    const holders = [];
    for (let index = 1; index <= SHARDS; index++) {
      const groups = planRun({ tier, shard: { index, total: SHARDS } });
      groups.forEach((group, g) => { if (group.includes(ISOLATED)) { holders.push(index); assert.deepEqual(group, [ISOLATED]); assert.equal(g, 0); } });
    }
    assert.equal(holders.length, selectTier(all, deep, tier).includes(ISOLATED) ? 1 : 0, tier);
  }
  const groups = planRun();
  assert.deepEqual(groups[0], [ISOLATED]);
  assert.ok(!groups[1].includes(ISOLATED));
  const w = (file: string) => weights[file] ?? DEFAULT_WEIGHT_MS;
  groups[1].slice(1).forEach((file, i) => assert.ok(w(groups[1][i]) >= w(file), 'the slowest files start first'));
});

test('shards are balanced by measured file time', () => {
  for (const tier of ['full', 'fast']) {
    const shards = planShards(selectTier(all, deep, tier), weights, SHARDS);
    const loads = shards.map((shard) => shard.ms), mean = loads.reduce((a, b) => a + b, 0) / SHARDS;
    assert.ok(Math.max(...loads) <= mean * 1.1, `${tier} shard loads ${loads.map((ms) => Math.round(ms / 1000)).join('/')} s`);
  }
  for (const [file, ms] of Object.entries(weights)) assert.ok(Number.isFinite(ms) && ms > 0, `${file}: ${ms}`);
});

test('the shard plan is deterministic, gives unknown files a default weight and allows empty shards', () => {
  const plan = planShards(['tests/b.test.ts', 'tests/a.test.ts'], { 'tests/a.test.ts': 5000 }, 4);
  assert.deepEqual(plan.map((shard) => shard.files), [['tests/a.test.ts'], ['tests/b.test.ts'], [], []]);
  assert.deepEqual(plan.map((shard) => shard.ms), [5000, DEFAULT_WEIGHT_MS, 0, 0]);
  assert.deepEqual(planShards(all, weights, SHARDS), planShards(all.slice().reverse(), weights, SHARDS));
  assert.deepEqual(planShards(all, weights, 1)[0].files, all);
});

test('npm test arguments: tier and shard from flags or the environment; everything else goes to node --test', () => {
  assert.deepEqual(parseArgs([]), { tier: 'full', shard: null, rest: [] });
  assert.deepEqual(parseArgs(['--tier=fast', '--shard=2/4', '--test-name-pattern=x']), { tier: 'fast', shard: { index: 2, total: 4 }, rest: ['--test-name-pattern=x'] });
  assert.deepEqual(parseArgs(['--tier', 'deep', '--shard', '4/4']), { tier: 'deep', shard: { index: 4, total: 4 }, rest: [] });
  assert.deepEqual(parseArgs([], { TEST_TIER: 'fast', TEST_SHARD: '1/4' }), { tier: 'fast', shard: { index: 1, total: 4 }, rest: [] });
  assert.equal(parseArgs(['--tier=full'], { TEST_TIER: 'fast' }).tier, 'full', 'a flag beats the environment');
  for (const bad of ['0/4', '5/4', '1/0', '2', 'a/b']) assert.throws(() => parseShard(bad), /--shard/);
  assert.throws(() => selectTier(all, deep, 'quick'), /--tier/);
});

test('workflows: PRs run the fast tier and main, preview and nightly the full suite, each in six shards', () => {
  const ci = read('.github/workflows/ci.yml'), preview = read('.github/workflows/preview.yml'), nightly = read('.github/workflows/nightly.yml');
  for (const [name, text] of Object.entries({ ci, preview, nightly })) {
    assert.match(text, /fail-fast: false\n\s+matrix:\n\s+shard: \[1, 2, 3, 4, 5, 6\]/, `${name}: a six-shard matrix`);
    assert.match(text, /TEST_SHARD: \$\{\{ matrix\.shard \}\}\/6/, `${name}: runs its shard of six`);
    assert.doesNotMatch(text, /run: npm test -- /, `${name}: tier and shard come from the environment`);
    assert.doesNotMatch(text, /pull_request_target|workflow_run|secrets\./, name);
    for (const use of text.matchAll(/uses:\s*(\S+)/g)) assert.match(use[1], /^[\w-]+\/[\w-]+@[0-9a-f]{40}$/, `${name}: ${use[1]} is pinned by SHA`);
  }
  assert.match(ci, /TEST_TIER: \$\{\{ github\.event_name == 'pull_request' && 'fast' \|\| 'full' \}\}/);
  assert.match(preview, /TEST_TIER: full/);
  assert.match(nightly, /TEST_TIER: full/);
  // one aggregate check named "test" that fails unless every shard passed
  for (const text of [ci, nightly]) assert.match(text, /\n  test:\n    needs: shard\n    if: always\(\)[\s\S]*?RESULT: \$\{\{ needs\.shard\.result \}\}[\s\S]*?\[ "\$RESULT" = success \]/);
  // the build runs once: in the rehearsal on CI, in the gated build job on preview
  assert.equal((ci.match(/npm run build/g) || []).length, 1);
  assert.match(preview, /\n  build:\n    needs: test\n    if: github\.ref == 'refs\/heads\/main'/);
  assert.equal((preview.match(/run: npm test/g) || []).length, 1, 'preview tests only in the sharded job');
  assert.match(nightly, /schedule:\n    - cron: '\d+ \d+ \* \* \*'\n  workflow_dispatch:/);
  assert.match(nightly, /^permissions:\n  contents: read$/m);
  assert.doesNotMatch(nightly, /npm run build|pages-release|upload-artifact|contents: write/, 'nightly only tests');
});
