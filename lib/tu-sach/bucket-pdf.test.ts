/**
 * [TS-BK-*] Bucket PDF Tủ sách phải là bucket RIÊNG: thiếu ⇒ ném, trùng bất kỳ bucket nào khác (nhất là bucket công khai) ⇒ ném.
 * Đây là hàng rào chống «PDF nằm trong bucket công khai nên ai biết đường dẫn cũng tải được».
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { bucketTrangKhoaHopLe, bucketTuSachHopLe, getBucketTrangKhoa, getTuSachBucket, trangKhoaRiengBat, TuSachKhoConfigError } from "./bucket-pdf";

const GOC = {
  R2_BUCKET_NAME: "satarobo-assets",
  R2_CHAT_BUCKET_NAME: "satarobo-chat",
  R2_INVOICE_BUCKET_NAME: "satarobo-hoa-don",
  R2_BAOLUU_BUCKET_NAME: "satarobo-bao-luu",
  R2_ELEARNING_BUCKET_NAME: "satarobo-elearning",
};

describe("[TS-BK-01] bucket PDF Tủ sách", () => {
  it("đặt bucket riêng ⇒ trả đúng tên (cắt khoảng trắng)", () => {
    expect(getTuSachBucket({ ...GOC, R2_TU_SACH_BUCKET_NAME: "  satarobo-tu-sach " })).toBe("satarobo-tu-sach");
    expect(bucketTuSachHopLe({ ...GOC, R2_TU_SACH_BUCKET_NAME: "satarobo-tu-sach" })).toBe(true);
  });
  it("thiếu / rỗng ⇒ NÉM, KHÔNG lùi về R2_BUCKET_NAME", () => {
    for (const v of [undefined, "", "   "]) {
      const env = { ...GOC, R2_TU_SACH_BUCKET_NAME: v };
      expect(() => getTuSachBucket(env)).toThrow(TuSachKhoConfigError);
      expect(bucketTuSachHopLe(env)).toBe(false);
    }
  });
  it.each(Object.keys(GOC))("trùng %s ⇒ NÉM (bucket phải riêng, không công khai)", (ten) => {
    const env = { ...GOC, R2_TU_SACH_BUCKET_NAME: GOC[ten as keyof typeof GOC] };
    expect(() => getTuSachBucket(env)).toThrow(/trùng/);
    expect(bucketTuSachHopLe(env)).toBe(false);
  });
});

describe("[TS-BK-W1] dây nối: kho PDF thật chỉ dùng bucket riêng", () => {
  const nguon = readFileSync(resolve(process.cwd(), "lib/tu-sach/kho-r2.ts"), "utf8")
    .split("\n")
    .filter((d) => !/^\s*(\/\/|\*|\/\*)/.test(d))
    .join("\n");
  it("không còn gọi getR2Bucket() (bucket công khai) trong kho PDF", () => {
    expect(nguon.match(/getR2Bucket\(/g) ?? []).toHaveLength(0);
  });
  it("cả HEAD lẫn ký link đều lấy bucket từ getTuSachBucket(); đọc ảnh trang khoá (HF5 §5) lấy từ getBucketTrangKhoa()", () => {
    expect(nguon.match(/Bucket:\s*getTuSachBucket\(\)/g) ?? []).toHaveLength(2);
    expect(nguon.match(/Bucket:\s*getBucketTrangKhoa\(\)/g) ?? []).toHaveLength(1);
  });
});

describe("[TS-BK-03] HF5 §5 + HF6 — bucket ảnh trang khoá = bucket RIÊNG SẴN CÓ (Owner cấm tạo bucket mới, cấm bucket hoá đơn)", () => {
  const ENV = { ...GOC, R2_BAOLUU_BUCKET_NAME: "satarobo-bao-luu" };
  it("được dùng bucket PDF Tủ sách / đào tạo sẵn có (tách bằng tiền tố tu-sach-khoa/)", () => {
    for (const b of ["satarobo-tu-sach", ENV.R2_ELEARNING_BUCKET_NAME]) {
      expect(getBucketTrangKhoa({ ...ENV, R2_TU_SACH_BUCKET_NAME: "satarobo-tu-sach", R2_TU_SACH_KHOA_BUCKET_NAME: ` ${b} ` })).toBe(b);
    }
  });
  it("thiếu / rỗng ⇒ NÉM, KHÔNG lùi về bucket nào", () => {
    for (const v of [undefined, "", "  "]) {
      expect(() => getBucketTrangKhoa({ ...ENV, R2_TU_SACH_KHOA_BUCKET_NAME: v })).toThrow(TuSachKhoConfigError);
      expect(bucketTrangKhoaHopLe({ ...ENV, R2_TU_SACH_KHOA_BUCKET_NAME: v })).toBe(false);
    }
  });
  it.each(["R2_BUCKET_NAME", "R2_CHAT_BUCKET_NAME", "R2_BAOLUU_BUCKET_NAME", "R2_INVOICE_BUCKET_NAME"] as const)("trùng %s ⇒ NÉM (công khai / chung TEST-PROD / sức khoẻ trẻ em / hoá đơn — Owner cấm)", (ten) => {
    const env = { ...ENV, R2_TU_SACH_KHOA_BUCKET_NAME: ENV[ten] };
    expect(() => getBucketTrangKhoa(env)).toThrow(/trùng/);
    expect(bucketTrangKhoaHopLe(env)).toBe(false);
  });
});

describe("[TS-BK-02] HF5 §5 — công tắc ảnh trang khoá ở bucket riêng", () => {
  it("chỉ đúng chữ «true» mới bật; vắng/rỗng/khác ⇒ TẮT (hành vi cũ)", () => {
    expect(trangKhoaRiengBat({ TU_SACH_TRANG_KHOA_RIENG: "true" })).toBe(true);
    expect(trangKhoaRiengBat({ TU_SACH_TRANG_KHOA_RIENG: " true " })).toBe(true);
    for (const v of [undefined, "", "1", "TRUE", "yes", "false"]) expect(trangKhoaRiengBat({ TU_SACH_TRANG_KHOA_RIENG: v })).toBe(false);
  });
});
