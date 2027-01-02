import type { ComponentType } from "react";
import type { MonQua } from "@/lib/goc-gia-dinh/hop-dong";

/**
 * Renderer là component KHÔNG nhận dữ liệu của gia đình từ máy chủ. Cá nhân hoá (tên gọi, kết quả DISC) chỉ được làm ở TRÌNH DUYỆT từ dữ liệu
 * đang nằm trên máy phụ huynh — không đưa lên URL, không lưu máy chủ. Muốn in: mỗi trang A4 là một khối class `ggd-trang-in`.
 */
export type RendererMonQua = ComponentType<{ mon: MonQua }>;
