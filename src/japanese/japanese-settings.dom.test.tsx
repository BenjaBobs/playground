import { expect, test } from "bun:test";
import { createRuntimeFake } from "../app/environment/RuntimeEnvironment.testing";
import { act } from "react";
import { createAppServices } from "../app/createAppServices";
import { createWindowFake } from "../app/environment/WindowLike.testing";
import { ServiceProvider } from "../app/services/ServiceProvider";
import { RouterProvider } from "../navigation/system/active-route";
import { createRouter } from "../navigation/system/createRouter";
import { runWithReactDom } from "../testing/runWithReactDom.testing";
import { JapaneseSettingsCard } from "./JapaneseSettingsCard";
import { JapaneseSettings } from "./japanese-settings";

test("controls and all cached page readers update within their own app scope", async () => {
  // Arrange: page modules still import browser-dependent shared helpers.
  await runWithReactDom(async (client) => {
    const [
      { KanaTablePage },
      { AdjectivesOverview },
      { VerbsOverview },
      { VerbPresentForm },
      { VerbTeForm },
    ] = await Promise.all([
      import("./kana-table/KanaTable"),
      import("./systems/adjectives/AdjectivesOverview"),
      import("./systems/verbs/VerbsOverview"),
      import("./systems/verbs/forms/VerbPresentForm"),
      import("./systems/verbs/forms/VerbTeForm"),
    ]);
    const first = createAppServices(createWindowFake(), createRuntimeFake());
    const second = createAppServices(createWindowFake(), createRuntimeFake());
    const firstSettings = first.get(JapaneseSettings);
    const secondSettings = second.get(JapaneseSettings);
    const sharedPages = (
      <>
        <JapaneseSettingsCard />
        <section data-page="kana">
          <KanaTablePage />
        </section>
        <section data-page="adjectives">
          <AdjectivesOverview />
        </section>
        <section data-page="verbs">
          <VerbsOverview />
        </section>
        <section data-page="present">
          <VerbPresentForm />
        </section>
        <section data-page="te">
          <VerbTeForm />
        </section>
      </>
    );
    const routes = createRouter({ _render: () => sharedPages });
    const sharedRoute = <RouterProvider router={routes} path="/" />;

    try {
      // Act: both providers receive the exact same route and page elements.
      client.render(
        <>
          <div data-scope="first">
            <ServiceProvider services={first}>{sharedRoute}</ServiceProvider>
          </div>
          <div data-scope="second">
            <ServiceProvider services={second}>{sharedRoute}</ServiceProvider>
          </div>
        </>,
      );
      const firstScope = client.container.querySelector(
        '[data-scope="first"]',
      )!;
      const secondScope = client.container.querySelector(
        '[data-scope="second"]',
      )!;
      const originalSecondMarkup = secondScope.innerHTML;

      // Assert
      for (const label of [
        "Japanese",
        "Hiragana",
        "Katakana",
        "Romaji",
        "Casual",
        "Keigo",
      ])
        expect(isChecked(firstScope, label)).toBe(true);

      expect(getKanaTable(firstScope).classList.contains("no-hiragana")).toBe(
        false,
      );
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toContain(
        "たかい",
      );
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toContain(
        "食べる",
      );
      expect(getCell(firstScope, "present", 0, 1, 3).textContent).toContain(
        "たべる",
      );
      expect(getCell(firstScope, "te", 0, 1, 2).textContent).toContain(
        "たべる",
      );

      // Act
      togglePreference(firstScope, "Hiragana");

      // Assert
      expect(firstSettings.hiragana).toBe(false);
      expect(isChecked(firstScope, "Hiragana")).toBe(false);
      expect(getKanaTable(firstScope).classList.contains("no-hiragana")).toBe(
        true,
      );
      expect(
        getCell(firstScope, "adjectives", 2, 1, 1).textContent,
      ).not.toContain("たかい");
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toContain(
        "takai",
      );
      expect(getCell(firstScope, "te", 0, 1, 2).textContent).not.toContain(
        "たべる",
      );
      expect(getCell(firstScope, "te", 0, 1, 2).textContent).toContain(
        "taberu",
      );

      // Act
      togglePreference(firstScope, "Japanese");

      // Assert
      expect(firstSettings.japanese).toBe(false);
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).not.toContain(
        "食べる",
      );
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toContain(
        "taberu",
      );
      expect(getCell(firstScope, "present", 0, 1, 3).textContent).not.toContain(
        "たべる",
      );
      expect(getCell(firstScope, "present", 0, 1, 3).textContent).toContain(
        "taberu",
      );

      // Act
      togglePreference(firstScope, "Katakana");
      togglePreference(firstScope, "Romaji");

      // Assert
      expect(firstSettings.katakana).toBe(false);
      expect(firstSettings.romaji).toBe(false);
      expect(getKanaTable(firstScope).classList.contains("no-katakana")).toBe(
        true,
      );
      expect(getKanaTable(firstScope).classList.contains("no-romaji")).toBe(
        true,
      );
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toBe("");
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toBe("");
      expect(getCell(firstScope, "present", 0, 1, 3).textContent).toBe("");
      expect(getCell(firstScope, "te", 0, 1, 2).textContent).toBe("");

      // Act: restore scripts to distinguish the casual/keigo controls.
      togglePreference(firstScope, "Hiragana");
      togglePreference(firstScope, "Japanese");
      togglePreference(firstScope, "Romaji");
      togglePreference(firstScope, "Casual");

      // Assert
      expect(firstSettings.casual).toBe(false);
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toContain(
        "たかいです",
      );
      expect(
        getCell(firstScope, "adjectives", 2, 1, 1).querySelectorAll("p"),
      ).toHaveLength(2);
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).not.toContain(
        "食べる",
      );
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toContain(
        "食べます",
      );

      // Act
      togglePreference(firstScope, "Keigo");

      // Assert
      expect(firstSettings.keigo).toBe(false);
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toBe("");
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toBe("");

      // Act: casual content remains independently available without keigo.
      togglePreference(firstScope, "Casual");

      // Assert
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toContain(
        "たかい",
      );
      expect(
        getCell(firstScope, "adjectives", 2, 1, 1).textContent,
      ).not.toContain("です");
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toContain(
        "食べる",
      );
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).not.toContain(
        "食べます",
      );

      expect(secondScope.innerHTML).toBe(originalSecondMarkup);
      expect(secondSettings.hiragana).toBe(true);
      expect(secondSettings.katakana).toBe(true);
      expect(secondSettings.casual).toBe(true);
      expect(secondSettings.keigo).toBe(true);

      // Act: a service change also reaches the cached controls and pages directly.
      act(() => {
        secondSettings.romaji = false;
      });

      // Assert
      expect(isChecked(secondScope, "Romaji")).toBe(false);
      expect(getKanaTable(secondScope).classList.contains("no-romaji")).toBe(
        true,
      );
      expect(getCell(secondScope, "te", 0, 1, 2).textContent).toContain(
        "たべる",
      );
      expect(getCell(secondScope, "te", 0, 1, 2).textContent).not.toContain(
        "taberu",
      );
      expect(firstSettings.romaji).toBe(true);

      // Act: remounting pages keeps the existing app's preferences.
      client.render(null);
      client.render(
        <ServiceProvider services={first}>{sharedPages}</ServiceProvider>,
      );

      // Assert
      expect(isChecked(client.container, "Katakana")).toBe(false);
      expect(isChecked(client.container, "Casual")).toBe(true);
      expect(isChecked(client.container, "Keigo")).toBe(false);
      expect(
        getKanaTable(client.container).classList.contains("no-katakana"),
      ).toBe(true);
    } finally {
      client.unmount();
      first.dispose();
      second.dispose();
    }
  });
});

function getCheckbox(scope: Element, label: string): Element {
  const control = [...scope.querySelectorAll(".checkbox-container")].find(
    (element) => element.textContent?.replace(/^X/, "").trim() === label,
  );
  expect(control).toBeDefined();

  return control!;
}

function isChecked(scope: Element, label: string): boolean {
  return (
    getCheckbox(scope, label).querySelector(".checkbox")?.textContent === "X"
  );
}

function togglePreference(scope: Element, label: string): void {
  act(() =>
    getCheckbox(scope, label).dispatchEvent(
      new window.MouseEvent("click", { bubbles: true }),
    ),
  );
}

function getKanaTable(scope: Element): Element {
  const table = scope.querySelector('[data-page="kana"] .kana-table');
  expect(table).not.toBeNull();

  return table!;
}

function getCell(
  scope: Element,
  page: string,
  table: number,
  row: number,
  column: number,
): Element {
  const pageTables = scope.querySelectorAll(`[data-page="${page}"] table`);
  const result =
    pageTables[table]?.querySelectorAll("tbody tr")[row - 1]?.children[column];
  expect(result).toBeDefined();

  return result!;
}
