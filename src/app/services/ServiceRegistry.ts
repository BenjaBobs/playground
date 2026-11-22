export type ServiceKey<T extends object> = abstract new (...args: never[]) => T;

export class ServiceRegistry {
  private readonly registrations = new Map<ServiceKey<object>, Registration>();
  private disposed = false;

  public register<T extends object>(
    key: ServiceKey<T>,
    instance: NoInfer<T>,
    cleanup?: () => void,
  ): this {
    this.assertOpen();
    if (this.registrations.has(key))
      throw new Error(`Service already registered: ${key.name}`);

    this.registrations.set(key, { instance, used: false, cleanup });
    return this;
  }

  public get<T extends object>(key: ServiceKey<T>): T {
    this.assertOpen();

    const registration = this.registrations.get(key);
    if (!registration) throw new Error(`Service not registered: ${key.name}`);

    registration.used = true;
    // register() checks the instance against this exact class key.
    return registration.instance as T;
  }

  public assertAllUsed(): void {
    this.assertOpen();

    const unused = [...this.registrations]
      .filter(([, registration]) => !registration.used)
      .map(([key]) => key.name);
    if (unused.length) throw new Error(`Unused services: ${unused.join(", ")}`);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const registrations = [...this.registrations.values()].reverse();
    this.registrations.clear();

    let failed = false;
    let firstError: unknown;
    for (const registration of registrations) {
      try {
        registration.cleanup?.();
      } catch (error) {
        if (!failed) {
          failed = true;
          firstError = error;
        }
      }
    }

    if (failed) throw firstError;
  }

  private assertOpen(): void {
    if (this.disposed) throw new Error("Service registry is disposed");
  }
}

type Registration = {
  instance: object;
  used: boolean;
  cleanup?: () => void;
};
