const test = require("node:test");
const assert = require("node:assert/strict");
const {
  criarBackupCompleto,
  validarBackupCompleto,
  restaurarBaseCompleta,
  recuperarRestauracaoCompleta,
  lerBaseCompleta,
  chavesBackupCompleto,
} = require("../modules/backup-completo.mjs");
const {
  registrarQuitacaoOS,
  registrarRepasseOS,
  calcularFinanceiro,
} = require("../modules/financeiro.mjs");
const {
  criarAssinaturaOS,
  contextoDocumentoOS,
} = require("../modules/assinatura-os.mjs");
const { sha256, validarHistorico } = require("../utils.mjs");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
const base = "f5tec_os_history_v1";
function armazenamento() {
  const map = new Map();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}
async function fixture() {
  const os = validarHistorico([
    {
      numero: "2026-9901",
      status: "Concluído",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { modelo: "QA", senha: "NUNCA-PERSISTIR" },
      pagamento: { total: 100 },
      fotos: {
        checkin: [imagem],
        checkout: [imagem],
        indices: { checkin: { foto1: 0 } },
      },
    },
  ])[0];
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q1",
    forma: "Cartão de Crédito",
    parcelas: 18,
    data: "2026-12-03",
    taxaOperadoraCentavos: 1000,
  });
  os.financeiro = registrarRepasseOS(os, {
    data: "2026-12-04",
    centavos: 9000,
  });
  os.assinatura = criarAssinaturaOS(os, {
    nome: "QA",
    data: "2026-12-03T12:00:00Z",
    contextoSHA256: await sha256(contextoDocumentoOS(os)),
    imagem,
  });
  return [
    JSON.stringify([os]),
    JSON.stringify({
      formato: 1,
      itens: [
        {
          id: "p1",
          categoria: "Peça",
          descricao: "Peça QA",
          precoCentavos: 1000,
          ativo: true,
          foto: "https://example.invalid/foto.jpg",
        },
      ],
    }),
    JSON.stringify({
      formato: 1,
      itens: [
        {
          id: "d1",
          tipo: "despesa",
          centavos: 2000,
          data: "2026-12-04",
          forma: "PIX",
          categoria: "QA",
          observacao: "fictício",
          vinculo: os.numero,
        },
      ],
    }),
    JSON.stringify({ 2026: 9901 }),
    null,
  ];
}
test("backup completo restaura em armazenamento isolado fotos reais, assinatura, caixa, catálogo e contador", async () => {
  const raws = await fixture(),
    backup = await criarBackupCompleto(raws, "QA");
  assert.equal(backup.fotos, 2);
  assert.equal(JSON.stringify(backup).includes("NUNCA-PERSISTIR"), false);
  const destino = armazenamento();
  const payload = await validarBackupCompleto(
    JSON.parse(JSON.stringify(backup)),
  );
  restaurarBaseCompleta(destino, base, payload, [null, null, null, null]);
  const restaurado = await criarBackupCompleto(
    lerBaseCompleta(destino, base),
    "QA",
  );
  assert.deepEqual(restaurado.payload, backup.payload);
  assert.equal(restaurado.sha256, backup.sha256);
  const caixa = calcularFinanceiro(
    restaurado.payload.ordens,
    restaurado.payload.manuais,
    "2026-12",
  );
  assert.equal(caixa.recebidoCentavos, 9000);
  assert.equal(caixa.despesasCentavos, 2000);
  assert.equal(caixa.saldoCentavos, 7000);
  assert.equal(restaurado.payload.ordens[0].fotos.checkin[0], imagem);
  assert.equal(
    await sha256(contextoDocumentoOS(payload.ordens[0])),
    payload.ordens[0].assinatura.contextoSHA256,
  );
});
test("adulteração de conteúdo, fotos falsas, contador inválido e arquivo errado são recusados", async () => {
  const backup = await criarBackupCompleto(await fixture(), "QA");
  const adulterado = structuredClone(backup);
  adulterado.payload.ordens[0].pagamento.total = 1;
  await assert.rejects(validarBackupCompleto(adulterado), /Integridade/);
  await assert.rejects(validarBackupCompleto([]), /Formato/);
  const fotoFalsa = structuredClone(backup);
  fotoFalsa.payload.ordens[0].fotos.checkin = [
    "data:image/png;base64,ZmFsc28=",
  ];
  fotoFalsa.sha256 = await sha256(JSON.stringify(fotoFalsa.payload));
  await assert.rejects(validarBackupCompleto(fotoFalsa), /Cabeçalho/);
  const contador = await fixture();
  contador[3] = '{"__proto__":1}';
  await assert.rejects(criarBackupCompleto(contador, "QA"), /Contador/);
});
test("backup recusa base64 inválido após o cabeçalho da foto", async () => {
  const backup = await criarBackupCompleto(await fixture(), "QA");
  const prefixo = imagem.replace(/=+$/, "");
  const base64 = prefixo.split(",")[1];
  // Mantém o início válido e termina com comprimento impossível para base64.
  const complemento = "A".repeat(349529 - base64.length);
  backup.payload.ordens[0].fotos.checkin = [prefixo + complemento];
  backup.sha256 = await sha256(JSON.stringify(backup.payload));
  await assert.rejects(validarBackupCompleto(backup));
});

