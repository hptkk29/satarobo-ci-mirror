/**
 * Vẽ «Hồ sơ Robot» thành MỘT ảnh dài đọc được trên điện thoại — THUẦN (context được tiêm, test bằng context giả). Chạy hoàn toàn ở trình duyệt:
 * không thư viện, không gửi gì lên máy chủ, không lưu vào kho nào. Hai bước: `boTri` tính lệnh vẽ + chiều cao, `veLenh` vẽ ra canvas.
 * Cỡ chữ chính 36 px trên bề rộng 1080 ⇒ khoảng 12,5 px khi ảnh nằm vừa màn 375 px.
 */
import { MAU_NHOM } from "./disc-noi-dung";
import { ngatDong, type AnhVe, type ButVe } from "./disc-ve";
import type { Khoi, TrangHoSo } from "./disc-ho-so";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";

export const RONG_ANH_HO_SO = 1080;
/** Trần diện tích canvas an toàn (Safari trên iPhone ~16,7 triệu điểm ảnh). Quá trần thì thu nhỏ cả ảnh, không cắt nội dung. */
export const TRAN_DIEM_ANH = 16_000_000;

const LE = 56;
const CHU = "#241133";
const NHAT = "#4b3f5c";
const TIM = "#4e237d";
const CAM = "#fe8f2d";
const MAU_COT: Readonly<Record<MaNhom, string>> = { D: "#f26a0a", I: "#e8a400", S: "#23925a", C: "#5b0f86" };

export type LenhVe =
  | { t: "o"; x: number; y: number; r: number; c: number; mau: string }
  | { t: "chu"; x: number; y: number; chu: string; font: string; mau: string }
  | { t: "anh"; x: number; y: number; r: number; c: number; ma: MaNhom | "logo" };

