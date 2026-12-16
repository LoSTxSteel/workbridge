// Search box helpers. Kept pure so they can be checked.

/** Letters, numbers and a few safe marks only, so the text can't break the database filter. null = too short to search. */
export function cleanQuery(raw: string): string | null {
  const q = raw.normalize("NFKC").replace(/[^\p{L}\p{N} @.'&/-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return q.length >= 2 ? q : null;
}

/** A PostgREST "or" filter: any of these columns contains the words. */
export const orFilter = (cols: string[], q: string) => cols.map((c) => `${c}.ilike."*${q}*"`).join(",");
