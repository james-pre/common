// SPDX-License-Identifier: LGPL-3.0-or-later
/* eslint-disable no-redeclare */
import * as z from 'zod';
import { ZodType } from 'zod';
import { compareTemporal, type TemporalOrder, type ZodCheckTemporalParams } from './checks.js';
import type { ZodIssueInvalidTemporal } from './errors.js';
import { isTemporalName, temporalJSONSchema } from './json-schema.js';
import type * as temporal from './types.js';
import type { TemporalClass, TemporalCompareOptions, TemporalName } from './types.js';

/** Zod treats kinds it does not know as leaf schemas. */
const kind = 'temporal' as z.core.$ZodTypeDef['type'];

export interface ZodTemporalDef<Like = unknown, Instance = unknown> extends z.core.$ZodTypeDef {
	class: TemporalClass<Like, Instance>;
}

export interface ZodTemporalInternals<Like = unknown, Instance = unknown> extends z.core.$ZodTypeInternals<
	Instance,
	Like
> {
	def: ZodTemporalDef<Like, Instance>;
	isst: z.core.$ZodIssueInvalidType | ZodIssueInvalidTemporal;
	bag: z.core.util.LoosePartial<{
		minimum: Instance;
		maximum: Instance;
	}>;
}

/** The parts of a Temporal schema shared by every type. */
type TemporalSchema<Like = unknown, Instance = unknown> = z._ZodType<ZodTemporalInternals<Like, Instance>> & {
	minimum: Instance | null;
	maximum: Instance | null;
};

export interface ZodTemporal<Like = unknown, Instance = unknown> extends z._ZodType<
	ZodTemporalInternals<Like, Instance>
> {
	/** Requires the input to be equal to or after `value`. */
	min(value: Like, params?: string | ZodCheckTemporalParams): this;
	/** Requires the input to be equal to or before `value`. */
	max(value: Like, params?: string | ZodCheckTemporalParams): this;
	before(value: Like, params?: string | ZodCheckTemporalParams): this;
	after(value: Like, params?: string | ZodCheckTemporalParams): this;
	equals(value: Like, params?: string | ZodCheckTemporalParams): this;

	minimum: Instance | null;
	maximum: Instance | null;
}

/** Sets up parsing, JSON Schema, and bounds, returning a function that adds a comparison check. */
function initialize<Like, Instance, Schema extends TemporalSchema<Like, Instance>>(
	inst: Schema,
	def: ZodTemporalDef<Like, Instance>,
	options?: TemporalCompareOptions
) {
	z.core.$ZodType.init(inst, def);

	inst._zod.parse = payload => {
		const input = payload.value;

		try {
			payload.value = def.class.from(input as Like);
		} catch {
			payload.issues.push({ code: 'invalid_type', expected: 'temporal', input, inst });
		}

		return payload;
	};

	ZodType.init(inst, def);

	inst._zod.processJSONSchema = (context, json, params) => {
		const { name } = def.class;
		if (isTemporalName(name)) {
			Object.assign(json, temporalJSONSchema(name, context.io));
			return;
		}

		z.core.handleUnrepresentable(inst, context, json, params, `${name} cannot be represented in JSON Schema`);
	};

	const { bag } = inst._zod;
	inst.minimum = bag.minimum ?? null;
	inst.maximum = bag.maximum ?? null;

	return (value: Like, results: TemporalOrder[], params?: string | ZodCheckTemporalParams): Schema =>
		inst.check(compareTemporal(def.class, value, results, params, options));
}

export const ZodTemporal: z.core.$constructor<ZodTemporal> = /*@__PURE__*/ z.core.$constructor(
	'ZodTemporal',
	(inst, def) => {
		const compare = initialize(inst, def);
		inst.min = (value, params) => compare(value, [0, 1], params);
		inst.max = (value, params) => compare(value, [0, -1], params);
		inst.before = (value, params) => compare(value, [-1], params);
		inst.after = (value, params) => compare(value, [1], params);
		inst.equals = (value, params) => compare(value, [0], params);
	}
);

type AnyTemporalSchema = z._ZodType<ZodTemporalInternals>;

export type ZodTemporalParams<Schema extends AnyTemporalSchema = ZodTemporal> = z.core.Params<
	Schema,
	NonNullable<Schema['_zod']['isst']>,
	'type' | 'checks' | 'error' | 'class'
>;

function create<Schema extends AnyTemporalSchema>(
	Class: z.core.$constructor<Schema>,
	name: TemporalName,
	params?: string | ZodTemporalParams<Schema>
): Schema {
	return new Class({
		type: kind,
		class: Temporal[name],
		...z.core.util.normalizeParams(params),
	});
}

export interface ZodDurationDef extends ZodTemporalDef<temporal.DurationLike, temporal.Duration> {
	/** Required to compare durations with years, months, or weeks. */
	relativeTo?: temporal.DurationRelativeTo;
}

export interface ZodDurationInternals extends ZodTemporalInternals<temporal.DurationLike, temporal.Duration> {
	def: ZodDurationDef;
}

