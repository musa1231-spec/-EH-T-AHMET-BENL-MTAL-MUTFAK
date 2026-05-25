import { createClient } from '@/lib/supabase/server'
import MenulerClient from './MenulerClient'
import type { AylikMenu } from '@/types/database'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<{ yil?: string; ay?: string }>
}

export default async function MenulerPage({ searchParams }: Props) {
  const params = await searchParams
  const supabase = await createClient()
  const bugun = new Date()

  const yil = params.yil ? parseInt(params.yil) : bugun.getFullYear()
  const ay = params.ay ? parseInt(params.ay) : bugun.getMonth() + 1

  const ayBaslangic = `${yil}-${String(ay).padStart(2, '0')}-01`
  const sonGun = new Date(yil, ay, 0).getDate()
  const ayBitis = `${yil}-${String(ay).padStart(2, '0')}-${String(sonGun).padStart(2, '0')}`

  const [{ data: menulerRaw }, { data: yemekler }] = await Promise.all([
    supabase
      .from('aylik_menuler')
      .select('*')
      .gte('tarih', ayBaslangic)
      .lte('tarih', ayBitis)
      .order('tarih'),
    supabase
      .from('yemekler')
      .select('*')
      .eq('aktif_mi', true)
      .order('yemek_turu, yemek_adi'),
  ])

  // Yemekleri ID'ye göre map yap
  const yemekById = new Map((yemekler ?? []).map((y) => [y.id, y]))

  // Menülere yemek isimlerini manuel ekle
  const menuler: AylikMenu[] = (menulerRaw ?? []).map((m) => ({
    ...m,
    corba: m.corba_id ? yemekById.get(m.corba_id) : undefined,
    ana_yemek: m.ana_yemek_id ? yemekById.get(m.ana_yemek_id) : undefined,
    yardimci_yemek: m.yardimci_yemek_id ? yemekById.get(m.yardimci_yemek_id) : undefined,
    meyve_tatli: m.meyve_tatli_id ? yemekById.get(m.meyve_tatli_id) : undefined,
  }))

  return (
    <MenulerClient
      menuler={menuler}
      yemekler={yemekler ?? []}
      baslangicYil={yil}
      baslangicAy={ay}
    />
  )
}
