/**
 * [ONL-XT-*] Xem trước như học viên (Owner 22/12/2026) — hàm thuần dựng danh sách bài + ghi chú kiểm tra từ cây một bản.
 * Phần «học viên thấy» phải khớp luật `docNoiDungBaiChoHocVien` (không khoá media, không đề/đáp án); bài/chương ẩn không vào danh sách.
 */
import { describe, expect, it } from "vitest";
import { baiLienKe, dungXemTruoc, type BaiTrongCay, type ChuongTrongCay } from "./xem-truoc";

const KHOA_VIDEO = "online/video/khoa1/bai_v/m1.mp4";
const bai = (p: Partial<BaiTrongCay> & Pick<BaiTrongCay, "id" | "kind">): BaiTrongCay => ({
  stableId: `s-${p.id}`,
  title: `Bài ${p.id}`,
  description: null,
  required: true,
  hidden: false,
  freePreview: false,
  durationSec: 300,
  passPercent: null,
  contentJson: {},
  ...p,
});
const chuong = (id: string, lessons: BaiTrongCay[], hidden = false): ChuongTrongCay => ({ id, title: `Chương ${id}`, hidden, lessons });
const thongBao = (b: { ghiChu: { thongBao: string }[] }) => b.ghiChu.map((g) => g.thongBao);

