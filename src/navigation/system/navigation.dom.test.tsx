import { expect, test } from "bun:test";
import { createRuntimeFake } from "../../app/environment/RuntimeEnvironment.testing";
import { StrictMode, type ReactNode } from "react";
import { AppRouter } from "./AppRouter";
import { createAppServices } from "../../app/createAppServices";
import {
  createWindowFake,
  type WindowFake,
} from "../../app/environment/WindowLike.testing";
import { ServiceProvider } from "../../app/services/ServiceProvider";
import { runWithReactDom } from "../../testing/runWithReactDom.testing";
import type { TestClient } from "../../testing/TestClient.testing";
import { AddressBar } from "./AddressBar";
import { createRouter } from "./createRouter";
import { NavigationLayout } from "./NavigationLayout";
import { Redirect } from "./Redirect";
import { Link, type LinkProps } from "./Link";
import { NavLink } from "./NavLink";

const homeMenu = { role: "button", name: /^Home:/ };
const japaneseMenu = { role: "button", name: /^Japanese:/ };
const kanaMenu = { role: "button", name: /^Kana table:/ };

// Arrange: runtime index redirects and unknown-URL fallback, not typed link validity.
test.each([
  { path: "/", expected: "/playground/home", text: "Home page" },
  {
    path: "/playground/?q=1#missing",
    expected: "/playground/home",
    text: "Home page",
  },
  {
    path: "/playground/japanese",
    expected: "/playground/japanese/kana",
    text: "Kana page",
  },
  {
    path: "/playground/removed",
    expected: "/playground/removed",
    text: "Page not found",
  },
])(
  "index redirects and unknown URLs follow runtime policy: $path",
  async (row) => {
    // Act: mounting resolves the route and commits any explicit index redirect.
    await runWithApp(row.path, (app) => {
      // Assert
      expect(app.addressBar.path).toBe(row.expected);
      expect(app.client.getText({ role: "main" })).toContain(row.text);
      expect(app.browser.history.length).toBe(1);

      if (row.path.includes("?")) {
        expect(app.addressBar.getSearch()).toBe("?q=1");
        expect(app.addressBar.hash).toBe("#missing");
      }

      if (row.expected.includes("/japanese"))
        expect(
          app.client.container.firstElementChild?.classList.contains(
            "/japanese",
          ),
        ).toBe(true);
    });
  },
);

test("original menu columns retain counts, generated links and settings", async () => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    const toggle = app.client.getElement(homeMenu);
    const column = app.client.getElement({ css: ".nav-menu-breadcrumb" });
    const sibling = column.querySelector<HTMLAnchorElement>(
      ".nav-menu-choices > a",
    )!;

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe(
      column.querySelector(".nav-menu-choices")!.id,
    );
    expect(toggle.textContent).toBe("2");
    expect(toggle.getAttribute("aria-label")).toBe("Home: 2 menu items");
    expect(sibling.parentElement?.getAttribute("aria-hidden")).toBe("true");
    expect(sibling.tabIndex).toBe(-1);

    // Act
    await app.client.click(homeMenu);

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(
      Array.from(column.querySelectorAll("a"), (link) => link.textContent),
    ).toEqual(["Home", "Japanese"]);
    expect(sibling.parentElement?.getAttribute("aria-hidden")).toBe("false");
    expect(sibling.tabIndex).toBe(0);

    // Act: opening a destination in another tab must not dismiss this list.
    await app.client.dispatch(
      { role: "link", name: "Japanese" },
      new window.MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        button: 0,
        ctrlKey: true,
      }),
    );

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(app.addressBar.path).toBe("/playground/home");

    // Act
    await app.client.click({ role: "link", name: "Japanese" });

    // Assert
    expect(app.addressBar.path).toBe("/playground/japanese/kana");
    expect(
      app.client.getElement(japaneseMenu).getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      app.client.container.querySelector('[aria-current="page"]')?.textContent,
    ).toContain("Kana table");
    expect(
      app.client.container.querySelector(
        ".nav-menu-current > button:not(.nav-menu-count)",
      )?.textContent,
    ).toBe("Settings");
    expect(
      Array.from(
        app.client.container.querySelectorAll(".nav-menu-count"),
        (count) => count.textContent,
      ),
    ).toEqual(["2", "2"]);

    // Act
    await app.client.click(japaneseMenu);
    await app.back();

    // Assert
    expect(app.client.getElement(homeMenu).getAttribute("aria-expanded")).toBe(
      "false",
    );
    expect(app.addressBar.path).toBe("/playground/home");
    expect(app.client.getText({ role: "main" })).toContain("Home page");

    // Act: a level with no alternatives still shows its total, but no dead toggle.
    await app.client.update(() =>
      app.addressBar.setUrl(
        app.router.playground.japanese.systems.verbs._createLink(),
      ),
    );

    // Assert
    const columns = app.client.container.querySelectorAll(
      ".nav-menu-breadcrumb",
    );
    const leaf = columns[columns.length - 1];
    expect(leaf.querySelector(".nav-menu-single-count")?.textContent).toBe("1");
    expect(leaf.querySelector("button")).toBeNull();
    expect(leaf.querySelector(".nav-menu-choices")).toBeNull();
  });
});

