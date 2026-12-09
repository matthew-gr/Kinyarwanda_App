// Rebuilding the seed snapshots from the drafting scripts without losing what they don't make
// (decision 279): emoji added by migration, phrases from another script, Verb Builder forms of
// later levels. Pure, so the scripts and the tests share it.

/**
 * The snapshot's rows as they are, since fixes made after a draft live there (migrations, the
 * admin editor); a built row only adds fields the snapshot's row lacks. Then the rows the script
 * built that are new. `kept` lists the snapshot's rows the script didn't build, so the script
 * can say what it carried over.
 */
export function keepSnapshot<T extends { id: string }>(
  built: readonly T[],
  old: readonly T[],
): { rows: T[]; kept: T[] } {
  const before = new Map(old.map((r) => [r.id, r]));
  const ids = new Set(built.map((r) => r.id));
  const rows = built.map((r) => {
    const was = before.get(r.id);
    if (!was) return r;
    const missing = Object.entries(r).filter(([k]) => !(k in was));
    return { ...was, ...Object.fromEntries(missing) } as T;
  });
  const kept = old.filter((r) => !ids.has(r.id));
  return { rows: [...rows, ...kept], kept };
}

/**
 * Stops a drafting script before it writes over a snapshot that already exists, unless run with
 * --rebuild (decision 279): Supabase is the course's source of truth, and the snapshot carries
 * its later fixes.
 */
export function mayRebuild(exists: boolean, args: readonly string[], file: string): boolean {
  if (!exists || args.includes('--rebuild')) return true;
  console.error(
    `${file} exists and carries fixes made since the drafts (migrations, the admin editor). Change the course with a migration instead. To redraft anyway, run with --rebuild: rows already in the snapshot stay as they are, and only new rows and fields are added.`,
  );
  return false;
}
