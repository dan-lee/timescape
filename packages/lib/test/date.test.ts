import { afterEach, describe, expect, test } from "vitest";
import { add, daysInMonth, format, get, set, toggleAmPm } from "../src/date";

describe("date helper", () => {
  test("set days", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "days", 15);
    expect(newDate.toISOString()).toEqual("2021-12-15T21:59:59.000Z");
  });

  test("set months", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "months", 1);
    expect(newDate.toISOString()).toEqual("2021-02-28T21:59:59.000Z");
  });

  test("set years", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "years", 2020);
    expect(newDate.toISOString()).toEqual("2020-12-31T21:59:59.000Z");
  });

  test("set hours", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "hours", 15);
    expect(newDate.toISOString()).toEqual("2021-12-31T15:59:59.000Z");
  });

  test("set minutes", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "minutes", 30);
    expect(newDate.toISOString()).toEqual("2021-12-31T21:30:59.000Z");
  });

  test("set seconds", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "seconds", 30);
    expect(newDate.toISOString()).toEqual("2021-12-31T21:59:30.000Z");
  });

  test("set AM/PM", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = set(date, "am/pm", 9);
    expect(newDate.toISOString()).toEqual("2021-12-31T09:59:59.000Z");
  });

  test("daysInMonth", () => {
    const date1 = new Date(2021, 0); // January
    expect(daysInMonth(date1)).toEqual(31);

    const date2 = new Date(2021, 1); // February
    expect(daysInMonth(date2)).toEqual(28);

    const date3 = new Date(2020, 1); // February in a leap year
    expect(daysInMonth(date3)).toEqual(29);

    const date4 = new Date(2021, 3); // April
    expect(daysInMonth(date4)).toEqual(30);
  });

  test("add days", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = add(date, "days", 2);
    expect(newDate.toISOString()).toEqual("2022-01-02T21:59:59.000Z");
  });

  test("add months", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = add(date, "months", 2);
    expect(newDate.toISOString()).toEqual("2022-02-28T21:59:59.000Z");
  });

  test("add years", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = add(date, "years", 2);
    expect(newDate.toISOString()).toEqual("2023-12-31T21:59:59.000Z");
  });

  test("add hours", () => {
    const date = new Date("2021-12-31T22:59:59.000Z");
    const newDate = add(date, "hours", 2);
    expect(newDate.toISOString()).toEqual("2022-01-01T00:59:59.000Z");
  });

  test("add minutes", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = add(date, "minutes", 2);
    expect(newDate.toISOString()).toEqual("2021-12-31T22:01:59.000Z");
  });

  test("add seconds", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    const newDate = add(date, "seconds", 2);
    expect(newDate.toISOString()).toEqual("2021-12-31T22:00:01.000Z");
  });

  test("subtract days at month start", () => {
    const date = new Date("2021-03-01T00:00:00.000Z");
    const newDate = add(date, "days", -1);
    expect(newDate.toISOString()).toEqual("2021-02-28T00:00:00.000Z");
  });

  test("subtract months at year start", () => {
    const date = new Date("2021-01-15T00:00:00.000Z");
    const newDate = add(date, "months", -1);
    expect(newDate.toISOString()).toEqual("2020-12-15T00:00:00.000Z");
  });

  test("subtract days across leap year", () => {
    const date = new Date("2020-03-01T00:00:00.000Z");
    const newDate = add(date, "days", -1);
    expect(newDate.toISOString()).toEqual("2020-02-29T00:00:00.000Z");
  });

  test("subtract years on leap year", () => {
    const date = new Date("2024-02-29T00:00:00.000Z");
    const newDate = add(date, "years", -1);
    expect(newDate.toISOString()).toEqual("2023-02-28T00:00:00.000Z");
  });

  test("subtract years on non-leap year", () => {
    const date = new Date("2023-02-28T00:00:00.000Z");
    const newDate = add(date, "years", -1);
    expect(newDate.toISOString()).toEqual("2022-02-28T00:00:00.000Z");
  });

  test("set non-leap year on leap day clamps to Feb 28", () => {
    const date = new Date(2024, 1, 29);
    const newDate = set(date, "years", 2023);
    expect(newDate.getFullYear()).toEqual(2023);
    expect(newDate.getMonth()).toEqual(1);
    expect(newDate.getDate()).toEqual(28);
  });

  test("set leap year on leap day keeps Feb 29", () => {
    const date = new Date(2024, 1, 29);
    const newDate = set(date, "years", 2028);
    expect(newDate.getMonth()).toEqual(1);
    expect(newDate.getDate()).toEqual(29);
  });

  test("set two-digit year on leap day", () => {
    const date = new Date(2024, 1, 29);
    expect(set(date, "years", 23).getDate()).toEqual(28);
    // year 0 is a leap year (unlike 1900, which `new Date(0, …)` maps to)
    expect(set(date, "years", 0).getDate()).toEqual(29);
  });

  test("daysInMonth handles years 0-99", () => {
    const date = new Date(2024, 1, 1);
    date.setFullYear(0);
    expect(daysInMonth(date)).toEqual(29);
    date.setFullYear(1);
    expect(daysInMonth(date)).toEqual(28);
  });

  test("set month on year 0 uses that year's month length", () => {
    const date = new Date(2024, 0, 31);
    date.setFullYear(0);
    expect(set(date, "months", 1).getDate()).toEqual(29);
  });

  test("get", () => {
    const date = new Date("2021-12-31T21:59:59.000Z");
    expect(get(date, "days")).toEqual(31);
    expect(get(date, "months")).toEqual(11);
    expect(get(date, "years")).toEqual(2021);
    expect(get(date, "hours")).toEqual(21);
    expect(get(date, "minutes")).toEqual(59);
    expect(get(date, "seconds")).toEqual(59);
    expect(get(date, "am/pm")).toEqual(21);
  });

  test("format", () => {
    let date = new Date("2021-09-01T09:09:09.000Z");

    expect([
      format(date, "years"),
      format(date, "months"),
      format(date, "days"),
      format(date, "hours"),
      format(date, "minutes"),
      format(date, "seconds"),
      format(date, "am/pm"),
    ]).toEqual(["2021", "09", "01", "09", "09", "09", "AM"]);

    expect([
      format(date, "years", undefined, "numeric"),
      format(date, "months", undefined, "numeric"),
      format(date, "days", undefined, "numeric"),
      format(date, "hours", undefined, "numeric"),
      format(date, "minutes", undefined, "numeric"),
      format(date, "seconds", undefined, "numeric"),
      format(date, "am/pm", undefined, "numeric"),
    ]).toEqual(["2021", "9", "1", "9", "09", "09", "AM"]);

    expect([format(date, "hours", true), format(date, "am/pm", true)]).toEqual([
      "09",
      "AM",
    ]);

    date = new Date("2021-09-01T00:09:09.000Z");

    expect([format(date, "hours", true), format(date, "am/pm", true)]).toEqual([
      "12",
      "AM",
    ]);

    date = new Date("2021-09-01T23:09:09.000Z");

    expect([format(date, "hours", true), format(date, "am/pm", true)]).toEqual([
      "11",
      "PM",
    ]);
  });
});

