ALTER TABLE public.penjualan ADD COLUMN jasa_instalasi text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.penjualan ADD CONSTRAINT penjualan_jasa_instalasi_valid CHECK (jasa_instalasi <@ ARRAY['Instalasi AC','Instalasi TV','Instalasi Mesin Cuci']::text[] AND cardinality(jasa_instalasi) <= 3 AND array_position(jasa_instalasi, NULL) IS NULL);
CREATE FUNCTION public.buat_penjualan_dengan_instalasi(p_nama text, p_no_hp text, p_email text, p_alamat text, p_kota text, p_id_cabang text, p_metode text, p_items jsonb, p_jasa_instalasi text[]) RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_id text;
BEGIN
 IF p_jasa_instalasi IS NULL OR NOT (p_jasa_instalasi <@ ARRAY['Instalasi AC','Instalasi TV','Instalasi Mesin Cuci']::text[]) OR cardinality(p_jasa_instalasi) > 3 OR array_position(p_jasa_instalasi, NULL) IS NOT NULL THEN
  RAISE EXCEPTION 'Pilihan instalasi tidak valid';
 END IF;
 v_id := public.buat_penjualan_online(p_nama,p_no_hp,p_email,p_alamat,p_kota,p_id_cabang,p_metode,p_items);
 UPDATE public.penjualan SET jasa_instalasi = ARRAY(SELECT DISTINCT unnest(p_jasa_instalasi)) WHERE id_penjualan = v_id;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.buat_penjualan_dengan_instalasi(text,text,text,text,text,text,text,jsonb,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buat_penjualan_dengan_instalasi(text,text,text,text,text,text,text,jsonb,text[]) TO service_role;