import {
  add,
  daysInMonth,
  format,
  get,
  isTimestamp,
  set,
  toggleAmPm,
} from "./date";
import {
  isCompleteDigit,
  parseTyped,
  snapOffset,
  toHours24,
  wrapValue,
} from "./segments";
import {
  addElementListener,
  type Callback,
  createPubSub,
  isTouchDevice,
} from "./util";

export { marry } from "./range";

export type DateType =
  | "days"
  | "months"
  | "years"
  | "hours"
  | "minutes"
  | "seconds"
  | "milliseconds"
  | "am/pm";

type RegistryEntry = {
  type: DateType;
  inputElement: HTMLInputElement;
  shadowElement: HTMLSpanElement;
  intermediateValue: string;
  autofocus?: boolean;
  isUnset: boolean;
  // The day the user picked, kept on the days entry to restore the day after
  // a month/year change had to clamp it (e.g. 31 -> Feb 28 -> Mar 31) and to
  // allow typing the day before the month/year (e.g. 29.02.2024).
  pickedDay?: number;
  listeners: Array<() => void>;
};
type Registry = Map<DateType, RegistryEntry>;

// Years are typed with four digits
const MAX_YEAR = 9999;

const placeholders: Record<DateType, string> = {
  days: "dd",
  months: "mm",
  years: "yyyy",
  hours: "--",
  minutes: "--",
  seconds: "--",
  milliseconds: "----",
  "am/pm": "am",
};

export const $NOW = "$NOW" as const;
export type $NOW = typeof $NOW;

export { STOP_EVENT_PROPAGATION } from "./util";

export type Options = {
  date?: Date;
  minDate?: Date | $NOW;
  maxDate?: Date | $NOW;
  hour12?: boolean;
  digits?: "numeric" | "2-digit";
  wrapAround?: boolean;
  snapToStep?: boolean;
  wheelControl?: boolean;
  disallowPartial?: boolean;
};

export type RangeOptions = {
  from?: Options & { date?: Date };
  to?: Options & { date?: Date };
};

export type InputState = "empty" | "partial" | "complete";

export type InputChangeDetails = { state: InputState };

type Events = {
  changeDate: Date | undefined;
  changeInput: InputChangeDetails & { date: Date | undefined };
  focusWrap: "start" | "end";
  blur: undefined;
};

export class TimescapeManager implements Options {
  minDate?: Options["minDate"];
  maxDate?: Options["maxDate"];
  hour12?: Options["hour12"] = false;
  digits?: Options["digits"] = "2-digit";
  wrapAround?: Options["wrapAround"] = false;
  snapToStep?: Options["snapToStep"] = false;
  wheelControl?: Options["wheelControl"] = false;
  disallowPartial?: Options["disallowPartial"] = false;

  // Virtual property handled by Proxy
  ampm?: "am" | "pm";

  #instanceId = Math.random().toString(36).slice(2);
  #timestamp: number | undefined;
  // The previous timestamp is used to render partial dates when a field has been cleared.
  #prevTimestamp: number | undefined;
  // What listeners know, a partial date is not emitted
  #emittedTimestamp: number | undefined;
  // Bounds owned by `marry()`, kept apart from the user supplied minDate/maxDate.
  #rangeMinDate: Date | undefined;
  #rangeMaxDate: Date | undefined;
  #registry: Registry = new Map();
  #pubsub: ReturnType<typeof createPubSub<Events>>;
  #rootElement?: HTMLElement;
  #rootListener?: () => void;
  // The last changeInput event, so an unchanged one isn't sent again.
  #lastInputChange?: { state: InputState; timestamp?: number };
  #cursorPosition = 0;
  #focusInside = false;
  #reportingEmpty = false;
  #submitListener?: () => void;
  #resizeObserver =
    typeof window !== "undefined"
      ? new ResizeObserver((entries) => {
          entries.forEach((entry) => {
            const inputElement = [...this.#registry.values()].find(
              ({ shadowElement }) => shadowElement === entry.target,
            )?.inputElement;

            if (!inputElement || !entry.contentBoxSize[0]?.inlineSize) return;
            inputElement.style.width = `${entry.contentBoxSize[0].inlineSize}px`;
          });
        })
      : undefined;
  #mutationObserver =
    typeof window !== "undefined"
      ? new MutationObserver((mutations) => {
          let added = 0;
          let removed = 0;

          mutations.forEach((mutation) => {
            added += mutation.addedNodes.length;
            removed += mutation.removedNodes.length;
          });

          if (added > 0) {
            this.#sortRegistryByElements();
          }

          if (removed > 0) {
            mutations.forEach((mutation) => {
              mutation.removedNodes.forEach((node) => {
                const entry = this.#findByInputElement(node);

                if (!entry) return;

                entry.inputElement.remove();
                entry.shadowElement.remove();
                entry.listeners.forEach((listener) => listener());
                this.#registry.delete(entry.type);
                this.#emitInputChange();
              });
            });
          }
        })
      : undefined;

