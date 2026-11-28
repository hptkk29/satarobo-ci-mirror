"use server";

// GẮN MỘT GIAO DỊCH, CHIA ĐÍCH DANH CHO TỪNG CON — PHIÊN B.
//
// ─────────────────────────────────────────────────────────────────────────────
// Vì sao tách khỏi `_actions.ts` mà không phải một màn mới: đây vẫn là màn
// `/admin/bien-dong-so-du`, vẫn hàng chờ ấy, vẫn nút ấy. Chỉ có phần RUỘT của việc "gán" đổi
// từ *rót vào phiếu mở sớm nhất rồi để waterfall lo* thành *người nhập nói rõ đợt nào bao
// nhiêu*. Tách tệp vì `_actions.ts` đã dài và phần này có một cụm kiểu riêng, không phải vì
// nó là một luồng khác.
//
// ⚠️ KHÔNG viết phép ghi tiền ở đây. Toàn bộ nằm ở `lib/finance/ghi-tien-don.ts` — nơi duy
// nhất giữ advisory lock của đơn và đọc công nợ BÊN TRONG khoá. Tệp này chỉ làm ba việc:
// kiểm quyền, kiểm phạm vi cơ sở, rồi chuyển tham số xuống.

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { checkPermission } from "@/lib/auth/check-permission";
import { loiChanDonOnline } from "@/lib/finance/quyen-don-online";
import { loiChanTienOnline } from "@/lib/online-checkout/tien-cua-don-online";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb, passesScope } from "@/lib/db-scope";
import { getAuditActor } from "@/lib/audit/log";
import { noTheoCon } from "@/lib/finance/debt";
import { CAU_GAN_TAY_DA_BI_BAC, goGanTheoCon, taoDotChoCon } from "@/lib/finance/ghi-tien-don";
import { ganTienTheoConVaDongPhieu } from "@/lib/finance/gan-tay-va-dong-phieu";
import { giaoDichDaBiBacChoDon } from "@/lib/finance/gan-tay-bi-bac";
import type { DongChia } from "@/lib/finance/chia-tien-theo-con";
import { thongDiepGoGan } from "@/lib/finance/thong-diep-go-gan";
import { ensureParentAccountForOrder } from "@/lib/parents/provision";
import { hichCapQuyenHocChoDon } from "@/lib/entitlements/hich";
import { laThuTienLinhHoatBat } from "@/lib/finance/feature";
import { laDonPhamVi } from "@/lib/orders/pham-vi/doc-dong";
import { docGiaoDichDaBiBac } from "@/lib/payments/pos/sai-ma-doc";
import { QUYEN_KE_TOAN_SAI_MA, quyenTaiCoSoCuaDon } from "@/lib/payments/pos/quyen-co-so";

export type DotTrenMan = {
  paymentRequestId: string;
  installmentNo: number;
  conLai: number;
  hanDong: string | null;
};

export type ConTrenMan = {
  orderItemId: string;
  ten: string;
  khoa: string | null;
  conNo: number;
  dot: DotTrenMan[];
};

export type ChiTietDonDeGan = {
  orderId: string;
  code: string;
  /**
   * Cơ sở giữ đơn này có bật thu học phí linh hoạt không.
   *
   * `false` ⇒ màn phải hiện đúng luồng TRƯỚC PHIÊN B (rót toàn đơn, chỉ kế toán). Cờ là cờ
   * của CƠ SỞ GIỮ ĐƠN, không phải của người bấm — hai sale cùng màn, mở hai đơn khác cơ sở,
   * thấy hai luồng khác nhau, và đó là đúng.
   */
  kieuMoi: boolean;
  /**
   * Đơn theo PHẠM VI HỌC (dấu trên dòng đơn, cổng D 13/10/2026) — không chia đợt thu, nên màn KHÔNG vẽ nút "Tạo đợt cho…"
   * (`taoDotChoCon` từ chối đúng đơn này). BẮT BUỘC, không mặc định (luật 7/11): thiếu thì nút vẫn hiện và bấm xong mới ăn từ chối.
   */
  donPhamVi: boolean;
  con: ConTrenMan[];
  /** Đợt của luồng CŨ (thu toàn đơn, `orderItemId` NULL) — vẫn gắn được, chỉ không thuộc bé nào. */
  dotChungChuaChiaCon: DotTrenMan[];
  /** Tiền đã vào đơn nhưng chưa gắn con nào. Hiện ra như một việc cần làm. */
  chuaGanCon: number;
};

