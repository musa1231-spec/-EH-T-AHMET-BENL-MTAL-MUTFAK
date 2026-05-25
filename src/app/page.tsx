import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

async function getOzetler() {
  const supabase = await createClient()
  const bugun = new Date().toISOString().split('T')[0]

  const [okullarCount, okullarOgrenci, menuBugün, kontenjanBugun, sevkiyatBugun] = await Promise.all([
    supabase.from('okullar').select('id', { count: 'exact', head: true }).eq('aktif_mi', true),
    supabase.from('okullar').select('ogrenci_sayisi').eq('aktif_mi', true),
    supabase.from('aylik_menuler').select('id').eq('tarih', bugun).maybeSingle(),
    supabase.from('gunluk_kontenjanlar').select('ogrenci_sayisi, ogretmen_sayisi').eq('tarih', bugun),
    supabase.from('sevkiyat_takip').select('id', { count: 'exact', head: true }).eq('tarih', bugun),
  ])

  const toplamOgrenci = (okullarOgrenci.data ?? []).reduce(
    (acc, o) => acc + (o.ogrenci_sayisi ?? 0), 0
  )
  const toplamKisi = (kontenjanBugun.data ?? []).reduce(
    (acc, k) => acc + k.ogrenci_sayisi + k.ogretmen_sayisi, 0
  )

  return {
    aktifOkul: okullarCount.count ?? 0,
    toplamOgrenci,
    menuVar: !!menuBugün.data,
    toplamKisi: toplamKisi > 0 ? toplamKisi : toplamOgrenci,
    sevkiyatSayisi: sevkiyatBugun.count ?? 0,
  }
}

export default async function DashboardPage() {
  const ozet = await getOzetler()

  return (
    <div className="space-y-6">
      {/* Özet Kartlar */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">

        {/* Aktif Okul */}
        <Link href="/okullar" className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow group">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-500 mb-3">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <p className="text-2xl font-bold text-gray-800">{ozet.aktifOkul}</p>
          <p className="text-sm font-medium text-gray-600 mt-0.5">Aktif Okul</p>
          <p className="text-xs text-gray-400 mt-1">Sisteme kayıtlı ve aktif</p>
        </Link>

        {/* Toplam Öğrenci */}
        <Link href="/ogrenciler" className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow group">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-indigo-500 mb-3">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
            </svg>
          </div>
          <p className="text-2xl font-bold text-gray-800">{ozet.toplamOgrenci.toLocaleString('tr-TR')}</p>
          <p className="text-sm font-medium text-gray-600 mt-0.5">Toplam Öğrenci</p>
          <p className="text-xs text-gray-400 mt-1">Kayıtlı öğrenci sayısı</p>
        </Link>

        {/* Bugünkü Menü */}
        <Link href="/menuler" className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow group">
          <div className={`inline-flex items-center justify-center w-10 h-10 rounded-lg mb-3 ${ozet.menuVar ? 'bg-green-500' : 'bg-red-500'}`}>
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <p className={`text-2xl font-bold ${ozet.menuVar ? 'text-green-600' : 'text-red-500'}`}>
            {ozet.menuVar ? 'Tanımlı' : 'Tanımsız'}
          </p>
          <p className="text-sm font-medium text-gray-600 mt-0.5">Bugünkü Menü</p>
          <p className="text-xs text-gray-400 mt-1">Bugün için menü planı</p>
        </Link>

        {/* Toplam Porsiyon */}
        <Link href="/uretim" className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow group">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-orange-500 mb-3">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <p className="text-2xl font-bold text-gray-800">{ozet.toplamKisi.toLocaleString('tr-TR')}</p>
          <p className="text-sm font-medium text-gray-600 mt-0.5">Toplam Porsiyon</p>
          <p className="text-xs text-gray-400 mt-1">Bugün üretilecek</p>
        </Link>

        {/* Sevkiyat */}
        <Link href="/sevkiyat" className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow group">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-purple-500 mb-3">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2 2h10l2-2z" />
            </svg>
          </div>
          <p className="text-2xl font-bold text-gray-800">{ozet.sevkiyatSayisi}</p>
          <p className="text-sm font-medium text-gray-600 mt-0.5">Sevkiyat Kaydı</p>
          <p className="text-xs text-gray-400 mt-1">Bugün tamamlanan teslim</p>
        </Link>
      </div>

      {/* Hızlı Erişim */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Hızlı İşlemler</h3>
        <div className="flex flex-wrap gap-2">
          {[
            { href: '/kontenjanlar', label: 'Kontenjan Gir' },
            { href: '/menuler', label: 'Menü Planla' },
            { href: '/uretim', label: 'Üretim Hesapla' },
            { href: '/sevkiyat', label: 'Sevkiyat Kaydet' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-4 py-2 bg-orange-50 text-orange-700 text-sm font-medium rounded-lg hover:bg-orange-100 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
