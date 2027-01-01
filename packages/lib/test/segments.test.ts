import { describe, expect, test } from "vitest";
import {
  isCompleteDigit,
  parseTyped,
  snapOffset,
  toHours24,
  wrapValue,
} from "../src/segments";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const twoDigits = range(0, 99).map((n) => String(n).padStart(2, "0"));

describe("segments", () => {
  test("wrapValue stays in range and is undone by the opposite step", () => {
    for (const size of [12, 24, 28, 31, 60]) {
      for (const value of range(0, size - 1)) {
        for (const step of range(-130, 130)) {
          const wrapped = wrapValue(value, step, size);

          if (wrapped < 0 || wrapped >= size) {
            expect.fail(`${value} + ${step} of ${size} is ${wrapped}`);
          }
          if (wrapValue(wrapped, -step, size) !== value) {
            expect.fail(`${value} + ${step} of ${size} can't be undone`);
          }
        }
      }
    }
  });

  test("snapOffset moves to the closest multiple in the direction", () => {
    for (const step of range(1, 60)) {
      for (const value of range(0, 120)) {
        const up = snapOffset(value, step, "up");
        const down = snapOffset(value, step, "down");

        if (up <= 0 || up > step || (value + up) % step !== 0) {
          expect.fail(`${value} up by ${step} moves ${up}`);
        }
        if (down >= 0 || down < -step || (value + down) % step !== 0) {
          expect.fail(`${value} down by ${step} moves ${down}`);
        }
      }
    }
  });

  test.each([
    ["days", 1, 31, undefined],
    ["months", 1, 12, undefined],
    ["hours", 0, 23, false],
    ["hours", 0, 12, true],
    ["minutes", 0, 59, undefined],
    ["seconds", 0, 59, undefined],
  ] as const)("parseTyped keeps %s within %i-%i", (type, min, max, hour12) => {
    for (const typed of twoDigits) {
      const value = parseTyped(type, typed, hour12);

      expect(value).toBeGreaterThanOrEqual(min);
      expect(value).toBeLessThanOrEqual(max);

      // Valid input must be taken as is
      const number = Number(typed);
      if (number >= min && number <= max) expect(value).toBe(number);
    }
  });

  test("toHours24 stays within AM or PM", () => {
    expect(range(1, 12).map((hours) => toHours24(hours, false))).toEqual([
      ...range(1, 11),
      0,
    ]);
    expect(range(1, 12).map((hours) => toHours24(hours, true))).toEqual([
      ...range(13, 23),
      12,
    ]);
  });

  test("parseTyped handles out of range hours", () => {
    expect(parseTyped("hours", "24")).toBe(0);
    expect(parseTyped("hours", "25")).toBe(5);
    expect(parseTyped("hours", "13", true)).toBe(3);
  });

  test.each([
    ["days", 31, undefined],
    ["months", 12, undefined],
    ["hours", 23, false],
    ["hours", 12, true],
    ["minutes", 59, undefined],
    ["seconds", 59, undefined],
  ] as const)(
    "isCompleteDigit for %s up to %i only if no second digit fits",
    (type, max, hour12) => {
      for (const digit of range(0, 9)) {
        expect(isCompleteDigit(type, digit, hour12)).toBe(digit * 10 > max);
      }
    },
  );
});
