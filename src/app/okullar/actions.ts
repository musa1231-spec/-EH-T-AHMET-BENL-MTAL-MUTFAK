'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function okulEkle(formData: FormData) {
  const supabase = await createClient()

  const ogrenciRaw = formData.get('ogrenci_sayisi') as string
  const { error } = await supabase.from('okullar').insert({
    okul_adi: formData.get('okul_adi') as string,
    ilce: formData.get('ilce') as string,
    rota_id: (formData.get('rota_id') as string) || null,
    sorumlu_kisi: (formData.get('sorumlu_kisi') as string) || null,
    telefon: (formData.get('telefon') as string) || null,
    ogrenci_sayisi: ogrenciRaw ? parseInt(ogrenciRaw) : null,
  })

  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}

export async function okulGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()

  const ogrenciRaw = formData.get('ogrenci_sayisi') as string
  const { error } = await supabase
    .from('okullar')
    .update({
      okul_adi: formData.get('okul_adi') as string,
      ilce: formData.get('ilce') as string,
      rota_id: (formData.get('rota_id') as string) || null,
      sorumlu_kisi: (formData.get('sorumlu_kisi') as string) || null,
      telefon: (formData.get('telefon') as string) || null,
      ogrenci_sayisi: ogrenciRaw ? parseInt(ogrenciRaw) : null,
    })
    .eq('id', id)

  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}

export async function okulSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('okullar').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}

export async function okulDurumDegistir(id: string, aktif_mi: boolean) {
  const supabase = await createClient()
  const { error } = await supabase.from('okullar').update({ aktif_mi }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}

export async function rotaEkle(rota_adi: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('rotalar').insert({ rota_adi: rota_adi.trim() })
  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}

export async function rotaSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('rotalar').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/okullar')
  return { basarili: true }
}