test("breadcrumb choices switch levels and dismiss with Escape, outside input or their trigger", async () => {
  // Arrange
  await runWithApp("/playground/japanese/kana", async (app) => {
    const rootToggle = app.client.getElement(japaneseMenu);
    const pageToggle = app.client.getElement(kanaMenu);
    const [, column] = app.client.container.querySelectorAll<HTMLDivElement>(
      ".nav-menu-breadcrumb",
    );
    const sibling = column.querySelector<HTMLAnchorElement>(
      ".nav-menu-choices > a",
    )!;

    // Act
    await app.client.click(japaneseMenu);
    await app.client.focus(kanaMenu);
    await app.client.click(kanaMenu);

    // Assert
    expect(rootToggle.getAttribute("aria-expanded")).toBe("false");
    expect(pageToggle.getAttribute("aria-expanded")).toBe("true");
    expect(
      Array.from(column.querySelectorAll("a"), (link) => link.textContent),
    ).toEqual(["Kana table", "Systems"]);
    expect(sibling.tabIndex).toBe(0);

    // Act
    const systems = { role: "link", name: "Systems" };
    await app.client.focus(systems);
    await app.client.keyboard(systems, "Escape");

    // Assert
    expect(sibling.parentElement?.getAttribute("aria-hidden")).toBe("true");
    expect(sibling.tabIndex).toBe(-1);
    expect(pageToggle.getAttribute("aria-expanded")).toBe("false");
    expect(app.client.container.ownerDocument.activeElement).toBe(pageToggle);
    expect(app.addressBar.path).toBe("/playground/japanese/kana");

    // Act: Escape must leave the trigger usable.
    await app.client.click(kanaMenu);

    // Assert
    expect(pageToggle.getAttribute("aria-expanded")).toBe("true");

    // Act
    await app.client.click(kanaMenu);

    // Assert
    expect(pageToggle.getAttribute("aria-expanded")).toBe("false");

    // Act
    await app.client.click(japaneseMenu);
    await app.client.dispatch(
      { role: "main" },
      new window.Event("pointerdown", { bubbles: true }),
    );

    // Assert
    expect(rootToggle.getAttribute("aria-expanded")).toBe("false");

    // Arrange
    const outsideButton =
      app.client.container.ownerDocument.createElement("button");
    outsideButton.textContent = "Outside";
    app.client.container.append(outsideButton);

    // Act
    await app.client.click(japaneseMenu);
    await app.client.focus("Outside");

    // Assert
    expect(rootToggle.getAttribute("aria-expanded")).toBe("false");
    expect(app.client.container.ownerDocument.activeElement).toBe(
      outsideButton,
    );
  });
});

