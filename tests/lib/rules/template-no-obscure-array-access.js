//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require('../../../lib/rules/template-no-obscure-array-access');
const RuleTester = require('eslint').RuleTester;

const ruleTester = new RuleTester({
  parser: require.resolve('ember-eslint-parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
});

// Note: @each and [] are not valid in standard Glimmer templates and cause parse errors
// This rule is designed to catch edge cases or custom syntax if they were to exist
// We'll use simpler valid/invalid cases that actually parse
ruleTester.run('template-no-obscure-array-access', rule, {
  valid: [
    '<template>{{items}}</template>',
    '<template>{{this.items}}</template>',
    '<template>{{#each items as |item|}}{{item.name}}{{/each}}</template>',
    '<template>{{get items 0}}</template>',
    '<template>{{items.firstObject.name}}</template>',

    "<template>{{foo bar=(get this 'list.0' )}}</template>",
    "<template><Foo @bar={{get this 'list.0'}} /></template>",
    "<template>{{get this 'list.0'}}</template>",
    '<template>{{foo bar @list}}</template>',
    '<template>Just a regular text in the template bar.[1] bar.1</template>',
    '<template><Foo foo="bar.[1]" /></template>',
    `<template><FooBar
    @subHeaderText={{if
      this.isFooBarV2Enabled
      "foobar"
    }}
  /></template>`,
  ],
  invalid: [
    // Since @each and [] cause parse errors, this rule serves as documentation
    // In practice, the parser will catch these issues before the rule runs

    {
      code: '<template><Foo @onClick={{fn this.func @foo.0.bar}} /></template>',
      output: '<template><Foo @onClick={{fn this.func (get @foo "0.bar")}} /></template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template>{{foo bar=this.list.[0]}}</template>',
      output: '<template>{{foo bar=(get this.list "0")}}</template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template>{{foo bar=@list.[1]}}</template>',
      output: '<template>{{foo bar=(get @list "1")}}</template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template>{{this.list.[0]}}</template>',
      output: '<template>{{get this.list "0"}}</template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template>{{this.list.[0].name}}</template>',
      output: '<template>{{get this.list "0.name"}}</template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template><Foo @bar={{this.list.[0]}} /></template>',
      output: '<template><Foo @bar={{get this.list "0"}} /></template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<template><Foo @bar={{this.list.[0].name.[1].foo}} /></template>',
      output: '<template><Foo @bar={{get this.list "0.name.1.foo"}} /></template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    // Regression: ember-template-lint#2926 — multi-line must NOT duplicate lines
    {
      code: `<template><Component
  title="<error>"
  id={{@model.0.id}}
  as |value|
></Component></template>`,
      output: `<template><Component
  title="<error>"
  id={{get @model "0.id"}}
  as |value|
></Component></template>`,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    // Regression: ember-template-lint#2924 — must NOT eat preceding params
    {
      code: '<template><Button @onClick={{fn this.myFunc @row.0.sha256}}>Button</Button></template>',
      output:
        '<template><Button @onClick={{fn this.myFunc (get @row "0.sha256")}}>Button</Button></template>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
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

hbsRuleTester.run('template-no-obscure-array-access', rule, {
  valid: [
    "{{foo bar=(get this 'list.0' )}}",
    "<Foo @bar={{get this 'list.0'}}",
    "{{get this 'list.0'}}",
    '{{foo bar @list}}',
    'Just a regular text in the template bar.[1] bar.1',
    '<Foo foo="bar.[1]" />',
    `<FooBar
    @subHeaderText={{if
      this.isFooBarV2Enabled
      "foobar"
    }}
  />`,
  ],
  invalid: [
    {
      code: '<Foo @onClick={{fn this.func @foo.0.bar}} />',
      output: '<Foo @onClick={{fn this.func (get @foo "0.bar")}} />',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "@foo.0.bar". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '{{foo bar=this.list.[0]}}',
      output: '{{foo bar=(get this.list "0")}}',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "this.list.[0]". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '{{foo bar=@list.[1]}}',
      output: '{{foo bar=(get @list "1")}}',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "@list.[1]". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '{{this.list.[0]}}',
      output: '{{get this.list "0"}}',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "this.list.[0]". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '{{this.list.[0].name}}',
      output: '{{get this.list "0.name"}}',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "this.list.[0].name". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '<Foo @bar={{this.list.[0]}} />',
      output: '<Foo @bar={{get this.list "0"}} />',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "this.list.[0]". Use computed properties or helpers instead.',
        },
      ],
    },
    {
      code: '<Foo @bar={{this.list.[0].name.[1].foo}} />',
      output: '<Foo @bar={{get this.list "0.name.1.foo"}} />',
      errors: [
        {
          message:
            'Unexpected obscure array access pattern "this.list.[0].name.[1].foo". Use computed properties or helpers instead.',
        },
      ],
    },
  ],
});

ruleTester.run('template-no-obscure-array-access (gjs/gts)', rule, {
  valid: [],
  invalid: [
    // `get` is not a keyword in gjs/gts, so the autofix imports it
    {
      filename: 'test.gjs',
      code: '<template>{{@list.[0].name}}</template>',
      output: `import { get } from '@ember/helper';
<template>{{get @list "0.name"}}</template>`,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      filename: 'test.gts',
      code: `import { hash } from '@ember/helper';
const Foo = <template>{{yield (hash first=@list.[0])}}</template>;`,
      output: `import { get } from '@ember/helper';
import { hash } from '@ember/helper';
const Foo = <template>{{yield (hash first=(get @list "0"))}}</template>;`,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    // `get` is already imported
    {
      filename: 'test.gjs',
      code: `import { get } from '@ember/helper';
<template>{{@list.[0]}} {{@list.[1]}}</template>`,
      output: `import { get } from '@ember/helper';
<template>{{get @list "0"}} {{get @list "1"}}</template>`,
      errors: [{ messageId: 'noObscureArrayAccess' }, { messageId: 'noObscureArrayAccess' }],
    },
    {
      filename: 'test.gjs',
      code: `import { get as read } from '@ember/helper';
<template>{{@list.[0]}}</template>`,
      output: `import { get as read } from '@ember/helper';
<template>{{read @list "0"}}</template>`,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    // the name of the helper means something else here
    {
      filename: 'test.gjs',
      code: `import { get } from '@ember/object';
<template>{{@list.[0]}}</template>`,
      output: null,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      filename: 'test.gjs',
      code: `import { get } from '@ember/helper';
<template>{{#let @user as |get|}}{{get.name}} {{@list.[0]}}{{/let}}</template>`,
      output: null,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
  ],
});

hbsRuleTester.run('template-no-obscure-array-access (curlies and calls)', rule, {
  valid: [],
  invalid: [
    // keeps `{{{` and `~`
    {
      code: '{{{this.posts.[0].body}}}',
      output: '{{{get this.posts "0.body"}}}',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    {
      code: '<b> {{~this.posts.[0].title~}} </b>',
      output: '<b> {{~get this.posts "0.title"~}} </b>',
      errors: [{ messageId: 'noObscureArrayAccess' }],
    },
    // the value is called, and `{{(get ...) 1}}` does not compile
    ...[
      '{{this.formats.[0].run 1}}',
      '{{this.formats.[0].run value=1}}',
      '{{foo (this.formats.[0].run 1)}}',
      '{{#this.formats.[0].run}}text{{/this.formats.[0].run}}',
    ].map((code) => ({
      code,
      output: null,
      errors: [{ messageId: 'noObscureArrayAccess' }],
    })),
  ],
});
