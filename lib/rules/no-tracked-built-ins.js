'use strict';

const emberSourceVersion = require('../utils/ember-source-version');

//------------------------------------------------------------------------------
// Mapping from tracked-built-ins exports to @ember/reactive/collections exports
//------------------------------------------------------------------------------

const TRACKED_BUILT_INS_MAPPING = {
  TrackedArray: 'trackedArray',
  TrackedObject: 'trackedObject',
  TrackedMap: 'trackedMap',
  TrackedWeakMap: 'trackedWeakMap',
  TrackedSet: 'trackedSet',
  TrackedWeakSet: 'trackedWeakSet',
};

const TRACKED_BUILT_INS_MODULE = 'tracked-built-ins';
const EMBER_REACTIVE_MODULE = '@ember/reactive/collections';

const ERROR_MESSAGE_IMPORT =
  'Use imports from `@ember/reactive/collections` instead of `tracked-built-ins`.';

function isNameInScope(name, scope) {
  for (let current = scope; current; current = current.upper) {
    if (current.set.has(name)) {
      return true;
    }
  }
  return false;
}

/**
 * The import and the `new` expressions can only be fixed together: every imported class needs a
 * replacement and has to be used with `new` only, and the new name can't be taken already.
 */
function canFixImport(node, sourceCode) {
  const moduleScope = sourceCode.getScope(node);

  return (
    node.specifiers.length > 0 &&
    node.specifiers.every((specifier) => {
      if (
        specifier.type !== 'ImportSpecifier' ||
        !(specifier.imported.name in TRACKED_BUILT_INS_MAPPING)
      ) {
        return false;
      }

      const newName = TRACKED_BUILT_INS_MAPPING[specifier.imported.name];
      const isAliased = specifier.local.name !== specifier.imported.name;
      const { references } = sourceCode.getDeclaredVariables(specifier)[0];

      const isOnlyUsedWithNew = references.every(
        ({ identifier }) =>
          identifier.parent.type === 'NewExpression' && identifier.parent.callee === identifier
      );
      const isNewNameTaken =
        !isAliased &&
        [moduleScope, ...references.map(({ from }) => from)].some((scope) =>
          isNameInScope(newName, scope)
        );

      return isOnlyUsedWithNew && !isNewNameTaken;
    })
  );
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'enforce usage of `@ember/reactive/collections` imports instead of `tracked-built-ins`',
      category: 'Ember Octane',
      recommended: false,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/no-tracked-built-ins.md',
    },
    fixable: 'code',
    schema: [],
    messages: {
      import: ERROR_MESSAGE_IMPORT,
      newExpression:
        'Use `{{newName}}(...)` instead of `new {{oldName}}(...)`. The `@ember/reactive/collections` utilities do not use `new`.',
    },
  },

  ERROR_MESSAGE_IMPORT,

  create(context) {
    // Only report when ember-source >= 6.8 (which provides @ember/reactive/collections)
    if (!emberSourceVersion.isEmberSourceVersionAtLeast(6, 8, context)) {
      return {};
    }

    // Track which imported identifiers map to tracked-built-ins classes
    // so we can fix `new TrackedArray(...)` → `trackedArray(...)`
    const trackedIdentifiers = new Map();

    return {
      ImportDeclaration(node) {
        if (node.source.value !== TRACKED_BUILT_INS_MODULE) {
          return;
        }

        const canFix = canFixImport(node, context.sourceCode);

        context.report({
          node,
          messageId: 'import',
          fix(fixer) {
            if (!canFix) {
              return null;
            }

            const newSpecifiers = node.specifiers.map((s) => {
              const newName = TRACKED_BUILT_INS_MAPPING[s.imported.name];
              if (s.local.name !== s.imported.name) {
                // Has alias: `import { TrackedArray as TA }` → `import { trackedArray as TA }`
                return `${newName} as ${s.local.name}`;
              }
              return newName;
            });

            const newImport = `import { ${newSpecifiers.join(', ')} } from '${EMBER_REACTIVE_MODULE}';`;
            return fixer.replaceText(node, newImport);
          },
        });

        // Register the local names for NewExpression tracking
        for (const specifier of node.specifiers) {
          if (
            specifier.type === 'ImportSpecifier' &&
            specifier.imported.name in TRACKED_BUILT_INS_MAPPING
          ) {
            const isAliased = specifier.local.name !== specifier.imported.name;
            trackedIdentifiers.set(specifier.local.name, {
              newName: TRACKED_BUILT_INS_MAPPING[specifier.imported.name],
              isAliased,
              canFix,
            });
          }
        }
      },

      NewExpression(node) {
        if (node.callee.type === 'Identifier' && trackedIdentifiers.has(node.callee.name)) {
          const oldName = node.callee.name;
          const { newName, isAliased, canFix } = trackedIdentifiers.get(oldName);

          context.report({
            node,
            messageId: 'newExpression',
            data: { oldName, newName },
            fix(fixer) {
              if (!canFix) {
                return null;
              }

              const sourceCode = context.sourceCode;
              const newKeyword = sourceCode.getFirstToken(node);
              const calleeToken = sourceCode.getTokenAfter(newKeyword);
              const fixes = [
                // Remove the `new` keyword and any whitespace up to the callee
                fixer.removeRange([newKeyword.range[0], calleeToken.range[0]]),
              ];
              // Only rename the callee if it's not aliased
              if (!isAliased) {
                fixes.push(fixer.replaceText(node.callee, newName));
              }
              return fixes;
            },
          });
        }
      },
    };
  },
};
