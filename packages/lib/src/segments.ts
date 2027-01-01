import type { DateType } from "./index";

/** Segments whose value is typed digit by digit. */
type TypedSegment = Exclude<DateType, "am/pm">;

/** Moves a zero-based value by `step`, staying within `0..range - 1`. */
export const wrapValue = (value: number, step: number, range: number) =>
  (((value + step) % range) + range) % range;

/** The offset from `value` to the next multiple of `step` in a direction. */
export const snapOffset = (
  value: number,
  step: number,
  direction: "up" | "down",
) =>
  (direction === "up"
    ? Math.ceil((value + 1) / step)
    : Math.floor((value - 1) / step)) *
    step -
  value;

/** Turns a typed 12-hour value (0-12) into 0-23, staying within AM or PM. */
export const toHours24 = (hours: number, isPM: boolean) =>
  (hours % 12) + (isPM ? 12 : 0);

/** Whether no second digit can follow, e.g. there is no day starting with 4. */
export const isCompleteDigit = (
  type: Exclude<TypedSegment, "years" | "milliseconds">,
  digit: number,
  hour12?: boolean,
) => {
  switch (type) {
    case "days":
      return digit > 3;
    case "months":
      return digit > 1;
    case "hours":
      return digit > (hour12 ? 1 : 2);
    case "minutes":
    case "seconds":
      return digit > 5;
  }
};

/**
 * Turns the typed digits into the value shown in the segment, so months are
 * 1-based and hours are not yet adjusted to AM/PM.
 */
export const parseTyped = (
  type: TypedSegment,
  typed: string,
  hour12?: boolean,
) => {
  const value = Number(typed);

  switch (type) {
    case "days":
      return Math.max(1, Math.min(value, 31));
    case "months":
      return Math.max(1, Math.min(value, 12));
    case "hours":
      // 24:00 is midnight, but must not move on to the next day
      if (!hour12 && value === 24) return 0;
      // Out of range, so start over with the last digit
      return value > (hour12 ? 12 : 23) ? value % 10 : value;
    case "minutes":
    case "seconds":
      return Math.min(value, 59);
    case "years":
    case "milliseconds":
      return value;
  }
};
