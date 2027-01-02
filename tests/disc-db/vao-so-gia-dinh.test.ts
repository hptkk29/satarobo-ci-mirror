// @vitest-environment node
/**
 * [VS-DB-*] «Lưu vào Sổ gia đình» từ màn kết quả công khai: route `/api/disc/vao-so` + Sổ trên Postgres THẬT, động cơ DISC THẬT.
 * `auth()` giả (phiên JWT); mọi thứ sau nó là thật: phiên sống, vai trong DB, khoá, giao dịch, chấm lại. Dữ liệu GIẢ.
 */
import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ phien: null as null | { user: Record<string, unknown> }, cookies: new Map<string, string>() }));
vi.mock("@/lib/auth", () => ({ auth: async () => H.phien }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "vitest" }),
  cookies: async () => ({ get: (k: string) => (H.cookies.has(k) ? { name: k, value: H.cookies.get(k) } : undefined) }),
}));

import { db } from "../../lib/db";
import { POST } from "../../app/api/disc/vao-so/route";
import { engineThat, HAU_TO_RUT_GON, cauRutGon } from "../../lib/disc/engine-that";
import { chamCongKhai } from "../../lib/disc/ket-qua-cong-khai/cham";
import { layKhoaDisc } from "../../lib/disc/phone-key";
import { deGoc, nopBaiChoThanhVien } from "../../lib/disc/so-gia-dinh/bai-lam";
import { docSo } from "../../lib/disc/so-gia-dinh/doc";
import { luuThanhVien, taoSo, TRAN_BAI_MOI_NGUOI_MOI_NAM } from "../../lib/disc/so-gia-dinh/ghi";
import { kyDe } from "../../lib/disc/ngan-hang/de-ky";
import { DISC_VAO_SO_KEY, PHIEN_BAN_LUU_VAO_SO, type DaLuuVaoSo, type SoDeChon } from "../../lib/disc/vao-so-hop-dong";
import { HV_COOKIE, taoTokenCheDo } from "../../lib/portal/hv-token";
import { getSigningSecret } from "../../lib/security/signing-key";
import { P, RUN, khoaIdem } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
/** Như `assertCiTest` của `_fx`, thêm DB riêng `ci_test_qua` để chạy song song với phiên khác. */
const DB_CHO_PHEP = ["ci_test", "satarobo_test", "ci_test_qua"];
const NAM = new Date().getFullYear();
const ids: string[] = [];
let dem = 0;

async function taiKhoan(o: Record<string, unknown> = {}): Promise<string> {
  const u = await db.user.create({
    data: { email: `vs-${Date.now()}-${++dem}@example.invalid`, name: `${P} VS`, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, ...o },
    select: { id: true },
  });
  ids.push(u.id);
  return u.id;
}
const vao = (id: string, o: Record<string, unknown> = {}) => void (H.phien = { user: { id, role: "PARENT", roles: ["PARENT"], tokenVersion: 0, ...o } });
async function goi(than: unknown) {
  const r = await POST(
    new Request("https://satarobo.vn/api/disc/vao-so", {
      method: "POST",
      headers: { host: "satarobo.vn", origin: "https://satarobo.vn", "content-type": "application/json", "user-agent": "vitest-ua", "x-forwarded-for": `198.51.100.${(dem = dem + 1) % 250}` },
      body: JSON.stringify(than),
    }),
  );
  const chu = await r.text();
  return { status: r.status, chu, j: (chu ? JSON.parse(chu) : null) as { ok: boolean; ma?: string; daLuu?: DaLuuVaoSo; so?: SoDeChon } };
}