  get date(): Date | undefined {
    return isTimestamp(this.#timestamp) && this.isCompleted()
      ? new Date(this.#timestamp)
      : undefined;
  }

  set date(nextDate: Date | number | string | undefined) {
    this.#setExternalDate(
      nextDate || nextDate === 0 ? new Date(nextDate) : undefined,
    );
  }

  constructor(initialDate?: Date, options?: Options) {
    this.#timestamp = initialDate?.getTime();
    this.#emittedTimestamp = this.#timestamp;
    this.#pubsub = createPubSub<Events>();

    if (options) {
      this.minDate = options.minDate;
      this.maxDate = options.maxDate;
      this.hour12 = options.hour12;
      this.digits = options.digits;
      this.wrapAround = options.wrapAround;
      this.snapToStep = options.snapToStep;
      this.wheelControl = options.wheelControl;
      this.disallowPartial = options.disallowPartial;
    }

    this.#emitInputChange();

    return new Proxy(this, {
      get: (target: this, property: keyof this & string) => {
        if (property === "ampm") {
          if (!isTimestamp(target.#timestamp)) return undefined;
          return new Date(target.#timestamp).getHours() < 12 ? "am" : "pm";
        }

        const original = target[property];
        if (typeof original === "function") {
          return (...args: unknown[]) => original.apply(target, args);
        }
        return original;
      },
      // biome-ignore lint/suspicious/noExplicitAny: nextValue can be any
      set: (target: this, property: keyof this & string, nextValue: any) => {
        switch (property) {
          case "minDate":
          case "maxDate":
            // minDate and maxDate are also calling updateDate to validate the date
            target[property] = nextValue;
            if (isTimestamp(target.#timestamp)) {
              target.#setDate(new Date(target.#timestamp));
            }
            break;
          case "hour12":
          case "digits":
            target[property] = nextValue;
            target.#syncAllElements();
            break;
          case "wheelControl":
          case "disallowPartial":
            if (nextValue === target[property]) return true;
            target[property] = nextValue;
            this.resync();
            break;
          case "ampm": {
            const date = target.#currentDate;
            target.#setDate(toggleAmPm(date, nextValue));
            target.#syncAllElements();
            return true;
          }
          default:
            target[property] = nextValue;
        }

        return true;
      },
    });
  }

  public resync() {
    if (this.#rootElement) {
      this.registerRoot(this.#rootElement);
    }

    Array.from(this.#registry).forEach(([type, entry]) => {
      entry.listeners.forEach((listener) => listener());
      this.#registry.delete(type);
      this.registerElement(entry.inputElement, type, entry.autofocus, true);

      const nextEntry = this.#registry.get(type);
      if (nextEntry) nextEntry.pickedDay = entry.pickedDay;
    });
  }

  public registerRoot(element: HTMLElement) {
    this.#rootListener?.();
    element.tabIndex = -1;
    element.setAttribute("role", "group");
    this.#rootElement = element;

    const hasOtherRoot =
      element.dataset.timescapeInstance &&
      element.dataset.timescapeInstance !== this.#instanceId;

    if (!hasOtherRoot) element.dataset.timescapeInstance = this.#instanceId;

    this.#rootListener = addElementListener(element, "focus", (e) => {
      if (hasOtherRoot) return;

      const previous = e.relatedTarget;
      if (
        previous instanceof HTMLInputElement &&
        element.contains(previous) &&
        previous.hasAttribute("data-timescape-input")
      ) {
        previous.focus();
      } else {
        this.focusField(0);
      }
    });
    this.#mutationObserver?.observe(element, {
      childList: true,
      subtree: true,
    });
  }

  public registerElement(
    element: HTMLInputElement,
    type: DateType,
    autofocus?: boolean,
    domExists = false,
  ) {
    const registryEntry = this.#registry.get(type);
    if (!domExists && element === registryEntry?.inputElement) {
      return;
    }

    element.type = "text";
    element.readOnly = !isTouchDevice();
    element.tabIndex = 0;
    element.enterKeyHint = "next";
    element.spellcheck = false;
    element.autocapitalize = "off";
    element.setAttribute("role", "spinbutton");
    element.dataset.timescapeInput = "";
    element.placeholder ||= placeholders[type];
    if (
      !element.hasAttribute("aria-label") &&
      !element.hasAttribute("aria-labelledby")
    ) {
      element.setAttribute("aria-label", type);
    }

    // React can focus an input before calling its ref. Preact needs a fallback.
    if (element.matches(":focus")) {
      this.#handleFocus(element);
    } else if (autofocus && !domExists) {
      requestAnimationFrame(() => {
        if (element.isConnected && !this.#focusInside) element.focus();
      });
    }

    if (type !== "am/pm") {
      element.inputMode = "numeric";
    }

    let shadowElement: HTMLSpanElement;

    const sibling = element.nextElementSibling;
    if (
      sibling instanceof HTMLSpanElement &&
      sibling.dataset.timescapeShadow === type
    ) {
      shadowElement = sibling;
    } else if (!domExists || !registryEntry?.shadowElement) {
      shadowElement = document.createElement("span");
      shadowElement.setAttribute("aria-hidden", "true");
      shadowElement.textContent = element.value || element.placeholder;
      shadowElement.dataset.timescapeShadow = type;
      shadowElement.style.cssText = [
        "display: inline-block",
        "position: absolute",
        "left: -9999px",
        "top: -9999px",
        "visibility: hidden",
        "pointer-events: none",
        "white-space: pre",
      ].join(";");

      this.#copyStyles(element, shadowElement);
      this.#resizeObserver?.observe(shadowElement);
      element.parentNode?.insertBefore(shadowElement, element.nextSibling);
    } else {
      shadowElement = registryEntry.shadowElement;
    }

    const listeners = this.#createListeners(element, type);
    // Kept with the element's listeners so resync does not pile up subscriptions.
    listeners.push(this.on("changeDate", () => this.#syncElement(element)));

    this.#registry.set(type, {
      type,
      inputElement: element,
      autofocus,
      shadowElement,
      intermediateValue: "",
      isUnset: !isTimestamp(this.#timestamp) && !this.disallowPartial,
      listeners,
    } satisfies RegistryEntry);

    this.#syncElement(element);
    this.#emitInputChange();

    return element;
  }

  /**
   * Returns whether all fields are filled out. Can only be false in partial mode.
   * @returns {boolean}
   */
  public isCompleted(): boolean {
    return !this.disallowPartial
      ? [...this.#registry.values()].every((e) => !e.isUnset)
      : true;
  }

  public remove() {
    this.#rootListener?.();
    this.#submitListener?.();
    this.#registry.forEach(({ shadowElement, listeners }) => {
      listeners.forEach((remove) => remove());
      shadowElement.remove();
    });
    this.#pubsub.events = {};
    this.#resizeObserver?.disconnect();
    this.#mutationObserver?.disconnect();
  }

  public focusField(which: number | DateType = 0) {
    const entry =
      typeof which === "number"
        ? [...this.#registry.values()].at(which)
        : this.#registry.get(which);

    entry?.inputElement.focus();
  }

  #getInputState(): InputState {
    const entries = [...this.#registry.values()];
    if (entries.some((entry) => entry.intermediateValue)) return "partial";
    if (this.date) return "complete";
    // A period or wheel adjustment can change the underlying date without
    // filling a single visible input.
    return !this.disallowPartial && entries.some((entry) => !entry.isUnset)
      ? "partial"
      : "empty";
  }

  #emitInputChange() {
    const state = this.#getInputState();
    const timestamp = state === "complete" ? this.#timestamp : undefined;

    const last = this.#lastInputChange;
    if (last?.state === state && last.timestamp === timestamp) return;

    this.#lastInputChange = { state, timestamp };
    const date = timestamp === undefined ? undefined : new Date(timestamp);
    this.#report(date, () => this.#pubsub.emit("changeInput", { date, state }));
  }

  // Writing an incomplete value back during its own callback is an echo.
  // An explicit clear after the callback must still reset the whole draft.
  #report(date: Date | undefined, notify: () => void) {
    const previous = this.#reportingEmpty;
    this.#reportingEmpty = date === undefined;
    try {
      notify();
    } finally {
      this.#reportingEmpty = previous;
    }
  }

  public on<E extends keyof Events>(event: E, callback: Callback<Events[E]>) {
    return this.#pubsub.on(event, callback);
  }

  #findByInputElement = (input: HTMLElement | EventTarget | null) =>
    [...this.#registry.values()].find(
      ({ inputElement }) => inputElement === input,
    );

  #copyStyles = (from: HTMLElement, to: HTMLElement) => {
    const styles = [
      "fontFamily",
      "fontSize",
      "fontWeight",
      "fontStyle",
      "fontVariant",
      "letterSpacing",
      "textTransform",
      "textIndent",
      "textOrientation",
    ] as const;

    requestAnimationFrame(() => {
      const computedStyles = window.getComputedStyle(from);
      for (const key of styles) {
        to.style[key] = computedStyles[key];
      }
    });
  };

