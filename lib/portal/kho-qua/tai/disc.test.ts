/** [HF6-W1-KHO-TAI] Nguồn tải DISC cắm vào hợp đồng W5: whitelist khớp, phục vụ đúng byte, tệp lạ ⇒ null. */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { laTenTepHopLe, type TepTai } from "../hop-dong";
import { nguonTaiMon } from "./index";
import { TAI_DISC } from "./disc";

describe("[HF6-W1-KHO-TAI-01] đăng ký với registry của W5", () => {
  it("chỉ the-suu-tam và hinh-nen có nguồn tải; món chỉ-xem thì không", () => {
    expect(nguonTaiMon("disc", "the-suu-tam")).not.toBeNull();
    expect(nguonTaiMon("disc", "hinh-nen")).not.toBeNull();
    for (const id of ["ho-so-robot", "cam-nang", "14-thu-thach", "constructor", "__proto__"]) expect(nguonTaiMon("disc", id), id).toBeNull();
  });
  it("whitelist: thẻ 4 ảnh Robot; hình nền 4 ảnh Robot + 12 sticker; mọi tên đúng khuôn URL", () => {
    expect(TAI_DISC["the-suu-tam"]!.tep).toHaveLength(4);
    expect(TAI_DISC["hinh-nen"]!.tep).toHaveLength(4 + STICKER.length);
    for (const nt of Object.values(TAI_DISC)) for (const t of nt.tep) expect(laTenTepHopLe(t), t).toBe(true);
  });
});

describe("[HF6-W1-KHO-TAI-02] phucVu", () => {
  it("ảnh Robot và sticker trả WebP thật, kèm tên tải sạch", async () => {
    const r = (await TAI_DISC["the-suu-tam"]!.phucVu("robot-d.webp")) as Extract<TepTai, { contentType: string }> | null;
    expect(r?.contentType).toBe("image/webp");
    expect(r?.tenTai).toBe("robot-d.webp");
    expect(Buffer.from(r!.duLieu as Uint8Array).subarray(8, 12).toString("latin1")).toBe("WEBP");
    const s = (await TAI_DISC["hinh-nen"]!.phucVu(STICKER[0]!.tep)) as Extract<TepTai, { tenTai: string }> | null;
    expect(s?.tenTai).toBe(`satarobo-${STICKER[0]!.tep}`);
  });
  it("tên ngoài danh sách (kể cả kiểu duyệt thư mục) ⇒ null, không đọc đĩa", async () => {
    for (const t of ["../../package.json", "robot-d.webp/..", "ROBOT-D.WEBP", "khong-co.webp", ""]) expect(await TAI_DISC["hinh-nen"]!.phucVu(t), t).toBeNull();
  });
});