test("breadcrumb text navigates on the first touch without opening its choices", async () => {
  // Arrange
  await runWithApp("/playground/japanese/kana", async (app) => {
    const toggle = app.client.getElement(japaneseMenu);
    const originalHistoryLength = app.browser.history.length;

    // Act
    const ancestor = { role: "link", name: "Japanese" };
    await app.client.dispatch(
      ancestor,
      new window.Event("touchstart", { bubbles: true }),
    );
    await app.client.click(ancestor);

    // Assert: the ancestor navigates and its index redirect replaces that entry.
    expect(app.browser.history.length).toBe(originalHistoryLength + 1);
    expect(app.addressBar.path).toBe("/playground/japanese/kana");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    // Act: choosing the current page also dismisses the disclosure.
    const pageToggle = app.client.getElement(kanaMenu);
    await app.client.click(kanaMenu);
    await app.client.click({ role: "link", name: "Kana table" });

    // Assert
    expect(pageToggle.getAttribute("aria-expanded")).toBe("false");
  });
});

test("hover and count taps share a simple open or closed column state", async () => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    const column = { css: ".nav-menu-breadcrumb" };
    const toggle = app.client.getElement(homeMenu);
    await app.client.focus(homeMenu);

    // Act
    await app.client.dispatch(
      column,
      new window.PointerEvent("pointerover", {
        pointerType: "touch",
        bubbles: true,
      }),
    );

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    // Act
    await app.client.hover(column);

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    // Act
    await app.client.dispatch(
      column,
      new window.PointerEvent("pointerout", {
        pointerType: "mouse",
        bubbles: true,
        relatedTarget: document.body,
      }),
    );

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    // Act
    await app.client.click(homeMenu);

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    // Act
    await app.client.click(homeMenu);

    // Assert
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});

test.each([
  { name: "primary", props: {}, event: {}, shouldIntercept: true },
  { name: "ctrl", props: {}, event: { ctrlKey: true }, shouldIntercept: false },
  { name: "meta", props: {}, event: { metaKey: true }, shouldIntercept: false },
  {
    name: "shift",
    props: {},
    event: { shiftKey: true },
    shouldIntercept: false,
  },
  { name: "alt", props: {}, event: { altKey: true }, shouldIntercept: false },
  { name: "middle", props: {}, event: { button: 1 }, shouldIntercept: false },
  { name: "right", props: {}, event: { button: 2 }, shouldIntercept: false },
  {
    name: "new target",
    props: { target: "_blank" },
    event: {},
    shouldIntercept: false,
  },
  {
    name: "self target",
    props: { target: "_SELF" },
    event: {},
    shouldIntercept: true,
  },
  {
    name: "download",
    props: { download: "" },
    event: {},
    shouldIntercept: false,
  },
  {
    name: "external",
    props: { to: "https://other.test/" },
    event: {},
    shouldIntercept: false,
  },
  {
    name: "outside app",
    props: { to: "/elsewhere" },
    event: {},
    shouldIntercept: false,
  },
  {
    name: "malformed",
    props: { to: "http://%" },
    event: {},
    shouldIntercept: false,
  },
])("Link preserves anchor behavior: $name", async (row) => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    const props: LinkProps = {
      to: app.router.playground.japanese.kana._createLink(),
      ...row.props,
    };
    await app.client.render(
      <ServiceProvider services={app.services}>
        <Link {...props}>Destination</Link>
      </ServiceProvider>,
    );
    let wasPrevented = false;
    const inspectThenCancelNativeNavigation = (event: Event) => {
      wasPrevented = event.defaultPrevented;
      // Stop the test DOM from attempting a real navigation after observing Link's decision.
      event.preventDefault();
    };
    document.addEventListener("click", inspectThenCancelNativeNavigation);

    try {
      // Act
      await app.client.dispatch(
        "Destination",
        new window.MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          button: 0,
          ...row.event,
        }),
      );

      // Assert
      expect(wasPrevented).toBe(row.shouldIntercept);
      expect(app.addressBar.path).toBe(
        row.shouldIntercept ? "/playground/japanese/kana" : "/playground/home",
      );
    } finally {
      document.removeEventListener("click", inspectThenCancelNativeNavigation);
    }
  });
});

