import { describe, expect, spyOn, test } from "bun:test";
import { createRouter } from "./createRouter";
import { resolveElement } from "./createRouter.testing";
import { LinkUrl } from "./LinkUrl";

describe("createRouter - New API with _render and _layout", () => {
  test("should create routes with _render functions", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      login: {
        _render: () => "Login Page",
      },
      signup: {
        _render: () => "Signup Page",
      },
    });

    // Test basic structure
    // Act & Assert
    expect(routes._render()).toBe("Home");
    expect(routes.login._render()).toBe("Login Page");
    expect(routes.signup._render()).toBe("Signup Page");

    // Test link creation
    expect(LinkUrl.unwrap(routes.login._createLink())).toBe("/login");
    expect(LinkUrl.unwrap(routes.signup._createLink())).toBe("/signup");
  });

  test("should support parameterized routes", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      users: {
        _render: () => "Users List",
        ":userId": {
          _render: (params: { userId: string }) => `User: ${params.userId}`,
          profile: {
            _render: (params: { userId: string }) =>
              `Profile of ${params.userId}`,
          },
        },
      },
    });

    // Test parameterized rendering
    // Act & Assert
    expect(routes.users[":userId"]._render({ userId: "123" })).toBe(
      "User: 123",
    );
    expect(routes.users[":userId"].profile._render({ userId: "123" })).toBe(
      "Profile of 123",
    );

    // Test parameterized link creation
    expect(
      LinkUrl.unwrap(routes.users[":userId"]._createLink({ userId: "123" })),
    ).toBe("/users/123");
    expect(
      LinkUrl.unwrap(
        routes.users[":userId"].profile._createLink({ userId: "123" }),
      ),
    ).toBe("/users/123/profile");
  });

  test("should support wrapper routes with _layout", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      dashboard: {
        _layout: (outlet) => `Dashboard Layout: ${outlet}`,
        users: {
          _render: () => "Users Page",
        },
        settings: {
          _render: () => "Settings Page",
        },
      },
    });

    // Test that wrapper routes are created correctly
    // Act & Assert
    expect(typeof routes.dashboard._layout).toBe("function");
    expect(routes.dashboard._layout("Test Content")).toBe(
      "Dashboard Layout: Test Content",
    );
  });

  test("should resolve routes correctly with resolveElement", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      login: {
        _render: () => "Login Page",
      },
      dashboard: {
        _layout: (outlet) => `Layout[${outlet}]`,
        users: {
          _render: () => "Users",
        },
        ":section": {
          _render: (params: { section: string }) =>
            `Section: ${params.section}`,
        },
      },
    });

    // Test basic route resolution
    // Act & Assert
    expect(resolveElement(routes, "/")).toBe("Home");
    expect(resolveElement(routes, "/login")).toBe("Login Page");

    // Test wrapper route resolution
    expect(resolveElement(routes, "/dashboard/users")).toBe("Layout[Users]");

    // Test parameterized route resolution
    expect(resolveElement(routes, "/dashboard/analytics")).toBe(
      "Layout[Section: analytics]",
    );

    // Test 404 handling
    expect(resolveElement(routes, "/nonexistent")).toBe(null);
  });

  test("should handle complex nested wrappers", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      app: {
        _layout: (outlet) => `App(${outlet})`,
        admin: {
          _layout: (outlet) => `Admin(${outlet})`,
          users: {
            _render: () => "Admin Users",
            ":userId": {
              _render: (params: { userId: string }) =>
                `User ${params.userId} Admin`,
            },
          },
        },
      },
    });

    // Test nested wrapper resolution
    // Act & Assert
    expect(resolveElement(routes, "/app/admin/users")).toBe(
      "App(Admin(Admin Users))",
    );
    expect(resolveElement(routes, "/app/admin/users/123")).toBe(
      "App(Admin(User 123 Admin))",
    );
  });

  test("should prevent use of reserved property names", () => {
    // Arrange
    // These should cause TypeScript errors (tested via compilation)
    // But we can test the runtime behavior doesn't break

    const routes = createRouter({
      _render: () => "Home",
      // createLink: { _render: () => 'Should work now' }, // This should now be allowed
      // _createLink: { _render: () => 'Should error' }, // This should cause type error
    });

    // Act & Assert
    expect(routes._render()).toBe("Home");
  });
});

