import { z } from 'zod';

// zod dùng chung cho mọi schema của app. Không cho zod biên dịch validator bằng `new Function`:
// CSP của trang chặn eval (public/_headers) và Cloudflare Workers cũng không cho, nên tắt từ đầu
// để zod khỏi thử (lần thử bị chặn vẫn bị trình duyệt báo là vi phạm CSP). Import zod từ file này.
z.config({ jitless: true });

export { z };
