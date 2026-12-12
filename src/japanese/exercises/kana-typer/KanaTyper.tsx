import { ContentBox } from "@src/common/context-box/ContextBox";
import { useEffect, useId, useRef, type CSSProperties } from "react";
import { Button } from "@src/common/input/button/Button";
import { dropdown } from "@src/common/input/button/behaviors";
import { CheckBox } from "@src/common/input/checkbox/CheckBox";
import { Flex } from "@src/common/flex/flex";
import { useService } from "@src/app/services/ServiceProvider";
import { useNotifyRerender } from "@src/utils/useNotifyRerender";
import { KanaTyperGame } from "./KanaTyperGame";
import { kanaTables } from "./kana-tables";
import "./KanaTyper.css";

export function KanaTyper() {
  const game = useService(KanaTyperGame);
  useNotifyRerender(game);

  const inputRef = useRef<HTMLInputElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const round = game.state;
  const settings = game.settings;

  useEffect(() => {
    game.reset();

    return () => game.stop();
  }, [game]);

  useEffect(() => {
    if (round.finished) resetRef.current?.focus();
    else inputRef.current?.focus();
  }, [game, round.finished]);

  return (
    <ContentBox>
      <Flex align="center" textAlign="center" gap={12}>
        <Button
          className="clickable kana-settings-trigger"
          aria-label="Exercise settings"
          behaviors={[dropdown(<KanaTyperSettings />)]}
        >
          <span aria-hidden="true">&#128736;</span>
        </Button>
        <h1>Kana typer</h1>
      </Flex>
      <div>
        {!round.timer
          ? "Type to start"
          : `Time left: ${(round.timer.timeLeftMs / 1000).toFixed(2)}`}
      </div>
      <br />
      <div
        className="kanas-to-type"
        style={{ "--hint-delay-ms": settings.hintDelayMs } as CSSProperties}
      >
        {[round.kanasPrev, round.kanas, round.kanasNext].map((row, idx) => (
          <Flex
            key={idx}
            className={{ 0: "prev", 1: "cur", 2: "next" }[idx]}
            justify="space-between"
          >
            <span style={{ opacity: 0, width: 0, height: "2em" }}>|</span>
            {row.map((it) => (
              <Flex
                direction="column"
                align="center"
                textAlign="center"
                key={it.idx}
                className={
                  { true: "correct", false: "incorrect", undefined: "" }[
                    it.correct as any as string
                  ] + (it.idx === round.currentIdx ? " current" : "")
                }
              >
                <span>{it.kana}</span>
                <span
                  style={{
                    fontSize: "0.3em",
                    opacity:
                      it.idx === round.currentIdx || it.correct != null ? 1 : 0,
                  }}
                >
                  {it.idx === round.currentIdx ? (
                    <span>
                      {it.hints.map((hint, hintIdx) => (
                        <span key={hintIdx} className={`hint-${hintIdx}`}>
                          {hint}
                        </span>
                      ))}
                    </span>
                  ) : (
                    it.expected
                  )}
                </span>
              </Flex>
            ))}
          </Flex>
        ))}
      </div>
      <br />
      <input
        ref={inputRef}
        aria-label="Kana answer"
        disabled={round.finished}
        value={round.currentInput}
        onKeyDown={(evt) => {
          if (evt.key === "Enter") game.submit();
        }}
        onInput={(evt) => game.input(evt.currentTarget.value)}
      />
      {round.finished && (
        <>
          <br />
          <button
            ref={resetRef}
            id="kana-typer-reset-button"
            onClick={() => {
              game.reset();
            }}
          >
            Reset
          </button>
          <br />
          <div>
            Correct:{" "}
            {round.allTypedKanas.filter((it) => it.correct === true).length}
          </div>
          <div>
            Incorrect:{" "}
            {round.allTypedKanas.filter((it) => it.correct === false).length}
          </div>
          <div>
            Kana/minute:{" "}
            {(
              (round.allTypedKanas.filter((it) => it.correct != undefined)
                .length /
                settings.timeLimitMs) *
              60_000
            ).toFixed(2)}
          </div>
        </>
      )}
    </ContentBox>
  );
}

