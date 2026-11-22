// Core tagged type infrastructure
declare const tags: unique symbol;

export type Tagged<BaseType, Tag extends PropertyKey> = BaseType & {
  [tags]: { [K in Tag]: void };
};

// Tagged type factory function
export function createTaggedType<BaseType, Tag extends PropertyKey>(
  tag: Tag,
  isBaseValue: (value: unknown) => value is BaseType,
  guard: (value: BaseType) => boolean = () => true,
) {
  // Create the tagged value
  function create(value: BaseType): Tagged<BaseType, Tag> {
    if (!is(value))
      throw new Error(
        `Invalid value for tagged type '${String(tag)}': ${value}`,
      );

    return value as Tagged<BaseType, Tag>;
  }

  // Type guard function
  function is(value: unknown): value is Tagged<BaseType, Tag> {
    return isBaseValue(value) && guard(value);
  }

  // Unwrap function (strips the tag)
  function unwrap(value: Tagged<BaseType, Tag>): BaseType {
    return value as BaseType;
  }

  return { create, is, unwrap, tag } as const;
}
