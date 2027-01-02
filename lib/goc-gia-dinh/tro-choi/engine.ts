/**
 * ENGINE «Đưa Robot về trạm năng lượng» — THUẦN (không React, không DOM, không đồng hồ).
 * Bản đồ viết bằng chữ cho dễ đọc, dễ rà:
 *   `.` ô trống · `#` chướng ngại · `T` trạm năng lượng · `P` pin (nhặt thêm, không bắt buộc)
 *   `^ > v <` vị trí xuất phát và hướng nhìn của Robot (đúng một ô).
 * Luật: Robot bước vào ô trạm là THẮNG ngay (lệnh còn lại bỏ qua). Đâm chướng ngại / ra ngoài lưới là THUA ngay.
 * Chạy hết chương trình mà chưa tới trạm cũng là THUA.
 */

export type Huong = 0 | 1 | 2 | 3; // 0 lên · 1 phải · 2 xuống · 3 trái
export type Lenh = "tien" | "trai" | "phai";
/** Chương trình phẳng: mỗi phần tử là một lệnh hoặc một khối lặp (KHÔNG lồng nhau). */
export type Khoi = Lenh | { lap: number; than: readonly Lenh[] };
export type ChuongTrinh = readonly Khoi[];

export type ManChoi = {
  /** Số thứ tự hiển thị. */
  so: number;
  ten: string;
  /** Gợi ý một câu cho người chơi. */
  goiY: string;
  ban: readonly string[];
  /** Số khối tối đa; khối lặp tính 1 + số lệnh bên trong. */
  gioiHan: number;
  /** Màn có cho dùng khối lặp không. */
  choLap: boolean;
  /** Lời giải mẫu (test chạy qua engine thật). */
  mau: ChuongTrinh;
};

export const SO_LAN_LAP = [2, 3, 4, 5] as const;
export const THAN_LAP_TOI_DA = 4;

export type BanDo = {
  rong: number;
  cao: number;
  tuong: ReadonlySet<string>;
  pin: readonly string[];
  tram: string;
  batDau: { x: number; y: number; huong: Huong };
};

export type TrangThaiRobot = { x: number; y: number; huong: Huong; pin: number /* mặt nạ bit */ };

export const khoaO = (x: number, y: number) => `${x},${y}`;

const KY_TU_HUONG: Readonly<Record<string, Huong>> = { "^": 0, ">": 1, v: 2, "<": 3 };
const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;

export function docBanDo(ban: readonly string[]): BanDo {
  const cao = ban.length;
  const rong = ban[0]?.length ?? 0;
  if (!cao || !rong || ban.some((d) => d.length !== rong)) throw new Error("Bản đồ phải là hình chữ nhật không rỗng");
  const tuong = new Set<string>();
  const pin: string[] = [];
  const tram: string[] = [];
  const batDau: BanDo["batDau"][] = [];
  ban.forEach((dong, y) => {
    [...dong].forEach((c, x) => {
      if (c === "#") tuong.add(khoaO(x, y));
      else if (c === "P") pin.push(khoaO(x, y));
      else if (c === "T") tram.push(khoaO(x, y));
      else if (c in KY_TU_HUONG) batDau.push({ x, y, huong: KY_TU_HUONG[c]! });
      else if (c !== ".") throw new Error(`Ký tự lạ trong bản đồ: ${c}`);
    });
  });
  if (tram.length !== 1 || batDau.length !== 1) throw new Error("Bản đồ cần đúng một trạm và một Robot");
  return { rong, cao, tuong, pin, tram: tram[0]!, batDau: batDau[0]! };
}

export const trangThaiDau = (b: BanDo): TrangThaiRobot => ({ ...b.batDau, pin: 0 });

export type LyDoThua = "DAM_TUONG" | "RA_NGOAI" | "CHUA_TOI_TRAM" | "CHUONG_TRINH_TRONG" | "QUA_SO_KHOI" | "KHONG_CHO_LAP" | "LAP_KHONG_HOP_LE";

export type KetQuaBuoc = { tt: TrangThaiRobot; ket: "di" | "thang" | "DAM_TUONG" | "RA_NGOAI" };

/** MỘT lệnh nguyên thuỷ. Đây là chỗ duy nhất chứa luật di chuyển — trình chạy và bộ giải cùng dùng. */
export function buoc(b: BanDo, tt: TrangThaiRobot, lenh: Lenh): KetQuaBuoc {
  if (lenh === "trai") return { tt: { ...tt, huong: ((tt.huong + 3) % 4) as Huong }, ket: "di" };
  if (lenh === "phai") return { tt: { ...tt, huong: ((tt.huong + 1) % 4) as Huong }, ket: "di" };
  const x = tt.x + DX[tt.huong];
  const y = tt.y + DY[tt.huong];
  if (x < 0 || y < 0 || x >= b.rong || y >= b.cao) return { tt, ket: "RA_NGOAI" };
  const o = khoaO(x, y);
  if (b.tuong.has(o)) return { tt, ket: "DAM_TUONG" };
  const i = b.pin.indexOf(o);
  const moi = { x, y, huong: tt.huong, pin: i < 0 ? tt.pin : tt.pin | (1 << i) };
  return { tt: moi, ket: o === b.tram ? "thang" : "di" };
}

