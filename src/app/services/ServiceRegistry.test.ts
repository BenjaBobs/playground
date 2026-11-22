import { expect, test } from "bun:test";
import { ServiceRegistry } from "./ServiceRegistry";

test("returns the supplied instance without invoking its constructor", () => {
  // Arrange
  let constructions = 0;
  class Counted {
    constructor(public readonly value: string) {
      constructions++;
    }
  }

  withServices((services) => {
    const instance = new Counted("one");

    // Act
    services.register(Counted, instance);
    const resolved = services.get(Counted);

    // Assert
    expect(resolved).toBe(instance);
    expect(constructions).toBe(1);
    services.assertAllUsed();
  });
});

test("keys classes by reference even when names are identical", () => {
  // Arrange
  const First = class Service {};
  const Second = class Service {};

  withServices((services) => {
    const first = new First();
    const second = new Second();

    // Act
    services.register(First, first).register(Second, second);
    const resolvedFirst = services.get(First);
    const resolvedSecond = services.get(Second);

    // Assert
    expect(resolvedFirst).toBe(first);
    expect(resolvedSecond).toBe(second);
    services.assertAllUsed();
  });
});

test("accepts an abstract class key and a compatible substitute", () => {
  // Arrange
  abstract class Source {
    abstract read(): string;
  }
  class FakeSource extends Source {
    read() {
      return "fake";
    }
  }

  withServices((services) => {
    const fake = new FakeSource();

    // Act
    services.register(Source, fake);
    const resolved = services.get(Source);

    // Assert
    expect(resolved).toBe(fake);
    expect(resolved.read()).toBe("fake");
  });
});

test("rejects duplicates without replacing the instance or its cleanup", () => {
  // Arrange
  const cleaned: string[] = [];
  withServices((services) => {
    const original = new Message("original");
    services.register(Message, original, () => cleaned.push("original"));

    // Act & Assert
    expect(() =>
      services.register(Message, new Message("replacement"), () =>
        cleaned.push("replacement"),
      ),
    ).toThrow("Service already registered: Message");
    expect(services.get(Message)).toBe(original);
  });

  // Assert
  expect(cleaned).toEqual(["original"]);
});

test("missing lookups throw without constructing a service", () => {
  withServices((services) => {
    // Arrange
    const lookup = () => services.get(Message);

    // Act & Assert
    expect(lookup).toThrow("Service not registered: Message");
    services.assertAllUsed();
  });
});

test("registrations are independent across scopes", () => {
  withServices((first) => {
    withServices((second) => {
      // Arrange
      first.register(Message, new Message("first"));
      second.register(Message, new Message("second"));

      // Act
      const firstText = first.get(Message).text;
      first.dispose();
      const secondText = second.get(Message).text;

      // Assert
      expect(firstText).toBe("first");
      expect(secondText).toBe("second");
      second.assertAllUsed();
    });
  });
});

test("only requested registration keys count as used", () => {
  withServices((services) => {
    // Arrange
    const First = class First {};
    const Second = class Second {};
    const shared = {};
    services.register(First, shared).register(Second, shared);

    // Act & Assert
    expect(() => services.assertAllUsed()).toThrow(
      "Unused services: First, Second",
    );

    // Act
    services.get(First);

    // Assert
    expect(() => services.assertAllUsed()).toThrow("Unused services: Second");

    // Act
    services.get(Second);

    // Assert
    services.assertAllUsed();
  });
});

test("unused assertions are optional and do not mark registrations used", () => {
  withServices((services) => {
    // Arrange
    services.register(Message, new Message("unused"));

    // Act & Assert
    expect(() => services.assertAllUsed()).toThrow("Unused services: Message");
    expect(() => services.assertAllUsed()).toThrow("Unused services: Message");
    expect(() => services.dispose()).not.toThrow();
  });
});

test("a failing unused assertion cannot skip finally cleanup", () => {
  // Arrange
  let cleaned = false;
  const assertUsage = () =>
    withServices((services) => {
      services.register(Message, new Message("unused"), () => {
        cleaned = true;
      });
      services.assertAllUsed();
    });

  // Act & Assert
  expect(assertUsage).toThrow("Unused services: Message");
  expect(cleaned).toBe(true);
});

test("borrowed instances are not automatically disposed", () => {
  // Arrange
  let cleaned = false;
  class Borrowed {
    dispose() {
      cleaned = true;
    }
  }

  // Act
  withServices((services) => {
    services.register(Borrowed, new Borrowed());
  });

  // Assert
  expect(cleaned).toBe(false);
});

test("runs explicit cleanup once in reverse registration order", () => {
  // Arrange
  const cleaned: string[] = [];
  withServices((services) => {
    class First {}
    class Second {}
    services.register(First, new First(), () => cleaned.push("first"));
    services.register(Second, new Second(), () => cleaned.push("second"));

    // Act
    services.dispose();
    services.dispose();
  });

  // Assert
  expect(cleaned).toEqual(["second", "first"]);
});

test("attempts every cleanup and rethrows the first failure", () => {
  // Arrange
  const firstFailure = new Error("second cleanup failed");
  const cleaned: string[] = [];
  withServices((services) => {
    class First {}
    class Second {}
    services.register(First, new First(), () => {
      cleaned.push("first");
      throw new Error("first cleanup failed");
    });
    services.register(Second, new Second(), () => {
      cleaned.push("second");
      throw firstFailure;
    });
    let caught: unknown;

    // Act
    try {
      services.dispose();
    } catch (error) {
      caught = error;
    }

    // Assert
    expect(caught).toBe(firstFailure);
    expect(cleaned).toEqual(["second", "first"]);

    // Act & Assert
    expect(() => services.dispose()).not.toThrow();
  });
});

test("preserves even an undefined cleanup failure", () => {
  withServices((services) => {
    // Arrange
    services.register(Message, new Message("owned"), () => {
      throw undefined;
    });
    let threw = false;
    let caught: unknown;

    // Act
    try {
      services.dispose();
    } catch (error) {
      threw = true;
      caught = error;
    }

    // Assert
    expect(threw).toBe(true);
    expect(caught).toBeUndefined();
  });
});

test("closes before cleanup and tolerates reentrant disposal", () => {
  withServices((services) => {
    // Arrange
    services.register(Message, new Message("owned"), () => {
      // Act
      services.dispose();

      // Assert
      expect(() => services.get(Message)).toThrow(
        "Service registry is disposed",
      );
      expect(() => services.register(Message, new Message("late"))).toThrow(
        "Service registry is disposed",
      );
    });

    // Act
    services.dispose();

    // Assert
    expect(() => services.assertAllUsed()).toThrow(
      "Service registry is disposed",
    );
  });
});

void checkTypes;

function withServices(run: (services: ServiceRegistry) => void) {
  const services = new ServiceRegistry();
  try {
    run(services);
  } finally {
    services.dispose();
  }
}

// Checked by bun check; never invoked at runtime.
function checkTypes(services: ServiceRegistry) {
  const message: Message = services.get(Message);
  const text: string = message.text;
  services.register(Message, new Message(text));
  // @ts-expect-error The instance cannot widen the class key's inferred type.
  services.register(Message, { text: 123 });
  // @ts-expect-error Lookups preserve the instance's field types.
  const wrong: number = services.get(Message).text;
  void wrong;
}

class Message {
  constructor(public readonly text: string) {}
}
