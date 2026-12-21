const test = require("node:test");
const assert = require("node:assert/strict");
const {
  dependenciasAusentes,
} = require("../scripts/verificar-dependencias.cjs");

test("verificação distingue dependências ausentes de outros erros", () => {
  const manifesto = {
    dependencies: { presente: "x" },
    devDependencies: { ausente: "x" },
  };
  const resolver = (nome) => {
    if (nome === "ausente") {
      const erro = new Error("ausente");
      erro.code = "MODULE_NOT_FOUND";
      throw erro;
    }
  };
  assert.deepEqual(dependenciasAusentes(resolver, manifesto), ["ausente"]);
  assert.throws(
    () =>
      dependenciasAusentes(() => {
        throw new Error("outro erro");
      }, manifesto),
    /outro erro/,
  );
});
