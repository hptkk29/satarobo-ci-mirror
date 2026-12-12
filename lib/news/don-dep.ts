// lib/news/don-dep.ts — DỌN định kỳ cho News CMS + Agent API + kho ảnh (cron `/api/cron/news-don-dep`, xác thực bằng CRON_SECRET như các cron khác — AUTH-12:
// cron này KHÔNG ghi quyền, chỉ xoá dữ liệu tạm đã hết hạn). Chạy lại được, mỗi lần có trần số việc.
//  · Idempotency-Key hết hạn (TTL 24 giờ), cửa sổ rate-limit cũ và ngân sách dò khoá cũ (chỉ cần 60 giây).
//  · Ảnh MỒ CÔI: chưa bài nào dùng (NewsMediaUse rỗng) quá 7 ngày kể từ lần cuối tải lên/tải lại (`touchedAt`) VÀ không còn phiên bản cũ nào nhắc tới.
//    CLAIM = xoá hàng DB CÓ ĐIỀU KIỆN trong một giao dịch giữ cùng khoá `news-media-ref:<khoá>` với lưu bài/tải lại ảnh (khoa-anh.ts) ⇒ không đua với bài vừa tham chiếu ảnh;
//    chỉ unlink tệp SAU khi giao dịch commit. Unlink lỗi ⇒ tệp còn lại không có hàng DB ⇒ bước đối soát bên dưới dọn ở lượt này/lượt sau.
//  · ĐỐI SOÁT kho (kiểm toán L5 #1356 mục 2–3): staging CÓ hàng DB ⇒ giao dịch đã commit ⇒ hoàn tất chuyển vào kho NGAY (không chờ tuổi — đây là trạng thái «đang xử lý» mà API báo 202);
//    staging cũ KHÔNG có hàng ⇒ xoá; tệp trong kho KHÔNG có hàng DB quá 24 giờ ⇒ xoá; hàng DB thiếu tệp ⇒ chỉ đếm/cảnh báo (không tự xoá dữ liệu).
//  · TRẦN MỖI LƯỢT CHỈ TÍNH VIỆC ĐÃ LÀM XONG (kiểm toán vòng 4 mục 3): các bước quét đi HẾT hàng đợi theo lô; tệp còn hàng/còn mới/bị bỏ qua/lỗi KHÔNG chiếm chỗ của tệp mồ côi
//    đứng sau. (Bản cũ lấy 500 tệp ĐẦU của kho rồi dừng ⇒ khi 500 tệp đầu đều hợp lệ, mồ côi phía sau không bao giờ tới lượt.)
//  · CON TRỎ BỀN qua lượt (kiểm toán vòng 5 mục 3): mỗi lượt chỉ xét tối đa TRANG × SỐ_TRANG ứng viên (mặc định 10.000). Ứng viên bị BỎ QUA vì còn phiên bản cũ nhắc tới được ĐẨY RA SAU
//    hàng đợi bằng cách đặt `touchedAt = now` (ngay trong giao dịch claim, dưới khoá ảnh) — «đã xét, giữ, xét lại sau 7 ngày». Đó là con trỏ bền trong DB, không cần bảng mới và không bao giờ cũ:
//    lượt sau tự đi tiếp tới ảnh mồ côi đứng sau 10.000 ứng viên, kể cả khi con trỏ-id trong một lượt bị đặt lại. (Bản cũ: mỗi lượt lại quét từ đầu ⇒ ứng viên thứ 10.001 trở đi không bao giờ tới lượt.)
//  · Thống kê kho ảnh + cảnh báo ≥ 80% hạn mức.
import { db } from "@/lib/db";
import { thongKeKho, type ThongKeKho } from "@/lib/media/anh-tin";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { hoanTatStaging } from "@/lib/media/hoan-tat-staging";
import { khoaThamChieuAnh } from "@/lib/media/khoa-anh";
import { khoMacDinh } from "@/lib/media/local-disk-store";
import type { MediaStore } from "@/lib/media/store";

export const ANH_MO_COI_SAU_NGAY = 7;
export const STAGING_QUA_HAN_PHUT = 15;
export const TEP_KHONG_HANG_SAU_GIO = 24;
/** Trần số việc XONG mỗi lượt (claim / chuyển staging / xoá tệp) — không tính tệp bỏ qua hay lỗi. */
export const TOI_DA_ANH_MOI_LAN = 200;
export const TOI_DA_XOA_TEP_MOI_LAN = 500;
const LO_DOI_SOAT = 500;
/** Mặc định mỗi lượt xét tối đa 200 × 50 = 10.000 ứng viên claim; test hạ xuống để chạm trần với dữ liệu nhỏ. */
export const TRANG_UNG_VIEN_MAC_DINH = 200;
export const TOI_DA_TRANG_UNG_VIEN_MAC_DINH = 50;
export type TuyChonDonDep = { trangUngVien?: number; toiDaTrangUngVien?: number };

