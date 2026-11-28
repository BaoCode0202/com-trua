import { useRef, useState, type KeyboardEvent } from 'react';
import type { FieldParseResult } from '@client/lib/admin/form-input';

interface InlineFieldOptions<T> {
  /** Giá trị đang lưu trong database, đã đổi ra chữ để hiện trong ô. */
  serverText: string;
  parse: (text: string) => FieldParseResult<T>;
  /** Giá trị đọc được có giống giá trị đang lưu không (giống thì không gửi). */
  isUnchanged: (value: T) => boolean;
  /** Lưu; trả về true khi thành công. */
  save: (value: T) => Promise<boolean>;
}

export interface InlineField {
  text: string;
  error: string | null;
  onChange: (text: string) => void;
  onBlur: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Ô sửa ngay trong bảng (giá hôm nay, số suất): gõ xong rời ô hoặc bấm Enter thì kiểm tra và lưu
 * nếu đã đổi; sai thì báo lỗi dưới ô, không gửi; Esc thì bỏ phần đang gõ.
 */
export function useInlineField<T>({
  serverText,
  parse,
  isUnchanged,
  save,
}: InlineFieldOptions<T>): InlineField {
  // null = không sửa gì, ô hiện giá trị đang lưu.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Chữ đang được lưu: Enter rồi rời ô ngay thì không gửi lần thứ hai.
  const savingTextRef = useRef<string | null>(null);

  async function commit(): Promise<void> {
    if (draft === null || draft === savingTextRef.current) return;
    const parsed = parse(draft);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(null);
    if (isUnchanged(parsed.value)) {
      setDraft(null);
      return;
    }
    const committed = draft;
    savingTextRef.current = committed;
    const isSaved = await save(parsed.value);
    savingTextRef.current = null;
    // Lưu xong mà người dùng đã gõ tiếp thì giữ phần mới gõ.
    if (isSaved) setDraft((current) => (current === committed ? null : current));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      void commit();
    }
    if (event.key === 'Escape' && draft !== null) {
      setDraft(null);
      setError(null);
    }
  }

  return {
    text: draft ?? serverText,
    error,
    onChange: (text) => {
      setDraft(text);
      setError(null);
    },
    onBlur: () => {
      void commit();
    },
    onKeyDown,
  };
}
