import { expect, spyOn, test } from "bun:test";
import { StrictMode, useLayoutEffect } from "react";
import { withTestClient } from "../testing/runWithReactDom.testing";
import { NotifyingClass, type NotificationSelector } from "./NotifyingClass";
import { useNotifyRerender } from "./useNotifyRerender";

test(
  "multiple consumers update independently and unsubscribe on unmount",
  withTestClient(async (client) => {
    // Arrange
    const first = new State();
    const second = new State();

    const firstSubscriptionCounts = trackSubscriptions(first);
    const secondSubscriptionCounts = trackSubscriptions(second);

    const renderCounts = [0, 0, 0];

    await client.render(
      <>
        <ReadState state={first} onRender={() => renderCounts[0]++} />
        <ReadState state={first} onRender={() => renderCounts[1]++} />
        <ReadState state={second} onRender={() => renderCounts[2]++} />
      </>,
    );

    // Act
    await client.update(() => {
      first.value = 1;
      first.publish();
    });

    // Assert
    expect(client.getText()).toBe("110");
    expect(renderCounts).toEqual([2, 2, 1]);
    expect(firstSubscriptionCounts.activeCount).toBe(2);
    expect(secondSubscriptionCounts.activeCount).toBe(1);
    expect(second.__getRevision()).toBe(0);

    // Act
    await client.unmount();
    await client.update(() => {
      first.publish();
      second.publish();
    });

    // Assert
    expect(renderCounts).toEqual([2, 2, 1]);
    expect(firstSubscriptionCounts.activeCount).toBe(0);
    expect(secondSubscriptionCounts.activeCount).toBe(0);
  }),
);

