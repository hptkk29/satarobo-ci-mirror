/**
 * Đọc bảng «Từng món quà». Số máy: TOÀN HỆ, ẩn danh, đọc `db` trần như `./pheu`. Số lead: CHỈ qua client đã `scopedDb(actor)` nơi gọi truyền vào.
 * Lead ở đây là lead tự tạo khi khách nhận quà bằng tài khoản (`eventId` tiền tố riêng), lọc theo NGÀY TẠO: `lastInboundAt` nhảy mỗi lần nhận thêm quà
 * nên lọc theo ngày nhận sẽ đếm một lead là «mới» nhiều lần.
 */
import "server-only";
import { db } from "@/lib/db";
import type { scopedDb } from "@/lib/db-scope";
import { parseVnYmd, vnDateOnly, vnEndOfDay } from "@/lib/time/vn";
import { NGUON_QUA } from "../hop-dong";
import { TIEN_TO_LEAD_TAI_KHOAN } from "../qua-tai-khoan-hop-dong";
import { SU_KIEN_CUA_QUA, SU_KIEN_VAO, tinhTheoQua, type BaoCaoTheoQua } from "./theo-qua-tinh";

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export async function docBaoCaoTheoQua(p: { sdb: Pick<ReturnType<typeof scopedDb>, "lead">; khoang: { tu?: string; den?: string } }): Promise<BaoCaoTheoQua> {
  const tu = p.khoang.tu ? parseVnYmd(p.khoang.tu) : null;
  const den = p.khoang.den ? parseVnYmd(p.khoang.den) : null;
  const ngay = tu || den ? { day: { ...(tu ? { gte: vnDateOnly(tu) } : {}), ...(den ? { lte: vnDateOnly(den) } : {}) } } : {};
  // `persistent: true` = máy đã đồng ý cookie phân tích. Dòng mã tạm của bản trước 31/12/2026 còn trong bảng nhưng không được tính.
  const mocVao = Object.values(SU_KIEN_VAO);
  const can = { persistent: true, OR: [{ feature: { in: [...NGUON_QUA] }, event: { in: [...Object.values(SU_KIEN_CUA_QUA), ...mocVao] } }, { feature: "chung", event: { in: [...mocVao, "return_visit"] } }] };
  const [dem, dau, vao, lead] = await Promise.all([
    // Khoá duy nhất của bảng là máy × tính năng × sự kiện × ngày ⇒ số dòng chính là số lượt máy theo ngày.
    db.familyFunnelEvent.groupBy({ by: ["feature", "event"], where: { ...can, ...ngay }, _count: { _all: true } }),
    db.familyFunnelEvent.groupBy({ by: ["feature", "event"], where: can, _min: { day: true } }),
    db.familyFunnelEvent.findMany({ where: { ...ngay, persistent: true, event: { in: mocVao } }, select: { deviceKey: true, day: true, feature: true, event: true } }),
    p.sdb.lead.findMany({
      where: {
        deletedAt: null,
        eventId: { startsWith: TIEN_TO_LEAD_TAI_KHOAN },
        ...(tu || den ? { createdAt: { ...(tu ? { gte: tu } : {}), ...(den ? { lte: vnEndOfDay(den) } : {}) } } : {}),
      },
      select: { familyGifts: true, phone: true },
    }),
  ]);
  return tinhTheoQua({
    dem: new Map(dem.map((d) => [`${d.feature}|${d.event}`, d._count._all])),
    ngayDau: new Map(dau.flatMap((d) => (d._min.day ? [[`${d.feature}|${d.event}`, ymd(d._min.day)] as const] : []))),
    vao: vao.map((d) => ({ deviceKey: d.deviceKey, ngay: ymd(d.day), feature: d.feature, event: d.event })),
    lead: lead.map((l) => ({ qua: l.familyGifts, coSo: l.phone.trim() !== "" })),
    tu: tu ? ymd(vnDateOnly(tu)) : null,
    den: den ? ymd(vnDateOnly(den)) : null,
  });
}
