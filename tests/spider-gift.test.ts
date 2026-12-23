// Tim, 2026-12-23: "Top it up to level 6". SPIDER_GIFTS: a one-time gift raises an owned spider's experience to level 6 and tells
// her once; a journey without the spider records the gift and never gets it later; reloading never repeats it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { ensureRelicHunt, SPIDER_GIFTS, hunterLevel, takeGiftSay } from '../src/relic-hunter.ts';

const owned = (xp: number) => { const s: any = freshSave(); s.seed = 'GIFT'; s.relicHunt = { spider: { owned: true, xp } }; return s; };

test('an owned level-5 spider is raised to level 6 once, and told once', () => {
  const s = owned(871); ensureRelicHunt(s);
  assert.equal(s.relicHunt.spider.xp, 900); assert.equal(hunterLevel(s.relicHunt.spider.xp), 6); assert.equal(s.relicHunt.spider.level, 6);
  assert.deepEqual(s.relicHunt.gifts, SPIDER_GIFTS.map((g) => g.id)); assert.match(takeGiftSay(s), /level 6/); assert.equal(takeGiftSay(s), '', 'told once');
  const back = migrateSave(JSON.parse(JSON.stringify(s))); ensureRelicHunt(back); assert.equal(back.relicHunt.spider.xp, 900); assert.equal(takeGiftSay(back), '', 'not told again');
});

test('a spider already past the gift keeps its experience; a journey without the spider never gets it later', () => {
  const s = owned(1500); ensureRelicHunt(s); assert.equal(s.relicHunt.spider.xp, 1500); assert.equal(takeGiftSay(s), '');
  const f: any = freshSave(); ensureRelicHunt(f); assert.equal(f.relicHunt.spider.owned, false); assert.deepEqual(f.relicHunt.gifts, SPIDER_GIFTS.map((g) => g.id));
  f.relicHunt.spider.owned = true; ensureRelicHunt(f); assert.equal(f.relicHunt.spider.xp, 0, 'the gift was recorded before the spider came, so it never lands');
});
