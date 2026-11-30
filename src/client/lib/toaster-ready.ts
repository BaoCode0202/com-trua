// Toaster (sonner) tải riêng, không nằm trong bundle trang chủ. Toast gọi trước khi Toaster gắn
// vào trang thì sonner không hiện, nên showToast chờ tín hiệu này rồi mới gửi.

let markReady: () => void = () => {};

export const toasterReady = new Promise<void>((resolve) => {
  markReady = resolve;
});

/** Toaster gọi khi đã gắn vào trang (sau khi sonner đã lắng nghe). */
export function markToasterReady(): void {
  markReady();
}
