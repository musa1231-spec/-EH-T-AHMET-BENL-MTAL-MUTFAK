import { createClient } from '@/lib/supabase/server'
import UretimKayitlariClient from './UretimKayitlariClient'

export const dynamic = 'force-dynamic'

export default async function UretimKayitlariPage() {
  const supabase = await createClient()

  const [{ data: kayitlar }, { data: personeller }, { data: nobetler }, { data: menuler }, { data: okullar }] =
    await Promise.all([
      supabase
        .from('uretim_kayitlari')
        .select('*')
        .order('tarih', { ascending: false })
        .limit(200),
      supabase
        .from('personeller')
        .select('id, ad_soyad, gorev')
        .eq('aktif_mi', true)
        .order('gorev, ad_soyad'),
      supabase
        .from('nobet_gorevlendirme')
        .select('personel_id, baslangic_tarihi, bitis_tarihi'),
      supabase
        .from('aylik_menuler')
        .select('tarih, corba_id, ana_yemek_id, yardimci_yemek_id, meyve_tatli_id')
        .order('tarih', { ascending: false })
        .limit(365),
      supabase.from('okullar').select('ogrenci_sayisi').eq('aktif_mi', true),
    ])

  // Tüm yemek ID'lerini topla
  const yemekIdler = new Set<string>()
  ;(menuler ?? []).forEach(m => {
    if (m.corba_id) yemekIdler.add(m.corba_id)
    if (m.ana_yemek_id) yemekIdler.add(m.ana_yemek_id)
    if (m.yardimci_yemek_id) yemekIdler.add(m.yardimci_yemek_id)
    if (m.meyve_tatli_id) yemekIdler.add(m.meyve_tatli_id)
  })

  const [{ data: yemekler }, { data: receteler }] = await Promise.all([
    yemekIdler.size > 0
      ? supabase.from('yemekler').select('id, yemek_adi').in('id', [...yemekIdler])
      : Promise.resolve({ data: [] }),
    yemekIdler.size > 0
      ? supabase.from('receteler').select('yemek_id, malzeme_adi, birim, porsiyon_gramaj').in('yemek_id', [...yemekIdler])
      : Promise.resolve({ data: [] }),
  ])

  const yemekById = new Map((yemekler ?? []).map(y => [y.id, y.yemek_adi]))

  const menuByTarih = new Map(
    (menuler ?? []).map(m => [m.tarih, [
      m.corba_id && yemekById.get(m.corba_id),
      m.ana_yemek_id && yemekById.get(m.ana_yemek_id),
      m.yardimci_yemek_id && yemekById.get(m.yardimci_yemek_id),
      m.meyve_tatli_id && yemekById.get(m.meyve_tatli_id),
    ].filter(Boolean).join(', ')])
  )

  // tarih → yemek ID'leri dizisi
  const menuIdsByTarih: Record<string, string[]> = {}
  ;(menuler ?? []).forEach(m => {
    const ids = [m.corba_id, m.ana_yemek_id, m.yardimci_yemek_id, m.meyve_tatli_id].filter(Boolean) as string[]
    if (ids.length > 0) menuIdsByTarih[m.tarih] = ids
  })

  // yemek_id → reçeteler dizisi
  const recetelerByYemek: Record<string, Array<{ malzeme_adi: string; birim: string; porsiyon_gramaj: number }>> = {}
  ;(receteler ?? []).forEach(r => {
    if (!recetelerByYemek[r.yemek_id]) recetelerByYemek[r.yemek_id] = []
    recetelerByYemek[r.yemek_id].push({
      malzeme_adi: r.malzeme_adi,
      birim: r.birim,
      porsiyon_gramaj: r.porsiyon_gramaj,
    })
  })

  const toplamOkulOgrencisi = (okullar ?? []).reduce((s, o) => s + (o.ogrenci_sayisi ?? 0), 0)

  return (
    <UretimKayitlariClient
      kayitlar={kayitlar ?? []}
      personeller={personeller ?? []}
      nobetler={nobetler ?? []}
      menuByTarih={Object.fromEntries(menuByTarih)}
      menuIdsByTarih={menuIdsByTarih}
      recetelerByYemek={recetelerByYemek}
      toplamOkulOgrencisi={toplamOkulOgrencisi}
    />
  )
}
