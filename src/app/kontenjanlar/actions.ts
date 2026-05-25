'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function kontenjanKaydet(okul_id: string, tarih: string, ogrenci: number, ogretmen: number, notlar: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('gunluk_kontenjanlar')
    .upsert(
      { okul_id, tarih, ogrenci_sayisi: ogrenci, ogretmen_sayisi: ogretmen, notlar: notlar || null },
      { onConflict: 'okul_id,tarih' }
    )

  if (error) return { hata: error.message }
  revalidatePath('/kontenjanlar')
  return { basarili: true }
}

export async function kontenjanOnay(id: string, durum: 'onaylandi' | 'reddedildi') {
  const supabase = await createClient()
  const { error } = await supabase
    .from('gunluk_kontenjanlar')
    .update({ onay_durumu: durum })
    .eq('id', id)

  if (error) return { hata: error.message }
  revalidatePath('/kontenjanlar')
  return { basarili: true }
}

export async function kontenjanSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('gunluk_kontenjanlar').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/kontenjanlar')
  return { basarili: true }
}
