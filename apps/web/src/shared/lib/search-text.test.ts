import { describe, expect, it } from 'vitest';
import { searchText } from './search-text';

describe('searchText', () => {
  it('«лежа» and «лёжа» are one word, whatever the case', () => {
    expect(searchText('Жим лёжа')).toContain(searchText('жим лежа'));
    expect(searchText('ЁЛКА')).toBe('елка');
  });
});
