import { layoutBreakpoints } from "../responsive/LayoutViewport";
import { useMediaQuery } from "./useMediaQuery";

export function useLayout(): "base" | "md" | "lg" {
  const matchesMedium = useMediaQuery(layoutBreakpoints.md);
  const matchesLarge = useMediaQuery(layoutBreakpoints.lg);

  return matchesLarge ? "lg" : matchesMedium ? "md" : "base";
}
