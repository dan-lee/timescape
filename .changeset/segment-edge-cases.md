---
"timescape": patch
---

Fix date and time edge cases:

- `wrapAround` with `hour12` no longer turns PM into AM (1 PM → 2 PM instead of 2 AM, 11 AM → 12 PM instead of 12 AM)
- `wrapAround` no longer changes the next larger field if the `step` is larger than the field's range
- Typing `24` as the hour sets midnight of the same day instead of moving on to the next day
- The Unix epoch (`new Date(0)`) is no longer treated as an empty date
- Changing the month or year no longer moves to the wrong day, month or year if the time zone skipped the last day of that month (e.g. December 1994 in `Pacific/Kiritimati`)
- Leaving the day or month after typing only `0` sets the first day or month instead of moving to the previous month or year
- Leaving the hour after typing only `0` or `1` keeps PM in 12-hour mode
- Using the wheel on the AM/PM field with `wrapAround` no longer changes the year
- Using the wheel on a half typed value finishes that value first instead of discarding the wheel step later
- Arrow keys and wheel stop at the year 9999
- `aria-valuemin`/`aria-valuemax` follow the current month's length and `hour12`
- Leaving a half typed field shows the value that was set, e.g. `01` instead of `00`
- The first arrow key on an empty field works with `snapToStep`
- Milliseconds are no longer lost when typed while other fields are empty
- `changeDate` is emitted when cleared fields are filled with the same values again
