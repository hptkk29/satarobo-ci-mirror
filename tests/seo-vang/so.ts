/**
 * So hai bản chụp SEO (PS-v3 N-5b). CÁCH SO ĐÚNG: chụp TRƯỚC và SAU trên CÙNG MỘT môi trường (cùng bản dựng, cùng DB, cùng giờ),
 * rồi so hai bản chụp đó. `vang-v2.json` chỉ là bản THAM CHIẾU chụp từ TEST (30/11/2026), KHÔNG phải chuẩn tuyệt đối: dữ liệu (tin tức, tuyển dụng, khoá học)
 * và cờ của máy khác sẽ lệch dù không ai đổi mã, nên không dùng nó làm mốc `tat` cho máy khác. Xem README.md cùng thư mục. Dùng:
 *   pnpm exec tsx tests/seo-vang/so.ts <vang.json> <chup.json> --che-do=tat|bat [--duyet=tests/seo-vang/lech-da-duyet.json]
 * `tat`: cờ V3 TẮT ⇒ khớp tuyệt đối. `bat`: cờ BẬT ⇒ chỉ lệch có trong tệp «lệch đã duyệt». Mã thoát 0 = đạt, 1 = có lệch/lỗi, 2 = dùng sai.
 * Hai tệp có thể là bản đầy đủ (có khoá `golden`) hoặc chỉ khối golden. Không in giá trị gì ngoài khoá lệch + chuỗi SEO công khai.
 */
import { readFileSync } from "node:fs";
import { soVang, type TepLechDaDuyet } from "../../lib/seo/seo-vang";

const doc = (p: string) => {
  const j = JSON.parse(readFileSync(p, "utf8")) as { golden?: unknown };
  return (j.golden ?? j) as Parameters<typeof soVang>[0];
};

const args = process.argv.slice(2);
const vitri = args.filter((a) => !a.startsWith("--"));
const co = (ten: string) => args.find((a) => a.startsWith(`--${ten}=`))?.slice(ten.length + 3);
const che = co("che-do");
if (vitri.length !== 2 || (che !== "tat" && che !== "bat")) {
  console.error("Dùng: so.ts <vang.json> <chup.json> --che-do=tat|bat [--duyet=<tệp>]");
  process.exit(2);
}
const duyet = co("duyet") ? (JSON.parse(readFileSync(co("duyet")!, "utf8")) as TepLechDaDuyet) : { lech: [] };
const kq = soVang(doc(vitri[0]!), doc(vitri[1]!), che, duyet);
for (const d of kq.daDuyet) console.log(`đã duyệt: ${d}`);
for (const l of kq.loi) console.error(l);
console.log(`chế độ ${che}: ${kq.soLech} lệch, ${kq.daDuyet.length} đã duyệt, ${kq.loi.length} lỗi`);
process.exit(kq.loi.length === 0 ? 0 : 1);
