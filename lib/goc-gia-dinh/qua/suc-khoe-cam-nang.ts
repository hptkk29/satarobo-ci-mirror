/**
 * Cẩm nang thói quen theo độ tuổi. MỖI khuyến nghị gắn một nguồn trong `NGUON_CAM_NANG` — cả ba trang đã mở bằng trình duyệt và đối chiếu
 * từng ý ngày 29/11/2026 (bản chữ lưu ngoài git ở `_ggd-bang-chung/qua/suc-khoe/cam-nang-thoi-quen/nguon/`).
 * KHÔNG có mục «Ăn uống»: hai trang who.int về chế độ ăn và nuôi trẻ nhỏ trả 403 cho trình duyệt tự động, NCBI Bookshelf đòi CAPTCHA ⇒ không mở
 * được thì không viết. Bật lại khi một NGƯỜI đã mở và đối chiếu (danh sách dòng chờ ở `docs/goc-gia-dinh/nghiem-thu/`). Test `[GGD-SK-CN]`.
 */
export const NGUON_CAM_NANG = {
  who5: { ten: "WHO (24/04/2019) — To grow up healthy, children need to sit less and play more (bản đăng lại trên PubMed Central, Saudi Med J 2019;40(5):519–520)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6535158/" },
  who2020: { ten: "WHO 2020 guidelines on physical activity and sedentary behaviour (bản đăng trên PubMed Central)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/" },
  aasm: { ten: "AASM 2016 — Recommended Amount of Sleep for Pediatric Populations (PubMed Central)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4877308/" },
} as const;
export type MaNguon = keyof typeof NGUON_CAM_NANG;

export type KhuyenNghi = { chuDe: "Ngủ" | "Vận động và màn hình"; noiDung: string; nguon: MaNguon };
export type NhomTuoiCamNang = { ten: string; khuyen: readonly KhuyenNghi[]; goiY: string };

const k = (chuDe: KhuyenNghi["chuDe"], noiDung: string, nguon: MaNguon): KhuyenNghi => ({ chuDe, noiDung, nguon });

export const CAM_NANG: readonly NhomTuoiCamNang[] = [
  {
    ten: "Dưới 1 tuổi",
    khuyen: [
      k("Vận động và màn hình", "Cho bé vận động nhiều lần trong ngày, nhất là chơi tương tác trên sàn. Bé chưa tự di chuyển có ít nhất 30 phút nằm sấp khi thức, chia trong ngày.", "who5"),
      k("Vận động và màn hình", "Không để bé bị giữ yên một chỗ (xe đẩy, ghế ăn, địu) quá 1 giờ liền. Không khuyến nghị cho xem màn hình.", "who5"),
      k("Ngủ", "Giấc ngủ gồm cả ngủ ngày: 0–3 tháng 14–17 giờ, 4–11 tháng 12–16 giờ.", "who5"),
    ],
    goiY: "Đọc truyện, hát và trò chuyện với bé lúc bé ngồi chơi yên.",
  },
  {
    ten: "1–2 tuổi",
    khuyen: [
      k("Vận động và màn hình", "Ít nhất 180 phút hoạt động thể chất mỗi ngày ở mọi cường độ, rải trong ngày; càng nhiều càng tốt.", "who5"),
      k("Vận động và màn hình", "Bé 1 tuổi: không khuyến nghị ngồi xem màn hình. Bé 2 tuổi: không quá 1 giờ mỗi ngày, càng ít càng tốt.", "who5"),
      k("Ngủ", "11–14 giờ ngủ mỗi ngày, gồm ngủ ngày, giờ ngủ và giờ dậy đều đặn.", "who5"),
    ],
    goiY: "Cho bé tự cầm sách, chỉ vào tranh và gọi tên cùng người lớn.",
  },
  {
    ten: "3–5 tuổi",
    khuyen: [
      k("Vận động và màn hình", "Bé 3–4 tuổi: ít nhất 180 phút hoạt động mỗi ngày, trong đó ít nhất 60 phút từ vừa đến mạnh; ngồi xem màn hình không quá 1 giờ, càng ít càng tốt.", "who5"),
      k("Vận động và màn hình", "Bé 3–4 tuổi: không để bé bị giữ yên một chỗ (như xe đẩy) quá 1 giờ liền hay ngồi yên quá lâu; lúc ngồi yên, nên đọc và kể chuyện cùng người lớn.", "who5"),
      k("Ngủ", "3–5 tuổi nên ngủ đều đặn 10–13 giờ trong 24 giờ, kể cả ngủ trưa.", "aasm"),
    ],
    goiY: "Để bé chọn một trò vận động mỗi ngày và cùng chơi.",
  },
  {
    ten: "6–12 tuổi",
    khuyen: [
      k("Vận động và màn hình", "Trung bình ít nhất 60 phút mỗi ngày trong tuần vận động vừa đến mạnh, chủ yếu là vận động làm tim và phổi làm việc.", "who2020"),
      k("Vận động và màn hình", "Ít nhất 3 ngày mỗi tuần có vận động mạnh và bài làm khoẻ cơ, xương. Hạn chế thời gian ngồi yên, nhất là xem màn hình giải trí.", "who2020"),
      k("Ngủ", "Ngủ đều đặn 9–12 giờ mỗi 24 giờ. Nếu lo bé ngủ quá ít hoặc quá nhiều, hỏi người chăm sóc y tế.", "aasm"),
    ],
    goiY: "Cùng con xem lịch tuần và chừa sẵn chỗ cho giờ chơi ngoài trời, giờ ngủ.",
  },
  {
    ten: "13–17 tuổi",
    khuyen: [
      k("Vận động và màn hình", "Trung bình ít nhất 60 phút mỗi ngày trong tuần vận động vừa đến mạnh, chủ yếu là vận động làm tim và phổi làm việc; ít nhất 3 ngày mỗi tuần có bài mạnh và bài làm khoẻ cơ, xương.", "who2020"),
      k("Vận động và màn hình", "Hạn chế thời gian ngồi yên, nhất là thời gian xem màn hình giải trí.", "who2020"),
      k("Ngủ", "Tuổi 13–18 nên ngủ đều đặn 8–10 giờ mỗi 24 giờ.", "aasm"),
    ],
    goiY: "Bàn với con để con tự đặt giờ cất điện thoại, người lớn cùng làm theo.",
  },
];

