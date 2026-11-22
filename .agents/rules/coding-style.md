# Coding style

## Semantic grouping

Use whitespace to group code that semantically belongs together. Each group should express one coherent idea or operation; a blank line marks a change of purpose.

- Keep related statements together, such as a lookup and its missing-value check.
- Separate distinct phases, such as checking a precondition, looking up and validating a value, and completing the successful operation.
- Do not insert blank lines mechanically after every statement or block. Group by meaning, not by statement type or a fixed number of lines.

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

Validation forms one group. Calculating the perimeter, deriving the cost, and returning it form another; these statements stay together because they complete one operation.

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

- **API vocabulary before implementation:** a compact public type alias or interface that establishes the vocabulary of an API may appear immediately before the implementation that uses it. Keep private storage and helper types after exported definitions. This exception is about explaining the public contract, not a blanket reversal of type ordering or a line-count threshold.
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