type KetQua = { ok: true; message: string } | { ok: false; error: string; /** Mã phiếu thu sẽ bị thu hồi nếu gỡ — giao diện hỏi người bấm rồi gọi lại với đúng danh sách này. */ canThuHoiPhieu?: string[] };

/**
 * Cổng chung cho mọi việc GẮN: quyền `payments:record` **và** đơn phải nằm trong phạm vi cơ
 * sở của người bấm.
 *
 * ⚠️ Hai vế, không phải một. Chủ dự án chốt: *"Danh sách UNMATCHED: người có payments:record
 * thấy TOÀN BỘ (giao dịch chưa có cơ sở). Nhưng chỉ GẮN được vào đơn trong phạm vi scopedDb
 * của người đó."* Giao dịch chưa gắn thì chưa biết của cơ sở nào — lọc nó theo cơ sở là giấu
 * mất tiền của chính mình. Nhưng ĐƠN thì luôn có cơ sở, nên vế thứ hai là thứ thật sự cách ly.
 *
 * `scopedDb` KHÔNG che write, nên `passesScope` ở đây là kiểm CÓ CHỦ Ý, không phải thừa:
 * `findUnique` qua `scopedDb` đã lọc, và `passesScope` là lớp thứ hai đọc thẳng `centerId` của
 * bản ghi — bỏ một trong hai thì một thay đổi ở `SCOPED_MODELS` là lỗ IDOR im lặng.
 */
async function congGanVaoDon(orderId: string) {
  const session = await auth();
  if (!session?.user) return { ok: false as const, error: "Chưa đăng nhập" };
  // Hỏi CẢ HAI quyền ngay đây: vế nào cần thì phụ thuộc vào CÔNG TẮC CỦA ĐƠN, mà đơn thì chưa
  // tra. Cửa ngoài mở cho ai có một trong hai; cửa trong siết lại bên dưới.
  const coRecord = await checkPermission("payments:record");
  const coManage = await checkPermission("payments:manage");
  if (!coRecord && !coManage) {
    return { ok: false as const, error: "Không có quyền ghi nhận tiền" };
  }

  const actor = await resolveActor(session.user.id);
  const order = await scopedDb(actor).order.findUnique({
    where: { id: orderId },
    // `items.metadata`: dấu "mua theo phạm vi học" (cổng D) — để màn gắn biết có vẽ nút "Tạo đợt" hay không.
    select: { id: true, code: true, centerId: true, orgUnitId: true, type: true, items: { select: { metadata: true } } },
  });
  if (!order || !passesScope("Order", order, actor)) {
    // Câu chữ cố ý KHÔNG phân biệt "không có" với "không thuộc cơ sở bạn": biết đơn tồn tại
    // ở cơ sở khác đã là một mẩu thông tin không nên rò.
    return { ok: false as const, error: "Không tìm thấy đơn hàng" };
  }
  // M8 D2 — chia tiền theo con / tạo đợt ngay tại màn gắn trên đơn Online ⇒ CHẶN (cả bước nạp chi tiết, để màn nói trước).
  const loiOnline = loiChanDonOnline(order.type);
  if (loiOnline) return { ok: false as const, error: loiOnline };

  // ⚠️ CÔNG TẮC THEO CƠ SỞ GIỮ ĐƠN — chủ dự án chốt 17/09.
  //
  // Cờ TẮT ⇒ quyền y như TRƯỚC PHIÊN B: chỉ `payments:manage`. Nghĩa là merge vào `main` không
  // đổi một chút quyền nào trên prod trong khi cờ còn tắt — sale không mở thêm được cửa nào.
  //
  // Đọc theo `orgUnitId` của ĐƠN, không theo người bấm: cùng một sale mở hai đơn ở hai cơ sở
  // thì phải thấy hai luồng khác nhau. Đọc theo người bấm là pilot một cơ sở hoá ra bật cho
  // mọi đơn mà người của cơ sở đó chạm vào.
  const kieuMoi = await laThuTienLinhHoatBat(order.orgUnitId);
  if (!kieuMoi && !coManage) {
    return {
      ok: false as const,
      error:
        "Cơ sở của đơn này chưa bật thu học phí linh hoạt — chỉ kế toán mới gắn được giao dịch",
    };
  }

  // VIỆC 6 (chốt, rà đối kháng) — "là KẾ TOÁN" cho cổng V71 (gắn lại giao dịch kế toán đã bác) là `payments:manage` **TẠI CƠ SỞ CỦA ĐƠN**, không phải `payments:manage` ở đâu đó.
  // `checkPermission("payments:manage")` gọi TRẦN trả true cho kế toán ở BẤT KỲ cơ sở nào (seed GLOBAL), và `passesScope` là phép HỢP của mọi vai ⇒ sale@CS1 + kế toán@CS2 qua cả hai nửa
  // nhờ HAI vai khác nhau rồi được coi là kế toán ở đơn CS1, nơi họ chỉ là sale. Thu hẹp bằng `quyenTaiCoSoCuaDon` — CÙNG hàm mà 7 cổng thu thẻ POS đã dùng (lib/payments/pos/quyen-co-so.ts;
  // chỉ áp ở v2, ở v1 luôn true ⇒ đường cũ không đổi). Cờ này CHỈ dùng cho nguoiGan + lời báo trước; cổng cờ-tắt ở trên GIỮ `coManage` trần (đường cũ, nợ ghi ở docs §Việc 6).
  // Cùng MỘT lời gọi `checkPermission` — không hỏi quyền lần hai.
  const keToanTaiCoSoDon = coManage && quyenTaiCoSoCuaDon(actor, QUYEN_KE_TOAN_SAI_MA, order.centerId);
  return { ok: true as const, session, actor, order, kieuMoi, coManage, keToanTaiCoSoDon };
}

