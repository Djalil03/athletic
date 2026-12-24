/**
 * A text as the search compares it: lower case, «ё» as «е» — the same as the API's
 * `exercise_search_text`, so «жим лежа» finds «Жим лёжа» in the admin lists too (task 063).
 */
export const searchText = (value: string): string => value.toLowerCase().replaceAll('ё', 'е');
