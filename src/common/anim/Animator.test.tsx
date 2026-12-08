import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RuntimeEnvironment } from "@src/app/environment/RuntimeEnvironment";
import { createRuntimeFake } from "@src/app/environment/RuntimeEnvironment.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { Anim, Animator } from "./Animator";

test("imports and renders an animation scope without browser globals or polling", () => {
  // Arrange
  const runtime = createRuntimeFake();
  const services = new ServiceRegistry().register(RuntimeEnvironment, runtime);
  let setupCount = 0;

  try {
    // Act
    const markup = renderToStaticMarkup(
      <ServiceProvider services={services}>
        <Animator>
          <Anim
            setup={() => {
              setupCount++;

              return [];
            }}
          >
            Content
          </Anim>
        </Animator>
      </ServiceProvider>,
    );

    // Assert
    expect(typeof window).toBe("undefined");
    expect(markup).toContain("Content");
    expect(setupCount).toBe(0);
    expect(runtime.pendingTimerCount).toBe(0);
    services.assertAllUsed();
  } finally {
    services.dispose();
  }
});

test("rejects an Anim without its own Animator instead of sharing default state", () => {
  // Arrange
  const tree = <Anim setup={() => []}>Content</Anim>;

  // Act & Assert
  expect(() => renderToStaticMarkup(tree)).toThrow("Anim requires an Animator");
});
