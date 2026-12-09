"use strict";
// Regra local, aplicada somente às fontes publicadas da aplicação.
function propriedade(node) {
  return node?.computed ? node.property?.value : node?.property?.name;
}
function acessaStyle(node) {
  return (
    node?.type === "MemberExpression" &&
    (propriedade(node) === "style" || acessaStyle(node.object))
  );
}
module.exports = {
  rules: {
    "sem-estilo-inline": {
      meta: {
        type: "suggestion",
        schema: [],
        messages: {
          inline: "Use uma classe de componente em CSS, não estilo inline.",
        },
      },
      create(context) {
        const report = (node) => context.report({ node, messageId: "inline" });
        const verificaTexto = (node, text) => {
          if (typeof text === "string" && /\bstyle\s*=|<style\b/i.test(text))
            report(node);
        };
        return {
          AssignmentExpression(node) {
            if (acessaStyle(node.left)) report(node);
          },
          CallExpression(node) {
            const callee = node.callee;
            if (callee.type !== "MemberExpression") return;
            if (acessaStyle(callee.object)) report(node);
            const nome = propriedade(callee);
            const indice = nome === "setAttributeNS" ? 1 : 0;
            if (
              ["setAttribute", "setAttributeNS"].includes(nome) &&
              node.arguments[indice]?.value === "style"
            )
              report(node);
          },
          Literal(node) {
            verificaTexto(node, node.value);
          },
          TemplateElement(node) {
            verificaTexto(node, node.value.cooked);
          },
        };
      },
    },
  },
};
