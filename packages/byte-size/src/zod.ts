// SPDX-License-Identifier: LGPL-3.0-or-later
/* eslint-disable no-redeclare */
import * as z from 'zod';
import { ZodType } from 'zod';
import { ByteSize, type ByteSizeLike, type ByteSizeParseOptions } from './index.js';

/** Zod treats kinds it does not know as leaf schemas. */
const kind = 'byte_size' as z.core.$ZodTypeDef['type'];

export type StrictByteSizeLike = Exclude<ByteSizeLike, number>;

export interface ZodByteSizeDef extends z.core.$ZodTypeDef, ByteSizeParseOptions {}

export interface ZodByteSizeInternals<Input = ByteSizeLike> extends z.core.$ZodTypeInternals<ByteSize, Input> {
	def: ZodByteSizeDef;
	isst: z.core.$ZodIssueInvalidType;
	bag: z.core.util.LoosePartial<{
		minimum: ByteSize;
		maximum: ByteSize;
	}>;
}

export type ZodByteSizeCheckParams =
	string | { message?: string; error?: string | z.core.$ZodErrorMap; abort?: boolean };

export interface ZodByteSize<Input = ByteSizeLike> extends z._ZodType<ZodByteSizeInternals<Input>> {
	/** Requires the input to be at least `value`. */
	min(value: ByteSizeLike, params?: ZodByteSizeCheckParams): this;
	/** Requires the input to be at most `value`. */
	max(value: ByteSizeLike, params?: ZodByteSizeCheckParams): this;
	/** Requires the input to be larger than `value`. */
	gt(value: ByteSizeLike, params?: ZodByteSizeCheckParams): this;
	/** Requires the input to be smaller than `value`. */
	lt(value: ByteSizeLike, params?: ZodByteSizeCheckParams): this;

	/** Rejects numbers and strings without a full unit. */
	strict(): ZodByteSize<StrictByteSizeLike>;
	/** Accepts numbers and strings without a unit as bytes, and `5M` as `5 MiB`. This is the default. */
	loose(): ZodByteSize;

	/** The bound from `min` */
	minimum: ByteSize | null;
	/** The bound from `max` */
	maximum: ByteSize | null;
}

type Bound = 'minimum' | 'maximum';

function compare(
	bound: Bound,
	like: ByteSizeLike,
	inclusive: boolean,
	params?: ZodByteSizeCheckParams
): z.core.$ZodCheck<ByteSize> {
	const limit = ByteSize.from(like);
	/** What `ByteSize.compare` returns for sizes outside the bound */
	const outside = bound == 'minimum' ? -1 : 1;

	const check = {
		_zod: {
			def: { check: 'byte_size', ...z.core.util.normalizeParams(params) },
			onattach: [
				(schema: z.core.$ZodType) => {
					if (!inclusive) return;
					const { bag } = schema._zod as ZodByteSizeInternals;
					const current = bag[bound];
					if (!current || ByteSize.compare(limit, current) == -outside) bag[bound] = limit;
				},
			],
			check(payload: z.core.ParsePayload<ByteSize>) {
				const order = ByteSize.compare(payload.value, limit);
				if (order != outside && (inclusive || order != 0)) return;
				payload.issues.push({
					code: bound == 'minimum' ? 'too_small' : 'too_big',
					origin: 'size',
					// Messages include this, so it needs a unit
					[bound]: limit,
					inclusive,
					input: payload.value,
					inst: check,
					continue: !check._zod.def.abort,
				} as unknown as z.core.$ZodRawIssue);
			},
		},
	} as unknown as z.core.$ZodCheck<ByteSize>;

	return check;
}

export const ZodByteSize: z.core.$constructor<ZodByteSize> = /*@__PURE__*/ z.core.$constructor(
	'ZodByteSize',
	(inst, def) => {
		z.core.$ZodType.init(inst, def);

		inst._zod.parse = payload => {
			const input = payload.value as unknown;

			try {
				payload.value = ByteSize.from(input as ByteSizeLike, def);
			} catch {
				payload.issues.push({
					code: 'invalid_type',
					expected: 'byte size',
					input,
					inst,
				} as unknown as z.core.$ZodRawIssue);
			}

			return payload;
		};

		ZodType.init(inst, def);

		inst._zod.processJSONSchema = (_, json) => {
			Object.assign(
				json,
				def.strict
					? { type: 'string', pattern: String.raw`^\d+(?:\.\d+)? ?(?:[KMGTPE]i?)?B$` }
					: {
							anyOf: [
								{
									type: 'string',
									pattern: String.raw`^\d+(?:(?:\.\d+)? ?(?:(?:[KMGTPE]i?)?B|[KMGTPE]))?$`,
								},
								{ type: 'integer', minimum: 0 },
							],
						}
			);
		};

		const { bag } = inst._zod;
		inst.minimum = bag.minimum ?? null;
		inst.maximum = bag.maximum ?? null;

		inst.min = (value, params) => inst.check(compare('minimum', value, true, params));
		inst.max = (value, params) => inst.check(compare('maximum', value, true, params));
		inst.gt = (value, params) => inst.check(compare('minimum', value, false, params));
		inst.lt = (value, params) => inst.check(compare('maximum', value, false, params));
		inst.strict = () =>
			inst.clone({ ...inst._zod.def, strict: true }) as unknown as ZodByteSize<StrictByteSizeLike>;
		inst.loose = () => inst.clone({ ...inst._zod.def, strict: false });
	}
);

export type ZodByteSizeParams = z.core.Params<
	ZodByteSize,
	z.core.$ZodIssueInvalidType,
	'type' | 'checks' | 'error' | 'strict'
>;

/** Parses anything `ByteSize.from` takes into a `ByteSize` */
export function byteSize(params?: string | ZodByteSizeParams): ZodByteSize {
	return new ZodByteSize({ type: kind, ...z.core.util.normalizeParams(params) });
}

export default byteSize;

export function isZodByteSize(schema: z.core.$ZodType): schema is ZodByteSize {
	return (schema._zod.def.type as string) == 'byte_size';
}
