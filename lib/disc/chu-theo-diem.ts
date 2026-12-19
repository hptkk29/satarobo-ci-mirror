/**
 * CHỮ ĐI THEO ĐIỂM (QA 30/11/2026, lát 7 và lát 9). Engine chọn đoạn văn theo THỨ HẠNG (hạng 2–3 vẫn nhận câu khẳng định thế mạnh dù
 * 0/100; trục xếp cuối bị tả «nhẹ» dù 90/100; bằng điểm vẫn viết «dẫn đường / đi kèm»), nên ĐIỂM quyết ở lớp trình bày — chỉ BỚT chữ
 * engine, không viết thêm nhận định nào về người (chữ viết thêm chỉ là sự thật về điểm). Không đổi engine, cách chấm hay câu hỏi.
 * MỌI quyết định bày / giữ nằm Ở ĐÂY: màn kết quả web, tệp hồ sơ và trang mở quà chỉ đọc, không tự xét điểm. An toàn cho client.
 */
import type { GhepDoi, KetQuaCongKhai, KetQuaMotNguoi, LoiKhuyenNguoiLon, LopNhom, MaNhom, NhomHienThi } from "./ket-qua-cong-khai/kieu";

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;

/** Giữa thang 0–100 = đúng mức một lượt chọn «mức giữa» ở mọi câu. Không phải ngưỡng tâm lý: dưới đó, câu trả lời nghiêng về phía không. */
export const GIUA_THANG = 50;

/** Một xu hướng được bày đoạn engine viết cho nó CHỈ KHI từ giữa thang trở lên VÀ cao hơn điểm thấp nhất của lượt (đúng `CHI_GHI_DIEM_MAN`). */
export function theCoNhanDinh(diem: Readonly<Record<MaNhom, number>>, ma: MaNhom): boolean {
  return diem[ma] >= GIUA_THANG && diem[ma] > Math.min(...Object.values(diem));
}

/** Các đoạn của một xu hướng được bày; rỗng = chỉ ghi điểm. */
export const doanCuaXuHuong = (diem: Duoc["diem"], l: LopNhom): string[] =>
  theCoNhanDinh(diem, l.ma) ? [l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])] : [];

export const CHI_GHI_DIEM_MAN =
  "Xu hướng chỉ ghi điểm là xu hướng có điểm dưới giữa thang, hoặc bằng điểm thấp nhất của lượt làm này: Sata Robo không viết thế mạnh hay chỗ cần để ý cho xu hướng đó.";

export const NOI_BAT_DUOI_GIUA_THANG =
  "Ở lượt làm này, xu hướng đứng đầu vẫn có điểm dưới giữa thang, nên Sata Robo chỉ ghi điểm và không viết thế mạnh hay chỗ cần để ý.";

export const MOT_NUA_CAP_DUOI_GIUA_THANG =
  "Ở lượt làm này, một trong hai xu hướng đứng đầu có điểm dưới giữa thang, nên Sata Robo không viết đoạn chung cho cặp này.";

export const KHONG_TACH_DUOC_CAP =
  "Ở lượt làm này, không tách được riêng hai xu hướng đứng đầu vì còn xu hướng khác bằng điểm, nên Sata Robo không viết đoạn chung cho một cặp.";

const lietKe = (ds: readonly string[]): string => (ds.length > 1 ? `${ds.slice(0, -1).join(", ")} và ${ds.at(-1)}` : (ds[0] ?? ""));

export type CachDoc = {
  /** Điểm cao nhất vẫn dưới giữa thang: không bày BẤT CỨ chữ nào chọn theo xu hướng, không gán Robot. */
  duoiGiua: boolean;
  /** Hai xu hướng trở lên cùng điểm cao nhất (không kể phổ đều và dưới giữa thang). */
  dongDinh: boolean;
  /** Xu hướng được nêu ở dòng đầu / bìa. Rỗng = không gán Robot nào. */
  neuTen: readonly NhomHienThi[];
  tieuDe: string;
  /** Đoạn «pha» của engine (có thứ tự trước/sau): `null` khi đồng đỉnh hoặc không viết phần một. */
  pha: NonNullable<Duoc["pha"]> | null;
  /** «Thường trông / thế mạnh / chỗ cần để ý», tình huống và ba câu hỏi — chữ engine chọn theo KIỂU. */
  vietPhanMot: boolean;
  /** Câu sự thật đứng thay khi không viết phần một. */
  cauThay: string | null;
  /** `null` ⇒ không có mục «Chỗ cần để ý» (đoạn phổ đều của engine nói về «trẻ đang lớn» — không đưa cho người lớn). */
  choCanDeY: string | null;
  /** Lời khuyên engine viết cho xu hướng đứng đầu bảng. */
  loiKhuyen: LoiKhuyenNguoiLon | null;
  tuMinh: NonNullable<Duoc["tuMinh"]> | null;
  /** Xu hướng mà lời khuyên được viết cho. */
  vietCho: NhomHienThi | null;
  /** Đồng đỉnh: phải nói rõ lời khuyên viết cho MỘT trong các xu hướng cùng điểm. */
  ghiChuDongDinh: string | null;
  cauHoi: readonly string[];
};

