// Release review (2026-12-28): the Gnomon's Long Dial (FAR_DOMAINS.gnomon, `late`) was added after waymark guides were pinned at
// guideVersion 1. It must never stop a section near it from hosting a guide, or explored shrines, skyways and lairs there would move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAR_DOMAINS, farDomainCentre } from '../src/far-realms.ts';
import { guideHostable, GUIDE_KINDS } from '../src/waymark-guides.ts';

test('a late far domain never rules a section out of hosting a guide', () => {
  const late = Object.keys(FAR_DOMAINS).filter((id) => FAR_DOMAINS[id].late);
  assert.ok(late.includes('gnomon'), 'the Long Dial is marked late');
  let near = 0, hostable = 0;
  for (const seed of ['REVIEW-B', 'GUIDE-1', 'GUIDE-2', 'GUIDE-3', 'GUIDE-4', 'GUIDE-5']) for (const id of late) {
    const c = farDomainCentre(seed, id);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      if (Math.abs(dx) + Math.abs(dy) > 2) continue; near++;
      if (GUIDE_KINDS.some((k) => guideHostable(seed, k, c.rx + dx, c.ry + dy))) hostable++;
    }
  }
  // Were the late domain counted, every one of these sections would be refused.
  assert.ok(hostable > near / 2, `sections by a late domain's centre stay hostable (${hostable}/${near})`);
});
