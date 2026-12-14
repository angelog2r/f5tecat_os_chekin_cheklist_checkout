// Calendário civil offline. Datas locais são declaradas pela assistência, não inferidas.
export function dataCivil(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto || "")) return false;
  const [a, m, d] = texto.split("-").map(Number),
    v = new Date(a, m - 1, d, 12);
  return (
    a >= 1900 &&
    v.getFullYear() === a &&
    v.getMonth() === m - 1 &&
    v.getDate() === d
  );
}
export function pascoa(ano) {
  const a = ano % 19,
    b = Math.floor(ano / 100),
    c = ano % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return new Date(ano, Math.floor(n / 31) - 1, (n % 31) + 1, 12);
}
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function dataMovel(ano, deslocamento) {
  const d = pascoa(ano);
  d.setDate(d.getDate() + deslocamento);
  return iso(d);
}
export const REGRAS_FERIADO = [
  "data",
  "carnaval-segunda",
  "carnaval-terca",
  "corpus-christi",
];
export function avisoExpediente(data, feriados = []) {
  if (!data) return "";
  if (!dataCivil(data)) return "Data inválida.";
  const ano = Number(data.slice(0, 4));
  if (new Date(data + "T12:00:00").getDay() === 0)
    return "Domingo: não há atendimento regular. Escolha de segunda a sábado.";
  const fixos = {
    "01-01": "Confraternização Universal",
    "04-21": "Tiradentes",
    "05-01": "Dia do Trabalho",
    "09-07": "Independência",
    "10-12": "Nossa Senhora Aparecida",
    "11-02": "Finados",
    "11-15": "Proclamação da República",
    "11-20": "Consciência Negra",
    "12-25": "Natal",
  };
  if (fixos[data.slice(5)])
    return `Feriado nacional: ${fixos[data.slice(5)]}. Escolha outro dia.`;
  if (data === dataMovel(ano, -2))
    return "Sexta-feira Santa: sem atendimento no expediente padrão. Escolha outro dia.";
  const offsets = {
    "carnaval-segunda": -48,
    "carnaval-terca": -47,
    "corpus-christi": 60,
  };
  for (const f of feriados) {
    const dia =
      f.regra === "data"
        ? f.anual
          ? `${ano}${f.data.slice(4)}`
          : f.data
        : dataMovel(ano, offsets[f.regra]);
    if (data === dia) return `Fechamento local: ${f.nome}. Escolha outro dia.`;
  }
  return "";
}
