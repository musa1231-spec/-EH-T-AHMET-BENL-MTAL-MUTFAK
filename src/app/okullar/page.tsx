import { createClient } from '@/lib/supabase/server'
import OkullarClient from './OkullarClient'

export default async function OkullarPage() {
  const supabase = await createClient()

  const [{ data: okullar }, { data: rotalar }] = await Promise.all([
    supabase
      .from('okullar')
      .select('*, rotalar(rota_adi)')
      .order('okul_adi'),
    supabase
      .from('rotalar')
      .select('*')
      .eq('aktif_mi', true)
      .order('rota_adi'),
  ])

  return (
    <OkullarClient
      okullar={okullar ?? []}
      rotalar={rotalar ?? []}
    />
  )
}
