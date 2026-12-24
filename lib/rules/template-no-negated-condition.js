const ERROR_MESSAGE_FLIP_IF =
  'Change `{{if (not condition)}} ... {{else}} ... {{/if}}` to `{{if condition}} ... {{else}} ... {{/if}}`.';
const ERROR_MESSAGE_USE_IF = 'Change `unless (not condition)` to `if condition`.';
const ERROR_MESSAGE_USE_UNLESS = 'Change `if (not condition)` to `unless condition`.';
const ERROR_MESSAGE_NEGATED_HELPER = 'Simplify unnecessary negation of helper.';

const INVERTIBLE_HELPERS = new Set(['not', 'eq', 'not-eq', 'gt', 'gte', 'lt', 'lte']);

const HELPER_INVERSIONS = {
  not: null, // special case
  eq: 'not-eq',
  'not-eq': 'eq',
  gt: 'lte',
  gte: 'lt',
  lt: 'gte',
  lte: 'gt',
};

function isIf(node) {
  return node.path?.type === 'GlimmerPathExpression' && node.path.original === 'if';
}

function isUnless(node) {
  return node.path?.type === 'GlimmerPathExpression' && node.path.original === 'unless';
}

function hasNotHelper(node) {
  return (
    node.params?.length > 0 &&
    node.params[0].type === 'GlimmerSubExpression' &&
    node.params[0].path?.type === 'GlimmerPathExpression' &&
    node.params[0].path.original === 'not'
  );
}

