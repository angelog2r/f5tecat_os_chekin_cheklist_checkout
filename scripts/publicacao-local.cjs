"use strict";
// Publica somente arquivos do site. Nunca lê/apaga dados dos navegadores.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const VERSAO = "1.25.0";
const RECUPERACAO = "recuperacao/antes-" + VERSAO;
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
function arquivos(dir, base = "") {
  return fs
    .readdirSync(path.join(dir, base), { withFileTypes: true })
    .flatMap((e) => {
      const f = path.posix.join(base, e.name);
      if (e.isSymbolicLink()) throw new Error("Link simbólico recusado.");
      return e.isDirectory() ? arquivos(dir, f) : [f];
    });
}
const reservado = (f) => /^(homologacao|recuperacao)\//.test(f);
function conferirDestino(origens, destino) {
  for (const origem of origens) {
    const a = path.resolve(origem),
      b = path.resolve(destino);
    if (b === a || b.startsWith(a + path.sep) || a.startsWith(b + path.sep))
      throw new Error(
        "Destino não pode coincidir, conter ou estar dentro de uma origem.",
      );
  }
  if (fs.existsSync(destino)) throw new Error("Destino já existe.");
}
function copiar(origem, destino, f, alvo = f) {
  fs.mkdirSync(path.dirname(path.join(destino, alvo)), { recursive: true });
  fs.copyFileSync(path.join(origem, f), path.join(destino, alvo));
}
function preparar(origem, build, destino) {
  conferirDestino([origem, build], destino);
  const anteriores = arquivos(origem),
    novos = arquivos(build);
  for (const f of ["index.html", "config.mjs", "dark-tech/index.html"])
    if (!anteriores.includes(f) || !novos.includes(f))
      throw new Error("Origem/build incompleto: " + f);
  if (!anteriores.includes("homologacao/1.24.3/index.html"))
    throw new Error("Origem sem homologação 1.24.3 publicada.");
  if (anteriores.some((f) => f.startsWith(RECUPERACAO + "/")))
    throw new Error("Release já preparada; não sobrescrever recuperação.");
  const config = fs.readFileSync(path.join(build, "config.mjs"), "utf8");
  if (
    !config.includes('versao: "' + VERSAO + '"') ||
    config.includes("f5tec_homologacao_")
  )
    throw new Error("Build deve ser produção local " + VERSAO + ".");
  const permitidos = new Set(require("./public-files.cjs"));
  if (novos.some((f) => reservado(f) || !permitidos.has(f)))
    throw new Error("Build fora da lista pública ou em caminho reservado.");
  const configAnterior = fs.readFileSync(
    path.join(origem, "config.mjs"),
    "utf8",
  );
  if (!configAnterior.includes('versao: "1.18.4"'))
    throw new Error(
      "A origem precisa ser a produção 1.18.4 preservada, não outro site.",
    );
  for (const chave of ["storageKey", "rascunhoKey", "fotosRascunhoDB"]) {
    const regex = new RegExp(
      chave + ':\\s*laboratorio\\s*\\?\\s*"([^"\\n]+)"\\s*:\\s*"([^"\\n]+)"',
    );
    const antes = configAnterior.match(regex),
      depois = config.match(regex);
    if (!antes || !depois || antes[1] !== depois[1] || antes[2] !== depois[2])
      throw new Error("Contrato de armazenamento alterado: " + chave);
  }
  // Não reutilizar URL de script/CSS alterado ao atualizar uma origem já em uso.
  for (const html of ["index.html", "dark-tech/index.html"]) {
    const antes = fs.readFileSync(path.join(origem, html), "utf8");
    const depois = fs.readFileSync(path.join(build, html), "utf8");
    const refs = [
      ...antes.matchAll(
        /(?:src|href)="([^"#]+\.(?:css|mjs|js)(?:\?[^"#]*)?)"/g,
      ),
    ].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|\/\/)/.test(ref)) continue;
      const f = path.posix.normalize(
        path.posix.join(path.posix.dirname(html), ref.split("?")[0]),
      );
      if (!anteriores.includes(f) || !novos.includes(f)) continue;
      if (
        !fs
          .readFileSync(path.join(origem, f))
          .equals(fs.readFileSync(path.join(build, f))) &&
        depois.includes('"' + ref + '"')
      )
        throw new Error("Asset alterado reutiliza URL de cache: " + f);
    }
  }
  const antigosRaiz = anteriores.filter((f) => !reservado(f));
  fs.cpSync(origem, destino, { recursive: true });
  const backup = path.join(destino, RECUPERACAO, "site");
  for (const f of antigosRaiz) {
    // Extensão neutra: cópia não inicia outra versão do app no mesmo storage.
    copiar(origem, backup, f, f + ".snapshot");
    fs.unlinkSync(path.join(destino, f));
  }
  for (const f of novos) copiar(build, destino, f);
  for (const f of anteriores.filter(reservado))
    if (
      !fs
        .readFileSync(path.join(origem, f))
        .equals(fs.readFileSync(path.join(destino, f)))
    )
      throw new Error("Arquivo anterior alterado: " + f);
  const manifesto = {
    formato: 1,
    versao: VERSAO,
    aviso:
      "Cópia de ARQUIVOS PÚBLICOS, não backup das OS do navegador. Antes de reverter código, exporte os dados atuais: versão antiga pode não compreender registros novos.",
    anteriores: antigosRaiz.map((f) => ({
      arquivo: f,
      sha256: hash(fs.readFileSync(path.join(backup, f + ".snapshot"))),
    })),
    atuais: novos.map((f) => ({
      arquivo: f,
      sha256: hash(fs.readFileSync(path.join(destino, f))),
    })),
    preservados: anteriores.filter(reservado).map((f) => ({
      arquivo: f,
      sha256: hash(fs.readFileSync(path.join(destino, f))),
    })),
  };
  fs.writeFileSync(
    path.join(destino, RECUPERACAO, "manifesto.json"),
    JSON.stringify(manifesto, null, 2) + "\n",
  );
  return {
    versao: VERSAO,
    arquivos: novos.length,
    preservados: manifesto.preservados.length,
    recuperacao: RECUPERACAO,
  };
}
function validarLista(lista) {
  if (!Array.isArray(lista) || !lista.length)
    throw new Error("Manifesto sem arquivos.");
  const vistos = new Set();
  for (const r of lista) {
    if (
      !r ||
      typeof r.arquivo !== "string" ||
      !/^[a-zA-Z0-9_./-]+$/.test(r.arquivo) ||
      r.arquivo.startsWith("/") ||
      r.arquivo.split("/").some((p) => !p || p === "." || p === "..") ||
      !/^[a-f0-9]{64}$/.test(r.sha256) ||
      vistos.has(r.arquivo)
    )
      throw new Error("Caminho/hash inválido no manifesto.");
    vistos.add(r.arquivo);
  }
}
function restaurar(atual, destino, confirmacao) {
  if (confirmacao !== "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE")
    throw new Error(
      "Exige confirmação de backup separado dos dados do navegador.",
    );
  conferirDestino([atual], destino);
  const lista = arquivos(atual); // Recusa links antes de qualquer cópia.
  const m = JSON.parse(
    fs.readFileSync(path.join(atual, RECUPERACAO, "manifesto.json"), "utf8"),
  );
  if (m.formato !== 1 || m.versao !== VERSAO)
    throw new Error("Manifesto incompatível.");
  for (const l of [m.anteriores, m.atuais]) {
    validarLista(l);
    if (l.some((r) => reservado(r.arquivo)))
      throw new Error("Manifesto não pode modificar caminhos reservados.");
  }
  for (const [registros, base, sufixo] of [
    [m.anteriores, path.join(atual, RECUPERACAO, "site"), ".snapshot"],
    [m.atuais, atual, ""],
  ])
    for (const r of registros)
      if (
        hash(fs.readFileSync(path.join(base, r.arquivo + sufixo))) !== r.sha256
      )
        throw new Error("Integridade divergente: " + r.arquivo);
  const existentes = lista.filter((f) => !reservado(f));
  if (
    JSON.stringify(existentes.sort()) !==
    JSON.stringify(m.atuais.map((r) => r.arquivo).sort())
  )
    throw new Error(
      "Raiz mudou desde a publicação; recuse restauração automática.",
    );
  fs.cpSync(atual, destino, { recursive: true });
  for (const r of m.atuais) fs.unlinkSync(path.join(destino, r.arquivo));
  for (const r of m.anteriores)
    copiar(
      path.join(atual, RECUPERACAO, "site"),
      destino,
      r.arquivo + ".snapshot",
      r.arquivo,
    );
  return { restaurados: m.anteriores.length, aviso: m.aviso };
}
// Republicação administrativa da MESMA aplicação após integração na main.
// Não é caminho para atualizar código: qualquer diferença pública exige release nova.
function republicar(atual, build, destino) {
  conferirDestino([atual, build], destino);
  const existentes = arquivos(atual),
    novos = arquivos(build);
  const raiz = existentes.filter((f) => !reservado(f)).sort();
  const permitidos = new Set(require("./public-files.cjs"));
  if (
    novos.some((f) => reservado(f) || !permitidos.has(f)) ||
    JSON.stringify(raiz) !== JSON.stringify([...novos].sort())
  )
    throw new Error("Republicação exige a mesma lista de arquivos públicos.");
  for (const f of novos)
    if (
      !fs
        .readFileSync(path.join(atual, f))
        .equals(fs.readFileSync(path.join(build, f)))
    )
      throw new Error("Republicação recusa alteração de código público: " + f);
  const m = JSON.parse(
    fs.readFileSync(path.join(atual, RECUPERACAO, "manifesto.json"), "utf8"),
  );
  validarLista(m.preservados);
  validarLista(m.anteriores);
  for (const r of m.preservados) {
    if (!reservado(r.arquivo))
      throw new Error("Manifesto preservado fora da área reservada.");
    if (hash(fs.readFileSync(path.join(atual, r.arquivo))) !== r.sha256)
      throw new Error(
        "Homologação/recuperação preservada divergente: " + r.arquivo,
      );
  }
  const esperados = [
    ...raiz,
    ...m.preservados.map((r) => r.arquivo),
    ...m.anteriores.map(
      (r) => RECUPERACAO + "/site/" + r.arquivo + ".snapshot",
    ),
    RECUPERACAO + "/manifesto.json",
  ].sort();
  if (JSON.stringify([...existentes].sort()) !== JSON.stringify(esperados))
    throw new Error("Arquivos reservados divergentes do manifesto.");
  const temporario = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "f5tec-republicacao-"),
  );
  try {
    restaurar(
      atual,
      path.join(temporario, "retorno"),
      "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE",
    );
  } finally {
    fs.rmSync(temporario, { recursive: true, force: true });
  }
  fs.cpSync(atual, destino, { recursive: true });
  return {
    versao: VERSAO,
    republicacaoIdentica: true,
    arquivos: existentes.length,
  };
}
if (require.main === module) {
  const [acao, a, b, c] = process.argv.slice(2);
  if (acao === "preparar" && a && b && c) console.log(preparar(a, b, c));
  else if (acao === "republicar" && a && b && c)
    console.log(republicar(a, b, c));
  else if (acao === "restaurar" && a && b && c) console.log(restaurar(a, b, c));
  else
    throw new Error(
      "Uso: publicacao-local.cjs preparar origem build destino | republicar atual build destino | restaurar atual destino ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE",
    );
}
module.exports = {
  preparar,
  republicar,
  restaurar,
  arquivos,
  VERSAO,
  RECUPERACAO,
};
