'use strict';

const emberUtils = require('../utils/ember');
const types = require('../utils/types');
const { getImportIdentifier } = require('../utils/import');

// Computed macros imported from `@ember/object/computed` that build a dependent
// key of the form `${dependentKey}.@each.${propertyKey}` from their second
// (property key) argument. Other macros such as `uniqBy` only depend on
// `${dependentKey}.[]`, so they are intentionally excluded.
const EACH_PROPERTY_KEY_MACROS = ['mapBy', 'filterBy'];

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

const ERROR_MESSAGE =
  'Dependent keys containing `@each` only work one level deep. You cannot use nested forms like: `todos.@each.owner.name`. Please create an intermediary computed property instead.';

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow usage of deeply-nested computed property dependent keys with `@each`',
      category: 'Computed Properties',
      recommended: true,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/no-deeply-nested-dependent-keys-with-each.md',
    },
    fixable: null,
    schema: [],
  },

  ERROR_MESSAGE,

  create(context) {
    let importedEmberName;
    let importedComputedName;
    // Local names that the relevant macros are imported under.
    const importedMacroNames = new Set();

    function reportIfDeeplyNested(node, key) {
      const parts = key.split('.');
      const indexOfAtEach = parts.indexOf('@each');
      if (indexOfAtEach < 0) {
        return;
      }
      if (parts.length > indexOfAtEach + 2) {
        context.report({
          node,
          message: ERROR_MESSAGE,
        });
      }
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value === 'ember') {
          importedEmberName = importedEmberName || getImportIdentifier(node, 'ember');
        }
        if (node.source.value === '@ember/object') {
          importedComputedName =
            importedComputedName || getImportIdentifier(node, '@ember/object', 'computed');
        }
        if (node.source.value === '@ember/object/computed') {
          for (const macroName of EACH_PROPERTY_KEY_MACROS) {
            const localName = getImportIdentifier(node, '@ember/object/computed', macroName);
            if (localName) {
              importedMacroNames.add(localName);
            }
          }
        }
      },

      CallExpression(node) {
        if (emberUtils.isComputedProp(node, importedEmberName, importedComputedName)) {
          for (const key of emberUtils.parseDependentKeys(node)) {
            reportIfDeeplyNested(node, key);
          }
        } else if (types.isIdentifier(node.callee) && importedMacroNames.has(node.callee.name)) {
          // Macros like `mapBy('foo', 'bar.baz')` and `filterBy('foo', 'bar.baz')`
          // build the dependent key `foo.@each.bar.baz` behind the scenes.
          const [dependentKeyNode, propertyKeyNode] = node.arguments;
          if (
            dependentKeyNode &&
            types.isStringLiteral(dependentKeyNode) &&
            propertyKeyNode &&
            types.isStringLiteral(propertyKeyNode)
          ) {
            reportIfDeeplyNested(node, `${dependentKeyNode.value}.@each.${propertyKeyNode.value}`);
          }
        }
      },
    };
  },
};
