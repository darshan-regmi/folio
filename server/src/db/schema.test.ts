import { describe, expect, it } from 'vitest';

import {
  AUTHOR_ROLES,
  EDITION_FORMATS,
  OWNERSHIP_STATUS,
  READING_STATUS,
  SHELF_SORT_MODES,
  VISIBILITY,
} from '@folio/shared';

import {
  authorRoleEnum,
  editionFormatEnum,
  ownershipStatusEnum,
  readingStatusEnum,
  shelfSortModeEnum,
  visibilityEnum,
} from './schema';

describe('database enums match shared contracts', () => {
  it('visibility', () => {
    expect(visibilityEnum.enumValues).toEqual([...VISIBILITY]);
  });

  it('ownership status', () => {
    expect(ownershipStatusEnum.enumValues).toEqual([...OWNERSHIP_STATUS]);
  });

  it('reading status', () => {
    expect(readingStatusEnum.enumValues).toEqual([...READING_STATUS]);
  });

  it('edition format', () => {
    expect(editionFormatEnum.enumValues).toEqual([...EDITION_FORMATS]);
  });

  it('shelf sort mode', () => {
    expect(shelfSortModeEnum.enumValues).toEqual([...SHELF_SORT_MODES]);
  });

  it('author role', () => {
    expect(authorRoleEnum.enumValues).toEqual([...AUTHOR_ROLES]);
  });
});
