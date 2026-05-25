import { createClient } from '@/lib/supabase/server'
import KontenjanlarClient from './KontenjanlarClient'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<{ tarih?: string }>
}

export default async function KontenjanlarPage({ searchParams }: Props) {
  const params = await searchParams
  const supabase = await createClient()
  const tarih = params.tarih ?? new Date().toISOString().split('T')[0]

  const [{ data: okullar }, { data: kontenjanlar }] = await Promise.all([
    supabase
      .from('okullar')
      .select('*')
      .eq('aktif_mi', true)
      .order('okul_adi'),
    supabase
      .from('gunluk_kontenjanlar')
      .select('*')
      .eq('tarih', tarih),
  ])

  return (
    <KontenjanlarClient
      okullar={okullar ?? []}
      kontenjanlar={kontenjanlar ?? []}
      tarih={tarih}
    />
  )
}
