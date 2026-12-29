// @vitest-environment node
// Ca [TRG-ACT-*] — `enqueueAccountActivated` phải escape tên người gõ trong phần HTML (bản text giữ chữ thô).
import { beforeEach, describe, expect, it, vi } from "vitest";

const enqueueEmail = vi.fn(async (_i: unknown) => ({ id: "x" }));
vi.mock("./queue", () => ({ enqueueEmail: (i: unknown) => enqueueEmail(i) }));

import { enqueueAccountActivated } from "./triggers";

const xss = `<script>alert(1)</script><img src=x onerror=alert(2)>"'&`;
const goi = () => enqueueEmail.mock.calls[0]![0] as { bodyHtml: string; bodyText: string; vars: Record<string, string> };

describe("[TRG-ACT-01] escape HTML", () => {
  beforeEach(() => enqueueEmail.mockClear());
  it("bodyHtml + childPartHtml không chứa thẻ do người gõ", async () => {
    await enqueueAccountActivated({ to: "a@b.vn", parentName: xss, childName: xss });
    const c = goi();
    expect(c.bodyHtml).not.toMatch(/<script|<img src=x/i);
    expect(c.bodyHtml).toContain("&lt;script&gt;");
    expect(c.vars.childPartHtml).not.toMatch(/<script|<img/i);
    expect(c.vars.childPartHtml).toContain("&lt;script&gt;");
  });
  it("bản text và childPart giữ chữ thô (không &amp;)", async () => {
    await enqueueAccountActivated({ to: "a@b.vn", parentName: "A & B", childName: "C & D" });
    const c = goi();
    expect(c.bodyText).toContain("Chào A & B,");
    expect(c.vars.childPart).toBe(" của bé C & D");
    expect(c.bodyHtml).toContain("A &amp; B");
  });
  it("tên bình thường: nội dung HTML không đổi so với trước", async () => {
    await enqueueAccountActivated({ to: "a@b.vn", parentName: "Lan", childName: "Bin" });
    const c = goi();
    expect(c.bodyHtml).toContain("Chào <b>Lan</b>,");
    expect(c.vars.childPartHtml).toBe(" của bé <b>Bin</b>");
  });
});