function lamMoi(orderId: string) {
  revalidatePath("/admin/bien-dong-so-du");
  revalidatePath("/bien-dong-so-du");
  revalidatePath(`/orders/${orderId}`);
}

/**
 * Nạp chi tiết một đơn để dựng bảng chia: mỗi con một khối, kèm các đợt đang mở.
 *
 * Số liệu lấy từ `noTheoCon` — CÙNG hàm mà màn đơn dùng. Dựng lại phép tính ở đây là mở đường
 * cho hai màn in hai con số khác nhau cho cùng một bé.
 *
 * VIỆC 6 · a1 (mục e) — `bankTransactionId` BẮT BUỘC (luật 7) và CHỈ để BÁO TRƯỚC: người không giữ `payments:manage` mà giao dịch đã bị kế toán bác cho CHÍNH đơn này thì
 * nghe câu từ chối ngay ở bước chọn đơn (đường `toast.error` có sẵn của màn), thay vì mở bảng chia, gõ xong số tiền rồi mới bị từ chối ở Lưu. Cổng THẬT vẫn ở `ganTienTheoCon`
 * (đọc lại dưới khoá) — hàm này không thay nó. Kế toán không bị báo trước (họ gắn lại được); đơn khác không bị ảnh hưởng.
 */
export async function taiChiTietDonDeGan(
  orderId: string,
  bankTransactionId: string,
): Promise<ChiTietDonDeGan | { error: string }> {
  const cong = await congGanVaoDon(orderId);
  if (!cong.ok) return { error: cong.error };
  const loiTien = await loiChanTienOnline(bankTransactionId);
  if (loiTien) return { error: loiTien };

  if (!cong.keToanTaiCoSoDon && (await giaoDichDaBiBacChoDon(orderId, bankTransactionId))) {
    return { error: CAU_GAN_TAY_DA_BI_BAC };
  }

  const so = await noTheoCon(orderId);
  const dotCuaCon = new Map<string, DotTrenMan[]>();
  for (const c of so.con) {
    dotCuaCon.set(
      c.orderItemId,
      c.dotDangMo.map((d) => ({
        paymentRequestId: d.id,
        installmentNo: d.installmentNo,
        conLai: Math.max(0, d.amountDue - d.daRot),
        hanDong: d.dueDate ? d.dueDate.toISOString() : null,
      })),
    );
  }

  return {
    orderId,
    code: cong.order.code,
    kieuMoi: cong.kieuMoi,
    donPhamVi: laDonPhamVi(cong.order.items),
    con: so.con.map((c) => ({
      orderItemId: c.orderItemId,
      ten: c.ten,
      khoa: c.khoa,
      conNo: c.conNo,
      dot: dotCuaCon.get(c.orderItemId) ?? [],
    })),
    // ⚠️ SỬA 17/09 — bản đầu lọc `dungDotDeChia(so.con)` để tìm đợt `orderItemId = NULL`, mà
    // hàm đó chỉ đi qua `so.con` nên nó KHÔNG BAO GIỜ sinh ra dòng NULL: danh sách này luôn
    // RỖNG, và mọi đơn trước 16/09 hiện ra 0 đợt để chia. Chú thích cũ nói "tra riêng" nhưng
    // thực ra lọc lại đúng cái danh sách vừa dựng — một câu chú thích ĐÚNG Ý mà SAI MÃ.
    //
    // Nay đọc từ `so.dotChuaGanCon`, trường mà `tinhNoTheoCon` lộ ra riêng cho việc này.
    dotChungChuaChiaCon: so.dotChuaGanCon.map((d) => ({
      paymentRequestId: d.id,
      installmentNo: d.installmentNo,
      conLai: Math.max(0, d.amountDue - d.daRot),
      hanDong: d.dueDate ? d.dueDate.toISOString() : null,
    })),
    chuaGanCon: so.chuaGanCon,
  };
}

