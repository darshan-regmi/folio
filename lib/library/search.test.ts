import { describe, expect, it } from 'vitest';

import { searchBooks } from './search';

const books = [{ work: { title: 'Pedro Páramo', authors: [{ name: 'Juan Rulfo' }] } }];

describe('library search', () => {
  it('matches title and author words, ignoring case and accents', () => {
    expect(searchBooks(books, 'paramo RULFO')).toEqual(books);
  });

  it('returns nothing for a blank query or a word that is missing', () => {
    expect(searchBooks(books, '  ')).toEqual([]);
    expect(searchBooks(books, 'pedro stoner')).toEqual([]);
  });
});
