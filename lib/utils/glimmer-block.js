'use strict';

/**
 * Whether a block is an `{{else if ...}}` or the like, which has no closing tag of its own.
 */
function isElseBlock(node, sourceCode) {
  return /^{{~?else\s/.test(sourceCode.getText(node));
}

/**
 * Get the range of the first body of a block. The parser gives an empty body the range of
 * the whole block.
 */
function getProgramRange(node, sourceCode) {
  if (node.program.body.length > 0) {
    return node.program.range;
  }
  const { text } = sourceCode;
  const lastArgument = node.hash ?? node.params.at(-1);
  const start = text.indexOf('}}', lastArgument.range[1]) + 2;
  return [start, text.indexOf('{{', start)];
}

/**
 * Rename the closing tag of a block. A mustache and an else block have none.
 */
function renameClosingTag(fixer, node, sourceCode, newName) {
  if (node.type !== 'GlimmerBlockStatement' || isElseBlock(node, sourceCode)) {
    return [];
  }
  const name = node.path.original;
  const start = node.range[0] + sourceCode.getText(node).lastIndexOf(name);
  return [fixer.replaceTextRange([start, start + name.length], newName)];
}

module.exports = { isElseBlock, getProgramRange, renameClosingTag };
