import { useMemo, useSyncExternalStore } from "react";
import { NotifyingClass, type NotificationSelector } from "./NotifyingClass";

/** Subscribe explicitly to all publications, or to shallow changes in selected values. */
export function useNotifyRerender<TNotifier extends NotifyingClass>(
  notifier: TNotifier,
  selectValues?: NotificationSelector<TNotifier>,
): void {
  const getReactSnapshot = useMemo<() => number | readonly unknown[]>(() => {
    if (!selectValues) return notifier.__getRevision;

    let cachedMetaRevision = notifier.__getRevision();
    let selectedValues: readonly unknown[] = Object.freeze([
      ...selectValues(notifier),
    ]);

    return () => {
      const nextMetaRevision = notifier.__getRevision();
      if (cachedMetaRevision === nextMetaRevision) return selectedValues;

      const nextSelectedValues = [...selectValues(notifier)];
      if (
        !NotifyingClass.areSelectedValuesShallowEqual(
          selectedValues,
          nextSelectedValues,
        )
      )
        selectedValues = Object.freeze(nextSelectedValues);

      cachedMetaRevision = nextMetaRevision;

      return selectedValues;
    };
  }, [notifier, selectValues]);

  useSyncExternalStore(notifier.subscribe, getReactSnapshot, getReactSnapshot);
}
