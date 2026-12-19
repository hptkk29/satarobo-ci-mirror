/**
 * Phân biệt các thẻ câu đố CHỈ bằng dữ liệu đã có ở `cau-do-mau.ts` (hai câu cùng nhóm «Quy luật»): đề viết dạng «câu hỏi␠␠dãy» thì thẻ bày
 * đuôi của dãy; câu không có dãy thì một biểu tượng riêng; dòng dưới tên nhóm là chính câu hỏi trong đề.
 */
import { Code2, Grid2x2, Lightbulb, Star, type LucideIcon } from "lucide-react";
import type { CauDoMau } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";

const BIEU_TUONG: Readonly<Record<string, LucideIcon>> = { "day-so": Grid2x2, "ai-nuoi-ca": Lightbulb, "robot-giay": Code2, "hinh-lap": Star };

export function tomTatCauDo(c: CauDoMau): { hoi: string; day: string | null } {
  const [hoi = c.de, day] = c.de.split(/\s{2,}/);
  const duoi = day?.split(/\s+/).slice(-5).join(" ").replace(/^·\s*/, "") ?? null;
  return { hoi, day: duoi };
}

export const bieuTuongCauDo = (c: CauDoMau): LucideIcon => BIEU_TUONG[c.id] ?? Grid2x2;
