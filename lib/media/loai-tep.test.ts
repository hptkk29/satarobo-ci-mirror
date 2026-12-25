import { describe, expect, it } from "vitest";
import { laVideoFile, laVideoUrl, VIDEO_MOI_LO_MAX } from "./loai-tep";

describe("loai-tep", () => {
  it("[LT-01] nhận video theo đuôi, kể cả URL ký có query", () => {
    expect(laVideoUrl("https://r2.x/uploads/videos/a.MP4")).toBe(true);
    expect(laVideoUrl("https://r2.x/a.mov?X-Amz-Signature=abc.jpg")).toBe(true);
    expect(laVideoUrl("https://r2.x/a.webm#t=1")).toBe(true);
  });
  it("[LT-02] ảnh và rỗng không phải video", () => {
    expect(laVideoUrl("https://r2.x/a.jpg")).toBe(false);
    expect(laVideoUrl("https://r2.x/a.jpg?x=b.mp4")).toBe(false);
    expect(laVideoUrl(null)).toBe(false);
    expect(laVideoUrl("")).toBe(false);
  });
  it("[LT-03] file chọn từ máy: theo MIME hoặc đuôi", () => {
    expect(laVideoFile({ name: "x.bin", type: "video/mp4" })).toBe(true);
    expect(laVideoFile({ name: "x.mov", type: "" })).toBe(true);
    expect(laVideoFile({ name: "x.png", type: "image/png" })).toBe(false);
    expect(VIDEO_MOI_LO_MAX).toBe(3);
  });
});
