// SPDX-License-Identifier: LGPL-3.0-or-later
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

export interface PackageJSON {
	name?: string;
	version?: string;
	private?: boolean;
	workspaces?: string[] | { packages?: string[] };
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
	peerDependencies?: Record<string, string>;
	optionalDependencies?: Record<string, string>;
	[key: string]: unknown;
}

export const dependencyFields = [
	'dependencies',
	'devDependencies',
	'peerDependencies',
	'optionalDependencies',
] as const;

export function readPackage(dir: string): PackageJSON {
	return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as PackageJSON;
}

/** Write the `package.json` in `dir`, keeping the indentation of the existing one. */
export function writePackage(dir: string, pkg: PackageJSON): void {
	const path = join(dir, 'package.json');
	const indent = /^[ \t]+(?=")/m.exec(readFileSync(path, 'utf8'))?.[0] ?? '\t';
	writeFileSync(path, JSON.stringify(pkg, null, indent) + '\n');
}

export interface Workspace {
	/**
	 * Its release tags start with this. It is the name of the workspace's directory,
	 * or for a workspace inside another one, that workspace's ID and the path between them, like `tasks/mobile`.
	 */
	id: string;
	/** The package's name, or its ID when it has none. */
	name: string;
	version: string | null;
	/** The workspace's directory, relative to the root. */
	path: string;
	private: boolean;
}

/** The closest directory at or above `from` with a `package.json` that declares workspaces. */
export function findRoot(from: string = process.cwd()): string {
	for (let dir = resolve(from); ; dir = dirname(dir)) {
		if (existsSync(join(dir, 'package.json')) && readPackage(dir).workspaces) return dir;
		if (dirname(dir) == dir) throw new Error(`no package.json with workspaces at or above ${from}`);
	}
}

/** The workspaces declared by the `package.json` in `root`, sorted by path. */
export function listWorkspaces(root: string): Workspace[] {
	const { workspaces } = readPackage(root);
	const patterns = (Array.isArray(workspaces) ? workspaces : workspaces?.packages) ?? [];

	const paths = globSync(
		patterns.filter(pattern => !pattern.startsWith('!')),
		{ cwd: root, exclude: patterns.filter(pattern => pattern.startsWith('!')).map(pattern => pattern.slice(1)) }
	);

	const list: Workspace[] = [];
	const ids = new Map<string, Workspace>();

	for (const path of paths.filter(path => existsSync(join(root, path, 'package.json'))).sort()) {
		const pkg = readPackage(join(root, path));
		const parent = list.findLast(ws => contains(ws.path, path));
		const id = parent ? parent.id + '/' + relative(parent.path, path).split(sep).join('/') : basename(path);

		const existing = ids.get(id);
		if (existing) throw new Error(`${existing.path} and ${path} would both have the ID '${id}'`);

		const workspace = { id, name: pkg.name ?? id, version: pkg.version ?? null, path, private: !!pkg.private };
		ids.set(id, workspace);
		list.push(workspace);
	}

	return list;
}

/** Whether `path` is inside the directory `parent`, but not `parent` itself. */
export function contains(parent: string, path: string): boolean {
	return path.startsWith(parent + sep);
}
