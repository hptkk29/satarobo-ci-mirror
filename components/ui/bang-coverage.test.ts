/**
 * MỌI BẢNG DỮ LIỆU ĐỀU PHẢI CÓ PHÂN TRANG — không màn nào đổ hết ra một trang.
 *
 * Vì sao cần test: sweep 11/08 bọc 111 bảng, nhưng rà lại 12/08 vẫn còn 19 bảng lọt —
 * nằm trong `components/**` (sweep chỉ quét `app/**`), hoặc bị bỏ qua vì có ô nhập bên
 * trong. Không có test thì lần thêm bảng mới sau này lại lọt tiếp, và không ai biết cho
 * tới khi người dùng phải cuộn hết bảng để xem thứ nằm dưới nó.
 *
 * Cách "sửa" khi test đỏ:
 *   · Bảng dữ liệu (số dòng có thể vượt 10) → bọc `<PhanTrangBang>`.
 *   · Bảng nội dung / vỏ dùng lại / bảng chốt cứng vài dòng → khai vào MIEN_TRU KÈM LÝ DO.
 * Đừng xoá test.
 */
import { beforeAll, describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const GOC = ["app", "components"];

/** File có `<table>` mà CỐ Ý không phân trang — mỗi dòng phải nêu lý do. */
const MIEN_TRU: Record<string, string> = {
  "app/(admin)/admin/leads-dau-tu/page.tsx":
    "Leads đầu tư (02/01/2027): ĐÃ phân trang phía MÁY CHỦ (`?trang=`, 20 hồ sơ/trang, nút Trước/Sau) — không dùng <PhanTrangBang> vì khung đó phân trang phía trình duyệt.",
  "components/portal/suc-khoe/thay-doi.tsx":
    "So báo cáo sức khỏe lần trước với hiện tại (30/12/2026) — đúng một dòng mỗi chỉ số của báo cáo, tối đa 7 loại cố định (`ChiSoBaoCao.ma`) cộng 6 mục hồ sơ (`soSanhHoSo`), không phải danh sách tăng dần; cắt trang là giấu một chỉ số khỏi phép so.",
  "components/portal/suc-khoe/so-do.tsx":
    "Sổ sức khỏe gia đình trong Cổng (27/12/2026) — bảng số đo của MỘT thành viên, đi kèm biểu đồ như bản đọc được bằng chữ; nằm trong <details> đóng sẵn, trần CỨNG 60 lần đo ở máy chủ (`TRAN_DO`). Cắt trang thì bảng không còn khớp biểu đồ phía trên.",
  "components/portal/suc-khoe/ban-cu/theo-doi.tsx":
    "Sổ sức khỏe gia đình trong Cổng, màn cũ khi cờ báo cáo mới tắt (27/12/2026) — bảng số đo của MỘT thành viên, đi kèm biểu đồ như bản đọc được bằng chữ; nằm trong <details> đóng sẵn, trần CỨNG 60 lần đo ở máy chủ (`TRAN_DO`). Cắt trang thì bảng không còn khớp biểu đồ phía trên.",
  "components/public/v3/sections/khoa-hoc/chi-tiet/rieng.tsx":
    "Trang khoá công khai — bảng hạng giải Sata Robo Championship (≤ 8 hàng cố định từ `getInternalAwards().prizes`, hiện 4 hàng): bảng nội dung tĩnh, không phải danh sách dữ liệu tăng dần nên không phân trang.",
  "app/(elearning)/elearning/online/_components/bang-khoa-online.tsx":
    "E-learning ONLINE — danh sách khoá (20/11/2026): ĐÃ phân trang phía MÁY CHỦ (`?trang=`, 10 khoá/trang, `skip/take` trong `danhSachKhoa`, nút Trước/Sau và tổng số) — chỉ không dùng <PhanTrangBang> vì khung đó dành cho phân trang phía trình duyệt; bộ lọc là form GET cùng trang.",
  "app/(elearning)/elearning/online/khoa/[courseId]/page.tsx":
    "E-learning ONLINE — bảng học viên trong khoá (20/11/2026): ĐÃ phân trang phía MÁY CHỦ THEO NHÓM PHỤ HUYNH (`?trang=`, 10 phụ huynh/trang trong `docHocVienTrongKhoa`, Trước/Sau + tổng số). Cắt theo dòng học viên sẽ xé đôi nhóm các con của cùng một phụ huynh (rowSpan) — nên đơn vị phân trang là NHÓM, không phải dòng.",
  "components/public/disc/gioi-thieu.tsx":
    "trang giới thiệu DISC công khai (03/11/2026, artifact Disc): bảng «Bộ câu hỏi» là BẢNG NỘI DUNG chốt cứng — đúng một dòng mỗi nhóm tuổi (≤ 5 dòng: mầm non+lớp 1–2 · lớp 3–5 · lớp 6–9 · lớp 10–12 · ba/mẹ), đọc từ động cơ, không phải danh sách dữ liệu; cắt trang là giấu một nhóm tuổi khỏi phép so. Thu hẹp bằng .dtbl-wrap (cuộn ngang) ở khổ điện thoại",
  "components/public/phap-ly/phap-ly-markdown.tsx":
    "thân VĂN BẢN PHÁP LÝ công khai (03/11/2026, khu «Chính sách» — artifact ChinhSach-*): bảng Markdown ngay trong chính văn bản (hôm nay chỉ `chinh-sach-cham-dut-dich-vu.md` + `chinh-sach-giao-hang.md`, 5–6 dòng mỗi bảng, soạn tay trong file .md). Đây là NỘI DUNG của văn bản chứ không phải danh sách dữ liệu; cắt trang làm đứt một bảng mức hoàn tiền / phí giao hàng giữa chừng. Rộng chứ không dài — bọc `.pol-table` (overflow-x:auto) của artifact",
  "components/public/v3/sections/phap-ly/markdown.tsx":
    "thân VĂN BẢN PHÁP LÝ giao diện V3 (PS-v3 B1, 01/12/2026) — cùng nội dung và cùng lý do với `components/public/phap-ly/phap-ly-markdown.tsx` của V2: bảng Markdown NẰM TRONG chính văn bản (hôm nay chỉ `chinh-sach-cham-dut-dich-vu.md` + `chinh-sach-giao-hang.md`, 5–6 dòng mỗi bảng, soạn tay trong file .md). Đây là NỘI DUNG của văn bản chứ không phải danh sách dữ liệu; cắt trang làm đứt một bảng mức hoàn tiền / phí giao hàng giữa chừng. Rộng chứ không dài — bọc `.pub-pl-bang` (overflow-x:auto) để không tràn ngang ở 390px",
  "components/disc-portal/tong-quan-disc.tsx":
    "DISC × SataRobo, cổng phụ huynh (01/11/2026) — bảng 'Thay đổi theo thời gian' của MỘT thành viên gia đình: mỗi dòng một lần làm bài, trần CỨNG 100 lượt gần nhất cho cả gia đình (`TOI_DA_LUOT_LICH_SU`, lib/disc/portal-doc.ts) và thực tế vài dòng (một gia đình làm lại vài tháng một lần). Người đọc phải thấy HẾT các mốc liên tiếp để so sánh; cắt trang là giấu đúng mốc cần đối chiếu. Danh sách các lần làm bài (có thể dài) là <ul> có phân trang riêng, không phải bảng. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/cham-cong/phan-cong/thang/_components/tong-hop-tu-dong.tsx":
    "GĐ6 (05/11/2026) — bảng tổng hợp công tự động: MỘT dòng MỘT giáo viên của cơ sở trong kỳ (thực tế ≤ vài chục), 7 cột số cố định. Phải nhìn HẾT một lượt để so với tab Đối soát; danh sách ô cần xem bên dưới là <ul>, không phải bảng.",
  "app/(admin)/admin/cham-cong/phan-cong/_components/luoi-gop.tsx":
    "LƯỚI PHÂN CÔNG GỘP (GĐ3, 26/10/2026) — HAI bảng: tuần (mỗi giáo viên BA dòng S/C/T, rowSpan) và tháng (một dòng mỗi giáo viên × ngày của tháng). Số dòng chặn bởi số giáo viên của MỘT cơ sở (đo prod 22/10: CS2 6 GV đứng chính). Cắt trang theo dòng là tách rời ba dòng ca của cùng một người, và lưới là để nhìn CẢ cơ sở cùng lúc (ai trùng giờ, ca nào không ai trực). Rộng chứ không dài — bọc overflow-x-auto, cột tên dính",
  "app/(admin)/admin/to-chuc/phap-nhan/_components/quan-ly-phap-nhan.tsx":
    "quản trị PHÁP NHÂN của Cây tổ chức (24/10/2026): BA bảng nhỏ — pháp nhân (vài công ty, mỗi MST một dòng), đơn vị tổ chức (< 50 node, cây vốn không phân trang) và lịch sử thay đổi bị chặn CỨNG ở 100 mục gần nhất (`docLichSuPhapNhan` take: 100).",
  "app/(admin)/admin/payments/hoa-don/_components/xem-truoc-hoa-don.tsx":
    "hộp «Xem trước» tờ hoá đơn (24/11/2026): bảng CÁC DÒNG HÀNG của MỘT lần thu — số dòng = số khoản trong lần thu (thực tế 1–3), cộng một hàng tổng; kế toán phải nhìn HẾT tờ hoá đơn sắp ký trước khi bấm Phát hành nên cắt trang là giấu mất đúng thứ cần soát.",
  "app/(admin)/admin/payments/hoa-don/cau-hinh/_components/cau-hinh-co-so.tsx":
    "cấu hình ký hiệu hoá đơn của MỘT cơ sở (PR2, 24/10/2026): MỘT dòng mỗi (pháp nhân, ký hiệu, khoảng ngày) — mỗi năm một dòng mỗi ký hiệu, nên cả vòng đời một cơ sở chỉ vài chục dòng (prod 24/10: 2 cơ sở dùng 1 ký hiệu mỗi cơ sở). Người đọc phải thấy HẾT các khoảng ngày để thấy lỗ hổng / chồng ngày; cắt trang là giấu đúng thứ màn này sinh ra để phơi. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/payments/hoa-don/cau-hinh/_components/chinh-sach-hoa-don.tsx":
    "danh sách PHIÊN BẢN chính sách hoá đơn của MỘT pháp nhân (Invoice Hub S7, 01/11/2026): mỗi lần đổi chính sách là một phiên bản (vài bản mỗi năm, kể cả bản nháp/từ chối) và truy vấn chặn CỨNG ở 200 bản (`docDanhSachChinhSach`, take: 200). Người duyệt phải thấy HẾT các phiên bản và khoảng hiệu lực để thấy chồng/hở ngày — cắt trang là giấu đúng thứ màn này sinh ra để phơi. Rộng chứ không dài — bọc overflow-x-auto. Bảng trong chi tiết (ánh xạ thuế: tối đa 50 dòng do zod chặn) cũng là bảng chốt cứng",
  "app/(admin)/admin/payments/hoa-don/cau-hinh/_components/mo-phong-bang.tsx":
    "bảng MÔ PHỎNG trước/sau của MỘT phiên bản chính sách (S7, 01/11/2026): một dòng mỗi loại khoản trong tập mẫu do server dựng, chặn CỨNG `TOI_DA_MAU_MO_PHONG` = 60 (thực tế vài dòng: COURSE, EXAM, PRODUCT…). Người duyệt PHẢI nhìn hết các dòng 'Đổi' trước khi bấm Duyệt (băm của chính bảng này là bằng chứng) — cắt trang là giấu dòng đổi ở trang 2 ngay trước nút duyệt. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/payments/hoa-don/cau-hinh/_components/ky-usb-hang-cho.tsx":
    "hàng chờ KÝ USB của pháp nhân ký USB (hub/13, 04/11/2026): một dòng mỗi hoá đơn đang chờ ký, chặn CỨNG 100 dòng ở loader (`docHangChoKyUsb`, TRAN = 100) và lô ký tối đa 50 (`TOI_DA_LO`). Kế toán chọn nhiều dòng rồi bấm «Tạo lệnh ký»/«Ký lô» — cắt trang là giấu dòng đã chọn ở trang khác ngay trước nút bấm, và lô bị cắt ngầm. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/payments/hoa-don/cau-hinh/_components/nha-cung-cap-chi-doc.tsx":
    "khu CHỈ ĐỌC 'Nhà cung cấp & ký' của MỘT cơ sở (S7, 01/11/2026): một dòng mỗi dòng cấu hình ký hiệu của cơ sở đó (mỗi năm một dòng mỗi ký hiệu — vài chục dòng cả vòng đời, cùng nguồn với `cau-hinh-co-so.tsx`). Phải thấy HẾT các dòng để biết dòng nào đang bật. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/cham-cong/phan-cong-gv/_components/excel-phan-cong.tsx":
    "bảng XEM TRƯỚC một tệp nhập phân công (24/10/2026): một dòng mỗi dòng Excel, trần CỨNG 500 dòng ở server (`MAX_DONG`, `_actions-nhap.ts`). Người nhập phải rà HẾT các dòng lỗi / cần duyệt trước khi bấm xác nhận — cắt trang là giấu dòng lỗi ở trang 2 ngay trước nút ghi. Bảng nằm trong khung cuộn max-h-80 overflow-auto, tiêu đề dính",
  "app/(admin)/admin/cham-cong/phan-cong-gv/_components/luong-tuan-gv.tsx":
    "lương tuần của MỘT giáo viên theo loại (PR8, 25/10/2026): đúng 8 nhóm tiền cố định + 1 dòng tổng — bảng chốt cứng, không bao giờ dài thêm; cắt trang là giấu một khoản khỏi phép cộng người đọc đang kiểm",
  "app/(admin)/admin/cham-cong/phan-cong/_components/bang-tuan-thu.tsx":
    "báo cáo TUÂN THỦ BUỔI DẠY theo người (18/10/2026): MỘT dòng mỗi giáo viên có tiết trong tuần / tháng của MỘT cơ sở — số dòng chặn bởi số giáo viên của cơ sở (đo prod 18/10: CS2 6 GV đứng chính, CS1 5). Đây là bảng SO SÁNH các giáo viên với nhau trên cùng một mẫu số (in ngay dưới bảng); cắt trang là giấu người đứng sau khỏi phép so. Rộng chứ không dài — bọc overflow-x-auto",
  "components/admin/nguon-hoa-hong/campaign/khoi-hieu-qua.tsx":
    "khối «Hiệu quả» của MỘT campaign (AFF-P3, 13/10/2026): bảng «Theo đối tác» bị CHẶN CỨNG ở 50 dòng đứng đầu (`TOI_DA_DOI_TAC_HIEN`, xếp theo đã đăng ký giảm dần) và nói «còn N đối tác khác» khi có dòng bị cắt (`data-bi-cat`, ca `[AFR-HQ-UI-04]`). Đây là bảng XẾP HẠNG đọc một lượt để so các đối tác với nhau — cắt trang là giấu đối tác đứng sau mà người đọc cần đặt cạnh nhau; danh sách ĐẦY ĐỦ đối tác của campaign đã có ở mục «Thành viên» (phân trang) cùng trang. Rộng chứ không dài — bọc overflow-x-auto",
  "components/portal/nhan-xet-hoc-ba.tsx":
    "bảng NHIỆT «9 tiêu chí qua từng buổi» của cổng phụ huynh (02/11/2026, artifact Nhan-xet): đúng 9 dòng CỐ ĐỊNH (9 tiêu chí của phiếu nhận xét, `EVAL_CRITERIA`) — số dòng không bao giờ dài thêm; chỉ số CỘT tăng theo số buổi có phiếu hoặc vắng (tối đa số buổi của khoá, 48). Đây là ma trận để nhìn mức theo thời gian: cắt trang theo dòng là tách tiêu chí khỏi dòng xu hướng của nó. Rộng chứ không dài — bọc `overflow-x-auto`",
  "components/portal/gioi-thieu-page.tsx":
    "trang «Giới thiệu» của cổng đối tác (AFF-P3, 13/10/2026): HAI bảng, cả hai chỉ hiện `SO_DONG_GAN_DAY` = 20 dòng GẦN NHẤT (hàm đọc `take`, không đọc hết rồi cắt) và nói «Hiện N lượt gần nhất trong tổng M» khi còn cũ hơn (ca `[AFR-PT-UI-03]`). Đây là lịch sử rút gọn của CHÍNH một đối tác, không phải danh sách quản trị; tổng chính xác nằm ở ô số phía trên. Rộng chứ không dài — cả hai bọc overflow-x-auto",
  "app/(admin)/admin/cham-cong/cong-day/_components/chi-tiet-giao-vien.tsx":
    "chi tiết công dạy của MỘT giáo viên trong MỘT tháng (12/10/2026): số dòng chặn bởi số buổi đứng lớp của một người trong một tháng (thực tế vài chục), bảng GOM THEO NGÀY với dòng «Tổng ngày» sau mỗi ngày và «Tổng tháng» ở `<tfoot>` — tổng tháng là thứ người đọc đối chiếu với đúng dòng của người đó ở bảng tổng hợp (cùng một hàm tính). Cắt trang là cắt đôi một ngày khỏi dòng tổng của nó và giấu mất phép đối chiếu. Rộng chứ không dài — bọc `overflow-x-auto`. Bảng TỔNG HỢP cùng màn (`cong-day-table.tsx`) vẫn phân trang",
  "app/(admin)/admin/cau-hinh-van-hanh/chuyen-hoa-hong/_components/chuyen-hoa-hong-man.tsx":
    "trang «Chuyển sang hoa hồng mới» (hướng D+H, 10/10/2026): NĂM bảng nhỏ trong MỘT lượt xem trước, không bảng nào là danh sách của dữ liệu thật — (1) chênh có chủ đích THEO MÃ (tập EXPECTED đóng, tối đa 5 dòng) · (2) chênh ngoài dự kiến THEO MÃ (một dòng mỗi mã chẩn đoán, vài dòng) · (3) tối đa 30 dòng lệch lớn nhất (cắt cứng `TOI_DA_DONG_CHENH`, có câu «hiện N trong M dòng») · (4) khoản chưa tính được THEO MÃ (một dòng mỗi lý do hàng chờ, ≤ 12) · (5) lịch sử đặt mốc đúng 20 dòng gần nhất (`docLichSuCutover(20)`) — đặt mốc là việc hiếm (vài lần cả vòng đời). Người đọc phải nhìn HẾT một lượt để đối chiếu với nút «Đặt mốc» ngay dưới; cắt trang là giấu đúng phần mà trang sinh ra để phơi. Cả năm bọc `overflow-x-auto` trong vùng `role=region`",
  "app/(admin)/admin/orders/_components/cong-no-theo-con.tsx":
    'HAI bảng, cùng một lý do miễn trừ [cập nhật 24/09/2026 — trước đó dòng này chỉ mô tả MỘT bảng, và vì danh sách miễn trừ khoá theo ĐƯỜNG DẪN nên bảng thứ hai vào file mà không ca nào đỏ; lý do miễn trừ âm thầm thành sai là cách một lưới chết mà vẫn xanh]. (1) "Học phí từng con theo các đợt của đơn": số dòng = số CON, số cột = số đợt. (2) Bảng số theo con (Con · Phải thu · Đã thu · Chờ XN · Còn nợ · hành động): đúng 6 cột cố định, một dòng một con. CẢ HAI có số dòng chặn bởi số con trên đơn (thực tế 1–3, trần là số dòng hàng người bán gõ tay) và CẢ HAI phải nhìn HẾT một lượt: hàng tổng ở `<tfoot>` là thứ người đọc đối chiếu với khối "Phiếu thu & QR theo đợt" ngay dưới, nên cắt trang là giấu mất chính phép kiểm mà bảng sinh ra để phơi. Rộng chứ không dài — cả hai bọc `overflow-x-auto`',
  "app/(admin)/admin/cau-hinh-van-hanh/_components/tab-nick-zalo-bang.tsx":
    "một dòng một nick Zalo của cơ sở — nick là SIM thật nên số dòng bị chặn bởi số SIM công ty mua, hôm nay 3; phân trang ở đây là hai thanh điều khiển cho ba dòng",
  "app/(admin)/admin/nguon-hoa-hong/nguon/_components/bang-nguon.tsx":
    "danh mục NHÓM nguồn: 8 nguồn mặc định + UNKNOWN, admin thêm vài nguồn là cùng (06 §6: danh sách phải chịu 15–20 mục). Mỗi dòng là một NHÓM, không phải một lead — số dòng bị chặn bởi số nhóm do người quản trị khai, và phải nhìn HẾT một lượt để chọn đúng nhóm; cắt trang là giấu mất nhóm. Rộng chứ không dài — bọc overflow-x-auto",
  "components/admin/nguon-hoa-hong/bang-page-mapping.tsx":
    "bảng SỬA TẠI CHỖ Page Facebook → nhóm nguồn: một dòng một Page của công ty (hôm nay 4, trần thực tế vài chục — số Page do người kết nối hộp thư khai). Đây là bảng phải nhìn HẾT một lượt: Page CHƯA gán nguồn đứng đầu và là việc cần làm, cắt trang là giấu Page đang làm lead rơi vào hàng chờ xem tay. Mỗi dòng có ô nhập nên cũng không phải danh sách chỉ-đọc. Rộng chứ không dài — bọc overflow-x-auto",
  "components/admin/nguon-hoa-hong/chi-tiet-nguon/muc-tracking-thong-ke.tsx":
    "ba bảng SỐ nhỏ trong mục Thống kê của trang chi tiết một nguồn (lead 7/30 ngày/tổng · theo trạng thái lead tối đa 10 dòng · theo lý do hàng chờ đúng 4 dòng). Mỗi bảng là một cột nhãn + một cột số để đọc cạnh nhau, không phải danh sách dữ liệu; cắt trang một bảng 4 dòng là phá chính phép đối chiếu của nó [chuyển từ page.tsx khi trang tách thành bảy mục, 09/10/2026]",
  "components/admin/nguon-hoa-hong/chi-tiet-nguon/muc-chinh-sach.tsx":
    "bảng «áp dụng thật» trong mục Chính sách của trang chi tiết một nguồn: một dòng mỗi VAI hưởng (tối đa số vai master, hôm nay 8) × hai nhóm (hoa hồng nguồn / giao dịch khác) × hai loại giao dịch. Không phải danh sách bản ghi: số dòng chốt bởi danh mục vai, và tổng % ở chân chỉ có nghĩa khi đủ các dòng — cắt trang là cho một tổng sai. Rộng chứ không dài — bọc overflow-x-auto",
  "app/(admin)/admin/nguon-hoa-hong/khieu-nai/_components/bang-de-xuat.tsx":
    "ĐÃ có phân trang PHÍA SERVER (25 đề xuất/trang cắt trong `khieu-nai/page.tsx` bằng `skip/take` của `docDanhSachDeXuat` + `DieuHuongTrangLink`; cửa sổ trang kẹp ở `cuaSoTrangDeXuat`, ca `[BCUI-31]`), không bọc `PhanTrangBang`: danh sách là HÀNG CHỜ cũ nhất lên đầu theo phạm vi người xem nên phải cắt trang trên toàn hàng chờ ở máy chủ; bảng này chỉ VẼ một trang đã cắt",
  "app/(admin)/admin/nguon-hoa-hong/khieu-nai/_components/bang-khieu-nai.tsx":
    "ĐÃ có phân trang PHÍA SERVER (25 khiếu nại/trang cắt trong `khieu-nai/page.tsx` bằng `skip/take` của `docDanhSachKhieuNai` + `DieuHuongTrangLink`), không bọc `PhanTrangBang`: bộ lọc trạng thái / cơ sở / 'chỉ của tôi' nằm trên URL và phải chạy trên TOÀN danh sách rồi mới cắt trang; bảng này chỉ VẼ một trang đã cắt",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/bang-chinh-sach.tsx":
    "ĐÃ có phân trang PHÍA SERVER (cắt 25 chính sách/trang trong `chinh-sach/page.tsx` SAU khi lọc trên URL + `DieuHuongTrangLink`) chứ không bọc `PhanTrangBang`: bộ lọc trạng thái/vai/cơ sở phải chạy trên TOÀN danh sách, cắt trang ở trình duyệt rồi mới lọc sẽ lọc sai",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/cac-buoc.tsx":
    "hai loại bảng NHỎ trong form soạn: (1) bảng NHẬP tỉ lệ — một dòng cho mỗi VAI đang chọn (tối đa số vai master, hôm nay 8), mỗi ô là một ô nhập; (2) bảng tính ví dụ — một dòng mỗi vai × loại giao dịch. Không phải danh sách dữ liệu: phân trang một form nhập là giấu ô đang sửa, và hàng 'Tổng' ở <tfoot> phải nhìn cạnh các dòng",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/hang-cho-bang.tsx":
    "HÀNG CHỜ chính sách: số dòng = số nháp thiếu văn bản + nháp chưa đủ ngày + bản sắp hiệu lực + vai chưa có chính sách (tối đa vài chục khi vận hành thật; hôm nay ≤ 8). Luận đề của module là hàng chờ phải nhìn HẾT một lượt ('hàng chờ trước sổ'); cắt trang là giấu việc dang dở. Nếu nó phình ra thì đó là tín hiệu cần dọn, không phải cần chia trang",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/ma-tran-bang.tsx":
    "MA TRẬN vai × nhóm nguồn: kích thước chốt bởi số vai master (10, seed `BeneficiaryRole`) × số nguồn (mặc định 8 + UNKNOWN, admin thêm được). Đây là bảng phải nhìn HẾT một lượt — cột tổng so với trần chỉ có nghĩa khi đủ các dòng; cắt trang là cho một con số 'tổng' sai. Rộng chứ không dài: bọc overflow-x-auto, cột vai dính trái",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/thu-tinh-ket-qua.tsx":
    "KẾT QUẢ thử tính (chỉ đọc) — sáu bảng TỔNG HỢP, không phải danh sách bản ghi: tóm tắt (2 hàng × 2 cột) · phân rã theo vai (≤ 8) · nhóm nguồn (≤ 12) · cơ sở · loại GD (2) · lý do chưa tính (gom theo MÃ, ≤ vài mã) · vai chưa có người hưởng (≤ 8), cộng bảng vượt trần CẮT CỨNG ở 25 khoản/kịch bản và có dòng nói số còn lại. Số dòng chốt bởi danh mục chứ không bởi số khoản thu; mỗi bảng phải nhìn HẾT một lượt vì Chênh/tổng chỉ có nghĩa khi đủ các dòng — cắt trang là cho một tổng sai. Rộng chứ không dài — mỗi bảng bọc vùng cuộn ngang có tên + tabIndex",
  "app/(admin)/admin/nguon-hoa-hong/chinh-sach/_components/phien-ban-chi-tiet.tsx":
    "bảng rule của MỘT phiên bản: một dòng mỗi vai (tối đa 8), cột = loại giao dịch (2). Chi tiết một bản ghi, không phải danh sách; hàng 'Tổng' ở <tfoot> phải nhìn cạnh các dòng",
  "components/admin/goc-gia-dinh/bao-cao-pheu.tsx":
    "Báo cáo phễu «Góc gia đình» (27/12/2026): ba bảng BẬC CHỐT CỨNG (5–8 hàng, mỗi hàng một chặng trong `BAC_PHEU`) phải nhìn HẾT một lượt mới thấy rơi ở đâu, cộng hai bảng TỔNG HỢP theo đối tác aff và theo chiến dịch utm (một hàng mỗi bộ quà × nhóm có lượt vào). Bọc overflow-x-auto cho điện thoại.",
  "components/admin/goc-gia-dinh/bao-cao-theo-qua.tsx":
    "Bảng «Từng món quà» của Góc gia đình (30/12/2026): bảng XOAY NGANG chốt cứng — mỗi HÀNG một chỉ số (11 hàng + 3 dòng tiêu đề nhóm), mỗi cột một quà (3). Số hàng KHÔNG tăng theo dữ liệu; cắt trang là tách lượt vào khỏi lead mà người đọc đang đối chiếu. Rộng chứ không dài — primitive Table đã bọc overflow-x-auto",
  "components/admin/goc-gia-dinh/bao-cao-dung-qua.tsx":
    "Báo cáo «Mức dùng bộ quà» (24/12/2026): bảng TỔNG HỢP — mỗi bộ quà một nhóm (3 nhóm, tổng 15 món cố định trong catalog) cộng một hàng cho mỗi đối tác aff có máy mở quà; cắt trang là tách hàng món khỏi hàng tổng của bộ. Bọc overflow-x-auto cho điện thoại.",
  "components/admin/goc-gia-dinh/bao-cao-chuyen-doi.tsx":
    "báo cáo chuyển đổi Góc gia đình (29/11/2026) — bảng XOAY NGANG chốt cứng: mỗi HÀNG là một chỉ số (8 hàng + 2 dòng tiêu đề nhóm), mỗi cột một bộ quà (3) + Tổng. Số hàng KHÔNG tăng theo dữ liệu; cắt trang là tách mức đồng ý khỏi số lead được cấp quà mà người đọc đang đối chiếu. Rộng chứ không dài — primitive Table đã bọc overflow-x-auto",
  "components/ui/table.tsx":
    "primitive shadcn — mọi nơi GỌI nó đã bọc rồi, bọc thêm ở đây là hai thanh điều khiển chồng nhau",
  "app/(admin)/admin/design-system-preview/client.tsx":
    "màn xem thử design system, chỉ dev dùng",
  "app/(admin)/admin/huong-dan/_components/guide-markdown.tsx":
    "bảng trong tài liệu hướng dẫn",
  "app/(portal)/portal/huong-dan/_components/guide-markdown.tsx":
    "bảng trong tài liệu hướng dẫn",
  "app/(teacher)/teacher/huong-dan/_components/guide-markdown.tsx":
    "bảng trong tài liệu hướng dẫn",
  "components/blog/markdown-renderer.tsx":
    'bảng trong VĂN BẢN markdown (bài viết + 10 trang chính sách nộp Bộ Công Thương) — nội dung cố định do người soạn viết, không phải danh sách đọc từ DB. Thẻ <table> ở đây thêm 21/09/2026 CHỈ để bọc `overflow-x-auto`: `prose` không có wrapper cuộn ngang nên bảng "mức hoàn trả" 2 cột đẩy tràn cả trang ở 375px. Phân trang một bảng 4 dòng của văn bản pháp lý là giấu mất mức hoàn tiền',
  "components/public/khoa-hoc/trang-danh-sach.tsx":
    "trang /khoa-hoc (03/11/2026, artifact Courses): bảng «Giải thưởng mỗi tháng» của giải nội bộ Sata Robo Championship — BẢNG NỘI DUNG chốt cứng 4 dòng (Nhất / Nhì / Ba / Khuyến khích, đọc từ getInternalAwards().prizes), không phải danh sách dữ liệu nên phân trang 4 dòng là vô nghĩa. Dòng miễn trừ cũ của app/(public)/khoa-hoc/page.tsx (bảng so sánh hai khoá) đã gỡ: trang đó không còn <table>.",
  "components/public/v3/sections/nhuong-quyen/phi/index.tsx":
    "trang /nhuong-quyen giao diện V3 (PS-v3 B1, 01/12/2026) — bảng CHÍNH SÁCH PHÍ THEO GÓI: BẢNG NỘI DUNG do Admin nhập (schema Zod chặn CỨNG tối đa 12 dòng × 4 gói, `lib/public-site/noi-dung-trang.ts`), không phải danh sách dữ liệu. Người đọc phải nhìn HẾT một lượt để so các gói cạnh nhau; cắt trang là giấu một khoản phí khỏi phép so. Rộng chứ không dài — bọc `.pub-nq-bang` (overflow-x:auto, tabIndex, role=region có tên)",
  "components/public/v3/sections/nhuong-quyen/so-lieu-tinh/index.tsx":
    "trang /nhuong-quyen giao diện V3 (PS-v3 B1, 01/12/2026) — bảng SỐ LIỆU THEO TỈNH/THÀNH do Admin nhập: schema Zod chặn CỨNG tối đa 60 dòng × 8 cột (`lib/public-site/noi-dung-trang.ts`); số tỉnh/thành có hạn, đây là bảng SO SÁNH đọc một lượt, cắt trang là giấu tỉnh đứng sau khỏi phép so. Rộng chứ không dài — bọc `.pub-nq-bang` (overflow-x:auto, tabIndex, role=region có tên)",
  "components/public/v3/sections/nha-dau-tu/chi-so/index.tsx":
    "trang /nha-dau-tu giao diện V3 (PS-v3 B1, 01/12/2026) — BẢNG CHỈ SỐ QUYẾT ĐỊNH do Admin nhập: schema Zod chặn CỨNG tối đa 20 dòng. ĐÃ có cách thu gọn riêng: hiện sẵn vài dòng đầu (mặc định 3, `soDongHienNgay`) và «Mở bảng đầy đủ» mở hết (checkbox + nhãn, không JS) nên không đổ hết ra một lượt; bảng này là bảng ĐỐI CHIẾU chỉ số/giá trị/nguồn/trạng thái — phân trang kiểu trang 1/2 là giấu chỉ số đang «Chưa công bố». Rộng chứ không dài — bọc `.pub-ndt-bang` (overflow-x:auto, tabIndex, role=region có tên)",
  "components/public/v3/sections/tin-tuc/markdown.tsx":
    "thân BÀI VIẾT giao diện V3 (PS-v3 B1, 01/12/2026) — cùng loại với `components/blog/markdown-renderer.tsx` của V2: bảng Markdown NẰM TRONG văn bản bài viết do người soạn viết, không phải danh sách đọc từ DB. Thẻ <table> ở đây CHỈ để bọc `.pub-tt-bang` (overflow-x:auto) cho khỏi tràn ngang ở 390px; phân trang một bảng vài dòng trong bài là giấu nội dung giữa chừng",
  "components/cham-cong/ui/bang-gio-ca.tsx":
    "bảng tra GIỜ CÁC CA — danh mục chốt cứng (21 mã), nằm trong <details> đóng sẵn; phân trang một bảng tra cứu là bắt người ta bấm sang trang để tìm nghĩa của một mã",
  "components/public/v3/sections/khoa-hoc/danh-sach/index.tsx":
    "trang /khoa-hoc giao diện V3 (PS-v3 B2, 01/12/2026) — cùng bảng và cùng lý do với `components/public/khoa-hoc/trang-danh-sach.tsx` của V2: bảng «Giải thưởng mỗi tháng» của giải nội bộ Sata Robo Championship là BẢNG NỘI DUNG chốt cứng (Nhất / Nhì / Ba / Khuyến khích, đọc từ cùng nguồn V2), không phải danh sách dữ liệu nên phân trang vài dòng là vô nghĩa",
  "app/(admin)/admin/quan-ly-chia-lead/lich-su/page.tsx":
    "ĐÃ có phân trang, nhưng PHÍA SERVER (skip/take + link Trước/Sau) — nhật ký pool chỉ có thêm không bao giờ bớt, cắt trang trong trình duyệt là phải tải cả sổ về trước",
  "app/(admin)/admin/cham-cong/danh-muc-ca/_components/template-editor.tsx":
    "bảng ĐOẠN CA bên trong form sửa một mã (tối đa 6 dòng, là ô nhập chứ không phải danh sách) — phân trang một form là vô nghĩa",
  "app/(admin)/admin/cham-cong/phan-ca/import/_components/mapping-table.tsx":
    "bảng ánh xạ tên = số người trên Sheet (19–20 dòng, nhóm theo khối CS1/CS2/HO) — phải nhìn HẾT một lượt để xác nhận từng người và thấy ai CHƯA ánh xạ; cắt trang là giấu mất đúng thứ người dùng đang phải soát trước khi bấm Áp",
  "app/(admin)/admin/bao-cao/phan-hoi-hop-thu/page.tsx":
    "hai bảng GỘP SẴN: một dòng cho mỗi người phụ trách, một dòng cho mỗi đơn vị — số dòng chặn bởi quy mô đội, không theo lượng hội thoại. Đây lại đúng là bảng phải nhìn HẾT một lượt: cắt trang là giấu mất người đang tồn nhiều khách chờ, tức giấu đúng thứ bảng sinh ra để phơi",
  "app/(admin)/admin/nhan-su/import/page.tsx":
    "bảng CHẠY THỬ của lượt nhập nhân sự — dựng sau sự cố 08/09/2026 (file 9 cột xoá trắng 3 cột ngày trên 9 hồ sơ PROD). Nó tồn tại ĐỂ người vận hành nhìn HẾT trước khi bấm Ghi thật, và mỗi dòng đỏ là một ô sắp mất dữ liệu; cắt trang là giấu đúng thứ nó sinh ra để phơi bày. Số dòng chặn bởi số hồ sơ THỰC SỰ ĐỔI, không phải số dòng file",
  "app/(admin)/admin/cham-cong/phan-ca/import/_components/result-diff-table.tsx":
    'bảng đối chiếu 15–21 MÃ CA (Sheet vs hệ thống) sau khi áp — số dòng chặn bởi danh mục mã ca, và đây là bằng chứng "khớp hay lệch" phải đọc trọn vẹn một lần; phân trang một bảng đối chiếu là giấu mất dòng lệch',
  "app/(admin)/admin/quan-ly-chia-lead/_components/pool-table.tsx":
    "một bảng = MỘT cơ sở, số dòng = số sale của cơ sở đó (thực tế 2–5). Phân trang ở đây là thêm thanh điều khiển vô nghĩa, mà đây lại đúng là bảng cần nhìn HẾT một lượt để tin là công bằng — cắt trang là giấu mất người đang bị tắt",
  "app/(admin)/admin/quan-ly-chia-lead/_components/so-chia.tsx":
    "ĐÃ có phân trang, nhưng PHÍA SERVER (skip/take + link Trước/Sau) chứ không bọc `PhanTrangBang` — sổ chia lead chỉ có thêm không bao giờ bớt, cắt trang trong trình duyệt là phải tải cả sổ về trước",
  "app/(admin)/admin/hoc-bu/_components/bang-can-bu.tsx":
    "ĐÃ có phân trang PHÍA SERVER (skip/take 5 dòng — chốt chủ dự án 29/09 — + `DieuHuongTrangLink` ở page.tsx) chứ không bọc `PhanTrangBang`: danh sách cần bù của cả cơ sở tăng theo mỗi buổi vắng, tải hết về trình duyệt rồi mới cắt là sai tầng",
  "app/(admin)/admin/ban-giao-lead/_components/chuyen-lead-form.tsx":
    "Danh sách CHỌN lead để chuyển (01/10/2026), không phải bảng tra cứu: cuộn trong khung cao 70vh, server cắt 300 lead đang mở, " +
    "và ô \"chọn tất cả\" phải chọn đúng tập ĐANG LỌC — chia trang thì người dùng tick ở trang 1 rồi tưởng đã chọn hết.",
  "app/(admin)/admin/hoc-bu/_components/bang-da-huy.tsx":
    "ĐÃ có phân trang PHÍA SERVER (skip/take theo ô Hiển thị + `DieuHuongTrangLink` ở page.tsx), cùng khuôn bảng Cần bù",
  "app/(admin)/admin/hoc-bu/lich-su-luot/_components/bang-lich-su.tsx":
    "ĐÃ có phân trang PHÍA SERVER (30 bút toán/trang cắt trong `docLichSuLuot` bằng skip/take + `DieuHuongTrangLink` ở `lich-su-luot/page.tsx`): lọc theo nguồn / học viên chạy trên TOÀN sổ rồi mới cắt trang, và phạm vi cơ sở ép ở truy vấn; bảng này chỉ VẼ một trang đã cắt",
  "app/(admin)/admin/courses/[id]/_components/hoc-bu-section.tsx":
    "bảng cấu hình = một dòng mỗi HỌC PHẦN của khoá (Sata 3–7: 4 dòng, khoá không chia học phần: 1 dòng) — số dòng chặn bởi giáo trình, và phải nhìn trọn để thấy tổng lượt bù",
  "app/(admin)/admin/orders/_components/them-con-dialog.tsx":
    "bảng XEM TRƯỚC của lượt thêm con — một dòng cho MỖI CON của đơn, tức 2–4 dòng. Số dòng " +
    "chặn bởi số con trong một gia đình, không theo lượng dữ liệu. Và đây đúng là bảng phải " +
    "nhìn HẾT một lượt trước khi bấm: nó nói con nào được giảm, con nào bị sửa đợt thu — cắt " +
    "trang là giấu đúng thứ màn này sinh ra để phơi.",
};

// `withFileTypes`: loại tệp có sẵn trong lượt đọc thư mục — không `statSync` từng tệp (29/10/2026: ca quét hết trần 5s khi hook chạy
// chung ~66 tệp test; chạy riêng 1,3s). Cùng tập tệp.
function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const m of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, m.name);
    if (m.isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/** Bỏ chú thích trước khi soi — `<table>` nằm trong JSDoc không phải một cái bảng. */
function boChuThich(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

const TEN_TUONG_DOI = (f: string) =>
  path.relative(ROOT, f).split(path.sep).join("/");

// Quét CÓ NHỚ: cả ba `it` đều gọi `fileCoBang()`, mà mỗi lượt là một lần duyệt đồng bộ
// toàn bộ `app/` + `components/` rồi đọc từng file. Chạy riêng thì ~1s, nhưng trong cả bộ
// (267 file test chạy song song) lượt thứ hai vượt trần 5s và test đỏ vì HẾT GIỜ chứ
// không phải vì có bảng thiếu phân trang — đúng kiểu đỏ giả làm người ta mất niềm tin vào
// test. Cây thư mục không đổi giữa các `it` nên nhớ lại là an toàn tuyệt đối.
// 29/10/2026: đọc tệp SONG SONG (`fs.promises`) thay vì tuần tự — lượt quét vẫn hết trần 5s khi hook chạy chung ~66 tệp test.
let _cache: string[] | null = null;
let _dangQuet: Promise<string[]> | null = null;

function fileCoBang(): string[] {
  if (!_cache) throw new Error("chưa quét — `beforeAll` phải chạy `quetFileCoBang()` trước");
  return _cache;
}

async function quetFileCoBang(): Promise<string[]> {
  const ung = GOC.flatMap((g) => walk(path.join(ROOT, g)))
    .filter((f) => !f.includes(".test."))
    .filter((f) => {
      const ten = TEN_TUONG_DOI(f);
      // Hai file ĐỊNH NGHĨA cỗ máy phân trang — chúng chứa `<table>` là đương nhiên.
      return !ten.endsWith("components/ui/bang-phan-trang.tsx") && !ten.endsWith("components/ui/phan-trang-bang.tsx");
    });
  const noiDung = await Promise.all(ung.map((f) => fs.promises.readFile(f, "utf8")));
  // Chỉ bóc chú thích tệp CÓ chuỗi `<table` / `<Table`: bóc chỉ XOÁ ký tự, và chú thích không chen được giữa tên thẻ JSX ⇒ tệp không
  // chứa chuỗi đó thì sau khi bóc cũng không chứa. Cùng kết luận, bớt việc.
  return ung
    .filter((_, i) => {
      const src = noiDung[i]!;
      return (src.includes("<table") || src.includes("<Table")) && /<table[\s>]|<Table[\s>]/.test(boChuThich(src));
    })
    .map(TEN_TUONG_DOI);
}

beforeAll(async () => {
  _dangQuet ??= quetFileCoBang();
  _cache = await _dangQuet;
});

describe("Mọi bảng dữ liệu đều có phân trang", () => {
  it("không file nào có <table> mà thiếu phân trang (trừ danh sách miễn trừ)", () => {
    const thieu = fileCoBang().filter((ten) => {
      if (ten in MIEN_TRU) return false;
      const src = fs.readFileSync(path.join(ROOT, ten), "utf8");
      // Tìm THẺ ĐANG DÙNG, không tìm tên: chỉ còn dòng `import` mà không còn thẻ thì bảng
      // đó KHÔNG hề phân trang — đột biến thử đã lọt đúng vì kiểm hớ chỗ này (12/08/2026).
      return !/<PhanTrangBang|<BangPhanTrang|<DieuHuongTrang/.test(src);
    });
    expect(
      thieu,
      `Bảng chưa phân trang (bọc <PhanTrangBang>, hoặc khai MIEN_TRU kèm lý do):\n  - ${thieu.join("\n  - ")}\n`,
    ).toEqual([]);
  });

  it("MIEN_TRU không có dòng chết (file đã xoá hoặc nay đã phân trang)", () => {
    // Danh sách miễn trừ không ai dọn thì lần sau nó che mất lỗi thật.
    const co = new Set(fileCoBang());
    const chet = Object.keys(MIEN_TRU).filter((ten) => {
      if (!co.has(ten)) return true;
      const src = fs.readFileSync(path.join(ROOT, ten), "utf8");
      return /<PhanTrangBang|<BangPhanTrang/.test(src);
    });
    expect(
      chet,
      `Dòng MIEN_TRU không còn cần thiết:\n  - ${chet.join("\n  - ")}\n`,
    ).toEqual([]);
  });

  it("mỗi dòng miễn trừ đều có lý do viết ra", () => {
    for (const [ten, lyDo] of Object.entries(MIEN_TRU)) {
      expect(lyDo.trim().length, `${ten} thiếu lý do`).toBeGreaterThan(15);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────
// Ba luật về VỎ của bảng — thêm 06/09/2026 sau khi chủ dự án báo "một số bảng bị mất một
// góc bên phải".
//
// Triệu chứng đó không đến từ cái bảng mà từ CÁI VỎ mỗi chỗ gọi tự dựng, và có đúng hai
// tổ hợp sinh ra nó:
//
//   1. Vùng cuộn TRÙNG với thẻ bo góc (`overflow-x-auto` cùng phần tử với `rounded-*`).
//      Viền vẽ theo border-box và không cuộn, còn nội dung bị cắt theo padding-box đã bo,
//      nên kéo ngang là dải nền `<thead>` bị vạt chéo ở góc. Đúng khuôn phải đẩy việc cuộn
//      xuống div con — `PhanTrangBang cuonNgang` làm sẵn việc đó.
//   2. `<table>` có `min-w-[Npx]` mà THIẾU `w-full`. Bảng co theo nội dung, nên khi thẻ
//      rộng hơn N thì bảng dừng ở N và chừa một dải nền trống bên phải: dải header và
//      đường kẻ hàng không chạm viền — nhìn đúng như mất một góc.
//
// Hai lỗi này im lặng tuyệt đối: không cảnh báo, không lỗi thời gian chạy, chỉ xấu. Vá
// từng chỗ thì lần thêm bảng thứ mười một lại tái phát, nên khoá bằng luật tĩnh.
describe("Vỏ bảng — không sinh ra 'mất góc bên phải'", () => {
  /** Dòng chứa `<PhanTrangBang`, kèm 3 dòng ngay trước để soi thẻ bọc. */
  function khoiPhanTrang(
    src: string,
  ): { truoc: string; dong: string; sau: string }[] {
    const dong = src.split("\n");
    const ra: { truoc: string; dong: string; sau: string }[] = [];
    for (let i = 0; i < dong.length; i++) {
      if (!/<PhanTrangBang[\s>]/.test(dong[i])) continue;
      ra.push({
        truoc: dong.slice(Math.max(0, i - 3), i).join("\n"),
        dong: dong[i],
        sau: dong.slice(i, Math.min(dong.length, i + 6)).join("\n"),
      });
    }
    return ra;
  }

  it("vùng cuộn không được trùng với thẻ bo góc", () => {
    const xau: string[] = [];
    for (const ten of fileCoBang()) {
      const src = boChuThich(fs.readFileSync(path.join(ROOT, ten), "utf8"));
      for (const k of khoiPhanTrang(src)) {
        // Bắt cả `overflow-auto`, không riêng `overflow-x-auto`: đổi sang tên khác mà vẫn đặt
        // vùng cuộn lên thẻ bo góc thì bệnh y nguyên, chỉ là test thôi nhìn thấy.
        //
        // NGOẠI LỆ CÓ NGUYÊN TẮC: thẻ đặt `max-h-*` là một HỘP CUỘN DỌC (xem trước file nhập,
        // danh sách chấm bài…), thường kèm `<thead sticky top-0>`. Ở đó vùng cuộn BẮT BUỘC nằm
        // trên chính thẻ giới hạn chiều cao — đẩy xuống div con là mất hàng tiêu đề dính. Bệnh
        // "mất góc phải" chỉ nói về bảng RỘNG cuộn ngang trong thẻ bo góc không giới hạn cao.
        const thePhamLoi = k.truoc
          .split("\n")
          .find(
            (d) =>
              /overflow-(?:x-)?auto/.test(d) &&
              /rounded-/.test(d) &&
              !/max-h-/.test(d),
          );
        if (thePhamLoi) xau.push(`${ten} — ${thePhamLoi.trim()}`);
      }
    }
    expect(
      xau,
      "Thẻ bọc bảng vừa `overflow-x-auto` vừa `rounded-*` ⇒ nội dung bị vạt góc khi kéo ngang.\n" +
        "Đổi thẻ sang `overflow-hidden` và cho `PhanTrangBang` prop `cuonNgang`:\n  - " +
        xau.join("\n  - ") +
        "\n",
    ).toEqual([]);
  });

  it("bảng cuộn ngang phải có w-full bên cạnh min-w", () => {
    const xau: string[] = [];
    for (const ten of fileCoBang()) {
      const src = boChuThich(fs.readFileSync(path.join(ROOT, ten), "utf8"));
      for (const k of khoiPhanTrang(src)) {
        if (!/cuonNgang/.test(k.dong)) continue;
        const the = k.sau.match(/<table className="([^"]*)"/);
        if (!the) continue;
        const cls = the[1];
        if (/min-w-\[/.test(cls) && !/\bw-full\b/.test(cls))
          xau.push(`${ten} — <table className="${cls}">`);
      }
    }
    expect(
      xau,
      "Bảng có `min-w-[…]` mà thiếu `w-full` ⇒ chừa dải trống bên phải khi thẻ rộng hơn:\n  - " +
        xau.join("\n  - ") +
        "\n",
    ).toEqual([]);
  });
});
