# ember/no-args-in-class-fields

<!-- end auto-generated rule header -->

Disallow reading from `this.args` in class fields.

## Rule Details

A class field is initialized once, when the component is created. A value copied from `this.args` at that point does not update when the args change. Use a getter, which is evaluated each time it is read.

Code inside a function in a class field is not reported, as it runs later. `@tracked` fields are not reported either; they are covered by [no-tracked-properties-from-args](no-tracked-properties-from-args.md).

If you want to keep the initial value on purpose, disable the rule for that line.

## Examples

Examples of **incorrect** code for this rule:

```js
import Component from '@glimmer/component';

export default class MyComponent extends Component {
  name = this.args.name;
  label = `Hello, ${this.args.name}`;
}
```

Examples of **correct** code for this rule:

```js
import Component from '@glimmer/component';

export default class MyComponent extends Component {
  get name() {
    return this.args.name;
  }

  save = () => this.args.onSave();
}
```

## References

- [Component arguments](https://guides.emberjs.com/release/components/component-arguments-and-html-attributes/) guide
