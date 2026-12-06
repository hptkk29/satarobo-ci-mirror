/**
 * Quà D «Lập trình không cần máy tính»: bài làm trên giấy. Đề được dựng từ CHÍNH dữ liệu mà `tu-sach-khong-may.test.ts` giải:
 * bài lưới chạy bằng engine trò chơi (BFS / chạy lời giải / thử mọi cách sửa một lệnh), bài còn lại được vét cạn hoặc tính lại.
 */
import type { ChuongTrinh, Lenh } from "../tro-choi/engine";

const T: Lenh = "tien";
const L: Lenh = "trai";
const P: Lenh = "phai";

export const TEN_LENH_GIAY: Readonly<Record<Lenh, string>> = { tien: "Tiến", trai: "Quay trái", phai: "Quay phải" };
export const vietChuongTrinh = (ct: ChuongTrinh): string =>
  ct.map((k) => (typeof k === "string" ? TEN_LENH_GIAY[k] : `Lặp ${k.lap} lần (${k.than.map((l) => TEN_LENH_GIAY[l]).join(", ")})`)).join(" → ");

export type BaiKhongMay =
  | { id: string; kieu: "sap-xep"; ten: string; kyNang: string; de: string; buoc: readonly { ma: string; chu: string }[]; truocSau: readonly (readonly [string, string])[]; dapAn: string; giaiThich: string }
  | { id: string; kieu: "tim-duong"; ten: string; kyNang: string; de: string; ban: readonly string[]; mau: ChuongTrinh; giaiThich: string }
  | { id: string; kieu: "doan-dich"; ten: string; kyNang: string; de: string; ban: readonly string[]; ct: ChuongTrinh; /** [cột, hàng] tính từ 1, từ trái sang và từ trên xuống. */ dapAn: readonly [number, number]; giaiThich: string }
  | { id: string; kieu: "go-loi"; ten: string; kyNang: string; de: string; ban: readonly string[]; saiCt: readonly Lenh[]; /** vị trí lệnh sai, tính từ 1 */ viTriSai: number; sua: Lenh; giaiThich: string }
  | { id: string; kieu: "rut-gon"; ten: string; kyNang: string; de: string; ban: readonly string[]; dai: readonly Lenh[]; gon: ChuongTrinh; giaiThich: string }
  | { id: string; kieu: "may-phan-loai"; ten: string; kyNang: string; de: string; so: readonly number[]; dapAn: Readonly<Record<"A" | "B" | "C", readonly number[]>>; giaiThich: string }
  | { id: string; kieu: "doi-cho"; ten: string; kyNang: string; de: string; day: readonly number[]; dapAn: number; giaiThich: string }
  | { id: string; kieu: "doan-so"; ten: string; kyNang: string; de: string; tu: number; den: number; dapAn: number; giaiThich: string };

