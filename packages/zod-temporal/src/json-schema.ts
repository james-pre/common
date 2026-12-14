// SPDX-License-Identifier: LGPL-3.0-or-later
import type * as z from 'zod';
import type { TemporalName } from './types.js';

type Schema = z.core.JSONSchema.BaseSchema;
type IO = 'input' | 'output';

/** The calendars ECMA-402 requires Temporal to support. */
const calendars = [
	'buddhist',
	'chinese',
	'coptic',
	'dangi',
	'ethioaa',
	'ethiopic',
	'gregory',
	'hebrew',
	'indian',
	'islamic-civil',
	'islamic-tbla',
	'islamic-umalqura',
	'iso8601',
	'japanese',
	'persian',
	'roc',
];

/** Years whose every day is within the range Temporal supports. */
const minimumYear = -271820;
const maximumYear = 275759;

const leapYearEnding = '(?:0[48]|[2468][048]|[13579][26])';
const leapCentury = '(?:[02468][048]|[13579][26])00';
const day = String.raw`(?:0[1-9]|[12]\d|3[01])`;
const hour = String.raw`(?:[01]\d|2[0-3])`;
const minute = String.raw`[0-5]\d`;
const offset = `[+-]${hour}:${minute}`;
const calendarId = `(?:${calendars.join('|')})`;
const timeZoneId = String.raw`(?:[A-Za-z_][\w+\-/]*|${offset})`;

/** Matches six-digit years from 0 to 275759 for `+`, and from 1 to 271820 for `-`. */
const extendedYear = String.raw`(?:\+(?:[01]\d{5}|2[0-6]\d{4}|27[0-4]\d{3}|275[0-6]\d{2}|2757[0-5]\d)|-(?!0{6})(?:[01]\d{5}|2[0-6]\d{4}|270\d{3}|271[0-7]\d{2}|2718[01]\d|271820))`;

function year(io: IO): string {
	return io == 'output' ? String.raw`(?:\d{4}|[+-]\d{6})` : String.raw`(?:\d{4}|${extendedYear})`;
}

/** In input, only matches days that exist. */
function date(io: IO): string {
	if (io == 'output') return `${year(io)}-(?:0[1-9]|1[0-2])-${day}`;

	const leapYear = String.raw`(?:\d{2}${leapYearEnding}|${leapCentury}|[+-]\d{4}${leapYearEnding}|[+-]\d{2}${leapCentury})`;
	const monthDay = String.raw`(?:(?:0[13578]|1[02])-${day}|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|02-(?:0[1-9]|1\d|2[0-8]))`;
	return `(?:${year(io)}-${monthDay}|(?=${year(io)}-02-29)${leapYear}-02-29)`;
}

/** Seconds are optional in input. */
function time(io: IO): string {
	const seconds = String.raw`:${minute}(?:\.\d{1,9})?`;
	return `${hour}:${minute}` + (io == 'output' ? seconds : `(?:${seconds})?`);
}

function calendar(io: IO): string {
	return String.raw`(?:\[${io == 'input' ? '!?' : ''}u-ca=${calendarId}\])?`;
}

/** Strings in the form `toJSON()` produces, with some relaxations for input. */
function pattern(name: TemporalName, io: IO): string {
	switch (name) {
		case 'Duration': {
			const digits = (field: string) =>
				io == 'output' ? String.raw`\d+` : String.raw`\d{1,${durationDigits[field]}}`;
			const unit = (field: string, designator: string) => `(?:${digits(field)}${designator})?`;
			return (
				(io == 'output' ? '-?' : '[+-]?')
				+ 'P(?=\\d|T\\d)'
				+ unit('years', 'Y')
				+ unit('months', 'M')
				+ unit('weeks', 'W')
				+ unit('days', 'D')
				+ '(?:T(?=\\d)'
				+ unit('hours', 'H')
				+ unit('minutes', 'M')
				+ String.raw`(?:${digits('seconds')}(?:\.\d{1,9})?S)?)?`
			);
		}
		case 'Instant':
			return `${date(io)}T${time(io)}` + (io == 'output' ? 'Z' : `(?:Z|${offset})`);
		case 'PlainDate':
			return date(io) + calendar(io);
		case 'PlainDateTime':
			return `${date(io)}T${time(io)}${calendar(io)}`;
		case 'PlainTime':
			return time(io);
		case 'PlainYearMonth':
			return io == 'output'
				? String.raw`${year(io)}-(?:0[1-9]|1[0-2])(?:-${day}\[u-ca=${calendarId}\])?`
				: `(?:${year(io)}-(?:0[1-9]|1[0-2])|${date(io)}${calendar(io)})`;
		case 'ZonedDateTime':
			return (
				`${date(io)}T${time(io)}`
				+ (io == 'output' ? offset : `(?:Z|${offset})?`)
				+ String.raw`\[${io == 'input' ? '!?' : ''}${timeZoneId}\]`
				+ calendar(io)
			);
	}
}

