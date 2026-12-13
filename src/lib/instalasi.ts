import { z } from "zod";

export const JASA_INSTALASI = ["Instalasi AC", "Instalasi TV", "Instalasi Mesin Cuci"] as const;
export type JasaInstalasi = (typeof JASA_INSTALASI)[number];
export const jasaInstalasiSchema = z.array(z.enum(JASA_INSTALASI)).max(3)
  .refine((items) => new Set(items).size === items.length, "Layanan tidak boleh berulang")
  .default([]);