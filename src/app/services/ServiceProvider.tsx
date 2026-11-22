import { createContext, useContext, type PropsWithChildren } from "react";
import { ServiceRegistry, type ServiceKey } from "./ServiceRegistry";

const ServicesContext = createContext<ServiceRegistry | null>(null);

export function ServiceProvider(
  props: PropsWithChildren<{ services: ServiceRegistry }>,
) {
  const parent = useContext(ServicesContext);
  if (parent) throw new Error("ServiceProvider cannot be nested");

  return (
    <ServicesContext.Provider value={props.services}>
      {props.children}
    </ServicesContext.Provider>
  );
}

export function useService<T extends object>(key: ServiceKey<T>): T {
  const services = useContext(ServicesContext);
  if (!services)
    throw new Error(`useService(${key.name}) requires a ServiceProvider`);

  return services.get(key);
}
