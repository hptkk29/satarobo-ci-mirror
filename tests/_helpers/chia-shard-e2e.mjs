#!/usr/bin/env node
// tests/_helpers/chia-shard-e2e.mjs — chia tệp spec e2e vào N shard THEO THỜI GIAN ĐO (CI V2, 05/12/2026).
//
// Vì sao: `playwright test --shard=i/N` chia theo SỐ CA, liền mạch theo thứ tự tệp. Ca đầu bảng chữ cái nặng hơn hẳn
// ⇒ đo 40 lượt CI gương (BASELINE-0512): A0 1/2 chạy ca 12,7 phút còn 2/2 chỉ 4,1; e-learning 1/2 16,1 còn 2/2 8,8.
// Hai shard «1/2» là job về đích CUỐI ở 37/40 lượt ⇒ cả lượt CI chờ chúng.
//
// Cách chia: LPT tham lam — tệp nặng trước, mỗi tệp vào shard đang nhẹ nhất (hoà ⇒ shard số nhỏ). TẤT ĐỊNH: cùng
// danh sách tệp + cùng bảng trọng số ⇒ mọi job ra cùng một phép chia, nên hợp các shard = ĐỦ mọi tệp, không trùng.
//
// AN TOÀN (fail-safe): danh sách tệp đọc TỪ ĐĨA lúc chạy, không đọc từ bảng trọng số. Tệp mới chưa có trọng số vẫn chạy
// (nhận trọng số trung vị). Bảng trọng số sai/cũ chỉ làm lệch tải, KHÔNG BAO GIỜ làm bớt ca.
// FAIL-CLOSED về dữ liệu (lát 1b, 05/12/2026): bảng THIẾU hẳn một bộ, bộ không có trọng số dương nào, hay một trọng số
// không phải số hữu hạn ≥ 0 ⇒ thoát 2 (bước CI đỏ) — không lặng lẽ chia đều. Trọng số 0 là SỐ ĐO THẬT (tệp mà mọi ca đều
// skip, vd nghiem-thu-dot-1: 45 ca, 0 phút), không phải «thiếu dữ liệu».
// Lỗi tham số, thư mục rỗng, hay shard ra rỗng ⇒ thoát 2 (bước CI đỏ) — không bao giờ in chuỗi rỗng, vì
// `playwright test` không đối số sẽ chạy CẢ BỘ (chậm gấp đôi, không xanh giả, nhưng che lỗi chia).
//
// Cách dùng:  node tests/_helpers/chia-shard-e2e.mjs <a0|elearning> <shard 1..N> <N>
// In ra: các bộ lọc đường dẫn (regex Playwright, dấu chấm đã thoát), cách nhau bằng dấu cách.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GOC = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BO = { a0: "tests/e2e/a0", elearning: "tests/e2e/elearning" };
// Khớp testMatch MẶC ĐỊNH của Playwright (`**/*.@(spec|test).?(c|m)[jt]s?(x)`) — hai config này không đặt testMatch gốc.
const LA_TEP_TEST = /\.(spec|test)\.[cm]?[jt]sx?$/;

/** Mọi tệp test dưới `thuMuc` (đệ quy, bỏ node_modules), đường dẫn POSIX tương đối gốc repo, đã sắp xếp. */
export function lietKeTep(goc, thuMuc) {
  const ra = [];
  const di = (d) => {
    for (const e of readdirSync(join(goc, d), { withFileTypes: true })) {
      if (e.name === "node_modules") continue;
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) di(p);
      else if (LA_TEP_TEST.test(e.name)) ra.push(p);
    }
  };
  di(thuMuc);
  return ra.sort();
}

/** Kiểm bảng trọng số của một bộ. Trả danh sách lỗi (rỗng = hợp lệ). */
export function kiemBang(bang, bo) {
  const t = bang?.[bo];
  if (!t || typeof t !== "object" || Array.isArray(t)) return [`bảng trọng số thiếu bộ «${bo}»`];
  const loi = Object.entries(t)
    .filter(([, w]) => typeof w !== "number" || !Number.isFinite(w) || w < 0)
    .map(([k, w]) => `trọng số hỏng: ${bo}/${k} = ${JSON.stringify(w)}`);
  if (!Object.values(t).some((w) => typeof w === "number" && w > 0)) loi.push(`bộ «${bo}» không có trọng số dương nào`);
  return loi;
}

/** LPT tham lam, tất định. `trongSo`: map tên-tệp-tương-đối-thư-mục-bộ → phút. Trả mảng N danh sách. */
export function chia(tep, thuMuc, trongSo, n) {
  if (!Number.isInteger(n) || n < 1) throw new Error(`Số shard không hợp lệ: ${n}`);
  const co = Object.values(trongSo).filter((x) => typeof x === "number" && x > 0).sort((a, b) => a - b);
  const trungVi = co.length ? co[Math.floor(co.length / 2)] : 1;
  const nang = (p) => {
    const w = trongSo[relative(thuMuc, p).replace(/\\/g, "/")];
    return typeof w === "number" && Number.isFinite(w) && w >= 0 ? w : trungVi;
  };
  const thuTu = [...tep].sort((a, b) => nang(b) - nang(a) || (a < b ? -1 : a > b ? 1 : 0));
  const tai = Array(n).fill(0);
  const ra = Array.from({ length: n }, () => []);
  for (const p of thuTu) {
    let k = 0;
    for (let i = 1; i < n; i++) if (tai[i] < tai[k] - 1e-9) k = i;
    ra[k].push(p);
    tai[k] += nang(p);
  }
  return ra.map((ds) => ds.sort());
}

/** Bộ lọc Playwright: CLI coi đối số là regex (không phân biệt hoa thường) ⇒ thoát ký tự đặc biệt. */
export const boLoc = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function chinh(argv) {
  const [bo, s, t] = argv;
  const thuMuc = BO[bo];
  const shard = Number(s);
  const tong = Number(t);
  if (!thuMuc || !Number.isInteger(shard) || !Number.isInteger(tong) || shard < 1 || shard > tong) {
    console.error(`Cách dùng: chia-shard-e2e.mjs <${Object.keys(BO).join("|")}> <shard 1..N> <N> (nhận: ${argv.join(" ")})`);
    return 2;
  }
  const tep = lietKeTep(GOC, thuMuc);
  if (!tep.length) {
    console.error(`Không thấy tệp test nào dưới ${thuMuc}`);
    return 2;
  }
  let bang;
  try {
    bang = JSON.parse(readFileSync(join(GOC, "tests/_helpers/trong-so-e2e.json"), "utf8"));
  } catch (e) {
    console.error(`Không đọc được bảng trọng số: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
  const loi = kiemBang(bang, bo);
  if (loi.length) {
    console.error(loi.join("\n"));
    return 2;
  }
  const phan = chia(tep, thuMuc, bang[bo], tong)[shard - 1];
  if (!phan.length) {
    console.error(`Shard ${shard}/${tong} của ${bo} rỗng (chỉ ${tep.length} tệp) — giảm số shard.`);
    return 2;
  }
  console.error(`[chia-shard-e2e] ${bo} ${shard}/${tong}: ${phan.length}/${tep.length} tệp`);
  process.stdout.write(phan.map(boLoc).join(" ") + "\n");
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(chinh(process.argv.slice(2)));
