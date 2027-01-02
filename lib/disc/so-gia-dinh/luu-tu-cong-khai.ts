import "server-only";
/**
 * GHI BÀI DISC LÀM Ở TRANG CÔNG KHAI VÀO SỔ GIA ĐÌNH (Owner 27/12/2026) — hợp đồng `lib/disc/vao-so-hop-dong.ts`.
 *
 *  · `userId` do nơi gọi lấy từ PHIÊN. Mọi id thành viên được tìm KÈM sổ của chính người ấy; id lạ ≡ KHONG_TIM_THAY.
 *  · Điểm TỰ CHẤM LẠI bằng đúng `engine.cham` của trang công khai; không có chỗ nào nhận điểm/nhóm do máy khách khai.
 *  · Dòng ghi ra giống hệt dòng của `nopBaiSo` (cùng cột, cùng thứ tự câu ⇒ cùng `maDe`). Bộ 16 câu mang phiên bản `1.1-r16` nên Sổ không so nó
 *    với lần làm bộ đầy đủ.
 *  · MỘT giao dịch dưới khoá theo tài khoản: tra lượt cũ → kiểm → ghi. Mã bài suy từ (tài khoản, khoá lượt, phần) ⇒ gửi lại / gửi đồng thời không
 *    đẻ thêm bài, thành viên hay sổ. Từ chối = `throw` (huỷ cả giao dịch).
 *  · KHÔNG nối `Student`, không gợi ý theo tên/SĐT, không chạm CRM. Vết đồng ý + audit không mang tên, lớp, điểm, nhóm.
 */
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";

import { writeAudit } from "@/lib/audit/audit-log";
import { db } from "@/lib/db";
import { maLoiAnToan } from "@/lib/disc/crm";
import type { DiscEngine } from "@/lib/disc/engine";
import { xepKieu } from "@/lib/disc/engine-goc/modules/report/cham";
import { rutChungCu } from "@/lib/disc/hieu-nhau/khia-canh";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { PHIEN_BAN_DE_CONG_KHAI_NGAN_HANG, veOKhung } from "@/lib/disc/ngan-hang/de-cong-khai";
import { isDiscGiaDinhV3Enabled } from "@/lib/flags";
import { DISC_VAO_SO_KEY, PHIEN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_CA_CAU_CU, type DaLuuVaoSo, type LuuVaoSo, type MaLoiVaoSo, type SoDeChon } from "@/lib/disc/vao-so-hop-dong";

import { boDeChoBai, tuoiTuNamSinh } from "./dinh-tuyen-bai";
import { chiSoCuaVai, vaiTuChiSo } from "./doc";
import { chayPhanTich, TRAN_BAI_MOI_NGUOI_MOI_NAM } from "./ghi";
import { DAU_CHUA_RO, type CachLam, type MaBoDe } from "./kieu";
import { LOP_MAM_NON, coHoiLop } from "./vai";
import { SO_THANH_VIEN_TOI_DA_SO } from "./validators";

type MaTuChoi = Exclude<MaLoiVaoSo, "CHUA_DANG_NHAP" | "QUA_NHIEU_LAN" | "DU_LIEU_SAI" | "CHUA_GHI_DUOC">;
class TuChoi extends Error {
  constructor(readonly ma: MaTuChoi) {
    super(ma);
  }
}

/** Thành viên để ba mẹ CHỌN. Chỉ đọc sổ của `userId`. */
export async function docSoDeChon(userId: string): Promise<SoDeChon> {
  const so = await db.discGiaDinh.findUnique({
    where: { ownerUserId: userId },
    select: { thanhVien: { where: { deletedAt: null }, orderBy: [{ thuTu: "asc" }, { createdAt: "asc" }], select: { id: true, ten: true, vaiTro: true, lop: true } } },
  });
  return { coSo: so !== null, nguoi: (so?.thanhVien ?? []).map((t) => ({ id: t.id, ten: t.ten, laTre: coHoiLop(vaiTuChiSo(t.vaiTro)), lop: t.lop })) };
}

type BaiDaCham = { boDe: MaBoDe; phienBanBoDe: string; cachLam: CachLam; diem: Prisma.InputJsonValue; kieu: Prisma.InputJsonValue; canhBao: string[]; maCau: string[]; cau: Prisma.InputJsonValue };

