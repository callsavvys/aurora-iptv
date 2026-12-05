// A title's copies on a line (site/src/line.js): each one labelled from its name and category,
// the line's tags cleaned off names without eating real titles, and the best copy first.
import assert from "node:assert/strict";
import { build } from "../site/node_modules/esbuild/lib/main.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "aurora-versions-"));
const out = path.join(dir, "line.mjs");
await build({ entryPoints: [new URL("../site/src/line.js", import.meta.url).pathname], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error", define: { "import.meta.env.MODE": '"web"' } });
const { versionInfo, versionLabel, cleanTitle } = await import(out);
rmSync(dir, { recursive: true, force: true });

const label = (n, c = "") => versionLabel({ info: versionInfo(n, c) });
assert.equal(label("FHD | Ballerina (2023)", "EN - FHD (2023) ➤ افلام اجنبيه"), "FHD · English");
assert.equal(label("4K-AR - The Amazing Spider-Man (2012)"), "4K · Arabic");
assert.equal(label("FR - Spider-Man : No Way Home (2021)"), "French");
assert.equal(label("NF-AR- Lupin (2021)"), "Arabic");
assert.equal(label("Street Fighter (2026)", "AR - CAM ➤ تصوير سينما"), "Cinema recording · Arabic");
assert.equal(label("IT (2017)"), "Standard");               // a film called IT is not Italian
assert.equal(label("Let's Go (2020)"), "Standard");         // "ts" is not a cinema recording

for (const [raw, clean] of [["FR - Spider-Man : No Way Home (2021)", "Spider-Man : No Way Home"], ["4K-AR: Spider-Man: Across the Spider-Verse (2023)", "Spider-Man: Across the Spider-Verse"],
  ["MULTI-SUB | Lupin", "Lupin"], ["AMZN l Moana (2026)", "Moana"], ["Dune: Part Two (2024)", "Dune: Part Two"], ["Alien: Romulus (2024)", "Alien: Romulus"],
  ["TRON: Ares (2025)", "TRON: Ares"], ["X-Men - Apocalypse (2016)", "X-Men - Apocalypse"], ["Mission: Impossible - Dead Reckoning (2023)", "Mission: Impossible - Dead Reckoning"]])
  assert.equal(cleanTitle(raw), clean, raw);
console.log("versions: ok");
