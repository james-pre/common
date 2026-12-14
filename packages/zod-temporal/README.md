# @james-pre/zod-temporal

[Zod](https://zod.dev) schemas for [Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) types, parsed from [RFC 9557](https://www.rfc-editor.org/rfc/rfc9557) strings, Temporal objects, or property bags.

```ts
import * as z from 'zod';
import * as zt from '@james-pre/zod-temporal';

const Event = z.object({
	name: z.string(),
	date: zt.plainDate().min('2026-01-01'),
	start: zt.zonedDateTime(),
});

Event.parse({ name: 'Launch', date: '2026-03-14', start: '2026-03-14T09:00:00-05:00[America/Chicago]' });
```

| Schema                | Input                         | Output                    |
| --------------------- | ----------------------------- | ------------------------- |
| `zt.duration()`       | `Temporal.DurationLike`       | `Temporal.Duration`       |
| `zt.instant()`        | `Temporal.InstantLike`        | `Temporal.Instant`        |
| `zt.plainDate()`      | `Temporal.PlainDateLike`      | `Temporal.PlainDate`      |
| `zt.plainDateTime()`  | `Temporal.PlainDateTimeLike`  | `Temporal.PlainDateTime`  |
| `zt.plainTime()`      | `Temporal.PlainTimeLike`      | `Temporal.PlainTime`      |
| `zt.plainYearMonth()` | `Temporal.PlainYearMonthLike` | `Temporal.PlainYearMonth` |
| `zt.zonedDateTime()`  | `Temporal.ZonedDateTimeLike`  | `Temporal.ZonedDateTime`  |

Each schema has `min`, `max`, `before`, `after`, and `equals` checks, and exposes the bounds from `min` and `max` as `minimum` and `maximum`. Use `z.instanceof(Temporal.PlainDate)` instead to only accept existing Temporal objects.

## Durations

`zt.duration()` has `lt` and `gt` checks in place of `before` and `after`. Comparing durations with years, months, or weeks needs a starting point:

```ts
zt.duration({ relativeTo: '2026-01-01' }).max('P1M');
```

Without `relativeTo`, a bound with those units throws a `RangeError`, and an input with them fails every check with an `invalid_temporal` issue whose `received` is `incomparable`.

## Errors

A failed bound check raises an `invalid_temporal` issue. Zod's locales don't know about this code and fall back to `Invalid input`, so this package provides an English message:

```ts
z.config({ customError: zt.customError });
```

## Requirements

Temporal is available globally in Node.js 26 and later. In other runtimes, load a polyfill like [`temporal-polyfill/global`](https://www.npmjs.com/package/temporal-polyfill) before creating schemas.
