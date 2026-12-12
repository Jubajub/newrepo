// Vérifie l'absence de `any` explicite et de marqueurs TODO/FIXME dans le code source du monorepo.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["packages/shared/src", "apps/api/src", "apps/api/prisma", "apps/api/scripts", "apps/mobile/app", "apps/mobile/src"];
const EXTENSIONS = [".ts", ".tsx", ".mjs"];
const RULES = [
  { name: "type any", pattern: /(:\s*any\b|\bas\s+any\b|<any>|\bany\[\]|Array<any>|Record<[^>]*\bany\b)/ },
  { name: "TODO/FIXME", pattern: /\b(TODO|FIXME|XXX)\b/ },
];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "migrations") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (EXTENSIONS.some((ext) => full.endsWith(ext))) out.push(full);
  }
  return out;
}

const self = "scripts/check-quality.mjs";
let problems = 0;
let files = 0;
for (const root of ROOTS) {
  for (const file of walk(root)) {
    if (relative(".", file) === self) continue;
    files += 1;
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        for (const rule of RULES) {
          if (rule.pattern.test(line)) {
            problems += 1;
            console.log(`✗ ${file}:${i + 1} [${rule.name}] ${line.trim()}`);
          }
        }
      });
  }
}
if (problems > 0) {
  console.error(`\n❌ ${problems} problème(s) trouvé(s) dans ${files} fichiers.`);
  process.exit(1);
}
console.log(`✔ Qualité : aucun \`any\` ni TODO/FIXME dans ${files} fichiers source.`);
