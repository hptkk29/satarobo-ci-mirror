/**
 * [QO-TH-*] E-learning ONLINE — màn THU HỒI quyền học trong trình duyệt (Owner 30/11/2026, KC-1 mục 5): thu hồi quyền ĐÃ TRẢ TIỀN cần quyền chuyên biệt `onl:student:revoke-paid`.
 * Đào tạo (đăng nhập thật, quyền lấy từ seed) KHÔNG có quyền đó ⇒ màn chỉ cho thu hồi phần miễn phí; cấp thêm quyền (cấp theo người, DB nháp) ⇒ đủ ba lựa chọn.
 * Chạy ở desktop và 375px. Cổng máy chủ có bộ riêng (`tests/elearning/onl-thu-hoi-tra-phi-db.test.ts`) — ở đây kiểm NÚT NÓI THẬT và đường bấm đi được.
 */
import { mkdirSync } from "node:fs";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { login } from "../_helpers/auth";
import { db } from "../../../lib/db";
import { caiDatKhoiDauChoBanNhap } from "../../../lib/elearning-online/cai-dat-hoc-tap";
import { doiTrangThaiBan, taoKhoa } from "../../../lib/elearning-online/khoa-hoc";
import { themBai, themChuong } from "../../../lib/elearning-online/noi-dung";
import { luuCaiDat, phatHanh, xemTruocPhatHanh } from "../../../lib/elearning-online/phien-ban";
import { capQuyenHoc } from "../../../lib/elearning-online/quyen-hoc-db";
import { donBangOnl } from "../../elearning/_onl-don";
import { dungVongHoc, type BoDuLieu } from "./_helpers/seed-elearning";

test.describe.configure({ mode: "serial" });

const ANH = "E:/tmp/onl-shots";
const P = "E2E_TH_";
const QUYEN = "onl:student:revoke-paid";
const HV = { haiKy: `${P}Hai Ky`, traPhi: `${P}Tra Phi`, mienPhi: `${P}Mien Phi` };
let d: BoDuLieu;
let courseId = "";
const idHv: Record<string, string> = {};
let phien: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

async function dungKhoa(): Promise<string> {
  const t = await taoKhoa(db, { code: "E2E-ONL-TH", name: "E2E Thu hồi quyền", listPrice: 500_000, salePrice: 500_000, validityMonths: 6, renewalEnabled: false }, null);
  if (!t.ok) throw new Error(t.thongBao);
  const ch = await themChuong(db, { versionId: t.draftVersionId, title: "C1" });
  if (!ch.ok) throw new Error("chuong");
  const b = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "READ", title: "B1", contentJson: { body: "nội dung" } });
  if (!b.ok) throw new Error(b.thongBao);
  const l = await luuCaiDat(db, { versionId: t.draftVersionId, caiDat: caiDatKhoiDauChoBanNhap() });
  if (!l.ok) throw new Error(l.thongBao);
  const xt = await xemTruocPhatHanh(db, t.courseId, null);
  if (!xt.ok) throw new Error(xt.thongBao);
  const ph = await phatHanh(db, { courseId: t.courseId, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, new Date());
  if (!ph.ok) throw new Error(ph.thongBao);
  await doiTrangThaiBan(db, { courseId: t.courseId, saleStatus: "ON_SALE" });
  return t.courseId;
}

async function capQuyen(studentId: string, loai: "CAP_MIEN_PHI" | "MUA") {
  const r = await capQuyenHoc(db, { studentId, courseId, loai, now: new Date(), idempotencyKey: `e2e-th-${loai}-${studentId}`, ...(loai === "MUA" ? { orderId: `gia-lap-${studentId}`, daKiemCongBanLucDatDon: new Date() } : {}) });
  if (!r.ok) throw new Error(r.thongBao);
}

const donHocVien = async () => {
  await db.userPermissionGrant.deleteMany({ where: { action: QUYEN } });
  await donBangOnl(db);
  await db.student.deleteMany({ where: { name: { startsWith: P } } });
};

test.beforeAll(async ({ browser }) => {
  d = await dungVongHoc();
  await donHocVien();
  courseId = await dungKhoa();
  for (const [ma, ten] of Object.entries(HV)) idHv[ma] = (await db.student.create({ data: { name: ten }, select: { id: true } })).id;
  await capQuyen(idHv.haiKy!, "CAP_MIEN_PHI");
  await capQuyen(idHv.haiKy!, "MUA");
  await capQuyen(idHv.traPhi!, "MUA");
  await capQuyen(idHv.mienPhi!, "CAP_MIEN_PHI");
  mkdirSync(ANH, { recursive: true });
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await login(p, { email: d.daoTaoEmail, callbackUrl: "/elearning" });
  await expect(p).toHaveURL(/\/elearning/);
  phien = await ctx.cookies();
  await ctx.close();
});
test.afterAll(donHocVien);

async function moBang(page: Page) {
  await page.context().clearCookies();
  await page.context().addCookies(phien);
  await page.goto(`/elearning/online/khoa/${courseId}?tab=hoc-vien`);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await expect(page.getByText(HV.haiKy)).toBeVisible();
}
const hang = (page: Page, ten: string) => page.getByRole("row").filter({ hasText: ten });
const nutThuHoi = (page: Page, ten: string) => hang(page, ten).getByRole("button", { name: "Thu hồi", exact: true });
const hop = (page: Page) => page.getByRole("dialog", { name: /Thu hồi quyền học/ });
const quyen = (ma: keyof typeof HV) => db.onlEntitlement.findUniqueOrThrow({ where: { studentId_courseId: { studentId: idHv[ma]!, courseId } } });
const duNgang = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Không phần tử nào NGOÀI vùng cuộn ngang thò khỏi khung nhìn. ⚠️ Phép này (cùng cách với `online-qo`) KHÔNG thấy phần tử tuyệt đối thoát khỏi vùng cuộn — độ tràn cấp TRANG ghim riêng ở `[QO-TH-04]`. */
const khongPhanTuNgoaiKhung = async (page: Page) =>
  expect(
    await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".overflow-x-auto") && getComputedStyle(e).position !== "fixed").map((e) => e.tagName.toLowerCase()).slice(0, 5)),
    `khổ ${page.viewportSize()?.width}`,
  ).toEqual([]);
