'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function sevkiyatKaydet(data: {
  okul_id: string
  tarih: string
  teslim_saati: string | null
  teslim_sicakligi: number | null
  teslim_alan_kisi: string | null
  termobox_sayisi: number
  imza_alindi_mi: boolean
  notlar: string | null
}) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('sevkiyat_takip')
    .upsert(data, { onConflict: 'okul_id,tarih' })
  if (error) return { hata: error.message }
  revalidatePath('/sevkiyat')
  return { ok: true }
}

export async function sevkiyatSil(id: string) {
  const supabase = await createClient()
  await supabase.from('sevkiyat_takip').delete().eq('id', id)
  revalidatePath('/sevkiyat')
}
