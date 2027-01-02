interface Searchable {
  work: { title: string; authors: { name: string }[] };
}

/** Lower case without accents, so "paramo" finds "Páramo". */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Every word typed must appear in the title or an author's name. */
export function searchBooks<T extends Searchable>(entries: T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return entries.filter(({ work }) => {
    const text = fold([work.title, ...work.authors.map((author) => author.name)].join(' '));
    return words.every((word) => text.includes(word));
  });
}
