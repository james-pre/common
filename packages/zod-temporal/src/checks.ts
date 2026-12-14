// SPDX-License-Identifier: LGPL-3.0-or-later
/* eslint-disable no-redeclare */
import * as z from 'zod';
import type { TemporalComparison, ZodIssueInvalidTemporal } from './errors.js';
import type { TemporalClass } from './types.js';

export type TemporalOrder = -1 | 0 | 1;

const comparisons = {
	[-1]: 'before',
	0: 'equal',
	1: 'after',
} as const satisfies Record<TemporalOrder, TemporalComparison>;

export interface ZodCheckTemporalDef<Like = unknown, Instance = unknown> extends z.core.$ZodCheckDef {
	check: 'temporal_compare';
	class: TemporalClass<Like, Instance>;
	value: Like;
	/** The results of `class.compare(input, value)` that pass. */
	results: TemporalOrder[];
}

export interface ZodCheckTemporalInternals<Like = unknown, Instance = unknown> extends z.core
	.$ZodCheckInternals<Instance> {
	def: ZodCheckTemporalDef<Like, Instance>;
	issc: ZodIssueInvalidTemporal;
}

export interface ZodCheckTemporal<Like = unknown, Instance = unknown> extends z.core.$ZodCheck<Instance> {
	_zod: ZodCheckTemporalInternals<Like, Instance>;
}

export const ZodCheckTemporal: z.core.$constructor<ZodCheckTemporal> = /*@__PURE__*/ z.core.$constructor(
	'ZodCheckTemporal',
	(inst, def) => {
		z.core.$ZodCheck.init(inst, def);

		inst._zod.onattach.push(schema => {
			const { bag } = schema._zod;
			if (def.results.includes(0) && def.results.includes(1)) bag.minimum = def.class.from(def.value);
			if (def.results.includes(0) && def.results.includes(-1)) bag.maximum = def.class.from(def.value);
		});

		inst._zod.check = payload => {
			const result = def.class.compare(payload.value, def.value);

			if (result !== -1 && result !== 0 && result !== 1)
				throw new Error('Invalid temporal comparison result: ' + result);

			if (def.results.includes(result)) return;

			const issue: z.core.$ZodRawIssue<ZodIssueInvalidTemporal> = {
				code: 'invalid_temporal',
				expected: def.results.map(order => comparisons[order]).join(' or '),
				received: comparisons[result],
				origin: def.class.name,
				input: payload.value,
				inst,
			};

			(payload.issues as z.core.$ZodRawIssue<z.core.$ZodIssueBase>[]).push(issue);
		};
	}
);

export type ZodCheckTemporalParams = z.core.CheckParams<ZodCheckTemporal, 'class' | 'results' | 'value' | 'when'>;

/** Checks that comparing the input with `value` gives one of `results`. */
export function compareTemporal<Like, Instance>(
	Class: TemporalClass<Like, Instance>,
	value: Like,
	results: TemporalOrder[],
	params?: string | ZodCheckTemporalParams
): ZodCheckTemporal<Like, Instance> {
	return new ZodCheckTemporal({
		check: 'temporal_compare',
		class: Class,
		value,
		results,
		...z.core.util.normalizeParams(params),
	}) as ZodCheckTemporal<Like, Instance>;
}
