// @vitest-environment node
/**
 * [HOCON-VID-*] Route phát video cổng phụ huynh: cờ tắt ⇒ 404 TRƯỚC phiên; phiên đi trước lõi; danh tính KHÔNG lấy từ query;
 * lỗi cổng ⇒ 404 chung (không lộ «có nhưng không phải của bạn»); thiếu kho ⇒ 503; qua cổng ⇒ 302 sang URL ký, không cache.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  co: vi.fn(),
  phien: vi.fn(),
  vao: vi.fn(),
  linkXemVideo: vi.fn(),
}));

vi.mock("@/lib/flags", () => ({ isElearningOnlineEnabled: M.co }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: M.phien }));
vi.mock("@/lib/portal/hoc-online", () => ({ vaoHocOnline: M.vao }));

import { GET } from "./route";

const goi = (q: string) => GET(new Request(`https://hocvien.satarobo.vn/api/portal/hoc-online/video${q}`));

beforeEach(() => {
  vi.clearAllMocks();
  M.co.mockReturnValue(true);
  M.phien.mockResolvedValue({ studentId: "s1" });
  M.vao.mockResolvedValue({ linkXemVideo: M.linkXemVideo });
  M.linkXemVideo.mockResolvedValue({ ok: true, url: "https://r2.example/ky?X-Amz-Signature=abc" });
});

describe("[HOCON-VID-01] cổng", () => {
  it("cờ Online tắt ⇒ 404 TRƯỚC khi đọc phiên", async () => {
    M.co.mockReturnValue(false);
    expect((await goi("?c=c1&b=l1")).status).toBe(404);
    expect(M.phien).not.toHaveBeenCalled();
    expect(M.linkXemVideo).not.toHaveBeenCalled();
  });
  it("phiên không hợp lệ (requireActiveStudent ném) ⇒ không chạm lõi", async () => {
    M.phien.mockRejectedValue(new Error("REDIRECT"));
    await expect(goi("?c=c1&b=l1")).rejects.toThrow("REDIRECT");
    expect(M.vao).not.toHaveBeenCalled();
  });
  it("thiếu / rỗng tham số ⇒ 400, không chạm lõi", async () => {
    for (const q of ["", "?c=c1", "?b=l1", "?c=%20&b=l1"]) expect((await goi(q)).status, q).toBe(400);
    expect(M.linkXemVideo).not.toHaveBeenCalled();
  });
  it("chỉ truyền courseId + lessonStableId cho lõi — `studentId` trên query bị bỏ qua", async () => {
    await goi("?c=c1&b=l1&studentId=s-khac&parentUserId=p-khac");
    expect(M.linkXemVideo).toHaveBeenCalledWith("c1", "l1");
  });
});

describe("[HOCON-VID-02] kết quả", () => {
  it("qua cổng ⇒ 302 sang URL ký, Cache-Control private no-store", async () => {
    const r = await goi("?c=c1&b=l1");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://r2.example/ky?X-Amz-Signature=abc");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
  });
  it("mọi mã từ chối của cổng ⇒ 404 cùng một thân (không phân biệt)", async () => {
    const than = new Set<string>();
    for (const ma of ["SAI_PHU_HUYNH", "HET_HAN", "THU_HOI", "BAI_CHUA_MO", "CHUA_CO_VIDEO", "MEDIA_NGOAI_VUNG"]) {
      M.linkXemVideo.mockResolvedValueOnce({ ok: false, ma });
      const r = await goi("?c=c1&b=l1");
      expect(r.status, ma).toBe(404);
      than.add(await r.text());
    }
    expect(than.size).toBe(1);
  });
  it("thiếu cấu hình kho ⇒ 503", async () => {
    M.linkXemVideo.mockResolvedValueOnce({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    expect((await goi("?c=c1&b=l1")).status).toBe(503);
  });
});
