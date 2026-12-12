import "@src/utils/extensions";
import "@src/program.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { createAppServices } from "@src/app/createAppServices";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { appRouter } from "@src/navigation/app-routes";
import { AppRouter } from "@src/navigation/system/AppRouter";
import { MediaQueries } from "@src/common/responsive/MediaQueries";
import { LayoutViewport } from "@src/common/responsive/LayoutViewport";

const rootElement =
  document.getElementById("root") ??
  document.body.appendChild(document.createElement("div"));
rootElement.id = "root";

const services = createAppServices(window, {
  storage: {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
    removeItem: (key) => window.localStorage.removeItem(key),
  },
  nowMs: () => Date.now(),
  random: () => Math.random(),
  createId: () => window.crypto.randomUUID(),
  repeat: (callback, period) => {
    const handle = setInterval(callback, period);

    return () => clearInterval(handle);
  },
});
const layoutViewport = new LayoutViewport(
  services.get(MediaQueries),
  document.body.classList,
);
layoutViewport.initialize();

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ServiceProvider services={services}>
      <AppRouter router={appRouter} />
    </ServiceProvider>
  </React.StrictMode>,
);

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    try {
      root.unmount();
    } finally {
      layoutViewport.dispose();
      services.dispose();
    }
  });
