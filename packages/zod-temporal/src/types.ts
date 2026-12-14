// SPDX-License-Identifier: LGPL-3.0-or-later

export type TemporalName =
	'Duration' | 'Instant' | 'PlainDate' | 'PlainDateTime' | 'PlainTime' | 'PlainYearMonth' | 'ZonedDateTime';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Constructor<Name extends TemporalName> =
	typeof globalThis.Temporal extends Record<Name, infer Class> ? Class : any;

type InstanceOf<Name extends TemporalName> =
	Constructor<Name> extends { from(item: any, ...rest: any[]): infer Instance } ? Instance : any;

type LikeOf<Name extends TemporalName> =
	Constructor<Name> extends { from(item: infer Like, ...rest: any[]): any } ? Like : any;
/* eslint-enable @typescript-eslint/no-explicit-any */

export type Duration = InstanceOf<'Duration'>;
export type DurationLike = LikeOf<'Duration'>;
export type Instant = InstanceOf<'Instant'>;
export type InstantLike = LikeOf<'Instant'>;
export type PlainDate = InstanceOf<'PlainDate'>;
export type PlainDateLike = LikeOf<'PlainDate'>;
export type PlainDateTime = InstanceOf<'PlainDateTime'>;
export type PlainDateTimeLike = LikeOf<'PlainDateTime'>;
export type PlainTime = InstanceOf<'PlainTime'>;
export type PlainTimeLike = LikeOf<'PlainTime'>;
export type PlainYearMonth = InstanceOf<'PlainYearMonth'>;
export type PlainYearMonthLike = LikeOf<'PlainYearMonth'>;
export type ZonedDateTime = InstanceOf<'ZonedDateTime'>;
export type ZonedDateTimeLike = LikeOf<'ZonedDateTime'>;

/** The starting point for comparing durations with years, months, or weeks. */
export type DurationRelativeTo = PlainDateLike | ZonedDateTimeLike;

export interface TemporalCompareOptions {
	relativeTo?: DurationRelativeTo;
}

export interface TemporalClass<Like, Instance> {
	readonly name: string;
	from(like: Like): Instance;
	compare(one: Like, two: Like, options?: TemporalCompareOptions): number;
}
