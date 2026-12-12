import { expect, test } from "bun:test";
import { createRuntimeFake } from "../app/environment/RuntimeEnvironment.testing";
import { createAppServices } from "../app/createAppServices";
import { createWindowFake } from "../app/environment/WindowLike.testing";
import { ServiceProvider } from "../app/services/ServiceProvider";
import { RouterProvider } from "../navigation/system/active-route";
import { createRouter } from "../navigation/system/createRouter";
import { withTestClient } from "../testing/runWithReactDom.testing";
import { JapaneseSettingsCard } from "./JapaneseSettingsCard";
import { JapaneseSettings } from "./japanese-settings";
import { KanaTablePage } from "./kana-table/KanaTable";
import { AdjectivesOverview } from "./systems/adjectives/AdjectivesOverview";
import { VerbsOverview } from "./systems/verbs/VerbsOverview";
import { VerbPresentForm } from "./systems/verbs/forms/VerbPresentForm";
import { VerbTeForm } from "./systems/verbs/forms/VerbTeForm";

test(
  "controls and all cached page readers update within their own app scope",
  withTestClient(async (client) => {
    // Arrange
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
      await client.render(
        <>
          <div data-scope="first">
            <ServiceProvider services={first}>{sharedRoute}</ServiceProvider>
          </div>
          <div data-scope="second">
            <ServiceProvider services={second}>{sharedRoute}</ServiceProvider>
          </div>
        </>,
      );
      const firstApp = client.within({ css: '[data-scope="first"]' });
      const secondApp = client.within({ css: '[data-scope="second"]' });
      const firstScope = firstApp.getElement();
      const secondScope = secondApp.getElement();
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
        expect(firstApp.isChecked({ role: "checkbox", name: label })).toBe(
          true,
        );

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
      await firstApp.click({ role: "checkbox", name: "Hiragana" });

      // Assert
      expect(firstSettings.hiragana).toBe(false);
      expect(firstApp.isChecked({ role: "checkbox", name: "Hiragana" })).toBe(
        false,
      );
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
      await firstApp.click({ role: "checkbox", name: "Japanese" });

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
      await firstApp.click({ role: "checkbox", name: "Katakana" });
      await firstApp.click({ role: "checkbox", name: "Romaji" });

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
      await firstApp.click({ role: "checkbox", name: "Hiragana" });
      await firstApp.click({ role: "checkbox", name: "Japanese" });
      await firstApp.click({ role: "checkbox", name: "Romaji" });
      await firstApp.click({ role: "checkbox", name: "Casual" });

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
      await firstApp.click({ role: "checkbox", name: "Keigo" });

      // Assert
      expect(firstSettings.keigo).toBe(false);
      expect(getCell(firstScope, "adjectives", 2, 1, 1).textContent).toBe("");
      expect(getCell(firstScope, "verbs", 1, 1, 1).textContent).toBe("");

      // Act: casual content remains independently available without keigo.
      await firstApp.click({ role: "checkbox", name: "Casual" });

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
      await client.update(() => {
        secondSettings.romaji = false;
      });

      // Assert
      expect(secondApp.isChecked({ role: "checkbox", name: "Romaji" })).toBe(
        false,
      );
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
      await client.render(null);
      await client.render(
        <ServiceProvider services={first}>{sharedPages}</ServiceProvider>,
      );

      // Assert
      expect(client.isChecked({ role: "checkbox", name: "Katakana" })).toBe(
        false,
      );
      expect(client.isChecked({ role: "checkbox", name: "Casual" })).toBe(true);
      expect(client.isChecked({ role: "checkbox", name: "Keigo" })).toBe(false);
      expect(
        getKanaTable(client.container).classList.contains("no-katakana"),
      ).toBe(true);
    } finally {
      await client.unmount();
      first.dispose();
      second.dispose();
    }
  }),
);

function getKanaTable(scope: Element): Element {
  const table = scope.querySelector('[data-page="kana"] .kana-table');
  if (!table) throw new Error("Missing kana table");

  return table;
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
  if (!result)
    throw new Error(
      `Missing ${page} cell: table ${table}, row ${row}, column ${column}`,
    );

  return result;
}
