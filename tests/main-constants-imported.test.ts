// Hotfix 2026-11-29: release 1090 used BODY_SWAP in main.ts's action labels but its import never landed, so every object's action
// menu threw "BODY_SWAP is not defined" on the live game (r1104). This check: every UPPER_CASE table read in main.ts (`NAME.` or
// `NAME[`) is declared in main.ts, imported into it, or a browser/JS global.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { MENU_MODULES } from "./main-source.ts";
for (const file of ['../src/main.ts', ...MENU_MODULES.map((f) => `../src/${f}`), '../src/wardrobe.ts', '../src/game.ts', '../src/renderer.ts', '../src/close-view.ts']) test(`${file.slice(7)}: every UPPER_CASE name it reads is declared or imported`, () => {
  const src = fs.readFileSync(new URL(file, import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');
  const used = new Set([...code.matchAll(/(?<![.\w$])([A-Z][A-Z0-9_]{2,})\s*(?:\.|\[)/g)].map((m) => m[1]));
  const imported = new Set([...src.matchAll(/import\s*\{([^}]*)\}\s*from/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()!.trim())).filter(Boolean));
  const declared = new Set([...src.matchAll(/(?:const|let|var|function|class)\s+([A-Z][A-Z0-9_]{2,})\b/g)].map((m) => m[1]));
  for (const m of src.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) for (const n of m[1].split(',')) declared.add(n.trim().split(':').pop()!.trim());
  for (const m of src.matchAll(/[,(\s]([A-Z][A-Z0-9_]{2,})\s*(?:=|,|\))/g)) declared.add(m[1]); // destructured or parameter names
  const globals = new Set(['JSON', 'URL', 'DOM', 'CSS', 'API', 'HTML', 'SVG', 'GPU']);
  const missing = [...used].filter((n) => !imported.has(n) && !declared.has(n) && !globals.has(n));
  assert.deepEqual(missing, [], `used but never declared or imported: ${missing.join(', ')}`);
});
