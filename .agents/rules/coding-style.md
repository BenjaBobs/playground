# Coding style

## Runtime-native APIs

Prefer the selected runtime's native APIs over compatibility-layer equivalents when they cover the required behavior. In Bun tooling, use primitives such as `Bun.file`, `Bun.write`, `Bun.spawn` and `Bun.fileURLToPath`; standard Web APIs are also appropriate.

Keep compatibility APIs where no suitable native equivalent exists. Do not introduce custom parsers, manual path manipulation or external commands merely to eliminate imports.

## System and content separation

Keep reusable mechanisms separate from the concrete declarations and content that use them. Group implementation in a subdirectory named for its context, without prescribing a fixed folder name. Keep feature-specific declarations with their feature and compose them at the application boundary.

Place general-purpose helpers according to their responsibility, not merely beside their current or only consumer.

Prefer static declarations when content does not vary by instance. Use a factory when construction needs runtime inputs or independently owned mutable state, not solely to substitute application content in tests. Test reusable mechanisms with focused fixtures.

## Semantic grouping

Use whitespace to group code that semantically belongs together. Each group should express one coherent idea or operation; a blank line marks a change of purpose.

- Keep related statements together, such as a lookup and its missing-value check.
- A standalone precondition is its own group; separate it from subsequent setup or work.
- Separate distinct operations, such as obtaining dependencies, transforming data, registering callbacks, and applying effects. A dependency between operations does not make them one semantic group.
- Give a terminal `return` statement its own semantic group, separated from preceding setup, computation, or side effects by a blank line. This includes returning a callback, an object, or markup. Keep a guard clause's condition and its return together.
- Separate a local function or component definition from surrounding setup and from the statements that use it.
- Apply these boundaries within every block and phase, including test setup and assertions. An enclosing branch, loop, or test-phase marker does not make distinct operations one group. Separate unconditional assertions from conditional checks of another concern, and separate conditional assertion blocks that check different concerns.
- Apart from these explicit boundaries, do not insert blank lines mechanically after every statement or block. Group by meaning, not a fixed number of lines.

For example:

```ts
export function calculateFenceCost(
  width: number,
  height: number,
  pricePerMeter: number,
): number {
  if (width <= 0 || height <= 0 || pricePerMeter < 0)
    throw new Error("Dimensions must be positive and price cannot be negative");

  const perimeter = 2 * (width + height);
  const cost = perimeter * pricePerMeter;

  return cost;
}
```

Validation forms one group. Calculating the perimeter and cost forms another. Returning the result is a separate group, even when it returns only a local variable.

## Naming and callsite clarity

Choose names that explain intent where they are used, without requiring the reader to inspect the declaration or inferred type.

- Name functions and function-valued bindings with verbs or verb phrases, such as `recordVisit`, `countItems`, or `createReport`. Name ordinary values and types with nouns or noun phrases, such as `visitCount` and `Report`.
- Name booleans as predicates or decisions using `is`, `has`, `should`, `can`, or a similarly explicit prefix. Prefer positive forms so conditions do not require double negation.
- Include the meaning, shape, or units when they matter: `retryCount` is a quantity, `delaysMs` is a collection with units, and `filesById` is a lookup. Prefer specific names over unexplained abbreviations or generic `data`, `value`, and `result` outside a small, obvious local context.
- Distinguish observation from effects. Use `get` or `read` for retrieving existing information, `create` for constructing something new, and an action such as `record`, `update`, or `delete` for mutation.
- Name callback implementations for the action or effect they perform, not merely the event that invokes them. Callback slots may retain conventional event names, but the binding should reveal what happens: `onClick={archiveSelectedMessages}`, not `onClick={handleClick}`. The same principle applies to callbacks outside event handlers.
- Make names proportionate to their visibility. Exported functions, types, constants, and members need enough subject and purpose to be understandable at their use sites and avoid collisions with unrelated APIs. Supply that context in the name or a meaningful owning type/module; avoid broad standalone exports such as `process`, `Options`, or `Result`. Short, general names are reasonable inside a small closed scope where the surrounding code supplies their meaning.
- Reserve the leading `__` prefix for infrastructure metadata members and their accessors, including backing metadata fields. This distinguishes bookkeeping from domain state and leaves ordinary member names available to implementing types.