test(
  "selected snapshots stay stable for NaN and detect signed zero and shorter arrays",
  withTestClient(async (client) => {
    // Arrange
    const state = new State();
    state.values = [NaN, 0];

    let renderCount = 0;
    const selectValues = (notifier: State) => notifier.values;

    await client.render(
      <ReadState
        state={state}
        selectValues={selectValues}
        onRender={() => renderCount++}
      />,
    );

    // Act
    await client.update(() => {
      state.other++;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(1);

    // Act
    await client.update(() => {
      state.values[1] = -0;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(2);

    // Act
    await client.update(() => {
      state.values.pop();
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(3);

    // Act
    await client.update(() => {
      state.values.pop();
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(4);

    // Act
    await client.update(() => state.publish());

    // Assert
    expect(renderCount).toBe(4);
  }),
);

test(
  "replacing the notifier reads the new instance even at the same revision",
  withTestClient(async (client) => {
    // Arrange
    const first = new State();
    const second = new State();
    first.value = 1;
    second.value = 2;

    const firstSubscriptionCounts = trackSubscriptions(first);
    const secondSubscriptionCounts = trackSubscriptions(second);

    const selectValues = (notifier: State) => [notifier.value];
    let renderCount = 0;
    const recordRender = () => renderCount++;

    await client.render(
      <ReadState
        state={first}
        selectValues={selectValues}
        onRender={recordRender}
      />,
    );

    // Act
    await client.render(
      <ReadState
        state={second}
        selectValues={selectValues}
        onRender={recordRender}
      />,
    );

    // Assert
    expect(first.__getRevision()).toBe(second.__getRevision());
    expect(client.getText()).toBe("2");
    expect(firstSubscriptionCounts.activeCount).toBe(0);
    expect(secondSubscriptionCounts.activeCount).toBe(1);

    // Act
    const renderCountBeforePublication = renderCount;
    await client.update(() => {
      first.value = 3;
      first.publish();
    });

    // Assert
    expect(client.getText()).toBe("2");
    expect(renderCount).toBe(renderCountBeforePublication);

    // Act
    await client.update(() => {
      second.value = 4;
      second.publish();
    });

    // Assert
    expect(client.getText()).toBe("4");
  }),
);

test(
  "inline selectors use current props without stale closures or resubscribing",
  withTestClient(async (client) => {
    // Arrange
    const state = new State();
    state.value = 1;
    state.other = 2;

    const subscriptionCounts = trackSubscriptions(state);
    let renderCount = 0;

    function Selected(props: { field: "value" | "other" }) {
      useNotifyRerender(state, (notifier) => [notifier[props.field]]);
      renderCount++;

      return <span>{state[props.field]}</span>;
    }

    await client.render(<Selected field="value" />);

    // Act
    await client.render(<Selected field="other" />);

    // Assert
    expect(client.getText()).toBe("2");
    expect(subscriptionCounts.startCount).toBe(1);

    // Act
    const renderCountBeforePublication = renderCount;
    await client.update(() => {
      state.value++;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(renderCountBeforePublication);
    expect(client.getText()).toBe("2");

    // Act
    await client.update(() => {
      state.other++;
      state.publish();
    });

    // Assert
    expect(client.getText()).toBe("3");
    expect(renderCount).toBe(renderCountBeforePublication + 1);
    expect(subscriptionCounts.startCount).toBe(1);
  }),
);

test(
  "consumers of the same notifier keep separate selection caches",
  withTestClient(async (client) => {
    // Arrange
    const state = new State();

    const renderCounts = { value: 0, other: 0 };

    function ReadField(props: { field: "value" | "other" }) {
      useNotifyRerender(state, (notifier) => [notifier[props.field]]);
      renderCounts[props.field]++;

      return <span>{state[props.field]}</span>;
    }

    await client.render(
      <>
        <ReadField field="value" />
        <ReadField field="other" />
      </>,
    );

    // Act
    await client.update(() => {
      state.value = 1;
      state.publish();
    });

    // Assert
    expect(renderCounts).toEqual({ value: 2, other: 1 });
    expect(client.getText()).toBe("10");

    // Act
    await client.update(() => {
      state.other = 2;
      state.publish();
    });

    // Assert
    expect(renderCounts).toEqual({ value: 2, other: 2 });
    expect(client.getText()).toBe("12");
  }),
);

test(
  "switches between selected and whole-instance subscriptions",
  withTestClient(async (client) => {
    // Arrange
    const state = new State();

    const selectNoValues = () => [];
    let renderCount = 0;
    const recordRender = () => renderCount++;

    await client.render(
      <ReadState
        state={state}
        selectValues={selectNoValues}
        onRender={recordRender}
      />,
    );

    // Act
    await client.update(() => state.publish());

    // Assert
    expect(renderCount).toBe(1);

    // Act
    await client.render(<ReadState state={state} onRender={recordRender} />);
    const renderCountBeforeWholePublication = renderCount;
    await client.update(() => state.publish());

    // Assert
    expect(renderCount).toBe(renderCountBeforeWholePublication + 1);

    // Act
    await client.render(
      <ReadState
        state={state}
        selectValues={selectNoValues}
        onRender={recordRender}
      />,
    );
    const renderCountBeforeSelectedPublication = renderCount;
    await client.update(() => state.publish());

    // Assert
    expect(renderCount).toBe(renderCountBeforeSelectedPublication);
  }),
);

test.each([false, true])(
  "catches changes between render and passive subscription (selected: %s)",
  withTestClient(async (client, shouldSelectValue) => {
    // Arrange
    const state = new State();
    const renderedValues: number[] = [];
    const subscriptionCounts = trackSubscriptions(state);

    function PublishOnMount() {
      useLayoutEffect(() => {
        expect(subscriptionCounts.activeCount).toBe(0);

        state.value = 1;
        state.publish();
      }, []);

      return null;
    }

    // Act
    await client.render(
      <>
        <ReadState
          state={state}
          selectValues={
            shouldSelectValue ? (notifier) => [notifier.value] : undefined
          }
          onRender={() => renderedValues.push(state.value)}
        />
        <PublishOnMount />
      </>,
    );

    // Assert
    expect(renderedValues[0]).toBe(0);
    expect(renderedValues[renderedValues.length - 1]).toBe(1);
    expect(client.getText()).toBe("1");
  }),
);

test.each([false, true])(
  "catches a publication during subscription setup (selected: %s)",
  withTestClient(async (client, shouldSelectValue) => {
    // Arrange
    const state = new State();
    const subscriptionCounts = trackSubscriptions(state, () => {
      state.value = 1;
      state.publish();
    });

    // Act
    await client.render(
      <ReadState
        state={state}
        selectValues={
          shouldSelectValue ? (notifier) => [notifier.value] : undefined
        }
      />,
    );

    // Assert
    expect(client.getText()).toBe("1");
    expect(subscriptionCounts.startCount).toBe(1);
    expect(subscriptionCounts.activeCount).toBe(1);
  }),
);

test(
  "StrictMode replays effects without leaking or losing subscriptions",
  withTestClient(async (client) => {
    // Arrange
    const state = new State();
    const subscriptionCounts = trackSubscriptions(state);
    let mountCount = 0;
    let cleanupCount = 0;

    function Probe() {
      useNotifyRerender(state, (notifier) => [notifier.value]);
      useLayoutEffect(() => {
        mountCount++;

        return () => {
          cleanupCount++;
        };
      }, []);

      return <span>{state.value}</span>;
    }

    // Act
    await client.render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );

    // Assert
    expect(mountCount).toBe(2);
    expect(cleanupCount).toBe(1);
    expect(subscriptionCounts.startCount).toBe(2);
    expect(subscriptionCounts.activeCount).toBe(1);

    // Act
    await client.update(() => {
      state.value = 1;
      state.publish();
    });

    // Assert
    expect(client.getText()).toBe("1");
    expect(subscriptionCounts.activeCount).toBe(1);

    // Act
    await client.unmount();

    // Assert
    expect(cleanupCount).toBe(2);
    expect(subscriptionCounts.activeCount).toBe(0);
    expect(subscriptionCounts.stopCount).toBe(2);
  }),
);

function ReadState(props: {
  state: State;
  selectValues?: NotificationSelector<State>;
  onRender?: () => void;
}) {
  useNotifyRerender(props.state, props.selectValues);
  props.onRender?.();

  return <span>{props.state.value}</span>;
}

function trackSubscriptions(state: State, onSubscribe?: () => void) {
  const subscriptionCounts = { startCount: 0, stopCount: 0, activeCount: 0 };
  const subscribeWithoutTracking = state.subscribe;

  spyOn(state, "subscribe").mockImplementation((onChange, selectValues) => {
    const unsubscribe = subscribeWithoutTracking(onChange, selectValues);
    subscriptionCounts.startCount++;
    subscriptionCounts.activeCount++;

    onSubscribe?.();

    return () => {
      unsubscribe();
      subscriptionCounts.stopCount++;
      subscriptionCounts.activeCount--;
    };
  });

  return subscriptionCounts;
}

class State extends NotifyingClass {
  public value = 0;
  public other = 0;
  public values: number[] = [];

  public publish(): void {
    this.notifyChange();
  }
}
