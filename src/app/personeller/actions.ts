'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function personelEkle(formData: FormData) {
  const supabase = await createClient()
  const maasStr = formData.get('maas') as string
  const ekDersStr = formData.get('ek_ders') as string
  const { error } = await supabase.from('personeller').insert({
    ad_soyad: formData.get('ad_soyad') as string,
    gorev: formData.get('gorev') as string,
    calisma_sekli: (formData.get('calisma_sekli') as string) || null,
    telefon: (formData.get('telefon') as string) || null,
    maas: maasStr ? parseFloat(maasStr) : null,
    ek_ders: ekDersStr ? parseFloat(ekDersStr) : null,
    notlar: (formData.get('notlar') as string) || null,
  })
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function personelGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()
  const maasStr = formData.get('maas') as string
  const ekDersStr = formData.get('ek_ders') as string
  const { error } = await supabase.from('personeller').update({
    ad_soyad: formData.get('ad_soyad') as string,
    gorev: formData.get('gorev') as string,
    calisma_sekli: (formData.get('calisma_sekli') as string) || null,
    telefon: (formData.get('telefon') as string) || null,
    maas: maasStr ? parseFloat(maasStr) : null,
    ek_ders: ekDersStr ? parseFloat(ekDersStr) : null,
    notlar: (formData.get('notlar') as string) || null,
  }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function personelSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('personeller').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function personelDurumDegistir(id: string, aktif_mi: boolean) {
  const supabase = await createClient()
  const { error } = await supabase.from('personeller').update({ aktif_mi }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function nobetGorevlendir(formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('nobet_gorevlendirme').insert({
    personel_id: formData.get('personel_id') as string,
    baslangic_tarihi: formData.get('baslangic_tarihi') as string,
    bitis_tarihi: formData.get('bitis_tarihi') as string,
    nobet_turu: formData.get('nobet_turu') as string,
    notlar: (formData.get('notlar') as string) || null,
  })
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function nobetGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('nobet_gorevlendirme').update({
    personel_id: formData.get('personel_id') as string,
    baslangic_tarihi: formData.get('baslangic_tarihi') as string,
    bitis_tarihi: formData.get('bitis_tarihi') as string,
    nobet_turu: formData.get('nobet_turu') as string,
    notlar: (formData.get('notlar') as string) || null,
  }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}

export async function nobetSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('nobet_gorevlendirme').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/personeller')
  return { basarili: true }
}