describe("Route resolution edge cases", () => {
  test("should handle empty segments correctly", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      api: {
        _render: () => "API",
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/")).toBe("Home");
    expect(resolveElement(routes, "")).toBe("Home");
    expect(resolveElement(routes, "/api")).toBe("API");
    expect(resolveElement(routes, "/api/")).toBe("API");
  });

  test("should handle wrapper with no outlet gracefully", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      layout: {
        _layout: (outlet) => (outlet ? `Layout(${outlet})` : "Empty Layout"),
      },
    });

    // Accessing wrapper directly should render with null outlet
    // Act & Assert
    expect(resolveElement(routes, "/layout")).toBe("Empty Layout");
  });
});

describe("createLink interpolation", () => {
  test("does not corrupt a param whose name is a prefix of another", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      ":id": {
        _render: (params: { id: string }) => `id ${params.id}`,
        sub: {
          _render: () => "sub",
          ":idType": {
            _render: (params: { id: string; idType: string }) =>
              `${params.id}/${params.idType}`,
          },
        },
      },
    });

    // ':id' is a substring of ':idType' — a global regex replace of ':id' would eat it.
    // Act & Assert
    expect(
      LinkUrl.unwrap(
        routes[":id"].sub[":idType"]._createLink({ id: "A", idType: "B" }),
      ),
    ).toBe("/A/sub/B");
  });

  test("URL-encodes param values so they stay within a single segment", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      ":id": {
        _render: (params: { id: string }) => `id ${params.id}`,
      },
    });

    // '/', space, '#', '?' would otherwise split the segment / inject a fragment or query.
    // Act & Assert
    expect(LinkUrl.unwrap(routes[":id"]._createLink({ id: "a/b" }))).toBe(
      "/a%2Fb",
    );
    expect(LinkUrl.unwrap(routes[":id"]._createLink({ id: "a b" }))).toBe(
      "/a%20b",
    );
  });

  test("throws (fail-fast) when a required param value is missing or empty", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      ":id": {
        _render: (params: { id: string }) => `id ${params.id}`,
      },
    });

    // Cast past the compile-time guard to exercise the runtime fail-fast.
    // Act & Assert
    expect(() => routes[":id"]._createLink({} as { id: string })).toThrow(
      /missing/i,
    );
    expect(() => routes[":id"]._createLink({ id: "" })).toThrow(/missing/i);
  });

  test('root _createLink() is "/" (not "") so it points home', () => {
    // Arrange
    const routes = createRouter({ _render: () => "Home" });

    // Act & Assert
    expect(LinkUrl.unwrap(routes._createLink())).toBe("/");
  });
});

describe("resolver hardening", () => {
  test("reserved (_) and param-key segments are not URL-reachable as routes", () => {
    // Arrange
    const routes = createRouter({
      _layout: (outlet) => `L(${outlet})`,
      _index: () => "home",
      app: () => "app",
    });

    // Engine fields (`_parent`, `__proto__`) share the node keyspace but must never resolve as routes.
    // Act & Assert
    expect(resolveElement(routes, "/_parent")).toBeNull();
    expect(resolveElement(routes, "/__proto__")).toBeNull();
    expect(resolveElement(routes, "/app")).toBe("L(app)");
  });

  test("decodes percent-encoded param segments on resolve (round-trips createLink)", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      users: {
        ":id": (params: { id: string }) => `id=${params.id}`,
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/users/hello%20world")).toBe(
      "id=hello world",
    );
    expect(resolveElement(routes, "/users/a%2Fb")).toBe("id=a/b");
  });

  test("warns when a node has multiple param children (only the first is reachable)", () => {
    // Arrange
    const warning = spyOn(console, "warn").mockImplementation(() => {});
    try {
      // Act
      createRouter({
        _render: () => "home",
        ":a": () => "a",
        ":b": () => "b",
      });
      const messages = warning.mock.calls.map((call) => String(call[0]));

      // Assert
      expect(
        messages.some((message) => /multiple param children/i.test(message)),
      ).toBe(true);
    } finally {
      warning.mockRestore();
    }
  });
});
