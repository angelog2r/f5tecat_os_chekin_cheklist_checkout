"use strict";
// Não aceita HTML dinâmico. Exceções antigas são auditadas explicitamente no local.
function estatico(no) {
  return (
    (no.type === "Literal" && typeof no.value === "string") ||
    (no.type === "TemplateLiteral" && no.expressions.length === 0) ||
    (no.type === "ConditionalExpression" &&
      estatico(no.consequent) &&
      estatico(no.alternate))
  );
}
module.exports = {
  rules: {
    "sem-html-dinamico": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          inseguro: "Não insira HTML dinâmico; construa nós e use textContent.",
        },
      },
      create(context) {
        return {
          AssignmentExpression(no) {
            const alvo = no.left;
            if (
              alvo.type === "MemberExpression" &&
              (alvo.computed ? alvo.property.value : alvo.property.name) ===
                "innerHTML" &&
              !estatico(no.right)
            )
              context.report({ node: no, messageId: "inseguro" });
          },
        };
      },
    },
  },
};
