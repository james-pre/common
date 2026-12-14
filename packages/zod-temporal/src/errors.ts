// SPDX-License-Identifier: LGPL-3.0-or-later
import type * as z from 'zod';
import type { TemporalName } from './types.js';

export type TemporalComparison = 'before' | 'equal' | 'after' | 'shorter' | 'longer';

export interface ZodIssueInvalidTemporal<Input = unknown> extends z.core.$ZodIssueBase {
	readonly code: 'invalid_temporal';
	readonly expected: string;
	readonly received: TemporalComparison | 'incomparable';
	readonly origin: TemporalName | (string & {});
	readonly input?: Input;
}

/**
 * Formats `invalid_temporal` issues in English, deferring every other issue to the locale.
 * Pass it to `z.config({ customError })`.
 */
export function customError(issue: z.core.$ZodRawIssue<z.core.$ZodIssueBase>): string | undefined {
	if (issue.code !== 'invalid_temporal') return;
	const { origin, expected, received } = issue as z.core.$ZodRawIssue<ZodIssueInvalidTemporal>;
	const actual = received == 'incomparable' ? 'it could not be compared' : `it was ${received}`;
	return `Invalid ${origin}: expected value to be ${expected} but ${actual}`;
}
