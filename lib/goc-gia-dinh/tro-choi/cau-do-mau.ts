/**
 * Thử thách XEM THỬ của «Kho khám phá SataRobo» — trải nghiệm ngay, không đăng nhập. Tự biên soạn, KHÔNG trùng 30 thử thách trong bộ quà.
 * `cau-do-mau.test.ts` tính lại đáp án bằng máy (quy tắc dãy số · vét cạn · chạy engine).
 */
export type CauDoMau = {
  id: string;
  nhom: string;
  de: string;
  luaChon: readonly string[];
  /** Chỉ số đáp án đúng trong `luaChon`. */
  dung: number;
  giaiThich: string;
};

/** Sân của câu «lập trình không cần máy» — test chạy chương trình này bằng engine thật. */
export const SAN_GIAY = { ban: ["...", "...", ">.."], lenh: ["tien", "tien", "trai", "tien"] as const };

export const CAU_DO_MAU: readonly CauDoMau[] = [
  {
    id: "day-so",
    nhom: "Quy luật",
    de: "Số nào đứng ở dấu hỏi?  2 · 3 · 5 · 8 · 12 · ?",
    luaChon: ["15", "16", "17", "18"],
    dung: 2,
    giaiThich: "Khoảng cách giữa hai số cạnh nhau lớn dần: +1, +2, +3, +4. Bước tiếp theo là +5, nên 12 + 5 = 17.",
  },
  {
    id: "ai-nuoi-ca",
    nhom: "Suy luận",
    de: "An, Bình, Chi mỗi bạn nuôi một con: mèo, chó hoặc cá, không ai trùng nhau. An không nuôi chó cũng không nuôi cá. Bình không nuôi cá. Ai nuôi cá?",
    luaChon: ["An", "Bình", "Chi"],
    dung: 2,
    giaiThich: "An không nuôi chó, không nuôi cá nên An nuôi mèo. Bình không nuôi cá, mèo đã thuộc về An, nên Bình nuôi chó. Còn lại cá là của Chi.",
  },
  {
    id: "robot-giay",
    nhom: "Lập trình không cần máy",
    de: "Trên lưới 3 × 3 vẽ ra giấy, Robot đứng ở ô góc dưới bên trái, nhìn sang phải. Chạy: Tiến, Tiến, Quay trái, Tiến. Robot đứng ở đâu?",
    luaChon: ["Góc trên bên phải", "Ô giữa cạnh bên phải", "Ô giữa lưới", "Góc dưới bên phải"],
    dung: 1,
    giaiThich: "Hai lần Tiến đưa Robot tới góc dưới bên phải. Quay trái thì Robot nhìn lên trên. Thêm một lần Tiến, Robot đứng ở ô giữa của cạnh bên phải. Con thử lấy một cục tẩy làm Robot rồi đi lại từng bước.",
  },
  {
    id: "hinh-lap",
    nhom: "Quy luật",
    de: "Hình tiếp theo là hình nào?  ▲ ● ■ ■ ▲ ● ■ ■ ▲ ?",
    luaChon: ["▲", "●", "■"],
    dung: 1,
    giaiThich: "Cụm lặp lại gồm bốn hình: ▲ ● ■ ■. Sau ▲ của cụm thứ ba là ●.",
  },
];
