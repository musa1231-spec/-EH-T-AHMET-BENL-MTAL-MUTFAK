'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function ozetKaydet(
  yil: number,
  ay: number,
  data: {
    gelen_odenek: number
    ogrenci_dagitim_yuzdesi: number
    ogretmen_dagitim_yuzdesi: number
    notlar?: string | null
  }
) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('muhasebe_ozetler')
    .upsert({ yil, ay, ...data }, { onConflict: 'yil,ay' })
  if (error) return { hata: error.message }
  revalidatePath('/muhasebe')
  return { ok: true }
}

export async function giderEkle(data: {
  yil: number
  ay: number
  gider_turu: string
  aciklama: string
  miktar: number
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('muhasebe_giderler').insert(data)
  if (error) return { hata: error.message }
  revalidatePath('/muhasebe')
  return { ok: true }
}

export async function giderGuncelle(
  id: string,
  data: { gider_turu: string; aciklama: string; miktar: number }
) {
  const supabase = await createClient()
  const { error } = await supabase.from('muhasebe_giderler').update(data).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/muhasebe')
  return { ok: true }
}

export async function giderSil(id: string) {
  const supabase = await createClient()
  await supabase.from('muhasebe_giderler').delete().eq('id', id)
  revalidatePath('/muhasebe')
}

export async function soforEkle(data: {
  sofor_adi: string
  aylik_ucret: number
  notlar?: string
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('sofor_ucretleri').insert(data)
  if (error) return { hata: error.message }
  revalidatePath('/muhasebe')
  return { ok: true }
}

export async function soforGuncelle(
  id: string,
  data: { sofor_adi: string; aylik_ucret: number; aktif_mi: boolean; notlar?: string }
) {
  const supabase = await createClient()
  const { error } = await supabase.from('sofor_ucretleri').update(data).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/muhasebe')
  return { ok: true }
}

export async function soforSil(id: string) {
  const supabase = await createClient()
  await supabase.from('sofor_ucretleri').delete().eq('id', id)
  revalidatePath('/muhasebe')
}

export async function yevmiyeKaydet(
  yil: number,
  ay: number,
  kayitlar: { ogrenci_id: string; gun_sayisi: number }[]
) {
  const supabase = await createClient()
  await supabase.from('ogrenci_yevmiye_kayitlari').delete().eq('yil', yil).eq('ay', ay)
  const aktifler = kayitlar.filter(k => k.gun_sayisi > 0)
  if (aktifler.length > 0) {
    const { error } = await supabase
      .from('ogrenci_yevmiye_kayitlari')
      .insert(aktifler.map(k => ({ yil, ay, ...k })))
    if (error) return { hata: error.message }
  }
  revalidatePath('/muhasebe')
  return { ok: true }
}
