# ember/template-no-shadowed-elements

💼 This rule is enabled in the 📋 `template-lint-migration` [config](https://github.com/ember-cli/eslint-plugin-ember#-configurations).

<!-- end auto-generated rule header -->

This rule prevents ambiguity in situations where a yielded block param which starts with a lower case letter is also used within the block itself as an element name.

In `.gjs`/`.gts` the same applies to JavaScript bindings. A tag whose name is a binding in the surrounding scope (a `const`, a function, an import, a parameter) is compiled as a component invocation, not as an element. The template then fails at render time, and neither TypeScript nor the template type checker reports it.

## Examples

This rule **forbids** the following:

```hbs
<FooBar as |div|>
  <div></div>
</FooBar>
```

```gjs
const code = (value) => value.toLowerCase();

<template>
  {{code @name}}
  <code>{{@name}}</code>
</template>
```

This rule **allows** the following:

```hbs
{{#foo-bar as |Baz|}}
  <Baz />
{{/foo-bar}}
```

```hbs
<FooBar as |Baz|>
  <Baz />
</FooBar>
```

```hbs
{{#with foo=(component 'blah-zorz') as |Div|}}
  <Div />
{{/with}}
```

```hbs
<Foo as |bar|>
  <bar.baz />
</Foo>
```

## References

- [Ember guides/block content](https://guides.emberjs.com/release/components/block-content/)
- [rfcs/angle bracket invocation](https://emberjs.github.io/rfcs/0311-angle-bracket-invocation.html)
- [rfcs/named blocks](https://emberjs.github.io/rfcs/0226-named-blocks.html)
