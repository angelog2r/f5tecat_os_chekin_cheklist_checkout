// Definições do atendimento e seletores fixos; sem ler DOM ou dados pessoais.
export const itensTriagem = [
  { id: "caiu", label: "Caiu?", opcoes: ["Sim", "Não", "Não sei"] },
  { id: "molhou", label: "Molhou?", opcoes: ["Sim", "Não", "Não sei"] },
  { id: "liga", label: "Liga?", opcoes: ["Sim", "Não", "Reiniciando"] },
  { id: "travado", label: "Travado?", opcoes: ["Sim", "Não"] },
  { id: "carrega", label: "Carrega?", opcoes: ["Sim", "Não"] },
  { id: "assistencia", label: "Já foi à assistência?", opcoes: ["Sim", "Não"] },
  {
    id: "comodato",
    label: "Precisa de Aparelho Reserva?",
    opcoes: ["Sim (Sujeito a disponibilidade)", "Não"],
  },
];
export const itensHardware = [
  "Aro",
  "Tampa",
  "Lentes da câmera",
  "Tela",
  "Bateria",
  "Carregamento",
  "Auricular",
  "Campainha Viva-voz",
  "Microfone 1",
  "Microfone 2",
  "Conector Fone",
  "Conector USB",
  "Câmera frontal",
  "Câmera traseira",
  "Flash",
  "Wi-Fi, Bluetooth e GPS",
  "Rede móvel",
  "Chip e cartão de memória",
  "Botão +",
  "Botão -",
  "Botão Power",
  "Botão Biometria",
  "Botão Assistente",
  "Vibracall",
  "Aproximação",
];
// Perfil funcional de bancada; sem diagnóstico/reparo em nível de placa.
export const itensHardwarePC = [
  "Carcaça",
  "Dobradiças (notebook)",
  "Tela / Monitor",
  "Teclado",
  "Touchpad",
  "Bateria (notebook)",
  "Carregamento / Fonte",
  "Alto-falantes",
  "Microfone",
  "Webcam",
  "Wi-Fi",
  "Bluetooth",
  "Rede cabeada (Ethernet)",
  "Portas USB",
  "Saída de vídeo (HDMI / DisplayPort / VGA)",
  "Armazenamento (HD / SSD)",
  "Memória RAM",
  "Ventoinha / Aquecimento",
  "Sistema operacional",
];
export const perfilDoTipo = (tipo) =>
  tipo === "PC / Notebook" ? "pc" : "movel";
export const obterItensHardware = (perfil) =>
  perfil === "pc" ? itensHardwarePC : itensHardware;
// O perfil persistido evita reinterpretar índices após edição livre de editTipo.
export const perfilDaOS = (os) =>
  os?.checklist?.perfil || perfilDoTipo(os?.aparelho?.tipo);
export const itensHardwareDaOS = (os) => obterItensHardware(perfilDaOS(os));

export const fotosEntradaIds = [
  "fotoEntrada1",
  "fotoEntrada2",
  "fotoEntrada3",
  "fotoEntrada4",
  "fotoEntrada5",
  "fotoEntrada6",
];
export const fotosSaidaCapturaIds = [
  "fotoSaida1",
  "fotoSaida2",
  "fotoSaida7",
  "fotoSaida3",
  "fotoSaida4",
  "fotoSaida5",
  "fotoSaida6",
];
export const fotosComodatoEntradaIds = [
  "comodatoFotoFrente",
  "comodatoFotoVerso",
  "comodatoFotoIMEI",
];
export const fotosComodatoSaidaIds = [
  "comodatoDevFrente",
  "comodatoDevVerso",
  "comodatoDevIMEI",
];
export const CALENDARIOS = {
  retirada: {
    titulo: "Selecionar data e horário de coleta do aparelho",
    input: "dataHoraRetirada",
    botao: "abrirCalendarioRetirada",
    valor: "valorDataHoraRetirada",
    confirmacao: "confirmacaoDataHoraRetirada",
  },
  coleta: {
    titulo: "Selecionar nova data e horário de coleta",
    input: "dataHoraColetaTecnico",
    botao: "abrirCalendarioColetaTecnico",
    valor: "valorDataHoraColetaTecnico",
    confirmacao: "confirmacaoDataHoraColetaTecnico",
  },
  agendamento: {
    titulo: "Selecionar data e horário de entrega/retirada",
    input: "dataHoraAgendamento",
    botao: "abrirCalendarioAgendamento",
    valor: "valorDataHoraAgendamento",
    confirmacao: "confirmacaoDataHoraAgendamento",
  },
};

// Identificação declarada na entrada; não é cadastro de estoque nem autenticação.
// identificacaoAparelho é apenas transporte legado oculto; a operação identifica por foto.
export const camposEntradaAparelho = Object.freeze([
  Object.freeze({
    id: "identificacaoAparelho",
    chave: "identificacao",
    limite: 128,
    rotulo: "IMEI / número de série",
  }),
  Object.freeze({
    id: "estadoEntrada",
    chave: "estadoEntrada",
    limite: 2000,
    rotulo: "Estado informado na entrada",
  }),
  Object.freeze({
    id: "acessoriosEntrada",
    chave: "acessoriosEntrada",
    limite: 1000,
    rotulo: "Acessórios informados na entrada",
  }),
]);

export const rotuloIdentificacaoAparelho = (tipo) =>
  tipo === "PC / Notebook"
    ? "Número de série / etiqueta"
    : "IMEI / número de série";

export function detalhesEntradaAparelho(aparelho = {}) {
  return camposEntradaAparelho
    .filter(
      ({ chave }) =>
        typeof aparelho[chave] === "string" && aparelho[chave].trim(),
    )
    .map(({ chave, rotulo }) => [
      chave === "identificacao"
        ? rotuloIdentificacaoAparelho(aparelho.tipo)
        : rotulo,
      aparelho[chave],
    ]);
}
