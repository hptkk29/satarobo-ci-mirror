// PS-v3 — [PUB3-GH] giỏ hàng ở trình duyệt: logic thuần. Giỏ chỉ giữ {loai,id,soLuong}; giá luôn ĐỌC lại từ bảng giá; không Offline, không học cụ.
import { describe, expect, it } from "vitest";
import { TOI_DA_DONG_GIO, boDong, dinhDangVnd, docGio, ghepGio, ghiChuoiGio, tamTinh, themDong, type MucBangGia } from "./gio";

const muc = (id: string, so: number | null, o: Partial<MucBangGia> = {}): MucBangGia => ({
  id, ten: `Khoá ${id}`, href: `/khoa-online/${id}`, nhan: "Khoá online · 12 tháng", gia: so === null ? null : { hien: dinhDangVnd(so), goc: null, so }, sapMo: null, ...o,
});
const BANG = [muc("a", 490_000), muc("b", 1_290_000), muc("c", null)];

describe("[PUB3-GH-01] docGio: dữ liệu hỏng không bao giờ văng", () => {
  it("[PUB3-GH-01a] rỗng / JSON hỏng / sai dạng / quá dài ⇒ giỏ rỗng", () => {
    for (const raw of [null, undefined, "", "{", "[]", '"x"', "123", '{"dong":"x"}', '{"v":1}', "x".repeat(20_001)]) expect(docGio(raw)).toEqual([]);
  });
  it("[PUB3-GH-01b] dòng sai dạng bị bỏ RIÊNG, dòng đúng được giữ", () => {
    const raw = JSON.stringify({ v: 1, dong: [{ loai: "khoa-online", id: "a", soLuong: 1 }, { loai: 1 }, { loai: "khoa-online", id: "", soLuong: 1 }, { loai: "khoa-online", id: "b", soLuong: 0 }, null, "x"] });
    expect(docGio(raw)).toEqual([{ loai: "khoa-online", id: "a", soLuong: 1 }]);
  });
  it("[PUB3-GH-01c] trần số dòng", () => {
    const raw = JSON.stringify({ v: 1, dong: Array.from({ length: 100 }, (_, i) => ({ loai: "khoa-online", id: `k${i}`, soLuong: 1 })) });
    expect(docGio(raw)).toHaveLength(TOI_DA_DONG_GIO);
  });
});

describe("[PUB3-GH-02] chỉ lưu {loai,id,soLuong}", () => {
  it("[PUB3-GH-02a] chuỗi ghi ra KHÔNG chứa giá, tên, học viên dù dòng đầu vào có mang theo", () => {
    const vao = [{ loai: "khoa-online", id: "a", soLuong: 1, gia: 1, ten: "X", hocVien: "Y", studentId: "S" }] as never;
    const ra = ghiChuoiGio(vao);
    expect(Object.keys(JSON.parse(ra).dong[0]).sort()).toEqual(["id", "loai", "soLuong"]);
    for (const cam of ["gia", "ten", "hocVien", "studentId"]) expect(ra).not.toContain(cam);
  });
  it("[PUB3-GH-02b] giá trong kho bị giả (nhét `gia` vào dữ liệu đã lưu) KHÔNG ảnh hưởng: ghép luôn lấy giá bảng giá", () => {
    const raw = JSON.stringify({ v: 1, dong: [{ loai: "khoa-online", id: "a", soLuong: 1, gia: 1, so: 1 }] });
    const { dong } = ghepGio(docGio(raw), BANG);
    expect(dong[0].gia?.so).toBe(490_000);
  });
});

describe("[PUB3-GH-03] ghép với bảng giá: chỉ khoá ONLINE công khai", () => {
  it("[PUB3-GH-03a] id không có trong bảng giá (khoá tại trung tâm / Offline / đã ngừng) bị loại và được đếm", () => {
    const { dong, boQua } = ghepGio([{ loai: "khoa-online", id: "sata3-offline", soLuong: 1 }, { loai: "khoa-online", id: "a", soLuong: 1 }], BANG);
    expect(dong.map((d) => d.id)).toEqual(["a"]);
    expect(boQua).toBe(1);
  });
  it("[PUB3-GH-03b] loại khác (học cụ, khoá học, lạ) bị loại KỂ CẢ khi id trùng một khoá có trong bảng giá", () => {
    const { dong, boQua } = ghepGio([{ loai: "hoc-cu", id: "a", soLuong: 1 }, { loai: "khoa-hoc", id: "b", soLuong: 1 }, { loai: "__proto__", id: "a", soLuong: 1 }], BANG);
    expect(dong).toEqual([]);
    expect(boQua).toBe(3);
  });
  it("[PUB3-GH-03c] trùng id chỉ một dòng, số lượng luôn 1 (một lần mua cho một học viên)", () => {
    const { dong, boQua } = ghepGio([{ loai: "khoa-online", id: "a", soLuong: 5 }, { loai: "khoa-online", id: "a", soLuong: 1 }], BANG);
    expect(dong).toHaveLength(1);
    expect(boQua).toBe(1);
  });
});

describe("[PUB3-GH-04] tạm tính chỉ cộng giá ĐÃ ĐỌC", () => {
  it("[PUB3-GH-04a] cộng giá, khoá chưa niêm yết không cộng mà được đếm", () => {
    const { dong } = ghepGio([{ loai: "khoa-online", id: "a", soLuong: 1 }, { loai: "khoa-online", id: "b", soLuong: 1 }, { loai: "khoa-online", id: "c", soLuong: 1 }], BANG);
    expect(tamTinh(dong)).toEqual({ so: 1_780_000, chuaCoGia: 1 });
  });
  it("[PUB3-GH-04b] định dạng cố định", () => {
    expect(dinhDangVnd(2_403_000)).toBe("2.403.000đ");
    expect(dinhDangVnd(0)).toBe("0đ");
  });
});

describe("[PUB3-GH-05] thêm / bỏ", () => {
  it("[PUB3-GH-05a] thêm mới ok, thêm lại ⇒ da-co (không nhân đôi), đầy ⇒ day", () => {
    const a = themDong([], "a");
    expect(a).toEqual({ dong: [{ loai: "khoa-online", id: "a", soLuong: 1 }], kq: "ok" });
    expect(themDong(a.dong, "a")).toEqual({ dong: a.dong, kq: "da-co" });
    const day = Array.from({ length: TOI_DA_DONG_GIO }, (_, i) => ({ loai: "khoa-online", id: `k${i}`, soLuong: 1 }));
    expect(themDong(day, "moi").kq).toBe("day");
  });
  it("[PUB3-GH-05b] bỏ đúng dòng", () => {
    expect(boDong([{ loai: "khoa-online", id: "a", soLuong: 1 }, { loai: "khoa-online", id: "b", soLuong: 1 }], "a").map((d) => d.id)).toEqual(["b"]);
  });
});