function integer(minimum: number, maximum: number): Schema {
	return { type: 'integer', minimum, maximum };
}

function dateProperties(): Record<string, Schema> {
	return { year: integer(minimumYear, maximumYear), month: integer(1, 12), day: integer(1, 31) };
}

function timeProperties(): Record<string, Schema> {
	return {
		hour: integer(0, 23),
		minute: integer(0, 59),
		second: integer(0, 59),
		millisecond: integer(0, 999),
		microsecond: integer(0, 999),
		nanosecond: integer(0, 999),
	};
}

/**
 * The most digits each duration field can have in input.
 * At these limits, the time fields together stay below the 2^53 seconds Temporal supports.
 */
const durationDigits: Record<string, number> = {
	years: 9,
	months: 9,
	weeks: 9,
	days: 10,
	hours: 11,
	minutes: 12,
	seconds: 15,
	milliseconds: 15,
	microseconds: 15,
	nanoseconds: 15,
};

/** Duration fields within `durationDigits`, all with the same sign. */
function durationObject(): Schema {
	const fields = (field: (name: string) => Schema) =>
		Object.fromEntries(Object.keys(durationDigits).map(name => [name, field(name)]));
	return {
		type: 'object',
		properties: fields(name => {
			const limit = 10 ** durationDigits[name] - 1;
			return integer(-limit, limit);
		}),
		additionalProperties: false,
		minProperties: 1,
		anyOf: [{ properties: fields(() => ({ minimum: 0 })) }, { properties: fields(() => ({ maximum: 0 })) }],
	};
}

/** The ISO calendar property bag `from()` accepts, if there is one. */
function object(name: TemporalName): Schema | undefined {
	const bag = (properties: Record<string, Schema>, required: string[]): Schema => ({
		type: 'object',
		properties,
		required,
		additionalProperties: false,
	});

	switch (name) {
		case 'Duration':
			return durationObject();
		case 'Instant':
			return;
		case 'PlainDate':
			return bag(dateProperties(), ['year', 'month', 'day']);
		case 'PlainDateTime':
			return bag({ ...dateProperties(), ...timeProperties() }, ['year', 'month', 'day']);
		case 'PlainTime':
			return { ...bag(timeProperties(), []), minProperties: 1 };
		case 'PlainYearMonth': {
			const { year, month } = dateProperties();
			return bag({ year, month }, ['year', 'month']);
		}
		case 'ZonedDateTime':
			return bag(
				{
					...dateProperties(),
					...timeProperties(),
					timeZone: { type: 'string', pattern: `^${timeZoneId}$` },
				},
				['year', 'month', 'day', 'timeZone']
			);
	}
}

export function isTemporalName(name: string): name is TemporalName {
	return [
		'Duration',
		'Instant',
		'PlainDate',
		'PlainDateTime',
		'PlainTime',
		'PlainYearMonth',
		'ZonedDateTime',
	].includes(name);
}

/** The JSON Schema for a Temporal type's input, or for its output as serialized by `toJSON()`. */
export function temporalJSONSchema(name: TemporalName, io: IO): Schema {
	const string: Schema = { type: 'string', pattern: `^${pattern(name, io)}$` };
	const bag = io == 'input' && object(name);
	return bag ? { anyOf: [string, bag] } : string;
}
