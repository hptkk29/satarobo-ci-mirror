// @vitest-environment node
/**
 * [GGD-TK-*] DISC V2 «Lưu vào tài khoản phụ huynh» đầu-cuối trên Postgres thật, engine thật, route thật:
 * lưu → nhận bài bằng OTP → phụ huynh thấy ở cổng → người khác không thấy → xoá được. Cờ Góc gia đình V2 BẬT.
 *
 * Thân yêu cầu dựng ĐÚNG như `components/public/disc/v2/luu-tai-khoan.tsx`: bộ đề ba/mẹ chọn TRƯỚC khi biết năm sinh (tuổi giả định
 * `TUOI_NGUOI_LON_GIA_DINH`), hồ sơ đi qua `kiemTraHoSoNhap`, rồi `POST /api/disc/luu`.
 *
 * KHÔNG kiểm được ở máy: OTP gửi thật (ZNS/SMS) — dùng cửa `OTP_TEST_FIXED_CODE` (bị cấm ở production); bấm giao diện trên trình duyệt.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const PHIEN = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ "user-agent": "vitest" }) }));
vi.mock("@/lib/auth", () => ({ auth: async () => (PHIEN.userId ? { user: { id: PHIEN.userId, role: "PARENT" } } : null) }));

import { db } from "../../lib/db";
import { ensureDiscEngine } from "../../lib/disc/engine-dang-ky";
import { boDeChoKhach, layEngine } from "../../lib/disc/engine";
import { TUOI_NGUOI_LON_GIA_DINH } from "../../lib/disc/ket-qua-cong-khai/cham";
import { HO_SO_TRONG, kiemTraHoSoNhap } from "../../components/disc/ho-so-form";
import { nhanBaiDisc, yeuCauOtpNhan } from "../../lib/disc/nhan";
import { taoNhanDeps } from "../../lib/disc/nhan-prisma";
import { docChiTietLuot, docDanhSachLuot } from "../../lib/disc/portal-doc";
import { xoaKetQuaCuaToi } from "../../lib/disc/vong-doi";
import { xoaCuaChuStore } from "../../lib/disc/store-prisma";
import { GET as portalBaoCao } from "../../app/(portal)/portal/disc/[id]/bao-cao/route";
import { RUN, assertCiTest, don, khoaIdem, sdtChuan, sdtMoi } from "./_fx";
import { MA_OTP_TEST, batMoiTruongThu, goiLuu, layBoDe, namNay, traLoiBienThien } from "./_hanh-trinh";

const describeDb = RUN ? describe : describe.skip;
batMoiTruongThu();
const TEN_PH = "DISCDB Phụ huynh Lưu-V2";
const TEN_CON = "Bé Kiểm-Lưu-V2";
const envCu = process.env.GOC_GIA_DINH_V2_ENABLED;

describeDb("[GGD-TK] DISC V2 lưu vào tài khoản", () => {
  const sdts: string[] = [];
  beforeAll(async () => {
    await assertCiTest();
    ensureDiscEngine();
    await don();
  });
  beforeEach(() => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.DISC_ENABLED = "true"; // W15: luồng DISC MỚI theo cờ riêng (cần DISC_ENABLED) — ca này là S4 (cả hai bật), y như trước W15
    process.env.DISC_MOI_ENABLED = "true";
    PHIEN.userId = null;
  });
  afterAll(async () => {
    const t = sdts.flatMap((s) => [s, sdtChuan(s)]);
    await db.otpRequest.deleteMany({ where: { target: { in: t } } });
    await db.user.deleteMany({ where: { OR: [{ password: "x-ggdtk" }, { phone: { in: t }, lastLoginAt: null }] } });
    await don();
    await db.$disconnect();
    if (envCu === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    else process.env.GOC_GIA_DINH_V2_ENABLED = envCu;
    delete process.env.DISC_MOI_ENABLED;
  });

  async function luuNhuV2(namSinhPh: number) {
    const sdt = sdtMoi();
    sdts.push(sdt);
    const nam = namNay();
    const namSinhCon = nam - 10;
    // Bước 1 của V2: bộ đề ba/mẹ dựng ở máy chủ khi CHƯA hỏi năm sinh ba/mẹ.
    const boPh = boDeChoKhach(layEngine()!, { vai: "PH", namSinh: nam - TUOI_NGUOI_LON_GIA_DINH, namNay: nam })!;
    const boHs = await layBoDe("HS", namSinhCon, "4");
    const hs = kiemTraHoSoNhap(
      {
        ...HO_SO_TRONG,
        phuHuynh: { ...HO_SO_TRONG.phuHuynh, hoTen: TEN_PH, vaiTro: "ME", namSinh: String(namSinhPh) },
        hocSinh: { hoTen: TEN_CON, namSinh: String(namSinhCon), bacHoc: "4" },
        xacNhanLech: true,
      },
      nam,
    );
    if (!hs.ok) throw new Error(JSON.stringify(hs.loi));
    const key = khoaIdem("tk");
    const r = await goiLuu({
      idempotencyKey: key,
      soDienThoai: sdt,
      email: null,
      dongY: { xuLyHoSo: true, tiepThi: false },
      diaChi: null,
      phuHuynh: hs.hoSo.phuHuynh,
      hocSinh: hs.hoSo.hocSinh,
      bai: { phuHuynh: { maBoDe: boPh.ma, traLoi: traLoiBienThien(boPh, 0) }, hocSinh: { maBoDe: boHs.ma, traLoi: traLoiBienThien(boHs, 1) } },
    });
    expect([r.status, r.status === 200 ? "" : JSON.stringify(r.json)]).toEqual([200, ""]);
    const bai = await db.discSubmission.findUniqueOrThrow({ where: { idempotencyKey: key } });
    return { sdt, namSinhCon, bai, maNhan: r.json.maNhan as string };
  }

  const kichHoat = async (sdt: string, maNhan: string, namSinhCon: number) => {
    await yeuCauOtpNhan({ soDienThoai: sdt, cooldownMacDinhSec: 60, phien: null, deps: taoNhanDeps(new Date()) });
    return nhanBaiDisc({ soDienThoai: sdt, otp: MA_OTP_TEST, maNhan, namSinhCon, matKhau: "MatKhau-Gia-123", phien: null, deps: taoNhanDeps(new Date()) });
  };
  const baoCao = (id: string) => portalBaoCao(new Request(`http://localhost/portal/disc/${id}/bao-cao`), { params: Promise.resolve({ id }) });

  it("[GGD-TK-01] năm sinh ba/mẹ khác tuổi giả định vẫn lưu được (bộ đề ba/mẹ không phụ thuộc năm sinh)", async () => {
    for (const ns of [namNay() - 55, namNay() - 22]) {
      const a = await luuNhuV2(ns);
      expect(a.bai.claimStatus).toBe("PENDING_CLAIM");
    }
  });

  it("[GGD-TK-02] lưu → lead chỉ nhận tài liệu (không chia) → kích hoạt OTP → chủ thấy ở cổng → người khác không → xoá được", async () => {
    const a = await luuNhuV2(namNay() - 36);
    const lead = await db.lead.findUniqueOrThrow({ where: { id: a.bai.leadId! }, select: { familyConsentStage: true, assignedToId: true, consentMarketing: true } });
    expect(lead).toEqual({ familyConsentStage: "TAI_LIEU", assignedToId: null, consentMarketing: false });

    // Chưa kích hoạt: không tài khoản nào thấy.
    const khac = await db.user.create({
      data: { phone: sdtChuan(sdtMoi()), role: "PARENT", roles: ["PARENT"], password: "x-ggdtk", accountStatus: "ACTIVE", isActive: true },
      select: { id: true },
    });
    expect((await docDanhSachLuot(khac.id)).tong).toBe(0);

    expect(await kichHoat(a.sdt, a.maNhan, a.namSinhCon)).toMatchObject({ ok: true, taoTaiKhoanMoi: true });
    const chu = await db.user.findFirstOrThrow({ where: { phone: sdtChuan(a.sdt) }, select: { id: true } });
    expect((await docDanhSachLuot(chu.id)).luot.map((l) => l.id)).toEqual([a.bai.id]);
    expect((await docChiTietLuot(chu.id, a.bai.id))?.nguoi.map((n) => n.hoTen).sort()).toEqual([TEN_CON, TEN_PH].sort());
    PHIEN.userId = chu.id;
    expect((await baoCao(a.bai.id)).status).toBe(200);

    expect(await docChiTietLuot(khac.id, a.bai.id)).toBeNull();
    PHIEN.userId = khac.id;
    expect((await baoCao(a.bai.id)).status).toBe(404);
    PHIEN.userId = null;
    expect((await baoCao(a.bai.id)).status).toBe(401);
    const xoa = (userId: string) => xoaKetQuaCuaToi({ userId, id: a.bai.id, xacNhan: "XOA", store: xoaCuaChuStore, now: new Date() });
    expect(await xoa(khac.id)).toEqual({ ok: false, loi: "KHONG_CO_GI_DE_XOA" });

    expect(await xoa(chu.id)).toEqual({ ok: true, soBai: 1 });
    expect((await docDanhSachLuot(chu.id)).tong).toBe(0);
    expect(await docChiTietLuot(chu.id, a.bai.id)).toBeNull();
    PHIEN.userId = chu.id;
    expect((await baoCao(a.bai.id)).status).toBe(404);
    expect(await db.discSubject.count({ where: { submissionId: a.bai.id } })).toBe(0);
  });
});
