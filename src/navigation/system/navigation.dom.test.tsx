import { expect, test } from "bun:test";
import { createRuntimeFake } from "../../app/environment/RuntimeEnvironment.testing";
import { act, StrictMode, type ReactNode } from "react";
import { AppRouter } from "./AppRouter";
import { createAppServices } from "../../app/createAppServices";
import {
  createWindowFake,
  type WindowFake,
} from "../../app/environment/WindowLike.testing";
import { ServiceProvider } from "../../app/services/ServiceProvider";
import {
  runWithReactDom,
  type ReactDomTestClient,
} from "../../testing/runWithReactDom.testing";
import { AddressBar } from "./AddressBar";
import { createRouter } from "./createRouter";
import { NavigationLayout } from "./NavigationLayout";
import { Redirect } from "./Redirect";
import { Link, type LinkProps } from "./Link";
import { NavLink } from "./NavLink";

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
      expect(app.client.container.querySelector("main")?.textContent).toContain(
        row.text,
      );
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

test("menu uses generated links, active branches and settings metadata", async () => {
  // Arrange
  await runWithApp("/playground/home", (app) => {
    const link = app.client.container.querySelector<HTMLAnchorElement>(
      'a[href="/playground/japanese"]',
    );
    expect(link).not.toBeNull();

    // Act
    act(() =>
      link!.dispatchEvent(
        new window.MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          button: 0,
        }),
      ),
    );

    // Assert
    expect(app.addressBar.path).toBe("/playground/japanese/kana");
    expect(
      app.client.container.querySelector('a[aria-current="page"]')?.textContent,
    ).toBe("Kana table");
    expect(app.client.container.querySelector("button")?.textContent).toBe(
      "Settings",
    );

    // Act
    act(() => app.browser.history.back());

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");
    expect(app.client.container.querySelector("main")?.textContent).toContain(
      "Home page",
    );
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
  await runWithApp("/playground/home", (app) => {
    const props: LinkProps = {
      to: app.router.playground.japanese.kana._createLink(),
      ...row.props,
    };
    app.client.render(
      <ServiceProvider services={app.services}>
        <Link {...props}>Destination</Link>
      </ServiceProvider>,
    );
    const anchor = app.client.container.querySelector("a")!;
    let wasPrevented = false;
    const inspectThenCancelNativeNavigation = (event: Event) => {
      wasPrevented = event.defaultPrevented;
      // Stop the test DOM from attempting a real navigation after observing Link's decision.
      event.preventDefault();
    };
    document.addEventListener("click", inspectThenCancelNativeNavigation);

    try {
      // Act
      act(() =>
        anchor.dispatchEvent(
          new window.MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            button: 0,
            ...row.event,
          }),
        ),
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
  await runWithApp("/playground/home", (app) => {
    let parentClicks = 0;
    app.client.render(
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
    act(() =>
      app.client.container
        .querySelector("a")!
        .dispatchEvent(
          new window.MouseEvent("click", { bubbles: true, cancelable: true }),
        ),
    );

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");
    expect(parentClicks).toBe(1);
  });
});

test("active links use path boundaries and exact aria-current, not bare prefixes", async () => {
  // Arrange
  await runWithApp("/playground/japaneseExtra", (app) => {
    let isActive = false;
    app.client.render(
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
    act(() => app.addressBar.setUrl("/playground/japanese/kana?x=1#part"));

    // Assert
    expect(isActive).toBe(true);
    expect(
      app.client.container.querySelector("a")?.hasAttribute("aria-current"),
    ).toBe(false);
  });
});

test("first touch can reveal a breadcrumb without navigating; later click follows it", async () => {
  // Arrange
  await runWithApp("/playground/home", (app) => {
    app.client.render(
      <ServiceProvider services={app.services}>
        <Link
          to={app.router.playground.japanese.kana._createLink()}
          shouldPreventInstantTouchClick
        >
          Touch
        </Link>
      </ServiceProvider>,
    );
    const anchor = app.client.container.querySelector("a")!;

    // Act
    act(() => {
      anchor.dispatchEvent(new window.Event("touchstart", { bubbles: true }));
      anchor.dispatchEvent(
        new window.MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");

    // Act
    app.runtime.advanceBy(99);
    act(() =>
      anchor.dispatchEvent(
        new window.MouseEvent("click", { bubbles: true, cancelable: true }),
      ),
    );

    // Assert
    expect(app.addressBar.path).toBe("/playground/home");

    // Act
    app.runtime.advanceBy(1);
    act(() =>
      anchor.dispatchEvent(
        new window.MouseEvent("click", { bubbles: true, cancelable: true }),
      ),
    );

    // Assert
    expect(app.addressBar.path).toBe("/playground/japanese/kana");
  });
});

test("scroll restoration distinguishes entries, fresh revisits, replace and fragments", async () => {
  // Arrange
  await runWithApp("/playground/home", (app) => {
    const initialEntryId = app.addressBar.__getNavigation().entryId;

    // Act
    act(() => {
      app.browser.scrollTo(0, 120);
      app.addressBar.setUrl("/playground/japanese/kana");
    });

    // Assert
    expect(app.browser.scrollY).toBe(0);

    // Act
    act(() => {
      app.browser.scrollTo(0, 450);
      app.addressBar.setUrl("/playground/home");
    });

    // Assert
    expect(app.addressBar.__getNavigation().entryId).not.toBe(initialEntryId);
    expect(app.browser.scrollY).toBe(0);

    // Act
    act(() => app.browser.history.back());

    // Assert
    expect(app.browser.scrollY).toBe(450);

    // Act
    act(() => app.browser.history.back());

    // Assert
    expect(app.addressBar.__getNavigation().entryId).toBe(initialEntryId);
    expect(app.browser.scrollY).toBe(120);

    // Act
    act(() => app.addressBar.setUrl("/playground/japanese/kana#lesson"));

    // Assert
    expect(app.browser.scrollY).toBe(888);

    // Act
    act(() =>
      app.addressBar.setUrl("/playground/japanese/kana#missing", "replace"),
    );

    // Assert
    expect(app.browser.scrollY).toBe(0);
    expect(app.browser.history.scrollRestoration).toBe("manual");

    // Act
    app.client.unmount();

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
    await runWithReactDom((client) => {
      client.render(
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
      act(() => {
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
    runtime: ReturnType<typeof createRuntimeFake>;
    addressBar: AddressBar;
    services: ReturnType<typeof createAppServices>;
    router: ReturnType<typeof createTestRouter>;
    client: ReactDomTestClient;
  }) => void,
): Promise<void> {
  const browser = createWindowFake(path);
  const runtime = createRuntimeFake();
  const services = createAppServices(browser, runtime);
  const router = createTestRouter();

  try {
    await runWithReactDom((client) => {
      browser.document.getElementById = (id) =>
        client.container.ownerDocument.getElementById(id)
          ? { scrollIntoView: () => browser.scrollTo(0, 888) }
          : null;
      client.render(
        <StrictMode>
          <ServiceProvider services={services}>
            <AppRouter router={router} />
          </ServiceProvider>
        </StrictMode>,
      );
      run({
        browser,
        runtime,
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
      },
    },
  });

  return router;
}