export function docTheoDiem(k: Duoc, nhom: readonly NhomHienThi[]): CachDoc {
  const diem = k.diem;
  const dinh = Math.max(...Object.values(diem));
  const duoiGiua = dinh < GIUA_THANG;
  const deu = k.loai === "deu";
  const cungDinh = nhom.filter((n) => diem[n.ma] === dinh);
  const dongDinh = !deu && !duoiGiua && cungDinh.length > 1;
  // Cặp pha là TUỲ Ý khi còn xu hướng ngoài cặp bằng điểm với xu hướng thứ hai của cặp: engine chọn theo thứ tự D-I-S-C.
  const thuHai = k.loai === "pha" ? k.noiBat[1]!.ma : null;
  const capTuyY = thuHai !== null && nhom.some((n) => !k.noiBat.some((m) => m.ma === n.ma) && diem[n.ma] === diem[thuHai]);
  const noiBatDu = k.noiBat.every((n) => diem[n.ma] >= GIUA_THANG);
  const vietPhanMot = !duoiGiua && !capTuyY && noiBatDu;
  const cauThay = vietPhanMot ? null : duoiGiua ? NOI_BAT_DUOI_GIUA_THANG : !noiBatDu ? MOT_NUA_CAP_DUOI_GIUA_THANG : KHONG_TACH_DUOC_CAP;

  const neuTen = duoiGiua || deu ? [] : dongDinh ? cungDinh : capTuyY ? [k.noiBat[0]!] : k.noiBat.filter((n) => diem[n.ma] >= GIUA_THANG);
  const tieuDe = duoiGiua
    ? `Chưa xu hướng nào tới giữa thang (cao nhất ${dinh}/100)`
    : deu
      ? "Bốn xu hướng khá cân bằng"
      : dongDinh
        ? `${lietKe(cungDinh.map((n) => n.ten))} bằng điểm nhau, cùng cao nhất (${dinh}/100)`
        : k.loai === "pha" && vietPhanMot && k.pha
          ? k.pha.tieuDe
          : `Xu hướng nổi bật: ${neuTen[0]!.ten}`;

  const loiKhuyen = duoiGiua ? null : (k.loiKhuyen ?? null);
  const tuMinh = duoiGiua ? null : (k.tuMinh ?? null);
  const vietCho = loiKhuyen || tuMinh ? k.noiBat[0]! : null;
  return {
    duoiGiua,
    dongDinh,
    neuTen,
    tieuDe,
    pha: vietPhanMot && !dongDinh ? (k.pha ?? null) : null,
    vietPhanMot,
    cauThay,
    choCanDeY: vietPhanMot && !(deu && k.vai === "PH") ? k.choCanDeY : null,
    loiKhuyen,
    tuMinh,
    vietCho,
    ghiChuDongDinh: dongDinh && vietCho ? `Phần gợi ý này viết cho xu hướng ${vietCho.ten}, một trong các xu hướng cùng điểm cao nhất.` : null,
    cauHoi: vietPhanMot ? k.cauHoiToiNay : [],
  };
}

/**
 * «Chỗ khác nhịp» là câu engine nói về HÀNH VI của cả hai người. Chỉ bày khi cả hai bài đều có xu hướng tới giữa thang; từng chỗ vênh chỉ
 * bày khi bên cao hơn tới giữa thang ở chính xu hướng đó. Engine có chỗ vênh mà không chỗ nào qua ⇒ bỏ cả mục (không đổi sang câu «rất
 * giống nhau» — sẽ thành nói sai).
 */
export function ghepDoiTheoDiem(kq: KetQuaCongKhai): GhepDoi | null {
  const { ghepDoi: g, phuHuynh: ph, hocSinh: con } = kq;
  if (!g || !ph.ok || !con.ok) return null;
  if ([ph, con].some((k) => Math.max(...Object.values(k.diem)) < GIUA_THANG)) return null;
  const choVenh = g.choVenh.filter((v) => Math.max(ph.diem[v.ma], con.diem[v.ma]) >= GIUA_THANG);
  if (g.choVenh.length > 0 && choVenh.length === 0) return null;
  return { ...g, choVenh };
}
