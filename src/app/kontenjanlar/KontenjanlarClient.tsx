'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { GunlukKontenjan, Okul } from '@/types/database'
import { kontenjanKaydet, kontenjanOnay, kontenjanSil } from './actions'

type Props = {
  okullar: Okul[]
  kontenjanlar: GunlukKontenjan[]
  tarih: string
}

type SatirDurum = {
  ogrenci: string
  ogretmen: string
  notlar: string
  duzenle: boolean
}

const ONAY_STIL: Record<string, string> = {
  beklemede: 'bg-yellow-100 text-yellow-700',
  onaylandi: 'bg-green-100 text-green-700',
  reddedildi: 'bg-red-100 text-red-700',
}

const ONAY_ETIKET: Record<string, string> = {
  beklemede: 'Beklemede',
  onaylandi: 'Onaylı',
  reddedildi: 'Reddedildi',
}

export default function KontenjanlarClient({ okullar, kontenjanlar, tarih }: Props) {
  const router = useRouter()
  const [seciliTarih, setSeciliTarih] = useState(tarih)
  const [satirlar, setSatirlar] = useState<Record<string, SatirDurum>>({})
  const [isPending, startTransition] = useTransition()
  const [mesaj, setMesaj] = useState<{ tip: 'basari' | 'hata'; metin: string } | null>(null)

  const kontenjanMap = new Map(kontenjanlar.map((k) => [k.okul_id, k]))

  function tarihDegistir(yeniTarih: string) {
    setSeciliTarih(yeniTarih)
    setSatirlar({})
    setMesaj(null)
    router.push(`/kontenjanlar?tarih=${yeniTarih}`)
  }

  function duzenleAc(okul: Okul) {
    const mevcut = kontenjanMap.get(okul.id)
    setSatirlar((prev) => ({
      ...prev,
      [okul.id]: {
        ogrenci: mevcut?.ogrenci_sayisi?.toString() ?? (okul.ogrenci_sayisi?.toString() ?? ''),
        ogretmen: mevcut?.ogretmen_sayisi?.toString() ?? '',
        notlar: mevcut?.notlar ?? '',
        duzenle: true,
      },
    }))
  }

  function duzenleKapat(okulId: string) {
    setSatirlar((prev) => {
      const yeni = { ...prev }
      delete yeni[okulId]
      return yeni
    })
  }

  function kaydet(okul: Okul) {
    const satir = satirlar[okul.id]
    if (!satir) return
    const ogrenci = parseInt(satir.ogrenci) || 0
    const ogretmen = parseInt(satir.ogretmen) || 0
    setMesaj(null)

    startTransition(async () => {
      const sonuc = await kontenjanKaydet(okul.id, seciliTarih, ogrenci, ogretmen, satir.notlar)
      if ('hata' in sonuc) {
        setMesaj({ tip: 'hata', metin: sonuc.hata ?? 'Hata oluştu' })
      } else {
        setMesaj({ tip: 'basari', metin: `${okul.okul_adi} kaydedildi.` })
        duzenleKapat(okul.id)
      }
    })
  }

  function handleOnay(id: string, durum: 'onaylandi' | 'reddedildi') {
    startTransition(async () => { await kontenjanOnay(id, durum) })
  }

  function handleSil(id: string) {
    startTransition(async () => { await kontenjanSil(id) })
  }

  const toplamOgrenci = kontenjanlar.reduce((t, k) => t + k.ogrenci_sayisi, 0)
  const toplamOgretmen = kontenjanlar.reduce((t, k) => t + k.ogretmen_sayisi, 0)
  const toplamPorsiyon = toplamOgrenci + toplamOgretmen
  const girilenOkul = kontenjanlar.length
  const bekleyenOkul = kontenjanlar.filter((k) => k.onay_durumu === 'beklemede').length

  return (
    <div className="space-y-4">
      {/* Tarih seçici + özet */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-gray-700">Tarih:</label>
          <input
            type="date"
            value={seciliTarih}
            onChange={(e) => tarihDegistir(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>

        <div className="flex gap-4 ml-auto text-sm">
          <div className="text-center">
            <p className="text-xl font-bold text-blue-600">{girilenOkul}/{okullar.length}</p>
            <p className="text-xs text-gray-500">Okul Girdi</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-orange-600">{toplamOgrenci}</p>
            <p className="text-xs text-gray-500">Öğrenci</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-purple-600">{toplamOgretmen}</p>
            <p className="text-xs text-gray-500">Öğretmen</p>
          </div>
          <div className="text-center border-l pl-4">
            <p className="text-xl font-bold text-green-600">{toplamPorsiyon}</p>
            <p className="text-xs text-gray-500">Toplam Porsiyon</p>
          </div>
          {bekleyenOkul > 0 && (
            <div className="text-center">
              <p className="text-xl font-bold text-yellow-600">{bekleyenOkul}</p>
              <p className="text-xs text-gray-500">Onay Bekliyor</p>
            </div>
          )}
        </div>
      </div>

      {/* Bildirim */}
      {mesaj && (
        <div className={`rounded-xl border px-5 py-3 text-sm flex items-center justify-between ${mesaj.tip === 'basari' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          <span>{mesaj.metin}</span>
          <button onClick={() => setMesaj(null)} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
      )}

      {/* Tablo */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="px-6 py-3 text-left">Okul</th>
              <th className="px-6 py-3 text-left">İlçe</th>
              <th className="px-6 py-3 text-center">Öğrenci</th>
              <th className="px-6 py-3 text-center">Öğretmen</th>
              <th className="px-6 py-3 text-center">Toplam</th>
              <th className="px-6 py-3 text-center">Durum</th>
              <th className="px-6 py-3 text-center">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {okullar.map((okul) => {
              const mevcut = kontenjanMap.get(okul.id)
              const satir = satirlar[okul.id]
              const duzenlemeModu = satir?.duzenle === true

              return (
                <tr key={okul.id} className={`transition-colors ${duzenlemeModu ? 'bg-orange-50' : 'hover:bg-gray-50'}`}>
                  <td className="px-6 py-3 font-medium text-gray-800">{okul.okul_adi}</td>
                  <td className="px-6 py-3 text-gray-500">{okul.ilce}</td>

                  {duzenlemeModu ? (
                    <>
                      <td className="px-4 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          value={satir.ogrenci}
                          onChange={(e) => setSatirlar((p) => ({ ...p, [okul.id]: { ...p[okul.id], ogrenci: e.target.value } }))}
                          className="w-20 border border-orange-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                        />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          value={satir.ogretmen}
                          onChange={(e) => setSatirlar((p) => ({ ...p, [okul.id]: { ...p[okul.id], ogretmen: e.target.value } }))}
                          className="w-20 border border-orange-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                        />
                      </td>
                      <td className="px-6 py-3 text-center text-gray-500">
                        {(parseInt(satir.ogrenci) || 0) + (parseInt(satir.ogretmen) || 0)}
                      </td>
                      <td className="px-6 py-3 text-center">—</td>
                      <td className="px-6 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => kaydet(okul)}
                            disabled={isPending}
                            className="px-3 py-1 bg-orange-500 text-white text-xs font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50"
                          >
                            Kaydet
                          </button>
                          <button
                            onClick={() => duzenleKapat(okul.id)}
                            className="px-3 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-lg hover:bg-gray-200"
                          >
                            İptal
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-6 py-3 text-center font-medium text-gray-700">
                        {mevcut?.ogrenci_sayisi ?? <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-6 py-3 text-center font-medium text-gray-700">
                        {mevcut?.ogretmen_sayisi ?? <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-6 py-3 text-center font-semibold text-gray-800">
                        {mevcut ? mevcut.ogrenci_sayisi + mevcut.ogretmen_sayisi : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-6 py-3 text-center">
                        {mevcut ? (
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${ONAY_STIL[mevcut.onay_durumu]}`}>
                            {ONAY_ETIKET[mevcut.onay_durumu]}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Girilmedi</span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => duzenleAc(okul)}
                            className="px-2.5 py-1 bg-blue-50 text-blue-600 text-xs font-medium rounded-lg hover:bg-blue-100"
                          >
                            {mevcut ? 'Düzenle' : 'Gir'}
                          </button>
                          {mevcut && mevcut.onay_durumu === 'beklemede' && (
                            <button
                              onClick={() => handleOnay(mevcut.id, 'onaylandi')}
                              disabled={isPending}
                              className="px-2.5 py-1 bg-green-50 text-green-600 text-xs font-medium rounded-lg hover:bg-green-100 disabled:opacity-50"
                            >
                              Onayla
                            </button>
                          )}
                          {mevcut && (
                            <button
                              onClick={() => handleSil(mevcut.id)}
                              disabled={isPending}
                              className="px-2.5 py-1 bg-red-50 text-red-500 text-xs font-medium rounded-lg hover:bg-red-100 disabled:opacity-50"
                            >
                              Sil
                            </button>
                          )}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>

        {okullar.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <p className="font-medium">Sisteme kayıtlı aktif okul yok</p>
            <p className="text-sm mt-1">Önce Okullar sayfasından okul ekleyin</p>
          </div>
        )}
      </div>
    </div>
  )
}
