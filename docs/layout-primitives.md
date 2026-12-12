# Layout primitives

`Flex`, `Grid`, `GridItem` and `Stack` render ordinary `div` elements. They accept div attributes, events, children, `className`, `style` and React 19 refs. `Stack` is an overlay, not a vertical flex stack.

```tsx
<Flex direction="column" direction:md="row" gap={8} gap:lg={24} pad="1rem">
  <Grid cols="1fr" cols:lg="repeat(2, minmax(0, 1fr))" gap="8px 16px">
    <GridItem col:lg="span 2">Content</GridItem>
  </Grid>
</Flex>
```

## Responsive contract

Ordinary props supply unconditional values. `:md` starts at `48rem`; `:lg` starts at `64rem`. Definitions live in `src/common/responsive/LayoutViewport.ts`. Media-query rem units use the browser's initial font size, not author CSS on `html`. At an initial font size of 16px these boundaries are 768px and 1024px; user font preferences can change them.

Supplied values carry forward: base → md → lg. `undefined` supplies no override. Removing a prop removes its custom property and restores the default chain. An explicit ordinary CSS value, such as `0`, `"auto"` or `"row"`, resets the property at that range.

Each used property gets one marker class, regardless of how many breakpoints supply it. Its stylesheet block declares local base/md/lg custom properties, with later slots referencing earlier slots. Local definitions prevent a nested instance from consuming an ancestor's internal instance values. Untouched properties have no marker and remain governed by ordinary CSS.

Instance values are inline custom properties, not inline declarations of the actual CSS property. Handwritten nested CSS rules apply the active slot under cumulative `body.layout-md` and `body.layout-lg` classes. No generated stylesheet build step or runtime stylesheet manager is involved.

## Styling surface

All four primitives support:

- Spacing: `gap`, `pad` (CSS padding), `margin`.
- Sizing: `width`, `height`, `minWidth`, `minHeight`, `maxWidth`, `maxHeight`.
- Text: `color`, `textAlign`.
- Box styling: `bg` (CSS background), `border`, `borderRadius`, `overflow`, `opacity`.
- Item layout: `flexGrow`, `flexShrink`, `flexBasis`, `alignSelf`, `justifySelf`, `order`, `col` (grid-column), `row` (grid-row).

`Flex` adds `direction`, `align` (align-items), `alignContent`, `justify` (justify-content) and `wrap`.

`Grid` adds `cols`, `rows`, `align`, `alignContent`, `justify` and `justifyItems`. `Stack` supports the same alignment props and defaults all four to center; it places its children in the same grid area. `GridItem` needs neither an explicit row nor column.

Every listed styling prop accepts the same responsive suffixes. Numeric lengths are pixels; numbers for opacity, grow/shrink, order and grid placement remain unitless. Grid-template numbers represent a single pixel-sized track. Strings preserve normal CSS syntax, including functions and custom-property references.

Use two-value strings for asymmetric gaps (`gap="8px 16px"`) and overflow (`overflow="hidden auto"`). Axis-longhand convenience props are deliberately omitted: independent default chains for a shorthand and its longhands would compete. Native `style` or CSS can express further longhands.

Literal CSS-wide keywords (`inherit`, `initial`, `unset`, `revert`, `revert-layer`) are not supported as convenience values: custom properties interpret them differently from the target property. The resolver rejects them, including when a general CSS string type cannot exclude them statically. Native `style` and CSS retain their normal keyword semantics. `null`, booleans, empty strings and non-finite numbers are rejected too. This is not a general CSS parser: other CSS strings are validated by the browser.

## Overrides and defaults

Native `style` is the explicit direct override, including across all responsive ranges. `className` follows the normal cascade, with no internal `!important`. Breakpoint ancestor selectors use `:where()` so they do not increase marker specificity. Internal `--layout-*` variables are not a public extension API.

Unless noted for Stack, a property's activated chain starts at its ordinary initial CSS value, such as row direction, normal gap or auto width. Color and text alignment inherit normally until a value applies. A supplied responsive prop activates the property at all ranges, so provide a base value when replacing a class-defined base style must be explicit.

Only presentation props are responsive. Children, events, refs and element identity do not receive breakpoint suffixes. The body classes describe the viewport only. Use ordinary CSS container queries when needed.

## Lifecycle and behavioral queries

`program.tsx` initializes `LayoutViewport` before rendering React and disposes it on hot replacement. Initialization is idempotent; disposal releases listeners and removes only its two body classes.

`MediaQueries` is registered per application/window and disposed with application services. It shares one native change listener per subscribed query and removes it when the last subscriber leaves. `useMediaQuery` uses the same pool through `useSyncExternalStore` for behavioral decisions. Layout primitives do not subscribe through React.

`useLayout()` returns the highest matching viewport range: `"base"`, `"md"` or `"lg"`. It uses the same pooled queries as `LayoutViewport`.
