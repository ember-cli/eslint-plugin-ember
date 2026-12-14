// The fix writes the string into the template as plain text. These characters
// would not stay plain text there: `{`, `}` and `\` can make or escape a
// mustache with the code around them, `<` can start a tag and `&` can start a
// character reference.
const NOT_PLAIN_TEXT = /[&<\\{}]/;

function canBePlainText(value, quoteChar) {
  return !NOT_PLAIN_TEXT.test(value) && !(quoteChar && value.includes(quoteChar));
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'disallow unnecessary curly braces in string interpolations',
      category: 'Style',
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/template-no-unnecessary-curly-strings.md',
      templateMode: 'both',
    },
    fixable: 'code',
    schema: [],
    messages: { unnecessary: 'Unnecessary curly braces around string' },
    originallyFrom: {
      name: 'ember-template-lint',
      rule: 'lib/rules/no-unnecessary-curly-strings.js',
      docs: 'docs/rule/no-unnecessary-curly-strings.md',
      tests: 'test/unit/rules/no-unnecessary-curly-strings-test.js',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;

    return {
      GlimmerAttrNode(node) {
        if (
          node.value?.type === 'GlimmerMustacheStatement' &&
          node.value.path?.type === 'GlimmerStringLiteral'
        ) {
          const strNode = node.value.path;
          const strValue = strNode.value || strNode.original;
          const strSource = sourceCode.getText(strNode);
          const quoteChar = strSource[0] === "'" ? "'" : '"';
          context.report({
            node: node.value,
            messageId: 'unnecessary',
            fix: canBePlainText(strValue, quoteChar)
              ? (fixer) => fixer.replaceText(node.value, `${quoteChar}${strValue}${quoteChar}`)
              : null,
          });
        }
      },
      GlimmerMustacheStatement(node) {
        if (node.path?.type === 'GlimmerStringLiteral' && node.parent?.type !== 'GlimmerAttrNode') {
          const strValue = node.path.value || node.path.original;
          // In `class="a {{"b"}}"` the text ends up inside the attribute's quotes.
          const quoteChar =
            node.parent?.type === 'GlimmerConcatStatement'
              ? sourceCode.getText(node.parent)[0]
              : undefined;
          // Plain text can not strip whitespace like `{{~` and `~}}` do.
          const canFix =
            !node.strip?.open && !node.strip?.close && canBePlainText(strValue, quoteChar);
          context.report({
            node,
            messageId: 'unnecessary',
            fix: canFix ? (fixer) => fixer.replaceText(node, strValue) : null,
          });
        }
      },
    };
  },
};
