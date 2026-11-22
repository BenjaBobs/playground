import { expect, mock, test } from "bun:test";
import { NotifyingClass } from "./NotifyingClass";

test("notification metadata advances independently of domain revisions", () => {
  // Arrange
  const state = new State();
  const initialMetaRevision = state.__getRevision();

  // Act
  state.revision = 1;

  // Assert
  expect(state.__getRevision()).toBe(initialMetaRevision);
  expect(state.getRevision()).toBe(1);

  // Act
  state.publish();

  // Assert
  expect(state.__getRevision()).toBe(initialMetaRevision + 1);
  expect(state.getRevision()).toBe(1);
});

test("duplicate callback registrations can be unsubscribed independently", () => {
  // Arrange
  const state = new State();
  const recordChange = mock(() => {});

  const stopFirst = state.subscribe(recordChange);
  const stopSecond = state.subscribe(recordChange);

  try {
    // Act
    state.publish();

    // Assert
    expect(recordChange).toHaveBeenCalledTimes(2);

    // Act
    stopFirst();
    stopFirst();
    state.publish();

    // Assert
    expect(recordChange).toHaveBeenCalledTimes(3);

    // Act
    stopSecond();
    state.publish();

    // Assert
    expect(recordChange).toHaveBeenCalledTimes(3);
  } finally {
    stopFirst();
    stopSecond();
  }
});

test("direct selected subscriptions compare shallow values, not the reused array", () => {
  // Arrange
  const state = new State();
  const selectedValues = [NaN, 0];

  const steps = [
    { values: [NaN, 0], expectedCallCount: 0 },
    { values: [NaN, -0], expectedCallCount: 1 },
    { values: [NaN], expectedCallCount: 2 },
    { values: [], expectedCallCount: 3 },
    { values: [], expectedCallCount: 3 },
  ];

  const recordSelectedChange = mock(() => {});
  const unsubscribe = state.subscribe(
    recordSelectedChange,
    () => selectedValues,
  );

  try {
    for (const step of steps) {
      // Act
      selectedValues.splice(0, selectedValues.length, ...step.values);
      state.publish();

      // Assert
      expect(recordSelectedChange).toHaveBeenCalledTimes(
        step.expectedCallCount,
      );
    }
  } finally {
    unsubscribe();
  }
});

class State extends NotifyingClass {
  public revision = 0;

  public getRevision(): number {
    return this.revision;
  }

  public publish(): void {
    this.notifyChange();
  }
}
