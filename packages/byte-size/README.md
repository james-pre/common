# @james-pre/byte-size

An immutable, exact type for amounts of bytes, modeled after [Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal).

```ts
import ByteSize from '@james-pre/byte-size';

const limit = ByteSize.from('1.5 GiB');

limit.bytes; // 1610612736n
limit.total('MiB'); // 1536
limit.equals('1536 MiB'); // true
ByteSize.compare('1 KB', '1 KiB'); // -1

JSON.stringify({ limit }); // {"limit":"1.5GiB"}
```

`ByteSize.from` takes a `ByteSizeLike`: a string, a number or bigint of bytes, or another `ByteSize`. Units are not case sensitive, and `KB` is always 1000 bytes while `KiB` is 1024. Strings can also have a shortened binary unit like `5M`, or no unit for bytes like `123`. With `{ strict: true }`, numbers and strings without a full unit are rejected.

## Arithmetic

```ts
limit.add('512 MiB'); // 2 GiB
limit.subtract('512 MiB'); // 1 GiB
```

Sizes can't be negative, so `subtract` throws a `RangeError` if the other size is larger.

## Formatting

`toString()` is exact, using the unit that results in the shortest text. `toJSON()` is the same without the space. Options are for displaying a size:

```ts
const size = ByteSize.from(123_456_789);

size.toString(); // 123456789 B
size.toString({ maximumFractionDigits: 1 }); // 117.7 MiB
size.toString({ unit: 'MB', maximumFractionDigits: 1 }); // 123.5 MB
size.toLocaleString('de'); // 117,74 MiB
```

`ByteSize.format` does the same as `toLocaleString` for anything `BigInt()` takes, including negative amounts:

```ts
ByteSize.format(123_456_789); // 117.74 MiB
ByteSize.format(-2048n); // -2 KiB
```

## Comparing

`valueOf()` returns the bytes, so `<` and `>` work between sizes. Like any object, a `ByteSize` of zero is truthy and `==` checks for the same object, so use `bytes` or `equals`:

```ts
if (limit.bytes && size > limit) throw new Error('Too large');
```

## Zod

`@james-pre/byte-size/zod` has a [Zod](https://zod.dev) schema, which parses into a `ByteSize`:

```ts
import * as z from 'zod';
import { byteSize } from '@james-pre/byte-size/zod';

const Config = z.object({
	max_size: byteSize().min('1 KiB').max('1 GiB').prefault('25 MiB'),
});
```

It has `min`, `max`, `gt`, and `lt` checks, and exposes the bounds from `min` and `max` as `minimum` and `maximum`. Use `byteSize().strict()` to reject numbers and strings without a full unit, such as for files where a number would be ambiguous.
