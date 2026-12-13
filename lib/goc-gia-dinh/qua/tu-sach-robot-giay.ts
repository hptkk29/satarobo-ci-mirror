/**
 * Quà C «Robot giấy tự lắp» — hình học THUẦN, đơn vị mi-li-mét. Mỗi khối hộp w × h × d là một «lưới gấp» chữ thập:
 * dải ngang trái–trước–phải–sau, nắp trên và đáy dính vào mặt trước; 7 tai dán cho 7 cạnh không dính liền.
 * `tu-sach-robot-giay.test.ts` GẤP THỬ lưới trong không gian ba chiều để chắc hộp khép kín và vừa khổ A4.
 */
export type Diem = readonly [number, number];
export type TenMat = "trai" | "truoc" | "phai" | "sau" | "tren" | "duoi";
export type Mat = { ten: TenMat; x: number; y: number; rong: number; cao: number };
export type Doan = readonly [Diem, Diem];
export type Tai = { cuaMat: TenMat; /** cạnh của mặt mà tai mọc ra */ goc: Doan; /** bốn đỉnh hình thang */ da: readonly [Diem, Diem, Diem, Diem]; so: number };
export type LuoiHop = { rong: number; cao: number; sau: number; tai: number; khung: { rong: number; cao: number }; mat: readonly Mat[]; netGap: readonly Doan[]; netCat: readonly Doan[]; cacTai: readonly Tai[] };

/** Màu lấy theo Robot Sata Robo chính thức (`public/portal/sticker/chao.webp`). */
export const MAU_ROBOT = { than: "#5fd9dc", cam: "#fb8a35", tim: "#4c2f91", man: "#0c2454", mat: "#5ef0ff" } as const;
/** Mọi mảng màu lùi vào ít nhất chừng này (mm) so với đường cắt / gấp ⇒ in đen trắng vẫn thấy rõ đường. */
export const LE_MAU = 1.5;

/** Vùng in được của A4 với lề 12 mm. */
export const VUNG_IN_A4 = { rong: 186, cao: 273 } as const;

export function lapHop(w: number, h: number, d: number, t = 8): LuoiHop {
  // dịch cả lưới một đoạn t theo chiều dọc để tai trên cùng không ra số âm
  const y0 = t;
  const yDai = y0 + d;
  const yDuoi = yDai + h;
  const m = (ten: TenMat, x: number, y: number, rong: number, cao: number): Mat => ({ ten, x, y, rong, cao });
  const mat: Mat[] = [
    m("trai", 0, yDai, d, h),
    m("truoc", d, yDai, w, h),
    m("phai", d + w, yDai, d, h),
    m("sau", 2 * d + w, yDai, w, h),
    m("tren", d, y0, w, d),
    m("duoi", d, yDuoi, w, d),
  ];
  const netGap: Doan[] = [
    [[d, yDai], [d, yDuoi]],
    [[d + w, yDai], [d + w, yDuoi]],
    [[2 * d + w, yDai], [2 * d + w, yDuoi]],
    [[d, yDai], [d + w, yDai]],
    [[d, yDuoi], [d + w, yDuoi]],
  ];
  /** Tai mọc từ cạnh `goc` ra phía `huong` (vectơ đơn vị). Hai đầu vát để không vướng nhau khi gấp. */
  const taiTu = (cuaMat: TenMat, goc: Doan, huong: Diem, so: number): Tai => {
    const [a, b] = goc;
    const dai = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const vat = Math.min(t * 0.7, dai / 4);
    const u: Diem = [(b[0] - a[0]) / dai, (b[1] - a[1]) / dai];
    const p = (g: Diem, doc: number): Diem => [g[0] + u[0] * doc + huong[0] * t, g[1] + u[1] * doc + huong[1] * t];
    return { cuaMat, goc, da: [a, p(a, vat), p(b, -vat), b], so };
  };
  const xSau = 2 * d + 2 * w;
  const cacTai: Tai[] = [
    taiTu("sau", [[xSau, yDai], [xSau, yDuoi]], [1, 0], 1),
    taiTu("tren", [[d, y0], [d, yDai]], [-1, 0], 2),
    taiTu("tren", [[d + w, y0], [d + w, yDai]], [1, 0], 3),
    taiTu("tren", [[d, y0], [d + w, y0]], [0, -1], 4),
    taiTu("duoi", [[d, yDuoi], [d, yDuoi + d]], [-1, 0], 5),
    taiTu("duoi", [[d + w, yDuoi], [d + w, yDuoi + d]], [1, 0], 6),
    taiTu("duoi", [[d, yDuoi + d], [d + w, yDuoi + d]], [0, 1], 7),
  ];
  // Đường cắt = các cạnh ngoài không có tai + ba cạnh ngoài của mỗi tai.
  const netCat: Doan[] = [
    [[0, yDai], [d, yDai]],
    [[0, yDai], [0, yDuoi]],
    [[0, yDuoi], [d, yDuoi]],
    [[d + w, yDai], [2 * d + w, yDai]],
    [[2 * d + w, yDai], [xSau, yDai]],
    [[d + w, yDuoi], [2 * d + w, yDuoi]],
    [[2 * d + w, yDuoi], [xSau, yDuoi]],
    ...cacTai.flatMap((x): Doan[] => [[x.da[0], x.da[1]], [x.da[1], x.da[2]], [x.da[2], x.da[3]]]),
  ];
  return { rong: w, cao: h, sau: d, tai: t, khung: { rong: xSau + t, cao: 2 * d + h + 2 * t }, mat, netGap, netCat, cacTai };
}

