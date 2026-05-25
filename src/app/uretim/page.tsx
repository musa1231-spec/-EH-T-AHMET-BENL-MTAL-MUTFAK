import { createClient } from '@/lib/supabase/server'
import UretimClient from './UretimClient'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<{ tarih?: string }>
}

export default async function UretimPage({ searchParams }: Props) {
  const params = await searchParams
  const supabase = await createClient()

  const bugun = new Date()
  const tarih = params.tarih ?? bugun.toISOString().split('T')[0]

  // Ayın başı ve sonu
  const [yilStr, ayStr] = tarih.split('-')
  const yil = parseInt(yilStr)
  const ay = parseInt(ayStr)
  const ilkGun = `${yilStr}-${ayStr}-01`
  const sonGunGun = new Date(yil, ay, 0).getDate()
  const sonGun = `${yilStr}-${ayStr}-${String(sonGunGun).padStart(2, '0')}`

  // Seçili günün menüsü + ayın tüm menüleri
  const [{ data: menuRaw }, { data: ayMenuler }] = await Promise.all([
    supabase.from('aylik_menuler').select('*').eq('tarih', tarih).maybeSingle(),
    supabase
      .from('aylik_menuler')
      .select('tarih, corba_id, ana_yemek_id, yardimci_yemek_id, meyve_tatli_id')
      .gte('tarih', ilkGun)
      .lte('tarih', sonGun),
  ])

  // Tüm yemek ID'lerini topla (seçili gün + ay)
  const yemekIdSet = new Set<string>()
  const addIds = (m: any) => {
    if (m?.corba_id) yemekIdSet.add(m.corba_id)
    if (m?.ana_yemek_id) yemekIdSet.add(m.ana_yemek_id)
    if (m?.yardimci_yemek_id) yemekIdSet.add(m.yardimci_yemek_id)
    if (m?.meyve_tatli_id) yemekIdSet.add(m.meyve_tatli_id)
  }
  addIds(menuRaw)
  ;(ayMenuler ?? []).forEach(addIds)
  const yemekIdler = [...yemekIdSet]

  // Yemekler + reçeteler + kontenjanlar + stok + okullar — paralel
  const [{ data: yemekler }, { data: receteler }, { data: kontenjanlar }, { data: stoklar }, { data: okullar }] =
    await Promise.all([
      yemekIdler.length > 0
        ? supabase.from('yemekler').select('*').in('id', yemekIdler)
        : Promise.resolve({ data: [] }),
      yemekIdler.length > 0
        ? supabase.from('receteler').select('*').in('yemek_id', yemekIdler)
        : Promise.resolve({ data: [] }),
      supabase
        .from('gunluk_kontenjanlar')
        .select('okul_id, ogrenci_sayisi, ogretmen_sayisi, onay_durumu, okullar(okul_adi)')
        .eq('tarih', tarih),
      supabase.from('depo_stok').select('*'),
      supabase.from('okullar').select('ogrenci_sayisi').eq('aktif_mi', true),
    ])

  const yemekById = new Map((yemekler ?? []).map((y) => [y.id, y]))

  const menu = menuRaw
    ? {
        ...menuRaw,
        corba: menuRaw.corba_id ? yemekById.get(menuRaw.corba_id) : undefined,
        ana_yemek: menuRaw.ana_yemek_id ? yemekById.get(menuRaw.ana_yemek_id) : undefined,
        yardimci_yemek: menuRaw.yardimci_yemek_id ? yemekById.get(menuRaw.yardimci_yemek_id) : undefined,
        meyve_tatli: menuRaw.meyve_tatli_id ? yemekById.get(menuRaw.meyve_tatli_id) : undefined,
      }
    : null

  // Aylık takvim için: tarih → yemek adları dizisi
  const ayMenuByTarih: Record<string, string[]> = {}
  ;(ayMenuler ?? []).forEach(m => {
    const adlar = [
      m.corba_id && yemekById.get(m.corba_id)?.yemek_adi,
      m.ana_yemek_id && yemekById.get(m.ana_yemek_id)?.yemek_adi,
      m.yardimci_yemek_id && yemekById.get(m.yardimci_yemek_id)?.yemek_adi,
      m.meyve_tatli_id && yemekById.get(m.meyve_tatli_id)?.yemek_adi,
    ].filter(Boolean) as string[]
    if (adlar.length > 0) ayMenuByTarih[m.tarih] = adlar
  })

  const toplamOkulOgrencisi = (okullar ?? []).reduce((s, o) => s + (o.ogrenci_sayisi ?? 0), 0)

  return (
    <UretimClient
      tarih={tarih}
      menu={menu}
      receteler={receteler ?? []}
      kontenjanlar={kontenjanlar ?? []}
      stoklar={stoklar ?? []}
      toplamOkulOgrencisi={toplamOkulOgrencisi}
      ayMenuByTarih={ayMenuByTarih}
    />
  )
}
