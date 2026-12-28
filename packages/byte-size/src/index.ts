// SPDX-License-Identifier: LGPL-3.0-or-later

const prefixes = ['K', 'M', 'G', 'T', 'P', 'E'] as const;
type Prefix = (typeof prefixes)[number];

/** Units that are powers of 1024 */
export type BinaryUnit = `${Prefix}iB`;
/** Units that are powers of 1000 */
export type DecimalUnit = `${Prefix}B`;
export type ByteUnit = 'B' | BinaryUnit | DecimalUnit;

/** Smallest to largest */
export const binaryUnits = prefixes.map(prefix => `${prefix}iB` as const) as readonly BinaryUnit[];
/** Smallest to largest */
export const decimalUnits = prefixes.map(prefix => `${prefix}B` as const) as readonly DecimalUnit[];

interface UnitInfo {
	bytes: bigint;
	/** The most digits after the decimal point that an exact amount in this unit can have */
	digits: number;
}

const units = new Map<ByteUnit, UnitInfo>([
	['B', { bytes: 1n, digits: 0 }],
	...binaryUnits.map((unit, i) => [unit, { bytes: 1024n ** BigInt(i + 1), digits: 10 * (i + 1) }] as const),
	...decimalUnits.map((unit, i) => [unit, { bytes: 1000n ** BigInt(i + 1), digits: 3 * (i + 1) }] as const),
]);

/** Units are checked in this order, so earlier ones are preferred when amounts are equally short */
const displayOrder: readonly ByteUnit[] = [...binaryUnits.toReversed(), ...decimalUnits.toReversed(), 'B'];

const unitNames = new Map(units.keys().map(unit => [unit.toLowerCase(), unit]));

function unitInfo(unit: ByteUnit): UnitInfo {
	const info = units.get(unit);
	if (!info) throw new RangeError(`Unknown unit: ${unit}`);
	return info;
}

/** The largest binary unit that is not larger than `bytes`, ignoring its sign */
function largestUnit(bytes: bigint): ByteUnit {
	const magnitude = bytes < 0n ? -bytes : bytes;
	return binaryUnits.findLast(unit => magnitude >= unitInfo(unit).bytes) ?? 'B';
}

function totalOf(bytes: bigint, unit: ByteUnit): number {
	const { bytes: divisor } = unitInfo(unit);
	return Number(bytes / divisor) + Number(bytes % divisor) / Number(divisor);
}

const pattern = /^(?<whole>\d+)(?:\.(?<fraction>\d+))?\s*(?<unit>[a-z]*)$/i;

function parseUnit(text: string, strict: boolean): ByteUnit | undefined {
	const name = text.toLowerCase();
	return unitNames.get(name) ?? (strict ? undefined : unitNames.get(name + (name ? 'ib' : 'b')));
}

function parse(text: string, strict: boolean = false): bigint {
	const { whole, fraction = '', unit = '' } = pattern.exec(text.trim())?.groups ?? {};
	const name = whole && parseUnit(unit, strict);
	if (!name || (fraction && !unit)) throw new RangeError(`Invalid byte size: ${text}`);
	return (BigInt(whole + fraction) * unitInfo(name).bytes) / 10n ** BigInt(fraction.length);
}

/** Formats `bytes` as an amount of `unit`, rounding half up and leaving out trailing zeros */
function amountText(bytes: bigint, unit: UnitInfo, digits: number): string {
	const scale = 10n ** BigInt(digits);
	const scaled = (2n * bytes * scale + unit.bytes) / (2n * unit.bytes);
	const fraction = (scaled % scale).toString().padStart(digits, '0').replace(/0+$/, '');
	return (scaled / scale).toString() + (fraction && '.' + fraction);
}

/** An object with `bytes` can be another `ByteSize` or a structured clone of one */
export type ByteSizeLike = string | number | bigint | { readonly bytes: bigint };

export interface ByteSizeParseOptions {
	/** Whether to reject numbers and strings without a full unit */
	strict?: boolean;
}

/** Anything `BigInt()` can convert, including a `ByteSize` */
export type BigIntCoercible = string | number | bigint | boolean | ByteSize;

export interface ByteSizeFormatOptions {
	/** Defaults to the largest binary unit that is not larger than the size, or the one with the shortest text when exact */
	unit?: ByteUnit;
	/** The most digits after the decimal point. Without this, the text is exact. */
	maximumFractionDigits?: number;
}

export interface ByteSizeLocaleOptions extends Omit<Intl.NumberFormatOptions, 'style' | 'unit'> {
	/** Defaults to the largest binary unit that is not larger than the size */
	unit?: ByteUnit;
}

