import { describe, expect, it } from "vitest";

import { engineThat } from "@/lib/disc/engine-that";
import { deCongKhai, veOKhung } from "@/lib/disc/ngan-hang/de-cong-khai";

import { chamNha, layDeNha, TRAN_MA_TRANH, yeuCauNhaSchema } from "./cham-nha";
import { minhHoaDisc } from "./minh-hoa";

const de = (nguoi: "lon" | "con", o: Record<string, unknown> = {}) => layDeNha(yeuCauNhaSchema.parse({ viec: "de", nguoi, ...o }) as never, engineThat, 2026, true)!;
const lam = (d: ReturnType<typeof de>, f: (i: number) => number) => ({ maBoDe: d.ma, traLoi: Object.fromEntries(d.cau.map((c, i) => [c.id, f(i)])) });
const xem = (o: Record<string, unknown>) => {
  const p = yeuCauNhaSchema.safeParse({ viec: "xem", ...o });
  return p.success && p.data.viec === "xem" ? chamNha(p.data, engineThat, 2026) : null;
};
const f5 = (i: number) => ((i * 7 + (i % 3)) % 5) + 1;
const f3 = (i: number) => ((i * 5 + (i % 2)) % 3) + 1;

describe("[HN-CK] trang công khai: đề và kết quả", () => {
  it("[HN-CK-01] phát 16 câu, không lộ trục; tải lại trang bằng mã câu cũ ra ĐÚNG đề cũ; bé thứ hai tránh đề của bé đầu", () => {
    const a = de("con", { bacHoc: "4" });
    expect(a.cau).toHaveLength(16);
    expect(Object.keys(a.cau[0]!)).toEqual(["id", "noiDung"]);
    const ma = a.cau.map((c) => c.id);
    expect(de("con", { bacHoc: "4", maCau: ma })).toEqual(a);
    expect(de("con", { bacHoc: "4", tranh: ma }).cau.filter((c) => ma.includes(c.id))).toEqual([]);
    // Mã giả bị bỏ qua, không làm hỏng đề.
    expect(de("con", { bacHoc: "4", maCau: Array(16).fill("X") }).cau).toHaveLength(16);
    expect(yeuCauNhaSchema.safeParse({ viec: "de", nguoi: "con", tranh: Array(TRAN_MA_TRANH + 1).fill("a") }).success).toBe(false);
  });
  it("[HN-CK-02] làm MỘT người vẫn có kết quả: chỉ con, chỉ mẹ; đủ hai người mới có cặp", () => {
    const con = { bacHoc: "4", bai: lam(de("con", { bacHoc: "4" }), f3) };
    const lon = { vai: "me", bai: lam(de("lon"), f5) };
    const [c, l, hai] = [xem({ con })!, xem({ lon })!, xem({ con, lon })!];
    expect([c.con?.bonNhom.ok, c.lon, c.cap]).toEqual([true, null, null]);
    expect([l.lon?.bonNhom.ok, l.con, l.cap]).toEqual([true, null, null]);
    expect([hai.cap?.a.ten, hai.cap?.b.ten]).toEqual(["Mẹ", "Bé"]);
    expect(hai.con?.bonNhom).toEqual(c.con?.bonNhom);
  });
  it("[HN-CK-03] từ chối: không ai, thiếu câu, hai câu cùng ô, sai bộ đề, có tên hoặc số điện thoại", () => {
    const d = de("con", { bacHoc: "4" });
    const bai = lam(d, f3);
    expect(xem({})).toBeNull();
    expect(xem({ con: { bacHoc: "MN", bai } })).toBeNull();
    expect(xem({ con: { bacHoc: "4", bai: { ...bai, traLoi: Object.fromEntries(Object.entries(bai.traLoi).slice(1)) } } })).toBeNull();
    expect(xem({ con: { bacHoc: "4", ten: "A", bai } })).toBeNull();
    expect(xem({ con: { bacHoc: "4", bai }, soDienThoai: "0900000000" })).toBeNull();
    const kia = de("con", { bacHoc: "4", tranh: d.cau.map((c) => c.id) }).cau[0]!.id;
    const trung = { ...bai.traLoi, [kia]: 1 };
    delete trung[d.cau[1]!.id];
    expect(veOKhung("TH", trung)).toBeNull();
    expect(xem({ con: { bacHoc: "4", bai: { maBoDe: "TH", traLoi: trung } } })).toBeNull();
  });
  it("[HN-CK-04] cùng mức trả lời, đề gốc và đề ngân hàng ra CÙNG điểm", () => {
    const g = deCongKhai("PH", { nganHang: false });
    const n = deCongKhai("PH", { nganHang: true });
    const kq = (d: typeof g) => xem({ lon: { vai: "bo", bai: lam(d, f5) } })!.lon!.bonNhom;
    expect(kq(n)).toEqual(kq(g));
  });
  it("[HN-CK-05] cùng xếp hạng bốn nhóm nhưng câu trả lời khác ⇒ chân dung khác", () => {
    const g = deCongKhai("PH", { nganHang: false });
    const theo = new Map<string, Set<string>>();
    for (let s = 0; s < 400; s++) {
      const k = xem({ lon: { vai: "me", bai: lam(g, (i) => ((i * (s % 7 + 1) + s + ((s >> (i % 8)) & 1) * 2) % 5) + 1) } })?.lon;
      if (!k?.bonNhom.ok) continue;
      const nhom = k.bonNhom.noiBat.map((x) => x.ma).join("") || "deu";
      theo.set(nhom, (theo.get(nhom) ?? new Set()).add(JSON.stringify(k.chanDung.net)));
    }
    expect([...theo.values()].filter((x) => x.size >= 5).length).toBeGreaterThanOrEqual(3);
  });
  it("[HN-CK-06] trả lời phẳng ⇒ báo cáo giới hạn trung thực, không gán nét nào", () => {
    const k = xem({ lon: { vai: "me", bai: lam(de("lon"), () => 3) } })!.lon!;
    expect(k.bonNhom.ok).toBe(false);
    expect(k.chanDung.net).toEqual([]);
  });
  it("[HN-CK-07] minh hoạ: hai hồ sơ mẫu dùng tên trung tính, hai câu «thử nói» khác nhau", () => {
    const m = minhHoaDisc();
    expect(m.map((x) => x.nhan)).toEqual(["Hồ sơ mẫu 1", "Hồ sơ mẫu 2"]);
    expect(JSON.stringify(m)).not.toMatch(/Lan|Minh\b|Bin\b/);
    const thu = m.map((x) => x.cap.khia.find((k) => k.khia === x.cap.chinh)!.canh!.thuNoi);
    expect(thu[0]).not.toBe(thu[1]);
  });
});