/** Hộp thoại nằm trọn trong khung nhìn (375px) và nút xác nhận bấm được. */
const hopTrongKhung = async (page: Page) => {
  const b = (await hop(page).boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
};
const chup = (page: Page, ten: string) => page.screenshot({ path: `${ANH}/${ten}-${page.viewportSize()?.width ?? 0}.png`, fullPage: true });
const gui = async (page: Page) => {
  await hop(page).getByLabel(/Lý do/).fill("Kiểm e2e thu hồi quyền học");
  await hop(page).getByRole("button", { name: "Thu hồi quyền" }).click();
  await expect(hop(page)).toHaveCount(0);
};

test("[QO-TH-01] 🔴 Đào tạo KHÔNG có quyền thu hồi trả phí: có lời nói rõ; dòng chỉ-đã-mua không có nút; dòng hai quyền chỉ chọn được «miễn phí», quyền đã mua còn nguyên", async ({ page }) => {
  await moBang(page);
  await expect(page.getByRole("note")).toContainText("chỉ thu hồi được quyền miễn phí");
  await expect(nutThuHoi(page, HV.traPhi)).toHaveCount(0);
  await expect(hang(page, HV.traPhi).getByRole("button", { name: "Lịch sử" })).toBeVisible(); // đối chứng: hàng có nút khác
  await expect(nutThuHoi(page, HV.mienPhi)).toBeVisible();
  await khongPhanTuNgoaiKhung(page);
  await chup(page, "qo-thu-hoi-thieu-quyen");

  await nutThuHoi(page, HV.haiKy).click();
  await expect(hop(page).getByRole("radio", { name: "Chỉ quyền miễn phí" })).toBeChecked();
  await expect(hop(page).getByRole("radio", { name: "Toàn bộ quyền học" })).toBeDisabled();
  await expect(hop(page).getByRole("radio", { name: "Chỉ quyền đã mua (trả phí)" })).toBeDisabled();
  await expect(hop(page)).toContainText("tài khoản này chưa có quyền");
  await hopTrongKhung(page);
  await chup(page, "qo-thu-hoi-hop-thieu-quyen");
  await gui(page);
  await expect.poll(async () => (await quyen("haiKy")).freeRevokedAt).not.toBeNull();
  expect(await quyen("haiKy")).toMatchObject({ status: "ACTIVE", source: "PURCHASE", paidRevokedAt: null });
  // sau lượt này dòng chỉ còn quyền đã mua ⇒ không còn gì người này thu hồi được
  await expect(nutThuHoi(page, HV.haiKy)).toHaveCount(0);
});

test("[QO-TH-04] (ghim lỗi CÓ TỪ TRƯỚC) tab «Quản lý học viên» có học viên không được tràn ngang cấp trang", async ({ page }) => {
  // MOBILE-26 đo 30/11: ở 375px trang rộng dư 377px. Thủ phạm: `<span class="sr-only">Thao tác</span>` ở cột cuối của bảng (vị trí tuyệt đối) thoát khỏi thẻ bọc `overflow-x-auto`
  // vì thẻ đó không đặt `relative`. Dòng mã có sẵn trước KC-1 mục 5 ⇒ báo finding, không sửa ở nhánh này. Vá xong ca sẽ «đạt ngoài dự kiến» ⇒ gỡ dòng `test.fail` (QA-08).
  test.fail((page.viewportSize()?.width ?? 0) < 500, "tab học viên tràn ngang ở khổ hẹp (có từ trước)");
  await moBang(page);
  expect(await duNgang(page)).toBeLessThanOrEqual(1);
});

test("[QO-TH-02] đối chứng: dòng chỉ miễn phí vẫn thu hồi toàn bộ bằng quyền cũ (không có ô chọn phạm vi)", async ({ page }) => {
  await moBang(page);
  await nutThuHoi(page, HV.mienPhi).click();
  await expect(hop(page).getByRole("radio")).toHaveCount(0);
  await hopTrongKhung(page);
  await gui(page);
  await expect.poll(async () => (await quyen("mienPhi")).status).toBe("REVOKED");
});

test("[QO-TH-03] 🔴 được cấp thêm quyền thu hồi trả phí ⇒ hết lời nhắc, đủ nút; thu hồi quyền đã mua đi được", async ({ page }) => {
  await db.userPermissionGrant.create({ data: { userId: d.daoTaoId, action: QUYEN, grant: "ALLOW", reason: "e2e cấp thử trên DB nháp", grantedBy: d.daoTaoId } });
  await moBang(page);
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(nutThuHoi(page, HV.traPhi)).toBeVisible();
  await nutThuHoi(page, HV.traPhi).click();
  await expect(hop(page)).toBeVisible();
  await hopTrongKhung(page);
  await chup(page, "qo-thu-hoi-du-quyen");
  await gui(page);
  await expect.poll(async () => (await quyen("traPhi")).status).toBe("REVOKED");
  expect((await quyen("traPhi")).paidRevokedAt).not.toBeNull();
});
