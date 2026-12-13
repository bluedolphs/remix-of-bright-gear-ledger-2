import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, MapPin, Phone, Wrench } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cabangQuery } from "@/lib/katalog";

export const Route = createFileRoute("/instalasi")({
  head: () => ({
    meta: [
      { title: "Jasa Instalasi AC, TV & Mesin Cuci — Nusa Elektronika" },
      { name: "description", content: "Konsultasikan pemasangan AC, TV, dan mesin cuci dengan cabang Nusa Elektronika pilihan Anda." },
      { property: "og:title", content: "Jasa Instalasi — Nusa Elektronika" },
      { property: "og:description", content: "Layanan pemasangan AC, TV, dan mesin cuci melalui cabang Nusa Elektronika." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(cabangQuery),
  component: InstalasiPage,
});

const LAYANAN = [
  { nama: "Instalasi AC", gambar: "ktg04", deskripsi: "Konsultasi posisi unit indoor dan outdoor, jalur pipa, serta kebutuhan pemasangan AC.", rincian: "Pemasangan unit & pemeriksaan fungsi" },
  { nama: "Instalasi TV", gambar: "ktg01", deskripsi: "Konsultasi penempatan televisi, pemasangan bracket, dan pengaturan awal perangkat.", rincian: "Penempatan TV & pengaturan awal" },
  { nama: "Instalasi Mesin Cuci", gambar: "ktg03", deskripsi: "Konsultasi penempatan mesin, sambungan air, dan saluran pembuangan sesuai kondisi rumah.", rincian: "Sambungan air & uji fungsi" },
];

function InstalasiPage() {
  const { data: cabang } = useSuspenseQuery(cabangQuery);
  const [layanan, setLayanan] = useState("Instalasi AC");
  const [idCabang, setIdCabang] = useState("");
  const pilihan = cabang.find((c) => c.id_cabang === idCabang);

  return (
    <SiteLayout>
      <section className="border-b bg-secondary">
        <div className="mx-auto max-w-7xl px-4 py-12">
          <p className="eyebrow">Nusa Elektronika · Layanan rumah</p>
          <h1 className="mt-3 text-4xl font-black sm:text-5xl">Jasa instalasi</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">Dari pemasangan hingga perangkat siap digunakan. Temukan layanan untuk elektronik Anda dan konsultasikan dengan cabang terdekat.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10">
        <h2 className="text-2xl font-extrabold">Layanan pemasangan</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {LAYANAN.map((item) => (
            <article key={item.nama} className="surface-card flex flex-col overflow-hidden">
              <img src={`/images/kategori/${item.gambar}.jpg`} alt={item.nama.replace("Instalasi ", "")} width={816} height={816} className="aspect-[4/3] w-full object-cover" />
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl font-extrabold">{item.nama}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{item.deskripsi}</p>
                <p className="mt-4 flex gap-2 text-sm"><Check className="size-4 shrink-0 text-primary" />{item.rincian}</p>
                <Button asChild variant="outline" className="mt-6 w-full">
                  <a href="#konsultasi" onClick={() => setLayanan(item.nama)}><Wrench /> Pilih layanan</a>
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="konsultasi" className="scroll-mt-32 border-y bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-2">
          <div>
            <p className="eyebrow">Konsultasi pemasangan</p>
            <h2 className="mt-2 text-3xl font-extrabold">Hubungi cabang pilihan Anda</h2>
            <p className="mt-4 max-w-lg text-muted-foreground">Biaya, cakupan layanan, kebutuhan material, dan jadwal pemasangan dikonfirmasi oleh cabang sesuai produk serta kondisi lokasi.</p>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="layanan">Jenis layanan</Label>
              <Select value={layanan} onValueChange={setLayanan}>
                <SelectTrigger id="layanan" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{LAYANAN.map((item) => <SelectItem key={item.nama} value={item.nama}>{item.nama}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cabang-instalasi">Cabang toko</Label>
              <Select value={idCabang} onValueChange={setIdCabang}>
                <SelectTrigger id="cabang-instalasi" className="w-full"><SelectValue placeholder="Pilih cabang" /></SelectTrigger>
                <SelectContent>{cabang.map((c) => <SelectItem key={c.id_cabang} value={c.id_cabang}>{c.nama_cabang} · {c.kota}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {pilihan && (
              <div className="space-y-3 border-t pt-4" aria-live="polite">
                <p className="font-semibold">{layanan} · {pilihan.nama_cabang}</p>
                <p className="flex gap-2 text-sm text-muted-foreground"><MapPin className="size-4 shrink-0" />{pilihan.alamat}</p>
                <p className="text-sm text-muted-foreground">{pilihan.jam_operasional}</p>
                {pilihan.telepon && <Button asChild size="lg" className="w-full"><a href={`tel:${pilihan.telepon.replace(/[^+\d]/g, "")}`}><Phone /> Hubungi {pilihan.telepon}</a></Button>}
              </div>
            )}
            {cabang.length === 0 && <p className="text-sm text-muted-foreground">Informasi cabang belum tersedia. Silakan coba kembali nanti.</p>}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}