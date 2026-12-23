'use strict';

const ember = require('../utils/ember');
const utils = require('../utils/utils');
const types = require('../utils/types');
const { findVariable } = require('eslint-utils');

const collectObjectPatternBindings = utils.collectObjectPatternBindings;
const isIdentifier = types.isIdentifier;
const isThisExpression = types.isThisExpression;

// Instances of these have their own `get`/`set`, which `Ember.get`/`Ember.set` would not call.
const NON_EMBER_CLASSES = new Set([
  'FormData',
  'Headers',
  'Map',
  'URLSearchParams',
  'WeakMap',
  'TrackedMap',
  'TrackedWeakMap',
]);
const NON_EMBER_FACTORIES = new Set(['trackedMap', 'trackedWeakMap']);

function isNonEmberInstance(node) {
  return (
    (node?.type === 'NewExpression' && NON_EMBER_CLASSES.has(node.callee.name)) ||
    (node?.type === 'CallExpression' && NON_EMBER_FACTORIES.has(node.callee.name))
  );
}

/**
 * Returns the initial value of a variable or of a class field accessed with `this`.
 */
function getInitialValue(node, sourceCode) {
  if (isIdentifier(node)) {
    const definition = findVariable(sourceCode.getScope(node), node)?.defs[0];
    // A destructured variable does not hold the initializer itself.
    return definition?.node.id === definition?.name ? definition?.node.init : null;
  }

  if (node.type === 'MemberExpression' && isThisExpression(node.object) && !node.computed) {
    let classBody = node.parent;
    while (classBody && classBody.type !== 'ClassBody') {
      classBody = classBody.parent;
    }
    const field = classBody?.body.find(
      (member) =>
        member.type === 'PropertyDefinition' &&
        !member.static &&
        member.key.type === node.property.type &&
        member.key.name === node.property.name
    );
    return field?.value;
  }

  return null;
}

//------------------------------------------------------------------------------
// General - use get and set
//------------------------------------------------------------------------------

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'enforce usage of `Ember.get` and `Ember.set`',
      category: 'Ember Object',
      recommended: false,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/use-ember-get-and-set.md',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          ignoreThisExpressions: {
            type: 'boolean',
            default: false,
            description:
              'Enabling allows use of `this.get()` and `this.set()` where you will generally know if `this` is an `Ember.Object`.',
          },
          ignoreNonThisExpressions: {
            type: 'boolean',
            default: false,
            description:
              'Enabling allows use of non-Ember objects like `server.get()` and `map.set()`.',
          },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    let emberImportAliasName;
    // Populated during VariableDeclarator traversal
    const localModulesPresent = {};
    const sourceCode = context.sourceCode;
    const filename = context.filename;
    const options = context.options[0] || {};
    const message = 'Use get/set';

    function report(node) {
      context.report({
        node: node.callee.property,
        message,
        fix(fixer) {
          if (!emberImportAliasName) {
            return null;
          }
          // this.set('foo', 3);
          // └┬─┘ └┬┘ └───┬──┘
          //  │    │      └─────── args
          //  │    └────────────── method
          //  └─────────────────── subject

          const subject = sourceCode.getText(node.callee.object);
          const method = sourceCode.getText(node.callee.property);
          const args = node.arguments.map((a) => sourceCode.getText(a)).join(', ');

          const localModule = localModulesPresent[method];
          const replacementMethod = localModule || `${emberImportAliasName}.${method}`;

          const fixedSource = `${replacementMethod}(${subject}, ${args})`;

          return fixer.replaceText(node, fixedSource);
        },
      });
    }

    const avoidedMethods = ['get', 'set', 'getProperties', 'setProperties', 'getWithDefault'];

    const testMethodsToSkip = new Set(['get', 'set']);

    // Skip mirage directory
    if (ember.isMirageDirectory(filename)) {
      return {};
    }

    return {
      ImportDeclaration(node) {
        emberImportAliasName = ember.getEmberImportAliasName(node) || emberImportAliasName;
      },

      VariableDeclarator(node) {
        const isEmberImported = Boolean(emberImportAliasName);
        const sourceCode = context.sourceCode;
        const scope = sourceCode.getScope(node);
        const isModuleScope = scope.type === 'module';
        if (isEmberImported && isModuleScope) {
          // Populate localModulesPresent as a mapping of (avoided method -> local module alias)
          for (const methodName of avoidedMethods) {
            const destructuredAssignment = collectObjectPatternBindings(node, {
              [emberImportAliasName]: [methodName],
            }).pop();
            if (destructuredAssignment) {
              localModulesPresent[methodName] = destructuredAssignment;
            }
          }
        }
      },

      CallExpression(node) {
        const callee = node.callee;
        const method = callee.property;

        // Skip this.get() and this.set() in tests/
        if (
          ember.isTestFile(filename) &&
          isThisExpression(callee.object) &&
          isIdentifier(method) &&
          testMethodsToSkip.has(method.name)
        ) {
          return;
        }

        // Skip calls made on this
        if (options.ignoreThisExpressions && isThisExpression(callee.object)) {
          return;
        }

        // Skip calls made on non this expression
        if (options.ignoreNonThisExpressions && !isThisExpression(callee.object)) {
          return;
        }

        // Skip calls made on Ember methods
        if (isIdentifier(callee.object) && callee.object.name === emberImportAliasName) {
          return;
        }

        if (
          isIdentifier(method) &&
          avoidedMethods.includes(method.name) &&
          !isNonEmberInstance(getInitialValue(callee.object, sourceCode))
        ) {
          report(node);
        }
      },
    };
  },
};
