'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function uretimKaydiOlustur(payload: {
  tarih: string
  asci_id: string
  yardimci_ids: string[]
  ogretmen_ids: string[]
  ogrenci_notu: string
  uretilen_yemekler: string
  notlar: string
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('uretim_kayitlari').insert({
    tarih: payload.tarih,
    asci_id: payload.asci_id,
    yardimci_ids: payload.yardimci_ids,
    ogretmen_ids: payload.ogretmen_ids,
    ogrenci_notu: payload.ogrenci_notu || null,
    uretilen_yemekler: payload.uretilen_yemekler || null,
    notlar: payload.notlar || null,
  })
  if (error) return { hata: error.message }
  revalidatePath('/uretim-kayitlari')
  return { basarili: true }
}

export async function uretimKaydiGuncelle(id: string, payload: {
  tarih: string
  asci_id: string
  yardimci_ids: string[]
  ogretmen_ids: string[]
  ogrenci_notu: string
  uretilen_yemekler: string
  notlar: string
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('uretim_kayitlari').update({
    tarih: payload.tarih,
    asci_id: payload.asci_id,
    yardimci_ids: payload.yardimci_ids,
    ogretmen_ids: payload.ogretmen_ids,
    ogrenci_notu: payload.ogrenci_notu || null,
    uretilen_yemekler: payload.uretilen_yemekler || null,
    notlar: payload.notlar || null,
  }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/uretim-kayitlari')
  return { basarili: true }
}

export async function uretimKaydiSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('uretim_kayitlari').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/uretim-kayitlari')
  return { basarili: true }
}