function chamLai(engine: DiscEngine, maMongDoi: string | undefined, bai: { maBoDe: string; traLoi: Record<string, number> }, nhanChuaRo: boolean): BaiDaCham {
  if (!maMongDoi || bai.maBoDe !== maMongDoi) throw new TuChoi("BAI_KHONG_HOP_LE");
  // Câu ngân hàng được đưa về ô khung rồi chấm bằng câu gốc của ô; lịch sử «đã gặp» giữ đúng mã câu đã hỏi.
  const goc = veOKhung(bai.maBoDe as MaBoDe, bai.traLoi);
  if (!goc) throw new TuChoi("BAI_KHONG_HOP_LE");
  const r = engine.cham(bai.maBoDe, goc.traLoi);
  const boDe = bai.maBoDe as MaBoDe;
  const chung = {
    boDe,
    // Bộ MN do người lớn trả lời hộ ⇒ trong Sổ là góc nhìn của phụ huynh; các bộ khác con tự làm (luật tuổi: `boDeChoBai`).
    cachLam: boDe === "MN" ? ("GOC_NHIN" as const) : ("TU_LAM" as const),
    maCau: goc.maCau,
    cau: rutChungCu(boDe, bai.traLoi) as unknown as Prisma.InputJsonValue,
  };
  // Câu trả lời chưa nghiêng rõ ⇒ lưu đúng trạng thái đó, không điểm, không nhóm. Thiếu câu / câu lạ / mức sai vẫn bị từ chối như cũ.
  if (!r.ok && r.lyDo === "TRA_LOI_PHANG" && nhanChuaRo) {
    return { ...chung, phienBanBoDe: goc.laNganHang ? PHIEN_BAN_DE_CONG_KHAI_NGAN_HANG : engine.layBoDe(bai.maBoDe)!.phienBan, diem: DAU_CHUA_RO, kieu: DAU_CHUA_RO, canhBao: [] };
  }
  if (!r.ok || !r.ketQua.xepHang) throw new TuChoi("BAI_KHONG_HOP_LE");
  const { diem, xepHang, phienBanBoDe, canhBao } = r.ketQua;
  return {
    ...chung,
    phienBanBoDe: goc.laNganHang ? PHIEN_BAN_DE_CONG_KHAI_NGAN_HANG : phienBanBoDe,
    diem,
    kieu: xepKieu(diem, xepHang) as unknown as Prisma.InputJsonValue,
    canhBao: [...(canhBao ?? [])],
  };
}

/**
 * Bộ đề mà Sổ sẽ phát cho bé này có đúng là bộ của bài không. Năm sinh THẬT trong Sổ luôn thắng. Một luật riêng cho lớp 3 chưa khai năm sinh: ba mẹ
 * đã trả lời «con chưa đủ 8 tuổi» ở trang công khai ⇒ nhận bài góc nhìn phụ huynh (bộ MN), đúng như luật «dưới 8 tuổi không tự làm» của Sổ. Câu trả
 * lời đó không được lưu và không suy ra tuổi.
 */
export function baiHopVoiBe(be: { vaiTro: ReturnType<typeof vaiTuChiSo>; lop: string | null; namSinh: number | null }, bai: { boDe: MaBoDe; cachLam: CachLam }, duDu8: boolean | undefined, namNay: number): boolean {
  const tuoi = tuoiTuNamSinh(be.namSinh, namNay);
  if (tuoi === null && be.lop === "3" && duDu8 === false) return bai.boDe === "MN" && bai.cachLam === "GOC_NHIN";
  const bo = boDeChoBai({ vaiTro: be.vaiTro, lop: be.lop, tuoi }, bai.cachLam);
  return bo.duoc && bo.boDe === bai.boDe;
}

export const lopTrongSo = (bacHoc: string): string => (bacHoc === "MN" ? LOP_MAM_NON : bacHoc);

const maBai = (userId: string, khoa: string, phan: "PH" | "HS") => `cc_${createHash("sha256").update(JSON.stringify([userId, khoa, phan])).digest("hex").slice(0, 40)}`;

export type BoiCanhLuu = { engine: DiscEngine; now: Date; ip?: string; userAgent?: string };
export type KetQuaLuuTuCongKhai = { ok: true; daLuu: DaLuuVaoSo } | { ok: false; ma: MaTuChoi };

