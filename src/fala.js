// Ajusta o texto para a leitura em voz alta (siglas, números, símbolos).
const TROCAS = [
  [/\bC&T\b/g, "ciência e tecnologia"], [/\bPHC\b/g, "Pedagogia Histórico-Crítica"], [/\bEMI\b/g, "ensino médio integrado"],
  [/\bIFs\b/g, "Institutos Federais"], [/\bNEM\b/g, "Novo Ensino Médio"], [/\bBNCC\b/g, "Bê Ene Cê Cê"], [/\bLDBEN\b/g, "Lei de Diretrizes e Bases"],
  [/\bLDB\b/g, "Éle Dê Bê"], [/\bMEC\b/g, "Méc"], [/\bCNE\b/g, "Conselho Nacional de Educação"], [/\bAIT\b/g, "Associação Internacional dos Trabalhadores"],
  [/\bEPT\b/g, "É Pê Tê"], [/\bEP\b/g, "educação profissional"], [/\bCEFETs?\b/g, "Cefét"], [/\bSEMTEC\b/g, "Semtéc"], [/\bPRISMA\b/g, "Prisma"],
  [/\bGT\b/g, "Gê Tê"], [/\bANPEd\b/g, "Anpéd"], [/\bFNEPT\b/g, "Fórum Nacional de Educação Profissional e Tecnológica"], [/\bURSS\b/g, "União Soviética"],
  [/\bIFRN\b/g, "Í Éfe Érre Éne"], [/\bCOHEP\b/g, "Corrép"], [/\bPNQ\b/g, "Pê Éne Quê"], [/\bPNE\b/g, "Pê Éne É"], [/\bPL\b/g, "projeto de lei"],
  [/\bn\. ?(?=\d)/g, "número "], [/(\d)\.(\d{3})\b/g, "$1$2"], [/(\d+)%/g, "$1 por cento"], [/\/(\d{4})\b/g, " de $1"],
  [/\b1º/g, "primeiro"], [/\b2º/g, "segundo"], [/\b(\d+)ª/g, "$1"], [/ – /g, ", "], [/“|”|‘|’|"/g, ""], [/\( \) /g, ""],
  [/\.(\s*\.)+/g, "."], [/:\s*\./g, ":"],
];
export const paraFala = (s) => TROCAS.reduce((t, [a, b]) => t.replace(a, b), s);
