import { expect, test } from "bun:test";
import { StrictMode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NotifyingClass } from "./NotifyingClass";
import { useNotifyRerender } from "./useNotifyRerender";

test("server renders independent notifiers without installing browser globals", () => {
  // Arrange
  const first = new Message("first");
  const second = new Message("second");

  // Act
  const markup = renderToStaticMarkup(
    <StrictMode>
      <ReadMessage message={first} shouldSelectText />
      <ReadMessage message={second} />
    </StrictMode>,
  );

  // Assert
  expect(markup).toBe("<span>first</span><span>second</span>");
  expect(typeof window).toBe("undefined");
  expect(typeof document).toBe("undefined");
});

function ReadMessage(props: { message: Message; shouldSelectText?: boolean }) {
  useNotifyRerender(
    props.message,
    props.shouldSelectText ? (message) => [message.text] : undefined,
  );

  return <span>{props.message.text}</span>;
}

class Message extends NotifyingClass {
  constructor(public text: string) {
    super();
  }
}

// Checked without calling hooks outside React.
function checkTypes(message: Message) {
  useNotifyRerender(message, (state) => {
    const text: string = state.text;
    // @ts-expect-error The selector retains the concrete notifier's field types.
    const wrong: number = state.text;
    void wrong;

    return [text];
  });
}
void checkTypes;
