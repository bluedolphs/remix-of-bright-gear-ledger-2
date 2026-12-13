-- Jalankan seluruh isi file ini sekali di SQL editor
ALTER TABLE public.penjualan
  ADD COLUMN IF NOT EXISTS jasa_instalasi text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.buat_penjualan_online(
  p_nama TEXT, p_no_hp TEXT, p_email TEXT, p_alamat TEXT, p_kota TEXT,
  p_id_cabang TEXT, p_metode TEXT, p_items JSONB)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pelanggan TEXT;
  v_penjualan TEXT;
  v_item JSONB;
  v_stok INT;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang kosong';
  END IF;

  SELECT id_pelanggan INTO v_pelanggan FROM public.pelanggan WHERE no_hp = p_no_hp;
  IF v_pelanggan IS NULL THEN
    INSERT INTO public.pelanggan (nama_pelanggan, no_hp, email, alamat, kota)
    VALUES (p_nama, p_no_hp, p_email, p_alamat, p_kota)
    RETURNING id_pelanggan INTO v_pelanggan;
  END IF;

  INSERT INTO public.penjualan (id_pelanggan, id_cabang, kanal, metode_pembayaran, status)
  VALUES (v_pelanggan, p_id_cabang, 'Online', p_metode, 'Diproses')
  RETURNING id_penjualan INTO v_penjualan;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT jumlah INTO v_stok FROM public.stok
     WHERE id_cabang = p_id_cabang AND id_produk = v_item->>'id_produk' FOR UPDATE;
    IF COALESCE(v_stok, 0) < (v_item->>'jumlah')::INT THEN
      RAISE EXCEPTION 'Stok produk % di cabang % tidak cukup', v_item->>'id_produk', p_id_cabang;
    END IF;
    INSERT INTO public.detail_penjualan (id_penjualan, id_produk, jumlah, harga_satuan)
    SELECT v_penjualan, p.id_produk, (v_item->>'jumlah')::INT, p.harga_jual
      FROM public.produk p WHERE p.id_produk = v_item->>'id_produk' AND p.status = 'Aktif';
  END LOOP;

  RETURN v_penjualan;
END $$;

REVOKE ALL ON FUNCTION public.buat_penjualan_online(text,text,text,text,text,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buat_penjualan_online(text,text,text,text,text,text,text,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.buat_penjualan_dengan_instalasi(p_nama text, p_no_hp text, p_email text, p_alamat text, p_kota text, p_id_cabang text, p_metode text, p_items jsonb, p_jasa_instalasi text[])
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id text;
BEGIN
  -- Fungsi ini bisa dipanggil pengunjung, jadi semua masukan diperiksa di sini
  IF coalesce(length(trim(p_nama)), 0) NOT BETWEEN 2 AND 100
     OR coalesce(p_no_hp, '') !~ '^0[0-9]{8,13}$' THEN
    RAISE EXCEPTION 'Nama atau nomor HP tidak valid (HP diawali 0, 9-14 digit)';
  END IF;
  IF coalesce(length(p_email), 0) > 150 OR coalesce(p_email, '') !~ '^[^@ ]+@[^@ ]+[.][^@ ]+$'
     OR coalesce(length(trim(p_alamat)), 0) NOT BETWEEN 5 AND 250
     OR coalesce(length(trim(p_kota)), 0) NOT BETWEEN 2 AND 60 THEN
    RAISE EXCEPTION 'Email, alamat, atau kota tidak valid';
  END IF;
  IF p_metode IS NULL OR p_metode NOT IN ('Transfer Bank','QRIS','Kartu Kredit','Debit') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'Keranjang tidak valid';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_items) i
    LEFT JOIN public.produk p ON p.id_produk = i->>'id_produk' AND p.status = 'Aktif'
    WHERE p.id_produk IS NULL OR coalesce(i->>'jumlah', '') !~ '^([1-9]|1[0-9]|20)$'
  ) THEN
    RAISE EXCEPTION 'Produk tidak tersedia atau jumlah tidak valid';
  END IF;
  IF p_jasa_instalasi IS NULL OR NOT (p_jasa_instalasi <@ ARRAY['Instalasi AC','Instalasi TV','Instalasi Mesin Cuci']::text[])
     OR cardinality(p_jasa_instalasi) > 3 OR array_position(p_jasa_instalasi, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Pilihan instalasi tidak valid';
  END IF;

  v_id := public.buat_penjualan_online(p_nama,p_no_hp,p_email,p_alamat,p_kota,p_id_cabang,p_metode,p_items);
  UPDATE public.penjualan SET jasa_instalasi = ARRAY(SELECT DISTINCT unnest(p_jasa_instalasi)) WHERE id_penjualan = v_id;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.buat_penjualan_dengan_instalasi(text,text,text,text,text,text,text,jsonb,text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.buat_penjualan_dengan_instalasi(text,text,text,text,text,text,text,jsonb,text[]) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
