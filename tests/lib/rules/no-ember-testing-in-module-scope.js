'use strict';

const rule = require('../../../lib/rules/no-ember-testing-in-module-scope');
const RuleTester = require('eslint').RuleTester;

const { ERROR_MESSAGES } = rule;
const ruleTester = new RuleTester({
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

ruleTester.run('no-ember-testing-in-module-scope', rule, {
  valid: [
    "import 'ember';",
    `
        import Ember from 'ember';

        export default Ember.Component.extend({
          someFunc() {
            if (Ember.testing) {
              doSomething();
            } else {
              doSomethingElse();
            }
          }
        });
      `,
    `
        import Ember from 'ember';

        export default Ember.Component.extend({
          someFunc() {
            doSomething(Ember.testing ? 0 : 400);
          }
        });
      `,
    `
        import Ember from 'ember';

        Ember.testing = true;
      `,
    `
        import Ember from 'ember';

        Ember.testing ||= true;
      `,
    `
        import FooEmber from 'ember';

        test('it reports errors', () => {
          FooEmber.testing = false;
        });
      `,
    'foo.testing = true;',
    'const { testing } = FooBar;',
    'const testing = FooBar.testing',
    'const testing = true;',
  ],
  invalid: [
    {
      // The alias comes from the default import, not from a named one.
      code: `
        import { run } from 'ember';
        import Ember from 'ember';

        if (Ember.testing) {}
      `,
      output: null,
      errors: [{ message: ERROR_MESSAGES[0], type: 'MemberExpression' }],
    },
    {
      code: `
        import Random1 from 'random1';
        import Ember from 'ember';
        import Random2 from 'random2';

        export default Ember.Component.extend({
          init() {
            this.isTesting = Ember.testing;
          }
        });
      `,
      output: null,
      errors: [{ message: ERROR_MESSAGES[1] }],
    },
    {
      code: `
        import Ember from 'ember';

        export default Ember.component.extend({
          isTesting: Ember.testing
        });
      `,
      output: null,
      errors: [{ message: ERROR_MESSAGES[0] }],
    },
    {
      code: `
        import FooEmber from 'ember';

        const testDelay = FooEmber.testing ? 0 : 400
      `,
      output: null,
      errors: [{ message: ERROR_MESSAGES[0] }],
    },
    {
      code: 'const IS_TESTING = Ember.testing;',
      output: null,
      errors: [{ message: ERROR_MESSAGES[1] }, { message: ERROR_MESSAGES[0] }],
    },
    {
      // Only the read on the right-hand side is reported.
      code: 'Ember.testing = !Ember.testing;',
      output: null,
      errors: [{ message: ERROR_MESSAGES[0], type: 'MemberExpression', column: 18 }],
    },
    {
      code: 'const { testing } = Ember;',
      output: null,
      errors: [{ message: ERROR_MESSAGES[2] }],
    },
    {
      code: `
        import FooEmber from 'ember';

        const { testing } = FooEmber;
      `,
      output: null,
      errors: [{ message: ERROR_MESSAGES[2] }],
    },
  ],
});
