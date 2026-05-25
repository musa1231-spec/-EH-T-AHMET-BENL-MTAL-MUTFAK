'use client'

import { useRouter } from 'next/navigation'
import type { AylikMenu, Recete, GunlukKontenjan, DepoStok } from '@/types/database'

type Props = {
  tarih: string
  menu: (AylikMenu & {
    corba?: any
    ana_yemek?: any
    yardimci_yemek?: any
    meyve_tatli?: any
  }) | null
  receteler: Recete[]
  kontenjanlar: (Pick<GunlukKontenjan, 'okul_id' | 'ogrenci_sayisi' | 'ogretmen_sayisi' | 'onay_durumu'> & { okullar?: any })[]
  stoklar: DepoStok[]
  toplamOkulOgrencisi: number
  ayMenuByTarih: Record<string, string[]>
}

type HammaddeRow = {
  malzeme_adi: string
  birim: string
  yemekler: string
  gereken: number   // birimin kendi cinsinden (gr → gram, adet → adet, litre → litre)
  mevcut: number    // aynı cins
  yeterli: boolean
}

// Stok miktarını reçete biriminin cinsine normalize et
function normalizeStok(stok: DepoStok | undefined, birim: string): number {
  if (!stok) return 0
  if (birim === 'gr') return stok.birim === 'kg' ? stok.miktar * 1000 : stok.miktar
  if (birim === 'kg') return stok.birim === 'gr' ? stok.miktar / 1000 : stok.miktar
  return stok.miktar  // adet, litre → direkt
}

function miktarGoster(miktar: number, birim: string): string {
  if (birim === 'adet') return `${Math.round(miktar)} adet`
  if (birim === 'litre') return `${miktar.toFixed(1)} L`
  // gr veya kg → gram cinsine çevirip göster
  const gram = birim === 'kg' ? miktar * 1000 : miktar
  if (gram >= 1000) return `${(gram / 1000).toFixed(2)} kg`
  return `${Math.round(gram)} gr`
}

