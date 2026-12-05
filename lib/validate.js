// Checks a guide against lib/guide-schema.json: required keys, enums, types,
// no extra keys. Shared by the live agent (to validate model output) and
// scripts/check-guides.js (to validate files on disk).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const GUIDE_SCHEMA = JSON.parse(fs.readFileSync(path.join(here, "guide-schema.json"), "utf8"));

// Keys added by code after the model writes, so they are allowed on disk.
const CODE_KEYS = new Set(["$.meta", "opened_by_agent"]);

export function validateGuide(guide, schema = GUIDE_SCHEMA) {
  const errs = [];
  const check = (node, sch, at) => {
    if (sch.enum && !sch.enum.includes(node)) errs.push(`${at}: "${node}" not in ${sch.enum.join("|")}`);
    if (sch.type === "object") {
      if (typeof node !== "object" || node === null || Array.isArray(node)) return errs.push(`${at}: not an object`);
      for (const k of sch.required || []) if (!(k in node)) errs.push(`${at}.${k}: missing`);
      for (const k of Object.keys(node)) {
        if (!sch.properties[k]) {
          if (!CODE_KEYS.has(`${at}.${k}`) && !CODE_KEYS.has(k)) errs.push(`${at}.${k}: extra key`);
          continue;
        }
        check(node[k], sch.properties[k], `${at}.${k}`);
      }
    } else if (sch.type === "array") {
      if (!Array.isArray(node)) return errs.push(`${at}: not an array`);
      node.forEach((x, i) => check(x, sch.items, `${at}[${i}]`));
    } else if (sch.type === "string" && typeof node !== "string") errs.push(`${at}: not a string`);
    else if (sch.type === "boolean" && typeof node !== "boolean") errs.push(`${at}: not a boolean`);
    else if ((sch.type === "integer" || sch.type === "number") && typeof node !== "number") errs.push(`${at}: not a number`);
  };
  check(guide, schema, "$");
  return errs;
}
