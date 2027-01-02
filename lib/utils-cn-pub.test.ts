// PS-v3 N-4 — cn() không được xoá `text-pub-<cỡ>` khi đi cùng `text-pub-<màu>` (S-2: tailwind-merge 3.5.0 coi hai loại cùng nhóm).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { twMerge } from "tailwind-merge";
import { describe, expect, it } from "vitest";
import { cn } from "./utils";
import { PUB_BIEN_MAU, PUB_KIEU_CHU } from "./public-site/tokens";

/** Tên lớp viết bằng gạch DƯỚI trong mã nguồn rồi đổi lại lúc chạy: Tailwind quét mọi tệp và sẽ phát tiện ích thật cho chuỗi lớp nguyên dạng (làm đổi CSS toàn site). */
const u = (s: string) => s.replace(/_/g, "-");
const COC = ["pub-hero", "pub-h2", "pub-body", "pub-small-sb", "pub-hero-m", "pub-btn-l"] as const;

describe("[PUB3-CN-01] text-pub-<cỡ> và text-pub-<màu> cùng tồn tại", () => {
  it("[PUB3-CN-01a] đủ cả cỡ và màu, mọi thứ tự — ĐÂY là ca twMerge mặc định làm mất", () => {
    expect(cn(u("text_pub_h2 text_pub_action"))).toBe(u("text_pub_h2 text_pub_action"));
    expect(cn(u("text_pub_action text_pub_h2"))).toBe(u("text_pub_action text_pub_h2"));
    expect(cn(u("text_pub_body text_pub_muted"))).toBe(u("text_pub_body text_pub_muted"));
    expect(cn(u("text_pub_muted"), u("text_pub_body"))).toBe(u("text_pub_muted text_pub_body"));
    // đối chứng: bản mặc định đúng là làm mất (nếu hết mất thì vá này thừa — gỡ).
    expect(twMerge(u("text_pub_h2 text_pub_action"))).toBe(u("text_pub_action"));
  });

  it.each(PUB_BIEN_MAU.map(([t]) => t.replace("color/", "")))("[PUB3-CN-01b] mọi tên màu %s giữ cùng một cỡ chữ", (mau) => {
    for (const co of COC) expect(cn(u(`text-${co} text_pub_${mau}`)), `${co}|${mau}`).toBe(u(`text-${co} text_pub_${mau}`));
  });

  it("[PUB3-CN-01c] hai cỡ cùng loại: cái sau thắng; hai màu: cái sau thắng; cỡ Tailwind thường bị cỡ pub đè", () => {
    expect(cn(u("text_pub_h2 text_pub_h1"))).toBe(u("text_pub_h1"));
    expect(cn(u("text_pub_ink text_pub_muted"))).toBe(u("text_pub_muted"));
    expect(cn(u("text-lg text_pub_h2"))).toBe(u("text_pub_h2"));
    expect(cn(u("text_pub_h2 text-lg"))).toBe("text-lg");
    expect(cn(u("text-red-500 text_pub_ink"))).toBe(u("text_pub_ink"));
    expect(cn(u("text_pub_ink text-red-500"))).toBe("text-red-500");
    expect(cn(u("text_pub_h2 text-red-500"))).toBe(u("text_pub_h2 text-red-500"));
  });

  it("[PUB3-CN-01d] tiện ích khác không bị đụng: leading/tracking/font-weight/biến thể", () => {
    expect(cn(u("text_pub_h2 leading-5 tracking-wide font-bold text_pub_ink"))).toBe(u("text_pub_h2 leading-5 tracking-wide font-bold text_pub_ink"));
    expect(cn(u("text_pub_h2 md:text_pub_h1 text_pub_ink md:text_pub_action"))).toBe(u("text_pub_h2 md:text_pub_h1 text_pub_ink md:text_pub_action"));
    expect(cn(u("p_pub_4 p_pub_6 rounded_pub_card bg_pub_surface"))).toBe(twMerge(u("p_pub_4 p_pub_6 rounded_pub_card bg_pub_surface")));
  });
});

describe("[PUB3-CN-02] cn() không đổi hành vi với lớp hiện có (không có `pub-`)", () => {
  const MAU_SO_SANH = [
    "px-2 px-4",
    "text-sm text-lg",
    "text-red-500 text-blue-500",
    "text-sm text-red-500",
    "text-base font-semibold text-muted-foreground",
    "bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2",
    "rounded-md rounded-lg border border-input bg-background",
    "text-[13px] text-[#fff] text-(--x) text-(length:--y)",
    "text-xs md:text-sm lg:text-base text-foreground dark:text-white",
    "text-center text-left text-primary-ink text-state-danger",
    "text-brand-orange text-sata-purple text-soft-yellow text-2xl text-4xl",
    "w-full max-w-md mx-auto flex items-center gap-2 gap-4",
    "text-pubx text-publish text-pub text-xpub",
  ];
  it.each(MAU_SO_SANH)("[PUB3-CN-02a] %s", (c) => {
    expect(cn(c)).toBe(twMerge(c));
  });
  it("[PUB3-CN-02b] clsx vẫn nhận mảng/đối tượng/falsy như cũ", () => {
    expect(cn("a", null, undefined, "", 0, ["c", { d: true, e: false }])).toBe("a c d");
  });
});

describe("[PUB3-CN-03] danh sách cỡ chữ trong lib/utils.ts khớp tokens.ts và ranh giới client", () => {
  const nguon = readFileSync(resolve(process.cwd(), "lib/utils.ts"), "utf8").replace(/\r\n/g, "\n");
  const khongChuThich = nguon.replace(/\/\*[\s\S]*?\*\//g, "");
  const khoi = /const CO_CHU_PUB = \[([\s\S]*?)\] as const;/.exec(khongChuThich);

  it("[PUB3-CN-03a] đúng 28 tên, đúng bằng text style trong tokens.ts (không thiếu, không thừa)", () => {
    expect(khoi).not.toBeNull();
    const co = [...khoi![1]!.matchAll(/"(pub-[a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(new Set(co).size).toBe(co.length);
    expect([...co].sort()).toEqual(PUB_KIEU_CHU.map((k) => `pub-${k.ten}`).sort());
  });

  it("[PUB3-CN-03b] lib/utils.ts KHÔNG import tokens.ts / mô-đun server-only (client import cn() ⇒ build đỏ nếu có, S-6)", () => {
    expect(khongChuThich).not.toMatch(/public-site|server-only|tokens/);
  });

  it("[PUB3-CN-03c] không tên text style nào trùng tên màu (lưới `PUB3-TW-01f` cùng ý) ⇒ phân loại cỡ/màu theo danh sách là đúng", () => {
    const mau = new Set(PUB_BIEN_MAU.map(([t]) => `pub-${t.replace("color/", "")}`));
    expect(PUB_KIEU_CHU.map((k) => `pub-${k.ten}`).filter((t) => mau.has(t))).toEqual([]);
  });
});