describe("toggleAmPm", () => {
  test("should toggle from AM to PM", () => {
    const date = new Date("2024-08-19T00:30:00");
    date.setHours(8);

    expect(toggleAmPm(date).getHours()).toBe(20);
  });

  test("should toggle from PM to AM", () => {
    const date = new Date("2024-08-19T00:45:00");
    date.setHours(15);

    expect(toggleAmPm(date).getHours()).toBe(3);
  });

  test("should force to AM if currently PM", () => {
    const date = new Date("2024-08-19T00:00:00");
    date.setHours(18);

    expect(toggleAmPm(date, "am").getHours()).toBe(6);
  });

  test("should not change if already AM and forced to AM", () => {
    const date = new Date("2024-08-19T00:15:00");
    date.setHours(9);

    expect(toggleAmPm(date, "am").getHours()).toBe(9);
  });

  test("should force to PM if currently AM", () => {
    const date = new Date("2024-08-19T00:00:00");
    date.setHours(4);

    expect(toggleAmPm(date, "pm").getHours()).toBe(16);
  });

  test("should not change if already PM and forced to PM", () => {
    const date = new Date("2024-08-19T00:30:00");
    date.setHours(14);

    expect(toggleAmPm(date, "pm").getHours()).toBe(14);
  });
});

describe("days skipped by the time zone", () => {
  const originalTimeZone = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalTimeZone;
  });

  // Kiritimati moved across the date line and had no Dec 31, 1994
  test("do not shorten the month", () => {
    process.env.TZ = "Pacific/Kiritimati";
    expect(new Date(1994, 11, 31).getDate()).toBe(1);

    // The last day that exists
    expect(daysInMonth(new Date(1994, 11, 10))).toBe(30);

    const parts = (date: Date) => [
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    ];
    expect(parts(set(new Date(1994, 10, 10), "months", 11))).toEqual([
      1994, 11, 10,
    ]);
    expect(parts(set(new Date(1994, 9, 31), "months", 11))).toEqual([
      1994, 11, 30,
    ]);
    expect(parts(add(new Date(1994, 9, 31), "months", 2))).toEqual([
      1994, 11, 30,
    ]);
    expect(parts(set(new Date(1993, 11, 31), "years", 1994))).toEqual([
      1994, 11, 30,
    ]);
    expect(parts(add(new Date(1993, 11, 31), "years", 1))).toEqual([
      1994, 11, 30,
    ]);
  });
});
