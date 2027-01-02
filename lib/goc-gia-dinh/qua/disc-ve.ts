/**
 * Vẽ thẻ sưu tầm và hình nền bằng canvas Ở TRÌNH DUYỆT — hàm thuần nhận context (test được bằng context giả).
 * Chỉ vẽ đúng thứ được truyền vào: không đọc kết quả trên máy, không đọc kho nào. Không có tham số cho điểm hay tuổi.
 */
export type ButVe = Pick<CanvasRenderingContext2D, "fillRect" | "fillText" | "measureText" | "drawImage" | "beginPath" | "arc" | "fill"> & {
  fillStyle: string | CanvasGradient | CanvasPattern;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
};

export type AnhVe = CanvasImageSource & { width: number; height: number };

/** Logo tròn CHÍNH THỨC (160 × 160). */
export const DUONG_DAN_LOGO_TRON = "/brand/logo-satarobo-tron.png";

/** Chữ một dòng phải nằm trọn bề rộng: hạ cỡ chữ cho tới khi vừa (đo thật), không để cắt mất hai đầu tên. */
export function datCoChuVua(but: Pick<ButVe, "measureText" | "font">, chu: string, rong: number, coLon: number, coNho: number, kieu: (co: number) => string): void {
  for (let co = coLon; co > coNho; co -= 2) {
    but.font = kieu(co);
    if (but.measureText(chu).width <= rong) return;
  }
  but.font = kieu(coNho);
}

export const CO_THE = { rong: 1080, cao: 1350 } as const;
export const CO_NEN = { rong: 1080, cao: 2340 } as const;

/** Ngắt dòng theo bề rộng đo thật. */
export function ngatDong(but: Pick<ButVe, "measureText">, chu: string, rong: number): string[] {
  const dong: string[] = [];
  let hien = "";
  for (const tu of chu.split(/\s+/).filter(Boolean)) {
    const thu = hien ? `${hien} ${tu}` : tu;
    if (hien && but.measureText(thu).width > rong) {
      dong.push(hien);
      hien = tu;
    } else hien = thu;
  }
  if (hien) dong.push(hien);
  return dong;
}

function veAnh(but: ButVe, anh: AnhVe, giuaX: number, tren: number, rongToiDa: number, caoToiDa: number) {
  const tyLe = Math.min(rongToiDa / anh.width, caoToiDa / anh.height);
  const w = anh.width * tyLe;
  const h = anh.height * tyLe;
  but.drawImage(anh, giuaX - w / 2, tren + (caoToiDa - h) / 2, w, h);
}

export type DuLieuThe = {
  nhanVat: string;
  thongDiep: string;
  mau: { nen: string; nhan: string; chu: string };
  /** CHỈ có khi phụ huynh tự gõ và tự chọn đưa lên thẻ. Bản chia sẻ không truyền trường này. */
  tenGoi?: string;
};

export function veThe(but: ButVe, anh: AnhVe, d: DuLieuThe, font = "sans-serif", logo?: AnhVe): void {
  const { rong, cao } = CO_THE;
  but.fillStyle = d.mau.nen;
  but.fillRect(0, 0, rong, cao);
  but.fillStyle = "#ffffff";
  but.beginPath();
  but.arc(rong / 2, 510, 400, 0, Math.PI * 2);
  but.fill();
  but.fillStyle = d.mau.nhan;
  but.fillRect(0, 0, rong, 18);
  veAnh(but, anh, rong / 2, 100, 760, 780);
  if (logo) but.drawImage(logo, 36, 48, 128, 128);
  but.textAlign = "center";
  but.textBaseline = "alphabetic";
  but.fillStyle = d.mau.nhan;
  but.font = `800 76px ${font}`;
  but.fillText(d.nhanVat, rong / 2, 1030);
  but.fillStyle = d.mau.chu;
  but.font = `600 48px ${font}`;
  ngatDong(but, d.thongDiep, rong - 160).forEach((dong, i) => but.fillText(dong, rong / 2, 1110 + i * 62));
  const ten = d.tenGoi?.trim().slice(0, 24);
  if (ten) {
    const dongTen = `Thẻ của ${ten}`;
    datCoChuVua(but, dongTen, rong - 120, 44, 20, (co) => `700 ${co}px ${font}`);
    but.fillStyle = d.mau.nhan;
    but.fillText(dongTen, rong / 2, 1250);
  }
  but.font = `600 30px ${font}`;
  but.fillStyle = d.mau.chu;
  but.fillText("Sata Robo · satarobo.vn", rong / 2, 1312);
}

/** Hình nền điện thoại: chừa trống phần trên cho đồng hồ của máy. Chỉ có thông điệp + chữ ký Sata Robo, không có gì của con. */
export function veHinhNen(but: ButVe, anh: AnhVe, d: Pick<DuLieuThe, "thongDiep" | "mau">, font = "sans-serif", logo?: AnhVe): void {
  const { rong, cao } = CO_NEN;
  but.fillStyle = d.mau.nen;
  but.fillRect(0, 0, rong, cao);
  but.fillStyle = "#ffffff";
  but.beginPath();
  but.arc(rong / 2, 1240, 470, 0, Math.PI * 2);
  but.fill();
  veAnh(but, anh, rong / 2, 720, 880, 940);
  but.textAlign = "center";
  but.textBaseline = "alphabetic";
  but.fillStyle = d.mau.chu;
  but.font = `800 56px ${font}`;
  ngatDong(but, d.thongDiep, rong - 200).forEach((dong, i) => but.fillText(dong, rong / 2, 1820 + i * 72));
  if (logo) but.drawImage(logo, rong / 2 - 75, 1985, 150, 150);
  but.font = `600 34px ${font}`;
  but.fillText("Sata Robo · satarobo.vn", rong / 2, 2190);
}
