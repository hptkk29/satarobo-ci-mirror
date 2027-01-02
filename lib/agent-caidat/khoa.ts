// Nơi DUY NHẤT đọc khoá gốc dùng mã hoá mật khẩu hộp thư. Thiếu khoá ⇒ không lưu được mật khẩu (fail-closed).

import { DO_DAI_KHOA_GOC_TOI_THIEU, giaiMaBiMat, maHoaBiMat } from "@/lib/security/hop-bi-mat";
import type { LoaiHop } from "./cau-hinh";

const BIEN = "AGENT_KHOA_BI_MAT";
const MUC_DICH = "agent-caidat.mail";

export function coKhoa(env: Record<string, string | undefined> = process.env): boolean {
  return (env[BIEN] ?? "").length >= DO_DAI_KHOA_GOC_TOI_THIEU;
}

export function maHoaMatKhau(loai: LoaiHop, matKhau: string, env: Record<string, string | undefined> = process.env): string {
  return maHoaBiMat(matKhau, { khoaGoc: env[BIEN] ?? "", mucDich: MUC_DICH, nguCanh: `hop:${loai}` });
}

export function giaiMaMatKhau(loai: LoaiHop, chuoi: string, env: Record<string, string | undefined> = process.env): string {
  return giaiMaBiMat(chuoi, { cacKhoaGoc: [env[BIEN] ?? ""], mucDich: MUC_DICH, nguCanh: `hop:${loai}` });
}
