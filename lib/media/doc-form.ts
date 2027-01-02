// lib/media/doc-form.ts — đọc thân multipart CÓ TRẦN TỔNG BYTE (kiểm toán L5 #1356 mục 1). `req.formData()` buffer CẢ thân trước khi mình kiểm kích thước tệp, và
// Content-Length có thể thiếu/nói dối (chunked) ⇒ kẻ gửi thân khổng lồ ăn RAM tiến trình. Ở đây: đếm byte THỰC NHẬN theo stream, vượt trần thì HUỶ stream ngay
// (không đọc tiếp) rồi mới tách phần multipart từ đúng số byte đã nhận.
import { MediaError } from "./store";

export async function docByteCoTran(req: Request, toiDa: number): Promise<Uint8Array> {
  const len = Number(req.headers.get("content-length") ?? "NaN");
  if (Number.isFinite(len) && len > toiDa) {
    await req.body?.cancel().catch(() => undefined);
    throw new MediaError("TOO_LARGE", "Thân yêu cầu quá lớn");
  }
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const manh: Uint8Array[] = [];
  let tong = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    tong += value.byteLength;
    if (tong > toiDa) {
      await reader.cancel().catch(() => undefined);
      throw new MediaError("TOO_LARGE", "Thân yêu cầu quá lớn");
    }
    manh.push(value);
  }
  return Buffer.concat(manh);
}

/** Multipart → FormData, đọc có trần. Sai dạng ⇒ INVALID_FILE; quá trần ⇒ TOO_LARGE. */
export async function docFormCoTran(req: Request, toiDa: number): Promise<FormData> {
  const kieu = req.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(kieu)) throw new MediaError("INVALID_FILE", "Cần multipart/form-data");
  const bytes = await docByteCoTran(req, toiDa);
  try {
    return await new Response(bytes as unknown as BodyInit, { headers: { "content-type": kieu } }).formData();
  } catch {
    throw new MediaError("INVALID_FILE", "Thân multipart không hợp lệ");
  }
}