/**
 * Gắn một giao dịch, chia đích danh theo đợt.
 *
 * `dong` tới TỪ CLIENT và không được tin: mọi phép kiểm (Σ đúng số tiền, mỗi đợt ≤ còn lại,
 * mỗi con ≤ còn nợ, đợt có thuộc đơn không) chạy LẠI ở `ganTienTheoCon`, bên trong khoá, trên
 * số đọc từ DB. Màn hình chỉ chặn sớm cho đỡ mất công bấm.
 */
export async function ganGiaoDichTheoConAction(input: {
  bankTransactionId: string;
  orderId: string;
  dong: DongChia[];
}): Promise<KetQua> {
  const cong = await congGanVaoDon(input.orderId);
  if (!cong.ok) return { ok: false, error: cong.error };
  // M8 D4 — đích là đơn Offline nhưng TIỀN là của đơn Online ⇒ cũng chặn (không chuyển sang đơn khác).
  const loiTien = await loiChanTienOnline(input.bankTransactionId);
  if (loiTien) return { ok: false, error: loiTien };
  const { actorId, actorName } = getAuditActor(cong.session);

  const kq = await ganTienTheoConVaDongPhieu({
    bankTransactionId: input.bankTransactionId,
    orderId: input.orderId,
    dong: input.dong,
    actor: { id: actorId ?? "", name: actorName },
    // VIỆC 6 · a1 (chủ dự án chốt 10/10/2026): người KHÔNG giữ `payments:manage` (sale, quản lý cơ sở) không gắn tay được giao dịch mà kế toán ĐÃ BÁC cho chính đơn này.
    // Truyền thẳng `docGiaoDichDaBiBac` — hàm DÙNG CHUNG của Việc 5, không bọc, không viết lại; lib gọi nó DƯỚI khoá đơn (tính lại, không tin client) và từ chối TRƯỚC phép ghi đầu tiên.
    // Kế toán (`payments:manage`) vẫn gắn được — quyết định cuối (V71). Đơn KHÁC không bị ảnh hưởng: vết bác khoá theo ĐƠN.
    nguoiGan: cong.keToanTaiCoSoDon ? { loai: "KE_TOAN" } : { loai: "KHAC", docGiaoDichDaBiBac },
  });
  if (!kq.ok) return { ok: false, error: kq.error };

  // Đơn vừa đủ tiền ⇒ cấp tài khoản phụ huynh, y như đường webhook. Idempotent, và chạy SAU
  // commit (không gọi việc ngoài trong transaction đang giữ khoá).
  if (kq.daDuTien) {
    await ensureParentAccountForOrder(input.orderId).catch((err) =>
      console.error("[gan-theo-con] cấp tài khoản phụ huynh:", err),
    );
  }

  // Quyền học theo phạm vi: tiền vừa được chia vào các đợt/dòng ⇒ xét cấp (vỏ KHÔNG NÉM, sau commit; cờ TẮT / đơn thường ⇒ no-op).
  await hichCapQuyenHocChoDon(input.orderId, "GAN_TAY", new Date());

  lamMoi(input.orderId);
  return {
    ok: true,
    message: `Đã chia ${kq.daChia.toLocaleString("vi-VN")}đ vào ${kq.soDong} đợt của đơn ${cong.order.code}.`,
  };
}

/**
 * Tạo thêm một đợt cho con NGAY TRONG màn gắn.
 *
 * Có mặt vì ca thật: tiền về mà bé chưa có đợt nào phù hợp. Bắt người dùng rời màn, mở đơn,
 * tạo đợt, quay lại tìm đúng giao dịch ấy là bốn bước cho một việc — và ở bước thứ ba người ta
 * quên mất mình đang làm gì.
 */