function KanaTyperSettings() {
  const game = useService(KanaTyperGame);
  useNotifyRerender(game);

  const settings = game.settings;
  const timeLimitId = useId();
  const hintDelayId = useId();
  const correctDecreaseId = useId();
  const wrongIncreaseId = useId();

  return (
    <Flex
      direction="column"
      bg="white"
      pad={8}
      gap={8}
      border="1px solid black"
      className="kana-settings"
    >
      <CheckBox
        checked={settings.saveInLocalStorage}
        onChange={(val) => {
          game.updateSettings({ saveInLocalStorage: val });
        }}
      >
        Save settings in localStorage
      </CheckBox>
      <h3>Selected Kana</h3>
      <Flex align="center" textAlign="center">
        <label htmlFor={timeLimitId}>Time in seconds</label>
        <input
          id={timeLimitId}
          value={settings.timeLimitMs / 1000}
          onChange={(evt) => {
            game.updateSettings({
              timeLimitMs: parseNumber(evt.currentTarget.value) * 1000,
            });
          }}
        />
      </Flex>
      <Flex align="center" textAlign="center">
        <label htmlFor={hintDelayId}>Hint delay in seconds</label>
        <input
          id={hintDelayId}
          value={settings.hintDelayMs / 1000}
          onChange={(evt) => {
            game.updateSettings({
              hintDelayMs: parseNumber(evt.currentTarget.value) * 1000,
            });
          }}
        />
      </Flex>

      <Flex gap={8}>
        <CheckBox
          checked={settings.dakuten}
          onChange={(val) => {
            game.updateSettings({ dakuten: val });
          }}
        >
          Dakuten
        </CheckBox>
        <CheckBox
          checked={settings.handakuten}
          onChange={(val) => {
            game.updateSettings({ handakuten: val });
          }}
        >
          Handakuten
        </CheckBox>
      </Flex>
      <Flex gap={12} wrap="wrap">
        {Object.entries(kanaTables).map(([script, rows]) => (
          <Flex direction="column" key={script}>
            {Object.entries<readonly string[]>(rows).map(([rowName, kanas]) => (
              <CheckBox
                key={rowName}
                onChange={(isEnabled) => game.setKanaRow(kanas, isEnabled)}
                checked={kanas.every((kana) =>
                  settings.enabledKanas.includes(kana),
                )}
              >
                {kanas.join(", ")}
              </CheckBox>
            ))}
          </Flex>
        ))}
      </Flex>
      <h3>Kana likelyhood</h3>
      <Flex align="center" textAlign="center">
        <label htmlFor={correctDecreaseId}>Correct decrease</label>
        <input
          id={correctDecreaseId}
          value={settings.kanaLikelyhoodCorrectDecrease}
          onChange={(evt) => {
            game.updateSettings({
              kanaLikelyhoodCorrectDecrease: parseNumber(
                evt.currentTarget.value,
              ),
            });
          }}
        />
      </Flex>
      <Flex align="center" textAlign="center">
        <label htmlFor={wrongIncreaseId}>Wrong increase</label>
        <input
          id={wrongIncreaseId}
          value={settings.kanaLikelyhoodWrongIncrease}
          onChange={(evt) => {
            game.updateSettings({
              kanaLikelyhoodWrongIncrease: parseNumber(evt.currentTarget.value),
            });
          }}
        />
      </Flex>

      <button onClick={() => game.resetWeights()}>
        Reset kana kanaLikelyhood
      </button>
    </Flex>
  );
}

function parseNumber(value: string): number {
  const parsed = Number.parseFloat(value);

  return Number.isFinite(parsed) ? parsed : 0;
}
