// SPDX-License-Identifier: LGPL-3.0-or-later
/* eslint-disable no-redeclare */
import * as z from 'zod';
import type { TemporalComparison, ZodIssueInvalidTemporal } from './errors.js';
import type { TemporalClass, TemporalCompareOptions } from './types.js';

export type TemporalOrder = -1 | 0 | 1;

const pointComparisons = {
	[-1]: 'before',
	0: 'equal',
	1: 'after',
} as const satisfies Record<TemporalOrder, TemporalComparison>;

const durationComparisons = {
	[-1]: 'shorter',
	0: 'equal',
	1: 'longer',
} as const satisfies Record<TemporalOrder, TemporalComparison>;

export interface ZodCheckTemporalDef<Like = unknown, Instance = unknown> extends z.core.$ZodCheckDef {
	check: 'temporal_compare';
	class: TemporalClass<Like, Instance>;
	value: Like;
	/** The results of `class.compare(input, value)` that pass. */
	results: TemporalOrder[];
	options?: TemporalCompareOptions;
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

		const comparisons = def.class.name == 'Duration' ? durationComparisons : pointComparisons;

		inst._zod.onattach.push(schema => {
			const { bag } = schema._zod;
			if (def.results.includes(0) && def.results.includes(1)) bag.minimum = def.class.from(def.value);
			if (def.results.includes(0) && def.results.includes(-1)) bag.maximum = def.class.from(def.value);
		});

		inst._zod.check = payload => {
			let result: number | undefined;
			try {
				result = def.class.compare(payload.value, def.value, def.options);
			} catch {
				// An input that cannot be compared leaves `result` undefined.
			}

			if (result !== undefined && result !== -1 && result !== 0 && result !== 1)
				throw new Error('Invalid temporal comparison result: ' + result);

			if (result !== undefined && def.results.includes(result)) return;

			const issue: z.core.$ZodRawIssue<ZodIssueInvalidTemporal> = {
				code: 'invalid_temporal',
				expected: def.results.map(order => comparisons[order]).join(' or '),
				received: result === undefined ? 'incomparable' : comparisons[result],
				origin: def.class.name,
				input: payload.value,
				inst,
			};

			(payload.issues as z.core.$ZodRawIssue<z.core.$ZodIssueBase>[]).push(issue);
		};
	}
);

export type ZodCheckTemporalParams = z.core.CheckParams<
	ZodCheckTemporal,
	'class' | 'results' | 'value' | 'when' | 'options'
>;

/**
 * Checks that comparing the input with `value` gives one of `results`.
 * @throws RangeError if `value` can't be compared, such as a duration with years and no `relativeTo`.
 */
export function compareTemporal<Like, Instance>(
	Class: TemporalClass<Like, Instance>,
	value: Like,
	results: TemporalOrder[],
	params?: string | ZodCheckTemporalParams,
	options?: TemporalCompareOptions
): ZodCheckTemporal<Like, Instance> {
	try {
		Class.compare(value, value, options);
	} catch (cause) {
		const display = typeof value == 'string' ? value : JSON.stringify(value);
		throw new RangeError(`Can't compare ${Class.name} values with ${display}`, { cause });
	}

	return new ZodCheckTemporal({
		check: 'temporal_compare',
		class: Class,
		value,
		results,
		options,
		...z.core.util.normalizeParams(params),
	}) as ZodCheckTemporal<Like, Instance>;
}
