// lib/email/mau-goc-gia-dinh/kq-disc-gia.ts — KẾT QUẢ DISC GIẢ CỐ ĐỊNH, CHỈ cho trang xem trước email (FA). DỮ LIỆU GIẢ: điểm bịa, chữ viết tay ngắn để Owner duyệt BỐ CỤC.
// Không gọi engine (lưới [ENG-P09]) và KHÔNG phải lời diễn giải chính thức — thư thật lấy chữ từ `dungKetQuaCongKhaiTuBai` (engine). Không có trong đường gửi thật.
import type { KetQuaCongKhai, KetQuaMotNguoi, LopNhom, MaNhom, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";

const NHOM: NhomHienThi[] = [
  { ma: "D", ten: "Chủ động", nhanVat: "Rô Xung Phong", motDong: "Quyết nhanh, nói thẳng, thích tự làm" },
  { ma: "I", ten: "Ảnh hưởng", nhanVat: "Rô Kể Chuyện", motDong: "Kết nối nhanh, thích kể và được nghe" },
  { ma: "S", ten: "Ổn định", nhanVat: "Rô Giữ Nhịp", motDong: "Kiên nhẫn, giữ nếp, cần được báo trước" },
  { ma: "C", ten: "Cẩn trọng", nhanVat: "Rô Tỉ Mỉ", motDong: "Cần lý do rõ, soát kỹ, ngại làm qua loa" },
];
const nhom = (ma: MaNhom): NhomHienThi => NHOM.find((n) => n.ma === ma)!;

function bonNhom(diem: Record<MaNhom, number>): LopNhom[] {
  const hang = (Object.keys(diem) as MaNhom[]).sort((a, b) => diem[b] - diem[a]);
  return (["D", "I", "S", "C"] as const).map((ma) => ({
    ma,
    diem: diem[ma],
    viTri: hang[0] === ma ? "noiNhat" : hang[3] === ma ? "nheNhat" : "giua",
    bieuHien: "(dữ liệu giả)",
    than: "(dữ liệu giả)",
  }));
}

const phPhuongAn: KetQuaMotNguoi = ((): KetQuaMotNguoi => {
  const diem = { D: 72, I: 58, S: 34, C: 41 };
  return {
    ok: true,
    vai: "PH",
    diem,
    loai: "don",
    noiBat: [nhom("D")],
    canhBao: [],
    cauRao: "Kết quả chỉ mô tả xu hướng trong lượt làm này.",
    trongNhuTheNao: "Ba/mẹ thường quyết nhanh, nói thẳng và thích chủ động xử lý việc của gia đình.",
    diemManh: "Khi cần chốt một việc, ba/mẹ giúp cả nhà có hướng đi rõ ràng.",
    choCanDeY: "Khi vội, nhịp nhanh của ba/mẹ có thể khiến con chưa kịp nói hết ý.",
    cauHoiToiNay: ["Hôm nay con thích nhất điều gì?", "Có điều gì con muốn ba/mẹ nghe kỹ hơn không?"],
    bonNhom: bonNhom(diem),
    tuMinh: { khiCangThang: "Hít một hơi dài và hỏi con một câu trước khi quyết định.", tapThem: "Dành 5 phút mỗi tối chỉ để nghe con kể, không góp ý.", motViecToiNay: "Tối nay hỏi con: «Điều gì làm con vui nhất hôm nay?»" },
    phanLoai: { loai: "DAY_DU", tang: "NOI_BAT", goiY: [] },
  };
})();

const conPhuongAn: KetQuaMotNguoi = ((): KetQuaMotNguoi => {
  const diem = { D: 68, I: 74, S: 30, C: 36 };
  return {
    ok: true,
    vai: "HS",
    diem,
    loai: "pha",
    noiBat: [nhom("I"), nhom("D")],
    canhBao: [],
    cauRao: "Kết quả chỉ mô tả xu hướng trong lượt làm này.",
    pha: { tieuDe: "Rô Kể Chuyện pha Rô Xung Phong", than: "Con vừa thích kết nối, kể chuyện, vừa thích tự quyết cách chơi." },
    trongNhuTheNao: "Con thường kết bạn nhanh, thích kể và hay đề xuất cách chơi mới.",
    diemManh: "Khi được giao việc có người cùng làm, con rất hào hứng và kéo cả nhóm theo.",
    choCanDeY: "Khi bị ngắt lời hoặc bị chê trước mặt bạn, con có thể phản ứng mạnh.",
    cauHoiToiNay: ["Hôm nay con kể được chuyện gì thú vị?", "Con muốn thử trò gì mới cùng ba/mẹ?"],
    bonNhom: bonNhom(diem),
    loiKhuyen: {
      noiTheNao: "Nói ngắn gọn, vui, cho con quyền chọn giữa hai cách làm.",
      cauNenNoi: ["Con kể ba/mẹ nghe với nào.", "Con muốn thử cách nào trước?"],
      cauNenTranh: ["Đừng nói nữa, nhanh lên!", "Sao con lúc nào cũng ồn ào?"],
      khiCangThang: "Cho con vài phút kể ra cảm xúc rồi mới bàn cách giải quyết.",
      boMeChinh: "Lắng nghe trước, góp ý sau.",
      kyNangThem: "Tập lắng nghe bạn nói hết câu.",
      cungHocTheNao: "Chọn một dự án nhỏ để con dẫn dắt, ba/mẹ làm trợ lý.",
      motViecToiNay: "Tối nay để con chọn một trò chơi cả nhà cùng chơi 15 phút.",
    },
    phanLoai: { loai: "DAY_DU", tang: "KET_HOP", goiY: [] },
  };
})();

/** Báo cáo ĐẦY ĐỦ (điểm + Robot + gợi ý). */
export const KQ_DISC_GIA_DAY_DU: KetQuaCongKhai = {
  nhom: NHOM,
  phuHuynh: phPhuongAn,
  hocSinh: conPhuongAn,
  ghepDoi: {
    moTa: "Ba/mẹ và con có nhịp khá gần nhau ở xu hướng chủ động, và khác nhau ở cách kết nối.",
    choVenh: [{ ma: "I", ten: "Ảnh hưởng", choBoMe: "Con cần nhiều không gian để kể và được nghe hơn ba/mẹ nghĩ.", thoaThuan: "Cùng hẹn một khung giờ kể chuyện cố định mỗi tối." }],
    ratGiongNhau: null,
  },
};

const gioiHan = (vai: "PH" | "HS"): KetQuaMotNguoi => ({
  ok: false,
  vai,
  lyDo: "TRA_LOI_PHANG",
  thongBao: "Báo cáo giới hạn (dữ liệu giả).",
  phanLoai: { loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", goiY: ["TRO_CHUYEN_1", "TRO_CHUYEN_2", "TRO_CHUYEN_3"] },
  gioiHan: {
    tieuDe: "Báo cáo giới hạn: câu trả lời chưa đủ khác biệt",
    lyDo: "Hầu hết câu trả lời nằm ở cùng một mức nên Sata Robo không thể chọn ra xu hướng nổi bật đáng tin.",
    luuY: "Vì vậy chúng tôi không chấm điểm và không gán Robot cho lượt làm này. Bạn có thể làm lại bất cứ lúc nào.",
    goiY: [
      { id: "TRO_CHUYEN_1", noiDung: "Hôm nay điều gì làm con thấy vui nhất?" },
      { id: "TRO_CHUYEN_2", noiDung: "Có lúc nào con muốn ba/mẹ lắng nghe nhiều hơn không?" },
      { id: "TRO_CHUYEN_3", noiDung: "Cả nhà mình muốn cùng làm điều gì vào cuối tuần?" },
    ],
  },
});

/** Báo cáo GIỚI HẠN (độ phân hoá thấp ở cả hai bài): không điểm, không Robot. */
export const KQ_DISC_GIA_GIOI_HAN: KetQuaCongKhai = { nhom: NHOM, phuHuynh: gioiHan("PH"), hocSinh: gioiHan("HS"), ghepDoi: null };
