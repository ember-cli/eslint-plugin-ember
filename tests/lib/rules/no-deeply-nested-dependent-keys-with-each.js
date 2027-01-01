//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require('../../../lib/rules/no-deeply-nested-dependent-keys-with-each');
const RuleTester = require('eslint').RuleTester;

const { ERROR_MESSAGE } = rule;

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester({
  parser: require.resolve('@babel/eslint-parser'),
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    ecmaFeatures: { legacyDecorators: true },
  },
});
ruleTester.run('no-deeply-nested-dependent-keys-with-each', rule, {
  valid: [
    "import Ember from 'ember'; Ember.computed(function() {})",
    "import Ember from 'ember'; Ember.computed('foo', function() {})",
    "import Ember from 'ember'; Ember.computed('foo', function() {}).readOnly()",
    "import Ember from 'ember'; Ember.computed('foo.bar', function() {})",
    "import Ember from 'ember'; Ember.computed('foo.bar.@each.baz', function() {})",
    "import Ember from 'ember'; Ember.computed('foo.@each.bar', function() {})",
    "import Ember from 'ember'; Ember.computed('foo.@each.{bar,baz}', function() {})",
    "import { computed } from '@ember/object'; computed(function() {})",
    "import { computed } from '@ember/object'; computed('foo', function() {})",
    "import { computed } from '@ember/object'; computed('foo', function() {}).readOnly()",
    "import { computed } from '@ember/object'; computed('foo.bar', function() {})",
    "import { computed } from '@ember/object'; computed('foo.bar.@each.baz', function() {})",
    "import { computed } from '@ember/object'; computed('foo.@each.bar', function() {})",
    "import { computed } from '@ember/object'; computed('foo.@each.{bar,baz}', function() {})",

    // Not Ember's `computed` function:
    "otherClass.computed('foo.@each.bar.baz', function() {})",
    "otherClass.myFunction('foo.@each.bar.baz', function() {})",
    "myFunction('foo.@each.bar.baz', function() {})",
    "import Ember from 'ember'; Ember.myFunction('foo.@each.bar.baz', function() {})",
    "import { computed } from '@ember/object'; computed.unrelatedFunction('foo.@each.bar.baz', function() {})",
    "import Ember from 'ember'; Ember.computed.unrelatedFunction('foo.@each.bar.baz', function() {})",

    // Computed macros with a property key that is not nested (no dot):
    "import { mapBy } from '@ember/object/computed'; mapBy('foo', 'bar')",
    "import { filterBy } from '@ember/object/computed'; filterBy('foo', 'bar')",
    "import { filterBy } from '@ember/object/computed'; filterBy('foo', 'bar', true)",

    // Computed macros with a non-literal property key (should not crash or report):
    "import { mapBy } from '@ember/object/computed'; mapBy('foo', someProperty)",
    "import { filterBy } from '@ember/object/computed'; filterBy(foo, 'bar.baz')",

    // Macros that do not build an `@each.<propertyKey>` dependency (e.g. `uniqBy` depends on `foo.[]`):
    "import { uniqBy } from '@ember/object/computed'; uniqBy('foo', 'bar.baz')",

    // Not the imported macros:
    "mapBy('foo', 'bar.baz')",
    "filterBy('foo', 'bar.baz')",
    "import { mapBy } from 'some-other-module'; mapBy('foo', 'bar.baz')",
  ],
  invalid: [
    {
      code: "import Ember from 'ember'; Ember.computed('foo.@each.bar.baz', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import Ember from 'ember'; Ember.computed('foo.@each.bar.baz', function() {}).readOnly()",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import Ember from 'ember'; Ember.computed('foo.@each.bar.[]', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import Ember from 'ember'; Ember.computed('foo.@each.bar.@each.baz', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object'; computed('foo.@each.bar.baz', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object'; computed('foo.@each.bar.baz', function() {}).readOnly()",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object'; computed('foo.@each.bar.[]', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object'; computed('foo.@each.bar.@each.baz', function() {})",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object'; class Test { @computed('foo.@each.bar.baz') get someProp() { return true; } }",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },

    // Computed macros whose property key builds a deeply-nested `@each` dependency:
    {
      // `mapBy('foo', 'bar.baz')` builds the dependent key `foo.@each.bar.baz`.
      code: "import { mapBy } from '@ember/object/computed'; mapBy('foo', 'bar.baz')",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      // `filterBy('foo', 'bar.baz')` builds the dependent key `foo.@each.bar.baz`.
      code: "import { filterBy } from '@ember/object/computed'; filterBy('foo', 'bar.baz')",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      // `filterBy` with an additional value argument still builds `foo.@each.bar.baz`.
      code: "import { filterBy } from '@ember/object/computed'; filterBy('foo', 'bar.baz', true)",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
    {
      // Aliased import.
      code: "import { filterBy as fb } from '@ember/object/computed'; fb('foo', 'bar.baz')",
      output: null,
      errors: [{ message: ERROR_MESSAGE, type: 'CallExpression' }],
    },
  ],
});
