/**
 * Phần BIÊN SOẠN của bộ quà «Thế giới riêng của con» — THUẦN (trình duyệt import được), KHÔNG lấy gì từ engine.
 *
 * Luật biên soạn: gợi ý cho NGƯỜI LỚN, trung tính, cụ thể, làm được; KHÔNG khẳng định điều gì về một đứa trẻ, không suy diễn năng lực,
 * không hứa kết quả. Các câu «Có thể con muốn nói» là GỢI Ý DIỄN GIẢI, không phải lời hay suy nghĩ thật của trẻ — mọi nơi hiển thị phải ghi rõ.
 * ⚠️ Chưa qua Ban Đào tạo / chuyên gia tâm lý–giáo dục duyệt.
 */
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";

export const CAU_RAO_CAM_NANG =
  "Đây là gợi ý diễn giải để ba mẹ thử một cách đáp lại. Đây KHÔNG phải lời nói hay suy nghĩ thật của con. Con có thể nghĩ khác hẳn: cách chắc nhất để biết là hỏi con.";

export const TINH_HUONG = [
  { id: "bai-kho", ten: "Khi gặp bài khó" },
  { id: "mac-loi", ten: "Khi mắc lỗi" },
  { id: "mat-tap-trung", ten: "Khi mất tập trung" },
  { id: "nhom-moi", ten: "Khi vào nhóm bạn mới" },
  { id: "tu-lam", ten: "Khi con muốn tự làm" },
  { id: "khich-le", ten: "Khi bố mẹ muốn khuyến khích" },
] as const;
export type MaTinhHuong = (typeof TINH_HUONG)[number]["id"];

export type OCamNang = {
  /** «Có thể con muốn nói…» — gợi ý diễn giải. */
  coThe: string;
  /** Một việc cụ thể ba mẹ thử làm. */
  thu: string;
  /** Một câu có thể nói. */
  noi: string;
};