/** Câu trả lời đủ bộ, trải các mức (không «phẳng»). `lech` đổi ⇒ kết quả khác. */
function traLoi(maBoDe: string, lech = 0): Record<string, number> {
  const bo = engineThat.layBoDe(maBoDe)!;
  return Object.fromEntries(bo.cauHoi.map((c, i) => [c.id, ((i * 7 + (i % 3) + lech) % bo.thang!.length) + 1]));
}
const phang = (maBoDe: string) => Object.fromEntries(engineThat.layBoDe(maBoDe)!.cauHoi.map((c) => [c.id, Math.ceil(engineThat.layBoDe(maBoDe)!.thang!.length / 2)]));
const boCon = (bacHoc: string, duDu8?: boolean) => engineThat.chonBoDe({ vai: "HS", bacHoc, duDu8, namNay: NAM })!.ma;
type Tuy = { khoa?: string; nguoiLon?: unknown; ai?: unknown; bacHoc?: string; duDu8?: boolean; lech?: number };
function than(o: Tuy = {}) {
  const bacHoc = o.bacHoc ?? "5";
  const ma = boCon(bacHoc, o.duDu8);
  return {
    viec: "luu",
    idempotencyKey: o.khoa ?? khoaIdem("vs"),
    dongY: PHIEN_BAN_LUU_VAO_SO,
    nguoiLon: o.nguoiLon ?? { cach: "moi", ten: "Mẹ Kiểm", vai: "me" },
    baiNguoiLon: { maBoDe: "PH", traLoi: traLoi("PH", o.lech) },
    con: { ai: o.ai ?? { cach: "moi", ten: "Bin Kiểm" }, bacHoc, ...(o.duDu8 === undefined ? {} : { duDu8: o.duDu8 }), bai: { maBoDe: ma, traLoi: traLoi(ma, (o.lech ?? 0) + 1) } },
  };
}
const demCua = async (userId: string) => {
  const w = { giaDinh: { ownerUserId: userId } };
  return [await db.discGiaDinh.count({ where: { ownerUserId: userId } }), await db.discThanhVien.count({ where: w }), await db.discBaiLam.count({ where: w })];
};
const cach = (id: string) => ({ cach: "chon", id });

