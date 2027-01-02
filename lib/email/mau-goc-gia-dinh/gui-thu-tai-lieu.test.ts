/**
 * [EGD-GUI] E02 (cẩm nang Sức khỏe) và E03 (bộ tài liệu Tủ sách) đi hết đường gửi THẬT của mã — adapter mẫu → cổng `guiThuThat` → `sendEmail` —
 * nhưng nhà cung cấp là GIẢ: không có thư nào rời máy, không cần khoá thật. Dữ liệu mẫu là dạng thư thật sẽ ra khi chạy (gốc https, link mở-lại đã ký).
 * Bắt: placeholder kỹ thuật lọt vào thư, mất dấu tiếng Việt, link không phải https tuyệt đối, token mở-lại nằm trong BẢN LƯU, và «đã gửi» khi chưa cấu hình.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/email/send", () => ({ sendEmail: m.sendEmail }));

import { dungThuTaiLieu } from "@/app/api/goc-gia-dinh/gui-tai-lieu/mau-thu";
import { guiThuThat } from "@/lib/disc/email-gui-that";
import { CHE_LIEN_KET } from "@/lib/disc/email-ho-so";
import { kyLinkMoLai } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import type { LoaiTaiLieu } from "@/app/api/goc-gia-dinh/gui-tai-lieu/hop-dong";

const GOC = "https://test.satarobo.vn";
const KHOA = "khoa-ky-gia-chi-dung-trong-test-0123456789";
const NGUOI_NHAN = "ba.me.thu-nghiem@example.com";
/** Gần thật nhất có thể: token ký đúng quy trình của máy chủ, không phải chuỗi bịa. */
const linkMo = (loai: LoaiTaiLieu) => `${GOC}/goc-gia-dinh/qua/mo?t=${kyLinkMoLai({ boQua: [loai], bayGio: new Date("2026-12-02T03:00:00Z"), khoa: KHOA })}`;
const linkKhamPha = `${GOC}/goc-gia-dinh`;

/** Chuỗi không bao giờ được xuất hiện trong thư gửi phụ huynh. */
const CAM: RegExp[] = [/\{\{|\}\}|\[\[|\]\]/, /\bundefined\b/i, /\bnull\b/, /\bNaN\b/, /\[object /, /\bTODO\b|\bFIXME\b|lorem ipsum/i, /localhost|127\.0\.0\.1/i, /\bplaceholder\b/i, /�/];

const env0 = { ...process.env };
beforeEach(() => {
  process.env.RESEND_API_KEY = "re_khoa_gia_cho_test";
  process.env.GGD_EMAIL_ALLOWLIST = "@example.com";
  m.sendEmail.mockReset().mockResolvedValue({ ok: true, logId: "log-1", resendId: "re-1" });
});
afterEach(() => {
  process.env = { ...env0 };
});

async function gui(loai: LoaiTaiLieu, tuyChon: { kemGoiY?: boolean; canhBaoNghiemTrong?: boolean } = {}) {
  const link = linkMo(loai);
  const thu = dungThuTaiLieu({ loai, linkMo: link, linkKhamPha, kemGoiY: tuyChon.kemGoiY ?? false, canhBaoNghiemTrong: tuyChon.canhBaoNghiemTrong ?? false });
  const che = (s: string) => s.split(link).join(CHE_LIEN_KET);
  const kq = await guiThuThat({
    to: NGUOI_NHAN,
    mau: { tieuDe: thu.subject, preheader: "", html: thu.html, text: thu.text },
    mauLog: { tieuDe: thu.subject, preheader: "", html: che(thu.html), text: che(thu.text) },
    context: { type: "GGD_TAI_LIEU", id: loai },
  });
  return { kq, thu, link };
}
const daGoi = () => m.sendEmail.mock.calls[0]![0] as { to: string; subject: string; bodyText: string; bodyHtml: string; logBodyText: string; logBodyHtml: string };

type Ca = { ten: string; loai: LoaiTaiLieu; tuyChon: { kemGoiY?: boolean; canhBaoNghiemTrong?: boolean }; canhBao: boolean };
const CA: Ca[] = [
  { ten: "E02 Sức khỏe, bản thường (an toàn, không quà)", loai: "suc-khoe", tuyChon: {}, canhBao: false },
  { ten: "E02 Sức khỏe, có khối quà khi biết chắc không cảnh báo", loai: "suc-khoe", tuyChon: { kemGoiY: true }, canhBao: false },
  { ten: "E02 Sức khỏe, cảnh báo nghiêm trọng (không quà, không mời)", loai: "suc-khoe", tuyChon: { canhBaoNghiemTrong: true }, canhBao: true },
  { ten: "E03 Tủ sách, bản thường", loai: "tu-sach", tuyChon: {}, canhBao: false },
  { ten: "E03 Tủ sách, có khối quà", loai: "tu-sach", tuyChon: { kemGoiY: true }, canhBao: false },
];

describe("[EGD-GUI-1] nội dung thư đi qua nhà cung cấp giả", () => {
  it.each(CA)("$ten ⇒ gửi đúng MỘT thư tới đúng người, không placeholder kỹ thuật, giữ dấu tiếng Việt", async ({ loai, tuyChon }) => {
    const { kq } = await gui(loai, tuyChon);
    expect(kq).toEqual({ ok: true });
    expect(m.sendEmail).toHaveBeenCalledTimes(1);
    const g = daGoi();
    expect(g.to).toBe(NGUOI_NHAN);
    expect(g.subject.trim().length).toBeGreaterThan(8);
    for (const phan of [g.subject, g.bodyText, g.bodyHtml]) for (const cam of CAM) expect(phan, String(cam)).not.toMatch(cam);
    // Còn dấu: thư tiếng Việt thật có ký tự có dấu và không có chuỗi mất dấu quen thuộc.
    expect(g.bodyText).toMatch(/[ăâêôơưđáàảãạéèẻẽẹíìỉĩịóòỏõọúùủũụýỳỷỹỵ]/i);
    expect(g.bodyText).not.toMatch(/Anh chi |Cam on|Sata Robo ho tro/);
    // Chủ đề tĩnh: không chèn số điện thoại hay email người nhận.
    expect(g.subject).not.toMatch(/\d{9,}/);
    expect(g.subject).not.toContain("@");
  });

  it.each(CA)("$ten ⇒ mọi liên kết là https tuyệt đối; link mở lại có mặt (trừ bản cảnh báo); bản text có đủ link của nút", async ({ loai, tuyChon, canhBao }) => {
    const { link } = await gui(loai, tuyChon);
    const g = daGoi();
    const hrefs = Array.from(g.bodyHtml.matchAll(/href="([^"]+)"/g)).map((x) => x[1]!);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const h of hrefs) {
      if (h.startsWith("mailto:") || h.startsWith("tel:")) continue;
      expect(h, h).toMatch(/^https:\/\/[^/\s]+/);
    }
    if (!canhBao) expect(g.bodyHtml).toContain(`href="${link}"`);
    for (const h of hrefs.filter((x) => x.startsWith(GOC))) expect(g.bodyText, `bản text thiếu ${h}`).toContain(h);
  });

  it("khối «quà khác» chỉ có khi người gọi khai chắc không cảnh báo; mặc định và cảnh báo ⇒ KHÔNG liên kết bộ quà", async () => {
    await gui("suc-khoe");
    expect(daGoi().bodyHtml).not.toContain(`href="${linkKhamPha}"`);
    m.sendEmail.mockClear();
    await gui("suc-khoe", { canhBaoNghiemTrong: true, kemGoiY: true });
    expect(daGoi().bodyHtml).not.toContain(`href="${linkKhamPha}"`);
    expect(daGoi().bodyText).not.toMatch(/ưu đãi|khuyến mại|tuyển sinh|học thử/i);
    m.sendEmail.mockClear();
    await gui("tu-sach", { kemGoiY: true });
    expect(daGoi().bodyHtml).toContain(`href="${linkKhamPha}"`);
  });
});