export async function luuTuCongKhai(userId: string, d: LuuVaoSo, bc: BoiCanhLuu): Promise<KetQuaLuuTuCongKhai> {
  try {
    const r = await ghiMotLan(userId, d, bc).catch((e: unknown) => {
      // Đua với nút «Lập sổ gia đình» trong Cổng (không cùng khoá): UNIQUE(ownerUserId) giữ một sổ, lượt sau thấy sổ đó.
      if ((e as { code?: string } | null)?.code === "P2002") return ghiMotLan(userId, d, bc);
      throw e;
    });
    if (r.vuaGhi) {
      // Bài đã nằm trong sổ; bản phân tích cả nhà hỏng thì lần làm bài kế tính lại, không báo «chưa lưu».
      await chayPhanTich(userId, bc.now).catch((e: unknown) => {
        const ma = maLoiAnToan(e);
        console.error("[disc/vao-so] phan tich:", ma);
      });
    }
    return { ok: true, daLuu: r.daLuu };
  } catch (e) {
    if (e instanceof TuChoi) return { ok: false, ma: e.ma };
    throw e;
  }
}

async function ghiMotLan(userId: string, d: LuuVaoSo, { engine, now, ip, userAgent }: BoiCanhLuu): Promise<{ vuaGhi: boolean; daLuu: DaLuuVaoSo }> {
  const namNay = namHienTaiVN(now);
  const idPH = maBai(userId, d.idempotencyKey, "PH");
  const idHS = maBai(userId, d.idempotencyKey, "HS");
  // Trạng thái «chưa xác định» chỉ nhận khi ba mẹ thấy đúng bản đồng ý có nói tới nó, và màn đọc nó đang bật.
  const nhanChuaRo = isDiscGiaDinhV3Enabled() && d.dongY === PHIEN_BAN_LUU_CA_CAU;
  const phuHuynh = d.baiNguoiLon ? chamLai(engine, engine.chonBoDe({ vai: "PH", namNay })?.ma, d.baiNguoiLon, nhanChuaRo) : null;
  const con = d.con ? chamLai(engine, engine.chonBoDe({ vai: "HS", bacHoc: d.con.bacHoc, ...(d.con.duDu8 === undefined ? {} : { duDu8: d.con.duDu8 }), namNay })?.ma, d.con.bai, nhanChuaRo) : null;

  return db.$transaction(
    async (txRaw) => {
      const tx = txRaw as unknown as Prisma.TransactionClient;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`disc-so:${userId}`}))`;

      const cu = await tx.discBaiLam.findMany({ where: { id: { in: [idPH, idHS] }, giaDinh: { ownerUserId: userId } }, select: { id: true, tenLuc: true } });
      if (cu.length > 0) {
        const ten = (id: string) => cu.find((b) => b.id === id)?.tenLuc ?? null;
        return { vuaGhi: false, daLuu: { nguoiLon: ten(idPH), con: ten(idHS) } };
      }

      const audit = (entityType: string, entityId: string, action: string, newValues: Record<string, unknown>) =>
        writeAudit({ actor: { id: userId, name: "Phụ huynh (sổ DISC)" }, module: "disc", entityType, entityId, action, newValues, tx });

      let so = await tx.discGiaDinh.findUnique({ where: { ownerUserId: userId }, select: { id: true } });
      const laSoMoi = so === null;
      if (!so) {
        if (d.nguoiLon?.cach !== "moi") throw new TuChoi(d.nguoiLon ? "KHONG_TIM_THAY" : "CAN_NGUOI_LON");
        so = await tx.discGiaDinh.create({ data: { ownerUserId: userId, ten: "Gia đình" }, select: { id: true } });
        await audit("DiscGiaDinh", so.id, "disc.so.tao", { soThanhVien: 1, nguon: "trang-cong-khai" });
      }
      const giaDinhId = so.id;
      const chon = { id: true, ten: true, vaiTro: true, lop: true, namSinh: true, thuTu: true } as const;
      const hienCo = await tx.discThanhVien.findMany({ where: { giaDinhId, deletedAt: null }, select: chon });
      type Nguoi = (typeof hienCo)[number];

      const them = async (data: { ten: string; vaiTro: number; lop: string | null; laChuSo: boolean }): Promise<Nguoi> => {
        if (hienCo.length >= SO_THANH_VIEN_TOI_DA_SO) throw new TuChoi("DAY_THANH_VIEN");
        const moi = await tx.discThanhVien.create({ data: { giaDinhId, thuTu: hienCo.reduce((m, t) => Math.max(m, t.thuTu + 1), 0), ...data }, select: chon });
        hienCo.push(moi);
        await audit("DiscThanhVien", moi.id, "disc.thanhvien.them", { nguon: "trang-cong-khai" });
        return moi;
      };
      const tim = (id: string, laTre: boolean): Nguoi => {
        const t = hienCo.find((x) => x.id === id && coHoiLop(vaiTuChiSo(x.vaiTro)) === laTre);
        if (!t) throw new TuChoi("KHONG_TIM_THAY");
        return t;
      };

      let nguoiLon: Nguoi | null = null;
      if (d.nguoiLon && (phuHuynh || laSoMoi)) {
        nguoiLon = d.nguoiLon.cach === "chon" ? tim(d.nguoiLon.id, false) : await them({ ten: d.nguoiLon.ten, vaiTro: chiSoCuaVai(d.nguoiLon.vai), lop: null, laChuSo: laSoMoi });
      }
      let be: Nguoi | null = null;
      if (d.con && con) {
        const lopBai = lopTrongSo(d.con.bacHoc);
        be = d.con.ai.cach === "chon" ? tim(d.con.ai.id, true) : await them({ ten: d.con.ai.ten, vaiTro: chiSoCuaVai("con"), lop: lopBai, laChuSo: false });
        // Lớp đã ghi trong Sổ giữ nguyên; chỉ điền khi còn trống.
        const lop = be.lop ?? lopBai;
        if (!baiHopVoiBe({ vaiTro: vaiTuChiSo(be.vaiTro), lop, namSinh: be.namSinh }, con, d.con.duDu8, namNay)) throw new TuChoi("LOP_KHONG_KHOP");
        if (be.lop === null) await tx.discThanhVien.update({ where: { id: be.id }, data: { lop } });
      }

      const ghiBai = async (id: string, t: Nguoi, b: BaiDaCham) => {
        const mocNam = new Date(now.getTime() - 365 * 86_400_000);
        if ((await tx.discBaiLam.count({ where: { giaDinhId, thanhVienId: t.id, createdAt: { gte: mocNam } } })) >= TRAN_BAI_MOI_NGUOI_MOI_NAM) throw new TuChoi("QUA_NHIEU_BAI");
        const { maCau, cau, ...cot } = b;
        await tx.discBaiLam.create({
          data: { id, giaDinhId, thanhVienId: t.id, tenLuc: t.ten, nguoiTraLoiId: userId, maDe: createHash("sha256").update(maCau.join("|")).digest("hex"), ...cot },
          select: { id: true },
        });
        await tx.discCauDaThay.createMany({ data: maCau.map((m) => ({ thanhVienId: t.id, maCau: m, lanDau: now })), skipDuplicates: true });
        // Câu trả lời làm căn cứ: CHỈ khi ba mẹ chọn đúng bản đồng ý có nói tới nó.
        const luuCau = (d.dongY === PHIEN_BAN_LUU_CA_CAU || d.dongY === PHIEN_BAN_LUU_CA_CAU_CU) && isDiscGiaDinhV3Enabled();
        if (luuCau) await tx.discCanCu.create({ data: { baiLamId: id, cau }, select: { baiLamId: true } });
        await audit("DiscBaiLam", id, "disc.bai.vao-so", { dongY: d.dongY });
      };
      if (phuHuynh && nguoiLon) await ghiBai(idPH, nguoiLon, phuHuynh);
      if (con && be) await ghiBai(idHS, be, con);

      // Mốc cần giữ là lần đồng ý ĐẦU của phiên bản này; từng lượt lưu nằm ở audit `disc.bai.vao-so`.
      await tx.sitePolicyAcceptance.upsert({
        where: { userId_policyKey_version: { userId, policyKey: DISC_VAO_SO_KEY, version: d.dongY } },
        create: { userId, policyKey: DISC_VAO_SO_KEY, version: d.dongY, ip: ip ?? null, userAgent: userAgent?.slice(0, 500) ?? null },
        update: {},
      });
      return { vuaGhi: true, daLuu: { nguoiLon: phuHuynh ? (nguoiLon?.ten ?? null) : null, con: be?.ten ?? null } };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}