export type KetQuaDonDep = {
  idempotencyHetHan: number;
  cuaSoRate: number;
  nganSachDoKhoa: number;
  anhMoCoi: number;
  /** Số tệp unlink lỗi sau khi đã claim hàng DB (sẽ được đối soát dọn). */
  unlinkLoi: number;
  stagingHoanTat: number;
  stagingHuy: number;
  tepKhongHangDaXoa: number;
  /** Số tệp trong kho đã DUYỆT ở bước đối soát (theo dõi chi phí quét). */
  tepDaQuet: number;
  hangThieuTep: number;
  kho: ThongKeKho | null;
};

/** Gom một async iterable thành các lô `n` phần tử (bộ nhớ O(n), không nạp cả kho). */
async function* theoLo<T>(it: AsyncIterable<T>, n: number): AsyncGenerator<T[]> {
  let lo: T[] = [];
  for await (const x of it) {
    lo.push(x);
    if (lo.length >= n) {
      yield lo;
      lo = [];
    }
  }
  if (lo.length > 0) yield lo;
}

const maLoi = (e: unknown) => (e as { code?: string } | null)?.code ?? "unknown";

export async function donDepNews(now: Date = new Date(), store?: MediaStore, opts: TuyChonDonDep = {}): Promise<KetQuaDonDep> {
  const trangUngVien = opts.trangUngVien ?? TRANG_UNG_VIEN_MAC_DINH;
  const toiDaTrang = opts.toiDaTrangUngVien ?? TOI_DA_TRANG_UNG_VIEN_MAC_DINH;
  const idem = await db.newsAgentIdempotency.deleteMany({ where: { expiresAt: { lt: now } } });
  const rate = await db.newsAgentRateWindow.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 2 * 60_000) } } });
  // Ngân sách dò khoá theo nguồn chỉ cần 60 giây (xem ngan-sach-sai-khoa.ts).
  const nganSach = await db.newsAgentAuthBudget.deleteMany({ where: { at: { lt: new Date(now.getTime() - 2 * 60_000) } } });

  const kq: KetQuaDonDep = {
    idempotencyHetHan: idem.count,
    cuaSoRate: rate.count,
    nganSachDoKhoa: nganSach.count,
    anhMoCoi: 0,
    unlinkLoi: 0,
    stagingHoanTat: 0,
    stagingHuy: 0,
    tepKhongHangDaXoa: 0,
    tepDaQuet: 0,
    hangThieuTep: 0,
    kho: null,
  };
  if (store === undefined && !isNewsMediaLocalEnabled()) return kq;
  const kv = store ?? khoMacDinh();

  // 1) Claim ảnh mồ côi (giao dịch) rồi unlink SAU commit. Duyệt ứng viên theo TRANG có con trỏ `id` (có thứ tự):
  //    hàng bị bỏ qua (còn phiên bản cũ nhắc tới) KHÔNG chiếm chỗ của hàng đứng sau.
  const moc = new Date(now.getTime() - ANH_MO_COI_SAU_NGAY * 86400_000);
  let conTro: string | undefined;
  for (let trang = 0; trang < toiDaTrang && kq.anhMoCoi < TOI_DA_ANH_MOI_LAN; trang++) {
    const ungVien = await db.newsMedia.findMany({
      where: { touchedAt: { lt: moc }, uses: { none: {} }, ...(conTro ? { id: { gt: conTro } } : {}) },
      orderBy: { id: "asc" },
      select: { id: true, key: true },
      take: trangUngVien,
    });
    if (ungVien.length === 0) break;
    conTro = ungVien[ungVien.length - 1]!.id;
    for (const m of ungVien) {
      if (kq.anhMoCoi >= TOI_DA_ANH_MOI_LAN) break;
      const daClaim = await db.$transaction(async (tx) => {
        await khoaThamChieuAnh(tx, [m.key]); // chờ giao dịch lưu bài/tải lại đang giữ ảnh này; thấy kết quả của chúng sau khi chúng commit
        const nhac = `%media:${m.key}%`;
        const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM "NewsVersion" WHERE "blocks"::text LIKE ${nhac} OR "coverImage" = ${`media:${m.key}`}`;
        if (Number(n) > 0) {
          // còn phiên bản cũ nhắc tới (khôi phục phiên bản không được mất ảnh) ⇒ GIỮ, và đẩy ra sau hàng đợi 7 ngày (con trỏ bền) để lượt sau xét ứng viên KẾ TIẾP.
          await tx.newsMedia.updateMany({ where: { id: m.id, touchedAt: { lt: moc }, uses: { none: {} } }, data: { touchedAt: now } });
          return false;
        }
        // Xoá CÓ ĐIỀU KIỆN: chỉ khi VẪN chưa bài nào dùng và chưa được tải lại. FK Restrict là lưới cuối.
        return (await tx.newsMedia.deleteMany({ where: { id: m.id, touchedAt: { lt: moc }, uses: { none: {} } } })).count === 1;
      });
      if (!daClaim) continue; // bỏ qua: KHÔNG tính vào trần
      kq.anhMoCoi++;
      try {
        await kv.delete(m.key);
      } catch (e) {
        kq.unlinkLoi++;
        console.error("[news-don-dep] unlink lỗi (sẽ đối soát):", maLoi(e));
      }
    }
  }

  // 2) Đối soát staging, quét HẾT theo lô: có hàng DB ⇒ giao dịch đã commit nhưng bước chuyển bị gián đoạn/lỗi ⇒ hoàn tất NGAY (không chờ tuổi);
  //    không hàng + đã cũ ⇒ rollback/crash ⇒ xoá; không hàng + còn mới ⇒ có thể đang trong giao dịch ⇒ để yên (không tính vào trần).
  const hanStaging = now.getTime() - STAGING_QUA_HAN_PHUT * 60_000;
  let xongStaging = 0;
  staging: for await (const lo of theoLo(kv.listStaged(), LO_DOI_SOAT)) {
    const co = new Set((await db.newsMedia.findMany({ where: { key: { in: lo.map((f) => f.key) } }, select: { key: true } })).map((r) => r.key));
    for (const f of lo) {
      const coHang = co.has(f.key);
      if (!coHang && f.mtimeMs > hanStaging) continue;
      if (xongStaging >= LO_DOI_SOAT) break staging;
      try {
        // Có hàng ⇒ chuyển DƯỚI khoá ảnh và kiểm lại hàng (có thể vừa bị claim giữa lúc liệt kê và lúc chuyển): không còn hàng ⇒ coi như không hàng.
        if (coHang && (await hoanTatStaging(f.key, kv)) === "xong") {
          kq.stagingHoanTat++;
          xongStaging++;
          continue;
        }
        if (f.mtimeMs > hanStaging) continue; // hàng vừa biến mất nhưng tệp còn mới ⇒ để lượt sau
        await kv.discardStaged(f.key);
        kq.stagingHuy++;
        xongStaging++;
      } catch (e) {
        kq.unlinkLoi++; // để lượt sau thử lại (không tính vào trần)
        console.error("[news-don-dep] đối soát staging lỗi:", maLoi(e));
      }
    }
  }

  // 3) Đối soát kho: tệp KHÔNG có hàng DB quá 24 giờ ⇒ mồ côi ⇒ xoá. (Tệp chỉ vào kho SAU commit nên tệp mới không bị nhầm.)
  //    Quét HẾT kho theo lô 500 (chỉ tệp đã cũ mới tra DB); trần tính theo số tệp ĐÃ XOÁ — tệp còn hàng không chiếm chỗ.
  const hanTep = now.getTime() - TEP_KHONG_HANG_SAU_GIO * 3600_000;
  kho: for await (const lo of theoLo(kv.list("news"), LO_DOI_SOAT)) {
    kq.tepDaQuet += lo.length;
    const cu = lo.filter((f) => f.mtimeMs <= hanTep).map((f) => f.key);
    if (cu.length === 0) continue;
    const co = new Set((await db.newsMedia.findMany({ where: { key: { in: cu } }, select: { key: true } })).map((r) => r.key));
    for (const key of cu) {
      if (co.has(key)) continue;
      if (kq.tepKhongHangDaXoa >= TOI_DA_XOA_TEP_MOI_LAN) break kho;
      try {
        await kv.delete(key);
        kq.tepKhongHangDaXoa++;
      } catch (e) {
        kq.unlinkLoi++; // để lượt sau thử lại (không tính vào trần: tệp hỏng dai dẳng không chặn tệp khác)
        console.error("[news-don-dep] xoá tệp mồ côi lỗi:", maLoi(e));
      }
    }
  }

  // 4) Hàng DB thiếu tệp (mẫu 200 hàng cũ nhất): chỉ đếm + cảnh báo.
  const mau = await db.newsMedia.findMany({ orderBy: { touchedAt: "asc" }, take: 200, select: { key: true } });
  for (const r of mau) if (!(await kv.exists(r.key))) kq.hangThieuTep++;
  if (kq.hangThieuTep > 0) console.warn(`[news-media] ${kq.hangThieuTep} hàng NewsMedia thiếu tệp trong kho (xem khôi phục backup)`);

  kq.kho = await thongKeKho();
  if (kq.kho.warn) console.warn(`[news-media] kho ảnh tin tức đạt ${Math.round(kq.kho.ratio * 100)}% hạn mức (≥ 80%)`);
  return kq;
}