## Test coverage

When adding or reviewing a case or assertion, ask: **What plausible defect would this catch that the remaining tests would not?** Compare coverage across the suite, including other test layers. If there is no distinct failure, omit the assertion or consolidate it with the clearest existing proof. Extend an existing case when it already exercises the same scenario; add a separate case when it protects a distinct failure mode.

Distinguish repeated setup from repeated proof. Extracting a fixture can simplify setup, but it does not eliminate redundant coverage. Conversely, identical assertions after different actions can verify a transition or the absence of a change. Keep them when they catch distinct failures.

Keep unit tests focused on the owning mechanism. Integration tests should verify wiring, lifecycle or interactions that unit tests cannot establish, rather than replaying the same behavior through a larger setup. Keep type-only assertions in code checked by the type checker; a runtime assertion that a fixture is a function does not validate them.

Keep test doubles faithful to supported dependency contracts. Do not invent receiver requirements, side effects or other behavior solely to justify an implementation or its test. Test application behavior rather than language or library guarantees.

## Test structure

Mark the Arrange, Act, and Assert phases explicitly with comments in every test, including table-driven cases. Keep fixture setup, the operation under test, and verification distinct. For table-driven tests, the Arrange comment can accompany the case data. Use `// Act & Assert` when a matcher must execute the action while verifying it, such as an exception assertion. Mark further Act/Assert phases explicitly when testing a sequence of state changes.

## Single-statement control flow

Omit braces around single-statement bodies of `if`, `else`, `for`, `while`, and similar control-flow constructs. Keep braces for multi-statement bodies and where required to preserve valid syntax or control flow, such as avoiding a dangling `else`.

## Avoid duplicate field declarations

For typed object parameters, keep a named parameter and access its fields directly instead of repeating the field names in destructuring. This also applies to component props: the type declares the fields once; the body uses property access. Moving the destructuring into the body merely relocates the duplication.

Prefer:

```ts
export function formatEnvelope(address: {
  recipient: string;
  city: string;
}): string {
  return `${address.recipient}, ${address.city}`;
}
```

Rather than:

```ts
export function formatEnvelope({
  recipient,
  city,
}: {
  recipient: string;
  city: string;
}): string {
  return `${recipient}, ${city}`;
}
```

## Definition order

Use this file order:

1. Module directives and imports.
2. Named module-level constants, such as `const CENTIMETERS_PER_INCH = 2.54`.
3. Exported definitions.
4. Private definitions.

Within the definition groups, put callers before their dependencies. In the example below, `formatLength` calls `convertLength`, which calls `roundLength`, so they appear in that order. Export placement takes precedence over dependency order. Roughly ascending numbers of in-file usages can guide the order, but do not sort mechanically by reference count.

The constants exception covers named fixed values, not every binding declared with `const`. A helper defined as a `const` still follows the dependency-order rule.

```ts
const CENTIMETERS_PER_INCH = 2.54;

export function formatLength(inches: number): string {
  return `${convertLength(inches)} cm`;
}

function convertLength(inches: number): number {
  return roundLength(inches * CENTIMETERS_PER_INCH);
}

function roundLength(centimeters: number): number {
  return Math.round(centimeters * 100) / 100;
}
```

### Exceptions

- **API vocabulary before implementation:** a compact public type alias or interface that establishes the vocabulary of an API may appear immediately before the implementation that uses it. Keep private storage and helper types after exported definitions.
- **Runtime-required ordering:** put a dependency before a definition that needs it during module evaluation, even when this overrides the preferred file order. Do not add indirection solely to force the preferred order. Type-only dependencies do not require this exception.
- **Circular dependencies:** when definitions depend on each other, no order satisfies both directions. Keep the public entry point first and its mutually dependent helpers together.

For example, the base class must precede the exported subclass:

```ts
class Shape {
  constructor(public readonly sides: number) {}
}

export class Triangle extends Shape {
  constructor() {
    super(3);
  }
}
```
