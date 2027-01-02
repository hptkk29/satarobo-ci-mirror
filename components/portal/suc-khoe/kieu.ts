/** Kiểu nút/ô dùng chung cho phần viết tay của sổ sức khỏe trong cổng (vùng chạm ≥ 44px). */
const NUT = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-60";
export const NUT_CHINH = `${NUT} bg-[var(--sr-purple,#620c8b)] text-white`;
export const NUT_PHU = `${NUT} border border-border bg-card text-foreground`;
export const NUT_XOA = `${NUT} bg-[#a3262a] text-white`;
export const O_CHON = "min-h-11 w-full rounded-[10px] border border-border bg-card px-3 text-base font-normal text-foreground";
export const THE = "flex flex-col gap-3 rounded-[22px] border border-border bg-card p-4 text-foreground sm:p-5";
const NUT_TO = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold disabled:opacity-60";
export const NUT_CAM = `${NUT_TO} bg-[#f97316] text-[#241133]`;
export const NUT_VIEN = `${NUT_TO} border border-border bg-card text-[var(--sr-purple-text,#620c8b)]`;
