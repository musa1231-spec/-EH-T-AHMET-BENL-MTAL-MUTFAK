import { createClient } from '@/lib/supabase/server'
import PersonellerClient from './PersonellerClient'

export const dynamic = 'force-dynamic'

export default async function PersonellerPage() {
  const supabase = await createClient()

  const [{ data: personeller }, { data: nobetler }] = await Promise.all([
    supabase.from('personeller').select('id, ad_soyad, gorev, calisma_sekli, telefon, maas, ek_ders, notlar, aktif_mi, created_at').order('gorev, ad_soyad'),
    supabase
      .from('nobet_gorevlendirme')
      .select('*, personeller(ad_soyad, gorev)')
      .order('baslangic_tarihi', { ascending: false })
      .limit(200),
  ])

  return (
    <PersonellerClient
      personeller={personeller ?? []}
      okullar={[]}
      nobetler={nobetler ?? []}
    />
  )
}
