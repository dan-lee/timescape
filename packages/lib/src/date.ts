import type { DateType } from "./index";

/** Unlike a truthiness check this accepts 0, the Unix epoch. */
export const isTimestamp = (timestamp?: number): timestamp is number =>
  timestamp !== undefined && !Number.isNaN(timestamp);

const daysInYearMonth = (year: number, month: number) => {
  // `new Date(year, …)` maps years 0-99 to 1900-1999, setFullYear doesn't
  const utc = new Date(0);
  utc.setUTCFullYear(year, month + 1, 0);
  const lastDay = utc.getUTCDate();

  // A time zone can skip the last day altogether, like Pacific/Kiritimati did
  // with Dec 31, 1994. It then overflows into the next month.
  const local = new Date(0);
  local.setFullYear(year, month, lastDay);
  return local.getDate() === lastDay ? lastDay : lastDay - 1;
};

/** Moves to another month, keeping the day unless the month is too short. */
const setYearMonth = (date: Date, year: number, month: number) => {
  date.setFullYear(
    year,
    month,
    Math.min(date.getDate(), daysInYearMonth(year, month)),
  );
};

export const daysInMonth = (date: Date) =>
  daysInYearMonth(date.getFullYear(), date.getMonth());

// Hopefully this can be replaced by the Temporal API in the future
export const add = (date: Date, type: DateType, amount: number) => {
  const newDate = new Date(date);

  switch (type) {
    case "days":
      newDate.setDate(newDate.getDate() + amount);
      break;
    case "months":
      setYearMonth(newDate, newDate.getFullYear(), newDate.getMonth() + amount);
      break;
    case "years":
      setYearMonth(newDate, newDate.getFullYear() + amount, newDate.getMonth());
      break;
    case "hours":
      newDate.setHours(newDate.getHours() + amount);
      break;
    case "minutes":
      newDate.setMinutes(newDate.getMinutes() + amount);
      break;
    case "seconds":
      newDate.setSeconds(newDate.getSeconds() + amount);
      break;
    case "milliseconds":
      newDate.setMilliseconds(newDate.getMilliseconds() + amount);
      break;
  }

  return newDate;
};

export const set = (date: Date, type: DateType, value: number) => {
  const newDate = new Date(date);

  switch (type) {
    case "days":
      newDate.setDate(value);
      break;
    case "months":
      setYearMonth(newDate, newDate.getFullYear(), value);
      break;
    case "years":
      setYearMonth(newDate, value, newDate.getMonth());
      break;
    case "hours":
      newDate.setHours(value);
      break;
    case "minutes":
      newDate.setMinutes(value);
      break;
    case "seconds":
      newDate.setSeconds(value);
      break;
    case "milliseconds":
      newDate.setMilliseconds(value);
      break;
    case "am/pm":
      newDate.setHours(value);
      break;
  }

  return newDate;
};

export const get = (date: Date, type: DateType) => {
  switch (type) {
    case "days":
      return date.getDate();
    case "months":
      return date.getMonth();
    case "years":
      return date.getFullYear();
    case "hours":
      return date.getHours();
    case "minutes":
      return date.getMinutes();
    case "seconds":
      return date.getSeconds();
    case "milliseconds":
      return date.getMilliseconds();
    case "am/pm":
      return date.getHours();
  }
};

export const toggleAmPm = (date: Date, force?: "am" | "pm"): Date => {
  const hours = date.getHours();

  if (force === undefined) {
    return add(date, "hours", hours >= 12 ? -12 : 12);
  }
  if (force === "am" && hours >= 12) {
    return add(date, "hours", -12);
  }
  if (force === "pm" && hours < 12) {
    return add(date, "hours", 12);
  }

  return date;
};

export const format = (
  date: Date,
  type: DateType,
  hour12?: boolean,
  digits: "numeric" | "2-digit" = "2-digit",
) => {
  const digitCount = digits === "2-digit" ? 2 : 1;

  switch (type) {
    case "years": {
      const year = date.getFullYear();

      return year < 0 ? year.toString() : String(year).padStart(4, "0");
    }
    case "months":
      return String(date.getMonth() + 1).padStart(digitCount, "0");
    case "days":
      return String(date.getDate()).padStart(digitCount, "0");
    case "hours": {
      const hours = hour12 ? date.getHours() % 12 || 12 : date.getHours();
      return String(hours).padStart(digitCount, "0");
    }
    case "minutes":
      return String(date.getMinutes()).padStart(2, "0");
    case "seconds":
      return String(date.getSeconds()).padStart(2, "0");
    case "milliseconds":
      return String(date.getMilliseconds()).padStart(3, "0");
    case "am/pm":
      return date.getHours() < 12 ? "AM" : "PM";
  }
};
