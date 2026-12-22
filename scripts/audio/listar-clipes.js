// Gera a lista de falas a narrar: scripts/audio/clipes.json
import { writeFileSync } from "fs";
import { todosOsClipes } from "../../src/engine.js";
const L = todosOsClipes();
writeFileSync(new URL("./clipes.json", import.meta.url), JSON.stringify(L, null, 0));
const ch = L.reduce((s, c) => s + c.t.length, 0);
console.log(`${L.length} clipes, cerca de ${Math.round(ch / 16.5 / 60)} minutos de narração`);