test("Link respects a prevented custom click and does not stop propagation", async () => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    let parentClicks = 0;
    await app.client.render(
      <ServiceProvider services={app.services}>
        <div onClick={() => parentClicks++}>
          <Link
            to={app.router.playground.japanese.kana._createLink()}
            onClick={(event) => event.preventDefault()}
          >
            Prevented
          </Link>
        </div>
      </ServiceProvider>,
    );

    // Act
    await app.client.click("Prevented");

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");
    expect(parentClicks).toBe(1);
  });
});

test("active links use path boundaries and exact aria-current, not bare prefixes", async () => {
  // Arrange
  await runWithApp("/playground/japaneseExtra", async (app) => {
    let isActive = false;
    await app.client.render(
      <ServiceProvider services={app.services}>
        <NavLink
          to={app.router.playground.japanese._createLink()}
          className={(active) => {
            isActive = active;

            return active ? "active" : undefined;
          }}
        >
          Japanese
        </NavLink>
      </ServiceProvider>,
    );

    // Assert
    expect(isActive).toBe(false);

    // Act
    await app.client.update(() =>
      app.addressBar.setUrl("/playground/japanese/kana?x=1#part"),
    );

    // Assert
    expect(isActive).toBe(true);
    expect(
      app.client.container.querySelector("a")?.hasAttribute("aria-current"),
    ).toBe(false);
  });
});

test("first touch can reveal a breadcrumb without navigating; later click follows it", async () => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    await app.client.render(
      <ServiceProvider services={app.services}>
        <Link
          to={app.router.playground.japanese.kana._createLink()}
          shouldPreventInstantTouchClick
        >
          Touch
        </Link>
      </ServiceProvider>,
    );

    // Act
    await app.client.dispatch(
      "Touch",
      new window.Event("touchstart", { bubbles: true }),
    );
    await app.client.click("Touch");

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");

    // Act
    await app.advanceBy(99);
    await app.client.click("Touch");

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");

    // Act
    await app.advanceBy(1);
    await app.client.click("Touch");

    // Assert
    expect(app.addressBar.path).toBe("/playground/japanese/kana");
  });
});

test("scroll restoration distinguishes entries, fresh revisits, replace and fragments", async () => {
  // Arrange
  await runWithApp("/playground/home", async (app) => {
    const initialEntryId = app.addressBar.__getNavigation().entryId;

    // Act
    await app.client.update(() => {
      app.browser.scrollTo(0, 120);
      app.addressBar.setUrl("/playground/japanese/kana");
    });

    // Assert
    expect(app.browser.scrollY).toBe(0);

    // Act
    await app.client.update(() => {
      app.browser.scrollTo(0, 450);
      app.addressBar.setUrl("/playground/home");
    });

    // Assert
    expect(app.addressBar.__getNavigation().entryId).not.toBe(initialEntryId);
    expect(app.browser.scrollY).toBe(0);

    // Act
    await app.back();

    // Assert
    expect(app.browser.scrollY).toBe(450);

    // Act
    await app.back();

    // Assert
    expect(app.addressBar.__getNavigation().entryId).toBe(initialEntryId);
    expect(app.browser.scrollY).toBe(120);

    // Act
    await app.client.update(() =>
      app.addressBar.setUrl("/playground/japanese/kana#lesson"),
    );

    // Assert
    expect(app.browser.scrollY).toBe(888);

    // Act
    await app.client.update(() =>
      app.addressBar.setUrl("/playground/japanese/kana#missing", "replace"),
    );

    // Assert
    expect(app.browser.scrollY).toBe(0);
    expect(app.browser.history.scrollRestoration).toBe("manual");

    // Act
    await app.client.unmount();

    // Assert
    expect(app.browser.history.scrollRestoration).toBe("auto");
    expect(app.browser.getListenerCount()).toBe(2);
  });
});

