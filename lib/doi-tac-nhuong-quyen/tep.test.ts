// [NQTEP] Giấy tờ đối tác — khoá do máy chủ sinh, vân tay byte đầu, tên tệp an toàn, kho riêng tư không lùi về bucket công khai.
import { afterEach, describe, expect, it, vi } from "vitest";
import { laKhoaTepDoiTac, loaiTuMime, taoKhoaTepDoiTac, tenTepAnToan, vanTayDoiTac } from "./tep";

vi.mock("@/lib/storage/r2-client", () => ({ getR2Client: vi.fn(), r2DaCauHinh: () => true }));
import { getDoiTacBucket, khoDoiTacDaCauHinh } from "./kho-tep";

const ID = "ckx1234567890abcdefghij";
const HEX = "0123456789abcdef0123456789abcdef";

describe("[NQTEP] giấy tờ đối tác", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("[NQTEP-01] khoá: đúng hình dạng mới nhận; đường dẫn lạ / đuôi lạ / thoát thư mục ⇒ từ chối", () => {
    expect(taoKhoaTepDoiTac(ID, "pdf", HEX)).toBe(`doi-tac-nhuong-quyen/${ID}/${HEX}.pdf`);
    expect(laKhoaTepDoiTac(`doi-tac-nhuong-quyen/${ID}/${HEX}.exe`)).toBe(false);
    expect(laKhoaTepDoiTac(`bao-luu/${ID}/${HEX}.pdf`)).toBe(false);
    expect(laKhoaTepDoiTac(`doi-tac-nhuong-quyen/../${HEX}.pdf`)).toBe(false);
    expect(() => taoKhoaTepDoiTac("../x", "pdf", HEX)).toThrow();
  });

  it("[NQTEP-02] vân tay byte đầu quyết loại, không tin MIME khai", () => {
    expect(vanTayDoiTac("pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(true);
    expect(vanTayDoiTac("pdf", new Uint8Array([0x4d, 0x5a]))).toBe(false);
    expect(vanTayDoiTac("png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(vanTayDoiTac("docx", new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(loaiTuMime("application/pdf")).toBe("pdf");
    expect(loaiTuMime("application/x-msdownload")).toBeNull();
  });

  it("[NQTEP-03] tên tệp: bỏ đường dẫn + ký tự điều khiển, cắt 120", () => {
    expect(tenTepAnToan("C:\\x\\..\\hop-dong.pdf")).toBe("hop-dong.pdf");
    expect(tenTepAnToan("a\u0000b.pdf")).toBe("ab.pdf");
    expect(tenTepAnToan("")).toBe("giay-to");
    expect(tenTepAnToan("x".repeat(300))).toHaveLength(120);
  });

  it("[NQTEP-04] kho: chưa đặt ⇒ «chưa cấu hình» (không ném ở hàm hỏi); trùng bucket CÔNG KHAI / bảo lưu ⇒ từ chối, KHÔNG lùi", () => {
    vi.stubEnv("R2_FRANCHISE_BUCKET_NAME", "");
    vi.stubEnv("R2_BUCKET_NAME", "cong-khai");
    expect(khoDoiTacDaCauHinh()).toBe(false);
    expect(() => getDoiTacBucket()).toThrow(/chưa đặt/);
    vi.stubEnv("R2_FRANCHISE_BUCKET_NAME", "cong-khai");
    expect(khoDoiTacDaCauHinh()).toBe(false);
    expect(() => getDoiTacBucket()).toThrow(/R2_BUCKET_NAME/);
    vi.stubEnv("R2_BAOLUU_BUCKET_NAME", "bl");
    vi.stubEnv("R2_FRANCHISE_BUCKET_NAME", "bl");
    expect(() => getDoiTacBucket()).toThrow(/R2_BAOLUU_BUCKET_NAME/);
    vi.stubEnv("R2_FRANCHISE_BUCKET_NAME", "doi-tac-rieng");
    expect(getDoiTacBucket()).toBe("doi-tac-rieng");
    expect(khoDoiTacDaCauHinh()).toBe(true);
  });
});
