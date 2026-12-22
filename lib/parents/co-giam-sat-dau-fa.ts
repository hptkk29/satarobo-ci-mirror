import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { GIA_DINH_TK_KEY } from "@/lib/legal/gia-dinh-tai-khoan-content";

/**
 * FA2 W1 — N7: «đã cấp tài khoản gia đình rồi thì TẮT CỜ không được làm mất lớp chặn B1/F6/F-OOS-1».
 *
 * Trước đây mọi vị từ chặn rẽ sớm `false` khi cờ `GOC_GIA_DINH_V2_ENABLED` tắt ⇒ sau khi đã có tài khoản gia đình, tắt cờ làm đường tiền nối con vào TK chưa
 * xác minh SĐT, và mã đặt lại rơi sang email dự phòng. Nay các vị từ chỉ rẽ sớm khi cờ tắt ∧ HỆ THỐNG CHƯA TỪNG CẤP tài khoản gia đình nào.
 *
 *   · cờ BẬT                     ⇒ true, 0 truy vấn (như cũ).
 *   · cờ TẮT ∧ chưa từng cấp     ⇒ false (hành vi cũ; PROD hiện tại). Kết quả «chưa từng» được ĐỆM `HAN_DEM_CHUA_TUNG_MS` theo tiến trình: ≤ 1 truy vấn rẻ mỗi
 *                                 phút mỗi tiến trình khi một đường ghi gắn vị từ được chạm — KHÔNG chạy trên mọi request.
 *   · cờ TẮT ∧ đã từng cấp       ⇒ true; «đã từng» ĐỆM VĨNH VIỄN trong tiến trình (dòng đồng ý không bao giờ bị xoá/sửa sau khi tài khoản tồn tại).
 *   · LỖI tra cứu                ⇒ true (fail-closed: vị từ chạy đầy đủ rồi tự quyết theo luật cũ — lỗi DB ở đó ném ⇒ đường gọi từ chối); KHÔNG đệm lỗi.
 * Dấu «đã từng cấp» = có ít nhất một dòng sổ đồng ý `GOC_GIA_DINH_TAI_KHOAN` (cùng dấu bền mà các vị từ dùng).
 */
export const HAN_DEM_CHUA_TUNG_MS = 60_000;

type Client = Prisma.TransactionClient;

export type DepsGiamSat = {
  coBat: () => boolean;
  now: () => number;
  /** true ⇔ có ít nhất một dòng đồng ý tạo tài khoản gia đình. Ném khi lỗi. */
  timDau: (client?: Client) => Promise<boolean>;
};

const MAC_DINH: DepsGiamSat = {
  coBat: isPhTuDangKyEnabled,
  now: Date.now,
  timDau: async (client) => {
    const c = (client ?? (db as unknown as Client)) as Client;
    return (await c.sitePolicyAcceptance.findFirst({ where: { policyKey: GIA_DINH_TK_KEY }, select: { id: true } })) !== null;
  },
};

let daTung = false;
let chuaTungDenLuc = 0;
let dangTra: Promise<boolean> | null = null;

/** Chỉ cho test. */
export function datLaiDemDauFa(): void {
  daTung = false;
  chuaTungDenLuc = 0;
  dangTra = null;
}

/** Hệ thống đã từng cấp tài khoản gia đình? (đệm). Lỗi ⇒ true, không đệm. */
async function daTungCap(deps: DepsGiamSat, client?: Client): Promise<boolean> {
  if (daTung) return true;
  if (deps.now() < chuaTungDenLuc) return false;
  if (!dangTra) {
    dangTra = (async () => {
      try {
        const r = await deps.timDau(client);
        if (r) daTung = true;
        else chuaTungDenLuc = deps.now() + HAN_DEM_CHUA_TUNG_MS;
        return r;
      } catch {
        return true; // fail-closed, không đệm
      } finally {
        dangTra = null;
      }
    })();
  }
  return dangTra;
}

/**
 * Các vị từ chặn B1/F6/F-OOS-1 có cần chạy đầy đủ không? `client` (nếu đang trong giao dịch) được dùng để tra, tránh mượn thêm kết nối.
 */
export async function canKiemDauFa(client?: Client, deps: DepsGiamSat = MAC_DINH): Promise<boolean> {
  if (deps.coBat()) return true;
  return daTungCap(deps, client);
}