  get #currentDate(): Date {
    if (isTimestamp(this.#timestamp)) return new Date(this.#timestamp);
    if (isTimestamp(this.#prevTimestamp)) {
      return new Date(this.#prevTimestamp);
    }
    return new Date();
  }

  #getValue(type: DateType): string {
    const registryEntry = this.#registry.get(type);
    const intermediateValue = registryEntry?.intermediateValue;

    if (registryEntry?.isUnset) return "";

    const ts = this.#timestamp ?? this.#prevTimestamp;

    return intermediateValue
      ? type === "years"
        ? intermediateValue.padStart(4, "0")
        : type === "milliseconds"
          ? intermediateValue.padStart(3, "0")
          : intermediateValue.padStart(
              type === "minutes" || type === "seconds"
                ? 2
                : this.digits === "2-digit"
                  ? 2
                  : 1,
              "0",
            )
      : isTimestamp(ts)
        ? format(new Date(ts), type, this.hour12, this.digits)
        : "";
  }

  #stepDate(step: number, type: DateType, wrap?: boolean) {
    const date = this.#currentDate;

    if (type === "years") {
      step = Math.min(step, Math.max(0, MAX_YEAR - date.getFullYear()));
    }

    return wrap ? this.#wrapDateAround(step, type) : add(date, type, step);
  }

  #wrapDateAround(step: number, type: DateType) {
    const ranges = {
      seconds: 60,
      minutes: 60,
      // Also in 12-hour mode, 11 AM is followed by 12 PM
      hours: 24,
      months: 12,
      milliseconds: 1000,
    } as const;

    let date = this.#currentDate;

    // doesn't make sense to wrap these around
    if (type === "years" || type === "am/pm") {
      return add(date, type, step);
    }

    if (type === "days") {
      const daysMonth = daysInMonth(date);
      date.setDate(wrapValue(date.getDate() - 1, step, daysMonth) + 1);
    } else {
      date = set(date, type, wrapValue(get(date, type), step, ranges[type]));
    }
    return date;
  }

