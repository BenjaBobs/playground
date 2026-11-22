import { createTaggedType } from "../../utils/tagged-types";

// This brands routing strings; it does not validate URLs or application destinations.
export const LinkUrl = createTaggedType<string, "link">(
  "link",
  (value): value is string => typeof value === "string",
);
export type LinkUrl = ReturnType<typeof LinkUrl.create>;
