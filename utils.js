/* ================= UTILITÁRIOS PUROS ================= */
/* Funciones sem DOM: reutilizadas no app e nos testes Node.     */
(function (root, factory) {
  "use strict";
  const api = factory();
  root.F5TECUtils = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const HTML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  function escapeHTML(valor) {
    return String(valor == null ? "" : valor).replace(/[&<>"']/g, ch => HTML_ENTITIES[ch]);
  }

  async function sha256(texto) {
    const cripto = globalThis.crypto || globalThis.msCrypto;
    if (cripto && cripto.subtle && cripto.subtle.digest) {
      const bytes = new TextEncoder().encode(String(texto));
      const hash = await cripto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
    if (typeof require === "function") {
      try { return require("crypto").createHash("sha256").update(String(texto)).digest("hex"); } catch (_) {}
    }
    throw new Error("SHA-256 não disponível neste ambiente");
  }

  function validarCPF(valor) {
    const cpf = String(valor || "").replace(/\D/g, "");
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    let soma = 0;
    for (let i = 0; i < 9; i++) soma += Number(cpf[i]) * (10 - i);
    let d1 = (soma * 10) % 11;
    if (d1 === 10) d1 = 0;
    if (d1 !== Number(cpf[9])) return false;
    soma = 0;
    for (let i = 0; i < 10; i++) soma += Number(cpf[i]) * (11 - i);
    let d2 = (soma * 10) % 11;
    if (d2 === 10) d2 = 0;
    return d2 === Number(cpf[10]);
  }

  function mascaraCPF(valor) {
    const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  }

  function mascaraTelefone(valor) {
    const d = String(valor || "").replace(/\D/g, "").slice(0, 13);
    if (!d) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function normalizarTexto(texto) {
    return String(texto == null ? "" : texto).replace(/\s+/g, " ").trim();
  }

  function calcularPagamento(entrada) {
    const e = entrada || {};
    const total = Number(e.total) || 0;
    const forma = e.forma || "";
    const parcelas = Math.max(1, Number(e.parcelas) || 1);
    const texto = String(e.taxaTexto == null ? "" : e.taxaTexto).trim().replace(",", ".");
    const taxaNumero = Number(texto);
    const taxaValida = texto !== "" && Number.isFinite(taxaNumero) && taxaNumero >= 0;
    const taxa = taxaValida ? taxaNumero : 0;
    let totalFinal = total;
    let acrescimo = 0;
    if (forma === "Cartão de Crédito" && taxa > 0) {
      totalFinal = total * (1 + taxa / 100);
      acrescimo = totalFinal - total;
    }
    return {
      forma, total, parcelas, taxa, taxaValida, acrescimo, totalFinal,
      valorParcela: totalFinal / parcelas
    };
  }

  function proximoNumeroOS(historico, ano) {
    const anoRef = ano || new Date().getFullYear();
    const lista = Array.isArray(historico) ? historico : [];
    const numeros = lista
      .map(os => String((os && os.numero) || ""))
      .filter(n => n.startsWith(anoRef + "-"))
      .map(n => parseInt(n.split("-")[1], 10) || 0);
    const proximo = numeros.length ? Math.max.apply(null, numeros) + 1 : 1;
    return `${anoRef}-${String(proximo).padStart(4, "0")}`;
  }

  return {
    escapeHTML, sha256, validarCPF, mascaraCPF, mascaraTelefone,
    normalizarTexto, calcularPagamento, proximoNumeroOS
  };
});
