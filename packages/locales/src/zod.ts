// SPDX-License-Identifier: LGPL-3.0-or-later
import type { $replace, $ZodRegistry, $ZodType } from 'zod/v4/core';

/**
 * Translation metadata for a schema.
 * Augment it to attach other metadata using the same registry.
 */
export interface ZodInfo {
	/**
	 * Translation key for this schema
	 */
	key?: string;
	/**
	 * Key prefix for objects, enums, and literal collections
	 * @example
	 * ```ts
	 * const Duck = z.object({
	 * 	name: z.string(),
	 * 	type: z.literal(['mallard', 'gadwall', 'pintail']).register(locales.zod, { key: 'duck.type', prefix: 'duck_type' }),
	 * }).register(locales.zod, { key: 'animals.duck', prefix: 'duck' });
	 *
	 * locales.text('duck.name'); // 'Duck Name'
	 * locales.text('duck_type.mallard') // 'Mallard'
	 * ```
	 */
	prefix?: string;
}

/**
 * A registry that behaves like the one `z.registry()` creates, without loading Zod.
 * Zod only calls `add` when a schema is registered, and reads `_idmap` when generating JSON Schema.
 */
class Registry implements $ZodRegistry<ZodInfo> {
	declare _meta: ZodInfo;
	declare _schema: $ZodType;
	_map = new WeakMap<$ZodType, ZodInfo>();
	_idmap = new Map<string, $ZodType>();

	add<S extends $ZodType>(schema: S, meta?: $replace<ZodInfo, S>): this {
		this._map.set(schema, meta as ZodInfo);
		if (meta && typeof meta == 'object' && 'id' in meta) this._idmap.set(meta.id as string, schema);
		return this;
	}

	clear(): this {
		this._map = new WeakMap();
		this._idmap = new Map();
		return this;
	}

	remove(schema: $ZodType): this {
		const meta = this._map.get(schema);
		if (meta && typeof meta == 'object' && 'id' in meta) this._idmap.delete(meta.id as string);
		this._map.delete(schema);
		return this;
	}

	/** Gets a schema's metadata, including what it inherits from the schema it was derived from, except `id`. */
	get<S extends $ZodType>(schema: S): $replace<ZodInfo, S> | undefined {
		const parent = schema._zod.parent;
		if (!parent) return this._map.get(schema);

		const inherited: Record<string, unknown> = { ...this.get(parent) };
		delete inherited.id;
		const merged = { ...inherited, ...this._map.get(schema) };
		return Object.keys(merged).length ? merged : undefined;
	}

	has(schema: $ZodType): boolean {
		return this._map.has(schema);
	}
}

/**
 * Zod registry for attaching translation keys to schemas
 */
export default new Registry() as $ZodRegistry<ZodInfo>;
