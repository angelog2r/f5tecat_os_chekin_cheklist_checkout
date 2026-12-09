"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
function validateProject(projectRoot = root) {
  const read = (file) => fs.readFileSync(path.join(projectRoot, file), "utf8");
  const json = (file) => JSON.parse(read(file));
  const pkg = json("package.json");
  const lock = json("package-lock.json");
  const cfg = require(path.join(projectRoot, "config.mjs")).default;
  const lab = require("./project-config.cjs").readLabConfig(projectRoot);
  const node = read(".nvmrc").trim();
  const errors = [];
  const check = (ok, message) => {
    if (!ok) errors.push(message);
  };
  check(
    /^\d+\.\d+\.\d+$/.test(pkg.version),
    "A release deve usar SemVer estável X.Y.Z.",
  );
  check(
    lock.version === pkg.version &&
      lock.packages?.[""]?.version === pkg.version,
    "Versões do pacote e lockfile divergentes.",
  );
  check(cfg.versao === pkg.version, "Versão da aplicação diferente do pacote.");
  check(
    cfg.storageKey !== lab.storageKey &&
      cfg.rascunhoKey !== lab.rascunhoKey &&
      cfg.fotosRascunhoDB !== lab.fotosRascunhoDB,
    "Namespaces do laboratório não podem coincidir com produção.",
  );
  check(
    lab.versao === `${pkg.version} · Dark Tech`,
    "Versão do laboratório divergente.",
  );
  check(
    /^\d+\.\d+\.\d+$/.test(node),
    ".nvmrc deve fixar uma versão exata do Node.",
  );
  check(
    pkg.engines?.node === node && lock.packages?.[""]?.engines?.node === node,
    "Node de engines/lockfile deve coincidir com .nvmrc.",
  );
  for (const file of [
    ".github/workflows/test.yml",
    ".github/workflows/deploy.yml",
  ]) {
    const workflow = read(file);
    check(
      /node-version-file:\s*\.nvmrc\s*$/m.test(workflow) &&
        !/\bnode-version:/.test(workflow),
      `${file} deve ler Node de .nvmrc.`,
    );
  }
  check(
    read("CHANGELOG.md").split("\n").includes(`## [${pkg.version}]`),
    "Changelog sem seção da versão atual.",
  );
  if (errors.length) throw new Error(errors.join("\n"));
  return { version: pkg.version, node };
}

if (require.main === module) {
  try {
    const { version, node } = validateProject();
    console.log(`Configuração consistente: release ${version}, Node ${node}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { validateProject };
