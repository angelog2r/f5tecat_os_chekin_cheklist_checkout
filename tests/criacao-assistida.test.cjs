const test = require("node:test");
const assert = require("node:assert/strict");
const { extrairCamposAssistidos } = require("../modules/gestao-local.mjs");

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

test("assistida: nome no começo do texto e nome após 'para'", () => {
  const a = extrairCamposAssistidos(
    "Maria Exemplo — (51) 99999-0001, iPhone 12, tela trincada",
  );
  assert.equal(a.nome, "Maria Exemplo");
  assert.equal(a.telefone, "(51) 99999-0001");
  assert.equal(a.marca, "Apple");
  assert.equal(a.modelo, "iPhone 12");
  assert.equal(a.defeito, "tela trincada");
  const b = extrairCamposAssistidos(
    "Atendimento para João Teste, Moto G84, bateria viciada, tel 51987654321",
  );
  assert.equal(b.nome, "João Teste");
  assert.equal(b.marca, "Motorola");
  assert.equal(b.modelo, "Moto G84");
  assert.equal(b.telefone, "51987654321");
  const c = extrairCamposAssistidos("Moto G84 da Motorola, bateria viciada");
  assert.equal(c.nome, "");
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

test("assistida: meu nome é, nome antes de para conserto e nome seguido de verbo", () => {
  const a = extrairCamposAssistidos(
    "Meu nome é João Exemplo, telefone 51 98765-4321, Motorola Moto G84, não carrega",
  );
  assert.equal(a.nome, "João Exemplo");
  assert.equal(a.telefone, "51 98765-4321");
  assert.equal(a.marca, "Motorola");
  assert.equal(a.modelo, "Moto G84");
  assert.equal(a.defeito, "não carrega");
  const b = extrairCamposAssistidos(
    "Pedro Exemplo para conserto, tel 51987654321, Xiaomi Redmi Note 13, tela azul",
  );
  assert.equal(b.nome, "Pedro Exemplo");
  assert.equal(b.telefone, "51987654321");
  assert.equal(b.marca, "Xiaomi");
  assert.equal(b.modelo, "Redmi Note 13");
  assert.equal(b.defeito, "tela azul");
  const c = extrairCamposAssistidos(
    "Carlos Exemplo ligou do 51 91234-5678, aparelho LG K62 com defeito na placa, não liga",
  );
  assert.equal(c.nome, "Carlos Exemplo");
  assert.equal(c.telefone, "51 91234-5678");
  assert.equal(c.marca, "LG");
  assert.equal(c.modelo, "K62");
  assert.equal(c.defeito, "não liga");
});
