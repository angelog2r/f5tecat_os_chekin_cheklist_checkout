const test = require("node:test");
const assert = require("node:assert/strict");
const {
  planejarImportacaoPraticOS,
} = require("../modules/praticos-importacao.mjs");

test("planeja OS sem sobrescrever existentes, mantém colunas não mapeadas visíveis e discrimina valores", () => {
  const linhas = [
    [
      "OS",
      "Cliente",
      "Aparelho",
      "Defeito",
      "Valor",
      "Status",
      "Etapa",
      "Data",
      "Coluna legada",
    ],
    [
      "2024-0001",
      "Cadastro local",
      "Modelo A",
      "Não liga",
      "125,50",
      "Em reparo",
      "Bancada",
      "12/03/2024",
      "extra",
    ],
    [
      "2024-0002",
      "Outro cadastro",
      "Modelo B",
      "Tela",
      "80,00",
      "Aguardando",
      "Peças",
      "13/03/2024",
      "extra",
    ],
    [
      "2024-0003",
      "Duplicada",
      "Modelo C",
      "Falha",
      "20,00",
      "Aberta",
      "Entrada",
      "14/03/2024",
      "extra",
    ],
    [
      "2024-0003",
      "Duplicada outra linha",
      "Modelo C",
      "Falha",
      "10,00",
      "Aberta",
      "Entrada",
      "14/03/2024",
      "extra",
    ],
  ];
  const mapa = {
    numero: 0,
    cliente: 1,
    modelo: 2,
    defeito: 3,
    valor: 4,
    status: 5,
    etapa: 6,
    criadoEm: 7,
  };
  const plano = planejarImportacaoPraticOS(linhas, mapa, [
    { numero: "2024-0001" },
  ]);
  assert.equal(plano.importadas.length, 2);
  assert.deepEqual(plano.ignoradas, [
    { linha: 2, motivo: "OS já existe no histórico; não foi sobrescrita" },
    { linha: 5, motivo: "número original duplicado no próprio arquivo" },
  ]);
  assert.deepEqual(plano.desconhecidas, [
    { cabecalho: "Coluna legada", indice: 8 },
  ]);
  assert.equal(plano.somaArquivoCentavos, 23550);
  assert.equal(plano.somaImportadaCentavos, 10000);
  assert.equal(plano.totalValoresDiferem, true);
  assert.equal(plano.importadas[0].os.numero, "2024-0002");
  assert.equal(plano.importadas[0].os.aparelho.defeito, "Tela");
  assert.equal(plano.importadas[0].os.origemImportacaoPraticOS.etapa, "Peças");
  assert.deepEqual(plano.importadas[0].os.fotos, {});
  assert.equal(plano.importadas[0].os.registros[0].valor, 80);
  const repetida = planejarImportacaoPraticOS(linhas, mapa, [
    { numero: "2024-0001" },
    ...plano.importadas.map(({ os }) => os),
  ]);
  assert.equal(repetida.importadas.length, 0);
  assert.equal(repetida.ignoradas.length, 4);
});

test("número PraticOS fora do padrão recebe OS local sem perder referência nem permitir reimportação", () => {
  const linhas = [
    ["Referência", "Cliente", "Data"],
    ["OS/PR-89", "Cliente", "12/03/2024"],
  ];
  const mapa = { numero: 0, cliente: 1, criadoEm: 2 };
  const plano = planejarImportacaoPraticOS(
    linhas,
    mapa,
    [{ numero: "2024-0012" }],
    { 2024: 12 },
  );
  const os = plano.importadas[0].os;
  assert.equal(os.numero, "2024-0013");
  assert.equal(os.origemImportacaoPraticOS.numeroOriginal, "OS/PR-89");
  const reimportacao = planejarImportacaoPraticOS(linhas, mapa, [os], {
    2024: 13,
  });
  assert.equal(reimportacao.importadas.length, 0);
  assert.equal(
    reimportacao.ignoradas[0].motivo,
    "OS PraticOS já importada; não foi duplicada",
  );
});

test("valores importados são normalizados em centavos para o relatório e os registros coincidirem", () => {
  const plano = planejarImportacaoPraticOS(
    [
      ["OS", "Valor"],
      ["2024-0001", "1,234"],
    ],
    { numero: 0, valor: 1 },
    [],
  );
  assert.equal(plano.somaArquivoCentavos, 123);
  assert.equal(plano.somaImportadaCentavos, 123);
  assert.equal(plano.importadas[0].valorCentavos, 123);
  assert.equal(plano.importadas[0].os.registros[0].valor, 1.23);
});

test("datas Excel são lidas como datas e datas impossíveis são ignoradas", () => {
  const plano = planejarImportacaoPraticOS(
    [
      ["OS", "Data"],
      ["2024-0001", "45363"],
      ["2024-0002", "31/02/2024"],
    ],
    { numero: 0, criadoEm: 1 },
    [],
  );
  assert.equal(plano.importadas.length, 1);
  assert.equal(
    Number.isFinite(Date.parse(plano.importadas[0].os.criadoEm)),
    true,
  );
  assert.deepEqual(plano.ignoradas, [{ linha: 3, motivo: "data inválida" }]);
});

test("mapeamento de número obrigatório, colunas sem destino explícitas e datas/valores inválidos ignorados", () => {
  const linhas = [
    ["OS", "Valor", "Coluna preservada"],
    ["2024-0001", "12abc", "x"],
  ];
  assert.throws(
    () => planejarImportacaoPraticOS(linhas, { valor: 1 }, []),
    /número da OS/,
  );
  const plano = planejarImportacaoPraticOS(linhas, { numero: 0, valor: 1 }, []);
  assert.equal(plano.importadas.length, 0);
  assert.deepEqual(plano.ignoradas, [{ linha: 2, motivo: "valor inválido" }]);
  assert.deepEqual(plano.desconhecidas, [
    { cabecalho: "Coluna preservada", indice: 2 },
  ]);
  assert.equal(plano.somaArquivoCentavos, 0);
});