const HAFTANIN_GUNLERI = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export default function UretimClient({ tarih, menu, receteler, kontenjanlar, stoklar, toplamOkulOgrencisi, ayMenuByTarih }: Props) {
  const router = useRouter()
  const bugun = new Date().toISOString().split('T')[0]

  // Porsiyon hesabı
  const kontenjanPorsiyon = kontenjanlar.reduce(
    (t, k) => t + (k.ogrenci_sayisi ?? 0) + (k.ogretmen_sayisi ?? 0), 0
  )
  const toplamOgrenci = kontenjanlar.reduce((t, k) => t + (k.ogrenci_sayisi ?? 0), 0)
  const toplamOgretmen = kontenjanlar.reduce((t, k) => t + (k.ogretmen_sayisi ?? 0), 0)
  const toplamPorsiyon = kontenjanPorsiyon > 0 ? kontenjanPorsiyon : toplamOkulOgrencisi
  const porsiyonKaynagi = kontenjanPorsiyon > 0 ? 'kontenjan' : 'okul'

  const onaylananPorsiyon = kontenjanlar
    .filter(k => k.onay_durumu === 'onaylandi')
    .reduce((t, k) => t + (k.ogrenci_sayisi ?? 0) + (k.ogretmen_sayisi ?? 0), 0)

  const stokMap = new Map(stoklar.map(s => [s.malzeme_adi.trim().toLowerCase(), s]))

  const menuYemekler = menu
    ? [
        menu.corba && { yemek: menu.corba, etiket: 'Çorba' },
        menu.ana_yemek && { yemek: menu.ana_yemek, etiket: 'Ana Yemek' },
        menu.yardimci_yemek && { yemek: menu.yardimci_yemek, etiket: 'Yardımcı' },
        menu.meyve_tatli && { yemek: menu.meyve_tatli, etiket: 'Meyve/Tatlı' },
      ].filter(Boolean) as { yemek: any; etiket: string }[]
    : []

  // Malzemeleri malzeme_adi'na göre grupla
  const grupluMap = new Map<string, { malzeme_adi: string; birim: string; yemekler: string[]; gereken_gram: number }>()
  for (const { yemek, etiket } of menuYemekler) {
    const yemekReceteler = receteler.filter(r => r.yemek_id === yemek.id)
    for (const r of yemekReceteler) {
      const key = r.malzeme_adi.trim().toLowerCase()
      const mevcut = grupluMap.get(key) ?? { malzeme_adi: r.malzeme_adi, birim: r.birim, yemekler: [], gereken_gram: 0 }
      if (!mevcut.yemekler.includes(etiket)) mevcut.yemekler.push(etiket)
      mevcut.gereken_gram += r.porsiyon_gramaj * toplamPorsiyon
      grupluMap.set(key, mevcut)
    }
  }

  const hammaddeler: HammaddeRow[] = Array.from(grupluMap.values()).map(g => {
    const stok = stokMap.get(g.malzeme_adi.trim().toLowerCase())
    const mevcut = normalizeStok(stok, g.birim)
    return {
      malzeme_adi: g.malzeme_adi,
      birim: g.birim,
      yemekler: g.yemekler.join(', '),
      gereken: g.gereken_gram,
      mevcut,
      yeterli: mevcut >= g.gereken_gram,
    }
  }).sort((a, b) => (a.yeterli === b.yeterli ? 0 : a.yeterli ? 1 : -1))

  const eksikSayisi = hammaddeler.filter(h => !h.yeterli).length
  const yeterliSayisi = hammaddeler.filter(h => h.yeterli).length

  // Takvim hesaplamaları
  const calYil = parseInt(tarih.split('-')[0])
  const calAy = parseInt(tarih.split('-')[1])
  const ayGunSayisi = new Date(calYil, calAy, 0).getDate()
  // Pazartesi başlangıçlı offset: getDay() → 0=Paz,1=Pzt...6=Cmt → Pzt=0
  const ilkGunHaftaGun = new Date(calYil, calAy - 1, 1).getDay()
  const offset = (ilkGunHaftaGun + 6) % 7

  const takvimGunleri: (number | null)[] = []
  for (let i = 0; i < offset; i++) takvimGunleri.push(null)
  for (let i = 1; i <= ayGunSayisi; i++) takvimGunleri.push(i)
  // 7'nin katına tamamla
  while (takvimGunleri.length % 7 !== 0) takvimGunleri.push(null)

  const ayAdi = new Date(calYil, calAy - 1, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })

  function gunTarihi(gun: number) {
    return `${calYil}-${String(calAy).padStart(2, '0')}-${String(gun).padStart(2, '0')}`
  }

  function tarihteDegistir(gun: number) {
    const d = new Date(tarih)
    d.setDate(d.getDate() + gun)
    router.push(`/uretim?tarih=${d.toISOString().split('T')[0]}`)
  }

  function oncekiAy() {
    const d = new Date(calYil, calAy - 2, 1)
    router.push(`/uretim?tarih=${d.toISOString().split('T')[0]}`)
  }

  function sonrakiAy() {
    const d = new Date(calYil, calAy, 1)
    router.push(`/uretim?tarih=${d.toISOString().split('T')[0]}`)
  }

  const tarihGoster = new Date(tarih + 'T00:00:00').toLocaleDateString('tr-TR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  return (
    <div className="space-y-4">
      {/* Başlık + Tarih Navigasyon */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-800">Üretim Planı</h2>
          <p className="text-xs text-gray-500 mt-0.5 capitalize">{tarihGoster}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => tarihteDegistir(-1)}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600">‹</button>
          <input type="date" value={tarih}
            onChange={e => router.push(`/uretim?tarih=${e.target.value}`)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
          <button onClick={() => tarihteDegistir(1)}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600">›</button>
        </div>
      </div>

      {/* Özet Kartlar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500">
            {porsiyonKaynagi === 'kontenjan' ? 'Toplam Öğrenci (Kontenjan)' : 'Toplam Öğrenci (Okul Kayıtları)'}
          </p>
          <p className="text-2xl font-bold text-gray-800 mt-1">
            {porsiyonKaynagi === 'kontenjan' ? toplamOgrenci : toplamOkulOgrencisi}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500">Toplam Öğretmen</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{toplamOgretmen}</p>
        </div>
        <div className="bg-orange-50 rounded-xl border border-orange-200 p-4">
          <p className="text-xs text-orange-600">
            Toplam Porsiyon
            {porsiyonKaynagi === 'okul' && <span className="ml-1 text-orange-400">(okul kayıtlarından)</span>}
          </p>
          <p className="text-2xl font-bold text-orange-700 mt-1">{toplamPorsiyon}</p>
        </div>
        <div className={`rounded-xl border p-4 ${onaylananPorsiyon > 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
          <p className={`text-xs ${onaylananPorsiyon > 0 ? 'text-green-600' : 'text-gray-500'}`}>Onaylanan Porsiyon</p>
          <p className={`text-2xl font-bold mt-1 ${onaylananPorsiyon > 0 ? 'text-green-700' : 'text-gray-400'}`}>{onaylananPorsiyon}</p>
        </div>
      </div>

      {/* Günün Menüsü */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Günün Menüsü</h3>
        {menu === null ? (
          <p className="text-sm text-gray-400 py-4 text-center">Bu tarih için menü girilmemiş</p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {menuYemekler.map(({ yemek, etiket }) => (
              <div key={yemek.id} className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">{etiket}</p>
                <p className="text-sm font-medium text-gray-800">{yemek.yemek_adi}</p>
                {yemek.porsiyon_kalori && (
                  <p className="text-xs text-gray-400 mt-1">{yemek.porsiyon_kalori} kcal</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Okul Kontenjanları */}
      {kontenjanlar.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700">Okul Kontenjanları</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-2.5 text-left">Okul</th>
                <th className="px-5 py-2.5 text-center">Öğrenci</th>
                <th className="px-5 py-2.5 text-center">Öğretmen</th>
                <th className="px-5 py-2.5 text-center">Toplam</th>
                <th className="px-5 py-2.5 text-center">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {kontenjanlar.map((k, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-5 py-2.5 font-medium text-gray-800">{(k as any).okullar?.okul_adi ?? '—'}</td>
                  <td className="px-5 py-2.5 text-center text-gray-600">{k.ogrenci_sayisi}</td>
                  <td className="px-5 py-2.5 text-center text-gray-600">{k.ogretmen_sayisi}</td>
                  <td className="px-5 py-2.5 text-center font-medium text-gray-800">{k.ogrenci_sayisi + k.ogretmen_sayisi}</td>
                  <td className="px-5 py-2.5 text-center">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                      k.onay_durumu === 'onaylandi' ? 'bg-green-100 text-green-700' :
                      k.onay_durumu === 'reddedildi' ? 'bg-red-100 text-red-600' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {k.onay_durumu === 'onaylandi' ? 'Onaylı' : k.onay_durumu === 'reddedildi' ? 'Reddedildi' : 'Beklemede'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Hammadde İhtiyaç Listesi */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-700">Hammadde İhtiyaç Listesi</h3>
            <p className="text-xs text-gray-400 mt-0.5">{toplamPorsiyon} porsiyon için hesaplandı</p>
          </div>
          <div className="flex items-center gap-2">
            {eksikSayisi > 0 && (
              <span className="text-xs font-medium bg-red-100 text-red-700 px-2.5 py-1 rounded-full">
                {eksikSayisi} malzeme eksik
              </span>
            )}
            {yeterliSayisi > 0 && (
              <span className="text-xs font-medium bg-green-100 text-green-700 px-2.5 py-1 rounded-full">
                {yeterliSayisi} malzeme yeterli
              </span>
            )}
          </div>
        </div>

        {hammaddeler.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-3xl mb-3">⚙️</p>
            <p className="font-medium">
              {menu === null ? 'Bu gün için menü girilmemiş' : 'Yemeklere reçete eklenmemiş'}
            </p>
            <p className="text-sm mt-1">
              {menu === null ? 'Aylık Menüler sayfasından menü gir' : 'Reçete Yönetimi sayfasından reçete ekle'}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 text-left">Malzeme</th>
                <th className="px-5 py-3 text-left">Kullanıldığı Yemek</th>
                <th className="px-5 py-3 text-right">Gereken</th>
                <th className="px-5 py-3 text-right">Mevcut Stok</th>
                <th className="px-5 py-3 text-right">Eksik</th>
                <th className="px-5 py-3 text-center">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {hammaddeler.map((h, i) => {
                const eksik = h.yeterli ? 0 : h.gereken - h.mevcut
                const rowBg = h.yeterli ? 'bg-green-50' : 'bg-red-50'
                const textColor = h.yeterli ? 'text-green-900' : 'text-red-900'
                const subColor = h.yeterli ? 'text-green-700' : 'text-red-700'
                return (
                  <tr key={i} className={rowBg}>
                    <td className={`px-5 py-3 font-semibold ${textColor}`}>{h.malzeme_adi}</td>
                    <td className={`px-5 py-3 text-xs ${subColor}`}>{h.yemekler}</td>
                    <td className={`px-5 py-3 text-right font-medium ${textColor}`}>{miktarGoster(h.gereken, h.birim)}</td>
                    <td className={`px-5 py-3 text-right ${subColor}`}>
                      {h.mevcut > 0 ? miktarGoster(h.mevcut, h.birim) : '—'}
                    </td>
                    <td className={`px-5 py-3 text-right font-bold ${h.yeterli ? 'text-green-600' : 'text-red-600'}`}>
                      {h.yeterli ? '—' : miktarGoster(eksik, h.birim)}
                    </td>
                    <td className="px-5 py-3 text-center">
                      {h.mevcut === 0 ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-200 text-gray-700">Stok Yok</span>
                      ) : h.yeterli ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-green-200 text-green-800">✓ Yeterli</span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-red-200 text-red-800">✗ Eksik</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ——— AYLIK TAKVİM ——— */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Takvim başlığı + ay navigasyonu */}
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700 capitalize">{ayAdi} — Aylık Menü Takvimi</h3>
          <div className="flex items-center gap-1">
            <button onClick={oncekiAy}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">‹</button>
            <button onClick={sonrakiAy}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">›</button>
          </div>
        </div>

        {/* Gün başlıkları */}
        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-100">
          {HAFTANIN_GUNLERI.map(g => (
            <div key={g} className="py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">{g}</div>
          ))}
        </div>

        {/* Takvim hücreleri */}
        <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
          {takvimGunleri.map((gun, i) => {
            if (!gun) {
              return <div key={`bos-${i}`} className="min-h-24 bg-gray-50/40" />
            }
            const gt = gunTarihi(gun)
            const isSelected = gt === tarih
            const isToday = gt === bugun
            const yemekler = ayMenuByTarih[gt] ?? []
            const hasMenu = yemekler.length > 0

            return (
              <button
                key={gun}
                onClick={() => router.push(`/uretim?tarih=${gt}`)}
                className={`min-h-24 p-2 text-left transition-all hover:bg-orange-50 focus:outline-none ${
                  isSelected
                    ? 'ring-2 ring-inset ring-orange-400 bg-orange-50'
                    : hasMenu
                    ? 'bg-white hover:bg-orange-50/60'
                    : 'bg-gray-50/40 hover:bg-gray-100/40'
                }`}
              >
                {/* Gün numarası */}
                <span className={`inline-flex w-6 h-6 items-center justify-center rounded-full text-xs font-bold ${
                  isToday
                    ? 'bg-orange-500 text-white'
                    : isSelected
                    ? 'bg-orange-200 text-orange-800'
                    : 'text-gray-700'
                }`}>
                  {gun}
                </span>

                {/* Yemek listesi */}
                {hasMenu && (
                  <div className="mt-1 space-y-0.5">
                    {yemekler.slice(0, 4).map((y, j) => (
                      <p key={j} className={`text-xs truncate leading-tight ${
                        isSelected ? 'text-orange-700 font-medium' : 'text-gray-600'
                      }`}>{y}</p>
                    ))}
                  </div>
                )}

                {/* Menü yok işareti */}
                {!hasMenu && (
                  <p className="mt-1 text-xs text-gray-300">—</p>
                )}
              </button>
            )
          })}
        </div>

        {/* Açıklama */}
        <div className="px-5 py-2.5 border-t border-gray-100 flex items-center gap-4 bg-gray-50/60">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-orange-500" />
            <span className="text-xs text-gray-500">Bugün</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-orange-200 ring-1 ring-orange-400" />
            <span className="text-xs text-gray-500">Seçili gün</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-white border border-gray-200" />
            <span className="text-xs text-gray-500">Menü var</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-gray-100 border border-gray-200" />
            <span className="text-xs text-gray-500">Menü yok</span>
          </div>
        </div>
      </div>
    </div>
  )
}
