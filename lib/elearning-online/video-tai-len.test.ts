import { describe, expect, it } from "vitest";
import {
  VIDEO_ONLINE_TOI_DA_BYTE,
  VIDEO_ONLINE_TOI_DA_PHAN,
  duoiVideoOnline,
  khoaThuocBai,
  kiemSoDoVideoOnline,
  kiemTepVideoOnline,
  laDauWebm,
} from "./video-tai-len";

const GB = 1024 * 1024 * 1024;

describe("[ONL-TVL-01] luật tải video Online (Owner 13/12: 1 GB · 30 phút · 1080p · MP4/MOV/WebM)", () => {
  it("nhận đúng 3 đuôi, không phân biệt hoa thường; đuôi khác ⇒ null", () => {
    expect(duoiVideoOnline("bai1.MP4")).toBe("mp4");
    expect(duoiVideoOnline("quay.mov")).toBe("mov");
    expect(duoiVideoOnline("a.webm")).toBe("webm");
    for (const f of ["a.mkv", "a.avi", "a", "a.mp4.exe", "mp4"]) expect(duoiVideoOnline(f), f).toBeNull();
  });

  it("MIME rỗng vẫn nhận (Windows không biết .mov); MIME không phải video ⇒ SAI_DINH_DANG", () => {
    expect(kiemTepVideoOnline({ filename: "a.mov", mime: "", sizeBytes: 10 })).toEqual({ ok: true, duoi: "mov" });
    expect(kiemTepVideoOnline({ filename: "a.mp4", mime: "application/pdf", sizeBytes: 10 })).toMatchObject({ ok: false, ma: "SAI_DINH_DANG" });
    expect(kiemTepVideoOnline({ filename: "a.mkv", mime: "video/x-matroska", sizeBytes: 10 })).toMatchObject({ ok: false, ma: "SAI_DINH_DANG" });
  });

  it("biên dung lượng: đúng 1 GB đạt; 1 GB + 1 byte ⇒ QUA_LON; 0 byte ⇒ TEP_RONG", () => {
    expect(kiemSoDoVideoOnline({ sizeBytes: VIDEO_ONLINE_TOI_DA_BYTE })).toEqual({ ok: true });
    expect(VIDEO_ONLINE_TOI_DA_BYTE).toBe(GB);
    expect(kiemSoDoVideoOnline({ sizeBytes: GB + 1 })).toMatchObject({ ok: false, ma: "QUA_LON" });
    expect(kiemSoDoVideoOnline({ sizeBytes: 0 })).toMatchObject({ ok: false, ma: "TEP_RONG" });
  });

  it("biên thời lượng: 1800 s đạt; 1800,5 s ⇒ QUA_DAI; null (không biết) bỏ qua", () => {
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, durationSec: 1800 })).toEqual({ ok: true });
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, durationSec: 1800.5 })).toMatchObject({ ok: false, ma: "QUA_DAI" });
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, durationSec: null })).toEqual({ ok: true });
  });

  it("khung: 1920×1080 và 1080×1920 (dọc) đạt; 2560×1440 hoặc 1920×1200 ⇒ KHUNG_QUA_LON", () => {
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, rong: 1920, cao: 1080 })).toEqual({ ok: true });
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, rong: 1080, cao: 1920 })).toEqual({ ok: true });
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, rong: 2560, cao: 1440 })).toMatchObject({ ok: false, ma: "KHUNG_QUA_LON" });
    expect(kiemSoDoVideoOnline({ sizeBytes: 1, rong: 1920, cao: 1200 })).toMatchObject({ ok: false, ma: "KHUNG_QUA_LON" });
  });

  it("số phần tối đa khớp trần 1 GB / 8 MB", () => {
    expect(VIDEO_ONLINE_TOI_DA_PHAN).toBe(128);
  });

  it("🔴 khoaThuocBai: chỉ khoá của ĐÚNG khoá học + ĐÚNG bài, trong vùng online/video, đúng 5 đoạn", () => {
    expect(khoaThuocBai("online/video/c1/b1/abc.mp4", "c1", "b1")).toBe(true);
    expect(khoaThuocBai("online/video/c2/b1/abc.mp4", "c1", "b1"), "khoá học khác").toBe(false);
    expect(khoaThuocBai("online/video/c1/b2/abc.mp4", "c1", "b1"), "bài khác").toBe(false);
    expect(khoaThuocBai("online/video/c1/b1x/abc.mp4", "c1", "b1"), "tiền tố bài dài hơn").toBe(false);
    expect(khoaThuocBai("online/video/c1/b1/x/abc.mp4", "c1", "b1"), "lồng thêm thư mục").toBe(false);
    expect(khoaThuocBai("online/video/c1/b1/../abc.mp4", "c1", "b1"), "đi ngược").toBe(false);
    expect(khoaThuocBai("online/sp/c1/b1/abc.mp4", "c1", "b1"), "vùng bài nộp").toBe(false);
    expect(khoaThuocBai("online/video/c1/b1/abc.exe", "c1", "b1"), "đuôi lạ").toBe(false);
  });

  it("chữ ký WebM (EBML 1A 45 DF A3)", () => {
    expect(laDauWebm(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01]))).toBe(true);
    expect(laDauWebm(new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66]))).toBe(false);
    expect(laDauWebm(new Uint8Array([0x1a, 0x45]))).toBe(false);
  });
});
