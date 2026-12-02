'use strict';

const utils = require('../utils/utils');
const types = require('../utils/types');
const { getImportIdentifier } = require('../utils/import');
const { ReferenceTracker } = require('eslint-utils');
const { globalMap, esmMap } = require('../utils/jquery');
const jqueryMethods = require('../utils/jquery-methods');

//------------------------------------------------------------------------------
// General rule - Don’t use jQuery without Ember Run Loop
//------------------------------------------------------------------------------

const ERROR_MESSAGE = "Don't use jQuery without Ember Run Loop";

// https://api.emberjs.com/ember/3.24/classes/@ember%2Frunloop
const EMBER_RUNLOOP_FUNCTIONS = [
  'begin',
  'bind',
  'cancel',
  'debounce',
  'end',
  'join',
  'later',
  'next',
  'once',
  'run',
  'schedule',
  'scheduleOnce',
  'throttle',
];

// jQuery methods that return another jQuery object, so `.on()` can still follow them.
const JQUERY_TRAVERSAL_METHODS = new Set([
  'children',
  'closest',
  'eq',
  'filter',
  'find',
  'first',
  'has',
  'last',
  'next',
  'not',
  'parent',
  'parents',
  'prev',
  'siblings',
]);

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow usage of jQuery without an Ember run loop',
      category: 'jQuery',
      recommended: true,
      url: 'https://github.com/ember-cli/eslint-plugin-ember/tree/master/docs/rules/jquery-ember-run.md',
    },
    fixable: null,
    schema: [],
  },

  ERROR_MESSAGE,

  create(context) {
    const report = function (node) {
      context.report({ node, message: ERROR_MESSAGE });
    };

    let importedEmberName;
    const importedRunloopFunctions = [];

    // Check for imported call to: bind()
    function isBindCall(expression) {
      return (
        types.isCallExpression(expression) &&
        expression.callee.type === 'Identifier' &&
        importedRunloopFunctions.includes(expression.callee.name)
      );
    }

    // Check for old-style: Ember.run.bind()
    function isEmberBindCall(expression) {
      return (
        types.isCallExpression(expression) &&
        expression.callee.type === 'MemberExpression' &&
        expression.callee.property.type === 'Identifier' &&
        EMBER_RUNLOOP_FUNCTIONS.includes(expression.callee.property.name) &&
        expression.callee.object.type === 'MemberExpression' &&
        expression.callee.object.property.type === 'Identifier' &&
        expression.callee.object.property.name === 'run' &&
        expression.callee.object.object.type === 'Identifier' &&
        expression.callee.object.object.name === importedEmberName
      );
    }

    function checkOnCall(onCall) {
      const fnNodes = utils.findNodes(onCall.arguments, 'ArrowFunctionExpression');
      for (const fnNode of fnNodes) {
        const fnBody = fnNode.body.body;
        const fnExpressions = utils.findNodes(fnBody, 'ExpressionStatement');
        for (const fnExpression of fnExpressions) {
          const expression = fnExpression.expression;
          if (!isBindCall(expression) && !isEmberBindCall(expression)) {
            if (types.isCallExpression(expression)) {
              report(expression.callee);
            } else {
              report(expression);
            }
          }
        }
      }
    }

    // `node` is an expression that evaluates to a jQuery object (when `isJqueryObject` is true) or the
    // result of a `$.method()` call. Only a jQuery object is followed through traversal calls and variables.
    function checkJqueryCall(node, isJqueryObject = true) {
      const parent = node.parent;
      if (
        parent.type === 'MemberExpression' &&
        parent.object === node &&
        parent.property.type === 'Identifier' &&
        parent.parent.type === 'CallExpression'
      ) {
        const methodName = parent.property.name;
        // Check to see if this jquery call looks like: $(...).on(() => { ... }));
        if (methodName === 'on') {
          checkOnCall(parent.parent);
        } else if (
          isJqueryObject &&
          parent.parent.callee === parent &&
          JQUERY_TRAVERSAL_METHODS.has(methodName)
        ) {
          // $(...).find('button').on(...)
          checkJqueryCall(parent.parent);
        }
      } else if (
        isJqueryObject &&
        parent.type === 'VariableDeclarator' &&
        parent.init === node &&
        parent.id.type === 'Identifier'
      ) {
        // const $el = $(...); $el.on(...)
        const [variable] = context.sourceCode.getDeclaredVariables(parent);
        const writes = variable.references.filter((reference) => reference.isWrite());
        if (writes.length === 1) {
          for (const reference of variable.references) {
            if (reference.isRead()) {
              checkJqueryCall(reference.identifier);
            }
          }
        }
      }
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value === 'ember') {
          importedEmberName = importedEmberName || getImportIdentifier(node, 'ember');
        }
        if (node.source.value === '@ember/runloop') {
          importedRunloopFunctions.push(
            ...EMBER_RUNLOOP_FUNCTIONS.map((fn) =>
              getImportIdentifier(node, '@ember/runloop', fn)
            ).filter((fn) => fn !== undefined)
          );
        }
      },

      'Program:exit'(node) {
        const sourceCode = context.sourceCode;
        const scope = sourceCode.getScope(node);

        const tracker = new ReferenceTracker(scope);

        /**
         * Global references
         *
         * eg; $(body) and $.post()
         */
        for (const { node, path } of tracker.iterateGlobalReferences(globalMap)) {
          checkJqueryCall(node, !jqueryMethods.includes(path.at(-1)));
        }

        /**
         * ESM references
         *   import $ from 'jquery'
         *   import { $ as jq } from 'ember'
         *
         * eg;
         *   $(body) and jq.post()
         */
        for (const { node, path } of tracker.iterateEsmReferences(esmMap)) {
          checkJqueryCall(node, !jqueryMethods.includes(path.at(-1)));
        }
      },
    };
  },
};
