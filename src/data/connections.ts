// The links for Connections (decision 253): drafted pairs (opposites, same meaning, actions,
// replies, parts) between course words, and links read off the course itself (plurals, groups,
// pictures, word families). Only learned words take part.

import type { Link } from '../engine/connections';
import { db, type KinyaDb } from './db';
import { loadFamilies } from './families';
import seed from './seed/connections.json';

interface DraftPair {
  kind: 'opposite' | 'similar' | 'action' | 'reply' | 'part';
  a: string;
  b: string;
}

/** The topic tags used as groups, with how they are named. */
export const GROUPS: Readonly<Record<string, string>> = {
  animals: '🐾 animals',
  food: '🍲 food',
  family: '👪 family',
  colours: '🎨 colours',
  clothes: '👕 clothes',
  body: '🖐️ body',
  weather: '🌦️ weather',
  church: '⛪ church',
  school: '🏫 school',
  farming: '🌾 farming',
  health: '🩺 health',
  house: '🏠 house',
  time: '⏰ time',
  shopping: '🛒 shopping',
};

export async function loadLinks(d: KinyaDb = db): Promise<Link[]> {
  const [items, forms, reviews, families] = await Promise.all([
    d.items.toArray(),
    d.item_forms.toArray(),
    d.review_items.toArray(),
    loadFamilies(d),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const known = items.filter((i) => !i.retired && learned.has(i.id));
  const byBase = new Map(known.map((i) => [i.base, i]));
  const links: Link[] = [];

  for (const p of seed.pairs as DraftPair[]) {
    const a = byBase.get(p.a);
    const b = byBase.get(p.b);
    if (!a || !b) continue;
    links.push({
      kind: p.kind,
      id: `${p.kind}:${a.id}:${b.id}`,
      a: a.base,
      b: b.base,
      aEn: a.en,
      bEn: b.en,
      items: [a.id, b.id],
    });
  }

  const formsOf = new Map<string, typeof forms>();
  for (const f of forms)
    if (!f.retired) formsOf.set(f.item_id, [...(formsOf.get(f.item_id) ?? []), f]);
  for (const i of known) {
    if (i.kind !== 'word') continue;
    const own = formsOf.get(i.id) ?? [];
    const one = own.find((f) => f.number === 'singular') ?? own.find((f) => f.is_base);
    const many = own.find((f) => f.number === 'plural');
    if (i.word_type === 'noun' && one && many && one.text !== many.text)
      links.push({
        kind: 'plural',
        id: `plural:${i.id}`,
        a: one.text,
        b: many.text,
        aEn: one.en,
        bEn: many.en,
        items: [i.id],
      });
    if (i.emoji)
      links.push({
        kind: 'emoji',
        id: `emoji:${i.id}`,
        a: i.base,
        b: i.emoji,
        aEn: i.en,
        bEn: i.en,
        items: [i.id],
      });
    const groups = (i.tags ?? []).filter((t) => t in GROUPS);
    if (groups.length === 1) {
      const g = groups[0]!;
      links.push({
        kind: 'group',
        id: `group:${i.id}`,
        a: i.base,
        b: GROUPS[g]!,
        aEn: i.en,
        bEn: g,
        items: [i.id],
        tag: g,
      });
    }
  }

  families.families.forEach((f, n) => {
    const words = f.words.filter((w) => w.learned);
    for (let k = 0; k + 1 < words.length; k += 2) {
      const [a, b] = [words[k]!, words[k + 1]!];
      links.push({
        kind: 'family',
        id: `family:${a.itemId}:${b.itemId}`,
        a: a.base,
        b: b.base,
        aEn: a.en,
        bEn: b.en,
        items: [a.itemId, b.itemId],
        tag: `family${n}`,
      });
    }
  });
  return links;
}
