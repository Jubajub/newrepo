// Embarque Leaflet dans l'application : la carte s'ouvre sans télécharger de script depuis un CDN.
// Usage : npm run build:leaflet --workspace @cleannow/mobile (après une mise à jour de Leaflet).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("leaflet/dist/leaflet.js"));
const { version } = require("leaflet/package.json");

const script = readFileSync(join(dist, "leaflet.js"), "utf8").replace(/\/\/# sourceMappingURL=.*\s*$/, "").replace(/<\/script/gi, "<\\/script");
// Les images par défaut (marqueurs, couches) ne sont pas utilisées : leurs règles sont retirées.
const css = readFileSync(join(dist, "leaflet.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/[^{}]*\{[^{}]*url\([^{}]*\}/g, "")
  .replace(/\s+/g, " ");

const target = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "components", "map", "leafletSource.ts");
writeFileSync(
  target,
  `// Fichier généré par scripts/build-leaflet.mjs, ne pas modifier.\n` +
    `// Leaflet ${version} © Volodymyr Agafonkin et contributeurs, licence BSD-2-Clause.\n` +
    `export const LEAFLET_JS = ${JSON.stringify(script)};\nexport const LEAFLET_CSS = ${JSON.stringify(css)};\n`,
);
console.log(`✔ Leaflet ${version} embarqué (${Math.round((script.length + css.length) / 1024)} Ko)`);
