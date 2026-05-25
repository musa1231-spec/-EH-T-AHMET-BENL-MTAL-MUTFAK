'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function menuEkle(formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.from('aylik_menuler').insert({
    tarih: formData.get('tarih') as string,
    corba_id: (formData.get('corba_id') as string) || null,
    ana_yemek_id: formData.get('ana_yemek_id') as string,
    yardimci_yemek_id: (formData.get('yardimci_yemek_id') as string) || null,
    meyve_tatli_id: (formData.get('meyve_tatli_id') as string) || null,
  })

  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

export async function menuGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('aylik_menuler')
    .update({
      corba_id: (formData.get('corba_id') as string) || null,
      ana_yemek_id: formData.get('ana_yemek_id') as string,
      yardimci_yemek_id: (formData.get('yardimci_yemek_id') as string) || null,
      meyve_tatli_id: (formData.get('meyve_tatli_id') as string) || null,
    })
    .eq('id', id)

  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

export async function menuSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('aylik_menuler').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

export async function yemekEkle(formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.from('yemekler').insert({
    yemek_adi: formData.get('yemek_adi') as string,
    yemek_turu: formData.get('yemek_turu') as string,
    porsiyon_kalori: (formData.get('porsiyon_kalori') as string)
      ? parseInt(formData.get('porsiyon_kalori') as string)
      : null,
  })

  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

export async function yemekGuncelle(id: string, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('yemekler')
    .update({
      yemek_adi: formData.get('yemek_adi') as string,
      yemek_turu: formData.get('yemek_turu') as string,
    })
    .eq('id', id)

  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

export async function yemekSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('yemekler').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/menuler')
  return { basarili: true }
}

type ExcelSatir = {
  tarih: string
  corba?: string
  ana_yemek: string
  yardimci_yemek?: string
  meyve_tatli?: string
}

export async function excelMenuYukle(satirlar: ExcelSatir[]) {
  const supabase = await createClient()

  // Mevcut yemekleri çek
  const { data: mevcutYemekler } = await supabase
    .from('yemekler')
    .select('id, yemek_adi, yemek_turu')

  const yemekMap = new Map(
    (mevcutYemekler ?? []).map((y) => [`${y.yemek_turu}::${y.yemek_adi.trim().toLowerCase()}`, y.id])
  )

  async function yemekIdBul(adi: string | undefined, tur: string): Promise<string | null> {
    if (!adi?.trim()) return null
    const anahtar = `${tur}::${adi.trim().toLowerCase()}`
    if (yemekMap.has(anahtar)) return yemekMap.get(anahtar)!

    const { data, error } = await supabase
      .from('yemekler')
      .insert({ yemek_adi: adi.trim(), yemek_turu: tur })
      .select('id')
      .single()

    if (error || !data) return null
    yemekMap.set(anahtar, data.id)
    return data.id
  }

  let eklenen = 0
  const hatalar: string[] = []

  for (const satir of satirlar) {
    const [corbaId, anaId, yardimciId, tatliId] = await Promise.all([
      yemekIdBul(satir.corba, 'corba'),
      yemekIdBul(satir.ana_yemek, 'ana_yemek'),
      yemekIdBul(satir.yardimci_yemek, 'yardimci_yemek'),
      yemekIdBul(satir.meyve_tatli, 'meyve_tatli'),
    ])

    if (!anaId) {
      hatalar.push(`${satir.tarih}: Ana yemek boş veya eklenemedi`)
      continue
    }

    const { error } = await supabase
      .from('aylik_menuler')
      .upsert(
        {
          tarih: satir.tarih,
          corba_id: corbaId,
          ana_yemek_id: anaId,
          yardimci_yemek_id: yardimciId,
          meyve_tatli_id: tatliId,
        },
        { onConflict: 'tarih' }
      )

    if (error) hatalar.push(`${satir.tarih}: ${error.message}`)
    else eklenen++
  }

  revalidatePath('/menuler')
  return { eklenen, hatalar }
}
