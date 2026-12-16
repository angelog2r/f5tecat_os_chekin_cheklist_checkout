"use strict";
// Modo sombra (cópia em segundo plano) 1.28.0; preserva publicadores e
// snapshots históricos das camadas anteriores.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  os = require("node:os");
const { arquivos } = require("./publicacao-local.cjs");
const anterior = require("./publicacao-menu-pagina.cjs");
const RECUPERACAO = "recuperacao/antes-nuvem-sombra";
const MANIFESTO_ANTERIOR = "recuperacao/antes-menu-pagina/manifesto.json";
// Origem autenticada pelo digest fixo do artefato Pages e baseline de raiz.
const BASELINE = require("./producao-menu-pagina-1275-raiz.json");
const SHA_ANTERIOR = "pages-run-49830998990";
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const reservado = (f) => /^(homologacao|recuperacao)\//.test(f);
function caminho(f) {
  if (
    typeof f !== "string" ||
    !/^[a-zA-Z0-9_./-]+$/.test(f) ||
    f.split("/").some((v) => !v || v === "." || v === "..")
  )
    throw new Error("Caminho inválido.");
  return f;
}
function destinoSeguro(origens, destino) {
  const b = path.resolve(destino);
  for (const origem of origens) {
    const a = path.resolve(origem);
    if (a === b || a.startsWith(b + path.sep) || b.startsWith(a + path.sep))
      throw new Error("Destino destrutivo recusado.");
  }
  if (fs.existsSync(destino)) throw new Error("Destino já existe.");
}
function copiar(origem, destino, f, alvo = f) {
  fs.mkdirSync(path.dirname(path.join(destino, alvo)), { recursive: true });
  fs.copyFileSync(path.join(origem, f), path.join(destino, alvo));
}
function conferirAnterior(origem) {
  const m = JSON.parse(
    fs.readFileSync(path.join(origem, MANIFESTO_ANTERIOR), "utf8"),
  );
  const registros = (lista) =>
    JSON.stringify(
      [...lista].sort((a, b) => a.arquivo.localeCompare(b.arquivo, "en")),
    );
  if (registros(m.atuais) !== registros(BASELINE.atuais))
    throw new Error("Raiz da produção anterior divergente do merge publicado.");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-origem-sombra-"));
  try {
    anterior.restaurar(
      origem,
      path.join(temp, "retorno"),
      "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE",
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
function preparar(origem, build, destino) {
  destinoSeguro([origem, build], destino);
  conferirAnterior(origem);
  const antigos = arquivos(origem),
    novos = arquivos(build);
  if (antigos.some((f) => f.startsWith(RECUPERACAO + "/")))
    throw new Error("Recuperação desta entrega já existe.");
  if (
    JSON.stringify([...novos].sort()) !==
    JSON.stringify([...require("./public-files.cjs")].sort())
  )
    throw new Error("Lista pública divergente.");
  const cfg = fs.readFileSync(path.join(build, "config.mjs"), "utf8");
  for (const texto of [
    'versao: "1.28.0"',
    '"f5tec_os_history_v1"',
    '"f5tec_os_rascunho_v1"',
    '"f5tec_fotos_rascunho_v1"',
  ])
    if (!cfg.includes(texto))
      throw new Error("Versão ou namespace principal divergente.");
  const html = fs.readFileSync(
    path.join(build, "dark-tech/index.html"),
    "utf8",
  );
  if (
    !html.includes("endereco-principal.mjs?v=26") ||
    html.includes("app-entry.mjs")
  )
    throw new Error("Segundo aplicativo recusado.");
  fs.cpSync(origem, destino, { recursive: true });
  for (const f of antigos.filter((f) => !reservado(f))) {
    copiar(origem, path.join(destino, RECUPERACAO, "site"), f, f + ".snapshot");
    fs.unlinkSync(path.join(destino, f));
  }
  for (const f of novos) copiar(build, destino, f);
  const registros = (base, lista) =>
    lista.map((arquivo) => ({
      arquivo,
      sha256: hash(fs.readFileSync(path.join(base, arquivo))),
    }));
  const m = {
    formato: 1,
    entrega: "nuvem-sombra",
    origemManifesto: SHA_ANTERIOR,
    anteriores: registros(
      origem,
      antigos.filter((f) => !reservado(f)),
    ),
    atuais: registros(build, novos),
    preservados: registros(origem, antigos.filter(reservado)),
  };
  fs.writeFileSync(
    path.join(destino, RECUPERACAO, "manifesto.json"),
    JSON.stringify(m, null, 2) + "\n",
  );
  return {
    entrega: m.entrega,
    arquivos: novos.length,
    preservados: m.preservados.length,
  };
}
function restaurar(origem, destino, confirmacao) {
  destinoSeguro([origem], destino);
  if (confirmacao !== "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE")
    throw new Error("Confirme backup separado dos dados atuais.");
  const lista = arquivos(origem),
    m = JSON.parse(
      fs.readFileSync(path.join(origem, RECUPERACAO, "manifesto.json"), "utf8"),
    );
  if (
    m.formato !== 1 ||
    m.entrega !== "nuvem-sombra" ||
    m.origemManifesto !== SHA_ANTERIOR
  )
    throw new Error("Manifesto incompatível.");
  const esperados = [RECUPERACAO + "/manifesto.json"];
  for (const [itens, base, sufixo, reserva] of [
    [m.anteriores, path.join(origem, RECUPERACAO, "site"), ".snapshot", false],
    [m.atuais, origem, "", false],
    [m.preservados, origem, "", true],
  ]) {
    if (!Array.isArray(itens) || !itens.length) throw new Error("Lista vazia.");
    const vistos = new Set();
    for (const r of itens) {
      caminho(r?.arquivo);
      if (
        vistos.has(r.arquivo) ||
        reservado(r.arquivo) !== reserva ||
        !/^[a-f0-9]{64}$/.test(r.sha256) ||
        r.arquivo.startsWith(RECUPERACAO + "/")
      )
        throw new Error("Caminho/hash inválido.");
      vistos.add(r.arquivo);
      if (
        hash(fs.readFileSync(path.join(base, r.arquivo + sufixo))) !== r.sha256
      )
        throw new Error("Integridade divergente: " + r.arquivo);
      esperados.push(
        (sufixo ? RECUPERACAO + "/site/" : "") + r.arquivo + sufixo,
      );
    }
  }
  if (JSON.stringify([...lista].sort()) !== JSON.stringify(esperados.sort()))
    throw new Error("Lista da publicação divergente.");
  fs.cpSync(origem, destino, { recursive: true });
  for (const r of m.atuais) fs.unlinkSync(path.join(destino, r.arquivo));
  for (const r of m.anteriores)
    copiar(
      path.join(origem, RECUPERACAO, "site"),
      destino,
      r.arquivo + ".snapshot",
      r.arquivo,
    );
  fs.rmSync(path.join(destino, RECUPERACAO), { recursive: true });
  conferirAnterior(destino);
  return { restaurados: m.anteriores.length };
}
if (require.main === module) {
  const [acao, a, b, c] = process.argv.slice(2);
  if (acao === "preparar") console.log(preparar(a, b, c));
  else if (acao === "restaurar") console.log(restaurar(a, b, c));
  else
    throw new Error(
      "Use preparar origem build destino ou restaurar atual destino ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE.",
    );
}
module.exports = {
  preparar,
  restaurar,
  conferirAnterior,
  caminho,
  hash,
  RECUPERACAO,
  MANIFESTO_ANTERIOR,
  SHA_ANTERIOR,
};
