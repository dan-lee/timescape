import { fireEvent } from "@testing-library/dom";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type DateType, type Options, TimescapeManager } from "../src";
import { daysInMonth, format, get } from "../src/date";

const types = [
  "years",
  "months",
  "days",
  "hours",
  "minutes",
  "seconds",
  "milliseconds",
  "am/pm",
] as const satisfies DateType[];

const fields = (date: Date) =>
  Object.fromEntries(
    types.filter((t) => t !== "am/pm").map((type) => [type, get(date, type)]),
  );

type Action = { type: (typeof types)[number]; key: string };

/** Performs the actions and leaves the last field again. */
const edit = async (
  date: Date | undefined,
  actions: Action[],
  step: number,
  options: Options,
) => {
  const manager = new TimescapeManager(date, options);
  const root = document.createElement("div");
  const outside = document.createElement("button");
  document.body.replaceChildren(root, outside);

  const inputs = types.map((type) => {
    const input = root.appendChild(document.createElement("input"));
    input.step = String(step);
    return { type, input };
  });
  manager.registerRoot(root);
  for (const { type, input } of inputs) manager.registerElement(input, type);

  let emitted = date;
  manager.on("changeDate", (nextDate) => {
    emitted = nextDate;
  });

  for (const { type, key } of actions) {
    const input = inputs.find((i) => i.type === type)?.input;
    if (!input) throw new Error(`No input for ${type}`);

    // Completing a value moves the focus to the next field
    if (document.activeElement !== input) {
      input.focus();
      await leftField();
    }

    if (key === "wheel") fireEvent.wheel(input, { deltaY: 1 });
    else fireEvent.keyDown(input, { key });
  }

  outside.focus();
  await leftField();

  const result = manager.date;
  const displayed = Object.fromEntries(
    inputs.map(({ type, input }) => [type, input.value]),
  );
  manager.remove();
  return { result, displayed, emitted };
};

// Leaving a field is handled in an animation frame, see the stub below
const leftField = () => Promise.resolve();

const dates = fc.oneof(
  fc.date({
    min: new Date(1950, 0, 1),
    max: new Date(2090, 0, 1),
    noInvalidDate: true,
  }),
  fc.constantFrom(
    new Date(0),
    new Date(-1),
    new Date(2024, 1, 29),
    new Date(9999, 11, 31, 23, 59, 59, 999),
    new Date("0001-01-01T00:00:00.000Z"),
  ),
);

const keys = [..."0123456789", "ArrowUp", "ArrowDown", "wheel"];

const optionFlags = fc.record({
  hour12: fc.boolean(),
  snapToStep: fc.boolean(),
  disallowPartial: fc.boolean(),
});

describe("properties", () => {
  beforeEach(() => {
    // Empty fields start from today
    vi.useFakeTimers({ now: new Date(2024, 0, 31, 13, 5), toFake: ["Date"] });
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
      queueMicrotask(callback);
      return 0;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // A failure prints the smallest input that breaks the rule, and a seed and
  // path that can be passed to `fc.assert` to replay it.
  it.each(types)("editing %s keeps all other fields", async (type) => {
    await fc.assert(
      fc.asyncProperty(
        dates,
        fc.array(fc.constantFrom(...keys), { minLength: 1, maxLength: 4 }),
        fc.constantFrom(1, 5, 15, 90),
        optionFlags,
        async (date, pressed, step, options) => {
          const { result } = await edit(
            date,
            pressed.map((key) => ({ type, key })),
            step,
            { ...options, wrapAround: true, wheelControl: true },
          );
          if (!result) throw new Error("The date got lost");

          const expected = fields(date);

          if (type === "am/pm") {
            expected.hours =
              (date.getHours() % 12) + (result.getHours() >= 12 ? 12 : 0);
          } else {
            expected[type] = get(result, type);
          }
          if (type === "months" || type === "years") {
            // The day may not exist in the new month
            expected.days = Math.min(date.getDate(), daysInMonth(result));
          }
          expect(fields(result)).toEqual(expected);

          // Typing an hour doesn't switch between AM and PM
          if (options.hour12 && pressed.every((key) => /^\d$/.test(key))) {
            expect(result.getHours() >= 12).toBe(date.getHours() >= 12);
          }
        },
      ),
    );
  });

  it("shows and emits the date after any edit", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(dates, { nil: undefined }),
        fc.array(
          fc.record({
            type: fc.constantFrom(...types),
            key: fc.constantFrom(...keys, "a", "p", "Backspace", "Delete"),
          }),
          { minLength: 1, maxLength: 12 },
        ),
        fc.constantFrom(1, 5, 15, 90),
        optionFlags,
        fc.boolean(),
        async (date, actions, step, options, wrapAround) => {
          const { result, displayed, emitted } = await edit(
            date,
            actions,
            step,
            { ...options, wrapAround, wheelControl: true },
          );

          expect(emitted).toEqual(result);

          if (!result) {
            // Only missing as long as there is something left to fill out
            expect(Object.values(displayed)).toContain("");
            return;
          }

          expect(result.getTime()).not.toBeNaN();
          expect(displayed).toEqual(
            Object.fromEntries(
              types.map((type) => [type, format(result, type, options.hour12)]),
            ),
          );
        },
      ),
      { numRuns: 300 },
    );
  });
});
