'use strict';

const { getImportIdentifier } = require('../utils/import');
const { isClassPropertyOrPropertyDefinitionWithDecorator } = require('../utils/decorators');

const ERROR_MESSAGE =
  'Do not read from `this.args` in a class field, as the value will not update when the args change. Use a getter instead.';

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow reading from `this.args` in class fields',
      category: 'Ember Octane',
      recommended: false,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/no-args-in-class-fields.md',
    },
    fixable: null,
    schema: [],
    messages: {
      main: ERROR_MESSAGE,
    },
  },
  create(context) {
    let trackedImportName;

    return {
      ImportDeclaration(node) {
        if (node.source.value === '@glimmer/tracking') {
          trackedImportName =
            trackedImportName || getImportIdentifier(node, '@glimmer/tracking', 'tracked');
        }
      },

      'MemberExpression[object.object.type="ThisExpression"][object.property.name="args"]'(node) {
        let child = node;
        // Code inside a function runs later, not when the field is initialized.
        while (child.parent && !/Function|ClassBody|StaticBlock/.test(child.parent.type)) {
          const { parent } = child;
          if (parent.type === 'PropertyDefinition' || parent.type === 'ClassProperty') {
            // `@tracked` fields are reported by `no-tracked-properties-from-args`.
            const isTracked =
              parent.decorators?.length > 0 &&
              isClassPropertyOrPropertyDefinitionWithDecorator(parent, trackedImportName);
            if (parent.value === child && !parent.static && !isTracked) {
              context.report({ node, messageId: 'main' });
            }
            return;
          }
          child = parent;
        }
      },
    };
  },
};