export const BAI_KHONG_MAY: readonly BaiKhongMay[] = [
  {
    id: "banh-mi",
    kieu: "sap-xep",
    ten: "Xếp đúng thứ tự",
    kyNang: "Trình tự",
    de: "Làm bánh mì kẹp trứng chín sẵn. Các bước đang lộn xộn. Con ghi lại chữ cái theo đúng thứ tự.",
    buoc: [
      { ma: "A", chu: "Đặt trứng vào trong bánh" },
      { ma: "B", chu: "Rửa tay" },
      { ma: "C", chu: "Ăn bánh" },
      { ma: "D", chu: "Mở đôi ổ bánh" },
      { ma: "E", chu: "Gập bánh lại" },
      { ma: "F", chu: "Lấy ổ bánh ra đĩa" },
    ],
    truocSau: [["B", "F"], ["F", "D"], ["D", "A"], ["A", "E"], ["E", "C"]],
    dapAn: "B F D A E C",
    giaiThich: "Mỗi bước cần bước trước làm xong: chưa mở bánh thì không đặt trứng vào được. Máy tính cũng làm đúng theo thứ tự con viết, không tự đoán.",
  },
  {
    id: "ve-tram",
    kieu: "tim-duong",
    ten: "Dẫn Robot về trạm",
    kyNang: "Điều hướng",
    de: "Viết các lệnh Tiến, Quay trái, Quay phải để Robot tới trạm ⚡, không đi vào ô sọc. Đi thử bằng ngón tay trước.",
    ban: ["..#T", ".##.", "....", "^##."],
    mau: [T, P, T, T, T, L, T, T],
    giaiThich: "Còn cách khác cũng đúng. Cứ chạy thử từng lệnh trên hình: nếu Robot tới trạm mà không đụng ô sọc là được.",
  },
  {
    id: "doan-o",
    kieu: "doan-dich",
    ten: "Robot dừng ở đâu?",
    kyNang: "Đọc chương trình",
    de: "Không chạy máy, con đọc chương trình rồi khoanh ô Robot dừng lại.",
    ban: [".....", ".....", ".....", ">....", "....T"],
    ct: [T, T, L, T, T, P, T],
    dapAn: [4, 2],
    giaiThich: "Đi hai ô sang phải, quay lên trên, đi hai ô, quay sang phải, đi thêm một ô: cột 4 (đếm từ trái), hàng 2 (đếm từ trên).",
  },
  {
    id: "vong-lap",
    kieu: "doan-dich",
    ten: "Đọc khối lặp",
    kyNang: "Quy luật",
    de: "Chương trình có khối lặp: làm cả cụm trong ngoặc đủ số lần. Robot dừng ở ô nào?",
    ban: ["....T", ".....", ".....", ".....", ">...."],
    ct: [{ lap: 3, than: [T, L, T, P] }],
    dapAn: [4, 2],
    giaiThich: "Mỗi vòng Robot đi sang phải một ô và lên trên một ô. Sau ba vòng, Robot sang phải ba ô và lên ba ô: cột 4, hàng 2.",
  },
  {
    id: "loi-mot",
    kieu: "go-loi",
    ten: "Thợ gỡ lỗi số 1",
    kyNang: "Gỡ lỗi",
    de: "Chương trình này đưa Robot đi sai. Chỉ có MỘT lệnh viết nhầm. Đó là lệnh thứ mấy, cần đổi thành gì?",
    ban: [".....", "...T.", ".....", ">....", "....."],
    saiCt: [T, T, T, P, T, T],
    viTriSai: 4,
    sua: L,
    giaiThich: "Sau ba lần Tiến, trạm nằm phía trên Robot. Robot đang nhìn sang phải nên phải quay trái mới nhìn lên trên.",
  },
  {
    id: "loi-hai",
    kieu: "go-loi",
    ten: "Thợ gỡ lỗi số 2",
    kyNang: "Gỡ lỗi",
    de: "Vẫn chỉ một lệnh sai. Con đi thử từng lệnh, tìm chỗ Robot bắt đầu đi lạc.",
    ban: [">..#", "##.#", "##.#", "##.T"],
    saiCt: [T, T, L, T, T, T, L, T],
    viTriSai: 3,
    sua: P,
    giaiThich: "Tới lệnh thứ ba, đường đi xuống dưới. Robot đang nhìn sang phải nên phải quay phải. Cách gỡ lỗi: chạy từng lệnh và dừng ở chỗ đầu tiên khác ý mình.",
  },
  {
    id: "viet-gon",
    kieu: "rut-gon",
    ten: "Viết cho gọn",
    kyNang: "Vòng lặp",
    de: "Chương trình dài này có cụm lệnh lặp lại. Con viết lại bằng một khối «Lặp … lần» sao cho Robot đi y như cũ.",
    ban: ["###T", "##..", "#..#", ">.##"],
    dai: [T, L, T, P, T, L, T, P, T, L, T, P],
    gon: [{ lap: 3, than: [T, L, T, P] }],
    giaiThich: "Cụm «Tiến, Quay trái, Tiến, Quay phải» xuất hiện ba lần liền nhau, nên viết gọn thành lặp 3 lần. Mười hai lệnh còn một khối lặp.",
  },
  {
    id: "may-phan-loai",
    kieu: "may-phan-loai",
    ten: "Chiếc máy phân loại",
    kyNang: "Thuật toán có điều kiện",
    de: "Máy hỏi từng số theo đúng thứ tự: (1) Số đó lớn hơn 10? Đúng thì vào hộp A và dừng. (2) Nếu không, số đó chẵn? Đúng thì vào hộp B. (3) Còn lại vào hộp C. Con xếp các thẻ số vào hộp.",
    so: [4, 15, 7, 12, 10, 9, 22, 2],
    dapAn: { A: [15, 12, 22], B: [4, 10, 2], C: [7, 9] },
    giaiThich: "Thứ tự câu hỏi quan trọng: 12 và 22 là số chẵn nhưng đã vào hộp A ở câu hỏi đầu. Thử đổi thứ tự hai câu hỏi và xem hộp nào khác đi.",
  },
  {
    id: "doi-cho",
    kieu: "doi-cho",
    ten: "Xếp hàng bằng cách đổi chỗ",
    kyNang: "Thuật toán sắp xếp",
    de: "Cắt 5 thẻ số và đặt theo hàng như đề. Mỗi lượt chỉ được đổi chỗ HAI THẺ ĐỨNG CẠNH NHAU. Cần ít nhất mấy lượt để xếp từ bé đến lớn?",
    day: [4, 1, 5, 2, 3],
    dapAn: 5,
    giaiThich: "Cách làm: đi từ trái sang, thấy hai thẻ cạnh nhau đứng sai thứ tự thì đổi, lặp lại tới khi không còn cặp sai. Mỗi lượt chỉ sửa đúng một cặp sai thứ tự. Ban đầu có 5 cặp sai (4-1, 4-2, 4-3, 5-2, 5-3) nên cần đúng 5 lượt.",
  },
  {
    id: "doan-so",
    kieu: "doan-so",
    ten: "Đoán số bí mật",
    kyNang: "Chia đôi để tìm",
    de: "Ba mẹ nghĩ một số từ 1 đến 15. Mỗi lần con đoán, ba mẹ chỉ nói «lớn hơn», «bé hơn» hoặc «đúng». Con đoán thế nào để chắc chắn trúng trong ít lượt nhất? Cần nhiều nhất mấy lượt?",
    tu: 1,
    den: 15,
    dapAn: 4,
    giaiThich: "Luôn đoán số ở giữa khoảng còn lại: đầu tiên đoán 8, rồi 4 hoặc 12. Mỗi lượt bỏ đi một nửa nên chắc chắn trúng trong tối đa 4 lượt. Đoán lần lượt 1, 2, 3… thì có khi phải 15 lượt.",
  },
];
