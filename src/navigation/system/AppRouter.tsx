import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import { useNotifyRerender } from "../../utils/useNotifyRerender";
import { RouterProvider } from "./active-route";
import type { Router } from "./createRouter";

export function AppRouter<TInput extends object>(props: {
  router: Router<"", TInput>;
}) {
  const addressBar = useService(AddressBar);
  useNotifyRerender(addressBar, (state) => [state.path]);

  return <RouterProvider router={props.router} path={addressBar.path} />;
}
