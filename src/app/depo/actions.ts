'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function stokGirisYap(formData: FormData) {
  const supabase = await createClient()

  const malzeme_adi = formData.get('malzeme_adi') as string
  const miktar = parseFloat(formData.get('miktar') as string)
  const birim = formData.get('birim') as string
  const giris_yapan_id = (formData.get('giris_yapan_id') as string) || null
  const giris_yapan_ad = (formData.get('giris_yapan_ad') as string) || null
  const tedarikci = (formData.get('tedarikci') as string) || null
  const birim_fiyat = parseFloat(formData.get('birim_fiyat') as string) || null
  const notlar = (formData.get('notlar') as string) || null

  if (!malzeme_adi || isNaN(miktar) || miktar <= 0) {
    return { hata: 'Malzeme adı ve geçerli miktar zorunludur.' }
  }

  const { error: girisError } = await supabase.from('stok_giris').insert({
    malzeme_adi, miktar, birim,
    giris_tarihi: new Date().toISOString().split('T')[0],
    giris_yapan_id, giris_yapan_ad, tedarikci, birim_fiyat, notlar,
  })
  if (girisError) return { hata: girisError.message }

  const { data: mevcut } = await supabase
    .from('depo_stok').select('id, miktar')
    .ilike('malzeme_adi', malzeme_adi).maybeSingle()

  if (mevcut) {
    const { error } = await supabase.from('depo_stok')
      .update({ miktar: mevcut.miktar + miktar, son_guncelleme: new Date().toISOString(), birim })
      .eq('id', mevcut.id)
    if (error) return { hata: error.message }
  } else {
    const kritik_seviye = parseFloat(formData.get('kritik_seviye') as string) || 0
    const { error } = await supabase.from('depo_stok').insert({
      malzeme_adi, miktar, birim, kritik_seviye,
      son_guncelleme: new Date().toISOString(),
    })
    if (error) return { hata: error.message }
  }

  revalidatePath('/depo')
  return { basarili: true }
}

export async function stokCikisYap(formData: FormData) {
  const supabase = await createClient()

  const malzeme_adi = formData.get('malzeme_adi') as string
  const miktar = parseFloat(formData.get('miktar') as string)
  const birim = formData.get('birim') as string
  const cikis_sebebi = (formData.get('cikis_sebebi') as string) || 'manuel'
  const cikis_yapan_ad = (formData.get('cikis_yapan_ad') as string) || null
  const notlar = (formData.get('notlar') as string) || null

  if (!malzeme_adi || isNaN(miktar) || miktar <= 0) {
    return { hata: 'Malzeme adı ve geçerli miktar zorunludur.' }
  }

  const { error: cikisError } = await supabase.from('stok_cikis').insert({
    malzeme_adi, miktar, birim,
    cikis_tarihi: new Date().toISOString().split('T')[0],
    cikis_sebebi, cikis_yapan_ad, notlar,
  })
  if (cikisError) return { hata: cikisError.message }

  const { data: mevcut } = await supabase
    .from('depo_stok').select('id, miktar')
    .ilike('malzeme_adi', malzeme_adi).maybeSingle()

  if (mevcut) {
    const yeni = Math.max(0, mevcut.miktar - miktar)
    const { error } = await supabase.from('depo_stok')
      .update({ miktar: yeni, son_guncelleme: new Date().toISOString() })
      .eq('id', mevcut.id)
    if (error) return { hata: error.message }
  }

  revalidatePath('/depo')
  return { basarili: true }
}

export async function stokDuzelt(id: string, formData: FormData) {
  const supabase = await createClient()
  const miktar = parseFloat(formData.get('miktar') as string)
  const kritik_seviye = parseFloat(formData.get('kritik_seviye') as string)
  const birim = formData.get('birim') as string

  const { error } = await supabase.from('depo_stok')
    .update({ miktar, kritik_seviye, birim, son_guncelleme: new Date().toISOString() })
    .eq('id', id)

  if (error) return { hata: error.message }
  revalidatePath('/depo')
  return { basarili: true }
}

export async function malzemeEkle(formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('depo_stok').insert({
    malzeme_adi: formData.get('malzeme_adi') as string,
    miktar: parseFloat(formData.get('miktar') as string) || 0,
    birim: formData.get('birim') as string,
    kritik_seviye: parseFloat(formData.get('kritik_seviye') as string) || 0,
    son_guncelleme: new Date().toISOString(),
  })
  if (error) return { hata: error.message }
  revalidatePath('/depo')
  return { basarili: true }
}

export async function malzemeSil(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('depo_stok').delete().eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath('/depo')
  return { basarili: true }
}

// Üretim kaydı oluşturulunca çağrılır
export async function uretimdenStokDus(malzemeler: { malzeme_adi: string; miktar: number; birim: string }[]) {
  const supabase = await createClient()

  for (const m of malzemeler) {
    await supabase.from('stok_cikis').insert({
      malzeme_adi: m.malzeme_adi,
      miktar: m.miktar,
      birim: m.birim,
      cikis_tarihi: new Date().toISOString().split('T')[0],
      cikis_sebebi: 'uretim',
    })

    const { data: mevcut } = await supabase
      .from('depo_stok').select('id, miktar')
      .ilike('malzeme_adi', m.malzeme_adi).maybeSingle()

    if (mevcut) {
      const yeni = Math.max(0, mevcut.miktar - m.miktar)
      await supabase.from('depo_stok')
        .update({ miktar: yeni, son_guncelleme: new Date().toISOString() })
        .eq('id', mevcut.id)
    }
  }

  revalidatePath('/depo')
}
