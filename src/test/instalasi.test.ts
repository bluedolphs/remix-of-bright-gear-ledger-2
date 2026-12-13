import { describe, expect, it } from "vitest";
import { jasaInstalasiSchema } from "@/lib/instalasi";

describe("Pilihan instalasi checkout", () => {
  it("pesanan tanpa instalasi tetap valid", () => {
    expect(jasaInstalasiSchema.parse(undefined)).toEqual([]);
    expect(jasaInstalasiSchema.parse([])).toEqual([]);
  });
  it.each(["Instalasi AC", "Instalasi TV", "Instalasi Mesin Cuci"])("menerima layanan %s", (jasa) => {
    expect(jasaInstalasiSchema.parse([jasa])).toEqual([jasa]);
  });
  it("menerima beberapa layanan dalam satu pesanan", () => {
    expect(jasaInstalasiSchema.parse(["Instalasi AC", "Instalasi TV"])).toHaveLength(2);
  });
  it("menolak layanan tidak dikenal dan duplikat", () => {
    expect(jasaInstalasiSchema.safeParse(["Layanan lain"]).success).toBe(false);
    expect(jasaInstalasiSchema.safeParse(["Instalasi TV", "Instalasi TV"]).success).toBe(false);
  });
});