function hasNestedFixableHelper(node) {
  const inner = node.params[0]?.params?.[0];
  return (
    inner &&
    inner.path?.type === 'GlimmerPathExpression' &&
    INVERTIBLE_HELPERS.has(inner.path.original)
  );
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'disallow negated conditions in if/unless',
      category: 'Best Practices',
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/template-no-negated-condition.md',
      templateMode: 'both',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          simplifyHelpers: { type: 'boolean' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      flipIf: ERROR_MESSAGE_FLIP_IF,
      useIf: ERROR_MESSAGE_USE_IF,
      useUnless: ERROR_MESSAGE_USE_UNLESS,
      negatedHelper: ERROR_MESSAGE_NEGATED_HELPER,
    },
    originallyFrom: {
      name: 'ember-template-lint',
      rule: 'lib/rules/no-negated-condition.js',
      docs: 'docs/rule/no-negated-condition.md',
      tests: 'test/unit/rules/no-negated-condition-test.js',
    },
  },

  create(context) {
    const options = context.options[0] || {};
    const simplifyHelpers = options.simplifyHelpers === undefined ? true : options.simplifyHelpers;
    const sourceCode = context.sourceCode;

    /**
     * Get the source text for the inner condition of a (not ...) sub-expression,
     * with the nested helper optionally inverted.
     */
    function getUnwrappedConditionText(notExpr, invertHelper) {
      const inner = notExpr.params[0];
      if (invertHelper && inner.path?.type === 'GlimmerPathExpression') {
        const helperName = inner.path.original;
        const inverted = HELPER_INVERSIONS[helperName];
        if (inverted !== undefined) {
          if (inverted === null) {
            if (inner.params.length > 1) {
              // (not (not c1 c2)) -> (or c1 c2)
              const paramsText = inner.params.map((p) => sourceCode.getText(p)).join(' ');
              return `(or ${paramsText})`;
            }
            // (not (not x)) -> just x
            return sourceCode.getText(inner.params[0]);
          }
          // (not (eq a b)) -> (not-eq a b)
          const argsText = sourceCode.text.slice(inner.path.range[1], inner.range[1]);
          return `(${inverted}${argsText}`;
        }
      }
      return sourceCode.getText(inner);
    }

    /**
     * `{{else if ...}}` and the like, which have no closing tag of their own.
     */
    function isElseBlock(node) {
      return /^{{~?else\s/.test(sourceCode.getText(node));
    }

    /**
     * Get the ranges of the two parts to swap, or null if they can not be swapped.
     */
    function getSwapRanges(node) {
      if (node.type !== 'GlimmerBlockStatement') {
        return [node.params[1].range, node.params[2].range];
      }

      // `{{else let ...}}` belongs to its tag, and a `~` next to one of the bodies trims
      // that body only.
      if (
        node.inverse.chained ||
        node.openStrip.close ||
        node.inverseStrip.open ||
        node.inverseStrip.close ||
        node.closeStrip.open
      ) {
        return null;
      }

      let programRange = node.program.range;
      if (node.program.body.length === 0) {
        // an empty body has the range of the whole block
        const start = sourceCode.text.indexOf('}}', node.params[0].range[1]) + 2;
        programRange = [start, sourceCode.text.indexOf('{{', start)];
      }
      return [programRange, node.inverse.range];
    }

    function buildFix(node, messageId) {
      const notExpr = node.params[0];

      if (messageId === 'negatedHelper') {
        return (fixer) => fixer.replaceText(notExpr, getUnwrappedConditionText(notExpr, true));
      }

      const conditionText = getUnwrappedConditionText(notExpr, false);

      if (messageId === 'flipIf') {
        // {{#if (not x)}}A{{else}}B{{/if}} -> {{#if x}}B{{else}}A{{/if}}
        const ranges = getSwapRanges(node);
        if (!ranges) {
          return null;
        }
        const [first, second] = ranges;
        return (fixer) => [
          fixer.replaceText(notExpr, conditionText),
          fixer.replaceTextRange(first, sourceCode.text.slice(...second)),
          fixer.replaceTextRange(second, sourceCode.text.slice(...first)),
        ];
      }

      const keyword = node.path.original;
      const newKeyword = keyword === 'unless' ? 'if' : 'unless';
      return function fix(fixer) {
        const fixes = [
          fixer.replaceText(node.path, newKeyword),
          fixer.replaceText(notExpr, conditionText),
        ];
        if (node.type === 'GlimmerBlockStatement') {
          const start = node.range[0] + sourceCode.getText(node).lastIndexOf(keyword);
          fixes.push(fixer.replaceTextRange([start, start + keyword.length], newKeyword));
        }
        return fixes;
      };
    }

    // eslint-disable-next-line complexity
    function checkNode(node) {
      const nodeIsIf = isIf(node);
      const nodeIsUnless = isUnless(node);

      if (!nodeIsIf && !nodeIsUnless) {
        return;
      }

      if (!hasNotHelper(node)) {
        return;
      }

      const notExpr = node.params[0];

      // (not a b c) with multiple params — can't simply remove negation
      if (notExpr.params?.length > 1) {
        return;
      }

      // Skip `{{else if ...}}` / `{{else unless ...}}` chains for the outer check,
      // unless they have a fixable negated helper inside
      if (node.type === 'GlimmerBlockStatement') {
        if (isElseBlock(node)) {
          if (!simplifyHelpers || !hasNestedFixableHelper(node)) {
            return;
          }
          context.report({
            node: node.params[0],
            messageId: 'negatedHelper',
            fix: buildFix(node, 'negatedHelper'),
          });
          return;
        }

        // Ignore `if ... else if ...` (chained) to avoid forcing negation
        if (
          node.inverse?.body?.length > 0 &&
          node.inverse.body[0].type === 'GlimmerBlockStatement' &&
          nodeIsIf &&
          isIf(node.inverse.body[0])
        ) {
          return;
        }
      }

      const hasFixableHelper = hasNestedFixableHelper(node);

      // If it's `if (not (someHelper ...))` and we can't simplify the helper,
      // don't suggest converting to `unless` (simple-unless rule would reject it)
      if (
        nodeIsIf &&
        notExpr.params?.[0]?.type === 'GlimmerSubExpression' &&
        (!simplifyHelpers || !hasFixableHelper)
      ) {
        return;
      }

      // Determine message
      const isIfElseBlock = node.type === 'GlimmerBlockStatement' && node.inverse?.body?.length > 0;
      const isIfElseInline = node.type !== 'GlimmerBlockStatement' && node.params?.length === 3;
      const shouldFlip = isIfElseBlock || isIfElseInline;

      let messageId;
      if (hasFixableHelper && simplifyHelpers) {
        messageId = 'negatedHelper';
      } else if (shouldFlip && nodeIsIf) {
        messageId = 'flipIf';
      } else if (nodeIsUnless) {
        messageId = 'useIf';
      } else {
        messageId = 'useUnless';
      }

      context.report({
        node: notExpr,
        messageId,
        fix: buildFix(node, messageId),
      });
    }

    return {
      GlimmerBlockStatement: checkNode,
      GlimmerMustacheStatement: checkNode,
      GlimmerSubExpression: checkNode,
    };
  },
};
