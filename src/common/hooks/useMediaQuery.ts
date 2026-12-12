import { useSyncExternalStore } from "react";
import { useService } from "@src/app/services/ServiceProvider";
import { MediaQueries } from "../responsive/MediaQueries";

/** For behavior; responsive layout primitives do not subscribe through React. */
export function useMediaQuery(query: string): boolean {
  const store = useService(MediaQueries).get(query);

  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}
