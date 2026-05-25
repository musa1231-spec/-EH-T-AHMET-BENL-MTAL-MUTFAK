import { createClient } from '@/lib/supabase/server'
import SevkiyatClient from './SevkiyatClient'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ tarih?: string }> }

export default async function SevkiyatPage({ searchParams }: Props) {
  const params = await searchParams
  const tarih = params.tarih ?? new Date().toISOString().split('T')[0]

  const supabase = await createClient()

  const [{ data: okullar }, { data: kayitlar }] = await Promise.all([
    supabase
      .from('okullar')
      .select('id, okul_adi, ilce, rota_id, rotalar(rota_adi)')
      .eq('aktif_mi', true)
      .order('ilce, okul_adi'),
    supabase
      .from('sevkiyat_takip')
      .select('*')
      .eq('tarih', tarih),
  ])

  return (
    <SevkiyatClient
      tarih={tarih}
      okullar={okullar ?? []}
      kayitlar={kayitlar ?? []}
    />
  )
}
