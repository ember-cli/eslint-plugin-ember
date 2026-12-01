//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require('../../../lib/rules/template-no-shadowed-elements');
const RuleTester = require('eslint').RuleTester;

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
  parser: require.resolve('ember-eslint-parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
});

ruleTester.run('template-no-shadowed-elements', rule, {
  valid: [
    '<template><div>content</div></template>',
    '<template><form><input /></form></template>',
    '<template>{{#foo-bar as |Baz|}}<Baz />{{/foo-bar}}</template>',
    '<template><FooBar as |Baz|><Baz /></FooBar></template>',
    '<template>{{#with foo=(component "blah-zorz") as |Div|}}<Div></Div>{{/with}}</template>',
    '<template><Foo as |bar|><bar.baz /></Foo></template>',
    // A JS binding that is not used as a tag shadows nothing.
    "const kebab = (value) => value.toLowerCase();\n<template><code>{{kebab 'A'}}</code></template>",
    // A JS binding only shadows the tags inside its own scope.
    'function unrelated() { const code = 1; return code; }\n<template><code>x</code></template>',
    // A lowercase binding that is not an element name is invoked on purpose.
    "import item from './item';\n<template><item /></template>",
    // A configured global is not a binding the template compiler sees.
    {
      code: '<template><svg><linearGradient><stop offset="0" /></linearGradient></svg></template>',
      globals: { stop: 'readonly' },
    },
    // Types have no runtime value.
    {
      filename: 'x.gts',
      code: 'type code = string;\ninterface section {}\n<template><code>x</code><section /></template>',
    },
    {
      filename: 'x.gts',
      code: "import type code from './code';\nimport { type other as section } from './code';\n<template><code>x</code><section /></template>",
    },
    {
      filename: 'x.gts',
      code: 'export function wrap<code>(value: code) {\n  return <template><code>{{value}}</code></template>;\n}',
    },
  ],

  invalid: [
    // In gjs/gts a tag whose name is a JS binding in scope is compiled as a
    // component invocation, so a module-level helper turns <code> into a call.
    {
      code: "const code = (value) => value.toLowerCase();\n<template>{{code 'A'}}<code>x</code></template>",
      output: null,
      errors: [
        {
          message: 'Component name "code" shadows HTML element <code>. Use a different name.',
          type: 'GlimmerElementNode',
        },
      ],
    },
    {
      code: "import div from './my-component';\n<template><div></div></template>",
      output: null,
      errors: [
        {
          message: 'Component name "div" shadows HTML element <div>. Use a different name.',
          type: 'GlimmerElementNode',
        },
      ],
    },
    {
      code: 'export default function wrap(section) {\n  return <template><section>x</section></template>;\n}',
      output: null,
      errors: [
        {
          message: 'Component name "section" shadows HTML element <section>. Use a different name.',
          type: 'GlimmerElementNode',
        },
      ],
    },
    {
      code: '<template><FooBar as |div|><div></div></FooBar></template>',
      output: null,
      errors: [
        {
          message: 'Component name "div" shadows HTML element <div>. Use a different name.',
          type: 'GlimmerElementNode',
        },
      ],
    },
    // Upstream flags any lowercase local block-param invocation, not just
    // names present in a static html-tags list.
    {
      code: '<template><FooBar as |foo|><foo></foo></FooBar></template>',
      output: null,
      errors: [
        {
          message: 'Component name "foo" shadows HTML element <foo>. Use a different name.',
          type: 'GlimmerElementNode',
        },
      ],
    },
  ],
});

const hbsRuleTester = new RuleTester({
  parser: require.resolve('ember-eslint-parser/hbs'),
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

hbsRuleTester.run('template-no-shadowed-elements', rule, {
  valid: [
    { code: '<svg><stop offset="0" /></svg>', globals: { stop: 'readonly' } },
    '<div>content</div>',
    '<form><input /></form>',
    '{{#foo-bar as |Baz|}}<Baz />{{/foo-bar}}',
    '<FooBar as |Baz|><Baz /></FooBar>',
    '{{#with foo=(component "blah-zorz") as |Div|}}<Div></Div>{{/with}}',
    '<Foo as |bar|><bar.baz /></Foo>',
  ],
  invalid: [
    {
      code: '<FooBar as |div|><div></div></FooBar>',
      output: null,
      errors: [
        { message: 'Component name "div" shadows HTML element <div>. Use a different name.' },
      ],
    },
    // Upstream flags any lowercase local block-param invocation, not just
    // names present in a static html-tags list.
    {
      code: '<FooBar as |foo|><foo></foo></FooBar>',
      output: null,
      errors: [
        { message: 'Component name "foo" shadows HTML element <foo>. Use a different name.' },
      ],
    },
  ],
});
