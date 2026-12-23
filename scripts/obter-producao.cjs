"use strict";
// Artefato da última publicação legítima do GitHub Pages (âncora verificada ->
// deployment vivo -> main), sem acessar dados de usuários. A extração valida
// metadados, digest SHA-256 e caminhos antes de qualquer cópia.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { execFileSync } = require("node:child_process");
const { hash, arquivos } = require("./publicacao.cjs");
const { conferir } = require("./conferir-deployment.cjs");
const ANCORA = require("./producao-base.json");
const ARQUIVOS_PUBLICOS = require("./public-files.cjs");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";

function selecionarArtefatoPages(artifacts) {
  const encontrados = Array.isArray(artifacts)
    ? artifacts.filter((item) => item?.name === "github-pages")
    : [];
  if (encontrados.length !== 1)
    throw new Error(
      `Artefato Pages anterior divergente ou ausente: esperado 1, encontrado(s) ${encontrados.length}.`,
    );
  return encontrados[0];
}

function validarArtefato(meta, bytes, esperado = {}) {
  const digestMeta =
    typeof meta?.digest === "string" &&
    /^sha256:([a-f0-9]{64})$/.test(meta.digest)
      ? meta.digest.slice(7)
      : null;
  const idEsperado = esperado.id ?? null;
  const runEsperado = esperado.run ?? null;
  const shaEsperado = esperado.sha ?? null;
  const digestEsperado = esperado.digest ?? null;
  if (
    !meta ||
    meta.name !== "github-pages" ||
    meta.expired !== false ||
    !digestMeta ||
    !Number.isSafeInteger(meta.id) ||
    meta.id <= 0 ||
    !Number.isSafeInteger(meta.workflow_run?.id) ||
    meta.workflow_run.head_branch !== "main" ||
    !Number.isSafeInteger(meta.workflow_run?.repository_id) ||
    meta.workflow_run.repository_id !== meta.workflow_run.head_repository_id ||
    (idEsperado !== null && meta.id !== idEsperado) ||
    (runEsperado !== null && meta.workflow_run.id !== runEsperado) ||
    (shaEsperado !== null && meta.workflow_run.head_sha !== shaEsperado) ||
    (digestEsperado !== null && digestMeta !== digestEsperado) ||
    hash(bytes) !== digestMeta
  )
    throw new Error(
      "Artefato Pages anterior divergente ou expirado; revisar origem antes de publicar.",
    );
}

function manifestarProducao(origem, metadata, lista = ARQUIVOS_PUBLICOS) {
  if (
    !metadata ||
    !/^[a-f0-9]{40}$/.test(metadata.commit) ||
    !Number.isSafeInteger(metadata.run)
  )
    throw new Error("Identidade de produção esperada inválida.");
  if (!Array.isArray(lista))
    throw new Error("Lista pública esperada inválida.");
  const publicados = arquivos(origem).sort();
  const esperados = [...lista].sort();
  if (JSON.stringify(publicados) !== JSON.stringify(esperados))
    throw new Error("Conteúdo publicado divergente da lista pública esperada.");
  const atuais = esperados.map((arquivo) => {
    const conteudo = fs.readFileSync(path.join(origem, arquivo));
    return { arquivo, sha256: hash(conteudo), bytes: conteudo.length };
  });
  const extras = {};
  if (Number.isSafeInteger(metadata.deployment))
    extras.deployment = metadata.deployment;
  if (Number.isSafeInteger(metadata.artefato))
    extras.artefato = metadata.artefato;
  if (
    typeof metadata.digest === "string" &&
    /^[a-f0-9]{64}$/.test(metadata.digest)
  )
    extras.digest = metadata.digest;
  return {
    commit: metadata.commit,
    run: metadata.run,
    ...extras,
    bytesTotal: atuais.reduce((total, arquivo) => total + arquivo.bytes, 0),
    atuais,
  };
}

function obter(destino) {
  if (!destino || fs.existsSync(destino))
    throw new Error("Destino inválido ou já existe.");
  const caminhoBaseline = path.join(
    path.dirname(destino),
    "producao-base.json",
  );
  if (fs.existsSync(caminhoBaseline))
    throw new Error("Baseline temporário já existe.");
  const producao = conferir();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-pages-"));
  try {
    const respostaArtefatos = JSON.parse(
      execFileSync(
        "gh",
        [
          "api",
          `repos/${REPO}/actions/runs/${producao.run}/artifacts?per_page=100`,
        ],
        { encoding: "utf8" },
      ),
    );
    const meta = selecionarArtefatoPages(respostaArtefatos.artifacts);
    const bytes = execFileSync(
      "gh",
      ["api", `repos/${REPO}/actions/artifacts/${meta.id}/zip`],
      { maxBuffer: 32 * 1024 * 1024 },
    );
    const esperado = {
      run: producao.run,
      sha: producao.sha,
      ...(producao.run === ANCORA.run
        ? { id: ANCORA.artefato, digest: ANCORA.digest }
        : {}),
    };
    validarArtefato(meta, bytes, esperado);
    const digest = meta.digest.slice(7);
    const zip = path.join(temp, "pages.zip");
    fs.writeFileSync(zip, bytes);
    const lista = execFileSync("unzip", ["-Z1", zip], {
      encoding: "utf8",
    }).trim();
    if (lista !== "artifact.tar")
      throw new Error("Conteúdo inesperado no ZIP Pages.");
    execFileSync("unzip", ["-q", zip, "-d", temp]);
    const origem = path.join(temp, "site");
    fs.mkdirSync(origem);
    execFileSync("python3", [
      "-c",
      `
import tarfile,sys,pathlib
with tarfile.open(sys.argv[1]) as t:
    members=t.getmembers(); seen=set(); total=0
    for m in members:
        p=pathlib.PurePosixPath(m.name)
        if p.is_absolute() or '..' in p.parts or not(m.isfile() or m.isdir()) or m.name in seen: raise ValueError('Arquivo inseguro')
        seen.add(m.name); total+=m.size
        if total>100*1024*1024: raise ValueError('Artefato muito grande')
    t.extractall(sys.argv[2],filter='data')
`,
      path.join(temp, "artifact.tar"),
      origem,
    ]);
    const baseline = manifestarProducao(origem, {
      commit: producao.sha,
      run: producao.run,
      deployment: producao.deployment,
      artefato: meta.id,
      digest,
    });
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(caminhoBaseline, `${JSON.stringify(baseline, null, 2)}\n`);
    fs.cpSync(origem, destino, { recursive: true });
    return {
      run: producao.run,
      deployment: producao.deployment,
      artefato: meta.id,
      digest,
      baseline: caminhoBaseline,
      arquivos: baseline.atuais.length,
      bytesTotal: baseline.bytesTotal,
    };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

if (require.main === module) {
  try {
    const resultado = obter(process.argv[2]);
    console.log(resultado);
    console.log(
      `::notice title=Published payload::${resultado.arquivos} public files and ${resultado.bytesTotal} uncompressed bytes`,
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

module.exports = {
  obter,
  validarArtefato,
  selecionarArtefatoPages,
  manifestarProducao,
};