export type ManhGhep = { ten: string; soManh: number; rong: number; cao: number; gapDoi: boolean };

export const ROBOT_GIAY = {
  than: lapHop(50, 60, 35),
  dau: lapHop(46, 40, 38),
  /** Mảnh phẳng: gấp đôi theo đường giữa rồi dán hai nửa vào nhau cho cứng. */
  manh: [
    { ten: "Tay", soManh: 2, rong: 30, cao: 62, gapDoi: true },
    { ten: "Chân", soManh: 2, rong: 40, cao: 48, gapDoi: true },
    { ten: "Ăng-ten", soManh: 2, rong: 24, cao: 40, gapDoi: true },
  ] satisfies ManhGhep[],
} as const;

export const BUOC_LAP: readonly string[] = [
  "In màu thì cắt luôn được. In đen trắng thì con tô màu trước khi cắt, theo hình mẫu ở trang này.",
  "Cắt theo đường LIỀN. Không cắt vào đường nét đứt và đừng cắt rời các tai dán có đánh số.",
  "Miết theo mọi đường NÉT ĐỨT: đặt thước dọc đường, gấp cho nếp thẳng. Mọi nếp đều gấp ra sau, mặt in quay ra ngoài.",
  "Làm khối THÂN: dán tai 1 vào mép trong của mặt bên còn trống để thành ống bốn mặt.",
  "Đóng đáy trước: gấp đáy vào, dán tai 5, 6, 7 vào mặt trong của ba mặt bên. Sau đó đóng nắp trên y như vậy bằng tai 2, 3, 4.",
  "Làm khối ĐẦU y như khối thân.",
  "Gấp đôi từng mảnh tay, chân, ăng-ten theo đường nét đứt rồi dán hai nửa vào nhau cho cứng.",
  "Dán đáy đầu lên nắp thân, cho mặt có mắt quay cùng phía với bảng ngực. Tay: bôi hồ 1,5 cm ở đầu màu cam của mỗi tay, dán lên vòng tròn cam ở hai mặt bên của thân để tay buông xuống.",
  "Chân: Robot ở tư thế NGỒI. Bôi hồ 1,5 cm ở đầu màu tím của mỗi chân, dán phẳng vào mặt dưới đáy thân, bàn chân cam chìa ra phía trước.",
  "Ăng-ten: bôi hồ vào phần ghi chữ «dán» (1 cm cuối) rồi dán phẳng lên hai mặt bên của đầu, ngay trên vòng tròn cam, cho đầu tròn chĩa lên. Chờ hồ khô rồi mới cầm chơi.",
];

export const AN_TOAN_ROBOT_GIAY =
  "Người lớn cùng làm khi con dùng kéo (dùng kéo đầu tròn). Không để mảnh giấy vụn gần em bé dưới 3 tuổi.";

export const VAT_LIEU_ROBOT_GIAY: readonly string[] = ["3 tờ in: trang 2, 3 và 4 (giấy dày 160 g/m² thì Robot chắc hơn; giấy thường vẫn làm được)", "Kéo đầu tròn", "Hồ khô hoặc băng dính hai mặt", "Thước kẻ", "Bút màu"];
