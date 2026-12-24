function isUnless(node) {
  return node.path?.type === 'GlimmerPathExpression' && node.path.original === 'unless';
}

function isIf(node) {
  return node.path?.type === 'GlimmerPathExpression' && node.path.original === 'if';
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'require simple conditions in unless blocks',
      category: 'Best Practices',
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/template-simple-unless.md',
      templateMode: 'both',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          allowlist: { type: 'array', items: { type: 'string' } },
          denylist: { type: 'array', items: { type: 'string' } },
          maxHelpers: { type: 'integer' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      followingElseBlock: 'Using an `else` block with `unless` should be avoided.',
      asElseUnlessBlock: 'Using an `else unless` block should be avoided.',
      withHelper: '{{message}}',
    },
    originallyFrom: {
      name: 'ember-template-lint',
      rule: 'lib/rules/simple-unless.js',
      docs: 'docs/rule/simple-unless.md',
      tests: 'test/unit/rules/simple-unless-test.js',
    },
  },

  create(context) {
    const options = context.options[0] || {};
    const allowlist = options.allowlist || [];
    const denylist = options.denylist || [];
    const maxHelpers = options.maxHelpers === undefined ? 1 : options.maxHelpers;
    const sourceCode = context.sourceCode;

    function isElseUnlessBlock(node) {
      if (!node) {
        return false;
      }
      if (node.path?.type === 'GlimmerPathExpression' && node.path.original === 'unless') {
        return /^{{~?else\s/.test(sourceCode.getText(node));
      }
      return false;
    }

    /**
     * Rename the closing tag of a block. A mustache and an `{{else unless}}` have none.
     */
    function fixClosingTag(fixer, node) {
      if (node.type !== 'GlimmerBlockStatement' || isElseUnlessBlock(node)) {
        return [];
      }
      const start = node.range[0] + sourceCode.getText(node).lastIndexOf('unless');
      return [fixer.replaceTextRange([start, start + 'unless'.length], 'if')];
    }

    /**
     * Build a fixer for the _withHelper case.
     * Converts `unless` to `if` and wraps the first param with `(not ...)`.
     * Special-cases when the first param is already `(not ...)`:
     *   - single arg: `unless (not x)` → `if x`
     *   - multiple args: `unless (not x y)` → `if (or x y)`
     */
    function buildWithHelperFix(node) {
      return function fix(fixer) {
        const firstParam = node.params[0];
        let condition;

        if (firstParam.type === 'GlimmerSubExpression' && firstParam.path?.original === 'not') {
          // (not x) → x, (not x y) → (or x y)
          const innerParamsText = firstParam.params.map((p) => sourceCode.getText(p)).join(' ');
          condition = firstParam.params.length > 1 ? `(or ${innerParamsText})` : innerParamsText;
        } else {
          condition = `(not ${sourceCode.getText(firstParam)})`;
        }

        return [
          fixer.replaceText(node.path, 'if'),
          fixer.replaceText(firstParam, condition),
          ...fixClosingTag(fixer, node),
        ];
      };
    }

    /**
     * Build a fixer for the _followingElseBlock case (simple else, no else-if).
     * Swaps body/inverse and changes unless→if.
     */
    function buildFollowingElseBlockFix(node) {
      // A `~` next to one of the bodies trims that body only, so it can not stay in place.
      if (
        node.openStrip.close ||
        node.inverseStrip.open ||
        node.inverseStrip.close ||
        node.closeStrip.open
      ) {
        return null;
      }

      return function fix(fixer) {
        let programRange = node.program.range;
        if (node.program.body.length === 0) {
          // an empty body has the range of the whole block
          const start = sourceCode.text.indexOf('}}', node.params[0].range[1]) + 2;
          programRange = [start, sourceCode.text.indexOf('{{', start)];
        }

        return [
          fixer.replaceText(node.path, 'if'),
          fixer.replaceTextRange(programRange, sourceCode.getText(node.inverse)),
          fixer.replaceText(node.inverse, sourceCode.text.slice(...programRange)),
          ...fixClosingTag(fixer, node),
        ];
      };
    }

    function checkWithHelper(node) {
      let helperCount = 0;
      let nextParams = node.params || [];

      do {
        const currentParams = nextParams;
        nextParams = [];

        for (const param of currentParams) {
          if (param.type === 'GlimmerSubExpression') {
            helperCount++;
            const helperName = param.path?.original || '';

            if (maxHelpers > -1 && helperCount > maxHelpers) {
              context.report({
                node: param,
                messageId: 'withHelper',
                data: {
                  message: `Using {{unless}} in combination with other helpers should be avoided. MaxHelpers: ${maxHelpers}`,
                },
                fix: buildWithHelperFix(node),
              });
              return;
            }

            if (allowlist.length > 0 && !allowlist.includes(helperName)) {
              context.report({
                node: param,
                messageId: 'withHelper',
                data: {
                  message: `Using {{unless}} in combination with other helpers should be avoided. Allowed helper${allowlist.length > 1 ? 's' : ''}: ${allowlist}`,
                },
                fix: buildWithHelperFix(node),
              });
              return;
            }

            if (denylist.length > 0 && denylist.includes(helperName)) {
              context.report({
                node: param,
                messageId: 'withHelper',
                data: {
                  message: `Using {{unless}} in combination with other helpers should be avoided. Restricted helper${denylist.length > 1 ? 's' : ''}: ${denylist}`,
                },
                fix: buildWithHelperFix(node),
              });
              return;
            }

            if (param.params) {
              nextParams.push(...param.params);
            }
          }
        }
      } while (nextParams.some((p) => p.type === 'GlimmerSubExpression'));
    }

    return {
      GlimmerMustacheStatement(node) {
        if (node.path?.type === 'GlimmerPathExpression' && node.path.original === 'unless') {
          if (node.params?.[0]?.path) {
            checkWithHelper(node);
          }
        }
      },

      GlimmerBlockStatement(node) {
        const nodeInverse = node.inverse;

        if (nodeInverse && nodeInverse.body?.length > 0) {
          if (isUnless(node)) {
            // Check for {{#unless}}...{{else if}}
            if (nodeInverse.chained || isIf(nodeInverse.body[0])) {
              // Not fixable (ETL: _followingElseIfBlock, isFixable=false)
              context.report({
                node: node.program || node,
                messageId: 'followingElseBlock',
              });
            } else {
              // {{#unless}}...{{else}} — fixable
              context.report({
                node: node.program || node,
                messageId: 'followingElseBlock',
                fix: buildFollowingElseBlockFix(node),
              });
            }
          } else if (isElseUnlessBlock(nodeInverse.body[0])) {
            // {{#if}}...{{else unless}} — not fixable (ETL: isFixable=false)
            context.report({
              node: nodeInverse.body[0],
              messageId: 'asElseUnlessBlock',
            });
          }
        } else if (isUnless(node) && node.params?.[0]?.path) {
          checkWithHelper(node);
        }
      },
    };
  },
};