export interface ZodDuration extends z._ZodType<ZodDurationInternals> {
	/** Requires the input to be equal to or longer than `value`. */
	min(value: temporal.DurationLike, params?: string | ZodCheckTemporalParams): this;
	/** Requires the input to be equal to or shorter than `value`. */
	max(value: temporal.DurationLike, params?: string | ZodCheckTemporalParams): this;
	/** Requires the input to be shorter than `value`. */
	lt(value: temporal.DurationLike, params?: string | ZodCheckTemporalParams): this;
	/** Requires the input to be longer than `value`. */
	gt(value: temporal.DurationLike, params?: string | ZodCheckTemporalParams): this;
	equals(value: temporal.DurationLike, params?: string | ZodCheckTemporalParams): this;

	minimum: temporal.Duration | null;
	maximum: temporal.Duration | null;
}

export const ZodDuration: z.core.$constructor<ZodDuration> = /*@__PURE__*/ z.core.$constructor(
	'ZodDuration',
	(inst, def) => {
		const options = { relativeTo: def.relativeTo };
		const check = initialize(inst, def, options);

		/** @throws RangeError if `value` has years, months, or weeks and there is no `relativeTo`. */
		const compare = (
			value: temporal.DurationLike,
			results: TemporalOrder[],
			params?: string | ZodCheckTemporalParams
		) => {
			try {
				def.class.compare(value, 'PT0S', options);
			} catch (cause) {
				const display = typeof value == 'string' ? value : JSON.stringify(value);
				throw new RangeError(`Can't compare Duration values with ${display}`, { cause });
			}
			return check(value, results, params);
		};

		inst.min = (value, params) => compare(value, [0, 1], params);
		inst.max = (value, params) => compare(value, [0, -1], params);
		inst.lt = (value, params) => compare(value, [-1], params);
		inst.gt = (value, params) => compare(value, [1], params);
		inst.equals = (value, params) => compare(value, [0], params);
	}
);

export function duration(params?: string | ZodTemporalParams<ZodDuration>): ZodDuration {
	return create(ZodDuration, 'Duration', params);
}

export type ZodInstant = ZodTemporal<temporal.InstantLike, temporal.Instant>;
export const ZodInstant: z.core.$constructor<ZodInstant> = /*@__PURE__*/ z.core.$constructor(
	'ZodInstant',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function instant(params?: string | ZodTemporalParams<ZodInstant>): ZodInstant {
	return create(ZodInstant, 'Instant', params);
}

export type ZodPlainDate = ZodTemporal<temporal.PlainDateLike, temporal.PlainDate>;
export const ZodPlainDate: z.core.$constructor<ZodPlainDate> = /*@__PURE__*/ z.core.$constructor(
	'ZodPlainDate',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function plainDate(params?: string | ZodTemporalParams<ZodPlainDate>): ZodPlainDate {
	return create(ZodPlainDate, 'PlainDate', params);
}

export type ZodPlainDateTime = ZodTemporal<temporal.PlainDateTimeLike, temporal.PlainDateTime>;
export const ZodPlainDateTime: z.core.$constructor<ZodPlainDateTime> = /*@__PURE__*/ z.core.$constructor(
	'ZodPlainDateTime',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function plainDateTime(params?: string | ZodTemporalParams<ZodPlainDateTime>): ZodPlainDateTime {
	return create(ZodPlainDateTime, 'PlainDateTime', params);
}

export type ZodPlainTime = ZodTemporal<temporal.PlainTimeLike, temporal.PlainTime>;
export const ZodPlainTime: z.core.$constructor<ZodPlainTime> = /*@__PURE__*/ z.core.$constructor(
	'ZodPlainTime',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function plainTime(params?: string | ZodTemporalParams<ZodPlainTime>): ZodPlainTime {
	return create(ZodPlainTime, 'PlainTime', params);
}

export type ZodPlainYearMonth = ZodTemporal<temporal.PlainYearMonthLike, temporal.PlainYearMonth>;
export const ZodPlainYearMonth: z.core.$constructor<ZodPlainYearMonth> = /*@__PURE__*/ z.core.$constructor(
	'ZodPlainYearMonth',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function plainYearMonth(params?: string | ZodTemporalParams<ZodPlainYearMonth>): ZodPlainYearMonth {
	return create(ZodPlainYearMonth, 'PlainYearMonth', params);
}

export type ZodZonedDateTime = ZodTemporal<temporal.ZonedDateTimeLike, temporal.ZonedDateTime>;
export const ZodZonedDateTime: z.core.$constructor<ZodZonedDateTime> = /*@__PURE__*/ z.core.$constructor(
	'ZodZonedDateTime',
	(inst, def) => ZodTemporal.init(inst, def)
);

export function zonedDateTime(params?: string | ZodTemporalParams<ZodZonedDateTime>): ZodZonedDateTime {
	return create(ZodZonedDateTime, 'ZonedDateTime', params);
}
