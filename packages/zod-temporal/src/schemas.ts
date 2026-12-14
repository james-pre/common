// SPDX-License-Identifier: LGPL-3.0-or-later
/* eslint-disable no-redeclare */
import * as z from 'zod';
import { ZodType } from 'zod';
import { compareTemporal, type ZodCheckTemporalParams } from './checks.js';
import type { ZodIssueInvalidTemporal } from './errors.js';
import { isTemporalName, temporalJSONSchema } from './json-schema.js';
import type * as temporal from './types.js';
import type { TemporalClass, TemporalName } from './types.js';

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

export const ZodTemporal: z.core.$constructor<ZodTemporal> = /*@__PURE__*/ z.core.$constructor(
	'ZodTemporal',
	(inst, def) => {
		z.core.$ZodType.init(inst, def);

		inst._zod.parse = payload => {
			const input = payload.value;

			try {
				payload.value = def.class.from(input);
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

		inst.min = (value, params) => inst.check(compareTemporal(def.class, value, [0, 1], params));
		inst.max = (value, params) => inst.check(compareTemporal(def.class, value, [0, -1], params));
		inst.before = (value, params) => inst.check(compareTemporal(def.class, value, [-1], params));
		inst.after = (value, params) => inst.check(compareTemporal(def.class, value, [1], params));
		inst.equals = (value, params) => inst.check(compareTemporal(def.class, value, [0], params));

		const { bag } = inst._zod;
		inst.minimum = bag.minimum ?? null;
		inst.maximum = bag.maximum ?? null;
	}
);

export type ZodTemporalParams<Schema extends ZodTemporal = ZodTemporal> = z.core.Params<
	Schema,
	NonNullable<Schema['_zod']['isst']>,
	'type' | 'checks' | 'error' | 'class'
>;

function create<Schema extends ZodTemporal>(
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
