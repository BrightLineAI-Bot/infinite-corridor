// The production entry's source as one text: src/main.ts, then the menu modules split out of it (src/menu-*.ts, in name order).
// For tests that read main.ts's source: the menu code (the hub's shell, the Pack, the Journal's Quests and World, Options and the
// Arcanum) moved into those modules verbatim, so an assertion about it keeps its meaning wherever the code now lives. A new
// menu-*.ts module is included without editing this file.
import { readFileSync, readdirSync } from "node:fs";

const SRC = new URL("../src/", import.meta.url);

export const MENU_MODULES: string[] = readdirSync(SRC).filter((f) => /^menu-[\w-]+\.ts$/.test(f)).sort();

export function mainSource(): string {
  return ["main.ts", ...MENU_MODULES].map((f) => readFileSync(new URL(f, SRC), "utf8")).join("\n");
}