test("backup detecta PNG corrompido mesmo com base64 e hash válidos", async () => {
  const backup = await criarBackupCompleto(await fixture(), "QA");
  const bytes = Buffer.from(imagem.split(",")[1], "base64");
  bytes[45] ^= 1; // IDAT, sem alterar cabeçalho nem estrutura base64
  backup.payload.ordens[0].fotos.checkin = [
    "data:image/png;base64," + bytes.toString("base64"),
  ];
  backup.sha256 = await sha256(JSON.stringify(backup.payload));
  await assert.rejects(validarBackupCompleto(backup), /integridade.*PNG/i);
});

test("mudança concorrente aborta antes do journal e contador não retrocede", async () => {
  const storage = armazenamento(),
    p = (await criarBackupCompleto(await fixture(), "QA")).payload;
  storage.setItem(base + ":sequencias", '{"2026":9999}');
  assert.throws(
    () => restaurarBaseCompleta(storage, base, p, [null, null, null, null]),
    /base mudou/,
  );
  assert.equal(storage.getItem(base + ":restauracao-completa"), null);
  restaurarBaseCompleta(storage, base, p, lerBaseCompleta(storage, base));
  assert.equal(JSON.parse(storage.getItem(base + ":sequencias"))[2026], 9999);
});
test("falha em escrita intermediária desfaz todas as substituições e conserva originais", async () => {
  const storage = armazenamento(),
    raws = await fixture();
  chavesBackupCompleto(base).forEach((k, i) => storage.setItem(k, raws[i]));
  const antes = lerBaseCompleta(storage, base),
    set = storage.setItem;
  let falhou = false;
  storage.setItem = (k, v) => {
    if (!falhou && k.endsWith("_catalogo_v1")) {
      falhou = true;
      throw new Error("QuotaExceededError");
    }
    set(k, v);
  };
  const payload = {
    ...(await criarBackupCompleto(raws, "QA")).payload,
    ordens: [],
  };
  assert.throws(
    () => restaurarBaseCompleta(storage, base, payload, antes),
    /conjunto anterior recuperado/,
  );
  assert.deepEqual(lerBaseCompleta(storage, base), antes);
  assert.equal(storage.getItem(base + ":restauracao-completa"), null);
});
test("recuperação de interrupção usa somente chaves do ambiente e mantém journal se rollback falhar", async () => {
  const storage = armazenamento(),
    raws = await fixture();
  storage.setItem("outro-ambiente", "preservado");
  storage.setItem(base, "[]");
  storage.setItem(
    base + ":restauracao-completa",
    JSON.stringify({ versao: 1, antes: raws }),
  );
  const set = storage.setItem;
  storage.setItem = () => {
    throw new Error("bloqueado");
  };
  assert.throws(() => recuperarRestauracaoCompleta(storage, base), /bloqueado/);
  assert.ok(storage.getItem(base + ":restauracao-completa"));
  storage.setItem = set;
  assert.equal(recuperarRestauracaoCompleta(storage, base), true);
  assert.deepEqual(lerBaseCompleta(storage, base), [...raws, null, null]);
  assert.equal(storage.getItem("outro-ambiente"), "preservado");
  assert.equal(recuperarRestauracaoCompleta(storage, base), false);
});
test("revendas entram no backup completo e voltam na restauração", async () => {
  const raws = await fixture();
  raws.push(null); // gestão local (vazia)
  raws.push(
    JSON.stringify({
      formato: 1,
      itens: [
        {
          id: "rev-qa",
          nome: "Aparelho QA",
          compra: { data: "2026-11-02", centavos: 35000 },
          custos: [
            {
              id: "c-qa",
              tipo: "peca",
              descricao: "Placa",
              centavos: 12000,
              data: "2026-11-05",
            },
          ],
          venda: {
            data: "2026-12-01",
            forma: "PIX",
            centavos: 90000,
            parcelas: 1,
          },
        },
      ],
    }),
  );
  const backup = await criarBackupCompleto(raws, "QA");
  assert.equal(backup.payload.revendas.length, 1);
  assert.equal(backup.payload.revendas[0].id, "rev-qa");
  const destino = armazenamento();
  restaurarBaseCompleta(
    destino,
    base,
    await validarBackupCompleto(JSON.parse(JSON.stringify(backup))),
    [null, null, null, null],
  );
  const restaurado = JSON.parse(destino.getItem(base + "_revendas_v1"));
  assert.equal(restaurado.itens[0].venda.centavos, 90000);
});

test("backup e restauração recusam journals pendentes sem substituir dados", async () => {
  const payload = (await criarBackupCompleto(await fixture(), "QA")).payload;
  for (const sufixo of [
    ":restauracao-completa",
    ":nuvem-journal",
    ":nuvem-sombra-journal",
    "_catalogo_v1:nuvem-journal",
    "_financeiro_v1:nuvem-journal",
    "_clientes_v1:nuvem-journal",
  ]) {
    const storage = armazenamento();
    const antes = lerBaseCompleta(storage, base);
    storage.setItem(base + sufixo, "journal sintético preservado");
    assert.throws(() => lerBaseCompleta(storage, base), /interrompida/);
    assert.throws(
      () => restaurarBaseCompleta(storage, base, payload, antes),
      /interrompida/,
    );
    assert.equal(
      storage.getItem(base + sufixo),
      "journal sintético preservado",
    );
    for (const chave of chavesBackupCompleto(base))
      assert.equal(storage.getItem(chave), null);
  }
});
