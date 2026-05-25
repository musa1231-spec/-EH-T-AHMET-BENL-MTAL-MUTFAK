import { createClient } from '@/lib/supabase/server'
import DepoClient from './DepoClient'

export const dynamic = 'force-dynamic'

export default async function DepoPage() {
  const supabase = await createClient()

  const [{ data: stoklar }, { data: girisler }, { data: cikislar }, { data: yetkililer }] = await Promise.all([
    supabase.from('depo_stok').select('*').order('malzeme_adi'),
    supabase
      .from('stok_giris')
      .select('*')
      .order('giris_tarihi', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('stok_cikis')
      .select('*')
      .order('cikis_tarihi', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('personeller')
      .select('id, ad_soyad, gorev')
      .in('gorev', ['nobetci_ogretmen', 'nobetci_idareci', 'alan_sefi', 'asci'])
      .eq('aktif_mi', true)
      .order('ad_soyad'),
  ])

  return (
    <DepoClient
      stoklar={stoklar ?? []}
      girisler={girisler ?? []}
      cikislar={cikislar ?? []}
      yetkililer={yetkililer ?? []}
    />
  )
}
