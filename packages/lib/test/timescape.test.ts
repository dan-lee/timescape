import {
  fireEvent,
  getByTestId,
  queryByTestId,
  waitFor,
} from "@testing-library/dom";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { type EventTarget, PropertySymbol } from "happy-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type DateType, marry, TimescapeManager } from "../src";

const register = (manager: TimescapeManager, fields: DateType[]) => {
  const container = document.createElement("div");
  container.innerHTML = `
    <div data-testid="root" class="root">${fields
      .map((field) => `<input data-testid="${field}" />`)
      .join("")}</div>
  `;

  manager.registerRoot(getByTestId(container, "root"));
  fields.forEach((type) => {
    manager.registerElement(getByTestId(container, type), type);
  });

  return container;
};

const baseDate = new Date("2021-12-31T23:59:59Z");
let manager: TimescapeManager;
let container: HTMLDivElement;
let user: UserEvent;

beforeEach(() => {
  user = userEvent.setup();
  document.body.innerHTML = "";
  manager = new TimescapeManager(baseDate);

  // yyyy-mm-dd hh:mm:ss am/pm
  container = register(manager, [
    "years",
    "months",
    "days",
    "hours",
    "minutes",
    "seconds",
    "am/pm",
  ] satisfies DateType[]);
});

const getFields = () => {
  // biome-ignore lint/style/noNonNullAssertion: test
  const root = queryByTestId<HTMLDivElement>(container, "root")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const years = queryByTestId<HTMLInputElement>(root, "years")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const months = queryByTestId<HTMLInputElement>(root, "months")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const days = queryByTestId<HTMLInputElement>(root, "days")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const hours = queryByTestId<HTMLInputElement>(root, "hours")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const minutes = queryByTestId<HTMLInputElement>(root, "minutes")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const seconds = queryByTestId<HTMLInputElement>(root, "seconds")!;
  // biome-ignore lint/style/noNonNullAssertion: test
  const ampm = queryByTestId<HTMLInputElement>(root, "am/pm")!;

  return { root, years, months, days, hours, minutes, seconds, ampm };
};