describe("[EGD-GUI-2] bản LƯU nhật ký không giữ token mở-lại", () => {
  it.each(["suc-khoe", "tu-sach"] as const)("%s: thư tới người nhận có token, bản lưu đã che", async (loai) => {
    const { link } = await gui(loai);
    const g = daGoi();
    expect(g.bodyText).toContain(link);
    expect(g.logBodyText).not.toContain("?t=");
    expect(g.logBodyHtml).not.toContain("?t=");
    expect(g.logBodyText).toContain(CHE_LIEN_KET);
  });
});

describe("[EGD-GUI-3] nói thật khi chưa gửi được (TEST không có khoá)", () => {
  it("không có khoá nhà cung cấp ⇒ ok:false, KHÔNG gọi nhà cung cấp", async () => {
    delete process.env.RESEND_API_KEY;
    const { kq } = await gui("suc-khoe");
    expect(kq).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH" });
    expect(m.sendEmail).not.toHaveBeenCalled();
  });

  it("địa chỉ ngoài danh sách cho phép ⇒ ok:false, KHÔNG gọi nhà cung cấp", async () => {
    process.env.GGD_EMAIL_ALLOWLIST = "@congty-khac.vn";
    const { kq } = await gui("tu-sach");
    expect(kq.ok).toBe(false);
    expect(m.sendEmail).not.toHaveBeenCalled();
  });

  it("nhà cung cấp từ chối ⇒ ok:false (giao diện không được báo «đã gửi»)", async () => {
    m.sendEmail.mockResolvedValue({ ok: false, error: "provider 500" });
    const { kq } = await gui("tu-sach");
    expect(kq).toEqual({ ok: false, lyDo: "NHA_CUNG_CAP" });
  });
});

describe("[EGD-GUI-4] gốc không phải https ⇒ KHÔNG dựng thư (không gửi link hỏng)", () => {
  it("gốc http://localhost ném lỗi từ mẫu, nơi gọi không gửi", () => {
    expect(() => dungThuTaiLieu({ loai: "tu-sach", linkMo: "http://localhost:3000/goc-gia-dinh/qua/mo?t=abc", linkKhamPha: "http://localhost:3000/goc-gia-dinh", kemGoiY: true, canhBaoNghiemTrong: false })).toThrow();
  });
});
