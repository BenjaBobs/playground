import type { ReactNode } from "react";
import { createRouter } from "./system/createRouter";
import { NavigationLayout } from "./system/NavigationLayout";
import { Redirect } from "./system/Redirect";
import { japaneseRoutes } from "../japanese/japanese-routes";
import version from "../version.txt?raw";

export const appRouter = createRouter({
  _layout: (outlet: ReactNode): ReactNode => (
    <NavigationLayout menuRoot={appRouter.playground}>
      {outlet}
    </NavigationLayout>
  ),
  _index: (): ReactNode => (
    <Redirect to={appRouter.playground.home._createLink()} />
  ),
  _notFound: () => <NotFound />,
  playground: {
    _index: (): ReactNode => (
      <Redirect to={appRouter.playground.home._createLink()} />
    ),
    _notFound: () => <NotFound />,
    home: { _meta: { label: "Home" }, _render: () => <Home /> },
    japanese: japaneseRoutes,
  },
});

function Home() {
  return (
    <div>
      <span>
        Welcome to home!
        <br />
        Version: {version}
      </span>
    </div>
  );
}

function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>Choose a page from the navigation menu.</p>
    </section>
  );
}