describe("timescape", () => {
  describe("rendering", () => {
    it("should render correctly", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      expect(fields.years).toHaveValue("2021");
      expect(fields.months).toHaveValue("12");
      expect(fields.days).toHaveValue("31");
      expect(fields.hours).toHaveValue("23");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.ampm).toHaveValue("PM");
    });

    it("should render correctly with hour12", () => {
      document.body.appendChild(container);

      manager.hour12 = true;
      const fields = getFields();

      expect(fields.years).toHaveValue("2021");
      expect(fields.months).toHaveValue("12");
      expect(fields.days).toHaveValue("31");
      expect(fields.hours).toHaveValue("11");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.ampm).toHaveValue("PM");
    });

    it("should render correctly with digits", () => {
      document.body.appendChild(container);

      manager.digits = "numeric";
      manager.date = new Date("2021-01-01T01:01:01Z");

      const fields = getFields();

      expect(fields.years).toHaveValue("2021");
      expect(fields.months).toHaveValue("1");
      expect(fields.days).toHaveValue("1");
      expect(fields.hours).toHaveValue("1");
      expect(fields.minutes).toHaveValue("01");
      expect(fields.seconds).toHaveValue("01");
      expect(fields.ampm).toHaveValue("AM");
    });

    it("update when date changes", () => {
      document.body.appendChild(container);

      manager.date = new Date("2021-01-21 11:01:21");
      const fields = getFields();

      expect(fields.years).toHaveValue("2021");
      expect(fields.months).toHaveValue("01");
      expect(fields.days).toHaveValue("21");
      expect(fields.hours).toHaveValue("11");
      expect(fields.minutes).toHaveValue("01");
      expect(fields.seconds).toHaveValue("21");
      expect(fields.ampm).toHaveValue("AM");
    });

    it("update when date changes on an input that started empty", () => {
      document.body.innerHTML = "";
      manager = new TimescapeManager();
      container = register(manager, ["years", "months", "days"]);
      document.body.appendChild(container);

      manager.date = new Date("2021-01-21 11:01:21");

      expect(getByTestId(container, "years")).toHaveValue("2021");
      expect(getByTestId(container, "months")).toHaveValue("01");
      expect(getByTestId(container, "days")).toHaveValue("21");
    });

    it("should render correctly when date is undefined", () => {
      document.body.appendChild(container);

      manager.date = undefined;
      const fields = getFields();

      expect(fields.years).toHaveValue("");
      expect(fields.months).toHaveValue("");
      expect(fields.days).toHaveValue("");
      expect(fields.hours).toHaveValue("");
      expect(fields.minutes).toHaveValue("");
      expect(fields.seconds).toHaveValue("");
      expect(fields.ampm).toHaveValue("");
    });

    it("should focus on click", async () => {
      document.body.appendChild(container);

      const { years } = getFields();
      await user.click(years);

      expect(years).toHaveFocus();
    });

    it("should support autofocus", async () => {
      const container = document.createElement("div");
      container.innerHTML = `
      <div data-testid="root">
        <input data-testid="years" />
      </div>
      `;

      const manager = new TimescapeManager();

      manager.registerRoot(getByTestId(container, "root"));
      manager.registerElement(getByTestId(container, "years"), "years", true);

      document.body.appendChild(container);

      // will only be selected after the next frame
      await waitFor(() => {
        expect(getByTestId(container, "years")).toHaveFocus();
      });
    });

    it("should render placeholders correctly", async () => {
      container = document.createElement("div");
      manager = new TimescapeManager();
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="years" placeholder="YYYY" />
        </div>
      `;
      document.body.appendChild(container);

      const { years } = getFields();

      manager.date = undefined;
      manager.registerRoot(container);
      manager.registerElement(years, "years");

      expect(years).toHaveValue("");
      expect(years).toHaveAttribute("placeholder", "YYYY");
    });

    it("adds a fallback label without replacing consumer labels", () => {
      document.body.innerHTML = "";
      manager = new TimescapeManager();
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="days" />
          <input data-testid="months" aria-label="months" />
          <input data-testid="years" aria-labelledby="year-label" />
        </div>
      `;
      document.body.appendChild(container);

      const { root, days, months, years } = getFields();
      manager.registerRoot(root);
      (["days", "months", "years"] satisfies DateType[]).forEach((type) =>
        manager.registerElement(getByTestId(root, type), type),
      );

      expect(days).toHaveAttribute("aria-label", "days");
      expect(months).toHaveAttribute("aria-label", "months");
      expect(years).not.toHaveAttribute("aria-label");
    });

    it("should cleanup correctly", () => {
      document.body.appendChild(container);

      const fields = getFields();

      const countListeners = (element: HTMLElement) => {
        const { bubbling, capturing } = (element as unknown as EventTarget)[
          PropertySymbol.listeners
        ];

        return [...capturing.values(), ...bubbling.values()].flat().length;
      };

      Object.values(fields).map((field) => {
        expect(countListeners(field)).toBeGreaterThan(0);
      });

      manager.remove();

      Object.values(fields).forEach((field) => {
        expect(countListeners(field)).toBe(0);
      });
    });

    it("should not stack element listeners on resync", () => {
      // Syncing an element reads its value before deciding to write, so the
      // reads caused by one date change count the live sync subscriptions.
      const readsPerDateChange = (resyncs: number) => {
        document.body.innerHTML = "";
        const instance = new TimescapeManager(baseDate);
        const host = register(instance, ["years"]);
        document.body.appendChild(host);

        const descriptor = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        );
        let reads = 0;
        Object.defineProperty(getByTestId(host, "years"), "value", {
          configurable: true,
          get() {
            reads++;
            return descriptor?.get?.call(this);
          },
          set(next) {
            descriptor?.set?.call(this, next);
          },
        });

        for (let i = 0; i < resyncs; i++) instance.resync();

        reads = 0;
        instance.date = new Date("2025-06-01T00:00:00Z");
        return reads;
      };

      expect(readsPerDateChange(5)).toBe(readsPerDateChange(0));
    });
  });

  describe("keyboard navigation", () => {
    it("should focus first element by root", () => {
      document.body.appendChild(container);

      const { root, years } = getFields();

      root.focus();
      expect(years).toHaveFocus();
    });

    it("should cycle through fields by Enter key", async () => {
      document.body.appendChild(container);
      const { years, months, days, hours, minutes, seconds, ampm } =
        getFields();

      years.focus();
      expect(years).toHaveFocus();

      const elements = [
        months,
        days,
        hours,
        minutes,
        seconds,
        ampm,
        // start from beginning
        years,
      ];
      for (const element of elements) {
        await user.keyboard("{Enter}");
        expect(element).toHaveFocus();
      }
    });

    it("should cycle through fields by the Tab key", async () => {
      document.body.appendChild(container);
      const { years, months, days, hours, minutes, seconds, ampm } =
        getFields();

      years.focus();
      expect(years).toHaveFocus();

      const elements = [months, days, hours, minutes, seconds, ampm];
      for (const element of elements) {
        await user.tab();
        expect(element).toHaveFocus();
      }
    });

    it("should cycle through fields by arrow keys", async () => {
      document.body.appendChild(container);
      const { years, months, days, hours, minutes, seconds, ampm } =
        getFields();

      years.focus();
      expect(years).toHaveFocus();

      const elements = [
        months,
        days,
        hours,
        minutes,
        seconds,
        ampm,
        // start from beginning
        years,
      ];
      for (const element of elements) {
        await user.keyboard("{ArrowRight}");
        expect(element).toHaveFocus();
      }
    });

    it("should cycle through fields by Tab key in reverse", async () => {
      document.body.appendChild(container);
      const { years, months, days, hours, minutes, seconds, ampm } =
        getFields();

      ampm.focus();
      expect(ampm).toHaveFocus();

      const orderedElements = [seconds, minutes, hours, days, months, years];
      for (const element of orderedElements) {
        await user.tab({ shift: true });
        expect(element).toHaveFocus();
      }
    });

    it("should cycle through fields by arrow keys in reverse", async () => {
      document.body.appendChild(container);
      const { years, months, days, hours, minutes, seconds, ampm } =
        getFields();

      ampm.focus();
      expect(ampm).toHaveFocus();

      const orderedElements = [
        seconds,
        minutes,
        hours,
        days,
        months,
        years,
        // start from end
        ampm,
      ];
      for (const element of orderedElements) {
        await user.keyboard("{ArrowLeft}");
        expect(element).toHaveFocus();
      }
    });

    it("should cycle correctly when adding/removing fields", async () => {
      container = document.createElement("div");
      manager = new TimescapeManager();
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="months" />
        </div>
      `;
      document.body.appendChild(container);

      const { root, months } = getFields();

      manager.registerRoot(root);
      manager.registerElement(months, "months");

      getFields().months.focus();
      expect(months).toHaveFocus();

      const yearInput = document.createElement("input");
      yearInput.setAttribute("data-testid", "years");

      root.prepend(yearInput);
      manager.registerElement(yearInput, "years");

      await user.keyboard("{ArrowLeft}");
      expect(getFields().years).toHaveFocus();

      const daysInput = document.createElement("input");
      daysInput.setAttribute("data-testid", "days");
      root.appendChild(daysInput);

      manager.registerElement(daysInput, "days");

      await user.keyboard("{ArrowLeft}");

      daysInput.remove();

      getFields().years.focus();
      await user.keyboard("{ArrowLeft}");
      expect(getFields().months).toHaveFocus();
    });

    it("should change values with up/down arrow keys", async () => {
      document.body.appendChild(container);
      const fields = getFields();

      // years
      fields.years.focus();
      await user.keyboard("{ArrowUp}");

      expect(fields.years).toHaveValue("2022");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Sat, 31 Dec 2022 23:59:59 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.years.value).toMatchInlineSnapshot('"2021"');
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );

      // months
      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.months).toHaveValue("01");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Mon, 31 Jan 2022 23:59:59 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.months).toHaveValue("12");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );

      // days
      fields.days.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.days).toHaveValue("01");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Sat, 01 Jan 2022 23:59:59 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.days).toHaveValue("31");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );

      // hours
      fields.hours.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.hours).toHaveValue("00");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Sat, 01 Jan 2022 00:59:59 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.hours).toHaveValue("23");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );

      // minutes
      fields.minutes.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.minutes).toHaveValue("00");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Sat, 01 Jan 2022 00:00:59 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.minutes).toHaveValue("59");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );

      // seconds
      fields.seconds.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("00");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Sat, 01 Jan 2022 00:00:00 GMT"',
      );

      await user.keyboard("{ArrowDown}");
      expect(fields.seconds).toHaveValue("59");
      expect(manager.date?.toUTCString()).toMatchInlineSnapshot(
        '"Fri, 31 Dec 2021 23:59:59 GMT"',
      );
    });

    it("should change values with up/down arrow keys in 12-hour mode", async () => {
      document.body.appendChild(container);
      manager.hour12 = true;

      const fields = getFields();

      expect(fields.ampm).toHaveValue("PM");

      fields.seconds.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.hours).toHaveValue("12");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.seconds).toHaveValue("00");
      expect(fields.ampm).toHaveValue("AM");
    });

    it("should change 12-hour mode period value with `p`/`a` keys", async () => {
      document.body.appendChild(container);
      manager.hour12 = true;

      const fields = getFields();

      expect(fields.ampm).toHaveValue("PM");

      fields.ampm.focus();
      await user.keyboard("a");
      expect(fields.ampm).toHaveValue("AM");

      await user.keyboard("p");
      expect(fields.ampm).toHaveValue("PM");

      await user.keyboard("A");
      expect(fields.ampm).toHaveValue("AM");

      await user.keyboard("P");
      expect(fields.ampm).toHaveValue("PM");
    });
  });

  it("should finish a half typed value before using the wheel", async () => {
    document.body.appendChild(container);
    manager.wheelControl = true;
    manager.date = new Date(2021, 5, 15, 13, 5);

    const { minutes, years } = getFields();

    minutes.focus();
    await user.keyboard("2");
    fireEvent.wheel(minutes, { deltaY: 1 });
    expect(minutes).toHaveValue("03");
    expect(manager.date).toEqual(new Date(2021, 5, 15, 13, 3));

    years.focus();
    await new Promise(requestAnimationFrame);
    expect(manager.date).toEqual(new Date(2021, 5, 15, 13, 3));
  });

  it("should not step past the year 9999", async () => {
    document.body.appendChild(container);
    manager.wheelControl = true;
    manager.date = new Date(9998, 5, 15);

    const { years } = getFields();

    years.step = "5";
    years.focus();
    await user.keyboard("{ArrowUp}");
    expect(years).toHaveValue("9999");

    await user.keyboard("{ArrowUp}");
    fireEvent.wheel(years, { deltaY: 1 });
    expect(years).toHaveValue("9999");

    await user.keyboard("{ArrowDown}");
    expect(years).toHaveValue("9994");
  });

  it("should keep the announced limits up to date", async () => {
    document.body.appendChild(container);
    manager.date = new Date(2024, 0, 10, 9);

    const { days, months, hours } = getFields();
    expect(days).toHaveAttribute("aria-valuemax", "31");

    months.focus();
    await user.keyboard("{ArrowUp}");
    expect(days).toHaveValue("10");
    expect(days).toHaveAttribute("aria-valuemax", "29");

    expect(hours).toHaveAttribute("aria-valuemin", "0");
    expect(hours).toHaveAttribute("aria-valuemax", "23");

    manager.hour12 = true;
    expect(hours).toHaveValue("09");
    expect(hours).toHaveAttribute("aria-valuemin", "1");
    expect(hours).toHaveAttribute("aria-valuemax", "12");
  });

  it.each([
    ["days", "0", "01"],
    ["months", "0", "01"],
    ["years", "20", "0020"],
  ])(
    "should show the committed value when leaving %s after typing %s",
    async (type, keys, expected) => {
      document.body.appendChild(container);
      manager.date = new Date(2021, 0, 1, 13, 5);

      const { root, minutes } = getFields();
      const input = getByTestId(root, type);

      input.focus();
      await user.keyboard(keys);
      minutes.focus();

      await waitFor(() => expect(input).toHaveValue(expected));
    },
  );

  it("reports completion before blur when a typed zero resolves to the same day", async () => {
    document.body.appendChild(container);
    manager.date = new Date(0);
    const { days } = getFields();
    const events: string[] = [];
    manager.on("changeInput", ({ state }) => {
      events.push(state);
    });
    manager.on("changeDate", () => {
      events.push("date");
    });
    manager.on("blur", () => {
      events.push("blur");
    });

    days.focus();
    await user.keyboard("0");
    days.blur();

    await waitFor(() =>
      expect(events).toEqual(["partial", "complete", "blur"]),
    );
    expect(days).toHaveValue("01");
    expect(manager.date).toEqual(new Date(0));
  });

  it("should fill an empty field with the first arrow key when using snapToStep", async () => {
    const manager = new TimescapeManager(undefined, { snapToStep: true });
    const container = register(manager, ["minutes"]);
    document.body.appendChild(container);

    const minutes = getByTestId(container, "minutes");
    minutes.focus();
    await user.keyboard("{ArrowUp}");

    expect(minutes).not.toHaveValue("");
    expect(manager.date?.getTime()).not.toBeNaN();
    expect(manager.date).toBeDefined();
  });

  it.each([0, Date.UTC(2021, 5, 15, 13, 5)])(
    "should keep milliseconds typed while other fields are empty (%i)",
    async (timestamp) => {
      const manager = new TimescapeManager(new Date(timestamp));
      const container = register(manager, ["seconds", "milliseconds"]);
      document.body.appendChild(container);

      getByTestId(container, "seconds").focus();
      await user.keyboard("{Delete}");
      getByTestId(container, "milliseconds").focus();
      await user.keyboard("000");
      getByTestId(container, "milliseconds").focus();
      await user.keyboard("123");
      getByTestId(container, "seconds").focus();
      await user.keyboard("00");

      expect(manager.date).toEqual(new Date(timestamp + 123));
    },
  );

  it("should emit when cleared fields are filled with the same values again", async () => {
    document.body.appendChild(container);
    const onChange = vi.fn();
    manager.on("changeDate", onChange);

    const { minutes, seconds } = getFields();
    minutes.focus();
    await user.keyboard("{Delete}");
    seconds.focus();
    await user.keyboard("{Delete}");
    minutes.focus();
    await user.keyboard("59");
    seconds.focus();
    await user.keyboard("59");

    expect(manager.date).toEqual(baseDate);
    expect(onChange).toHaveBeenLastCalledWith(baseDate);
  });

  it("should treat the Unix epoch as a date", async () => {
    document.body.appendChild(container);
    const epoch = new Date(0);

    expect(new TimescapeManager(epoch).date).toEqual(epoch);

    manager.date = 0;
    expect(manager.date).toEqual(epoch);
    expect(manager.ampm).toBe("am");

    const fields = getFields();
    expect(fields.years).toHaveValue("1970");

    fields.seconds.focus();
    await user.keyboard("{ArrowUp}");
    expect(manager.date).toEqual(new Date(1000));
    await user.keyboard("{ArrowDown}");
    expect(manager.date).toEqual(epoch);

    manager.minDate = new Date(5000);
    expect(manager.date).toEqual(new Date(5000));
  });

  it("should handle wheel events correctly", async () => {
    document.body.appendChild(container);

    manager.wheelControl = true;

    const fields = getFields();

    const initialValue = Number(fields.years.value);
    fields.years.focus();

    for (let i = 0; i < 10; i++) {
      fireEvent.wheel(fields.years, { deltaY: -1 });
    }
    expect(fields.years).toHaveValue(String(initialValue - 10));

    for (let i = 0; i < 10; i++) {
      fireEvent.wheel(fields.years, { deltaY: 1 });
    }
    expect(fields.years).toHaveValue(String(initialValue));
  });

  describe("steps", () => {
    it("should take step into account", async () => {
      container = document.createElement("div");
      manager = new TimescapeManager();
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="minutes" step="15" />
        </div>
      `;
      document.body.appendChild(container);

      const { minutes } = getFields();

      manager.date = new Date("2021-01-01 01:13:43");
      manager.registerRoot(container);
      manager.registerElement(minutes, "minutes");

      minutes.focus();
      await user.keyboard("{ArrowUp}");
      expect(minutes).toHaveValue("28");
    });

    it("should work with snapToStep", async () => {
      container = document.createElement("div");
      manager = new TimescapeManager();
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="hours" step="3" />
          <input data-testid="minutes" step="15" />
          <input data-testid="seconds" step="30" />
        </div>
      `;
      document.body.appendChild(container);

      const { hours, minutes, seconds } = getFields();

      manager.snapToStep = true;
      manager.date = new Date("2021-01-01 01:13:43");
      manager.registerRoot(container);
      manager.registerElement(hours, "hours");
      manager.registerElement(minutes, "minutes");
      manager.registerElement(seconds, "seconds");

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("{ArrowDown}");
      expect(fields.hours).toHaveValue("00");
      await user.keyboard("{ArrowDown}");
      expect(fields.hours).toHaveValue("21");

      fields.minutes.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.minutes).toHaveValue("15");
      await user.keyboard("{ArrowUp}");
      expect(fields.minutes).toHaveValue("30");

      fields.seconds.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("00");
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("30");
    });
  });

  describe("min and max date", () => {
    it("should not allow dates before minDate", async () => {
      document.body.appendChild(container);
      manager.date = new Date("2021-06-06T00:00:00.000Z");
      manager.minDate = new Date("2021-06-06T00:00:00.000Z");

      const fields = getFields();

      fields.seconds.focus();
      await user.keyboard("{ArrowDown}");
      expect(fields.seconds).toHaveValue("00");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.hours).toHaveValue("00");
      expect(fields.days).toHaveValue("06");
      expect(fields.months).toHaveValue("06");
      expect(fields.years).toHaveValue("2021");

      // type in a value
      fields.months.focus();
      await user.keyboard("05");
      expect(fields.days).toHaveFocus();

      expect(fields.seconds).toHaveValue("00");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.hours).toHaveValue("00");
      expect(fields.days).toHaveValue("06");
      expect(fields.months).toHaveValue("06");
      expect(fields.years).toHaveValue("2021");
    });

    it("should not allow dates after maxDate", async () => {
      document.body.appendChild(container);
      manager.date = new Date("2021-06-06T00:00:00.000Z");
      manager.maxDate = new Date("2021-06-06T00:00:00.000Z");

      const fields = getFields();

      fields.seconds.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("00");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.hours).toHaveValue("00");
      expect(fields.days).toHaveValue("06");
      expect(fields.months).toHaveValue("06");
      expect(fields.years).toHaveValue("2021");

      // type in a value
      fields.months.focus();
      await user.keyboard("10");
      expect(fields.days).toHaveFocus();

      expect(fields.seconds).toHaveValue("00");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.hours).toHaveValue("00");
      expect(fields.days).toHaveValue("06");
      expect(fields.months).toHaveValue("06");
      expect(fields.years).toHaveValue("2021");
    });
  });

  describe("wrap around option", () => {
    it("should wrap around seconds", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.seconds.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("00");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.hours).toHaveValue("23");
      expect(fields.days).toHaveValue("31");
      expect(fields.months).toHaveValue("12");
      expect(fields.years).toHaveValue("2021");
    });

    it("should wrap around minutes", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.minutes.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.minutes).toHaveValue("00");
      expect(fields.hours).toHaveValue("23");
      expect(fields.days).toHaveValue("31");
      expect(fields.months).toHaveValue("12");
      expect(fields.years).toHaveValue("2021");
    });

    it("should wrap around hours", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.hours).toHaveValue("00");
      expect(fields.days).toHaveValue("31");
      expect(fields.months).toHaveValue("12");
      expect(fields.years).toHaveValue("2021");
    });

    it("should wrap around days", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.days.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.hours).toHaveValue("23");
      expect(fields.days).toHaveValue("01");
      expect(fields.months).toHaveValue("12");
      expect(fields.years).toHaveValue("2021");
    });

    it("should wrap around months", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.hours).toHaveValue("23");
      expect(fields.days).toHaveValue("31");
      expect(fields.months).toHaveValue("01");
      expect(fields.years).toHaveValue("2021");
    });

    it("should wrap correctly with 12-hour mode", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;
      manager.hour12 = true;

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.seconds).toHaveValue("59");
      expect(fields.minutes).toHaveValue("59");
      expect(fields.hours).toHaveValue("12");
      expect(fields.days).toHaveValue("31");
      expect(fields.months).toHaveValue("12");
      expect(fields.years).toHaveValue("2021");
      expect(fields.ampm).toHaveValue("AM");
    });

    it.each([
      [0, "{ArrowUp}", 1],
      [11, "{ArrowUp}", 12],
      [13, "{ArrowUp}", 14],
      [23, "{ArrowUp}", 0],
      [0, "{ArrowDown}", 23],
      [12, "{ArrowDown}", 11],
      [13, "{ArrowDown}", 12],
    ])(
      "should wrap from hour %i with %s to %i in 12-hour mode",
      async (from, key, to) => {
        document.body.appendChild(container);
        manager.wrapAround = true;
        manager.hour12 = true;
        manager.date = new Date(2021, 11, 31, from, 5);

        getFields().hours.focus();
        await user.keyboard(key);
        expect(manager.date).toEqual(new Date(2021, 11, 31, to, 5));
      },
    );

    it("should not touch other fields if the step exceeds the range", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;
      manager.date = new Date(2021, 11, 31, 13, 5);

      const fields = getFields();

      fields.minutes.step = "90";
      fields.minutes.focus();
      await user.keyboard("{ArrowDown}");
      expect(manager.date).toEqual(new Date(2021, 11, 31, 13, 35));
    });

    it("should not change the year when using the wheel on am/pm", () => {
      document.body.appendChild(container);
      manager.wrapAround = true;
      manager.wheelControl = true;

      fireEvent.wheel(getFields().ampm, { deltaY: 1 });
      expect(manager.date).toEqual(baseDate);
    });

    it("should do nothing for years and ampm", async () => {
      document.body.appendChild(container);
      manager.wrapAround = true;

      const fields = getFields();

      fields.years.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.years).toHaveValue("2022");

      fields.ampm.focus();
      await user.keyboard("{ArrowUp}");
      expect(fields.ampm).toHaveValue("AM");
    });
  });

  describe("manual typing", () => {
    it.each([
      ["days", "0", false, new Date(2021, 5, 1, 13, 5)],
      ["months", "0", false, new Date(2021, 0, 15, 13, 5)],
      ["hours", "1", true, new Date(2021, 5, 15, 13, 5)],
      ["hours", "0", true, new Date(2021, 5, 15, 12, 5)],
    ] as const)(
      "should only change %s when leaving the field after typing %s",
      async (type, key, hour12, expected) => {
        document.body.appendChild(container);
        manager.hour12 = hour12;
        manager.date = new Date(2021, 5, 15, 13, 5);

        const { root, years } = getFields();

        getByTestId(root, type).focus();
        await user.keyboard(key);
        years.focus();

        await waitFor(() => expect(manager.date).toEqual(expected));
      },
    );

    it("should stay on the same day when typing 24 as the hour", async () => {
      document.body.appendChild(container);
      manager.date = new Date(2021, 11, 31, 13, 5);

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("24");
      expect(fields.hours).toHaveValue("00");
      expect(manager.date).toEqual(new Date(2021, 11, 31, 0, 5));
    });

    it("should work with seconds", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.seconds.focus();
      await user.keyboard("1");
      expect(fields.seconds).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.seconds).toHaveValue("19");

      // when value entered bigger than '5', it will focus next field
      fields.seconds.focus();
      await user.keyboard("7");
      expect(fields.seconds).toHaveValue("07");
      expect(fields.ampm).toHaveFocus();
    });

    it("should work with minutes", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.minutes.focus();
      await user.keyboard("1");
      expect(fields.minutes).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.minutes).toHaveValue("19");

      // when value entered bigger than '5', it will focus next field
      fields.minutes.focus();
      await user.keyboard("7");
      expect(fields.minutes).toHaveValue("07");
      expect(fields.seconds).toHaveFocus();
    });

    it("should work with hours", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("1");
      expect(fields.hours).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.hours).toHaveValue("19");

      // when value entered bigger than '2', it will focus next field
      fields.hours.focus();
      await user.keyboard("3");
      expect(fields.hours).toHaveValue("03");
      expect(fields.minutes).toHaveFocus();
    });

    it("should work with manual typing in 12-hour mode", async () => {
      document.body.appendChild(container);
      manager.hour12 = true;

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("1");
      expect(fields.hours).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.hours).toHaveValue("09");

      // when value 12 entered, it should change AM/PM
      fields.hours.focus();
      await user.keyboard("12");
      expect(fields.hours).toHaveValue("12");
      expect(fields.ampm).toHaveValue("PM");

      // when value entered bigger than '1', it will focus next field
      fields.hours.focus();
      await user.keyboard("2");
      expect(fields.hours).toHaveValue("02");
      expect(fields.minutes).toHaveFocus();
    });

    it("should remain PM", async () => {
      document.body.appendChild(container);
      manager.hour12 = true;

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("5");
      expect(fields.ampm).toHaveValue("PM");

      fields.hours.focus();
      await user.keyboard("12");
      expect(fields.hours).toHaveValue("12");
      expect(fields.ampm).toHaveValue("PM");
    });

    it("should remain AM", async () => {
      document.body.appendChild(container);
      manager.date = new Date("2021-01-01T03:00:00Z");
      manager.hour12 = true;

      const fields = getFields();

      fields.hours.focus();
      await user.keyboard("5");
      expect(fields.ampm).toHaveValue("AM");

      fields.hours.focus();
      await user.keyboard("12");
      expect(fields.hours).toHaveValue("12");
      expect(fields.ampm).toHaveValue("AM");
    });

    it("should work with days", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.days.focus();
      await user.keyboard("1");
      expect(fields.days).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.days).toHaveValue("19");

      // when value entered bigger than '3', it will focus next field
      fields.days.focus();
      await user.keyboard("4");
      expect(fields.days).toHaveValue("04");
      expect(fields.hours).toHaveFocus();
    });

    it("should work with days and take max days in month into account", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.days.focus();
      await user.keyboard("3");
      expect(fields.days).toHaveValue("03");

      await user.keyboard("2");
      expect(fields.days).toHaveValue("31");

      manager.date = new Date(2021, 1, 1);
      fields.days.focus();
      await user.keyboard("2");
      expect(fields.days).toHaveValue("02");

      await user.keyboard("9");
      expect(fields.days).toHaveValue("28");
    });

    it("should work with months", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.months.focus();
      await user.keyboard("1");
      expect(fields.months).toHaveValue("01");

      await user.keyboard("9");
      expect(fields.months).toHaveValue("12");

      // when value entered bigger than '1', it will focus next field
      fields.months.focus();
      await user.keyboard("2");
      expect(fields.months).toHaveValue("02");
      expect(fields.days).toHaveFocus();
    });

    it("should work with years", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.years.focus();
      await user.keyboard("2");
      expect(fields.years).toHaveValue("0002");

      await user.keyboard("0");
      expect(fields.years).toHaveValue("0020");

      await user.keyboard("2");
      expect(fields.years).toHaveValue("0202");

      await user.keyboard("0");
      expect(fields.years).toHaveValue("2020");

      expect(fields.months).toHaveFocus();
    });

    it("should work with single digits", async () => {
      document.body.appendChild(container);

      manager.digits = "numeric";
      const fields = getFields();

      fields.days.focus();
      await user.keyboard("9{ArrowRight}");
      expect(fields.days).toHaveValue("9");
    });

    it("should allow up/down keys when there is an intermediate value", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.minutes.focus();
      await user.keyboard("3{ArrowUp}");
      expect(fields.minutes).toHaveValue("04");

      fields.months.focus();
      await user.keyboard("1{ArrowDown}");

      expect(fields.months).toHaveValue("12");
    });

    it("should set value to intermediate value when focus is lost", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.minutes.focus();
      await user.keyboard("3");
      fields.hours.focus();
      expect(fields.minutes).toHaveValue("03");
    });
  });

  describe("partial input", () => {
    it("should allow partial input", async () => {
      manager = new TimescapeManager();

      container = register(manager, ["years", "months", "days", "am/pm"]);
      document.body.appendChild(container);

      expect(manager.date).toBeUndefined();
      const fields = getFields();

      fields.years.focus();
      await user.keyboard("{ArrowUp}");

      const now = new Date();

      expect(fields.years).toHaveValue(String(now.getFullYear()));
      expect(fields.months).toHaveValue("");
      expect(manager.date).toBeUndefined();

      fields.months.focus();
      await user.keyboard("{ArrowUp}");

      expect(fields.months).toHaveValue(
        String(now.getMonth() + 1).padStart(2, "0"),
      );

      fields.days.focus();
      await user.keyboard("{ArrowUp}");

      expect(fields.days).toHaveValue(String(now.getDate()).padStart(2, "0"));

      fields.ampm.focus();
      await user.keyboard("{ArrowUp}");

      expect(fields.ampm).toHaveValue(now.getHours() < 12 ? "AM" : "PM");

      expect(manager.date).not.toBeUndefined();
    });

    it("should allow to clear individual segments", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.years.focus();
      await user.keyboard("{Delete}");

      expect(fields.years).toHaveValue("");
      expect(manager.date).toBeUndefined();
    });

    it("should handle backspace by deleting character by character", async () => {
      document.body.appendChild(container);

      const fields = getFields();

      fields.years.focus();

      await user.keyboard("{Backspace}");
      expect(fields.years).toHaveValue("0202");

      await user.keyboard("{Backspace}");
      expect(fields.years).toHaveValue("0020");

      await user.keyboard("{Backspace}");
      expect(fields.years).toHaveValue("0002");

      await user.keyboard("{Backspace}");
      expect(fields.years).toHaveValue("");

      expect(manager.date).toBeUndefined();
    });

    it("should keep previous date context when year is cleared and re-entered", async () => {
      const initialDate = new Date("2012-02-29T10:00:00Z");

      manager = new TimescapeManager();

      container = register(manager, ["years", "months", "days"]);
      manager.date = initialDate;
      manager.resync();
      document.body.appendChild(container);

      const changes: Array<Date | undefined> = [];
      const unsubscribe = manager.on("changeDate", (value) => {
        changes.push(value);
      });

      const fields = getFields();

      expect(fields.months).toHaveValue("02");
      expect(fields.days).toHaveValue("29");

      fields.years.focus();
      await user.keyboard("{Backspace}{Backspace}{Backspace}{Backspace}");

      expect(manager.date).toBeUndefined();
      expect(changes.at(-1)).toBeUndefined();

      await user.keyboard("2012");

      expect(fields.months).toHaveValue("02");
      expect(fields.days).toHaveValue("29");

      const latestDate = manager.date;

      expect(latestDate?.getFullYear()).toBe(2012);
      expect(latestDate?.getMonth()).toBe(1);
      expect(latestDate?.getDate()).toBe(29);

      const lastChange = changes.at(-1);
      expect(lastChange).toBeInstanceOf(Date);
      expect(lastChange?.getFullYear()).toBe(2012);
      expect(lastChange?.getMonth()).toBe(1);
      expect(lastChange?.getDate()).toBe(29);

      unsubscribe();
    });

    it("should clamp Feb 29 to Feb 28 when typing a non-leap year", async () => {
      manager = new TimescapeManager(new Date(2024, 1, 29));
      container = register(manager, ["years", "months", "days"]);
      document.body.appendChild(container);

      const fields = getFields();
      fields.years.focus();
      await user.keyboard("2023");

      expect(fields.years).toHaveValue("2023");
      expect(fields.months).toHaveValue("02");
      expect(fields.days).toHaveValue("28");
    });

    it("should clamp Feb 29 to Feb 28 when blurring a partial non-leap year", async () => {
      manager = new TimescapeManager(new Date(2024, 1, 29));
      container = register(manager, ["years", "months", "days"]);
      document.body.appendChild(container);

      const fields = getFields();
      fields.years.focus();
      await user.keyboard("23");
      fields.years.blur();

      await waitFor(() => {
        expect(manager.date?.getFullYear()).toBe(23);
      });
      expect(manager.date?.getMonth()).toBe(1);
      expect(manager.date?.getDate()).toBe(28);
    });

    it("should work with partial input disabled", async () => {
      const now = new Date();
      manager = new TimescapeManager(now, {
        disallowPartial: true,
      });

      container = register(manager, ["years", "months", "days"]);
      document.body.appendChild(container);

      const fields = getFields();

      fields.years.focus();
      await user.keyboard("{Delete}");

      expect(manager.date).toStrictEqual(now);
    });

    describe("with partial input disabled and no initial date", () => {
      const values = () => {
        const { years, months, days } = getFields();
        return [years.value, months.value, days.value];
      };

      beforeEach(() => {
        manager = new TimescapeManager(undefined, { disallowPartial: true });
        container = register(manager, ["years", "months", "days"]);
        document.body.appendChild(container);
      });

      it("fills every field when stepping one", async () => {
        getFields().days.focus();
        await user.keyboard("{ArrowUp}");

        const date = manager.date;
        if (!date) throw new Error("Expected a date");
        expect(values()).toStrictEqual([
          String(date.getFullYear()),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0"),
        ]);
      });

      it("fills every field when typing one", async () => {
        getFields().years.focus();
        await user.keyboard("2024");

        expect(manager.date?.getFullYear()).toBe(2024);
        expect(values().every(Boolean)).toBe(true);
      });

      it("fills every field when an edit is committed on blur", async () => {
        const changes: string[] = [];
        manager.on("changeInput", ({ state }) => {
          changes.push(state);
        });

        getFields().days.focus();
        await user.keyboard("2");
        getFields().days.blur();

        await waitFor(() => expect(manager.date?.getDate()).toBe(2));
        expect(values().every(Boolean)).toBe(true);
        expect(changes.at(-1)).toBe("complete");
      });
    });
  });

  it("should support setting options on constructor", () => {
    const container = document.createElement("div");
    new TimescapeManager(baseDate, {
      digits: "numeric",
      hour12: true,
      wrapAround: true,
      maxDate: new Date(2024, 0, 1),
      minDate: new Date(2020, 0, 1),
    });

    document.body.appendChild(container);
  });

  it("should not focus initial field when root is clicked while other field is focused", async () => {
    document.body.appendChild(container);

    const { root, years, months } = getFields();

    // root needs focus event to be triggered
    root.focus();

    expect(years).toHaveFocus();

    await user.click(months);
    expect(months).toHaveFocus();

    root.focus();
    expect(months).toHaveFocus();
  });

  it("should allow to tab out", async () => {
    const container = document.createElement("div");
    container.innerHTML = `
      <div data-testid="root">
        <input data-testid="years" />
      </div>
    `;
    const yearsField = getByTestId<HTMLInputElement>(container, "years");

    const manager = new TimescapeManager();

    manager.registerRoot(getByTestId(container, "root"));
    manager.registerElement(yearsField, "years", true);

    document.body.appendChild(container);

    yearsField.focus();

    await user.tab();
    expect(document.body).toHaveFocus();

    yearsField.focus();

    await user.tab({ shift: true });
    expect(document.body).toHaveFocus();
  });

  describe("ranges", () => {
    beforeEach(() => {
      container.innerHTML = `
        <div data-testid="root">
          <input data-testid="from-years" />
          <input data-testid="to-years" />
        </div>
      `;

      const fromManager = new TimescapeManager(new Date("2024"));
      const toManager = new TimescapeManager(new Date("2025"));

      const root = getByTestId(container, "root");

      marry(fromManager, toManager);

      fromManager.registerRoot(root);
      toManager.registerRoot(root);

      fromManager.registerElement(
        getByTestId(container, "from-years"),
        "years",
      );
      toManager.registerElement(getByTestId(container, "to-years"), "years");

      document.body.appendChild(container);
    });

    it("should wrap range input focus", async () => {
      getByTestId(container, "from-years").focus();
      await user.keyboard("{ArrowLeft}");
      expect(getByTestId(container, "to-years")).toHaveFocus();

      await user.keyboard("{ArrowRight}");
      expect(getByTestId(container, "from-years")).toHaveFocus();
    });

    it("should not allow to set from date after to date", async () => {
      getByTestId(container, "from-years").focus();
      await user.keyboard("{ArrowUp}");
      await user.keyboard("{ArrowUp}");
      expect(getByTestId(container, "to-years")).toHaveValue("2025");
    });

    it("should not allow to set to date before from date", async () => {
      getByTestId(container, "to-years").focus();
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");
      expect(getByTestId(container, "from-years")).toHaveValue("2024");
    });

    it("should lift the constraints once the range is dissolved", () => {
      const from = new TimescapeManager(new Date("2024-01-01"));
      const to = new TimescapeManager(new Date("2025-01-01"));
      const divorce = marry(from, to);

      // capped at the to date
      from.date = new Date("2026-01-01");
      expect(from.date).toEqual(new Date("2025-01-01"));

      divorce();

      from.date = new Date("2026-01-01");
      expect(from.date).toEqual(new Date("2026-01-01"));
    });

    it("should lift the bound when the other end is cleared", () => {
      const from = new TimescapeManager(new Date("2024-01-01"));
      const to = new TimescapeManager(new Date("2025-01-01"));
      marry(from, to);

      // capped at the to date
      from.date = new Date("2026-01-01");
      expect(from.date).toEqual(new Date("2025-01-01"));

      to.date = undefined;

      from.date = new Date("2026-01-01");
      expect(from.date).toEqual(new Date("2026-01-01"));
    });

    it("should keep a user supplied minDate when the range updates", () => {
      const userMin = new Date("2020-06-01");
      const from = new TimescapeManager(new Date("2024-01-01"));
      const to = new TimescapeManager(new Date("2025-01-01"), {
        minDate: userMin,
      });
      marry(from, to);

      // what every integration's reactive options effect does
      to.minDate = userMin;

      to.date = new Date("2019-01-01");
      expect(to.date).toEqual(new Date("2024-01-01"));
    });
  });

  describe("milliseconds field", () => {
    beforeEach(() => {
      // Create a new container with milliseconds field
      container = register(manager, [
        "hours",
        "minutes",
        "seconds",
        "milliseconds",
      ] satisfies DateType[]);
    });

    it("should render milliseconds correctly", () => {
      document.body.appendChild(container);

      const milliseconds = queryByTestId<HTMLInputElement>(
        container,
        "milliseconds",
      );
      expect(milliseconds).toHaveValue("000");
    });

    it("should handle manual typing in milliseconds", async () => {
      document.body.appendChild(container);

      const milliseconds = queryByTestId<HTMLInputElement>(
        container,
        "milliseconds",
      );

      milliseconds?.focus();
      await user.keyboard("1");
      expect(milliseconds).toHaveValue("001");

      await user.keyboard("2");
      expect(milliseconds).toHaveValue("012");

      await user.keyboard("3");
      expect(milliseconds).toHaveValue("123");

      // Should handle 3-digit input
      milliseconds?.focus();
      milliseconds?.select();
      await user.keyboard("999");
      expect(milliseconds).toHaveValue("999");
    });

    it("should handle arrow keys for milliseconds", async () => {
      document.body.appendChild(container);

      const milliseconds = queryByTestId<HTMLInputElement>(
        container,
        "milliseconds",
      );

      milliseconds?.focus();
      await user.keyboard("{ArrowUp}");
      expect(milliseconds).toHaveValue("001");

      await user.keyboard("{ArrowDown}");
      expect(milliseconds).toHaveValue("000");

      milliseconds?.select();
      await user.keyboard("999");
      await user.keyboard("{ArrowUp}");
      expect(milliseconds).toHaveValue("000");

      await user.keyboard("{ArrowDown}");
      expect(milliseconds).toHaveValue("999");
    });

    it("should handle milliseconds with different date objects", () => {
      const testDate = new Date("2024-01-15T14:30:45.678Z");
      manager.date = testDate;
      document.body.appendChild(container);

      const milliseconds = queryByTestId<HTMLInputElement>(
        container,
        "milliseconds",
      );
      expect(milliseconds).toHaveValue("678");
    });

    it("should update date object when milliseconds change", async () => {
      document.body.appendChild(container);

      const milliseconds = queryByTestId<HTMLInputElement>(
        container,
        "milliseconds",
      );

      milliseconds?.focus();
      milliseconds?.select();
      await user.keyboard("456");

      expect(manager.date?.getMilliseconds()).toBe(456);
    });
  });

  describe("day clamping", () => {
    const setup = (date: Date | undefined, fields: DateType[]) => {
      document.body.innerHTML = "";
      manager = new TimescapeManager(date);
      container = register(manager, fields);
      document.body.appendChild(container);
      return getFields();
    };
    const value = () => {
      const { years, months, days } = getFields();
      return `${years.value}-${months.value}-${days.value}`;
    };

    beforeEach(() => {
      // "today" is in a non-leap year and a 30-day month
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 14));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("should allow typing a leap day before the year (dd/mm/yyyy)", async () => {
      const fields = setup(undefined, ["days", "months", "years"]);
      fields.days.focus();
      await user.keyboard("29022024");
      expect(value()).toBe("2024-02-29");
    });

    it("should allow typing a leap day before the year (mm/dd/yyyy)", async () => {
      const fields = setup(undefined, ["months", "days", "years"]);
      fields.months.focus();
      await user.keyboard("02292024");
      expect(value()).toBe("2024-02-29");
    });

    it("should allow retyping a leap day over a non-leap date", async () => {
      const fields = setup(new Date(2023, 2, 15), ["days", "months", "years"]);
      fields.days.focus();
      await user.keyboard("29022024");
      expect(value()).toBe("2024-02-29");
    });

    it("should still clamp a leap day typed for a non-leap year", async () => {
      const fields = setup(undefined, ["days", "months", "years"]);
      fields.days.focus();
      await user.keyboard("29022023");
      expect(value()).toBe("2023-02-28");
    });

    it("should allow typing a 31st before a month that has it", async () => {
      const fields = setup(undefined, ["days", "months", "years"]);
      fields.days.focus();
      await user.keyboard("31122024");
      expect(value()).toBe("2024-12-31");
    });

    it("should keep the typed day when a controlled value is echoed back", async () => {
      const fields = setup(new Date(2023, 2, 15), ["days", "months", "years"]);
      manager.on("changeDate", (date) => {
        manager.date = date;
      });
      fields.days.focus();
      await user.keyboard("29022024");
      expect(value()).toBe("2024-02-29");
    });

    it("should restore the day when stepping through shorter months", async () => {
      const fields = setup(new Date(2024, 0, 31), ["years", "months", "days"]);
      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-02-29");
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-03-31");
    });

    it("should restore a leap day when stepping years back and forth", async () => {
      const fields = setup(new Date(2024, 1, 29), ["years", "months", "days"]);
      fields.years.focus();
      await user.keyboard("{ArrowDown}");
      expect(value()).toBe("2023-02-28");
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-02-29");
    });

    it("should forget the picked day once the day itself changes", async () => {
      const fields = setup(new Date(2024, 0, 31), ["years", "months", "days"]);
      fields.months.focus();
      await user.keyboard("{ArrowUp}"); // Feb 29
      fields.days.focus();
      await user.keyboard("{ArrowDown}"); // Feb 28
      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-03-28");
    });

    it("should keep the picked day across time edits on the same day", async () => {
      const fields = setup(new Date(2024, 0, 31, 10), [
        "years",
        "months",
        "days",
        "hours",
      ]);

      fields.months.focus();
      await user.keyboard("{ArrowUp}"); // Feb 29
      fields.hours.focus();
      await user.keyboard("{ArrowUp}");
      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-03-31");
    });

    it("should update the picked day when a time edit crosses midnight", async () => {
      const fields = setup(new Date(2024, 0, 31, 23), [
        "years",
        "months",
        "days",
        "hours",
      ]);

      fields.hours.focus();
      await user.keyboard("{ArrowUp}"); // Feb 1, 00:00
      fields.months.focus();
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-03-01");
    });

    it("should keep the picked day across a resync", async () => {
      const fields = setup(new Date(2024, 0, 31), ["years", "months", "days"]);
      fields.months.focus();
      await user.keyboard("{ArrowUp}"); // Feb 29
      manager.wheelControl = true;
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-03-31");
    });

    it("should forget the picked day when the date is set externally", async () => {
      const fields = setup(new Date(2024, 0, 31), ["years", "months", "days"]);
      fields.months.focus();
      await user.keyboard("{ArrowUp}"); // Feb 29
      manager.date = new Date(2024, 3, 15);
      await user.keyboard("{ArrowUp}");
      expect(value()).toBe("2024-05-15");
    });

    it("should allow Feb 29 in year 0000", async () => {
      const date = new Date(2024, 1, 1);
      date.setFullYear(0);
      const fields = setup(date, ["years", "months", "days"]);
      fields.days.focus();
      await user.keyboard("29");
      expect(value()).toBe("0000-02-29");
    });
  });

  describe("AM/PM public methods", () => {
    beforeEach(() => {
      manager.hour12 = true;
      container = register(manager, [
        "hours",
        "minutes",
        "am/pm",
      ] satisfies DateType[]);
    });

    it("should get current AM/PM value", () => {
      // Test AM time (3 AM)
      manager.date = new Date("2021-01-01T03:00:00");
      expect(manager.ampm).toBe("am");

      // Test PM time (3 PM)
      manager.date = new Date("2021-01-01T15:00:00");
      expect(manager.ampm).toBe("pm");

      // Test midnight (12 AM)
      manager.date = new Date("2021-01-01T00:00:00");
      expect(manager.ampm).toBe("am");

      // Test noon (12 PM)
      manager.date = new Date("2021-01-01T12:00:00");
      expect(manager.ampm).toBe("pm");

      // Test undefined date
      manager.date = undefined;
      expect(manager.ampm).toBeUndefined();
    });

    it("should set AM/PM value", () => {
      // Start with AM time (9 AM)
      manager.date = new Date("2021-01-01T09:00:00");
      expect(manager.ampm).toBe("am");

      // Set to PM
      manager.ampm = "pm";
      expect(manager.ampm).toBe("pm");
      expect(manager.date?.getHours()).toBe(21);

      // Set back to AM
      manager.ampm = "am";
      expect(manager.ampm).toBe("am");
      expect(manager.date?.getHours()).toBe(9);
    });

    it("should set AM when specified", () => {
      // Start with PM time (3 PM)
      manager.date = new Date("2021-01-01T15:00:00");
      expect(manager.ampm).toBe("pm");

      // Set to AM
      manager.ampm = "am";
      expect(manager.ampm).toBe("am");
      expect(manager.date?.getHours()).toBe(3);

      // Set to AM again (should stay AM)
      manager.ampm = "am";
      expect(manager.ampm).toBe("am");
      expect(manager.date?.getHours()).toBe(3);
    });

    it("should set PM when specified", () => {
      // Start with AM time (9 AM)
      manager.date = new Date("2021-01-01T09:00:00");
      expect(manager.ampm).toBe("am");

      // Set to PM
      manager.ampm = "pm";
      expect(manager.ampm).toBe("pm");
      expect(manager.date?.getHours()).toBe(21);

      // Set to PM again (should stay PM)
      manager.ampm = "pm";
      expect(manager.ampm).toBe("pm");
      expect(manager.date?.getHours()).toBe(21);
    });

    it("should update input fields when setting AM/PM", () => {
      document.body.appendChild(container);
      const hoursField = queryByTestId<HTMLInputElement>(container, "hours");
      const ampmField = queryByTestId<HTMLInputElement>(container, "am/pm");

      // Start with 3 PM
      manager.date = new Date("2021-01-01T15:00:00");
      expect(hoursField).toHaveValue("03");
      expect(ampmField).toHaveValue("PM");

      // Set to AM
      manager.ampm = "am";
      expect(hoursField).toHaveValue("03");
      expect(ampmField).toHaveValue("AM");
    });

    it("should handle edge cases for 12 AM and 12 PM", () => {
      // Test midnight (12 AM)
      manager.date = new Date("2021-01-01T00:00:00");
      document.body.appendChild(container);
      const hoursField = queryByTestId<HTMLInputElement>(container, "hours");

      expect(manager.ampm).toBe("am");
      expect(hoursField).toHaveValue("12");

      // Set to PM (noon)
      manager.ampm = "pm";
      expect(manager.ampm).toBe("pm");
      expect(manager.date?.getHours()).toBe(12);
      expect(hoursField).toHaveValue("12");

      // Set back to AM (midnight)
      manager.ampm = "am";
      expect(manager.ampm).toBe("am");
      expect(manager.date?.getHours()).toBe(0);
      expect(hoursField).toHaveValue("12");
    });

    it("should toggle between AM and PM", () => {
      // Start with AM time (9 AM)
      manager.date = new Date("2021-01-01T09:00:00");
      expect(manager.ampm).toBe("am");

      // Toggle to PM using assignment
      manager.ampm = manager.ampm === "am" ? "pm" : "am";
      expect(manager.ampm).toBe("pm");
      expect(manager.date?.getHours()).toBe(21);

      // Toggle back to AM
      manager.ampm = manager.ampm === "am" ? "pm" : "am";
      expect(manager.ampm).toBe("am");
      expect(manager.date?.getHours()).toBe(9);
    });
  });
});