export async function taoDotChoConTaiChoAction(input: {
  orderId: string;
  orderItemId: string;
  soTien: number;
  dueDate?: string | null;
}): Promise<KetQua> {
  const cong = await congGanVaoDon(input.orderId);
  if (!cong.ok) return { ok: false, error: cong.error };
  const { actorId, actorName } = getAuditActor(cong.session);

  const han = input.dueDate ? new Date(input.dueDate) : null;
  if (han && Number.isNaN(han.getTime())) return { ok: false, error: "Hạn đóng không hợp lệ" };

  const kq = await taoDotChoCon({
    orderId: input.orderId,
    orderItemId: input.orderItemId,
    soTien: input.soTien,
    dueDate: han,
    centerId: cong.order.centerId,
    actor: { id: actorId ?? "", name: actorName },
  });
  if (!kq.ok) return { ok: false, error: kq.error };

  lamMoi(input.orderId);
  return { ok: true, message: `Đã tạo đợt ${kq.installmentNo}.` };
}

/**
 * GỠ một giao dịch đã gắn — CHỈ kế toán (`payments:manage`).
 *
 * `orderId` KHÔNG nhận từ client: suy ra từ chính các phân bổ của giao dịch. Nhận từ client
 * là mở đường cho "gỡ giao dịch A nhưng khai đơn B" — khoá sẽ giữ đơn B trong khi tay đụng
 * vào đơn A, tức chạy ngoài khoá mà trông như có khoá.
 */
export async function goGanGiaoDichAction(input: {
  bankTransactionId: string;
  lyDo: string;
  /** Mã phiếu thu người bấm ĐÃ THẤY và đồng ý thu hồi (PR4a). Rỗng/thiếu ⇒ khoản đã có phiếu bị từ chối kèm danh sách mã. */
  phieuThuDaXacNhan?: string[];
}): Promise<KetQua> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  if (!(await checkPermission("payments:manage"))) {
    return { ok: false, error: "Chỉ kế toán mới gỡ được giao dịch đã gắn" };
  }
  const lyDo = input.lyDo.trim();
  if (!lyDo) return { ok: false, error: "Cần ghi lý do gỡ" };

  const actor = await resolveActor(session.user.id);
  const phanBo = await scopedDb(actor, { bypass: true }).paymentAllocation.findFirst({
    where: { bankTransactionId: input.bankTransactionId },
    select: { paymentRequest: { select: { orderId: true } } },
  });
  if (!phanBo) return { ok: false, error: "Giao dịch này chưa gắn vào đâu" };
  const orderId = phanBo.paymentRequest.orderId;

  // Kế toán cơ sở không gỡ được giao dịch của đơn cơ sở khác — cùng luật với đường gắn.
  const order = await scopedDb(actor).order.findUnique({
    where: { id: orderId },
    select: { id: true, centerId: true, type: true },
  });
  if (!order || !passesScope("Order", order, actor)) {
    return { ok: false, error: "Không tìm thấy đơn hàng" };
  }
  // M8 D2 — gỡ gắn trên đơn Online ghi bút toán đảo «đã thu» ⇒ CHẶN. `goGanTheoCon` từ chối giao dịch rót chéo đơn, nên xét đơn suy từ phân bổ là đủ.
  const loiOnline = loiChanDonOnline(order.type);
  if (loiOnline) return { ok: false, error: loiOnline };

  const { actorId, actorName } = getAuditActor(session);
  const kq = await goGanTheoCon({
    bankTransactionId: input.bankTransactionId,
    orderId,
    lyDo,
    actor: { id: actorId ?? "", name: actorName },
    // Chỉ chuỗi, tối đa 20 mã: đầu vào của client là DỮ LIỆU, không phải quyền — lõi đối chiếu với phiếu THẬT của khoản.
    phieuThuDaXacNhan: (input.phieuThuDaXacNhan ?? []).filter((m): m is string => typeof m === "string").slice(0, 20),
  });
  if (!kq.ok) return { ok: false, error: kq.error, ...("canThuHoiPhieu" in kq ? { canThuHoiPhieu: kq.canThuHoiPhieu } : {}) };

  // Gỡ gắn chỉ có thể làm dòng THIẾU tiền: hích để dòng CHỜ (nếu có) đóng HUY thay vì treo lời "đã thu đủ" sai.
  await hichCapQuyenHocChoDon(orderId, "GAN_TAY", new Date());

  lamMoi(orderId);
  // Câu dựng từ ĐÚNG trạng thái cuối (thẻ đã hủy/hoàn ⇒ Bỏ qua; phiếu gộp mở lại / đóng) — rà
  // vòng 3, luật 12. Bản trước in cứng một câu sai với giao dịch thẻ.
  return { ok: true, message: thongDiepGoGan(kq) };
}