describe("[ONL-XT] dựng xem trước", () => {
  it("[ONL-XT-01] chương ẩn và bài ẩn KHÔNG vào danh sách — chỉ đếm soAn", () => {
    const xt = dungXemTruoc(
      [chuong("c1", [bai({ id: "a", kind: "READ", contentJson: { body: "x" } }), bai({ id: "b", kind: "READ", hidden: true, contentJson: { body: "y" } })]), chuong("c2", [bai({ id: "c", kind: "READ" })], true)],
      [],
    );
    expect(xt.bai.map((b) => b.id)).toEqual(["a"]);
    expect(xt.chuong.map((c) => c.id)).toEqual(["c1"]);
    expect(xt.soAn).toBe(2);
  });

  it("[ONL-XT-02] VIDEO: học viên chỉ nhận coVideo, KHÔNG có khoá media ở bất kỳ trường nào", () => {
    const xt = dungXemTruoc([chuong("c1", [bai({ id: "v", kind: "VIDEO", contentJson: { mediaRef: KHOA_VIDEO } })])], []);
    const b = xt.bai[0]!;
    expect(b.hocVien).toEqual({ kind: "VIDEO", coVideo: true });
    expect(JSON.stringify(xt)).not.toContain("online/video/");
    expect(b.ghiChu).toEqual([]);
  });

  it("[ONL-XT-03] VIDEO chưa có video ⇒ CAN_SUA; khoá ngoài vùng ⇒ CAN_SUA (học viên không phát được); thiếu thời lượng ⇒ LUU_Y", () => {
    const xt = dungXemTruoc(
      [
        chuong("c1", [
          bai({ id: "v0", kind: "VIDEO", contentJson: {} }),
          bai({ id: "v1", kind: "VIDEO", contentJson: { mediaRef: "elearning/master/x/abc.mp4" } }),
          bai({ id: "v2", kind: "VIDEO", durationSec: null, contentJson: { mediaRef: KHOA_VIDEO } }),
        ]),
      ],
      [],
    );
    const [v0, v1, v2] = xt.bai;
    expect(v0!.hocVien).toEqual({ kind: "VIDEO", coVideo: false });
    expect(thongBao(v0!)).toEqual(["Chưa có video"]);
    expect(v1!.ghiChu.some((g) => g.muc === "CAN_SUA")).toBe(true);
    expect(v2!.ghiChu).toEqual([{ muc: "LUU_Y", thongBao: expect.stringContaining("Thiếu thời lượng") }]);
    expect(xt.soCanSua).toBe(2);
  });

  it("[ONL-XT-04] READ: thân bài đi nguyên; bài đọc trống ⇒ CAN_SUA", () => {
    const xt = dungXemTruoc([chuong("c1", [bai({ id: "r1", kind: "READ", contentJson: { body: "# Chào" } }), bai({ id: "r2", kind: "READ", contentJson: { body: "   " } })])], []);
    expect(xt.bai[0]!.hocVien).toEqual({ kind: "READ", body: "# Chào" });
    expect(thongBao(xt.bai[1]!)).toEqual(["Bài đọc chưa có nội dung"]);
  });

  it("[ONL-XT-05] bài đánh giá: học viên chỉ nhận coDe + điểm đạt (không id đề); nhân viên thấy tên đề; chưa gắn / đề nháp / đề rỗng / đề mất ⇒ CAN_SUA", () => {
    const de = [
      { id: "d-ok", title: "Đề chương 1", status: "ACTIVE", soCau: 10 },
      { id: "d-nhap", title: "Đề nháp", status: "DRAFT", soCau: 5 },
      { id: "d-rong", title: "Đề rỗng", status: "ACTIVE", soCau: 0 },
    ];
    const xt = dungXemTruoc(
      [
        chuong("c1", [
          bai({ id: "q-ok", kind: "QUIZ", passPercent: 70, contentJson: { assessmentId: "d-ok" } }),
          bai({ id: "q-chua", kind: "QUIZ", contentJson: {} }),
          bai({ id: "q-nhap", kind: "ASSIGNMENT", contentJson: { assessmentId: "d-nhap" } }),
          bai({ id: "q-rong", kind: "FINAL_EXAM", contentJson: { assessmentId: "d-rong" } }),
          bai({ id: "q-mat", kind: "QUIZ", contentJson: { assessmentId: "d-khong-co" } }),
        ]),
      ],
      de,
    );
    const [ok, chua, nhap, rong, mat] = xt.bai;
    expect(ok!.hocVien).toEqual({ kind: "QUIZ", coDe: true, passPercent: 70 });
    expect(JSON.stringify(ok!.hocVien)).not.toContain("d-ok");
    expect(ok!.de).toEqual({ title: "Đề chương 1", status: "ACTIVE", soCau: 10 });
    expect(ok!.ghiChu).toEqual([]);
    expect(thongBao(chua!)).toEqual(["Chưa gắn đề"]);
    expect(thongBao(nhap!)[0]).toContain("Nháp");
    expect(thongBao(rong!)).toEqual(["Đề chưa có câu hỏi nào"]);
    expect(thongBao(mat!)).toEqual(["Đề đã gắn không còn trong khoá"]);
    expect(mat!.de).toBeNull();
    expect(xt.soCanSua).toBe(4);
  });

  it("[ONL-XT-06] contentJson hỏng ⇒ học viên thấy bài trống (như cổng phụ huynh) + CAN_SUA nói rõ", () => {
    const xt = dungXemTruoc([chuong("c1", [bai({ id: "h", kind: "READ", contentJson: { body: 1, la: true } })])], []);
    expect(xt.bai[0]!.hocVien).toEqual({ kind: "READ", body: "" });
    expect(thongBao(xt.bai[0]!)[0]).toContain("Nội dung bài không hợp lệ");
  });

  it("[ONL-XT-07] bài liền kề theo đúng thứ tự học viên thấy (bỏ qua bài ẩn)", () => {
    const xt = dungXemTruoc([chuong("c1", [bai({ id: "a", kind: "READ" }), bai({ id: "an", kind: "READ", hidden: true })]), chuong("c2", [bai({ id: "b", kind: "READ" })])], []);
    expect(baiLienKe(xt.bai, "a")).toMatchObject({ truoc: null, sau: { id: "b" } });
    expect(baiLienKe(xt.bai, "b")).toMatchObject({ truoc: { id: "a" }, sau: null });
    expect(baiLienKe(xt.bai, "khong-co")).toEqual({ truoc: null, sau: null });
  });
});
