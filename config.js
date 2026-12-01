/* #region [BLOCO 01: CONFIGURAÇÃO CENTRAL, CONTATO, SEGURANÇA E REGRAS] - INÍCIO */
/**
 * Configuração centralizada da F5TEC.
 * Fonte única de verdade para contatos, taxas oficiais, URLs, status e
 * parâmetros de segurança. Nenhum preço de peça/serviço é definido aqui:
 * os valores são informados pelo técnico em cada OS (LGPD: minimização).
 *
 * Conformidade:
 *  - ISO/IEC 25010 (manutenibilidade, confiabilidade): separação de dados e lógica.
 *  - LGPD Art. 6 e 46: minimização e segurança no armazenamento local.
 *  - WCAG 2.2 AA: textos neutros, sem jargão.
 */
(function (root) {
  "use strict";

  const CONFIG = Object.freeze({
    versao: "1.2.0",

    // ================= IDENTIDADE E CONTATO =================
    numeroWhatsapp: "5551997371944",
    pix: "+55 51 99737 1944",
    cnpj: "023.349.620-31",
    telefoneContato: "(51) 99737-1944",
    enderecoEmpresa: "Arroio Seco - CEP 95585-000 - Arroio do Sal",

    // ================= SEGURANÇA =================
    /**
     * Hash SHA-256 da senha de acesso às abas protegidas.
     * Limitação conhecida: SHA-256 sem salt é vulnerável a rainbow tables.
     * Mitigação recomendada: migrar para PBKDF2/Argon2 em versão futura.
     */
    senhaAbasHash: "07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0",

    // ================= ARMAZENAMENTO LOCAL (LGPD) =================
    storageKey: "f5tec_os_history_v1",
    rascunhoKey: "f5tec_os_rascunho_v1",

    // ================= URLS =================
    urlBaseOficial: "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
    linkAvaliacaoGoogle: "https://search.google.com/local/writereview?placeid=ChIJKU3iRYVrtGsRI8KpM0gRSqg&source=g.page.m._&laa=merchant-review-solicitation",
    /**
     * URL pública da política de privacidade (LGPD Art. 9 e 18).
     * Aponta para a página estática empacotada com o sistema.
     */
    politicaPrivacidade: "./politica-privacidade.html",

    // ================= REGRAS FINANCEIRAS =================
    taxaDiagnostico: 50,
    valorKm: 1,
    taxaDeslocamentoArroioDoSal: 30,
    taxaCartaoPadrao: 3.08,
    taxasParcelamento: Object.freeze({
      1: 3.08, 2: 10.74, 3: 12.09, 4: 12.45, 5: 14.76, 6: 15.01,
      7: 16.96, 8: 17.20, 9: 19.55, 10: 20.46, 11: 20.73, 12: 22.02,
      13: 23.13, 14: 24.25, 15: 25.36, 16: 26.48, 17: 27.59, 18: 28.70
    }),

    // ================= TEXTOS DE NEGÓCIO =================
    solucaoManutencaoCompleta: "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",

    // ================= STATUS DO HISTÓRICO =================
    statusOS: Object.freeze([
      Object.freeze({ key: "Em Diagnóstico",  badge: "EmDiagnostico"  }),
      Object.freeze({ key: "Em Orçamento",    badge: "EmOrcamento"    }),
      Object.freeze({ key: "Aprovado",        badge: "Aprovado"       }),
      Object.freeze({ key: "Reprovado",       badge: "Reprovado"      }),
      Object.freeze({ key: "Aguardando Peça", badge: "AguardandoPeca" }),
      Object.freeze({ key: "Em Manutenção",   badge: "EmManutencao"   }),
      Object.freeze({ key: "Concluído",       badge: "Concluido"      })
    ])
  });

/* #endregion [BLOCO 01: CONFIGURAÇÃO CENTRAL, CONTATO, SEGURANÇA E REGRAS] - FIM */

/* #region [BLOCO 02: EXPOSIÇÃO GLOBAL E EXPORTAÇÃO NODE] - INÍCIO */
  root.F5TEC_CONFIG = CONFIG;
  if (typeof module === "object" && module.exports) module.exports = CONFIG;
})(typeof globalThis !== "undefined" ? globalThis : this);
/* #endregion [BLOCO 02: EXPOSIÇÃO GLOBAL E EXPORTAÇÃO NODE] - FIM */