describeDb("[VS-DB] lưu bài công khai vào Sổ gia đình", () => {
  beforeAll(async () => {
    const r = await db.$queryRaw<{ ten: string }[]>`select current_database() as ten`;
    if (!DB_CHO_PHEP.includes(r[0]?.ten ?? "")) throw new Error(`[disc-db] TỪ CHỐI: database "${r[0]?.ten}"`);
  });
  beforeEach(() => {
    H.phien = null;
    H.cookies.clear();
    vi.stubEnv("DISC_ENABLED", "true");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    vi.stubEnv("DISC_BO_DE_16_ENABLED", "true");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.discGiaDinh.deleteMany({ where: { ownerUserId: { in: ids } } });
    await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: ids }, policyKey: DISC_VAO_SO_KEY } });
    await db.student.deleteMany({ where: { parentUserId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[VS-DB-01] tài khoản chưa có Sổ ⇒ lập Sổ, hai thành viên, hai bài; Sổ đọc ra đúng ĐIỂM trang công khai đã cho xem", async () => {
    const u = await taiKhoan();
    vao(u);
    const t = than();
    expect(await goi({ viec: "doc" })).toMatchObject({ status: 200, j: { ok: true, so: { coSo: false, nguoi: [] } } });
    expect(await demCua(u)).toEqual([0, 0, 0]); // chỉ đọc thì chưa tạo gì
    const r = await goi(t);
    expect(r).toMatchObject({ status: 200, j: { ok: true, daLuu: { nguoiLon: "Mẹ Kiểm", con: "Bin Kiểm" } } });

    const so = (await docSo(u))!;
    expect(so.thanhVien.map((x) => [x.ten, x.vaiTro, x.lop, x.namSinh, x.studentId, x.id === so.chuSoId])).toEqual([["Mẹ Kiểm", "me", null, null, null, true], ["Bin Kiểm", "con", "5", null, null, false]]);
    const ck = chamCongKhai({ con: { bacHoc: "5" }, bai: { phuHuynh: t.baiNguoiLon, hocSinh: t.con.bai } }, engineThat, NAM);
    if (!ck.ok || !ck.ketQua.phuHuynh.ok || !ck.ketQua.hocSinh.ok) throw new Error("bài mẫu không chấm được");
    const cua = (ten: string) => so.bai.find((b) => b.tenLuc === ten)!;
    expect(cua("Mẹ Kiểm").diem).toEqual(ck.ketQua.phuHuynh.diem);
    expect(cua("Bin Kiểm").diem).toEqual(ck.ketQua.hocSinh.diem);
    expect(cua("Bin Kiểm").kieu.loai).toBe(ck.ketQua.hocSinh.loai);
    expect([cua("Mẹ Kiểm"), cua("Bin Kiểm")].map((b) => [b.boDe, b.phienBanBoDe, b.cachLam])).toEqual([["PH", `1.1${HAU_TO_RUT_GON}`, "TU_LAM"], ["TH", `1.1${HAU_TO_RUT_GON}`, "TU_LAM"]]);
    // Hai hồ sơ ⇒ bản phân tích cả nhà đã tính.
    expect(await db.discPhanTich.count({ where: { giaDinhId: so.id } })).toBe(1);
    expect(await db.discCauDaThay.count({ where: { thanhVien: { giaDinhId: so.id } } })).toBe(cauRutGon("PH").size + cauRutGon("TH").size);
  });

  it("[VS-DB-02] bộ đầy đủ ⇒ dòng ghi ra giống hệt dòng của bài làm trong Sổ (điểm, kiểu, cảnh báo, phiên bản, mã đề)", async () => {
    vi.stubEnv("DISC_BO_DE_16_ENABLED", "");
    const u = await taiKhoan();
    vao(u);
    const t = than({ bacHoc: "MN" });
    expect((await goi(t)).status).toBe(200);
    for (const [boDe, cachLam, bai] of [["PH", "TU_LAM", t.baiNguoiLon], ["MN", "GOC_NHIN", t.con.bai]] as const) {
      const dong = await db.discBaiLam.findFirstOrThrow({ where: { giaDinh: { ownerUserId: u }, boDe } });
      const de = deGoc(boDe);
      const now = new Date();
      const goc = nopBaiChoThanhVien({ ve: kyDe(de, layKhoaDisc(), "tv", new Date(now.getTime() + 60_000)), theoViTri: Object.fromEntries(de.maCau.map((m, i) => [String(i), bai.traLoi[m]])), thanhVienId: "tv", boDeMongDoi: boDe, khoa: layKhoaDisc(), bayGio: now });
      if (!goc.ok) throw new Error(goc.lyDo);
      expect({ boDe, cachLam: dong.cachLam, nguoi: dong.nguoiTraLoiId, diem: dong.diem, kieu: dong.kieu, canhBao: dong.canhBao, pb: dong.phienBanBoDe, maDe: dong.maDe }).toEqual({
        boDe,
        cachLam,
        nguoi: u,
        diem: goc.ketQua.diem,
        kieu: goc.ketQua.kieu,
        canhBao: [...goc.ketQua.canhBao],
        pb: goc.phienBanBoDe,
        maDe: createHash("sha256").update(goc.maCau.join("|")).digest("hex"),
      });
    }
  });

  it("[VS-DB-03] mười yêu cầu đồng thời + gửi lại ⇒ một Sổ, hai thành viên, hai bài, một dòng đồng ý; mọi câu trả lời như nhau", async () => {
    const u = await taiKhoan();
    vao(u);
    const t = than();
    const kq = await Promise.all(Array.from({ length: 10 }, () => goi(t)));
    expect(new Set(kq.map((k) => `${k.status}${k.chu}`)).size).toBe(1);
    expect(kq[0]!.status).toBe(200);
    expect((await goi(t)).chu).toBe(kq[0]!.chu);
    expect(await demCua(u)).toEqual([1, 2, 2]);
    const dy = await db.sitePolicyAcceptance.findMany({ where: { userId: u } });
    expect(dy).toMatchObject([{ policyKey: DISC_VAO_SO_KEY, version: PHIEN_BAN_LUU_VAO_SO, userAgent: "vitest-ua" }]);
  });

  it("[VS-DB-04] A không ghi/đọc được Sổ của B: id của B ≡ không tồn tại; cùng khoá lượt vẫn ra bài riêng", async () => {
    const [a, b] = [await taiKhoan(), await taiKhoan()];
    vao(b);
    const khoa = khoaIdem("chung");
    await goi(than({ khoa }));
    const soB = (await goi({ viec: "doc" })).j.so!;
    const [lonB, beB] = [soB.nguoi.find((n) => !n.laTre)!, soB.nguoi.find((n) => n.laTre)!];

    vao(a);
    expect((await goi({ viec: "doc" })).j.so).toEqual({ coSo: false, nguoi: [] });
    // Chưa có Sổ, rồi đã có Sổ: cả hai lúc đều không chạm được người của B.
    expect(await goi(than({ nguoiLon: cach(lonB.id) }))).toMatchObject({ status: 409, j: { ma: "KHONG_TIM_THAY" } });
    expect(await goi(than({ ai: cach(beB.id) }))).toMatchObject({ status: 409, j: { ma: "KHONG_TIM_THAY" } });
    expect(await demCua(a)).toEqual([0, 0, 0]); // từ chối là huỷ hết, không để lại Sổ dở
    expect((await goi(than({ khoa }))).status).toBe(200);
    expect(await goi(than({ nguoiLon: cach(lonB.id) }))).toMatchObject({ status: 409, j: { ma: "KHONG_TIM_THAY" } });
    expect(await goi(than({ ai: cach(beB.id) }))).toMatchObject({ status: 409, j: { ma: "KHONG_TIM_THAY" } });
    expect(await demCua(a)).toEqual([1, 2, 2]);
    expect(await demCua(b)).toEqual([1, 2, 2]);
    expect(await db.discBaiLam.count({ where: { thanhVienId: { in: [lonB.id, beB.id] } } })).toBe(2);
  });

  it("[VS-DB-05] bài sai bộ đề / câu lạ / thiếu câu / giá trị ngoài thang / phẳng ⇒ từ chối, không ghi gì", async () => {
    const u = await taiKhoan();
    vao(u);
    const t = than();
    const con = (bai: unknown) => ({ ...t, con: { ...t.con, bai } });
    const { [Object.keys(t.con.bai.traLoi)[0]!]: _bo, ...thieu } = t.con.bai.traLoi;
    for (const [ten, xau] of [
      ["bộ khác với lớp", con({ maBoDe: "THCS", traLoi: traLoi("THCS") })],
      ["mã bộ này, câu của bộ kia", con({ maBoDe: "TH", traLoi: traLoi("THCS") })],
      ["câu lạ", con({ maBoDe: "TH", traLoi: { ...t.con.bai.traLoi, "cau-la": 3 } })],
      ["thiếu câu", con({ maBoDe: "TH", traLoi: thieu })],
      ["ngoài thang", con({ maBoDe: "TH", traLoi: { ...t.con.bai.traLoi, [Object.keys(t.con.bai.traLoi)[0]!]: 99 } })],
      ["phẳng, bản đồng ý không nói tới bài chưa rõ xu hướng", con({ maBoDe: "TH", traLoi: phang("TH") })],
      ["bài người lớn không phải bộ PH", { ...t, baiNguoiLon: { maBoDe: "TH", traLoi: traLoi("TH") } }],
    ] as const)
      expect([ten, (await goi(xau)).j.ma]).toEqual([ten, "BAI_KHONG_HOP_LE"]);
    expect(await demCua(u)).toEqual([0, 0, 0]);
    expect(await db.sitePolicyAcceptance.count({ where: { userId: u } })).toBe(0);
  });

  it("[VS-DB-06] khách · nhân sự · kiêm nhiệm · tài khoản khoá · phiên cũ · cổng học sinh ⇒ 401, không ghi", async () => {
    const tu = async (o: Record<string, unknown>, ph: Record<string, unknown> = {}) => {
      const id = await taiKhoan(o);
      vao(id, ph);
      return id;
    };
    const thu = async () => [(await goi(than())).status, (await goi({ viec: "doc" })).status];
    expect(await thu()).toEqual([401, 401]);
    const ds = [
      await tu({ role: "TEACHER", roles: ["TEACHER"] }, { role: "TEACHER", roles: ["TEACHER"] }),
      await tu({ roles: ["PARENT", "TEACHER"] }), // claim trong phiên còn «PARENT thuần», DB đã kiêm nhiệm
      await tu({ isActive: false }),
      await tu({ tokenVersion: 3 }),
    ];
    for (const id of ds) {
      vao(id, id === ds[0] ? { role: "TEACHER", roles: ["TEACHER"] } : {});
      expect(await thu()).toEqual([401, 401]);
    }
    const ph = await taiKhoan();
    const hs = await db.student.create({ data: { name: `${P} VS`, parentUserId: ph }, select: { id: true } });
    vao(ph);
    H.cookies.set(HV_COOKIE, taoTokenCheDo(ph, hs.id, Date.now(), getSigningSecret()));
    expect(await thu()).toEqual([401, 401]);
    H.cookies.clear();
    expect((await goi({ viec: "doc" })).status).toBe(200); // đối chứng: cùng tài khoản, ra khỏi cổng học sinh thì được
    for (const id of [...ds, ph]) expect(await demCua(id)).toEqual([0, 0, 0]);
  });

  it("[VS-DB-07] đã có Sổ ⇒ chọn người có sẵn: không thêm thành viên, không đè lớp/năm sinh; lớp trống thì điền; không tự ghép theo tên", async () => {
    const u = await taiKhoan();
    const now = new Date();
    await taoSo(u, { tenChuSo: "Bố Sẵn", vaiTroChuSo: "bo", goiYHocVien: false }, now);
    const be = await luuThanhVien(u, { ten: "Bin Kiểm", vaiTro: "con", lop: "4" }, now);
    const trong = await luuThanhVien(u, { ten: "Bé Trống Lớp", vaiTro: "con" }, now);
    if (!be.ok || !trong.ok) throw new Error("dựng sổ hỏng");
    vao(u);
    const so = (await goi({ viec: "doc" })).j.so!;
    expect(so.nguoi.map((n) => [n.ten, n.laTre, n.lop])).toEqual([["Bố Sẵn", false, null], ["Bin Kiểm", true, "4"], ["Bé Trống Lớp", true, null]]);
    const bo = cach(so.nguoi[0]!.id);
    expect((await goi(than({ nguoiLon: bo, ai: cach(be.id) }))).status).toBe(200); // lớp 4 và 5 cùng bộ TH
    expect((await goi(than({ nguoiLon: bo, ai: cach(trong.id) }))).status).toBe(200);
    const lop = async (id: string) => (await db.discThanhVien.findUniqueOrThrow({ where: { id } })).lop;
    expect([await lop(be.id), await lop(trong.id)]).toEqual(["4", "5"]);
    expect(await demCua(u)).toEqual([1, 3, 4]);
    // Lớp trong Sổ dẫn tới bộ khác ⇒ từ chối; người lớn không nhận bài của con và ngược lại.
    expect((await goi(than({ nguoiLon: bo, ai: cach(be.id), bacHoc: "8" }))).j.ma).toBe("LOP_KHONG_KHOP");
    expect((await goi(than({ nguoiLon: bo, ai: bo }))).j.ma).toBe("KHONG_TIM_THAY");
    expect((await goi(than({ nguoiLon: cach(be.id), ai: cach(be.id) }))).j.ma).toBe("KHONG_TIM_THAY");
    expect(await demCua(u)).toEqual([1, 3, 4]);
    // Trùng tên mà chọn «người mới» ⇒ đúng là người mới.
    expect((await goi(than({ nguoiLon: bo }))).status).toBe(200);
    expect((await demCua(u))[1]).toBe(4);
  });

  it("[VS-DB-08] luật tuổi: mầm non–lớp 2 và lớp 3 chưa đủ 8 ⇒ góc nhìn phụ huynh, KHÔNG phải con tự làm; năm sinh thật trong Sổ thắng lời khai", async () => {
    const u = await taiKhoan();
    vao(u);
    for (const o of [{ bacHoc: "MN" }, { bacHoc: "2" }, { bacHoc: "3", duDu8: false }, { bacHoc: "3", duDu8: true }] as const) expect((await goi(than({ ...o, ai: { cach: "moi", ten: `Bé ${o.bacHoc}${"duDu8" in o ? o.duDu8 : ""}` } }))).status).toBe(200);
    const so = (await docSo(u))!;
    const cua = (ten: string) => so.bai.filter((b) => b.tenLuc === ten).map((b) => [b.boDe, b.cachLam]);
    expect(["Bé MN", "Bé 2", "Bé 3false", "Bé 3true"].map(cua)).toEqual([[["MN", "GOC_NHIN"]], [["MN", "GOC_NHIN"]], [["MN", "GOC_NHIN"]], [["TH", "TU_LAM"]]]);
    expect(so.thanhVien.find((t) => t.ten === "Bé 3false")).toMatchObject({ lop: "3", namSinh: null }); // lời khai không thành tuổi
    const chu = cach(so.chuSoId!);
    await db.discThanhVien.updateMany({ where: { giaDinhId: so.id, ten: "Bé 2" }, data: { deletedAt: new Date() } }); // nhường chỗ (trần 8 người)
    const be7 = await luuThanhVien(u, { ten: "Bé Bảy Tuổi", vaiTro: "con", lop: "3", namSinh: NAM - 7 }, new Date());
    if (!be7.ok) throw new Error(JSON.stringify(be7));
    expect((await goi(than({ bacHoc: "3", duDu8: true, nguoiLon: chu, ai: cach(be7.id) }))).j.ma).toBe("LOP_KHONG_KHOP");
  });

  it("[VS-DB-09] trần 8 thành viên và 24 bài/12 tháng của Sổ vẫn giữ", async () => {
    const u = await taiKhoan();
    vao(u);
    await goi(than());
    const so = (await docSo(u))!;
    for (let i = so.thanhVien.length; i < 8; i++) await luuThanhVien(u, { ten: `Người ${i}`, vaiTro: "khac" }, new Date());
    const [lon, be] = [so.thanhVien[0]!.id, so.thanhVien[1]!.id];
    expect((await goi(than({ nguoiLon: cach(lon) }))).j.ma).toBe("DAY_THANH_VIEN");
    await db.discBaiLam.createMany({ data: Array.from({ length: TRAN_BAI_MOI_NGUOI_MOI_NAM - 1 }, () => ({ giaDinhId: so.id, thanhVienId: be, tenLuc: "x", boDe: "TH", phienBanBoDe: "1.1", cachLam: "TU_LAM", nguoiTraLoiId: u, diem: {}, kieu: {}, maDe: "x" })) });
    const truoc = await demCua(u);
    expect((await goi(than({ nguoiLon: cach(lon), ai: cach(be) }))).j.ma).toBe("QUA_NHIEU_BAI");
    expect(await demCua(u)).toEqual(truoc); // bài người lớn cũng không được ghi lẻ
  });

  it("[VS-DB-12] sáu lượt KHÁC NHAU cùng lúc khi Sổ còn đúng một chỗ ⇒ chỉ một lượt vào, trần không bị vượt", async () => {
    const u = await taiKhoan();
    vao(u);
    await goi(than());
    const so = (await docSo(u))!;
    for (let i = so.thanhVien.length; i < 7; i++) await luuThanhVien(u, { ten: `Người ${i}`, vaiTro: "khac" }, new Date());
    const kq = await Promise.all(Array.from({ length: 6 }, (_, i) => goi(than({ nguoiLon: cach(so.chuSoId!), ai: { cach: "moi", ten: `Bé ${i}` } }))));
    expect(kq.map((k) => k.j.ma ?? "OK").sort()).toEqual([...Array(5).fill("DAY_THANH_VIEN"), "OK"]);
    expect(await demCua(u)).toEqual([1, 8, 4]);
  });

  it("[VS-DB-10] chỉ một phía có kết quả ⇒ chỉ lưu phía đó; chưa có Sổ thì vẫn cần tên chủ Sổ", async () => {
    const u = await taiKhoan();
    vao(u);
    const { baiNguoiLon: _p, ...chiCon } = than();
    const { nguoiLon: _n, ...thieuChu } = chiCon;
    expect((await goi(thieuChu)).j.ma).toBe("CAN_NGUOI_LON");
    expect((await goi(chiCon)).j.daLuu).toEqual({ nguoiLon: null, con: "Bin Kiểm" });
    expect(await demCua(u)).toEqual([1, 2, 1]);
  });

  it("[VS-DB-11] không rò: không lead, không nối học viên trùng tên, audit/log không có tên, lớp, điểm, câu trả lời", async () => {
    const u = await taiKhoan({ contactPhone: "84900000001" });
    await db.student.create({ data: { name: "Bin Kiểm", parentUserId: u, currentGrade: 5 } });
    const [lead, suKien] = [await db.lead.count(), await db.domainEvent.count()];
    const nhatKy = (["log", "info", "warn", "error"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    vao(u);
    const t = than();
    await goi(t);
    await goi({ ...t, idempotencyKey: khoaIdem("hong"), con: { ...t.con, bai: { maBoDe: "TH", traLoi: phang("TH") } } });
    const chuLog = JSON.stringify(nhatKy.map((s) => s.mock.calls));
    nhatKy.forEach((s) => s.mockRestore());
    expect(chuLog).not.toMatch(/Kiểm|traLoi|diem/);
    // Đếm cả bảng được: cấu hình `tests/disc-db` không chạy song song giữa các tệp.
    expect([await db.lead.count(), await db.domainEvent.count()]).toEqual([lead, suKien]);
    const so = (await docSo(u))!;
    expect(so.thanhVien.map((x) => x.studentId)).toEqual([null, null]);
    expect(await db.student.count({ where: { parentUserId: u } })).toBe(1);
    const audit = await db.auditLog.findMany({ where: { actorId: u } });
    expect(audit.map((x) => x.action).sort()).toEqual(["disc.bai.vao-so", "disc.bai.vao-so", "disc.phantich.chay", "disc.so.tao", "disc.thanhvien.them", "disc.thanhvien.them"]);
    expect(audit.filter((x) => x.action === "disc.bai.vao-so").map((x) => x.newValues)).toEqual([{ dongY: PHIEN_BAN_LUU_VAO_SO }, { dongY: PHIEN_BAN_LUU_VAO_SO }]);
    expect(JSON.stringify(audit)).not.toMatch(/Kiểm|"lop"|"diem"|"kieu"|traLoi/);
  });
});
