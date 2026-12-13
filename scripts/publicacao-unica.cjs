"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { arquivos, republicar } = require("./publicacao-local.cjs");
const VERSAO = "1.26.0",
  RECUPERACAO = "recuperacao/antes-1.26.0";
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const reservado = (f) => /^(homologacao|recuperacao)\//.test(f);
function destinoSeguro(origens, destino) {
  for (const a of origens.map((p) => path.resolve(p))) {
    const b = path.resolve(destino);
    if (a === b || a.startsWith(b + path.sep) || b.startsWith(a + path.sep))
      throw new Error("Destino destrutivo recusado.");
  }
  if (fs.existsSync(destino)) throw new Error("Destino já existe.");
}
function copiar(origem, destino, f, alvo = f) {
  fs.mkdirSync(path.dirname(path.join(destino, alvo)), { recursive: true });
  fs.copyFileSync(path.join(origem, f), path.join(destino, alvo));
}
function preparar(origem, build, destino) {
  destinoSeguro([origem, build], destino);
  const antigos = arquivos(origem),
    novos = arquivos(build);
  if (
    !fs
      .readFileSync(path.join(origem, "config.mjs"), "utf8")
      .includes('versao: "1.25.0"')
  )
    throw new Error("Origem precisa ser produção 1.25.0.");
  if (
    !fs
      .readFileSync(path.join(build, "config.mjs"), "utf8")
      .includes('versao: "1.26.0"')
  )
    throw new Error("Build precisa ser 1.26.0.");
  if (antigos.some((f) => f.startsWith(RECUPERACAO + "/")))
    throw new Error("Recuperação desta release já existe.");
  if (
    JSON.stringify([...novos].sort()) !==
    JSON.stringify([...require("./public-files.cjs")].sort())
  )
    throw new Error("Lista pública divergente.");
  const redirect = fs.readFileSync(
    path.join(build, "dark-tech/index.html"),
    "utf8",
  );
  if (
    !redirect.includes("endereco-principal.mjs?v=26") ||
    redirect.includes("app-entry.mjs")
  )
    throw new Error("Segundo aplicativo recusado.");
  // Valida toda a publicação anterior e sua recuperação, sem executá-la.
  const temp = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "f5tec-origem-unica-"),
  );
  try {
    const raiz = path.join(temp, "raiz");
    fs.mkdirSync(raiz);
    for (const f of antigos.filter((f) => !reservado(f)))
      copiar(origem, raiz, f);
    republicar(origem, raiz, path.join(temp, "validada"));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  const cfg = fs.readFileSync(path.join(build, "config.mjs"), "utf8");
  for (const chave of [
    "f5tec_os_history_v1",
    "f5tec_os_rascunho_v1",
    "f5tec_fotos_rascunho_v1",
  ])
    if (!cfg.includes('"' + chave + '"'))
      throw new Error("Chave principal alterada.");
  fs.cpSync(origem, destino, { recursive: true });
  for (const f of antigos.filter((f) => !reservado(f))) {
    copiar(origem, path.join(destino, RECUPERACAO, "site"), f, f + ".snapshot");
    fs.unlinkSync(path.join(destino, f));
  }
  for (const f of novos) copiar(build, destino, f);
  const manifesto = {
    formato: 1,
    versao: VERSAO,
    anteriores: antigos
      .filter((f) => !reservado(f))
      .map((arquivo) => ({
        arquivo,
        sha256: hash(fs.readFileSync(path.join(origem, arquivo))),
      })),
    atuais: novos.map((arquivo) => ({
      arquivo,
      sha256: hash(fs.readFileSync(path.join(destino, arquivo))),
    })),
    preservados: antigos.filter(reservado).map((arquivo) => ({
      arquivo,
      sha256: hash(fs.readFileSync(path.join(origem, arquivo))),
    })),
  };
  for (const r of manifesto.preservados)
    if (hash(fs.readFileSync(path.join(destino, r.arquivo))) !== r.sha256)
      throw new Error("Preservação divergente.");
  fs.writeFileSync(
    path.join(destino, RECUPERACAO, "manifesto.json"),
    JSON.stringify(manifesto, null, 2) + "\n",
  );
  return {
    versao: VERSAO,
    arquivos: novos.length,
    preservados: manifesto.preservados.length,
  };
}
function restaurar(origem, destino, confirmacao) {
  destinoSeguro([origem], destino);
  arquivos(origem);
  if (confirmacao !== "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE")
    throw new Error("Confirme backup separado dos dados atuais.");
  const m = JSON.parse(
    fs.readFileSync(path.join(origem, RECUPERACAO, "manifesto.json"), "utf8"),
  );
  if (m.formato !== 1 || m.versao !== VERSAO)
    throw new Error("Manifesto incompatível.");
  for (const [lista, base, sufixo, areaReservada] of [
    [m.anteriores, path.join(origem, RECUPERACAO, "site"), ".snapshot", false],
    [m.atuais, origem, "", false],
    [m.preservados, origem, "", true],
  ]) {
    const vistos = new Set();
    if (!Array.isArray(lista) || !lista.length) throw new Error("Lista vazia.");
    for (const r of lista) {
      if (
        !r ||
        typeof r.arquivo !== "string" ||
        !/^[a-zA-Z0-9_./-]+$/.test(r.arquivo) ||
        r.arquivo.split("/").some((v) => !v || v === "." || v === "..") ||
        reservado(r.arquivo) !== areaReservada ||
        vistos.has(r.arquivo) ||
        !/^[a-f0-9]{64}$/.test(r.sha256)
      )
        throw new Error("Caminho/hash inválido.");
      vistos.add(r.arquivo);
      if (
        hash(fs.readFileSync(path.join(base, r.arquivo + sufixo))) !== r.sha256
      )
        throw new Error("Integridade divergente.");
    }
  }
  const esperados = [
    ...m.atuais.map((r) => r.arquivo),
    ...m.preservados.map((r) => r.arquivo),
    ...m.anteriores.map(
      (r) => RECUPERACAO + "/site/" + r.arquivo + ".snapshot",
    ),
    RECUPERACAO + "/manifesto.json",
  ].sort();
  if (JSON.stringify(arquivos(origem).sort()) !== JSON.stringify(esperados))
    throw new Error("Lista de publicação divergente.");
  fs.cpSync(origem, destino, { recursive: true });
  for (const r of m.atuais) fs.unlinkSync(path.join(destino, r.arquivo));
  for (const r of m.anteriores)
    copiar(
      path.join(origem, RECUPERACAO, "site"),
      destino,
      r.arquivo + ".snapshot",
      r.arquivo,
    );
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
module.exports = { preparar, restaurar, RECUPERACAO };
