import { createClient } from '@/lib/supabase/server'
import MuhasebeClient from './MuhasebeClient'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ yil?: string; ay?: string }> }

export default async function MuhasebePage({ searchParams }: Props) {
  const params = await searchParams
  const now = new Date()
  const yil = parseInt(params.yil ?? String(now.getFullYear()))
  const ay = parseInt(params.ay ?? String(now.getMonth() + 1))

  const supabase = await createClient()

  const [
    { data: ozet },
    { data: giderler },
    { data: soforler },
    { data: yevmiyeler },
    { data: ogrenciler },
    { data: sozlesmeli },
  ] = await Promise.all([
    supabase.from('muhasebe_ozetler').select('*').eq('yil', yil).eq('ay', ay).maybeSingle(),
    supabase.from('muhasebe_giderler').select('*').eq('yil', yil).eq('ay', ay).order('created_at'),
    supabase.from('sofor_ucretleri').select('*').order('sofor_adi'),
    supabase
      .from('ogrenci_yevmiye_kayitlari')
      .select('ogrenci_id, gun_sayisi')
      .eq('yil', yil)
      .eq('ay', ay),
    supabase
      .from('ogrenciler')
      .select('id, ad_soyad, okullar(okul_adi)')
      .order('ad_soyad'),
    supabase
      .from('personeller')
      .select('id, ad_soyad, calisma_sekli, maas, ek_ders')
      .in('calisma_sekli', ['sozlesmeli', 'sozlesmeli_ekders'])
      .eq('aktif_mi', true)
      .order('ad_soyad'),
  ])

  return (
    <MuhasebeClient
      key={`${yil}-${ay}`}
      yil={yil}
      ay={ay}
      ozet={ozet ?? null}
      giderler={giderler ?? []}
      soforler={soforler ?? []}
      yevmiyeler={yevmiyeler ?? []}
      ogrenciler={ogrenciler ?? []}
      sozlesmeli={sozlesmeli ?? []}
    />
  )
}
