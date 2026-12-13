import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Minus, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SiteLayout } from "@/components/site/SiteLayout";
import { IdChip } from "@/components/site/IdChip";
import { useCart } from "@/lib/cart";
import { cabangQuery } from "@/lib/katalog";
import { formatRupiah } from "@/lib/format";
import { JASA_INSTALASI, type JasaInstalasi } from "@/lib/instalasi";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const supabase = createClient(supabaseUrl, supabaseKey);

export const Route = createFileRoute("/keranjang")({
  head: () => ({
    meta: [
      { title: "Keranjang & Checkout — Nusa Elektronika" },
      { name: "description", content: "Periksa keranjang belanja dan selesaikan pesanan online." },
      { property: "og:title", content: "Keranjang & Checkout — Nusa Elektronika" },
      { property: "og:description", content: "Periksa keranjang belanja dan selesaikan pesanan online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: KeranjangPage,
});

const METODE = ["Transfer Bank", "QRIS", "Kartu Kredit", "Debit"] as const;

type CheckoutInput = {
  nama: string;
  no_hp: string;
  email: string;
  alamat: string;
  kota: string;
  id_cabang: string;
  metode: (typeof METODE)[number];
  jasa_instalasi: JasaInstalasi[];
  items: { id_produk: string; jumlah: number; harga_jual: number }[];
};

async function simpanPesananLangsung(data: CheckoutInput): Promise<
  | { ok: true; id_penjualan: string }
  | { ok: false; pesan: string }
> {
  const nama = data.nama.trim();
  const noHp = data.no_hp.trim();
  const email = data.email.trim();
  const alamat = data.alamat.trim();
  const kota = data.kota.trim();

  if (!nama || !noHp || !email || !alamat || !kota || data.items.length === 0) {
    return { ok: false, pesan: "Data belum lengkap atau tidak valid. Periksa kembali formulir." };
  }

  // 1. Cek pelanggan berdasarkan no_hp; jika belum ada, buat baru
  let idPelanggan: string | null = null;
  const { data: existingPelanggan } = await supabase
    .from("pelanggan")
    .select("*")
    .eq("no_hp", noHp)
    .maybeSingle();

  if (existingPelanggan) {
    const row = existingPelanggan as Record<string, unknown>;
    idPelanggan = (row.id_pelanggan as string) ?? (row.id as string);
  } else {
    const kodePelanggan = `PLG${Date.now().toString().slice(-6)}`;
    const { data: insertedPelanggan, error: errPelanggan } = await supabase
      .from("pelanggan")
      .insert({
        id_pelanggan: kodePelanggan,
        nama_pelanggan: nama,
        no_hp: noHp,
        email,
        alamat,
        kota,
      })
      .select()
      .single();

    if (errPelanggan) {
      return { ok: false, pesan: `Gagal menyimpan pelanggan: ${errPelanggan.message}` };
    }
    const row = insertedPelanggan as Record<string, unknown>;
    idPelanggan = (row.id_pelanggan as string) ?? (row.id as string) ?? kodePelanggan;
  }

  // 2. Insert ke tabel penjualan
  const totalBelanja = data.items.reduce((acc, item) => acc + item.harga_jual * item.jumlah, 0);
  const idPenjualan = `PJL${Date.now().toString().slice(-6)}`;

  const payloadPenjualan: Record<string, unknown> = {
    id_penjualan: idPenjualan,
    id_pelanggan: idPelanggan,
    id_cabang: data.id_cabang,
    kanal: "Online",
    metode_pembayaran: data.metode,
    status: "Baru",
    total: totalBelanja,
  };
  if (data.jasa_instalasi.length > 0) {
    payloadPenjualan.jasa_instalasi = data.jasa_instalasi.join(", ");
  }

  const { error: errPenjualan } = await supabase.from("penjualan").insert(payloadPenjualan);
  if (errPenjualan) {
    return { ok: false, pesan: `Gagal membuat pesanan: ${errPenjualan.message}` };
  }

  // 3. Insert ke tabel detail_penjualan
  const detailRows = data.items.map((item, idx) => ({
    id_detail_penjualan: `DTL${Date.now().toString().slice(-5)}${idx + 1}`,
    id_penjualan: idPenjualan,
    id_produk: item.id_produk,
    jumlah: item.jumlah,
    harga_satuan: item.harga_jual,
    subtotal: item.harga_jual * item.jumlah,
  }));

  const { error: errDetail } = await supabase.from("detail_penjualan").insert(detailRows);
  if (errDetail) {
    return { ok: false, pesan: `Gagal menyimpan detail pesanan: ${errDetail.message}` };
  }

  return { ok: true, id_penjualan: idPenjualan };
}

function KeranjangPage() {
  const { items, total, setJumlah, remove, clear } = useCart();
  const { data: cabang } = useQuery(cabangQuery);
  const navigate = useNavigate();
  const pesanan = useMutation({ mutationFn: simpanPesananLangsung });
  const loading = pesanan.isPending;
  const [jasaInstalasi, setJasaInstalasi] = useState<JasaInstalasi[]>([]);
  const [form, setForm] = useState({
    nama: "",
    no_hp: "",
    email: "",
    alamat: "",
    kota: "",
    id_cabang: "CBG01",
    metode: "Transfer Bank" as (typeof METODE)[number],
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await pesanan.mutateAsync({
        ...form,
        jasa_instalasi: jasaInstalasi,
        items: items.map((i) => ({
          id_produk: i.id_produk,
          jumlah: i.jumlah,
          harga_jual: i.harga_jual,
        })),
      });
      if (!res.ok) {
        toast.error(res.pesan);
        return;
      }
      await navigate({ to: "/pesanan/$id", params: { id: res.id_penjualan } });
      clear();
    } catch (err) {
      toast.error("Data belum lengkap atau tidak valid. Periksa kembali formulir.");
      console.error(err);
    }
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-7xl px-4 py-10">
        <p className="eyebrow">penjualan + detail_penjualan</p>
        <h1 className="mt-1 text-4xl font-black">Keranjang</h1>

        {items.length === 0 ? (
          <div className="surface-card mt-8 p-12 text-center">
            <p className="text-lg">Keranjang masih kosong.</p>
            <Button asChild className="mt-4"><Link to="/produk">Mulai belanja</Link></Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_420px]">
            <div className="surface-card divide-y">
              {items.map((i) => (
                <div key={i.id_produk} className="flex items-center gap-4 p-4">
                  <img src={i.gambar_url ?? ""} alt="" width={816} height={816} className="size-20 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <IdChip id={i.id_produk} />
                    <p className="mt-1 truncate font-semibold">{i.nama_produk}</p>
                    <p className="text-sm text-muted-foreground">{formatRupiah(i.harga_jual)} / unit</p>
                  </div>
                  <div className="flex items-center rounded-md border">
                    <Button variant="ghost" size="icon" aria-label="Kurangi" onClick={() => setJumlah(i.id_produk, i.jumlah - 1)}><Minus /></Button>
                    <span className="w-8 text-center font-mono text-sm">{i.jumlah}</span>
                    <Button variant="ghost" size="icon" aria-label="Tambah" onClick={() => setJumlah(i.id_produk, Math.min(20, i.jumlah + 1))}><Plus /></Button>
                  </div>
                  <p className="w-32 text-right font-semibold">{formatRupiah(i.harga_jual * i.jumlah)}</p>
                  <Button variant="ghost" size="icon" aria-label="Hapus" onClick={() => remove(i.id_produk)}><Trash2 /></Button>
                </div>
              ))}
              <div className="flex items-center justify-between p-4">
                <span className="text-muted-foreground">Total</span>
                <span className="price-tag text-2xl">{formatRupiah(total)}</span>
              </div>
            </div>

            <form onSubmit={onSubmit} className="surface-card space-y-4 p-6">
              <h2 className="text-xl font-extrabold">Data pemesan</h2>
              <p className="text-sm text-muted-foreground">
                Disimpan ke tabel <span className="font-mono">pelanggan</span>. Jika nomor HP sudah terdaftar, ID pelanggan lama dipakai.
              </p>
              <div className="space-y-1.5"><Label htmlFor="nama">Nama lengkap</Label><Input id="nama" required value={form.nama} onChange={set("nama")} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="hp">No. HP</Label><Input id="hp" required placeholder="08xxxxxxxxxx" value={form.no_hp} onChange={set("no_hp")} /></div>
                <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={form.email} onChange={set("email")} /></div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="alamat">Alamat pengiriman</Label><Input id="alamat" required value={form.alamat} onChange={set("alamat")} /></div>
              <div className="space-y-1.5"><Label htmlFor="kota">Kota</Label><Input id="kota" required value={form.kota} onChange={set("kota")} /></div>
              <div className="space-y-1.5">
                <Label>Dikirim dari cabang</Label>
                <Select value={form.id_cabang} onValueChange={(v) => setForm((f) => ({ ...f, id_cabang: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(cabang ?? []).map((c) => (
                      <SelectItem key={c.id_cabang} value={c.id_cabang}>{c.id_cabang} · {c.nama_cabang}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Metode pembayaran</Label>
                <Select value={form.metode} onValueChange={(v) => setForm((f) => ({ ...f, metode: v as (typeof METODE)[number] }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METODE.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <fieldset className="space-y-3 rounded-md border bg-muted/40 p-4">
                <legend className="px-1 font-semibold">Jasa instalasi (opsional)</legend>
                <p className="text-sm text-muted-foreground">Pilih layanan yang dibutuhkan. Biaya belum termasuk total barang dan akan dikonfirmasi cabang sebelum pemasangan.</p>
                {JASA_INSTALASI.map((jasa) => (
                  <label key={jasa} className="flex cursor-pointer items-center gap-3 rounded-md border bg-card p-3 text-sm">
                    <input type="checkbox" className="size-4 accent-primary" checked={jasaInstalasi.includes(jasa)} disabled={loading}
                      onChange={(e) => setJasaInstalasi((prev) => e.target.checked ? [...prev, jasa] : prev.filter((x) => x !== jasa))} />
                    <Wrench className="size-4 text-primary" />{jasa}
                  </label>
                ))}
                <p className="text-xs text-muted-foreground">Tidak memilih layanan? Pesanan diproses tanpa instalasi.</p>
              </fieldset>
              <Button type="submit" variant="hero" size="xl" className="w-full" disabled={loading}>
                {loading ? "Memproses..." : `Buat pesanan · ${formatRupiah(total)}`}
              </Button>
            </form>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