export function boTri(but: Pick<ButVe, "measureText" | "font">, trang: readonly TrangHoSo[], font = "sans-serif"): { lenh: LenhVe[]; cao: number } {
  const lenh: LenhVe[] = [];
  let y = 0;
  const kieu = (co: number, dam = 400) => `${dam} ${co}px ${font}`;

  /** Chữ tự xuống dòng; trả về chiều cao đã dùng và đặt lệnh vẽ. */
  const doan = (chu: string, x: number, tren: number, rong: number, co: number, dam = 400, mau = CHU): number => {
    const f = kieu(co, dam);
    but.font = f;
    const buoc = Math.round(co * 1.42);
    const dong = ngatDong(but, chu, rong);
    dong.forEach((d, i) => lenh.push({ t: "chu", x, y: tren + co + i * buoc, chu: d, font: f, mau }));
    return dong.length * buoc;
  };
  const o = (x: number, tren: number, r: number, c: number, mau: string) => lenh.push({ t: "o", x, y: tren, r, c, mau });
  /** Chèn nền vào TRƯỚC các lệnh chữ đã đặt (nền phải nằm dưới). */
  const nen = (viTri: number, x: number, tren: number, r: number, c: number, mau: string) => lenh.splice(viTri, 0, { t: "o", x, y: tren, r, c, mau });

  const RONG = RONG_ANH_HO_SO - LE * 2;

  const veKhoi = (k: Khoi) => {
    switch (k.k) {
      case "bia": {
        const dauNen = lenh.length;
        const tren = y;
        const coAnh = k.ma.length === 1 ? 300 : 220;
        const rAnh = Math.min(coAnh, Math.floor((RONG - 48) / k.ma.length));
        const x0 = LE + (RONG - rAnh * k.ma.length) / 2;
        k.ma.forEach((ma, i) => lenh.push({ t: "anh", x: x0 + i * rAnh, y: tren + 20, r: rAnh, c: coAnh, ma }));
        y = tren + coAnh + 36;
        y += doan(k.tieuDe, LE + 24, y, RONG - 48, 52, 800);
        y += doan(k.phu, LE + 24, y, RONG - 48, 36, 600) + 20;
        nen(dauNen, LE, tren, RONG, y - tren, k.ma.length === 4 ? "#f4f1f8" : MAU_NHOM[k.ma[0]!].nen);
        break;
      }
      case "h2":
        y += 14;
        y += doan(k.chu, LE, y, RONG, 46, 800, TIM) + 6;
        break;
      case "h3":
        y += 8;
        y += doan(k.chu, LE, y, RONG, 39, 800, TIM);
        break;
      case "doan":
        if (k.dam) y += doan(k.dam, LE, y, RONG, 36, 700);
        y += doan(k.chu, LE, y, RONG, 36);
        break;
      case "nho":
        y += doan(k.chu, LE, y, RONG, 30, 400, NHAT);
        break;
      case "rao": {
        const dauNen = lenh.length;
        const tren = y;
        y += 14;
        if (k.dam) y += doan(k.dam, LE + 22, y, RONG - 44, 34, 700);
        if (k.chu) y += doan(k.chu, LE + 22, y, RONG - 44, 32);
        y += 18;
        nen(dauNen, LE, tren, RONG, y - tren, "#fff1e4");
        o(LE, tren, 8, y - tren, CAM);
        break;
      }
      case "bieu":
        for (const h of k.hang) {
          doan(`${h.ma} · ${h.ten}`, LE, y, RONG - 160, 34, 700);
          y += doan(String(h.diem), LE + RONG - 110, y, 110, 34, 800);
          o(LE, y + 4, RONG, 22, "#efe9f5");
          if (h.diem > 0) o(LE, y + 4, Math.round((RONG * h.diem) / 100), 22, MAU_COT[h.ma]);
          y += 44;
        }
        y += doan(k.chuThich, LE, y, RONG, 28, 400, NHAT);
        break;
      case "cot":
        // Một cột trên ảnh điện thoại.
        for (const c of [k.trai, k.phai]) {
          const dauNen = lenh.length;
          const tren = y;
          y += 14;
          y += doan(c.tieuDe, LE + 22, y, RONG - 44, 37, 800, TIM);
          for (const m of c.muc) y += doan(`• ${m}`, LE + 22, y, RONG - 44, 35);
          y += 18;
          nen(dauNen, LE, tren, RONG, y - tren, "#f6f3fa");
          y += 14;
        }
        break;
      case "nhom": {
        const dauNen = lenh.length;
        const tren = y;
        y += 14;
        lenh.push({ t: "anh", x: LE + 18, y, r: 120, c: 130, ma: k.ma });
        const caoTieuDe = doan(k.tieuDe, LE + 160, y + 26, RONG - 180, 36, 800, TIM);
        y += Math.max(140, caoTieuDe + 40);
        for (const d of k.doan) y += doan(d, LE + 22, y, RONG - 44, 35);
        y += 18;
        nen(dauNen, LE, tren, RONG, y - tren, MAU_NHOM[k.ma].nen);
        break;
      }
      case "noiBat": {
        const dauNen = lenh.length;
        const tren = y;
        y += 14;
        y += doan(k.tieuDe, LE + 22, y, RONG - 44, 39, 800, TIM);
        y += doan(k.chu, LE + 22, y, RONG - 44, 36);
        y += 20;
        nen(dauNen, LE, tren, RONG, y - tren, "#efe6fb");
        o(LE, tren, 8, y - tren, TIM);
        break;
      }
      case "viet":
        y += doan(k.nhan, LE, y, RONG, 34);
        for (let i = 0; i < k.so; i++) {
          y += 56;
          o(LE, y, RONG, 2, "#8d81a0");
        }
        y += 14;
        break;
      case "oViet": {
        const dauNen = lenh.length;
        const tren = y;
        y += 12;
        y += doan(k.chu, LE + 22, y, RONG - 44, 32, 400, NHAT);
        y += 150;
        nen(dauNen, LE, tren, RONG, y - tren, "#f7f5fa");
        break;
      }
    }
    y += 18;
  };

  trang.forEach((t, i) => {
    // Đầu mỗi phần: logo tròn chính thức + số phần.
    y += i === 0 ? 36 : 56;
    if (i > 0) o(LE, y - 30, RONG, 3, CAM);
    lenh.push({ t: "anh", x: LE, y, r: 96, c: 96, ma: "logo" });
    doan(`Thế giới riêng của con · Hồ sơ Robot · phần ${i + 1}/${trang.length}`, LE + 120, y + 26, RONG - 120, 30, 700, TIM);
    y += 126;
    t.khoi.forEach(veKhoi);
  });
  y += 20;
  y += doan("Sata Robo · satarobo.vn · Gợi ý để trò chuyện với con, không phải chẩn đoán.", LE, y, RONG, 28, 400, NHAT) + 40;
  return { lenh, cao: Math.ceil(y) };
}

/** Tỉ lệ thu nhỏ để canvas không vượt trần diện tích. */
export const tiLeAnToan = (cao: number) => Math.min(1, Math.sqrt(TRAN_DIEM_ANH / (RONG_ANH_HO_SO * cao)));

export function veLenh(but: ButVe, lenh: readonly LenhVe[], cao: number, anh: Readonly<Partial<Record<MaNhom | "logo", AnhVe>>>): void {
  but.fillStyle = "#ffffff";
  but.fillRect(0, 0, RONG_ANH_HO_SO, cao);
  but.textAlign = "left";
  but.textBaseline = "alphabetic";
  for (const l of lenh) {
    if (l.t === "o") {
      but.fillStyle = l.mau;
      but.fillRect(l.x, l.y, l.r, l.c);
    } else if (l.t === "chu") {
      but.font = l.font;
      but.fillStyle = l.mau;
      but.fillText(l.chu, l.x, l.y);
    } else {
      const a = anh[l.ma];
      if (!a) continue;
      const tyLe = Math.min(l.r / a.width, l.c / a.height);
      const w = a.width * tyLe;
      const h = a.height * tyLe;
      but.drawImage(a, l.x + (l.r - w) / 2, l.y + (l.c - h) / 2, w, h);
    }
  }
}
