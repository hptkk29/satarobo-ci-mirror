// @vitest-environment node
/**
 * [HN-DB-*] DISC V3 «Hiểu nhau» trên Postgres THẬT: câu trả lời chỉ được giữ khi có đồng ý riêng, xoá được, không lẫn sổ; dấu vết dùng; đề ngân hàng ở trang
 * công khai vào đúng lịch sử «đã gặp»; hai người mở bài cùng lúc không trùng câu. Dữ liệu GIẢ, dọn theo tài khoản tạo ở đây.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../../lib/db";
import { engineThat } from "../../lib/disc/engine-that";
import { deCongKhai } from "../../lib/disc/ngan-hang/de-cong-khai";
import { dePhatRaTuVe } from "../../lib/disc/so-gia-dinh/bai-lam";
import { docHieuNhau, docSo } from "../../lib/disc/so-gia-dinh/doc";
import { PHIEN_BAN_LUU_CAU_TRONG_SO } from "../../lib/disc/so-gia-dinh/dong-y-luu-cau";
import { ghiDauVet, luuThanhVien, nopBaiSo, phatDeCho, taoSo, xoaBaiLam, xoaCauTraLoi, xoaThanhVien } from "../../lib/disc/so-gia-dinh/ghi";
import { luuTuCongKhai } from "../../lib/disc/so-gia-dinh/luu-tu-cong-khai";
import { dungManNha } from "../../lib/disc/so-gia-dinh/man-hinh-nha";
import { layKhoaDisc } from "../../lib/disc/phone-key";
import { PHIEN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_CA_CAU_CU, PHIEN_BAN_LUU_VAO_SO } from "../../lib/disc/vao-so-hop-dong";
import { RUN, assertCiTest, khoaIdem } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const NOW = new Date("2026-12-30T03:00:00.000Z");
const ids: string[] = [];
let dem = 0;
const taoUser = async () => {
  const u = await db.user.create({ data: { email: `hn-${Date.now()}-${++dem}@example.invalid`, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true }, select: { id: true } });
  ids.push(u.id);
  return u.id;
};
const muc = (n: number, toiDa: number, lech = 0) => Array.from({ length: n }, (_, i) => ((i * 7 + (i % 3) + lech) % toiDa) + 1);
const baiCong = (boDe: "PH" | "TH", lech = 0, tranh: string[] = []) => {
  const de = deCongKhai(boDe, { nganHang: true, tranh });
  const m = muc(16, de.thang.length, lech);
  return { maBoDe: boDe, traLoi: Object.fromEntries(de.cau.map((c, i) => [c.id, m[i]!])) };
};
const phang = (boDe: "PH" | "TH") => {
  const de = deCongKhai(boDe, { nganHang: true, tranh: [] });
  return { maBoDe: boDe, traLoi: Object.fromEntries(de.cau.map((c) => [c.id, Math.ceil(de.thang.length / 2)])) };
};
const luu = (u: string, dongY: typeof PHIEN_BAN_LUU_CA_CAU | typeof PHIEN_BAN_LUU_CA_CAU_CU | typeof PHIEN_BAN_LUU_VAO_SO, o: { ph?: ReturnType<typeof baiCong>; th?: ReturnType<typeof baiCong>; khoa?: string } = {}) =>
  luuTuCongKhai(
    u,
    { viec: "luu", idempotencyKey: o.khoa ?? khoaIdem("hn"), dongY, nguoiLon: { cach: "moi", ten: "Mẹ", vai: "me" }, baiNguoiLon: o.ph ?? baiCong("PH"), con: { ai: { cach: "moi", ten: "Bé" }, bacHoc: "4", bai: o.th ?? baiCong("TH", 1) } },
    { engine: engineThat, now: NOW },
  );
const demCau = (u: string) => db.discCanCu.count({ where: { bai: { giaDinh: { ownerUserId: u } } } });
async function lamTrongSo(u: string, tv: string, them: Record<string, unknown> = {}) {
  const p = await phatDeCho(u, { thanhVienId: tv, cachLam: "TU_LAM" }, NOW);
  if (!p.ok) throw new Error(p.thongBao);
  const m = muc(p.de.cau.length, p.de.thang.length);
  return { p, n: await nopBaiSo(u, { thanhVienId: tv, cachLam: "TU_LAM", ve: p.de.ve, traLoi: Object.fromEntries(m.map((v, i) => [String(i), v])), ...them }, NOW) };
}

describeDb("[HN-DB] DISC V3 trên Postgres thật", () => {
  beforeAll(() => assertCiTest());
  beforeEach(() => {
    for (const c of ["DISC_ENABLED", "GOC_GIA_DINH_V2_ENABLED", "DISC_BO_DE_16_ENABLED", "DISC_NGAN_HANG_ENABLED", "DISC_GIA_DINH_V3_ENABLED"]) vi.stubEnv(c, "true");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.discGiaDinh.deleteMany({ where: { ownerUserId: { in: ids } } });
    await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[HN-DB-CR1] chọn mức trung tính ở trang công khai: lưu đúng trạng thái «chưa xác định», không điểm, không nhóm; gửi lại không đẻ thêm; xoá được", async () => {
    const u = await taoUser();
    const khoa = khoaIdem("cr");
    const lan = () => luu(u, PHIEN_BAN_LUU_CA_CAU, { ph: phang("PH"), th: phang("TH"), khoa });
    expect(await lan()).toMatchObject({ ok: true, daLuu: { nguoiLon: "Mẹ", con: "Bé" } });
    expect(await lan()).toMatchObject({ ok: true });
    const so = (await docSo(u))!;
    expect(so.bai).toEqual([]);
    expect(so.chuaRo).toHaveLength(2);
    for (const r of await db.discBaiLam.findMany({ where: { giaDinhId: so.id }, select: { diem: true, kieu: true } })) expect(JSON.stringify(r)).not.toMatch(/"[DISC]":|truc|cap/);
    const vm = dungManNha(so, await docHieuNhau(so.id), 2026);
    expect(vm.nguoi.map((n) => n.trangThai)).toEqual(["chua-ro", "chua-ro"]);
    expect(vm.cap[0]!.chinh).toBeNull();
    expect(await db.discPhanTich.count({ where: { giaDinhId: so.id } })).toBe(0);
    expect(await xoaBaiLam(u, so.chuaRo[0]!.id, NOW)).toMatchObject({ ok: true });
    expect((await docSo(u))!.chuaRo).toHaveLength(1);
    expect(await demCau(u)).toBe(1);
  });

  it("[HN-DB-CR2] bản đồng ý cũ, bản chỉ lưu kết quả, hoặc cờ V3 tắt ⇒ vẫn từ chối bài chưa rõ, không ghi gì", async () => {
    const u = await taoUser();
    const o = { ph: phang("PH"), th: phang("TH") };
    for (const v of [PHIEN_BAN_LUU_CA_CAU_CU, PHIEN_BAN_LUU_VAO_SO] as const) expect(await luu(u, v, o)).toEqual({ ok: false, ma: "BAI_KHONG_HOP_LE" });
    vi.stubEnv("DISC_GIA_DINH_V3_ENABLED", "false");
    expect(await luu(u, PHIEN_BAN_LUU_CA_CAU, o)).toEqual({ ok: false, ma: "BAI_KHONG_HOP_LE" });
    expect(await db.discGiaDinh.count({ where: { ownerUserId: u } })).toBe(0);
  });

  it("[HN-DB-CR3] trong Sổ: chưa rõ thì hỏi trước, chưa ghi, bản nháp còn; bấm lưu mới ghi; lần chưa rõ không đẩy lùi kết quả cũ", async () => {
    const u = await taoUser();
    expect((await luu(u, PHIEN_BAN_LUU_CA_CAU)).ok).toBe(true);
    const so = (await docSo(u))!;
    const me = so.thanhVien.find((t) => t.ten === "Mẹ")!.id;
    const p = await phatDeCho(u, { thanhVienId: me, cachLam: "TU_LAM" }, NOW);
    if (!p.ok) throw new Error(p.thongBao);
    const than = { thanhVienId: me, cachLam: "TU_LAM", ve: p.de.ve, traLoi: Object.fromEntries(p.de.cau.map((_, i) => [String(i), 3])) };
    expect(await nopBaiSo(u, than, NOW)).toMatchObject({ ok: false, loi: "CHUA_RO" });
    expect((await docSo(u))!.chuaRo).toEqual([]);
    expect(await db.discBanNhap.count({ where: { thanhVienId: me } })).toBe(1);
    expect(await nopBaiSo(u, { ...than, luuChuaRo: true }, new Date(NOW.getTime() + 60_000))).toMatchObject({ ok: true, diem: null, truoc: null });
    const sau = (await docSo(u))!;
    expect([sau.bai.length, sau.chuaRo.length]).toEqual([2, 1]);
    expect(dungManNha(sau, await docHieuNhau(so.id), 2026).nguoi.map((n) => [n.ten, n.trangThai, n.chuaRo.length])).toEqual([["Mẹ", "du", 1], ["Bé", "du", 0]]);
    // Cờ tắt ⇒ như trước: từ chối kèm lý do.
    vi.stubEnv("DISC_GIA_DINH_V3_ENABLED", "false");
    const q = await phatDeCho(u, { thanhVienId: me, cachLam: "TU_LAM" }, NOW);
    if (!q.ok) throw new Error(q.thongBao);
    expect(await nopBaiSo(u, { ...than, ve: q.de.ve, traLoi: Object.fromEntries(q.de.cau.map((_, i) => [String(i), 3])), luuChuaRo: true }, NOW)).toMatchObject({ ok: false, loi: "NOP_BAI_LOI" });
  });

  it("[HN-DB-01] đồng ý bản có câu trả lời ⇒ giữ tối đa 10 câu mỗi bài, bản đồ có cặp ngay; mã câu ngân hàng vào đúng lịch sử «đã gặp»", async () => {
    const u = await taoUser();
    const ph = baiCong("PH");
    expect(await luu(u, PHIEN_BAN_LUU_CA_CAU, { ph })).toMatchObject({ ok: true, daLuu: { nguoiLon: "Mẹ", con: "Bé" } });
    const so = (await docSo(u))!;
    const d = await docHieuNhau(so.id);
    expect(d.canCu.size).toBe(2);
    for (const c of d.canCu.values()) expect(Object.keys(c as object).length).toBeLessThanOrEqual(10);
    expect(so.bai.map((b) => b.phienBanBoDe)).toEqual(["nh:nh1-r16", "nh:nh1-r16"]);
    const thay = await db.discCauDaThay.findMany({ where: { thanhVien: { giaDinhId: so.id, ten: "Mẹ" } }, select: { maCau: true } });
    expect(new Set(thay.map((x) => x.maCau))).toEqual(new Set(Object.keys(ph.traLoi)));
    const vm = dungManNha(so, d, 2026);
    expect(vm.nguoi.map((n) => [n.ten, n.trangThai])).toEqual([["Mẹ", "du"], ["Bé", "du"]]);
    expect(vm.cap).toHaveLength(1);
    expect(vm.goiY.length).toBeLessThanOrEqual(3);
  });

  it("[HN-DB-02] «chỉ lưu kết quả» hoặc cờ tắt ⇒ KHÔNG dòng câu trả lời nào; kết quả vẫn vào Sổ; người đó hiện là «cu», không bị bịa phân tích", async () => {
    const u = await taoUser();
    expect((await luu(u, PHIEN_BAN_LUU_VAO_SO)).ok).toBe(true);
    expect(await demCau(u)).toBe(0);
    const so = (await docSo(u))!;
    const vm = dungManNha(so, await docHieuNhau(so.id), 2026);
    expect(vm.nguoi.map((n) => n.trangThai)).toEqual(["cu", "cu"]);
    expect(vm.cap).toEqual([]);
    vi.stubEnv("DISC_GIA_DINH_V3_ENABLED", "");
    const v = await taoUser();
    expect((await luu(v, PHIEN_BAN_LUU_CA_CAU)).ok).toBe(true);
    expect(await demCau(v)).toBe(0);
  });

  it("[HN-DB-03] trong Sổ: chưa đồng ý thì không giữ; đồng ý một lần thì các bài sau giữ; rút lại thì xoá hết và thôi giữ", async () => {
    const u = await taoUser();
    expect((await taoSo(u, { tenChuSo: "Mẹ", vaiTroChuSo: "me" }, NOW)).ok).toBe(true);
    const me = (await docSo(u))!.thanhVien[0]!.id;
    expect((await lamTrongSo(u, me)).n.ok).toBe(true);
    expect(await demCau(u)).toBe(0);
    const hai = await lamTrongSo(u, me, { dongYLuuCau: PHIEN_BAN_LUU_CAU_TRONG_SO });
    expect(hai.p.de.cau).toHaveLength(16);
    expect(await demCau(u)).toBe(1);
    expect((await lamTrongSo(u, me)).n.ok).toBe(true);
    expect(await demCau(u)).toBe(2);
    expect(await db.sitePolicyAcceptance.count({ where: { userId: u, policyKey: "DISC_LUU_CAU_TRA_LOI" } })).toBe(1);
    expect(await xoaCauTraLoi(u)).toEqual({ ok: true, daXoa: 2 });
    expect((await lamTrongSo(u, me)).n.ok).toBe(true);
    expect(await demCau(u)).toBe(0);
    expect((await docSo(u))!.bai).toHaveLength(4);
  });

  it("[HN-DB-04] xoá bài / xoá người kèm bài ⇒ câu trả lời mất theo; sổ khác không bị đụng", async () => {
    const [u, v] = [await taoUser(), await taoUser()];
    await luu(u, PHIEN_BAN_LUU_CA_CAU);
    await luu(v, PHIEN_BAN_LUU_CA_CAU);
    const so = (await docSo(u))!;
    const cua = (ten: string) => so.bai.find((b) => b.tenLuc === ten)!.id;
    expect((await xoaBaiLam(v, cua("Mẹ"), NOW)).ok).toBe(false);
    expect((await xoaBaiLam(u, cua("Mẹ"), NOW)).ok).toBe(true);
    expect(await demCau(u)).toBe(1);
    expect((await xoaThanhVien(u, { id: so.thanhVien.find((t) => t.ten === "Bé")!.id, cheDo: "xoa-bai" }, NOW)).ok).toBe(true);
    expect([await demCau(u), await demCau(v)]).toEqual([0, 2]);
    await xoaCauTraLoi(u);
    expect(await demCau(v)).toBe(2);
  });

  it("[HN-DB-05] dấu vết: ghi hai lần là một dòng, bỏ được, phản hồi đổi được; khoá lạ bị từ chối; chỉ đọc trong sổ của mình", async () => {
    const [u, v] = [await taoUser(), await taoUser()];
    await luu(u, PHIEN_BAN_LUU_CA_CAU);
    await luu(v, PHIEN_BAN_LUU_CA_CAU);
    const [a, b] = (await docSo(u))!.thanhVien.map((t) => t.id).sort();
    const khoa = `${a}~${b}`;
    for (const x of [{ loai: "XEM", khoa }, { loai: "XEM", khoa }, { loai: "KE_HOACH", khoa }, { loai: "PHAN_HOI", khoa: `${khoa}:quyet`, giaTri: "HOP" }, { loai: "PHAN_HOI", khoa: `${khoa}:quyet`, giaTri: "CHUA_HOP" }]) expect(await ghiDauVet(u, x)).toEqual({ ok: true });
    const so = (await docSo(u))!;
    const vm = dungManNha(so, await docHieuNhau(so.id), 2026);
    expect(vm.keHoach.length).toBe(vm.cap[0]!.chinh ? 1 : 0);
    expect(vm.phanHoi).toEqual({ [`${khoa}:quyet`]: "CHUA_HOP" });
    expect(await ghiDauVet(u, { loai: "KE_HOACH", khoa, bo: true })).toEqual({ ok: true });
    expect((await docHieuNhau(so.id)).dauVet.map((d) => d.loai).sort()).toEqual(["PHAN_HOI", "XEM"]);
    for (const x of [{ loai: "XEM", khoa: "Nguyễn Văn A" }, { loai: "DONG_Y_CAU", khoa: "x" }, { loai: "PHAN_HOI", khoa: "x" }, { loai: "XEM", khoa: "x", giaTri: "HOP" }]) expect((await ghiDauVet(u, x)).ok).toBe(false);
    expect((await docHieuNhau((await docSo(v))!.id)).dauVet).toEqual([]);
  });

  it("[HN-DB-06] hai bé cùng lớp và bố mẹ mở bài CÙNG LÚC ⇒ không ai trùng câu với người cùng bộ đề", async () => {
    const u = await taoUser();
    await taoSo(u, { tenChuSo: "Mẹ", vaiTroChuSo: "me" }, NOW);
    for (const t of [{ ten: "Bố", vaiTro: "bo" }, { ten: "Bé 1", vaiTro: "con", lop: "4" }, { ten: "Bé 2", vaiTro: "con", lop: "4" }]) expect((await luuThanhVien(u, t, NOW)).ok).toBe(true);
    const tv = (await docSo(u))!.thanhVien;
    const de = await Promise.all(tv.map(async (t) => {
      const p = await phatDeCho(u, { thanhVienId: t.id, cachLam: "TU_LAM" }, NOW);
      if (!p.ok) throw new Error(p.thongBao);
      const v = dePhatRaTuVe({ ve: p.de.ve, thanhVienId: t.id, khoa: layKhoaDisc(), bayGio: NOW });
      return v.ok ? v.maCau : [];
    }));
    expect(de.map((d) => d.length)).toEqual([16, 16, 16, 16]);
    expect(new Set(de.flat()).size).toBe(64);
  });

  it("[HN-DB-07] gửi lại cùng khoá lượt ⇒ một bản, không nhân đôi câu trả lời", async () => {
    const u = await taoUser();
    const o = { ph: baiCong("PH"), th: baiCong("TH", 1), khoa: khoaIdem("hn") };
    const r = await Promise.all([luu(u, PHIEN_BAN_LUU_CA_CAU, o), luu(u, PHIEN_BAN_LUU_CA_CAU, o)]);
    expect(r.every((x) => x.ok)).toBe(true);
    expect([await demCau(u), (await docSo(u))!.bai.length]).toEqual([2, 2]);
  });
});
