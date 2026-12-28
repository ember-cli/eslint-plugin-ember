//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require('../../../lib/rules/require-computed-macros');
const RuleTester = require('eslint').RuleTester;
const { addComputedImport } = require('../../helpers/test-case');

const {
  ERROR_MESSAGE_READS,
  ERROR_MESSAGE_AND,
  ERROR_MESSAGE_OR,
  ERROR_MESSAGE_GT,
  ERROR_MESSAGE_GTE,
  ERROR_MESSAGE_LT,
  ERROR_MESSAGE_LTE,
  ERROR_MESSAGE_NOT,
  ERROR_MESSAGE_EQUAL,
  ERROR_MESSAGE_FILTER_BY,
  ERROR_MESSAGE_MAP_BY,
} = rule;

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

ruleTester.run('require-computed-macros', rule, {
  valid: [
    'computed()',
    'computed(true)',
    'computed(function() {})',
    'computed(function() { return; })',
    'computed(function() { someCall(); return this.x; })', // Multiple statements in function body.
    'computed(function() { return this.x; }, SOME_OTHER_ARG)', // Function isn't last arg.
    'computed(function() { notAReturnStatement(); })',
    'other(function() { return this.x; })',

    // READS
    "reads('x')",
    'computed(function() { return this; })',
    'computed(function() { return SOME_VAR; })',
    'computed(function() { return this.get(SOME_VAR); })',
    'computed(function() { return this.prop[123]; })',
    'computed(function() { return this.prop[i]; })',
    'computed(function() { return this.someFunction(); })',
    'computed(function() { return this.prop.someFunction(); })',

    // AND
    "and('x', 'y')",
    'computed(function() { return SOME_VAR && OTHER_VAR; })',
    'computed(function() { return this.x && this.y || this.z; })', // Mixed operators.
    'computed(function() { return 123 && this.x; })', // With a Literal.
    'computed(function() { return this.x && 123; })', // With a Literal.
    'computed(function() { return this.get("x") && this.get("y") || this.get("z"); })', // Mixed operators (and this.get)

    // OR
    "or('x', 'y')",
    'computed(function() { return SOME_VAR || OTHER_VAR; })',

    // GT
    "gt('x', 123)",
    'computed(function() { return SOME_VAR > OTHER_VAR; })',
    'computed(function() { return this.x > this.y; })',

    // GTE
    "gte('x', 123)",
    'computed(function() { return SOME_VAR >= OTHER_VAR; })',

    // LT
    "lt('x', 123)",
    'computed(function() { return SOME_VAR < OTHER_VAR; })',

    // LTE
    "lte('x', 123)",
    'computed(function() { return SOME_VAR <= OTHER_VAR; })',

    // NOT
    "not('x')",
    'computed(function() { return !SOME_VAR; })',

    // EQUAL
    "equal('x', 123)",
    'computed(function() { return SOME_VAR === 123; })',
    'computed(function() { return SOME_VAR === "Hello"; })',
    'computed(function() { return this.prop === MY_VAR; })',
    "computed(function() { return this.get('prop') === MY_VAR; })",
    'computed(function() { return this.prop === this.otherProp; })',

    // FILTERBY
    "filterBy('chores', 'done', true)",
    'computed(function() { return this.chores.filterBy(this.otherProp, true); })', // Ignored because value depends on function's `this`.
    "computed(function() { return this.chores.filterBy('done', this.otherProp); })", // Ignored because value depends on function's `this`.

    // MAPBY
    "mapBy('children', 'age')",
    "computed(function() { return this.children?.mapBy('age'); })", // Ignored because function might not exist.
    "computed(function() { return this.nested?.children.mapBy('age'); })", // Ignored because function might not exist.
    'computed(function() { return this.children.mapBy(this.otherProp); })', // Ignored because value depends on function's `this`.
    'computed(function() { return this.children.mapBy(someFunction(this.otherProp)); })', // Ignored because value depends on function's `this`.

    // Decorator (these are ignored when the `includeNativeGetters` option is off):
    "class Test { @computed('x') get someProp() { return this.x; } }",
    'class Test { @computed() get someProp() { return this.x && this.y; } }',
    'class Test { @computed() get someProp() { return this.x > 123; } }',
    "class Test { @computed() get someProp() { return this.children.mapBy('age'); } }",
  ],
  invalid: [
    // READS
    {
      code: 'computed(function() { return this.x; })',
      output: "import { reads } from '@ember/object/computed';\nreads('x')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: "import Ember from 'ember'; Ember.computed(function() { return this.x; })",
      output:
        "import Ember from 'ember';\nimport { reads } from '@ember/object/computed'; reads('x')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: 'computed(function() { return this.x.y; })', // Nested path.
      output: "import { reads } from '@ember/object/computed';\nreads('x.y')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: "computed(function() { return this.get('x.y'); })", // this.get()
      output: "import { reads } from '@ember/object/computed';\nreads('x.y')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: "computed('x', function() { return this.x; })", // With dependent key.
      output: "import { reads } from '@ember/object/computed';\nreads('x')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      // Optional chaining.
      code: 'computed(function() { return this.x?.y?.z; })',
      output: "import { reads } from '@ember/object/computed';\nreads('x.y.z')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      // Optional chaining unnecessarily used on `this`.
      code: 'computed(function() { return this?.x?.y?.z; })',
      output: "import { reads } from '@ember/object/computed';\nreads('x.y.z')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      // Decorator:
      code: "class Test { @computed('x') get someProp() { return this.x; } }",
      options: [{ includeNativeGetters: true }],
      output:
        "import { reads } from '@ember/object/computed';\nclass Test { @reads('x') someProp }",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'MethodDefinition' }],
    },

    // READS - self-referential (no autofix)
    {
      code: "({ storeIds: computed('storeIds', function() { return this.storeIds; }) })",
      output: null,
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },

    // AND
    {
      code: 'computed(function() { return this.x && this.y; })',
      output: "import { and } from '@ember/object/computed';\nand('x', 'y')",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'CallExpression' }],
    },
    {
      code: 'computed(function() { return this.x && this.y && this.z; })', // Three parts.
      output: "import { and } from '@ember/object/computed';\nand('x', 'y', 'z')",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'CallExpression' }],
    },
    {
      code: 'computed(function() { return this.x && this.y.z && this.w; })', // Three parts with a nested path.
      output: "import { and } from '@ember/object/computed';\nand('x', 'y.z', 'w')",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'CallExpression' }],
    },
    {
      code: "computed(function() { return this.get('x') && this.get('y.z') && this.w; })", // Three parts with a nested path (and this.get).
      output: "import { and } from '@ember/object/computed';\nand('x', 'y.z', 'w')",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'CallExpression' }],
    },
    {
      // Optional chaining.
      code: 'computed(function() { return this.x?.y && this.z; })',
      output: "import { and } from '@ember/object/computed';\nand('x.y', 'z')",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'CallExpression' }],
    },
    {
      // Decorator:
      code: 'class Test { @computed() get someProp() { return this.x && this.y; } }',
      options: [{ includeNativeGetters: true }],
      output:
        "import { and } from '@ember/object/computed';\nclass Test { @and('x', 'y') someProp }",
      errors: [{ message: ERROR_MESSAGE_AND, type: 'MethodDefinition' }],
    },

    // OR
    {
      code: 'computed(function() { return this.x || this.y; })',
      output: "import { or } from '@ember/object/computed';\nor('x', 'y')",
      errors: [{ message: ERROR_MESSAGE_OR, type: 'CallExpression' }],
    },

    // GT
    {
      code: 'computed(function() { return this.x > 123; })',
      output: "import { gt } from '@ember/object/computed';\ngt('x', 123)",
      errors: [{ message: ERROR_MESSAGE_GT, type: 'CallExpression' }],
    },
    {
      // Optional chaining:
      code: 'computed(function() { return this.x?.y > 123; })',
      output: "import { gt } from '@ember/object/computed';\ngt('x.y', 123)",
      errors: [{ message: ERROR_MESSAGE_GT, type: 'CallExpression' }],
    },
    {
      // Decorator:
      code: 'class Test { @computed() get someProp() { return this.x > 123; } }',
      options: [{ includeNativeGetters: true }],
      output: "import { gt } from '@ember/object/computed';\nclass Test { @gt('x', 123) someProp }",
      errors: [{ message: ERROR_MESSAGE_GT, type: 'MethodDefinition' }],
    },

    // GTE
    {
      code: 'computed(function() { return this.x >= 123; })',
      output: "import { gte } from '@ember/object/computed';\ngte('x', 123)",
      errors: [{ message: ERROR_MESSAGE_GTE, type: 'CallExpression' }],
    },

    // LT
    {
      code: 'computed(function() { return this.x < 123; })',
      output: "import { lt } from '@ember/object/computed';\nlt('x', 123)",
      errors: [{ message: ERROR_MESSAGE_LT, type: 'CallExpression' }],
    },

    // LTE
    {
      code: 'computed(function() { return this.x <= 123; })',
      output: "import { lte } from '@ember/object/computed';\nlte('x', 123)",
      errors: [{ message: ERROR_MESSAGE_LTE, type: 'CallExpression' }],
    },

    // NOT
    {
      code: 'computed(function() { return !this.x; })',
      output: "import { not } from '@ember/object/computed';\nnot('x')",
      errors: [{ message: ERROR_MESSAGE_NOT, type: 'CallExpression' }],
    },

    // EQUAL
    {
      code: 'computed(function() { return this.x === 123; })',
      output: "import { equal } from '@ember/object/computed';\nequal('x', 123)",
      errors: [{ message: ERROR_MESSAGE_EQUAL, type: 'CallExpression' }],
    },
    {
      code: "computed(function() { return this.get('x') === 123; })", // this.get()
      output: "import { equal } from '@ember/object/computed';\nequal('x', 123)",
      errors: [{ message: ERROR_MESSAGE_EQUAL, type: 'CallExpression' }],
    },

    // FILTERBY
    {
      code: "computed(function() { return this.chores.filterBy('done', true); })",
      output:
        "import { filterBy } from '@ember/object/computed';\nfilterBy('chores', 'done', true)",
      errors: [{ message: ERROR_MESSAGE_FILTER_BY, type: 'CallExpression' }],
    },

    // MAPBY
    {
      code: "computed(function() { return this.children.mapBy('age'); })",
      output: "import { mapBy } from '@ember/object/computed';\nmapBy('children', 'age')",
      errors: [{ message: ERROR_MESSAGE_MAP_BY, type: 'CallExpression' }],
    },
    {
      code: "computed(function() { return this.nested.children.mapBy('age'); })",
      output: "import { mapBy } from '@ember/object/computed';\nmapBy('nested.children', 'age')",
      errors: [{ message: ERROR_MESSAGE_MAP_BY, type: 'CallExpression' }],
    },
    {
      // Decorator:
      code: "class Test { @computed() get someProp() { return this.children.mapBy('age'); } }",
      options: [{ includeNativeGetters: true }],
      output:
        "import { mapBy } from '@ember/object/computed';\nclass Test { @mapBy('children', 'age') someProp }",
      errors: [{ message: ERROR_MESSAGE_MAP_BY, type: 'MethodDefinition' }],
    },
  ].map(addComputedImport),
});

ruleTester.run('require-computed-macros (macro imports)', rule, {
  valid: [],
  invalid: [
    // Macro imports that already exist or clash with another binding.
    {
      code: "import { computed } from '@ember/object';\nimport { reads as alias } from '@ember/object/computed';\ncomputed(function() { return this.x; })",
      output:
        "import { computed } from '@ember/object';\nimport { reads as alias } from '@ember/object/computed';\nalias('x')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object';\nimport { and } from '@ember/object/computed';\ncomputed(function() { return this.x; })",
      output:
        "import { computed } from '@ember/object';\nimport { and, reads } from '@ember/object/computed';\nreads('x')",
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object';\nimport { not } from 'other';\ncomputed(function() { return !this.x; })",
      output: null,
      errors: [{ message: ERROR_MESSAGE_NOT, type: 'CallExpression' }],
    },
    {
      code: "import { computed } from '@ember/object';\nfunction f(reads) { return computed(function() { return this.x; }); }",
      output: null,
      errors: [{ message: ERROR_MESSAGE_READS, type: 'CallExpression' }],
    },
  ],
});
