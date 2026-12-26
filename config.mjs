// Fonte única da versão do sistema. Toda entrega/publicação sobe este valor;
// rodapé, checagens de publicação, QA e testes leem daqui.
export const VERSAO_SISTEMA = "1.34.3";

// Configuração explícita por ambiente. Não consulta DOM nem instala globais.
export function criarConfiguracao(
  laboratorio = false,
  baseRecursos = "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
) {
  const CONFIG = Object.freeze({
    versao: VERSAO_SISTEMA + (laboratorio ? " · Dark Tech" : ""),

    // ================= IDENTIDADE E CONTATO =================
    numeroWhatsapp: "5551997371944",
    pix: "+55 51 99737 1944",
    cnpj: "023.349.620-31",
    telefoneContato: "(51) 99737-1944",
    emailContato: "f5tecat@gmail.com",
    enderecoEmpresa: "Arroio Seco - CEP 95585-000 - Arroio do Sal",

    // ================= BLOQUEIO VISUAL (NÃO É AUTENTICAÇÃO) =================
    // Tudo neste app é público. Este hash não protege dados contra acesso local.
    senhaAbasHash:
      "07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0",

    // ================= ARMAZENAMENTO LOCAL (LGPD) =================
    storageKey: laboratorio
      ? "f5tec_darktech_os_history_v1"
      : "f5tec_os_history_v1",
    rascunhoKey: laboratorio
      ? "f5tec_darktech_os_rascunho_v1"
      : "f5tec_os_rascunho_v1",
    fotosRascunhoDB: laboratorio
      ? "f5tec_darktech_fotos_rascunho_v1"
      : "f5tec_fotos_rascunho_v1",

    // ================= URLS E REDES SOCIAIS =================
    urlBaseOficial: laboratorio
      ? new URL("./dark-tech/", baseRecursos).href
      : "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
    linkAvaliacaoGoogle: "https://g.page/r/CSPCqTNIEUqoEAE/review",
    politicaPrivacidade: "./politica-privacidade.html",
    redesSociais: Object.freeze({
      instagram: "https://instagram.com/f5tecat",
      tiktok: "https://tiktok.com/@f5tecat",
      youtube: "https://www.youtube.com/@F5Tecat",
      whatsapp: "https://wa.me/5551997371944",
      cadastro: "https://forms.gle/ER2tGvcLwse9np1w7",
      google: "https://g.page/r/CSPCqTNIEUqoEAE/review",
    }),

    // ================= REGRAS FINANCEIRAS =================
    taxaDiagnostico: 50,
    valorKm: 1,
    taxaDeslocamentoArroioDoSal: 30,
    taxaCartaoPadrao: 3.08,
    taxasParcelamento: Object.freeze({
      1: 3.08,
      2: 10.74,
      3: 12.09,
      4: 12.45,
      5: 14.76,
      6: 15.01,
      7: 16.96,
      8: 17.2,
      9: 19.55,
      10: 20.46,
      11: 20.73,
      12: 22.02,
      13: 23.13,
      14: 24.25,
      15: 25.36,
      16: 26.48,
      17: 27.59,
      18: 28.7,
    }),

    // ================= TEXTOS DE NEGÓCIO =================
    solucaoManutencaoCompleta:
      "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",

    // ================= STATUS DO HISTÓRICO =================
    // As chaves legadas são preservadas; grupos e rótulos são apenas apresentação.
    statusOS: Object.freeze([
      Object.freeze({
        key: "Pré-Check-in Recebido",
        label: "Pré-Check-in Recebido (Aguardando Confirmação)",
        grupo: "1. Triagem e Check-in",
        badge: "Agendamento",
      }),
      Object.freeze({
        key: "Agendamento Pendente",
        label: "Em agendamento (aguardando confirmação)",
        grupo: "1. Triagem e Check-in",
        badge: "Agendamento",
      }),
      Object.freeze({
        key: "Agendamento",
        label: "Agendamento Confirmado (Coleta / Balcão)",
        grupo: "1. Triagem e Check-in",
        badge: "Agendamento",
      }),
      Object.freeze({
        key: "Recebido na Bancada",
        label: "Coletado / Recebido na Bancada",
        grupo: "1. Triagem e Check-in",
        badge: "EmDiagnostico",
      }),
      Object.freeze({
        key: "Em Diagnóstico",
        label: "Em Vistoria Fotográfica e Diagnóstico",
        grupo: "2. Vistoria e Diagnóstico",
        badge: "EmDiagnostico",
      }),
      Object.freeze({
        key: "Laudo Preliminar Concluído",
        label: "Laudo Preliminar Concluído",
        grupo: "2. Vistoria e Diagnóstico",
        badge: "EmDiagnostico",
      }),
      Object.freeze({
        key: "Em Orçamento",
        label: "Pré-Orçamento Enviado (Aguardando Seleção)",
        grupo: "3. Orçamento e Aprovação",
        badge: "EmOrcamento",
      }),
      Object.freeze({
        key: "Orçamento Final Enviado",
        label: "Orçamento Final Enviado",
        grupo: "3. Orçamento e Aprovação",
        badge: "EmOrcamento",
      }),
      Object.freeze({
        key: "Aprovado",
        label: "Orçamento Aprovado",
        grupo: "3. Orçamento e Aprovação",
        badge: "Aprovado",
      }),
      Object.freeze({
        key: "Reprovado",
        label: "Recusado pelo Cliente",
        grupo: "3. Orçamento e Aprovação",
        badge: "Reprovado",
      }),
      Object.freeze({
        key: "Aguardando Peça",
        label: "Aguardando Peça",
        grupo: "4. Execução e Check-out",
        badge: "AguardandoPeca",
      }),
      Object.freeze({
        key: "Em Manutenção",
        label: "Em Manutenção",
        grupo: "4. Execução e Check-out",
        badge: "EmManutencao",
      }),
      Object.freeze({
        key: "Check-out Concluído",
        label: "Check-out Concluído (Aguardando Retirada / Entrega)",
        grupo: "4. Execução e Check-out",
        badge: "AgendamentoEntrega",
      }),
      Object.freeze({
        key: "Agendamento de Entrega",
        label: "Tele-entrega Agendada",
        grupo: "4. Execução e Check-out",
        badge: "AgendamentoEntrega",
      }),
      Object.freeze({
        key: "Entregue",
        label: "Entregue / Comodato Recolhido",
        grupo: "5. Histórico e Encerramento",
        badge: "Concluido",
      }),
      Object.freeze({
        key: "Concluído",
        label: "OS Encerrada (Concluída)",
        grupo: "5. Histórico e Encerramento",
        badge: "Concluido",
      }),
      Object.freeze({
        key: "Sem Reparo",
        label: "Sem Reparo / Inviável",
        grupo: "5. Histórico e Encerramento",
        badge: "Reprovado",
      }),
      Object.freeze({
        key: "Cancelado",
        label: "Atendimento Cancelado",
        grupo: "5. Histórico e Encerramento",
        badge: "Reprovado",
      }),
    ]),
  });

  return CONFIG;
}
export default criarConfiguracao();
