// Guides live on disk as JSON: data/guides (curated, hand-verified research)
// and data/generated (written by the live agent). Both can exist for one slug,
// which is how the UI shows "curated vs. agent" side by side.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CURATED = path.join(root, "data", "guides");
const GENERATED = process.env.GENERATED_DIR || path.join(root, "data", "generated");
fs.mkdirSync(GENERATED, { recursive: true });

const SAFE = /^[a-z0-9][a-z0-9-]{0,63}$/;

// Composio's managed-auth directory: apps where a shared OAuth app exists, so a
// developer can prototype before registering their own.
const MANAGED = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, "data", "composio-managed.json"), "utf8"));
  } catch {
    return { toolkits: [] };
  }
})();

export function managedAuthFor(name, slug) {
  const hay = ` ${String(name).toLowerCase().replace(/[()]/g, " ")} `;
  const hits = MANAGED.toolkits.filter((t) => {
    const n = t.toLowerCase();
    return n === String(slug).replace(/-/g, " ") || hay.includes(` ${n} `);
  });
  if (!hits.length) return null;
  const toolkit = hits.sort((a, b) => b.length - a.length)[0];
  return { provider: "Composio", toolkit, source: MANAGED.source, checked: MANAGED.checked };
}

function readDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function summary(g, origin) {
  return {
    slug: g.app.slug,
    name: g.app.name,
    website: g.app.website,
    category: g.app.category,
    difficulty: g.verdict.difficulty,
    can_start_today: g.verdict.can_start_today,
    approval: g.verdict.approval_needed_for_production,
    hands_on: g.time_estimate.hands_on,
    approval_wait: g.time_estimate.approval_wait,
    summary: g.summary,
    origin,
    generated_at: g.meta?.generated_at || null,
    managed_auth: managedAuthFor(g.app.name, g.app.slug),
  };
}

export function listGuides() {
  const bySlug = new Map();
  for (const g of readDir(CURATED)) bySlug.set(g.app.slug, { ...summary(g, "curated"), has_live: false });
  for (const g of readDir(GENERATED)) {
    const existing = bySlug.get(g.app.slug);
    if (existing) existing.has_live = true;
    else bySlug.set(g.app.slug, { ...summary(g, "live_agent"), has_live: true });
  }
  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getGuide(slug) {
  if (!SAFE.test(slug)) return null;
  const read = (dir) => {
    const p = path.join(dir, `${slug}.json`);
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
  };
  const curated = read(CURATED);
  const live = read(GENERATED);
  if (!curated && !live) return null;
  const g = curated || live;
  return { curated, live, managed_auth: managedAuthFor(g.app.name, g.app.slug) };
}

export function saveGenerated(guide) {
  const slug = guide.app.slug;
  if (!SAFE.test(slug)) throw new Error(`bad slug ${slug}`);
  fs.writeFileSync(path.join(GENERATED, `${slug}.json`), JSON.stringify(guide, null, 2));
  return slug;
}

export function findMatch(query) {
  const q = String(query || "").toLowerCase().trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!q) return null;
  for (const g of listGuides()) {
    const host = String(g.website || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    if (g.slug === q || g.name.toLowerCase() === q || (host && host === q) || g.name.toLowerCase().split(/[\s(]/)[0] === q) return g;
  }
  return null;
}
