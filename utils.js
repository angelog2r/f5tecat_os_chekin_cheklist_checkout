/* #region [BLOCO 01: UMD, ESCAPE HTML E SHA-256] - INÍCIO */
/**
 * Utilitários puros sem dependência de DOM.
 * Reutilizados pelo app (window.F5TECUtils) e pelos testes Node.
 *
 * Conformidade:
 *  - ISO/IEC 25010 (testabilidade, manutenibilidade).
 *  - WCAG 2.2: não gera HTML inseguro (escapeHTML elimina XSS).
 *  - LGPD Art. 46: sha256 para proteger a senha das abas protegidas.
 *
 * Wrapper UMD: expõe `F5TECUtils` no browser e `module.exports` no Node.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  root.F5TECUtils = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // ================= ESCAPE HTML =================
  // Não escapamos "/" porque:
  //   - em innerHTML, "/" é inofensivo;
  //   - em URLs, seria transformado em "&#47;&#47;" e ficaria ilegível.
  // Só seria necessário escapar "/" se o valor fosse interpolado dentro
  // de um <script> inline — o que não é o caso aqui.
  const HTML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  /**
   * Escapa caracteres especiais de HTML (&, <, >, ", ').
   * @param {*} valor
   * @returns {string}
   */
  function escapeHTML(valor) {
    return String(valor == null ? "" : valor).replace(/[&<>"']/g, ch => HTML_ENTITIES[ch]);
  }

  // ================= SHA-256 =================
  // Browser: usa `crypto.subtle` (assíncrono, exige HTTPS ou localhost).
  // Node (testes): cai para `require("crypto")`.
  // Se nenhum estiver disponível, lança erro — cabe ao chamador tratar.
  async function sha256(texto) {
    const cripto = globalThis.crypto;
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
/* #endregion [BLOCO 01: UMD, ESCAPE HTML E SHA-256] - FIM */

/* #region [BLOCO 02: CPF E TELEFONE (VALIDAÇÃO E MÁSCARA)] - INÍCIO */
  // ================= CPF =================
  // Validação matemática dos dois dígitos verificadores.
  // Rejeita também sequências repetidas (111.111.111-11, etc.).
  /**
   * Valida CPF pelo algoritmo módulo 11.
   * @param {string} valor
   * @returns {boolean}
   */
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

  // Máscara de CPF: 000.000.000-00. Trunca em 11 dígitos e ignora o resto.
  function mascaraCPF(valor) {
    const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  }

  // ================= TELEFONE =================
  // Máscara de telefone brasileiro: (DDD) 99999-9999 ou (DDD) 9999-9999.
  //
  // Comportamento com DDI:
  //   - 10 ou 11 dígitos → tratado como DDD + número (não mexe)
  //   - 12 ou 13 dígitos começando com "55" → remove o DDI "55" antes
  //     de formatar. O DDD "55" (Santa Maria/RS) tem 10 ou 11 dígitos,
  //     então não é afetado por essa regra.
  function mascaraTelefone(valor) {
    let d = String(valor || "").replace(/\D/g, "");
    if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
    d = d.slice(0, 11);
    if (!d) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
/* #endregion [BLOCO 02: CPF E TELEFONE (VALIDAÇÃO E MÁSCARA)] - FIM */

/* #region [BLOCO 03: WHATSAPP, HORÁRIO COMERCIAL E TEXTO] - INÍCIO */
  // ================= WHATSAPP =================
  // Converte o telefone do cadastro para o formato aceito pelo wa.me:
  // 55 + DDD + número, sem "+", espaços ou pontuação.
  //
  // Regra aplicada:
  //   - 10 ou 11 dígitos → sempre prefixa "55" (país + DDD + número).
  //     Isso cobre o caso do DDD 55 (Santa Maria/RS): "(55) 99999-1234"
  //     vira "5555999991234" e não perde o DDI.
  //   - 12 ou 13 dígitos → assume que o DDI "55" já está presente.
  //     Não altera; só remove zeros à esquerda.
  function normalizarWhatsapp(valor) {
    let d = String(valor || "").replace(/\D/g, "");
    d = d.replace(/^0+/, "");
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return d;
  }

  // Validação de formato. Não é possível confirmar a existência da conta
  // WhatsApp sem consultar um serviço externo; aqui verificamos DDI, DDD e
  // quantidade de dígitos para evitar abrir uma conversa inválida.
  function whatsappValido(valor) {
    const numero = normalizarWhatsapp(valor);
    if (!/^55\d{10,11}$/.test(numero)) return false;
    const ddd = Number(numero.slice(2, 4));
    return ddd >= 11 && ddd <= 99;
  }

  // ================= HORÁRIO COMERCIAL =================
  // Recebe uma data/hora local no formato `YYYY-MM-DDTHH:MM`.
  // O atendimento da F5TEC é somente das 9h às 17h.
  function horarioComercialValido(valor) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(valor || ""));
    if (!m) return false;
    const ano = Number(m[1]), mes = Number(m[2]), dia = Number(m[3]);
    const hora = Number(m[4]), min = Number(m[5]);
    if (hora > 23 || min > 59) return false;
    const data = new Date(ano, mes - 1, dia);
    if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) return false;
    const minutos = hora * 60 + min;
    return minutos >= 9 * 60 && minutos <= 17 * 60;
  }

  // ================= TEXTO =================
  // Normaliza para busca: NFD + remove diacríticos + colapsa espaços.
  // "João  da Silva" → "Joao da Silva"
  function normalizarTexto(texto) {
    return String(texto == null ? "" : texto)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
/* #endregion [BLOCO 03: WHATSAPP, HORÁRIO COMERCIAL E TEXTO] - FIM */

/* #region [BLOCO 04: PAGAMENTO, NÚMERO DE OS E EXPORTAÇÃO] - INÍCIO */
  // ================= PAGAMENTO =================
  /**
   * Converte string numérica (BR "1.234,56" ou EN "1234.56") para Number.
   * Retorna NaN para entrada vazia ou inválida.
   * @param {*} valor
   * @returns {number}
   */
  function parseNumeroDecimal(valor) {
    let texto = String(valor == null ? "" : valor).trim();
    if (!texto) return NaN;
    // Heurística: se tem vírgula, o ponto é separador de milhar.
    // Se não tem vírgula, o ponto (se houver) é decimal.
    if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
    return Number(texto);
  }

  // Calcula total com cartão de crédito (acréscimo por taxa) e valor da parcela.
  // `taxaTexto` aceita tanto "12,5" (formato BR) quanto "12.5" (formato EN).
  // Também remove separador de milhar quando presente:
  //   "1.234,56" → 1234.56
  //   "12,5"     → 12.5
  //   "12.5"     → 12.5
  //   ""         → taxaValida = false (taxa tratada como 0)
  function calcularPagamento(entrada) {
    const e = entrada || {};
    const total = Number(e.total) || 0;
    const forma = e.forma || "";
    const parcelas = Math.max(1, Number(e.parcelas) || 1);

    const taxaNumero = parseNumeroDecimal(e.taxaTexto);
    const taxaValida = Number.isFinite(taxaNumero) && taxaNumero >= 0;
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

  // ================= NÚMERO DE OS =================
  // Gera o próximo número no formato AAAA-NNNN, reiniciando a contagem por ano.
  // `historico` pode vir de `localStorage` — por isso o `Array.isArray` defensivo.
  function proximoNumeroOS(historico, ano) {
    const anoRef = ano || new Date().getFullYear();
    const lista = Array.isArray(historico) ? historico : [];
    const numeros = lista
      .map(os => String((os && os.numero) || ""))
      .filter(n => n.startsWith(anoRef + "-"))
      .map(n => parseInt(n.split("-")[1], 10) || 0);
    const proximo = numeros.reduce((max, n) => (n > max ? n : max), 0) + 1;
    return `${anoRef}-${String(proximo).padStart(4, "0")}`;
  }

  return {
    escapeHTML, sha256, validarCPF, mascaraCPF, mascaraTelefone,
    normalizarWhatsapp, whatsappValido, horarioComercialValido,
    normalizarTexto, parseNumeroDecimal, calcularPagamento, proximoNumeroOS
  };
});
/* #endregion [BLOCO 04: PAGAMENTO, NÚMERO DE OS E EXPORTAÇÃO] - FIM */