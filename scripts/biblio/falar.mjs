import { paraFala } from "../../src/fala.js";
import fs from "fs";
const [,, ent, sai] = process.argv;
const EXTRA = [[/\bCNTE\b/g, "Cê Ene Tê É"], [/\bIFSP\b/g, "Í Éfe Ésse Pê"], [/\bIFSC\b/g, "Í Éfe Ésse Cê"], [/\bIFPR\b/g, "Í Éfe Pê Érre"],
  [/\bIFNMG\b/g, "Í Éfe Éne Éme Gê"], [/\bUFSCar\b/g, "Ufiscar"], [/\bUFMG\b/g, "U Éfe Éme Gê"], [/\bUFPR\b/g, "U Éfe Pê Érre"],
  [/\bFMI\b/g, "Éfe Éme Í"], [/\bOCDE\b/g, "Ó Cê Dê É"], [/\bIBICT\b/g, "Í Bê Í Cê Tê"], [/\bBDTD\b/g, "Bê Dê Tê Dê"], [/\bFHC\b/g, "Fernando Henrique"]];
const fala = (s) => EXTRA.reduce((t, [a, b]) => t.replace(a, b), paraFala(s));
const d = JSON.parse(fs.readFileSync(ent, "utf8"));
fs.writeFileSync(sai, JSON.stringify(d.map((p) => ({ titulo: p.titulo, fala: fala(p.titulo + ". " + p.texto) }))));
