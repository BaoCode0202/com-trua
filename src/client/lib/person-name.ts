const WORD_SEPARATORS = /[\s._-]+/;
const WHITESPACE = /\s+/;
const EMAIL_DOMAIN = /@.*$/;

/**
 * Tên gọi trong lời chào ("Bảo ơi,"): từ ĐẦU TIÊN của họ tên. Tên Google ở công ty theo kiểu
 * "Tên Họ", VD "Bảo Phạm Gia" → "Bảo" (Baro chốt 28/11/2026, PLAN mục 14.5).
 * Trả về null khi không có tên dùng được, để nơi gọi tự chọn lời chào chung.
 */
export function getGivenName(fullName: string | null | undefined): string | null {
  const firstWord = fullName?.trim().split(WHITESPACE)[0];
  return firstWord ? firstWord : null;
}

/**
 * Hai chữ cái viết tắt cho ô avatar, từ họ tên hoặc từ email: "Lan Nguyễn" → "LN",
 * "lan.nguyen@ticketbox.vn" → "LN". Chỉ có một từ thì lấy một chữ; chuỗi rỗng trả về rỗng.
 */
export function getInitials(nameOrEmail: string): string {
  const words = nameOrEmail.replace(EMAIL_DOMAIN, '').split(WORD_SEPARATORS).filter(Boolean);
  if (words.length === 0) return '';

  const first = Array.from(words[0])[0];
  if (words.length === 1) return first.toLocaleUpperCase('vi');

  const last = Array.from(words[words.length - 1])[0];
  return `${first}${last}`.toLocaleUpperCase('vi');
}
