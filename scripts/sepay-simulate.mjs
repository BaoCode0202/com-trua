#!/usr/bin/env node
// Giả lập một giao dịch SePay gửi tới webhook của app (PLAN mục 11.4), để thử trang thanh toán mà
// không cần chuyển tiền thật. Script ký đúng như SePay: HMAC-SHA256 của `{timestamp}.{body}`.
//
// Secret lấy từ biến môi trường SEPAY_WEBHOOK_SECRET, hoặc từ file .dev.vars (không bao giờ nhận
// qua tham số dòng lệnh, để không lưu vào lịch sử terminal). Id giao dịch giả là số ÂM, không bao
// giờ trùng id thật của SePay. Giao dịch giả được GHI THẬT vào database của URL đích.
//
// Dùng:
//   node scripts/sepay-simulate.mjs --code CMA7K2Q9 --amount 124000 --account 0123456789
//          --url https://com-trua.comnhaminh.workers.dev   (bắt buộc, không có mặc định)
//   ... --id -1764466560123   (gửi lại đúng giao dịch đó để thử chống ghi trùng)
//   Thêm --yes để gửi thật; không có --yes thì chỉ in ra những gì sẽ gửi.
//
// Lưu ý: giả lập tiền về muộn, chuyển trùng, chuyển thừa sẽ sinh dòng "cần hoàn tiền" GIẢ (id âm)
// trong database. Đừng chuyển hoàn cho những dòng đó.

import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const ORDER_CODE = /^CM[A-Z0-9]{6}$/;

function fail(message) {
  console.error(`Lỗi: ${message}`);
  process.exit(1);
}

function readSecret() {
  const fromEnv = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    const line = readFileSync('.dev.vars', 'utf8')
      .split('\n')
      .find((entry) => entry.startsWith('SEPAY_WEBHOOK_SECRET='));
    const value = line?.slice('SEPAY_WEBHOOK_SECRET='.length).trim().replace(/^"|"$/g, '');
    if (value) return value;
  } catch {
    // Không có .dev.vars: báo lỗi ở dưới.
  }
  fail('chưa có SEPAY_WEBHOOK_SECRET (đặt biến môi trường hoặc điền vào .dev.vars).');
}

/** "YYYY-MM-DD HH:mm:ss" theo giờ Việt Nam, như SePay gửi. */
function vnNow() {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString();
  return `${vn.slice(0, 10)} ${vn.slice(11, 19)}`;
}

const { values } = parseArgs({
  options: {
    code: { type: 'string' },
    amount: { type: 'string' },
    account: { type: 'string' },
    id: { type: 'string' },
    content: { type: 'string' },
    url: { type: 'string' },
    yes: { type: 'boolean', default: false },
  },
});

const code = values.code?.toUpperCase();
if (!code || !ORDER_CODE.test(code)) fail('--code phải là mã đơn dạng CM + 6 ký tự, VD CMA7K2Q9.');
const amount = Number(values.amount);
if (!Number.isSafeInteger(amount) || amount <= 0)
  fail('--amount phải là số tiền nguyên dương (đồng).');
if (!values.account) fail('--account phải là số tài khoản nhận tiền đang lưu trong Cài đặt.');
const id = values.id === undefined ? -Date.now() : Number(values.id);
if (!Number.isSafeInteger(id) || id >= 0) fail('--id phải là số nguyên ÂM (giao dịch giả).');

const payload = {
  id,
  gateway: 'GiaLap',
  transactionDate: vnNow(),
  accountNumber: values.account,
  subAccount: '',
  code,
  content: values.content ?? `${code} gia lap chuyen khoan`,
  transferType: 'in',
  description: 'Giao dich gia lap de thu trang thanh toan',
  transferAmount: amount,
  accumulated: 0,
  referenceCode: `GIALAP${Math.abs(id)}`,
};

// Bắt buộc ghi rõ URL (không lỡ tay gửi lên production), và chỉ HTTPS trừ khi chạy local:
// body đã ký gửi nhầm chỗ thì người nhận có thể gửi lại nó tới app thật.
if (!values.url) fail('--url là bắt buộc, VD --url https://com-trua.comnhaminh.workers.dev');
let base;
try {
  base = new URL(values.url);
} catch {
  fail('--url không phải địa chỉ hợp lệ.');
}
if (base.protocol !== 'https:' && !LOCAL_HOSTS.has(base.hostname)) {
  fail('--url phải dùng https:// (trừ localhost).');
}
const target = new URL('/api/webhooks/sepay', base).toString();
console.log(`Sẽ gửi tới ${target}:`);
console.log(JSON.stringify(payload, null, 2));
if (!values.yes) {
  console.log('\nChưa gửi. Thêm --yes để gửi thật (giao dịch giả sẽ được ghi vào database).');
  console.log(
    'Giả lập tiền về muộn/chuyển trùng/chuyển thừa sinh dòng hoàn tiền GIẢ: đừng chuyển hoàn.',
  );
  process.exit(0);
}

const body = JSON.stringify(payload);
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = `sha256=${createHmac('sha256', readSecret()).update(`${timestamp}.${body}`).digest('hex')}`;

const response = await fetch(target, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-SePay-Timestamp': timestamp,
    'X-SePay-Signature': signature,
  },
  body,
});
console.log(`\nHTTP ${response.status}: ${await response.text()}`);
console.log(`Gửi lại đúng giao dịch này (thử chống ghi trùng): thêm --id ${id}`);
