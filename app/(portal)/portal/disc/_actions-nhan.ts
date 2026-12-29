"use server";

/**
 * Nhận bài DISC đã lưu trước đây bằng MÃ NHẬN, ngay trong Cổng. Không mở đường xác minh mới: gọi đúng hai action của `/kich-hoat?disc=1`
 * (OTP Zalo + mã nhận + năm sinh của con, cùng trần thử, cùng câu trả lời chung). Khác ở hai chỗ, cả hai đều CHẶT hơn:
 * bắt buộc phiên phụ huynh ngoài chế độ học sinh, và SĐT lấy từ tài khoản chứ không từ biểu mẫu.
 */
import { revalidatePath } from "next/cache";

import { claimDiscResult, requestDiscClaimOtp } from "@/app/(auth)/kich-hoat/nhan-disc-actions";
import { soNhanBaiCua } from "@/lib/disc/nhan-trong-cong";
import { dangOCheDoHocSinh } from "@/lib/portal/session";

import { docPhienDisc } from "./_lib/phien-disc";

export type KetQuaNhanBai = { ok: true; cooldownSec?: number } | { ok: false; error: string };

async function soCuaPhien(): Promise<{ ok: true; sdt: string } | { ok: false; error: string }> {
  const phien = await docPhienDisc();
  if (!phien.ok) return { ok: false, error: phien.loai === "CO_TAT" ? "Tính năng chưa mở." : "Bạn cần đăng nhập để thực hiện." };
  if (await dangOCheDoHocSinh()) return { ok: false, error: "Phần này dành cho phụ huynh." };
  const sdt = await soNhanBaiCua(phien.userId);
  return sdt ? { ok: true, sdt } : { ok: false, error: "Tài khoản chưa có số điện thoại đăng nhập nên chưa nhận bài bằng mã được." };
}

export async function guiMaNhanBaiAction(): Promise<KetQuaNhanBai> {
  const s = await soCuaPhien();
  if (!s.ok) return s;
  const r = await requestDiscClaimOtp(s.sdt);
  return r.ok ? { ok: true, cooldownSec: r.cooldownSec } : { ok: false, error: r.error ?? "Chưa gửi được mã." };
}

export async function nhanBaiBangMaAction(input: { otp: string; maNhan: string; namSinhCon: string }): Promise<KetQuaNhanBai> {
  const s = await soCuaPhien();
  if (!s.ok) return s;
  if (!input || typeof input !== "object") return { ok: false, error: "Dữ liệu không hợp lệ." };
  const r = await claimDiscResult({ soDienThoai: s.sdt, otp: input.otp, maNhan: input.maNhan, namSinhCon: input.namSinhCon });
  if (!r.ok) return { ok: false, error: r.error ?? "Chưa nhận được bài." };
  revalidatePath("/portal/disc");
  return { ok: true };
}
