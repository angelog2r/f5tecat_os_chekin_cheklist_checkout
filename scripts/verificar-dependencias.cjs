"use strict";
const pacote = require("../package.json");

function dependenciasAusentes(resolver = require.resolve, manifesto = pacote) {
  const nomes = Object.keys({
    ...manifesto.dependencies,
    ...manifesto.devDependencies,
  });
  return nomes.filter((nome) => {
    try {
      resolver(nome);
      return false;
    } catch (erro) {
      if (erro.code !== "MODULE_NOT_FOUND") throw erro;
      return true;
    }
  });
}
if (require.main === module) {
  const ausentes = dependenciasAusentes();
  if (ausentes.length) {
    console.error(
      `Dependências ausentes: ${ausentes.join(", ")}. Execute npm ci antes dos testes.`,
    );
    process.exitCode = 1;
  }
}
module.exports = { dependenciasAusentes };
