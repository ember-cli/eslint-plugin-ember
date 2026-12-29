'use strict';

const { insertImportDeclaration } = require('./fixer');

module.exports = { buildGetHelperFix };

function findVariable(sourceCode, node, name) {
  let scope = sourceCode.getScope(node);
  while (scope) {
    const variable = scope.set.get(name);
    if (variable) {
      return variable;
    }
    scope = scope.upper;
  }
  return null;
}

/**
 * `get` is not a keyword in gjs/gts, so it has to be imported there.
 *
 * @returns {{ name: string, needsImport: boolean } | null} `null` when the helper can not be used
 * at `node`, because its name already means something else there.
 */
function resolveGetHelper(context, node) {
  const isStrictMode = context.filename.endsWith('.gjs') || context.filename.endsWith('.gts');
  if (!isStrictMode) {
    return { name: 'get', needsImport: false };
  }

  const { sourceCode } = context;
  const specifier = sourceCode.ast.body
    .filter(
      (statement) =>
        statement.type === 'ImportDeclaration' && statement.source.value === '@ember/helper'
    )
    .flatMap((statement) => statement.specifiers)
    .find((specifier) => specifier.imported?.name === 'get');

  const name = specifier?.local.name ?? 'get';
  const variable = findVariable(sourceCode, node, name);
  if (specifier) {
    return variable?.defs[0]?.node === specifier ? { name, needsImport: false } : null;
  }
  return variable ? null : { name, needsImport: true };
}

/**
 * Build a fix that reads a template path through the `get` helper,
 * e.g. `this.items.0.name` => `get this.items "0.name"`.
 *
 * @param {import('eslint').Rule.RuleContext} context
 * @param {Object} node The GlimmerPathExpression to replace
 * @param {string} target The object to read from, e.g. `this.items`
 * @param {string} key The path to read, e.g. `0.name`
 * @returns {((fixer: import('eslint').Rule.RuleFixer) => import('eslint').Rule.Fix[]) | null}
 * `null` when there is no safe fix
 */
function buildGetHelperFix(context, node, target, key) {
  const { parent } = node;
  const isCallee = parent.path === node;

  // `{{this.items.0.format value}}` calls the value, and `{{(get ...) value}}` does not compile.
  if (
    isCallee &&
    (parent.type !== 'GlimmerMustacheStatement' ||
      parent.params.length > 0 ||
      parent.hash?.pairs.length > 0)
  ) {
    return null;
  }

  const helper = resolveGetHelper(context, node);
  if (!helper) {
    return null;
  }

  const call = `${helper.name} ${target} "${key}"`;

  return (fixer) => {
    const fixes = [fixer.replaceText(node, isCallee ? call : `(${call})`)];
    if (helper.needsImport) {
      fixes.push(insertImportDeclaration(context.sourceCode, fixer, '@ember/helper', 'get'));
    }
    return fixes;
  };
}
