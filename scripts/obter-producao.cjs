"use strict";
// Artefato da última publicação bem-sucedida (1.28.0), sem acessar dados de
// usuários. A extração valida digest e caminhos antes de qualquer cópia.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { execFileSync } = require("node:child_process");
const { hash, conferirProducao } = require("./publicacao.cjs");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const ARTEFATO = 17046393150;
const DIGEST =
  "341788debba72cc8efd391bab2343d2854972e1fe64f642c8f91af07a4cf578a";
const RUN = 49896151799;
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
function obter(destino) {
  if (!destino || fs.existsSync(destino))
    throw new Error("Destino inválido ou já existe.");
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
    conferirProducao(origem);
    fs.cpSync(origem, destino, { recursive: true });
    return { run: RUN, artefato: ARTEFATO, digest: DIGEST };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
if (require.main === module) {
  try {
    console.log(obter(process.argv[2]));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
module.exports = { obter, validarArtefato };
