const WORD_SEPARATORS = /[\s._-]+/;
const WHITESPACE = /\s+/;
const EMAIL_DOMAIN = /@.*$/;

// Cùng thứ tự với trigger tạo hồ sơ `handle_new_user` (migration 001).
const METADATA_NAME_KEYS = ['full_name', 'name'] as const;

/**
 * Họ tên Google có sẵn trong phiên đăng nhập. Dùng tạm khi chưa đọc được hồ sơ, để chỗ hiện tên
 * không phải hiện email trước rồi mới đổi. Trả về null khi phiên không có tên.
 */
export function getMetadataName(
  metadata: Readonly<Record<string, unknown>> | undefined,
): string | null {
  for (const key of METADATA_NAME_KEYS) {
    const value = metadata?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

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
