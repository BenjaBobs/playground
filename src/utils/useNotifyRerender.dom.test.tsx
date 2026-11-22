import { expect, spyOn, test } from "bun:test";
import { act, StrictMode, useLayoutEffect } from "react";
import { runWithReactDom } from "../testing/runWithReactDom.testing";
import { NotifyingClass, type NotificationSelector } from "./NotifyingClass";
import { useNotifyRerender } from "./useNotifyRerender";

test("multiple consumers update independently and unsubscribe on unmount", async () => {
  await runWithReactDom((client) => {
    // Arrange
    const first = new State();
    const second = new State();

    const firstSubscriptionCounts = trackSubscriptions(first);
    const secondSubscriptionCounts = trackSubscriptions(second);

    const renderCounts = [0, 0, 0];

    client.render(
      <>
        <ReadState state={first} onRender={() => renderCounts[0]++} />
        <ReadState state={first} onRender={() => renderCounts[1]++} />
        <ReadState state={second} onRender={() => renderCounts[2]++} />
      </>,
    );

    // Act
    act(() => {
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
    client.unmount();
    act(() => {
      first.publish();
      second.publish();
    });

    // Assert
    expect(renderCounts).toEqual([2, 2, 1]);
    expect(firstSubscriptionCounts.activeCount).toBe(0);
    expect(secondSubscriptionCounts.activeCount).toBe(0);
  });
});

test("selected snapshots stay stable for NaN and detect signed zero and shorter arrays", async () => {
  await runWithReactDom((client) => {
    // Arrange
    const state = new State();
    state.values = [NaN, 0];

    let renderCount = 0;
    const selectValues = (notifier: State) => notifier.values;

    client.render(
      <ReadState
        state={state}
        selectValues={selectValues}
        onRender={() => renderCount++}
      />,
    );

    // Act
    act(() => {
      state.other++;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(1);

    // Act
    act(() => {
      state.values[1] = -0;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(2);

    // Act
    act(() => {
      state.values.pop();
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(3);

    // Act
    act(() => {
      state.values.pop();
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(4);

    // Act
    act(() => state.publish());

    // Assert
    expect(renderCount).toBe(4);
  });
});

test("replacing the notifier reads the new instance even at the same revision", async () => {
  await runWithReactDom((client) => {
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

    client.render(
      <ReadState
        state={first}
        selectValues={selectValues}
        onRender={recordRender}
      />,
    );

    // Act
    client.render(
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
    act(() => {
      first.value = 3;
      first.publish();
    });

    // Assert
    expect(client.getText()).toBe("2");
    expect(renderCount).toBe(renderCountBeforePublication);

    // Act
    act(() => {
      second.value = 4;
      second.publish();
    });

    // Assert
    expect(client.getText()).toBe("4");
  });
});

test("inline selectors use current props without stale closures or resubscribing", async () => {
  await runWithReactDom((client) => {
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

    client.render(<Selected field="value" />);

    // Act
    client.render(<Selected field="other" />);

    // Assert
    expect(client.getText()).toBe("2");
    expect(subscriptionCounts.startCount).toBe(1);

    // Act
    const renderCountBeforePublication = renderCount;
    act(() => {
      state.value++;
      state.publish();
    });

    // Assert
    expect(renderCount).toBe(renderCountBeforePublication);
    expect(client.getText()).toBe("2");

    // Act
    act(() => {
      state.other++;
      state.publish();
    });

    // Assert
    expect(client.getText()).toBe("3");
    expect(renderCount).toBe(renderCountBeforePublication + 1);
    expect(subscriptionCounts.startCount).toBe(1);
  });
});

test("consumers of the same notifier keep separate selection caches", async () => {
  await runWithReactDom((client) => {
    // Arrange
    const state = new State();

    const renderCounts = { value: 0, other: 0 };

    function ReadField(props: { field: "value" | "other" }) {
      useNotifyRerender(state, (notifier) => [notifier[props.field]]);
      renderCounts[props.field]++;

      return <span>{state[props.field]}</span>;
    }

    client.render(
      <>
        <ReadField field="value" />
        <ReadField field="other" />
      </>,
    );

    // Act
    act(() => {
      state.value = 1;
      state.publish();
    });

    // Assert
    expect(renderCounts).toEqual({ value: 2, other: 1 });
    expect(client.getText()).toBe("10");

    // Act
    act(() => {
      state.other = 2;
      state.publish();
    });

    // Assert
    expect(renderCounts).toEqual({ value: 2, other: 2 });
    expect(client.getText()).toBe("12");
  });
});

test("switches between selected and whole-instance subscriptions", async () => {
  await runWithReactDom((client) => {
    // Arrange
    const state = new State();

    const selectNoValues = () => [];
    let renderCount = 0;
    const recordRender = () => renderCount++;

    client.render(
      <ReadState
        state={state}
        selectValues={selectNoValues}
        onRender={recordRender}
      />,
    );

    // Act
    act(() => state.publish());

    // Assert
    expect(renderCount).toBe(1);

    // Act
    client.render(<ReadState state={state} onRender={recordRender} />);
    const renderCountBeforeWholePublication = renderCount;
    act(() => state.publish());

    // Assert
    expect(renderCount).toBe(renderCountBeforeWholePublication + 1);

    // Act
    client.render(
      <ReadState
        state={state}
        selectValues={selectNoValues}
        onRender={recordRender}
      />,
    );
    const renderCountBeforeSelectedPublication = renderCount;
    act(() => state.publish());

    // Assert
    expect(renderCount).toBe(renderCountBeforeSelectedPublication);
  });
});

test.each([false, true])(
  "catches changes between render and passive subscription (selected: %s)",
  async (shouldSelectValue) => {
    await runWithReactDom((client) => {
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
      client.render(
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
    });
  },
);

test.each([false, true])(
  "catches a publication during subscription setup (selected: %s)",
  async (shouldSelectValue) => {
    await runWithReactDom((client) => {
      // Arrange
      const state = new State();
      const subscriptionCounts = trackSubscriptions(state, () => {
        state.value = 1;
        state.publish();
      });

      // Act
      client.render(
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
    });
  },
);

test("StrictMode replays effects without leaking or losing subscriptions", async () => {
  await runWithReactDom((client) => {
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
    client.render(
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
    act(() => {
      state.value = 1;
      state.publish();
    });

    // Assert
    expect(client.getText()).toBe("1");
    expect(subscriptionCounts.activeCount).toBe(1);

    // Act
    client.unmount();

    // Assert
    expect(cleanupCount).toBe(2);
    expect(subscriptionCounts.activeCount).toBe(0);
    expect(subscriptionCounts.stopCount).toBe(2);
  });
});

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
