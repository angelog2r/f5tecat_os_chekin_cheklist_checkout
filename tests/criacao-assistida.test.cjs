const test = require("node:test");
const assert = require("node:assert/strict");
const { extrairCamposAssistidos } = require("../modules/criacao-assistida.mjs");

test("assistida: extrai nome, telefone, marca/modelo e defeito do texto", () => {
  const a = extrairCamposAssistidos(
    "Cliente: Maria Exemplo, tel (51) 99999-0001, Samsung Galaxy A54, tela trincada",
  );
  assert.equal(a.nome, "Maria Exemplo");
  assert.equal(a.telefone, "(51) 99999-0001");
  assert.equal(a.marca, "Samsung");
  assert.equal(a.modelo, "Galaxy A54");
  assert.equal(a.defeito, "tela trincada");
});

test("assistida: apresentação própria, iPhone e defeito narrado", () => {
  const a = extrairCamposAssistidos(
    "Me chamo João Teste, meu iPhone 12 não liga e molhou na chuva",
  );
  assert.equal(a.nome, "João Teste");
  assert.equal(a.marca, "Apple");
  assert.equal(a.modelo, "iPhone 12");
  assert.match(a.defeito, /não liga/);
  assert.equal(a.telefone, "");
});

test("assistida: modelo Moto e telefone em dígitos seguidos", () => {
  const a = extrairCamposAssistidos(
    "Moto G84 da Motorola, bateria viciada, telefone 51987654321",
  );
  assert.equal(a.marca, "Motorola");
  assert.equal(a.modelo, "Moto G84");
  assert.equal(a.defeito, "bateria viciada");
  assert.equal(a.telefone, "51987654321");
});

test("assistida: sem campos inventados e sem e-mail/IMEI; vazio é vazio", () => {
  const a = extrairCamposAssistidos("texto sem nada aproveitável");
  assert.deepEqual(Object.keys(a).sort(), [
    "defeito",
    "marca",
    "modelo",
    "nome",
    "observacao",
    "telefone",
  ]);
  assert.equal(a.nome, "");
  assert.equal(a.marca, "");
  assert.equal(a.defeito, "");
  assert.equal(a.observacao, "texto sem nada aproveitável");
  assert.deepEqual(extrairCamposAssistidos(""), {
    nome: "",
    telefone: "",
    marca: "",
    modelo: "",
    defeito: "",
    observacao: "",
  });
  assert.deepEqual(extrairCamposAssistidos(undefined).nome, "");
});
