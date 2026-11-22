export type NotificationSelector<T> = (notifier: T) => readonly unknown[];

/** Mutable state publishes changes explicitly; notification metadata is stable between publications. */
export abstract class NotifyingClass {
  private readonly subscribers = new Set<() => void>();
  private __revision = 0;

  /**
   * Notification infrastructure metadata: counts publications, not field mutations.
   * External-store subscribers use this stable token to detect changes to a mutable instance.
   */
  public readonly __getRevision = (): number => this.__revision;

  public readonly subscribe = (
    onChange: () => void,
    selectValues?: NotificationSelector<this>,
  ): (() => void) => {
    // Copy selected values so a reused array cannot mutate the comparison baseline.
    let previousSelectedValues = selectValues
      ? [...selectValues(this)]
      : undefined;

    const notifySubscriber = () => {
      if (selectValues) {
        const nextSelectedValues = [...selectValues(this)];
        if (
          previousSelectedValues &&
          NotifyingClass.areSelectedValuesShallowEqual(
            previousSelectedValues,
            nextSelectedValues,
          )
        )
          return;

        previousSelectedValues = nextSelectedValues;
      }

      onChange();
    };

    this.subscribers.add(notifySubscriber);

    return () => {
      this.subscribers.delete(notifySubscriber);
    };
  };

  /** Compare selected-value array lengths and entries with Object.is, without deep comparison. */
  public static areSelectedValuesShallowEqual(
    previousValues: readonly unknown[],
    nextValues: readonly unknown[],
  ): boolean {
    return (
      previousValues.length === nextValues.length &&
      previousValues.every((value, index) =>
        Object.is(value, nextValues[index]),
      )
    );
  }

  protected notifyChange(): void {
    this.__revision++;

    // Subscribers added during dispatch start with the next publication.
    for (const notifySubscriber of [...this.subscribers])
      if (this.subscribers.has(notifySubscriber)) notifySubscriber();
  }
}
