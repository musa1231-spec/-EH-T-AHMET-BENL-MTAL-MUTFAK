import { createClient } from '@/lib/supabase/server'
import OgrencilerClient from './OgrencilerClient'

export const dynamic = 'force-dynamic'

export default async function OgrencilerPage() {
  const supabase = await createClient()

  const [{ data: ogrenciler }, { data: okullar }] = await Promise.all([
    supabase.from('ogrenciler').select('*, okullar(okul_adi, ilce)').order('ad_soyad'),
    supabase.from('okullar').select('id, okul_adi').eq('aktif_mi', true).order('okul_adi'),
  ])

  return <OgrencilerClient ogrenciler={ogrenciler ?? []} okullar={okullar ?? []} />
}
