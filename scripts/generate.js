// CLI: node --env-file=.env scripts/generate.js "Notion" ["zoom.us" ...]
// Runs the live research agent and saves each guide to data/generated/.
import { generateGuide } from "../lib/agent.js";
import { saveGenerated } from "../lib/store.js";

const apps = process.argv.slice(2);
if (!apps.length) {
  console.error('usage: npm run generate -- "App name" ["another.com" ...]');
  process.exit(1);
}
for (const q of apps) {
  const t0 = Date.now();
  try {
    const guide = await generateGuide(q, (e) => {
      if (["phase", "search", "fetch", "probe", "probe_result", "warn"].includes(e.type)) console.log(`  [${((Date.now() - t0) / 1000).toFixed(0)}s] ${e.type}: ${String(e.text).slice(0, 140)}`);
    });
    const slug = saveGenerated(guide);
    console.log(`✓ ${q} -> data/generated/${slug}.json (${guide.verdict.difficulty}, ${guide.meta.duration_s}s, ${guide.meta.stats.input_tokens}/${guide.meta.stats.output_tokens} tok)`);
  } catch (e) {
    console.error(`✕ ${q}: ${e.message}`);
  }
}
