'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function ogrenciEkle(formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('ogrenciler').insert({
    ad_soyad: formData.get('ad_soyad') as string,
    okul_id: formData.get('okul_id') as string,
    sinif: (formData.get('sinif') as string) || null,
  })
  if (error) return { hata: error.message }
  revalidatePath('/ogrenciler')
  return { basarili: true }
}

export async function ogrenciGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('ogrenciler').update({
    ad_soyad: formData.get('ad_soyad') as string,
    okul_id: formData.get('okul_id') as string,
    sinif: (formData.get('sinif') as string) || null,
  }).eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/ogrenciler')
  return { basarili: true }
}

export async function ogrenciSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('ogrenciler').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/ogrenciler')
  return { basarili: true }
}