export const soKhoi = (ct: ChuongTrinh): number => ct.reduce<number>((n, k) => n + (typeof k === "string" ? 1 : 1 + k.than.length), 0);

/** Một lệnh đã trải phẳng, kèm vị trí của nó trong chương trình để giao diện tô sáng đúng khối. */
export type LenhTrai = { lenh: Lenh; khoi: number; trongLap: number | null; vong: number | null };

export function traiPhang(ct: ChuongTrinh): LenhTrai[] {
  const ra: LenhTrai[] = [];
  ct.forEach((k, khoi) => {
    if (typeof k === "string") ra.push({ lenh: k, khoi, trongLap: null, vong: null });
    else for (let v = 1; v <= k.lap; v++) k.than.forEach((lenh, trongLap) => ra.push({ lenh, khoi, trongLap, vong: v }));
  });
  return ra;
}

export type Buoc = LenhTrai & { tt: TrangThaiRobot };

export type KetQuaChay = {
  thang: boolean;
  lyDo: LyDoThua | null;
  /** Lời giải thích dễ hiểu (khi thua). */
  loiNhan: string;
  /** Từng bước đã thực thi (bước đâm tường giữ nguyên vị trí). */
  buoc: Buoc[];
  cuoi: TrangThaiRobot;
  pinNhat: number;
  tongPin: number;
};

const demBit = (n: number) => {
  let d = 0;
  for (let m = n; m; m &= m - 1) d++;
  return d;
};

const viTriLenh = (t: LenhTrai) =>
  t.trongLap === null ? `khối số ${t.khoi + 1}` : `khối lặp số ${t.khoi + 1} (lệnh thứ ${t.trongLap + 1}, vòng ${t.vong})`;

export const LOI_THEO_LY_DO: Readonly<Record<LyDoThua, string>> = {
  DAM_TUONG: "Robot đâm vào chướng ngại",
  RA_NGOAI: "Robot bước ra ngoài sân",
  CHUA_TOI_TRAM: "Chạy hết lệnh mà Robot chưa tới trạm",
  CHUONG_TRINH_TRONG: "Chưa có lệnh nào. Hãy xếp vài khối lệnh rồi bấm Chạy.",
  QUA_SO_KHOI: "Chương trình dài hơn số khối cho phép",
  KHONG_CHO_LAP: "Màn này chưa dùng khối lặp",
  LAP_KHONG_HOP_LE: "Khối lặp cần từ 1 đến 4 lệnh và lặp 2 đến 5 lần",
};

/** Chạy trọn chương trình trên một màn. Từ chối sớm chương trình sai luật của màn. */
export function chayChuongTrinh(man: ManChoi, ct: ChuongTrinh): KetQuaChay {
  const b = docBanDo(man.ban);
  const dau = trangThaiDau(b);
  const rong = (lyDo: LyDoThua): KetQuaChay => ({ thang: false, lyDo, loiNhan: LOI_THEO_LY_DO[lyDo], buoc: [], cuoi: dau, pinNhat: 0, tongPin: b.pin.length });
  if (ct.length === 0) return rong("CHUONG_TRINH_TRONG");
  for (const k of ct) {
    if (typeof k === "string") continue;
    if (!man.choLap) return rong("KHONG_CHO_LAP");
    if (!(SO_LAN_LAP as readonly number[]).includes(k.lap) || k.than.length < 1 || k.than.length > THAN_LAP_TOI_DA) return rong("LAP_KHONG_HOP_LE");
  }
  if (soKhoi(ct) > man.gioiHan) return rong("QUA_SO_KHOI");

  const daDi: Buoc[] = [];
  let tt = dau;
  for (const l of traiPhang(ct)) {
    const r = buoc(b, tt, l.lenh);
    tt = r.tt;
    daDi.push({ ...l, tt });
    if (r.ket === "thang") return { thang: true, lyDo: null, loiNhan: "", buoc: daDi, cuoi: tt, pinNhat: demBit(tt.pin), tongPin: b.pin.length };
    if (r.ket !== "di")
      return {
        thang: false,
        lyDo: r.ket,
        loiNhan: `${LOI_THEO_LY_DO[r.ket]} ở ${viTriLenh(l)}. Thử xem lại hướng Robot đang nhìn trước khối này.`,
        buoc: daDi,
        cuoi: tt,
        pinNhat: demBit(tt.pin),
        tongPin: b.pin.length,
      };
  }
  return {
    thang: false,
    lyDo: "CHUA_TOI_TRAM",
    loiNhan: `${LOI_THEO_LY_DO.CHUA_TOI_TRAM}. Đi tiếp từ chỗ Robot đang đứng: còn thiếu những lệnh nào?`,
    buoc: daDi,
    cuoi: tt,
    pinNhat: demBit(tt.pin),
    tongPin: b.pin.length,
  };
}