/** `Intl` only has names for these units */
const intlUnits: Partial<Record<ByteUnit, string>> = {
	KB: 'kilobyte',
	MB: 'megabyte',
	GB: 'gigabyte',
	TB: 'terabyte',
	PB: 'petabyte',
};

/** An immutable, exact amount of bytes */
export class ByteSize {
	readonly bytes: bigint;

	/** @throws RangeError if `bytes` is negative */
	constructor(bytes: bigint) {
		if (typeof bytes != 'bigint') throw new TypeError('The number of bytes must be a bigint');
		if (bytes < 0n) throw new RangeError(`Byte sizes can not be negative: ${bytes}`);
		this.bytes = bytes;
		Object.freeze(this);
	}

	equals(other: ByteSizeLike): boolean {
		return this.bytes == ByteSize.from(other).bytes;
	}

	add(other: ByteSizeLike): ByteSize {
		return new ByteSize(this.bytes + ByteSize.from(other).bytes);
	}

	/** @throws RangeError if `other` is larger */
	subtract(other: ByteSizeLike): ByteSize {
		return new ByteSize(this.bytes - ByteSize.from(other).bytes);
	}

	/** The size in `unit`, including any fraction */
	total(unit: ByteUnit): number {
		return totalOf(this.bytes, unit);
	}

	toString({ unit, maximumFractionDigits }: ByteSizeFormatOptions = {}): string {
		if (maximumFractionDigits !== undefined) {
			unit ??= largestUnit(this.bytes);
			return `${amountText(this.bytes, unitInfo(unit), maximumFractionDigits)} ${unit}`;
		}

		const exact = (unit: ByteUnit) => amountText(this.bytes, unitInfo(unit), unitInfo(unit).digits);
		if (unit) return `${exact(unit)} ${unit}`;

		const [text, shortest] = displayOrder
			.filter(unit => unit == 'B' || this.bytes >= unitInfo(unit).bytes)
			.map(unit => [exact(unit), unit] as const)
			.reduce((best, current) => (current[0].length < best[0].length ? current : best));
		return `${text} ${shortest}`;
	}

	/** Formats the size for display, with at most 2 digits after the decimal point by default */
	toLocaleString(locales?: Intl.LocalesArgument, options?: ByteSizeLocaleOptions): string {
		return ByteSize.format(this, locales, options);
	}

	/** The exact text without the space before the unit */
	toJSON(): string {
		return this.toString().replace(' ', '');
	}

	toPostgres() {
		return this.bytes;
	}

	valueOf(): bigint {
		return this.bytes;
	}

	/**
	 * Numbers, bigints and strings without a unit are bytes.
	 * `KB` is 1000 bytes, while `KiB` and `K` are 1024.
	 * A fraction of a byte in a string is rounded down.
	 * @throws RangeError if `like` is not a valid size, including numbers that are not safe integers
	 */
	static from(like: ByteSizeLike, options?: ByteSizeParseOptions): ByteSize {
		if (like instanceof ByteSize) return like;
		switch (typeof like) {
			case 'bigint':
				return new ByteSize(like);
			case 'number':
				if (options?.strict) throw new TypeError(`Missing a unit: ${like}`);
				if (!Number.isSafeInteger(like)) throw new RangeError(`Not a safe integer: ${like}`);
				return new ByteSize(BigInt(like));
			case 'string':
				return new ByteSize(parse(like, options?.strict));
			case 'object':
				if (like) return new ByteSize(like.bytes);
		}
		throw new TypeError('Can not convert to a byte size: ' + String(like));
	}

	static compare(one: ByteSizeLike, two: ByteSizeLike): -1 | 0 | 1 {
		const [a, b] = [ByteSize.from(one).bytes, ByteSize.from(two).bytes];
		return a < b ? -1 : a > b ? 1 : 0;
	}

	/** Formats an amount of bytes for display, with at most 2 digits after the decimal point by default. It can be negative. */
	static format(value: BigIntCoercible, locales?: Intl.LocalesArgument, options: ByteSizeLocaleOptions = {}): string {
		const bytes = BigInt(value as bigint);
		const { unit = largestUnit(bytes), ...rest } = options;
		const intlUnit = intlUnits[unit];
		const text = totalOf(bytes, unit).toLocaleString(locales, {
			maximumFractionDigits: Math.max(2, rest.minimumFractionDigits ?? 0),
			...rest,
			...(intlUnit && { style: 'unit', unit: intlUnit }),
		});
		return intlUnit ? text : `${text} ${unit}`;
	}

	static sum(values: Iterable<ByteSizeLike>): ByteSize {
		let total = 0n;
		for (const value of values) {
			total += ByteSize.from(value).bytes;
		}
		return new ByteSize(total);
	}
}

export default ByteSize;
