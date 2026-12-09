function isFixableMustache(node) {
  // Check if the mustache's "path" is actually a SubExpression with params or hash
  // e.g., {{(helper arg)}} where the path is (helper arg).
  // In {{(helper arg) other}} the result of (helper arg) is called with `other`,
  // so the parentheses are needed there.
  return (
    node.path?.type === 'GlimmerSubExpression' &&
    ((node.path.params && node.path.params.length > 0) ||
      (node.path.hash?.pairs && node.path.hash.pairs.length > 0)) &&
    !(node.params && node.params.length > 0) &&
    !(node.hash?.pairs && node.hash.pairs.length > 0)
  );
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'disallow unnecessary parentheses enclosing statements in curlies',
      category: 'Best Practices',
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/template-no-unnecessary-curly-parens.md',
      templateMode: 'both',
    },
    fixable: 'code',
    schema: [],
    messages: {
      noUnnecessaryCurlyParens: 'Unnecessary parentheses enclosing statement',
    },
    originallyFrom: {
      name: 'ember-template-lint',
      rule: 'lib/rules/no-unnecessary-curly-parens.js',
      docs: 'docs/rule/no-unnecessary-curly-parens.md',
      tests: 'test/unit/rules/no-unnecessary-curly-parens-test.js',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode;

    return {
      GlimmerMustacheStatement(node) {
        if (isFixableMustache(node)) {
          const subExpr = node.path;
          context.report({
            node,
            messageId: 'noUnnecessaryCurlyParens',
            fix(fixer) {
              // Replace {{(helper params hash)}} with {{helper params hash}}.
              // Only the parentheses are removed, so `{{{`, `~` and spacing stay as written.
              return fixer.replaceText(subExpr, sourceCode.getText(subExpr).slice(1, -1));
            },
          });
        }
      },
    };
  },
};
