import { fireEvent, waitFor } from "@testing-library/dom";
import { h, render } from "preact";
import { useState } from "preact/hooks";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type DateType, useTimescape } from "../src/integrations/preact";

let container: HTMLDivElement;

beforeEach(() => {
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  render(null, container);
});

const Fields = ({ autoFocus }: { autoFocus: (type: DateType) => object }) => {
  const { getRootProps, getInputProps } = useTimescape({
    defaultDate: new Date("2024-03-15T00:00:00.000Z"),
  });

  return h(
    "div",
    getRootProps(),
    (["days", "months"] satisfies DateType[]).map((type) =>
      h("input", {
        key: type,
        "data-testid": type,
        ...getInputProps(type, autoFocus(type)),
      }),
    ),
  );
};

describe("preact", () => {
  it.each([
    ["autoFocus", { autoFocus: true }],
    ["deprecated autofocus", { autofocus: true }],
  ])("focuses the field with %s on mount", async (_, focusProps) => {
    render(
      h(Fields, {
        autoFocus: (type) => (type === "months" ? focusProps : {}),
      }),
      container,
    );

    const months = container.querySelector('[data-testid="months"]');
    await waitFor(() => expect(document.activeElement).toBe(months));
  });
});

it("keeps the edited day through a controlled blur and callback changes", async () => {
  const values: string[] = [];
  const Parent = ({ listen }: { listen: boolean }) => {
    const [date, setDate] = useState<Date | null>(new Date(2026, 0, 15));
    const { getInputProps } = useTimescape({
      date,
      onInputChange: listen ? setDate : undefined,
      onBlur: () => {
        values.push(container.querySelector("input")?.value ?? "");
      },
    });
    return h("input", getInputProps("days"));
  };
  act(() => {
    render(h(Parent, { listen: true }), container);
  });
  const day = container.querySelector("input");
  if (!day) throw new Error("Missing day input");
  day.focus();
  act(() => {
    fireEvent.keyDown(day, { key: "2" });
  });
  act(() => {
    render(h(Parent, { listen: false }), container);
  });
  expect(day.value).toBe("2");
  act(() => {
    render(h(Parent, { listen: true }), container);
  });
  act(() => day.blur());
  expect(values).toEqual(["02"]);
  expect(day.value).toBe("02");
});
