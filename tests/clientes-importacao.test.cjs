const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { JSDOM } = require("jsdom");
const { zipSync, strToU8 } = require("fflate");
const {
  lerCSVClientes,
  lerXLSXClientes,
  validarClientes,
  planejarImportacaoClientes,
} = require("../modules/clientes-importacao.mjs");
const {
  criarBackupCompleto,
  validarBackupCompleto,
  restaurarBaseCompleta,
  lerBaseCompleta,
} = require("../modules/backup-completo.mjs");
const parser = new JSDOM("").window.DOMParser;
function xlsx(sheet, extras = {}) {
  return zipSync({
    "xl/workbook.xml": strToU8(
      '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Clientes QA" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
    ...extras,
  });
}
const celula = (ref, texto) =>
  `<c r="${ref}" t="inlineStr"><is><t>${texto}</t></is></c>`;
const planilha = () =>
  `<worksheet><sheetData><row>${celula("A1", "Nome")}${celula("B1", "CPF")}${celula("C1", "Telefone")}</row><row>${celula("A2", "Pessoa fictícia")}${celula("B2", "0")}${celula("C2", "51999990000")}</row></sheetData></worksheet>`;
test("CSV respeita BOM, aspas/escape/multilinha, tabulação e rejeita truncamento/limites", () => {
  assert.deepEqual(
    lerCSVClientes('\uFEFFNome;Obs\r\n"Pessoa; QA";"linha 1\nlinha ""2"""\r\n'),
    [
      ["Nome", "Obs"],
      ["Pessoa; QA", 'linha 1\nlinha "2"'],
    ],
  );
  assert.deepEqual(lerCSVClientes("Nome\tCPF\nPessoa\t0", "\t"), [
    ["Nome", "CPF"],
    ["Pessoa", "0"],
  ]);
  for (const texto of [
    'Nome,CPF\n"Pessoa,0',
    'Nome,CPF\n"Pessoa"xxx,0',
    "Nome,CPF\nPessoa,0" + "x".repeat(4001),
  ])
    assert.throws(() => lerCSVClientes(texto));
});
test("XLSX lê valores/strings compartilhadas da primeira planilha sem executar fórmulas", () => {
  const r = lerXLSXClientes(xlsx(planilha()), parser);
  assert.equal(r.planilha, "Clientes QA");
  assert.deepEqual(r.linhas, [
    ["Nome", "CPF", "Telefone"],
    ["Pessoa fictícia", "0", "51999990000"],
  ]);
  const shared = planilha().replace(
    celula("A2", "Pessoa fictícia"),
    '<c r="A2" t="s"><v>0</v></c>',
  );
  assert.equal(
    lerXLSXClientes(
      xlsx(shared, {
        "xl/sharedStrings.xml": strToU8(
          "<sst><si><r><t>Pessoa </t></r><r><t>compartilhada</t></r></si></sst>",
        ),
      }),
      parser,
    ).linhas[1][0],
    "Pessoa compartilhada",
  );
  assert.throws(
    () =>
      lerXLSXClientes(
        xlsx(
          planilha().replace(
            celula("B2", "0"),
            '<c r="B2"><f>HYPERLINK("https://invalid")</f><v>0</v></c>',
          ),
        ),
        parser,
      ),
    /fórmulas/,
  );
});
test("XLSX recusa caminhos externos, DTD, células gigantes e ZIP bomb antes da descompressão", () => {
  const externo = {
    "xl/_rels/workbook.xml.rels": strToU8(
      '<Relationships><Relationship Id="rId1" Target="https://invalid/fora" TargetMode="External"/></Relationships>',
    ),
  };
  assert.throws(
    () => lerXLSXClientes(xlsx(planilha(), externo), parser),
    /Referência/,
  );
  assert.throws(
    () =>
      lerXLSXClientes(
        xlsx('<!DOCTYPE a [<!ENTITY x "xx">]>' + planilha()),
        parser,
      ),
    /DTD/,
  );
  assert.throws(
    () =>
      lerXLSXClientes(
        xlsx(planilha().replace("Pessoa fictícia", "x".repeat(4001))),
        parser,
      ),
    /limite/,
  );
  const bomb = xlsx(planilha(), {
    "xl/sharedStrings.xml": strToU8("x".repeat(6000001)),
  });
  assert.ok(bomb.length < 5000000);
  assert.throws(() => lerXLSXClientes(bomb, parser), /descomprimido/);
});
test("mapeamento gera prévia, preserva CPF 0/zeros e relata erros/duplicatas sem mesclar OS", () => {
  const linhas = lerCSVClientes(
      "Contato;Nome;CPF\n51999990000;Pessoa A;0\n51999990000;Pessoa A;0\nfone inválido;Pessoa B;0\n51999990001;Pessoa C;=FORMULA()\n51999990002;Pessoa D;52998224725",
    ),
    mapa = {
      nome: 1,
      cpf: 2,
      telefone: 0,
      telefoneAdicional: -1,
      endereco: -1,
    };
  const p = planejarImportacaoClientes(linhas, mapa, [], randomUUID);
  assert.equal(p.novos.length, 2);
  assert.equal(p.erros.length, 3);
  assert.equal(p.novos[0].cpf, "0");
  assert.equal(p.novos[1].cpf, "52998224725");
  const repetida = planejarImportacaoClientes(
    linhas,
    mapa,
    p.novos,
    randomUUID,
  );
  assert.equal(repetida.novos.length, 0);
  assert.equal(repetida.erros.length, 5);
  assert.throws(
    () =>
      planejarImportacaoClientes(linhas, { ...mapa, cpf: 1 }, [], randomUUID),
    /mesma coluna/,
  );
  assert.throws(
    () =>
      planejarImportacaoClientes(linhas, { ...mapa, nome: -1 }, [], randomUUID),
    /nome/,
  );
});
test("backup v2 restaura agenda e aceita backup v1 sem agenda sem fabricar registros", async () => {
  const clientes = validarClientes([
    {
      id: "c1",
      nome: "Pessoa QA",
      cpf: "0",
      telefone: "",
      telefoneAdicional: "",
      endereco: "Rua fictícia",
    },
  ]);
  const backup = await criarBackupCompleto(
    [null, null, null, null, JSON.stringify({ formato: 1, itens: clientes })],
    "QA",
  );
  assert.equal(backup.versao, 2);
  const m = new Map(),
    storage = {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
    };
  const payload = await validarBackupCompleto(backup);
  restaurarBaseCompleta(storage, "os", payload, [null, null, null, null, null]);
  assert.deepEqual(
    JSON.parse(lerBaseCompleta(storage, "os")[4]).itens,
    clientes,
  );
  const antigo = structuredClone(backup);
  antigo.versao = 1;
  delete antigo.payload.clientes;
  antigo.sha256 = await require("../utils.mjs").sha256(
    JSON.stringify(antigo.payload),
  );
  assert.deepEqual((await validarBackupCompleto(antigo)).clientes, []);
});
