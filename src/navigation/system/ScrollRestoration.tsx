import { useLayoutEffect, useRef } from "react";
import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import { useNotifyRerender } from "../../utils/useNotifyRerender";

const MAX_SCROLL_POSITIONS = 50;

export function ScrollRestoration() {
  const addressBar = useService(AddressBar);
  useNotifyRerender(addressBar);

  const navigation = addressBar.__getNavigation();
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const release = addressBar.claimScrollRestoration();
    const stopRecording = addressBar.onScroll(() =>
      rememberPosition(
        positions.current,
        addressBar.__getNavigation().entryId,
        addressBar.scrollTop,
      ),
    );

    return () => {
      stopRecording();
      release();
    };
  }, [addressBar]);

  useLayoutEffect(() => {
    if (navigation.previousEntryId !== null)
      rememberPosition(
        positions.current,
        navigation.previousEntryId,
        navigation.previousScrollTop,
      );

    if (navigation.kind === "replace")
      positions.current.delete(navigation.entryId);

    const savedPosition =
      navigation.kind === "traverse"
        ? positions.current.get(navigation.entryId)
        : undefined;
    if (savedPosition !== undefined) {
      addressBar.scrollTo(savedPosition);

      return;
    }

    if (
      navigation.kind !== "traverse" &&
      addressBar.hash &&
      addressBar.scrollToFragment()
    )
      return;

    addressBar.scrollTo(0);
  }, [addressBar, navigation]);

  return null;
}

function rememberPosition(
  positions: Map<string, number>,
  entryId: string,
  top: number,
): void {
  positions.delete(entryId);
  positions.set(entryId, top);

  if (positions.size <= MAX_SCROLL_POSITIONS) return;

  const oldestEntryId = positions.keys().next().value;
  if (oldestEntryId !== undefined) positions.delete(oldestEntryId);
}