export const CAM_NANG: Readonly<Record<MaNhom, Readonly<Record<MaTinhHuong, OCamNang>>>> = {
  D: {
    "bai-kho": {
      coThe: "Cho con thử cách của con trước, rồi mình xem cùng.",
      thu: "Để con thử một cách trong vài phút. Nếu chưa ra, cùng con xem bước nào đang kẹt thay vì làm hộ.",
      noi: "Con thử cách của con trước, kẹt ở bước nào thì mình xem chung bước đó.",
    },
    "mac-loi": {
      coThe: "Con muốn biết sửa thế nào hơn là nghe lại mình sai.",
      thu: "Nói về chỗ sai bằng một câu ngắn, rồi hỏi ngay con định sửa ra sao.",
      noi: "Chỗ này chưa được. Con định sửa thế nào?",
    },
    "mat-tap-trung": {
      coThe: "Việc này dài quá, con chưa thấy mình đi tới đâu.",
      thu: "Chia việc thành hai hoặc ba chặng ngắn, mỗi chặng xong thì con tự gạch.",
      noi: "Con chọn làm chặng nào trước? Xong thì tự gạch nhé.",
    },
    "nhom-moi": {
      coThe: "Con muốn có một phần việc để góp.",
      thu: "Trước khi đi, bàn một việc con có thể rủ bạn cùng làm, và nhắc hỏi bạn muốn chơi gì.",
      noi: "Con rủ bạn chơi trò con thích, rồi hỏi bạn muốn chơi kiểu nào nhé.",
    },
    "tu-lam": {
      coThe: "Cho con làm trọn việc này, đừng sửa giữa chừng.",
      thu: "Thống nhất trước ranh giới an toàn, rồi chỉ góp ý khi con làm xong hoặc khi con hỏi.",
      noi: "Việc này con tự quyết cách làm. Cần mẹ/bố thì gọi.",
    },
    "khich-le": {
      coThe: "Hãy nói điều con đã tự quyết và đã làm được.",
      thu: "Khen đúng một việc cụ thể con tự làm, không kèm chữ «nhưng».",
      noi: "Con tự nghĩ ra cách làm này và làm tới cùng, bố/mẹ thấy rồi.",
    },
  },
  I: {
    "bai-kho": {
      coThe: "Con muốn nói to ra để nghĩ.",
      thu: "Mời con đọc đề và kể lại bằng lời của mình, ba mẹ nghe tới hết rồi mới hỏi thêm.",
      noi: "Con kể cho bố/mẹ nghe bài này đang hỏi gì nào.",
    },
    "mac-loi": {
      coThe: "Đừng nói lỗi của con trước mặt người khác.",
      thu: "Góp ý riêng, tách việc chưa đúng khỏi chuyện con được yêu quý.",
      noi: "Chỗ này mình làm lại nhé. Chuyện này không làm bố/mẹ bớt thương con.",
    },
    "mat-tap-trung": {
      coThe: "Con đang có chuyện muốn kể.",
      thu: "Hẹn một mốc gần để con kể, cất chuyện đó vào một tờ giấy, rồi quay lại việc đang làm.",
      noi: "Chuyện này hay đấy, ghi một chữ ra đây, làm xong phần này con kể trọn nhé.",
    },
    "nhom-moi": {
      coThe: "Con muốn được chào đón.",
      thu: "Cùng con tập một câu mở lời và một câu hỏi về bạn, để con vừa kể vừa nghe.",
      noi: "Gặp bạn mới, con chào rồi hỏi bạn thích gì nhé.",
    },
    "tu-lam": {
      coThe: "Cho con làm, và để ý đến lúc con làm xong.",
      thu: "Cùng con ghi các bước ra giấy kèm hình vẽ; hẹn một lúc con khoe lại kết quả.",
      noi: "Con tự làm đi, xong thì giới thiệu cho cả nhà xem.",
    },
    "khich-le": {
      coThe: "Con muốn ba mẹ nhìn con và nghe con.",
      thu: "Đặt điện thoại xuống, nghe con kể, rồi khen một chi tiết cụ thể.",
      noi: "Bố/mẹ thích đoạn con nghĩ ra chuyện này, kể thêm đi.",
    },
  },
  S: {
    "bai-kho": {
      coThe: "Cho con thêm chút thời gian, đừng giục.",
      thu: "Ngồi cạnh, làm chung bước đầu tiên theo đúng thứ tự quen, rồi lùi ra.",
      noi: "Mình làm chậm bước đầu thôi. Con cần bao lâu cũng được trong buổi này.",
    },
    "mac-loi": {
      coThe: "Con muốn biết mọi chuyện vẫn ổn.",
      thu: "Giữ giọng bình thường, nói lỗi đó sửa được, rồi cùng làm lại một lần.",
      noi: "Sai thì mình làm lại, không sao cả. Con muốn làm lại ngay hay lát nữa?",
    },
    "mat-tap-trung": {
      coThe: "Có gì đó vừa đổi làm con khó vào việc.",
      thu: "Giữ giờ và chỗ ngồi quen; nếu phải đổi, báo trước và nói việc tiếp theo là gì.",
      noi: "Mình về chỗ quen, làm mười phút rồi nghỉ nhé.",
    },
    "nhom-moi": {
      coThe: "Cho con đứng xem một lúc đã.",
      thu: "Nói trước ở đó sẽ có ai, làm gì; đến sớm một chút; không ép con chào cả nhóm ngay.",
      noi: "Con cứ xem trước, khi nào muốn thì mình cùng lại chỗ một bạn.",
    },
    "tu-lam": {
      coThe: "Cho con làm theo nhịp của con.",
      thu: "Chỉ một lần cho rõ các bước, để sẵn đồ, rồi chờ mà không làm tiếp thay con.",
      noi: "Con làm từng bước thôi, bố/mẹ ở ngay đây nếu con cần.",
    },
    "khich-le": {
      coThe: "Hãy cho con biết việc con làm đều đặn có người thấy.",
      thu: "Gọi tên một việc con giữ đều trong tuần và nói nó giúp cả nhà thế nào.",
      noi: "Cả tuần con đều nhớ việc này, nhờ vậy nhà mình đỡ hẳn.",
    },
  },
  C: {
    "bai-kho": {
      coThe: "Con muốn hiểu yêu cầu cho rõ rồi mới làm.",
      thu: "Cùng gạch chân đề bài, nói rõ thế nào là xong, cho con xem một ví dụ.",
      noi: "Mình đọc kỹ xem bài cần gì. Chỗ nào chưa rõ thì mình đánh dấu.",
    },
    "mac-loi": {
      coThe: "Con muốn biết sai ở đâu và vì sao.",
      thu: "Cùng tìm đúng bước sai, sửa riêng bước đó, không bắt làm lại cả bài nếu không cần.",
      noi: "Phần trước đúng rồi. Mình xem riêng bước này sai vì đâu.",
    },
    "mat-tap-trung": {
      coThe: "Con đang vướng một chi tiết chưa chắc.",
      thu: "Hỏi con đang dừng ở đâu; thống nhất tạm bỏ qua chỗ đó, đánh dấu để quay lại.",
      noi: "Con đang mắc ở đâu? Mình đánh dấu lại, làm câu sau trước.",
    },
    "nhom-moi": {
      coThe: "Con muốn biết ở đó có luật gì.",
      thu: "Nói trước lịch, địa điểm, luật chơi; để con quan sát và hỏi người phụ trách.",
      noi: "Con muốn biết trước điều gì về buổi này?",
    },
    "tu-lam": {
      coThe: "Cho con biết tiêu chuẩn, phần còn lại để con tự soát.",
      thu: "Thống nhất trước «xong là thế nào» và thời gian, rồi để con tự kiểm theo danh sách.",
      noi: "Xong là khi đủ ba ý này. Con tự soát rồi báo bố/mẹ.",
    },
    "khich-le": {
      coThe: "Hãy khen đúng chỗ con đã làm kỹ.",
      thu: "Chỉ ra một chi tiết con đã để ý và nói vì sao nó có ích; khen cả lúc con chịu dừng ở mức đủ.",
      noi: "Con phát hiện ra chỗ này, nhờ vậy cả bài đúng hơn.",
    },
  },
};