test("independent app trees do not share navigation or scroll records", async () => {
  // Arrange
  const firstBrowser = createWindowFake("/playground/home");
  const secondBrowser = createWindowFake("/playground/home");
  const first = createAppServices(firstBrowser, createRuntimeFake());
  const second = createAppServices(secondBrowser, createRuntimeFake());
  const router = createTestRouter();

  try {
    await runWithReactDom(async (client) => {
      await client.render(
        <>
          <ServiceProvider services={first}>
            <AppRouter router={router} />
          </ServiceProvider>
          <ServiceProvider services={second}>
            <AppRouter router={router} />
          </ServiceProvider>
        </>,
      );

      // Act
      await client.update(() => {
        firstBrowser.scrollTo(0, 99);
        first
          .get(AddressBar)
          .setUrl(router.playground.japanese.kana._createLink());
      });

      // Assert
      expect(
        client.container.querySelectorAll("main")[0].textContent,
      ).toContain("Kana page");
      expect(
        client.container.querySelectorAll("main")[1].textContent,
      ).toContain("Home page");
      expect(secondBrowser.scrollY).toBe(0);
      expect(second.get(AddressBar).path).toBe("/playground/home");
    });
  } finally {
    first.dispose();
    second.dispose();
  }
});

async function runWithApp(
  path: string,
  run: (app: {
    browser: WindowFake;
    addressBar: AddressBar;
    services: ReturnType<typeof createAppServices>;
    router: ReturnType<typeof createTestRouter>;
    client: TestClient;
    back: () => Promise<void>;
    advanceBy: (ms: number) => Promise<void>;
  }) => void | Promise<void>,
): Promise<void> {
  const browser = createWindowFake(path);
  const runtime = createRuntimeFake();
  const services = createAppServices(browser, runtime);
  const router = createTestRouter();

  try {
    await runWithReactDom(async (client) => {
      browser.document.getElementById = (id) =>
        client.container.ownerDocument.getElementById(id)
          ? { scrollIntoView: () => browser.scrollTo(0, 888) }
          : null;
      await client.render(
        <StrictMode>
          <ServiceProvider services={services}>
            <AppRouter router={router} />
          </ServiceProvider>
        </StrictMode>,
      );
      await run({
        back: () => client.update(() => browser.history.back()),
        advanceBy: (ms) => client.update(() => runtime.advanceBy(ms)),
        browser,
        services,
        router,
        client,
        addressBar: services.get(AddressBar),
      });
    });
  } finally {
    services.dispose();
  }
}

function createTestRouter() {
  const router = createRouter({
    _layout: (outlet: ReactNode): ReactNode => (
      <NavigationLayout menuRoot={router.playground}>{outlet}</NavigationLayout>
    ),
    _index: (): ReactNode => (
      <Redirect to={router.playground.home._createLink()} />
    ),
    _notFound: () => <h1>Page not found</h1>,
    playground: {
      _index: (): ReactNode => (
        <Redirect to={router.playground.home._createLink()} />
      ),
      home: { _meta: { label: "Home" }, _render: () => <h1>Home page</h1> },
      japanese: {
        _meta: {
          label: "Japanese",
          extra: <button type="button">Settings</button>,
        },
        _index: (): ReactNode => (
          <Redirect to={router.playground.japanese.kana._createLink()} />
        ),
        kana: {
          _meta: { label: "Kana table" },
          _render: () => <h1 id="lesson">Kana page</h1>,
        },
        systems: {
          _meta: { label: "Systems" },
          _render: () => <h1>Systems page</h1>,
          verbs: {
            _meta: { label: "Verbs" },
            _render: () => <h1>Verbs page</h1>,
          },
        },
      },
    },
  });

  return router;
}
