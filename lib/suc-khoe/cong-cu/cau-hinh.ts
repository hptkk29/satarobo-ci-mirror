/**
 * Hằng bật/tắt RIÊNG cho phần diễn giải BMI-theo-tuổi và chiều cao-theo-tuổi của trẻ bằng bảng WHO (`who/`).
 * ⚠️ Owner/chuyên gia quyết giữ hay tắt TRƯỚC khi bật `GOC_GIA_DINH_V2_ENABLED` trên PROD.
 * `false` ⇒ ẩn công cụ «Chiều cao theo tuổi»; BMI trẻ chỉ còn BMI thô + lời giải thích giới hạn của động cơ.
 */
export const HIEN_THI_CHUAN_WHO: boolean = true;