export type ThuThach = {
  ten: string;
  tuoi: string;
  thoiLuong: string;
  vatLieu: string;
  cachLam: readonly string[];
  hoiSau: string;
  anToan: string;
};

/** 14 thử thách khám phá thế mạnh — để chơi cùng nhau, KHÔNG phải bài tập bắt buộc, không chấm điểm. */
export const THU_THACH: readonly ThuThach[] = [
  {
    ten: "Kỹ sư cầu giấy",
    tuoi: "6–12 tuổi",
    thoiLuong: "20 phút",
    vatLieu: "5 tờ giấy đã dùng một mặt, băng dính, vài quyển sách làm hai bờ, vài thìa nhựa để thử tải",
    cachLam: ["Đặt hai chồng sách cách nhau khoảng một gang tay rưỡi.", "Dùng giấy và băng dính làm cây cầu nối hai bờ.", "Đặt từng chiếc thìa lên, đếm xem cầu giữ được mấy chiếc rồi thử gấp giấy kiểu khác."],
    hoiSau: "Cách gấp nào giữ được nhiều hơn? Con đoán vì sao?",
    anToan: "Nếu cần cắt băng dính bằng kéo, người lớn cắt hoặc ngồi cạnh.",
  },
  {
    ten: "Người dẫn đường",
    tuoi: "5–12 tuổi",
    thoiLuong: "10 phút",
    vatLieu: "Vài chiếc gối làm chướng ngại, khoảng sàn trống",
    cachLam: ["Một người nhắm mắt đóng vai Robot, người kia ra lệnh: tiến, lùi, quay trái, quay phải, số bước.", "Dẫn Robot từ cửa đến đích mà không chạm gối.", "Đổi vai."],
    hoiSau: "Câu lệnh nào Robot hiểu ngay? Câu nào cần nói lại cho rõ?",
    anToan: "Dọn đồ sắc, cạnh bàn, bậc thềm ra khỏi lối đi; người lớn đi sát bên người nhắm mắt.",
  },
  {
    ten: "Phóng viên trong nhà",
    tuoi: "7–14 tuổi",
    thoiLuong: "15 phút",
    vatLieu: "Giấy, bút",
    cachLam: ["Con nghĩ ba câu hỏi để hỏi một người trong nhà về hồi họ còn nhỏ.", "Phỏng vấn và ghi lại vài chữ.", "Kể lại cho cả nhà nghe điều con thấy bất ngờ nhất."],
    hoiSau: "Câu hỏi nào làm người được hỏi kể nhiều nhất?",
    anToan: "Người được hỏi có quyền không trả lời; chỉ phỏng vấn người trong nhà.",
  },
  {
    ten: "Phân loại theo luật của mình",
    tuoi: "4–10 tuổi",
    thoiLuong: "15 phút",
    vatLieu: "Một rổ đồ vô hại trong nhà: tất, nắp nhựa to, thìa, khối đồ chơi",
    cachLam: ["Con tự đặt một luật để chia đồ thành các nhóm.", "Ba mẹ đoán luật đó là gì.", "Đổi luật khác với cùng rổ đồ; sau đó đổi vai."],
    hoiSau: "Có món nào khó xếp không? Con quyết định thế nào?",
    anToan: "Với trẻ dưới 6 tuổi, không dùng vật nhỏ có thể cho vào miệng (cúc, hạt, pin, nam châm).",
  },
  {
    ten: "Công thức do con đọc",
    tuoi: "6–12 tuổi",
    thoiLuong: "25 phút",
    vatLieu: "Bánh mì, trái cây mềm, phết bơ hoặc sữa chua, đĩa, thìa",
    cachLam: ["Cùng con ghi (hoặc vẽ) các bước làm một món ăn nguội.", "Con đọc từng bước, ba mẹ làm ĐÚNG y như lời đọc.", "Sửa lại công thức chỗ bị thiếu rồi cùng làm lại."],
    hoiSau: "Bước nào lúc đầu mình quên viết?",
    anToan: "Không dùng bếp, lửa, nước sôi; dao do người lớn dùng; kiểm tra dị ứng thức ăn trước khi làm.",
  },
  {
    ten: "Câu chuyện nối đuôi",
    tuoi: "4–12 tuổi",
    thoiLuong: "10 phút",
    vatLieu: "Không cần gì",
    cachLam: ["Một người mở đầu câu chuyện bằng một câu.", "Lần lượt mỗi người thêm một câu, phải nối với câu trước.", "Sau vài vòng, con chọn cách kết thúc."],
    hoiSau: "Con thích đoạn nào do người khác thêm vào?",
    anToan: "Chơi được khi ngồi trên xe cùng nhau, người đang lái xe không tham gia. Nếu đang đi bộ thì dừng chơi khi qua đường.",
  },
  {
    ten: "Tháp cao nhất",
    tuoi: "5–10 tuổi",
    thoiLuong: "15 phút",
    vatLieu: "Cốc giấy hoặc cốc nhựa, vài tấm bìa",
    cachLam: ["Đoán trước tháp cao được mấy tầng.", "Xây tháp bằng cốc và bìa.", "Đổ thì nhìn xem đổ từ đâu rồi xây lại theo cách khác."],
    hoiSau: "Lần xây lại, con đổi điều gì?",
    anToan: "Xây trên sàn, không đứng lên ghế để xếp cao hơn.",
  },
  {
    ten: "Bản đồ kho báu trong nhà",
    tuoi: "6–11 tuổi",
    thoiLuong: "25 phút",
    vatLieu: "Giấy, bút màu, một món đồ nhỏ làm kho báu (không nhỏ hơn nắm tay)",
    cachLam: ["Con vẽ bản đồ một khu trong nhà nhìn từ trên xuống.", "Giấu kho báu và đánh dấu trên bản đồ.", "Ba mẹ tìm theo bản đồ, chỗ nào đọc không hiểu thì con vẽ thêm."],
    hoiSau: "Vẽ thêm điều gì thì bản đồ dễ đọc hơn?",
    anToan: "Chỉ giấu trong tầm tay; không giấu gần ổ điện, bếp, ban công, nhà tắm.",
  },
  {
    ten: "Mầm đậu của nhà mình",
    tuoi: "5–12 tuổi",
    thoiLuong: "10 phút ngày đầu, 3 phút mỗi ngày trong một tuần",
    vatLieu: "Vài hạt đậu, bông hoặc khăn giấy ẩm, một cốc trong, giấy ghi",
    cachLam: ["Đặt hạt lên lớp bông ẩm trong cốc, để nơi sáng.", "Mỗi ngày con nhìn, vẽ lại một hình và thêm vài giọt nước nếu khô.", "Cuối tuần xếp các hình theo thứ tự và kể lại."],
    hoiSau: "Ngày nào thay đổi nhiều nhất? Con thấy gì trước tiên?",
    anToan: "Hạt đậu là vật nhỏ: không dùng với trẻ còn cho đồ vào miệng và cất xa em nhỏ; không ăn hạt, rửa tay sau khi chạm.",
  },
  {
    ten: "Trò chơi tự đặt luật",
    tuoi: "6–14 tuổi",
    thoiLuong: "25 phút",
    vatLieu: "Một quả bóng mềm hoặc đôi tất cuộn tròn, một cái rổ",
    cachLam: ["Con nghĩ ra một trò chơi với quả bóng và rổ, nói rõ cách ghi điểm.", "Chơi thử một ván.", "Cả nhà góp ý một luật cần sửa; con quyết định sửa hay giữ."],
    hoiSau: "Luật nào làm trò chơi công bằng hơn cho người nhỏ nhất?",
    anToan: "Chỉ dùng bóng mềm, chơi xa đồ dễ vỡ và cửa kính.",
  },
  {
    ten: "Một việc giúp nhà",
    tuoi: "5–12 tuổi",
    thoiLuong: "10–15 phút",
    vatLieu: "Tuỳ việc: khăn khô, rổ quần áo, bàn ăn",
    cachLam: ["Con chọn một việc nhà vừa sức: gấp khăn, chia đũa, tưới cây trong nhà.", "Con tự nghĩ thứ tự làm.", "Làm xong, con chỉ cho ba mẹ cách của mình."],
    hoiSau: "Lần sau con muốn đổi bước nào?",
    anToan: "Không giao việc có dao, bếp, điện, hoá chất tẩy rửa hoặc trèo cao.",
  },
  {
    ten: "Thám tử quan sát",
    tuoi: "5–11 tuổi",
    thoiLuong: "10 phút",
    vatLieu: "7–10 món đồ trên bàn, một tấm khăn",
    cachLam: ["Cả hai nhìn bàn đồ trong một phút.", "Phủ khăn, một người lấy bớt hoặc đổi chỗ một món.", "Người còn lại tìm ra điều gì đã đổi; đổi vai."],
    hoiSau: "Con dùng cách nào để nhớ?",
    anToan: "Chọn đồ không sắc, không vỡ; với trẻ nhỏ không dùng vật có thể nuốt.",
  },
  {
    ten: "Dạy lại cho cả nhà",
    tuoi: "7–14 tuổi",
    thoiLuong: "15 phút",
    vatLieu: "Thứ con muốn dạy (gấp giấy, một động tác, một trò chơi chữ)",
    cachLam: ["Con chọn một điều con biết mà người lớn chưa rành.", "Con nghĩ cách dạy trong ba bước.", "Người lớn làm học trò, hỏi lại khi chưa hiểu."],
    hoiSau: "Bước nào học trò thấy khó nhất? Con giải thích lại ra sao?",
    anToan: "Nội dung dạy không dùng dụng cụ sắc, lửa hay động tác nhào lộn.",
  },
  {
    ten: "Đi dạo tìm hình",
    tuoi: "4–10 tuổi",
    thoiLuong: "20 phút",
    vatLieu: "Giấy ghi sẵn vài hình: tròn, vuông, tam giác, đường sọc",
    cachLam: ["Đi trong nhà, sân hoặc quanh khu phố cùng người lớn.", "Tìm và đánh dấu đồ vật có hình trên giấy.", "Về nhà, con chọn một hình thấy nhiều nhất và vẽ lại."],
    hoiSau: "Chỗ nào có nhiều hình lạ nhất?",
    anToan: "Ra ngoài phải có người lớn đi cùng; không vừa đi vừa nhìn giấy khi qua đường; không nhặt vật lạ.",
  },
];

/** Thông điệp trên thẻ sưu tầm — lời mời tích cực, KHÔNG phải nhận định về đứa trẻ. */
export const THONG_DIEP_THE: Readonly<Record<MaNhom, string>> = {
  D: "Dám thử bước đầu tiên!",
  I: "Một lời chào mở ra bạn mới!",
  S: "Đi đều từng bước, rồi sẽ tới!",
  C: "Nhìn kỹ thêm một chút, hiểu thêm nhiều!",
};

/** Màu nền thẻ / hình nền theo nhóm (đủ tương phản với chữ ghi trên nó). */
export const MAU_NHOM: Readonly<Record<MaNhom, { nen: string; nhan: string; chu: string }>> = {
  D: { nen: "#fff1e4", nhan: "#c2410c", chu: "#241133" },
  I: { nen: "#fff6d6", nhan: "#8a5a00", chu: "#241133" },
  S: { nen: "#e7f6ee", nhan: "#15803d", chu: "#142a1f" },
  C: { nen: "#f3e8ff", nhan: "#6b21a8", chu: "#241133" },
};
