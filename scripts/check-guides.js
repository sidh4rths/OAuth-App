// Validates every guide against lib/guide-schema.json (required keys, enums,
// types, no extra keys) and stamps curated guides with meta if missing.
import fs from "node:fs";
import path from "node:path";
import { validateGuide } from "../lib/validate.js";

const errs = [];
let bad = 0;
for (const dir of ["data/guides", "data/generated"]) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const p = path.join(dir, f);
    const g = JSON.parse(fs.readFileSync(p, "utf8"));
    errs.length = 0;
    errs.push(...validateGuide(g));
    if (g.app?.slug + ".json" !== f) errs.push(`slug ${g.app?.slug} != filename`);
    if (dir === "data/guides" && !g.meta) {
      g.meta = { origin: "curated", generated_at: new Date(fs.statSync(p).mtime).toISOString(), method: "Agent research (official docs + live probes) reviewed by hand; see research/" + f.replace(".json", ".md") };
      fs.writeFileSync(p, JSON.stringify(g, null, 2));
    }
    console.log(`${errs.length ? "✕" : "✓"} ${p}  steps=${g.steps?.length} claims=${g.evidence?.claims?.length} probes=${g.evidence?.probes?.length}`);
    errs.slice(0, 10).forEach((e) => console.log("   " + e));
    if (errs.length) bad++;
  }
}
process.exit(bad ? 1 : 0);
