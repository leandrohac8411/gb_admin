// Contrato formal na tela e no PDF: cada linha vira um parágrafo justificado. A primeira linha em
// maiúsculas é o título (centralizado), "CLÁUSULA ..." sai em negrito e "• ..." é item de lista.
const escapar = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const maiusculas = s => /\p{L}/u.test(s) && s === s.toLocaleUpperCase("pt-BR");

export function htmlDoContrato(texto) {
  let primeira = true;
  return String(texto || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const titulo = primeira && maiusculas(l);
    primeira = false;
    if (titulo) return `<h4 class="ct-titulo">${escapar(l)}</h4>`;
    if (/^CLÁUSULA\b/i.test(l)) return `<p class="ct-clausula">${escapar(l)}</p>`;
    if (l.startsWith("•")) return `<p class="ct-item">${escapar(l)}</p>`;
    return `<p>${escapar(l)}</p>`;
  }).join("");
}