/**
 * DÒNG CHỜ NGƯỜI MỞ NGUỒN — KHÔNG hiển thị ở đâu. Giữ nguyên văn để người chuyên môn mở URL, đối chiếu rồi quyết đưa lại vào cẩm nang.
 * Chỉ được chuyển lên `CAM_NANG` khi nguồn đã được mở và đọc. Test `[GGD-SK-CN]` chặn việc lỡ đưa lại mà chưa có nguồn.
 */
export const DONG_CHO_MO_NGUON: readonly { tuoi: string; chuDe: string; noiDung: string; nguonTen: string; nguonUrl: string }[] = [
  { tuoi: "Dưới 1 tuổi", chuDe: "Ăn uống", noiDung: "Bú mẹ hoàn toàn trong 6 tháng đầu; từ 6 tháng thêm thức ăn bổ sung an toàn, đủ dinh dưỡng và tiếp tục bú mẹ.", nguonTen: "WHO — Infant and young child feeding (fact sheet)", nguonUrl: "https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding" },
  { tuoi: "1–2 tuổi", chuDe: "Ăn uống", noiDung: "Tiếp tục bú mẹ đến 2 tuổi hoặc lâu hơn, cùng thức ăn bổ sung.", nguonTen: "WHO — Infant and young child feeding (fact sheet)", nguonUrl: "https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding" },
  { tuoi: "3–5 tuổi", chuDe: "Ăn uống", noiDung: "Trẻ 2–5 tuổi: ít nhất 250 g rau và trái cây mỗi ngày.", nguonTen: "WHO — Healthy diet (fact sheet)", nguonUrl: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
  { tuoi: "6–12 tuổi", chuDe: "Ăn uống", noiDung: "Rau và trái cây mỗi ngày: ít nhất 350 g với 6–9 tuổi; trên 10 tuổi hướng tới ít nhất 400 g.", nguonTen: "WHO — Healthy diet (fact sheet)", nguonUrl: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
  { tuoi: "13–17 tuổi", chuDe: "Ăn uống", noiDung: "Hướng tới ít nhất 400 g rau và trái cây mỗi ngày. Đường tự do dưới 10% năng lượng trong ngày.", nguonTen: "WHO — Healthy diet (fact sheet)", nguonUrl: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
];
