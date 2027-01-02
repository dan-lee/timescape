import type { InputChangeDetails, Options, TimescapeManager } from "../index";

/**
 * `null` is an empty date, `undefined` is no date at all -- passing `date` as
 * `undefined` leaves the input uncontrolled. Same distinction React Aria and
 * MUI draw for their date fields.
 */
export type DateProp = Date | null | undefined;

export const toDate = (date: DateProp) => date ?? undefined;

export const applyOptions = (
  manager: TimescapeManager,
  options: Omit<Options, "date">,
) => {
  manager.minDate = options.minDate;
  manager.maxDate = options.maxDate;
  manager.hour12 = options.hour12;
  manager.digits = options.digits;
  manager.wrapAround = options.wrapAround;
  manager.snapToStep = options.snapToStep;
  manager.wheelControl = options.wheelControl;
  manager.disallowPartial = options.disallowPartial;
};

export type DateCallbacks = {
  onDateChange?: (date: Date | null) => void;
  onInputChange?: (date: Date | null, details: InputChangeDetails) => void;
  /** Called once focus leaves all of the date's inputs. */
  onBlur?: () => void;
};

type DateBindingOptions = DateCallbacks & {
  controlled: boolean;
  /** Hook parents answer on the next render. Stores and signals answer inline. */
  requestRender?: () => void;
  getDate: () => Date | undefined;
  setDate: (date: Date | undefined) => void;
};

export const bindDate = (
  manager: TimescapeManager,
  options: DateBindingOptions,
) => {
  let syncing = false;
  let awaitingEmpty = false;

  const sync = (date: Date | undefined) => {
    const echo = awaitingEmpty && date === undefined;
    awaitingEmpty = false;
    if (echo) return;

    syncing = true;
    try {
      manager.date = date;
    } finally {
      syncing = false;
    }
  };

  const report = (
    date: Date | undefined,
    notify: () => void,
    drivesValue: boolean,
  ) => {
    if (syncing) return;
    // Either callback may update a store before the other callback runs.
    if (date) awaitingEmpty = false;
    else if (options.requestRender || options.getDate() !== undefined)
      awaitingEmpty = true;

    if (drivesValue && !options.controlled) options.setDate(date);
    notify();
    if (!options.controlled) return;

    if (options.requestRender) {
      // Let the parent accept or reject the edit before restoring its value.
      // A clear always needs the render: changeInput stays quiet if the edit was
      // already partial, and a later explicit clear would pass for the echo.
      if (drivesValue || !date) options.requestRender();
      return;
    }

    const parent = options.getDate();
    // A parent that kept its date can still explicitly clear it later.
    if (parent) awaitingEmpty = false;
    if (drivesValue && parent?.getTime() !== date?.getTime()) sync(parent);
  };

  const unsubscribers = [
    manager.on("changeDate", (date) => {
      report(
        date,
        () => options.onDateChange?.(date ?? null),
        !options.onInputChange,
      );
    }),
    manager.on("changeInput", ({ date, state }) => {
      const notify = options.onInputChange;
      if (notify) report(date, () => notify(date ?? null, { state }), true);
    }),
    manager.on("blur", () => options.onBlur?.()),
  ];

  return {
    sync,
    unsubscribe: () => unsubscribers.forEach((unsubscribe) => unsubscribe?.()),
  };
};

export const warnControlledSwitch = () => {
  // Absent in a browser loading the package unbundled; where a bundler defines
  // it, this lets the warning be stripped in production.
  if (typeof process !== "undefined" && process.env.NODE_ENV === "production") {
    return;
  }

  console.warn(
    "[timescape] A date input changed from uncontrolled to controlled. " +
      "Decide on one for the lifetime of the input: pass `defaultDate` to keep it uncontrolled, " +
      "or pass `date` from the start and use `null` for the empty value.",
  );
};
