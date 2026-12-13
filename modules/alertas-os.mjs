import { resumoOperacional, operacaoEncerrada } from "./operacao-os.mjs?v=15";
// Avisos derivados, só na área da equipe; não notifica cliente nem muda etapa.
export function calcularAlertasOS(ordens, agora = new Date()) {
  const itens = [];
  for (const os of ordens) {
    if (operacaoEncerrada(os)) continue;
    const r = resumoOperacional(os, agora);
    if (r.parada || r.atrasoDias > 0)
      itens.push({
        numero: os.numero,
        etapa: r.etapa,
        atrasoDias: r.atrasoDias,
        diasParada: r.diasParada,
        motivo: r.parada?.motivo || "",
        parada: Boolean(r.parada),
      });
  }
  itens.sort(
    (a, b) =>
      b.atrasoDias - a.atrasoDias ||
      b.diasParada - a.diasParada ||
      a.numero.localeCompare(b.numero),
  );
  return {
    atrasadas: itens.filter((i) => i.atrasoDias > 0).length,
    paradas: itens.filter((i) => i.parada).length,
    itens,
  };
}
