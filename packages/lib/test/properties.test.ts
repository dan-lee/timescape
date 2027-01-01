import { fireEvent } from "@testing-library/dom";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type DateType, type Options, TimescapeManager } from "../src";
import { daysInMonth, get } from "../src/date";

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

/** Edits a single field and leaves it again. */
const edit = async (
  date: Date,
  type: DateType,
  actions: string[],
  step: number,
  options: Options,
) => {
  const manager = new TimescapeManager(date, options);
  const root = document.createElement("div");
  const outside = document.createElement("button");
  document.body.replaceChildren(root, outside);

  const inputs = new Map(
    types.map((t) => [t, root.appendChild(document.createElement("input"))]),
  );
  manager.registerRoot(root);
  inputs.forEach((element, t) => {
    manager.registerElement(element, t);
  });

  const input = inputs.get(type as (typeof types)[number]);
  if (!input) throw new Error(`No input for ${type}`);
  input.step = String(step);

  for (const action of actions) {
    // Completing a value moves the focus to the next field
    if (document.activeElement !== input) input.focus();

    if (action === "wheel") fireEvent.wheel(input, { deltaY: 1 });
    else fireEvent.keyDown(input, { key: action });
  }

  outside.focus();
  // Leaving a field is handled in an animation frame, see below
  await Promise.resolve();

  const result = manager.date;
  manager.remove();
  return result;
};

describe("properties", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
      queueMicrotask(callback);
      return 0;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // A failure prints the smallest input that breaks the rule, and a seed and
  // path that can be passed to `fc.assert` to replay it.
  it.each(types)("editing %s keeps all other fields", async (type) => {
    await fc.assert(
      fc.asyncProperty(
        fc.date({
          min: new Date(1950, 0, 1),
          max: new Date(2090, 0, 1),
          noInvalidDate: true,
        }),
        fc.array(
          fc.constantFrom(..."0123456789", "ArrowUp", "ArrowDown", "wheel"),
          { minLength: 1, maxLength: 4 },
        ),
        fc.constantFrom(1, 5, 15, 90),
        fc.record({
          hour12: fc.boolean(),
          snapToStep: fc.boolean(),
          disallowPartial: fc.boolean(),
        }),
        async (date, actions, step, options) => {
          const result = await edit(date, type, actions, step, {
            ...options,
            wrapAround: true,
            wheelControl: true,
          });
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
          if (options.hour12 && actions.every((a) => /^\d$/.test(a))) {
            expect(result.getHours() >= 12).toBe(date.getHours() >= 12);
          }
        },
      ),
    );
  });
});
