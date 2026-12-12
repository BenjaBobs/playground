import type { ReactNode } from "react";
import { createRouter } from "../navigation/system/createRouter";
import { Redirect } from "../navigation/system/Redirect";
import { Button } from "../common/input/button/Button";
import { dropdown } from "../common/input/button/behaviors";
import { JapaneseSettingsCard } from "./JapaneseSettingsCard";
import { KanaTablePage } from "./kana-table/KanaTable";
import { SystemsOverview } from "./systems/SystemsOverview";
import { AdjectivesOverview } from "./systems/adjectives/AdjectivesOverview";
import { VerbsOverview } from "./systems/verbs/VerbsOverview";
import { VerbPresentForm } from "./systems/verbs/forms/VerbPresentForm";
import { VerbTeForm } from "./systems/verbs/forms/VerbTeForm";
import { KanaTyper } from "./exercises/kana-typer/KanaTyper";
import "./japanese-style.css";

export const japaneseRoutes = createRouter(
  {
    _meta: {
      label: "Japanese",
      extra: (
        <Button
          aria-label="Japanese settings"
          behaviors={[dropdown(<JapaneseSettingsCard />)]}
        >
          <span aria-hidden="true">&#128736;</span>
        </Button>
      ),
    },
    _index: (): ReactNode => (
      <Redirect to={japaneseRoutes.kana._createLink()} />
    ),
    kana: {
      _meta: { label: "Kana table" },
      _render: () => <KanaTablePage />,
    },
    systems: {
      _meta: { label: "Systems" },
      _render: () => <SystemsOverview />,
      adjectives: {
        _meta: { label: "Adjectives" },
        _render: () => <AdjectivesOverview />,
      },
      verbs: {
        _meta: { label: "Verbs" },
        _render: () => <VerbsOverview />,
        presentForm: {
          _meta: { label: "Present form" },
          _render: () => <VerbPresentForm />,
        },
        teForm: {
          _meta: { label: "Te form" },
          _render: () => <VerbTeForm />,
        },
      },
    },
    exercises: {
      _meta: { label: "Exercises" },
      _index: (): ReactNode => (
        <Redirect to={japaneseRoutes.exercises.kanaTyper._createLink()} />
      ),
      kanaTyper: {
        _meta: { label: "Kana Typer" },
        _render: () => <KanaTyper />,
      },
    },
  },
  "/playground/japanese",
);
