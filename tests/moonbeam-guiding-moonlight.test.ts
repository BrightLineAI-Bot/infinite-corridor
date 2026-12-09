// Tim, 2026-12-09: the Moon Phase Lattice passive is displayed as "Guiding Moonlight". Its id stays `rephrase`
// (the working name), so saves that already hold `field:rephrase` keep it and show the new name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm, fieldOn } from '../src/lattice-fields.ts';
import { ensureLattice, latticePassives } from '../src/transit-lattice.ts';
import { LABORATORIES, scenariosForLab } from '../src/proving-ground-labs.ts';

test('the Moon Phase passive is displayed as Guiding Moonlight under its historical id', () => {
  assert.equal(TOOL_FORMS.rephrase.name, 'Guiding Moonlight');
  assert.ok(TOOL_FORM_KEYS.includes('field:rephrase'));
  const f = fieldForm('field:rephrase');
  assert.equal(f?.id, 'field:rephrase'); assert.equal(f?.name, 'Guiding Moonlight');
  assert.doesNotMatch(`${f?.name} ${f?.text}`, /Rephrase/);
  const labs = [LABORATORIES.find((l: any) => l.id === 'moonbeam')?.description, ...scenariosForLab('moonbeam').map((q: any) => q.label)];
  assert.ok(labs.some((t) => /Guiding Moonlight/.test(String(t))));
  for (const label of labs) assert.doesNotMatch(String(label), /Rephrase/);
});

test('a save holding field:rephrase still loads, keeps the passive on and shows Guiding Moonlight', () => {
  const s: any = freshSave(); s.seed = 'MOONLIGHT'; s.perception.aperture = 3255; s.farArray = { listeners: 1 };
  ensureLattice(s); s.lattice.passives = ['field:rephrase'];
  const loaded: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(latticePassives(loaded), ['field:rephrase']);
  assert.equal(fieldOn(loaded, 'rephrase'), true);
  assert.equal(fieldForm(latticePassives(loaded)[0])?.name, 'Guiding Moonlight');
});
