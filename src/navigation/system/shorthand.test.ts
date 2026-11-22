import { describe, expect, test } from "bun:test";
import { createRouter } from "./createRouter";
import { resolveElement } from "./createRouter.testing";
import { LinkUrl } from "./LinkUrl";

describe("bare-function leaf shorthand", () => {
  test("a function child is sugar for { _render } — resolves and links like the object form", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      login: () => "Login",
      users: {
        _layout: (outlet) => `Users(${outlet})`,
        ":userId": (params) => `User ${params.userId}`,
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/login")).toBe("Login");
    expect(resolveElement(routes, "/users/42")).toBe("Users(User 42)");

    expect(LinkUrl.unwrap(routes.login._createLink())).toBe("/login");
    expect(
      LinkUrl.unwrap(routes.users[":userId"]._createLink({ userId: "42" })),
    ).toBe("/users/42");
  });

  test("shorthand leaves compose with _bind", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      ":country": {
        _layout: (outlet) => `[${outlet}]`,
        return: (params) => `Return ${params.country}`,
      },
    });

    // Act
    const dk = routes[":country"]._bind({ country: "dk" });

    // Assert
    expect(LinkUrl.unwrap(dk.return._createLink())).toBe("/dk/return");
  });
});
