import { expect, test } from "bun:test";
import { StrictMode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServiceProvider, useService } from "./ServiceProvider";
import { ServiceRegistry } from "./ServiceRegistry";

test("reads an explicitly registered service without browser globals", () => {
  withServices((services) => {
    // Arrange
    services.register(Message, new Message("provided"));
    const tree = (
      <StrictMode>
        <ServiceProvider services={services}>
          <ReadMessage />
        </ServiceProvider>
      </StrictMode>
    );

    // Act
    const markup = renderToStaticMarkup(tree);

    // Assert
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(markup).toBe("<span>provided</span>");
    services.assertAllUsed();
    // The provider exposes rather than owns or disposes the registry.
    expect(services.get(Message).text).toBe("provided");
  });
});

test("throws clearly without a provider", () => {
  // Arrange
  const tree = <ReadMessage />;

  // Act & Assert
  expect(() => renderToStaticMarkup(tree)).toThrow(
    "useService(Message) requires a ServiceProvider",
  );
});

test("throws clearly for a missing key", () => {
  withServices((services) => {
    // Arrange
    const tree = (
      <ServiceProvider services={services}>
        <ReadMessage />
      </ServiceProvider>
    );

    // Act & Assert
    expect(() => renderToStaticMarkup(tree)).toThrow(
      "Service not registered: Message",
    );
  });
});

test.each(["same", "different"])(
  "rejects nested providers (%s registry)",
  (registry) => {
    withServices((outer) => {
      withServices((inner) => {
        // Arrange
        const tree = (
          <ServiceProvider services={outer}>
            <ServiceProvider services={registry === "same" ? outer : inner}>
              <span>nested without a lookup</span>
            </ServiceProvider>
          </ServiceProvider>
        );

        // Act & Assert
        expect(() => renderToStaticMarkup(tree)).toThrow(
          "ServiceProvider cannot be nested",
        );
      });
    });
  },
);

test("independent renders and teardown do not share service instances", () => {
  withServices((first) => {
    withServices((second) => {
      // Arrange
      first.register(Message, new Message("first"));
      second.register(Message, new Message("second"));
      const render = (services: ServiceRegistry) =>
        renderToStaticMarkup(
          <ServiceProvider services={services}>
            <ReadMessage />
          </ServiceProvider>,
        );

      // Act
      const firstMarkup = render(first);
      first.dispose();
      const secondMarkup = render(second);

      // Assert
      expect(firstMarkup).toBe("<span>first</span>");
      expect(secondMarkup).toBe("<span>second</span>");

      // Act & Assert
      expect(() => renderToStaticMarkup(<ReadMessage />)).toThrow(
        "requires a ServiceProvider",
      );
    });
  });
});

test("providing a registry without requesting services does not count as use", () => {
  withServices((services) => {
    // Arrange
    services.register(Message, new Message("unused"));
    const tree = (
      <ServiceProvider services={services}>
        <span>no lookup</span>
      </ServiceProvider>
    );

    // Act
    renderToStaticMarkup(tree);

    // Assert
    expect(() => services.assertAllUsed()).toThrow("Unused services: Message");
  });
});

void checkTypes;

function ReadMessage() {
  return <span>{useService(Message).text}</span>;
}

function withServices(run: (services: ServiceRegistry) => void) {
  const services = new ServiceRegistry();
  try {
    run(services);
  } finally {
    services.dispose();
  }
}

// Type-check hook inference without calling a hook outside React.
function checkTypes() {
  const message: Message = useService(Message);
  const text: string = message.text;
  // @ts-expect-error The hook preserves the service's field type.
  const wrong: number = useService(Message).text;
  void text;
  void wrong;
}

class Message {
  constructor(public readonly text: string) {}
}
