"use strict";
// Artefato da última publicação bem-sucedida, sem acessar dados de usuários.
// A extração valida digest e caminhos antes de qualquer cópia.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { execFileSync } = require("node:child_process");
const { hash, arquivos } = require("./publicacao.cjs");
const ARQUIVOS_PUBLICOS = require("./public-files.cjs");
// A publicação anterior contém os PNGs do mascote. O candidato usa WebP;
// a allowlist histórica permanece explícita para verificar o artefato anterior.
const ARQUIVOS_PRODUCAO_ANTERIOR = ARQUIVOS_PUBLICOS.map((arquivo) =>
  /^assets\/teczinho\/teczinho-(acenando|pensando|comemorando)\.webp$/.test(
    arquivo,
  )
    ? arquivo.replace(/\.webp$/, ".png")
    : arquivo,
);
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const ARTEFATO = 17396582008;
const DIGEST =
  "b35f344abd3a2f1fe260d814f5b74f7fcba5fbcc337a150615c93545f19ff872";
const RUN = 50700277170;
function validarArtefato(meta, bytes) {
  if (
    meta.id !== ARTEFATO ||
    meta.name !== "github-pages" ||
    meta.expired ||
    meta.workflow_run?.id !== RUN ||
    meta.digest !== "sha256:" + DIGEST ||
    hash(bytes) !== DIGEST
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
  return {
    commit: metadata.commit,
    run: metadata.run,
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
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-pages-"));
  try {
    const endpoint = `repos/${REPO}/actions/artifacts/${ARTEFATO}`;
    const meta = JSON.parse(
      execFileSync("gh", ["api", endpoint], { encoding: "utf8" }),
    );
    const bytes = execFileSync("gh", ["api", endpoint + "/zip"], {
      maxBuffer: 32 * 1024 * 1024,
    });
    validarArtefato(meta, bytes);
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
    const baseline = manifestarProducao(
      origem,
      {
        commit: require("./producao-base.json").commit,
        run: RUN,
      },
      ARQUIVOS_PRODUCAO_ANTERIOR,
    );
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(caminhoBaseline, `${JSON.stringify(baseline, null, 2)}\n`);
    fs.cpSync(origem, destino, { recursive: true });
    return {
      run: RUN,
      artefato: ARTEFATO,
      digest: DIGEST,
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
module.exports = { obter, validarArtefato, manifestarProducao };