  #clearIntermediateState(registryEntry: RegistryEntry) {
    const { intermediateValue, type } = registryEntry;
    if (intermediateValue && type !== "am/pm") {
      const date = this.#currentDate;
      let value = parseTyped(type, intermediateValue, this.hour12);

      // JS months are 0-based
      if (type === "months") value -= 1;
      if (type === "hours" && this.hour12) {
        value = toHours24(value, date.getHours() >= 12);
      }

      registryEntry.intermediateValue = "";
      this.#cursorPosition = 0;
      this.#setUserDate(set(date, type, value), type);
      // The date may be unchanged or still incomplete, which emits nothing
      this.#syncAllElements();
    }
  }

  #handleKeyDown(e: KeyboardEvent) {
    if (e.defaultPrevented) return;

    const registryEntry = this.#findByInputElement(e.target);

    if (!registryEntry) return;

    const { inputElement, intermediateValue, type } = registryEntry;

    let allowNativeEvent = false;

    const key = e.key;

    switch (true) {
      case key === "ArrowUp":
      case key === "ArrowDown": {
        this.#clearIntermediateState(registryEntry);
        const date = this.#currentDate;
        const elementStep =
          !this.disallowPartial && registryEntry.isUnset
            ? 0
            : Number(inputElement.step) || 1;

        registryEntry.isUnset = false;

        if (type === "am/pm") {
          this.#setDate(elementStep === 0 ? date : toggleAmPm(date));
          this.#syncElement(inputElement);
          break;
        }

        let step: number;
        if (this.snapToStep && elementStep !== 0) {
          step = snapOffset(
            get(date, type),
            elementStep,
            key === "ArrowUp" ? "up" : "down",
          );
        } else {
          const factor = e.key === "ArrowUp" ? 1 : -1;

          step = elementStep * factor;
        }

        this.#setUserDate(
          this.#stepDate(step, type, this.wrapAround || !this.isCompleted()),
          type,
        );
        this.#syncAllElements();
        break;
      }
      case key === "ArrowRight":
      case key === "Enter":
        this.#focusNextField(type, 1, true);
        break;
      case key === "Tab": {
        const tabOffset = e.shiftKey ? -1 : 1;
        allowNativeEvent = !this.#focusNextField(type, tabOffset);
        break;
      }
      case key === "ArrowLeft":
        this.#focusNextField(type, -1, true);
        break;
      case type === "am/pm" && ["a", "p"].includes(key.toLowerCase()): {
        const force = key.toLowerCase() === "a" ? "am" : "pm";
        registryEntry.isUnset = false;
        this.#setDate(toggleAmPm(this.#currentDate, force));
        this.#syncElement(inputElement);
        break;
      }
      case key === "Delete":
      case key === "Backspace" && type === "am/pm":
        if (this.disallowPartial) return;

        registryEntry.intermediateValue = "";
        this.#cursorPosition = 0;
        registryEntry.isUnset = true;
        if (isTimestamp(this.#timestamp)) {
          this.#prevTimestamp = this.#timestamp;
        }
        this.#setDate(undefined);
        this.#syncElement(inputElement);
        break;

      case key === "Backspace": {
        if (this.disallowPartial) return;
        if (type === "am/pm") return;

        const newValue = intermediateValue || inputElement.value;
        registryEntry.intermediateValue = newValue
          .slice(0, -1)
          .replace(/^0+/, "");

        if (!registryEntry.intermediateValue) {
          this.#cursorPosition = 0;
          registryEntry.isUnset = true;
          if (isTimestamp(this.#timestamp)) {
            this.#prevTimestamp = this.#timestamp;
          }
          this.#setDate(undefined);
        }
        this.#syncElement(inputElement);
        break;
      }
      case /^\d$/.test(key): {
        const number = Number(key);

        if (e.metaKey || e.ctrlKey) {
          allowNativeEvent = true;
          break;
        }

        const setIntermediateValue = (value: string) => {
          registryEntry.intermediateValue = value;
          registryEntry.isUnset = false;
          this.#syncElement(inputElement);
        };
        const setValue = (unit: DateType, value: number) => {
          const newDate = set(this.#currentDate, unit, value);

          registryEntry.intermediateValue = "";
          registryEntry.isUnset = false;

          this.#setUserDate(newDate, unit);
          this.#syncAllElements();
          this.#cursorPosition = 0;
        };

        switch (type) {
          case "days":
            if (this.#cursorPosition === 0) {
              setIntermediateValue(key);

              // When the user types a number greater than 3, we can assume they're done typing the day
              if (isCompleteDigit(type, number)) {
                setValue("days", number);
                this.#focusNextField(type);
              } else {
                this.#cursorPosition = 1;
              }
            } else {
              const typedValue = parseTyped(type, intermediateValue + key);
              // Between 1 and days in month for the current year
              setValue(
                "days",
                Math.min(typedValue, daysInMonth(this.#currentDate)),
              );
              // Remember the typed day, the month/year may not be entered yet
              registryEntry.pickedDay = typedValue;
              this.#focusNextField(type);
            }
            break;
          case "months":
            if (this.#cursorPosition === 0) {
              setIntermediateValue(key);

              // When the user types a number greater than 1, we can assume they're done typing the month
              if (isCompleteDigit(type, number)) {
                setValue("months", number - 1);
                this.#focusNextField(type);
              } else {
                this.#cursorPosition = 1;
              }
            } else {
              // Subtract 1 because JS months are 0-based
              setValue("months", parseTyped(type, intermediateValue + key) - 1);
              this.#focusNextField(type);
            }
            break;
          case "years":
            if (this.#cursorPosition < 4) {
              // Append the new digit and shift the digits to the left
              const newValue = intermediateValue + key;
              setIntermediateValue(newValue);
              this.#cursorPosition += 1;

              // When we have 4 digits, update the actual year
              if (this.#cursorPosition === 4) {
                setValue("years", parseTyped(type, newValue));
                this.#focusNextField(type);
              }
            }
            break;
          case "hours": {
            const isPM = this.#currentDate.getHours() >= 12;

            if (this.#cursorPosition === 0) {
              setIntermediateValue(key);

              // When the user types a number greater than 1/2 , we can assume they're done typing the hours
              if (isCompleteDigit(type, number, this.hour12)) {
                // If the current time is PM, we need to add 12 to the hours to keep it PM
                setValue(
                  "hours",
                  this.hour12 ? toHours24(number, isPM) : number,
                );
                this.#focusNextField(type);
                break;
              }

              this.#cursorPosition = 1;
            } else {
              const typedValue = parseTyped(
                type,
                intermediateValue + key,
                this.hour12,
              );

              // Keep AM/PM like before
              setValue(
                "hours",
                this.hour12 ? toHours24(typedValue, isPM) : typedValue,
              );
              this.#focusNextField(type);
            }
            break;
          }
          case "minutes":
          case "seconds":
            if (this.#cursorPosition === 0) {
              setIntermediateValue(key);

              // When the user types a number greater than 5, we can assume they're done typing the minutes
              if (isCompleteDigit(type, number)) {
                setValue(type, number);
                this.#focusNextField(type);
              } else {
                this.#cursorPosition = 1;
              }
            } else {
              setValue(type, parseTyped(type, intermediateValue + key));
              this.#focusNextField(type, 1);
            }
            break;
          case "milliseconds":
            if (this.#cursorPosition < 3) {
              const newValue = intermediateValue + key;
              setIntermediateValue(newValue);
              this.#cursorPosition += 1;

              if (this.#cursorPosition === 3) {
                setValue("milliseconds", parseTyped(type, newValue));
                this.#focusNextField(type);
              }
            }
            break;
        }
        break;
      }
      default:
        allowNativeEvent = true;
        break;
    }

    if (!allowNativeEvent) {
      e.preventDefault();
      e.stopPropagation();
    }

    this.#emitInputChange();
  }

  #handleClick(e: MouseEvent) {
    const target = e.target as HTMLInputElement;
    target.focus();
  }

  #handleFocus(target: HTMLInputElement) {
    target.setAttribute("aria-selected", "true");
    this.#cursorPosition = 0;
    this.#focusInside = true;

    // Submitting from the keyboard or requestSubmit() may leave focus in place.
    // Looked up on focus, as inputs can be registered before they are in a form.
    this.#submitListener?.();
    this.#submitListener = target.form
      ? addElementListener(
          target.form,
          "submit",
          () =>
            this.#registry.forEach((entry) =>
              this.#clearIntermediateState(entry),
            ),
          true,
        )
      : undefined;
  }

  #handleBlur(e: FocusEvent) {
    const target = e.target as HTMLInputElement;
    target.removeAttribute("aria-selected");
    if (e.relatedTarget === this.#rootElement) return;

    if (this.#findByInputElement(e.relatedTarget)) {
      // Allow synchronous focus moves within the group to settle.
      queueMicrotask(() => {
        const entry = this.#findByInputElement(target);
        if (entry && !target.matches(":focus"))
          this.#clearIntermediateState(entry);
      });
      return;
    }

    // A click can submit before the next animation frame.
    if (this.#focusInside) {
      this.#focusInside = false;
      this.#submitListener?.();
      this.#submitListener = undefined;
      this.#registry.forEach((entry) => this.#clearIntermediateState(entry));
      this.#pubsub.emit("blur", undefined);
    }
  }

  // Because the order of insertion is important for which field is selected when tabbing,
  // we need to sort the registry by the order of the input elements in the DOM.
  #sortRegistryByElements() {
    this.#registry = new Map(
      [...this.#registry.entries()].sort(([, a], [, b]) =>
        a.inputElement.compareDocumentPosition(b.inputElement) &
        (Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY)
          ? -1
          : 1,
      ),
    );
  }

  #syncAllElements() {
    this.#registry.forEach((entry) => this.#syncElement(entry.inputElement));
  }

  #getLimits(type: Exclude<DateType, "am/pm">): [min: number, max: number] {
    switch (type) {
      case "days":
        return [1, daysInMonth(this.#currentDate)];
      case "months":
        return [1, 12];
      case "years":
        return [1, MAX_YEAR];
      case "hours":
        return this.hour12 ? [1, 12] : [0, 23];
      case "minutes":
      case "seconds":
        return [0, 59];
      case "milliseconds":
        return [0, 999];
    }
  }

  #syncElement(element: HTMLInputElement) {
    const entry = this.#findByInputElement(element);

    if (!entry) return;

    const { type, shadowElement } = entry;

    const value = this.#getValue(type);

    // The limits can change while the value doesn't, e.g. the days of a month
    if (type !== "am/pm") {
      const [min, max] = this.#getLimits(type);
      element.setAttribute("aria-valuemin", String(min));
      element.setAttribute("aria-valuemax", String(max));
    }

    if (element.value === value) return;

    element.value = value;

    if (type !== "am/pm") {
      // removes leading zeroes
      element.setAttribute("aria-valuenow", value.replace(/^0/, ""));
    }

    if (shadowElement.textContent !== value) {
      shadowElement.textContent = value || element.placeholder;
    }
  }

  #createListeners(element: HTMLInputElement, type: DateType) {
    const listeners = [
      addElementListener(element, "keydown", (e) => this.#handleKeyDown(e)),
      addElementListener(element, "click", (e) => this.#handleClick(e)),
      addElementListener(element, "focus", () => this.#handleFocus(element)),
      addElementListener(element, "focusout", (e) => this.#handleBlur(e)),
    ];

    if (this.wheelControl && type !== "am/pm") {
      listeners.push(
        addElementListener(element, "wheel", (e) => {
          e.preventDefault();

          // Finish a half typed value first, like the arrow keys do
          const registryEntry = this.#registry.get(type);
          if (registryEntry) this.#clearIntermediateState(registryEntry);

          const step = Math.sign(e.deltaY);
          this.#setUserDate(this.#stepDate(step, type, this.wrapAround), type);
          this.#syncAllElements();
        }),
      );
    }

    return listeners;
  }

  /** Caps a date to minDate/maxDate and, for ranges, the bounds from the other end. */
  #clampDate(date: Date): Date {
    const userMin = this.minDate === $NOW ? new Date() : this.minDate;
    const userMax = this.maxDate === $NOW ? new Date() : this.maxDate;

    const minDate = [userMin, this.#rangeMinDate]
      .filter((bound) => bound !== undefined)
      .reduce<Date | undefined>(
        (acc, bound) => (!acc || bound > acc ? bound : acc),
        undefined,
      );
    const maxDate = [userMax, this.#rangeMaxDate]
      .filter((bound) => bound !== undefined)
      .reduce<Date | undefined>(
        (acc, bound) => (!acc || bound < acc ? bound : acc),
        undefined,
      );

    if (minDate && date < minDate) return minDate;
    if (maxDate && date > maxDate) return maxDate;
    return date;
  }

  /**
   * Whoever writes here owns the date, but this class owns the editing state --
   * a cleared segment, a half typed value, the date a partial entry is based
   * on. So an external write only reconciles when it changes the value;
   * writing back what is already being edited leaves the edit alone.
   */
  #setExternalDate(date: Date | undefined) {
    const nextTimestamp = date ? this.#clampDate(date).getTime() : undefined;

    if (nextTimestamp === undefined) {
      if (this.#reportingEmpty) return;
      if (this.#timestamp === undefined && this.#getInputState() === "empty")
        return;

      this.#prevTimestamp = undefined;
      this.#resetSegments({ unset: true });
      this.#setDate(undefined);
      this.#syncAllElements();
      return;
    }

    if (this.#timestamp === nextTimestamp) {
      // Unchanged, but a cleared segment may still need repainting.
      this.#syncAllElements();
      return;
    }

    // The date the partial entry is based on, so the edit is unanswered.
    if (
      this.#timestamp === undefined &&
      this.#prevTimestamp === nextTimestamp
    ) {
      return;
    }

    this.#prevTimestamp = undefined;
    this.#resetSegments({ unset: false });
    this.#setDate(new Date(nextTimestamp));
    this.#syncAllElements();
  }

  #resetSegments({ unset }: { unset: boolean }) {
    this.#cursorPosition = 0;
    this.#registry.forEach((entry) => {
      entry.intermediateValue = "";
      entry.pickedDay = undefined;
      entry.isUnset = unset && !this.disallowPartial;
    });
  }

  /**
   * Kept apart from minDate/maxDate so reactive option updates cannot drop the
   * range constraint.
   * @internal
   */
  public setRangeBound(bound: "min" | "max", date: Date | undefined) {
    if (bound === "min") {
      this.#rangeMinDate = date;
    } else {
      this.#rangeMaxDate = date;
    }

    if (isTimestamp(this.#timestamp)) {
      this.#setDate(new Date(this.#timestamp));
    }
  }

  /**
   * Sets a date changed by user input on the given field and keeps track of
   * the day the user picked.
   */
  #setUserDate(date: Date, type: DateType) {
    const days = this.#registry.get("days");

    if (days) {
      if (type === "months" || type === "years") {
        days.pickedDay ??= this.#currentDate.getDate();
        date = set(date, "days", Math.min(days.pickedDay, daysInMonth(date)));
      } else if (
        type === "days" ||
        date.getDate() !== this.#currentDate.getDate()
      ) {
        // Time edits only count once they move the date to another day
        days.pickedDay = date.getDate();
      }
    }

    this.#setDate(date);
  }

  #setDate(date: Date | undefined) {
    if (!date) {
      if (this.#timestamp !== undefined) {
        this.#timestamp = undefined;
        this.#emittedTimestamp = undefined;
        this.#report(undefined, () =>
          this.#pubsub.emit("changeDate", undefined),
        );
      }
    } else {
      const validatedDate = this.#clampDate(date);
      const newTimestamp = validatedDate.getTime();
      this.#timestamp = newTimestamp;
      this.#prevTimestamp = undefined;

      // A partial edit may already hold this timestamp without emitting it.
      if (this.isCompleted() && this.#emittedTimestamp !== newTimestamp) {
        this.#emittedTimestamp = newTimestamp;
        this.#pubsub.emit("changeDate", validatedDate);
      }
    }

    // Finishing an edit can change the input state even if the date stayed put.
    this.#emitInputChange();
  }

  /**
   *
   * @returns {Boolean} Whether the next field was focused or not
   */
  #focusNextField(type: DateType, offset = 1, wrap?: boolean): boolean {
    const types = [...this.#registry.keys()];
    const index = types.indexOf(type);

    const nextIndex = wrap
      ? types[(index + offset + types.length) % types.length]
      : types[index + offset];
    if (nextIndex) this.#registry.get(nextIndex)?.inputElement.focus();

    if (
      wrap &&
      ((index === 0 && offset <= -1) ||
        (index === types.length - 1 && offset >= 1))
    ) {
      this.#pubsub.emit("focusWrap", offset === -1 ? "start" : "end");
    }

    return !!nextIndex;
  }
}

export default TimescapeManager;
