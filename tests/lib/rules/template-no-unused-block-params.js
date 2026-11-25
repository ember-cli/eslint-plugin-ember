const eslint = require('eslint');
const rule = require('../../../lib/rules/template-no-unused-block-params');

const { RuleTester } = eslint;

const validHbs = [
  '{{#each items as |item index|}}<Field {{on "input" (fn update index)}} as |F|><F.Label>{{item}}</F.Label></Field>{{/each}}',
  '{{#each items as |item index|}}<Field {{on "input" (fn update index)}}><F.Label>{{item}}</F.Label></Field>{{/each}}',
  '{{#each items as |item index|}}<Field {{on "input" (fn update item index)}} as |item|>{{item}}</Field>{{/each}}',
  '{{#each items as |item index|}}<Field {{on "input" (fn update index)}} as |index|>{{index}}{{item}}</Field>{{/each}}',
  '{{#each items as |item index|}}<div {{on "input" (fn update item index)}}></div>{{/each}}',
  '{{cat}}',
  '{{#each cats as |cat|}}{{cat}}{{/each}}',
  '{{#each cats as |cat|}}{{partial "cat"}}{{/each}}',
  '{{#each cats as |cat|}}{{cat.name}}{{/each}}',
  '{{#each cats as |cat|}}{{meow cat}}{{/each}}',
  '{{#each cats as |cat index|}}{{index}}{{/each}}',
  '{{#each cats as |cat index|}}{{#each cat.lives as |life|}}{{index}}: {{life}}{{/each}}{{/each}}',
  `
  {{#each cats as |cat|}}
    <div data-cat-name={{cat.name}}></div>
  {{/each}}
  `,
  `
  {{#each cats as |cat|}}
    <div class="cat {{cat.name}}"></div>
  {{/each}}
  `,
  `
  {{#each cats as |cat|}}
    <div class="cat {{if (isFavorite cat.name favoriteCatNames) 'favorite'}}"></div>
  {{/each}}
  `,
  `
    <MyComponent @model={{this.model}} as |param|>
      {{! template-lint-disable }}
        <MyOtherComponent .... @param={{param}} />
      {{! template-lint-enable }}
    </MyComponent>
    `,
  `
    <MyComponent @model={{this.model}} as |param|>
      {{! template-lint-disable }}
        {{foo-bar param}}
      {{! template-lint-enable }}
    </MyComponent>
    `,
  `
    <MyComponent @model={{this.model}} as |param|>
      {{! template-lint-disable }}
        {{param}}
      {{! template-lint-enable }}
    </MyComponent>
    `,
  `
    <MyComponent @model={{this.model}} as |param|>
      {{! template-lint-disable }}
        {{foo-bar prop=param}}
      {{! template-lint-enable }}
    </MyComponent>
    `,
  `
    {{#my-component as |param|}}
      {{! template-lint-disable }}
        <MyOtherComponent .... @param={{param}} />
      {{! template-lint-enable }}
    {{/my-component}}
    `,
  `
    {{#my-component as |param|}}
      {{! template-lint-disable }}
        {{foo-bar param}}
      {{! template-lint-enable }}
    {{/my-component}}
    `,
  `
    {{#my-component as |param|}}
      {{! template-lint-disable }}
        {{param}}
      {{! template-lint-enable }}
    {{/my-component}}
    `,
  `
    {{#my-component as |param bar baz|}}
      {{! template-lint-disable }}
        {{foo-bar prop=param}}
      {{! template-lint-enable }}
      {{bar}}
      {{! template-lint-disable }}
        {{foo-bar prop=baz}}
      {{! template-lint-enable }}
    {{/my-component}}
    `,
  '{{#each cats as |cat|}}{{#meow-meow cat as |cat|}}{{cat}}{{/meow-meow}}{{/each}}',
  '{{#with (component "foo-bar") as |FooBar|}}<FooBar />{{/with}}',
  '<BurgerMenu as |menu|><header>Something</header><menu.item>Text</menu.item></BurgerMenu>',
  '{{#burger-menu as |menu|}}<header>Something</header>{{#menu.item}}Text{{/menu.item}}{{/burger-menu}}',
  '<MyComponent as |item|>{{item}}</MyComponent>',
  // Outer `item` is used via @value (outer scope); inner `as |item|` shadows
  // outer in <Inner>'s children.
  '<Outer as |item|><Inner @value={{item}} as |item|>{{item}}</Inner></Outer>',
  '<MyComponent as |handler|><button {{on "click" handler}}>X</button></MyComponent>',
  '{{#let this.fn as |handler|}}<button {{on "click" handler}}>X</button>{{/let}}',
  // The inner `item` is not in scope in the `else` block
  '{{#let this.a as |item|}}{{#if-let this.b as |item|}}{{item}}{{else}}{{item}}{{/if-let}}{{/let}}',
];

const invalidHbs = [
  {
    code: '{{#each items as |item index|}}<Field {{on "input" (fn update item)}} as |F|><F.Label>{{item}}</F.Label></Field>{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'index' } }],
  },
  {
    code: '{{#each items as |item index|}}<Field as |index|>{{index}}{{item}}</Field>{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'index' } }],
  },
  {
    code: '{{#each cats as |cat|}}Dogs{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'cat' } }],
  },
  {
    code: '{{#each cats as |cat index|}}{{cat}}{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'index' } }],
  },
  {
    code: '{{#each cats as |cat index|}}{{#each cat.lives as |life index|}}{{index}}: {{life}}{{/each}}{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'index' } }],
  },
  {
    code: '{{#each cats as |cat index|}}{{partial "cat"}}{{#each cat.lives as |life|}}Life{{/each}}{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'life' } }],
  },
  {
    code: '{{#each cats as |cat|}}plain cat text{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'cat' } }],
  },
  {
    code: '{{#each cats as |cat|}}{{a.different.cat}}{{/each}}',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'cat' } }],
  },
  {
    code: '<MyComponent as |item unused|>{{item}}</MyComponent>',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'unused' } }],
  },
  {
    code: '<MyComponent as |unused|>content</MyComponent>',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'unused' } }],
  },
  // The outer `item` is only "used" inside <Inner> where it is shadowed by
  // the inner `as |item|`, so the outer should be reported as unused.
  {
    code: '<Outer as |item|><Inner as |item|>{{item}}</Inner></Outer>',
    output: null,
    errors: [{ messageId: 'unusedBlockParam', data: { param: 'item' } }],
  },
];

function wrapTemplate(entry) {
  if (typeof entry === 'string') {
    return `<template>${entry}</template>`;
  }

  return {
    ...entry,
    code: `<template>${entry.code}</template>`,
    output: entry.output ? `<template>${entry.output}</template>` : entry.output,
  };
}

const gjsRuleTester = new RuleTester({
  parser: require.resolve('ember-eslint-parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
});

gjsRuleTester.run('template-no-unused-block-params', rule, {
  valid: validHbs.map(wrapTemplate),
  invalid: invalidHbs.map(wrapTemplate),
});

const hbsRuleTester = new RuleTester({
  parser: require.resolve('ember-eslint-parser/hbs'),
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

hbsRuleTester.run('template-no-unused-block-params', rule, {
  valid: validHbs,
  invalid: invalidHbs,
});
