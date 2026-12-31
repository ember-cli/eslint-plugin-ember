'use strict';

const types = require('../utils/types');
const ember = require('../utils/ember');
const { getImportIdentifier } = require('../utils/import');

//------------------------------------------------------------------------------
// General rule - Use brace expansion
//------------------------------------------------------------------------------

const ERROR_MESSAGE = 'Use brace expansion';

function canExpand(key, index, keys) {
  function hasAlternative(prefix, suffix = '') {
    if (!prefix && !suffix) {
      return false;
    }

    return keys.some((other, i) => {
      if (i === index || !other.startsWith(prefix) || !other.endsWith(suffix)) {
        return false;
      }

      // We can add a dotted path or flatten one group, but Ember doesn't
      // allow nested brace groups.
      const middle = other.slice(prefix.length, other.length - suffix.length);
      return /^(?:[^{}]+|{[^{}]+})$/.test(middle);
    });
  }

  for (const group of key.matchAll(/{[^{}]+}/g)) {
    const prefix = key.slice(0, group.index);
    const suffix = key.slice(group.index + group[0].length);
    if (hasAlternative(prefix, suffix)) {
      return true;
    }
  }

  // Start a new group at a shared path prefix, after any existing groups.
  const dot = key.indexOf('.', key.lastIndexOf('}') + 1);
  return dot !== -1 && hasAlternative(key.slice(0, dot + 1));
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'layout',
    docs: {
      description: 'enforce usage of brace expansion in computed property dependent keys',
      category: 'Computed Properties',
      recommended: true,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/use-brace-expansion.md',
    },
    fixable: null,
    schema: [],
  },

  ERROR_MESSAGE,

  create(context) {
    let importedEmberName;
    let importedComputedName;

    return {
      ImportDeclaration(node) {
        if (node.source.value === 'ember') {
          importedEmberName = importedEmberName || getImportIdentifier(node, 'ember');
        }
        if (node.source.value === '@ember/object') {
          importedComputedName =
            importedComputedName || getImportIdentifier(node, '@ember/object', 'computed');
        }
      },

      CallExpression(node) {
        if (!ember.isComputedProp(node, importedEmberName, importedComputedName)) {
          return;
        }

        const keys = node.arguments
          .filter(
            (arg) =>
              types.isLiteral(arg) && typeof arg.value === 'string' && arg.value.includes('.')
          )
          .map((arg) => arg.value);

        if (keys.some(canExpand)) {
          context.report({
            node,
            message: ERROR_MESSAGE,
            loc: {
              // Only report the string arguments (dependent keys) of the computed property (not the entire function body).
              start: node.arguments[0].loc.start,
              end: node.arguments.at(-2).loc.end,
            },
          });
        }
      },
    };
  },
};
