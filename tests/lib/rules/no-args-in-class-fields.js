//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require('../../../lib/rules/no-args-in-class-fields');
const RuleTester = require('eslint').RuleTester;

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
  parser: require.resolve('@babel/eslint-parser'),
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

ruleTester.run('no-args-in-class-fields', rule, {
  valid: [
    'class Test { get foo() { return this.args.foo; } }',
    'class Test { constructor() { super(...arguments); this.foo = this.args.foo; } }',
    'class Test { save = () => this.args.onSave(); }',
    'class Test { save = function () { return this.args.foo; }; }',
    'class Test { items = [{ get foo() { return this.args.foo; } }]; }',
    'class Test { args = this.args; }',
    'class Test { foo = this.foo.bar; }',
    'class Test { foo = args.foo; }',
    'class Test { static foo = this.args.foo; }',
    'class Test { [this.args.foo] = 1; }',
    'const foo = this.args.foo;',
    `
      import { tracked } from '@glimmer/tracking';

      class Test { @tracked foo = this.args.foo; }`,
  ],
  invalid: [
    'class Test { foo = this.args.foo; }',
    'class Test { #foo = this.args.foo; }',
    'class Test { foo = this.args?.foo; }',
    'class Test { foo = this.args.foo.bar; }',
    'class Test { foo = this.args.foo ?? 1; }',
    'class Test { foo = [this.args.foo]; }',
    'class Test { foo = new Foo({ bar: this.args.bar }); }',
    'const Test = class { @someDecorator foo = this.args.foo; };',
  ].map((code) => ({ code, output: null, errors: [{ messageId: 'main' }] })),
});
