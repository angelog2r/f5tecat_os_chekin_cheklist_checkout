const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function preparar(t, comIMEI = true) {
  const a = app();
  t.after(() => a.dom.window.close());
  const { w, doc } = a;
  const radio = (nome, valor) => {
    doc.querySelector(`input[name="${nome}"][value="${valor}"]`).checked = true;
  };
  radio("comodato", "Sim (Sujeito a disponibilidade)");
  radio("disponibilidadeComodato", "Sim");
  radio("comodatoEstadoDevolucao", "OK");
  w.setHistorico([
    {
      numero: "2026-0001",
      fotos: {
        checkin: [
          "data:image/jpeg;base64,YQ==",
          "data:image/jpeg;base64,Yg==",
          "data:image/jpeg;base64,Yw==",
        ],
        indices: {
          checkin: {
            comodatoFotoFrente: 0,
            comodatoFotoVerso: 1,
            ...(comIMEI ? { comodatoFotoIMEI: 2 } : {}),
          },
        },
      },
    },
  ]);
  w.eval("osSessaoNumero='2026-0001'");
  doc.getElementById("chkComodatoRecolhido").checked = true;
  doc.getElementById("confirmacaoComodatoRecolhido").value = "Sim";
  w.alternarModo("checkout", true);
  const escolher = (id) => {
    const el = doc.getElementById(`reutilizar_${id}`);
    el.checked = true;
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
  };
  return { ...a, radio, escolher };
}
test("resposta ao orçamento fica ao fim, depois da ação principal e só na aba 3", (t) => {
  const a = preparar(t);
  const campo = a.doc.getElementById("statusReparoField");
  assert.ok(
    a.doc.querySelector(".btn-submit").compareDocumentPosition(campo) & 4,
  );
  assert.equal(campo.classList.contains("hidden"), true);
  a.w.alternarModo("os", true);
  assert.equal(campo.classList.contains("hidden"), false);
  a.w.alternarModo("tecnico", true);
  assert.equal(campo.classList.contains("hidden"), true);
});
test("sem novas avarias seleciona cada foto da entrega, captura snapshot e categoria de recolhimento", async (t) => {
  const a = preparar(t);
  for (const id of [
    "comodatoDevFrente",
    "comodatoDevVerso",
    "comodatoDevIMEI",
  ]) {
    assert.equal(
      a.doc
        .getElementById(`opcaoReutilizar_${id}`)
        .classList.contains("hidden"),
      false,
    );
    a.escolher(id);
    assert.equal(a.doc.getElementById(id).required, false);
    assert.ok(a.w.obterFotoSalva("checkout", id));
    assert.equal(
      await a.w.converterFotoBase64(id),
      a.w.obterFotoSalva("checkout", id),
    );
  }
  const fotos = await a.w.capturarFotosOS();
  assert.equal(fotos.checkout.length, 3);
  assert.equal(
    fotos.checkout[fotos.indices.checkout.comodatoDevFrente],
    "data:image/jpeg;base64,YQ==",
  );
  assert.deepEqual(
    Array.from(a.w.coletarDadosOS().comodato.devolucao.fotosReutilizadas),
    ["comodatoDevFrente", "comodatoDevVerso", "comodatoDevIMEI"],
  );
  assert.equal(
    a.w
      .obterFotosAtendimentoPorCategoria()
      .find((g) => g.titulo.includes("DEVOLUÇÃO")).arquivos.length,
    3,
  );
});
test("foto não registrada não é inventada nem dispensada (IMEI antigo opcional)", (t) => {
  const a = preparar(t, false);
  a.escolher("comodatoDevFrente");
  assert.equal(
    a.doc
      .getElementById("opcaoReutilizar_comodatoDevIMEI")
      .classList.contains("hidden"),
    true,
  );
  assert.equal(a.doc.getElementById("comodatoDevIMEI").required, true);
  assert.equal(a.w.obterFotoSalva("checkout", "comodatoDevIMEI"), null);
});
test("avaria/estado não confirmado revoga seleção e exige fotos novas, mesmo depois de salvar", async (t) => {
  const a = preparar(t);
  a.escolher("comodatoDevFrente");
  const os = a.w.getHistorico()[0];
  os.comodato = {
    disponivel: true,
    devolucao: { estado: "OK", fotosReutilizadas: ["comodatoDevFrente"] },
  };
  os.fotos.checkout = ["data:image/jpeg;base64,YQ=="];
  os.fotos.indices.checkout = { comodatoDevFrente: 0 };
  a.w.setHistorico([os]);
  for (const estado of ["Defeito", "Não Liga", "Não Testado", "Liga"]) {
    a.radio("comodatoEstadoDevolucao", estado);
    a.w.atualizarAreaComodatoDevolucao();
    assert.equal(
      a.doc.getElementById("reutilizar_comodatoDevFrente").checked,
      false,
    );
    assert.equal(a.doc.getElementById("comodatoDevFrente").required, true);
    assert.equal(a.w.obterFotoSalva("checkout", "comodatoDevFrente"), null);
    const fotos = await a.w.capturarFotosOS(os.fotos);
    assert.equal(fotos.indices.checkout.comodatoDevFrente, undefined);
  }
});
test("ocorrência resolvida não autoriza fotos antigas e guarda de encerramento rejeita referência incompatível", (t) => {
  const a = preparar(t);
  a.doc.getElementById("resolucaoAvaria").value = "resolvida";
  a.escolher("comodatoDevFrente");
  assert.equal(a.w.obterFotoReutilizadaComodato("comodatoDevFrente"), null);
  const p = a.w.pendenciasEncerramento({
    comodato: {
      disponivel: true,
      devolucao: {
        estado: "Defeito",
        fotosReutilizadas: ["comodatoDevFrente"],
      },
    },
  });
  assert.ok(p.some((s) => s.includes("fotos novas")));
});
