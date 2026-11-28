// Tìm món trong thư viện: không phân biệt hoa thường, gõ không dấu vẫn ra ("ga rang" → "Gà rang").

const COMBINING_MARKS = /[̀-ͯ]/g;

/** Chữ thường, bỏ dấu tiếng Việt (cả "đ"), gộp khoảng trắng. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** `text` có chứa `query` không, sau khi đã bỏ dấu và hoa thường. Ô tìm trống thì khớp tất cả. */
export function matchesSearch(text: string, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery === '') return true;
  return normalizeSearchText(text).includes(normalizedQuery);
}
