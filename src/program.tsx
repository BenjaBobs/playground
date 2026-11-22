import "@src/utils/extensions/Array";
import "@src/utils/extensions/String";
import "@src/program.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { Beyond } from "react-beyond";
import { observer } from "mobx-react-lite";
import { hoc } from "@react-beyond/hoc";
import { createAppServices } from "@src/app/createAppServices";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { appRouter } from "@src/navigation/app-routes";
import { AppRouter } from "@src/navigation/system/AppRouter";

const rootElement =
  document.getElementById("root") ??
  document.body.appendChild(document.createElement("div"));
rootElement.id = "root";

const services = createAppServices(window);
const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ServiceProvider services={services}>
      <Beyond features={[hoc(observer)]}>
        <AppRouter router={appRouter} />
      </Beyond>
    </ServiceProvider>
  </React.StrictMode>,
);

import.meta.hot?.dispose(() => {
  try {
    root.unmount();
  } finally {
    services.dispose();
  }
});
