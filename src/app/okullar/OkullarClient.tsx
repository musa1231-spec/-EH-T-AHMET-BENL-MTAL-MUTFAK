'use client'

import { useState, useTransition } from 'react'
import type { Okul, Rota } from '@/types/database'
import { okulEkle, okulGuncelle, okulSil, okulDurumDegistir, rotaEkle, rotaSil } from './actions'

type Props = {
  okullar: Okul[]
  rotalar: Rota[]
}

type FormState = {
  okul_adi: string
  ilce: string
  rota_id: string
  sorumlu_kisi: string
  telefon: string
  ogrenci_sayisi: string
}

const bosForm: FormState = {
  okul_adi: '',
  ilce: '',
  rota_id: '',
  sorumlu_kisi: '',
  telefon: '',
  ogrenci_sayisi: '',
}

export default function OkullarClient({ okullar, rotalar }: Props) {
  const [modal, setModal] = useState<'ekle' | 'duzenle' | 'sil' | 'rotalar' | null>(null)
  const [seciliOkul, setSeciliOkul] = useState<Okul | null>(null)
  const [form, setForm] = useState<FormState>(bosForm)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [yeniRota, setYeniRota] = useState('')
  const [rotaHata, setRotaHata] = useState<string | null>(null)

  function duzenleAc(okul: Okul) {
    setSeciliOkul(okul)
    setForm({
      okul_adi: okul.okul_adi,
      ilce: okul.ilce,
      rota_id: okul.rota_id ?? '',
      sorumlu_kisi: okul.sorumlu_kisi ?? '',
      telefon: okul.telefon ?? '',
      ogrenci_sayisi: okul.ogrenci_sayisi?.toString() ?? '',
    })
    setModal('duzenle')
  }

  function modalKapat() {
    setModal(null)
    setSeciliOkul(null)
    setForm(bosForm)
    setHata(null)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => fd.set(k, v))

    startTransition(async () => {
      const sonuc =
        modal === 'ekle'
          ? await okulEkle(fd)
          : await okulGuncelle(seciliOkul!.id, fd)

      if ('hata' in sonuc) {
        setHata(sonuc.hata ?? null)
      } else {
        modalKapat()
      }
    })
  }

  function handleSil() {
    startTransition(async () => {
      await okulSil(seciliOkul!.id)
      modalKapat()
    })
  }

  function handleDurum(okul: Okul) {
    startTransition(async () => {
      await okulDurumDegistir(okul.id, !okul.aktif_mi)
    })
  }

  function handleRotaEkle(e: React.FormEvent) {
    e.preventDefault()
    if (!yeniRota.trim()) return
    setRotaHata(null)
    startTransition(async () => {
      const sonuc = await rotaEkle(yeniRota)
      if ('hata' in sonuc) {
        setRotaHata(sonuc.hata ?? null)
      } else {
        setYeniRota('')
      }
    })
  }

  function handleRotaSil(id: string) {
    startTransition(async () => {
      await rotaSil(id)
    })
  }

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        {/* Başlık */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-800">
            Okul Listesi
            <span className="ml-2 text-sm font-normal text-gray-500">
              ({okullar.length} okul)
            </span>
          </h3>
          <div className="flex gap-2">
            <button
              onClick={() => setModal('rotalar')}
              className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
            >
              Rotaları Yönet ({rotalar.length})
            </button>
            <button
              onClick={() => setModal('ekle')}
              className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition-colors"
            >
              + Yeni Okul Ekle
            </button>
          </div>
        </div>

        {/* Tablo */}
        {okullar.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">🏫</p>
            <p className="font-medium">Henüz okul eklenmemiş</p>
            <p className="text-sm mt-1">Yeni Okul Ekle butonuna bas</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-6 py-3 text-left">Okul Adı</th>
                  <th className="px-6 py-3 text-left">İlçe</th>
                  <th className="px-6 py-3 text-left">Rota</th>
                  <th className="px-6 py-3 text-left">Öğrenci</th>
                  <th className="px-6 py-3 text-left">Sorumlu</th>
                  <th className="px-6 py-3 text-left">Telefon</th>
                  <th className="px-6 py-3 text-center">Durum</th>
                  <th className="px-6 py-3 text-center">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {okullar.map((okul) => (
                  <tr key={okul.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3 font-medium text-gray-800">{okul.okul_adi}</td>
                    <td className="px-6 py-3 text-gray-600">{okul.ilce}</td>
                    <td className="px-6 py-3 text-gray-600">
                      {(okul as any).rotalar?.rota_adi ?? (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-gray-600">{okul.ogrenci_sayisi ?? '—'}</td>
                    <td className="px-6 py-3 text-gray-600">{okul.sorumlu_kisi ?? '—'}</td>
                    <td className="px-6 py-3 text-gray-600">{okul.telefon ?? '—'}</td>
                    <td className="px-6 py-3 text-center">
                      <button
                        onClick={() => handleDurum(okul)}
                        disabled={isPending}
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                          okul.aktif_mi
                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {okul.aktif_mi ? 'Aktif' : 'Pasif'}
                      </button>
                    </td>
                    <td className="px-6 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => duzenleAc(okul)}
                          className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                        >
                          Düzenle
                        </button>
                        <span className="text-gray-300">|</span>
                        <button
                          onClick={() => { setSeciliOkul(okul); setModal('sil') }}
                          className="text-red-500 hover:text-red-700 text-xs font-medium"
                        >
                          Sil
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ekle / Düzenle Modal */}
      {(modal === 'ekle' || modal === 'duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal === 'ekle' ? 'Yeni Okul Ekle' : 'Okul Düzenle'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Okul Adı <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.okul_adi}
                  onChange={(e) => setForm({ ...form, okul_adi: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Atatürk İlkokulu"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    İlçe <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.ilce}
                    onChange={(e) => setForm({ ...form, ilce: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder="Merkez"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rota</label>
                  <select
                    value={form.rota_id}
                    onChange={(e) => setForm({ ...form, rota_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                  >
                    <option value="">— Rota Seç —</option>
                    {rotalar.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.rota_adi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sorumlu Kişi</label>
                  <input
                    type="text"
                    value={form.sorumlu_kisi}
                    onChange={(e) => setForm({ ...form, sorumlu_kisi: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder="Ad Soyad"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
                  <input
                    type="tel"
                    value={form.telefon}
                    onChange={(e) => setForm({ ...form, telefon: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder="0555 123 45 67"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Öğrenci Sayısı</label>
                <input
                  type="number"
                  min="0"
                  value={form.ogrenci_sayisi}
                  onChange={(e) => setForm({ ...form, ogrenci_sayisi: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="250"
                />
              </div>

              {hata && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {hata}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={modalKapat}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50 transition-colors"
                >
                  {isPending ? 'Kaydediliyor...' : modal === 'ekle' ? 'Ekle' : 'Güncelle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotaları Yönet Modal */}
      {modal === 'rotalar' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setModal(null); setRotaHata(null); setYeniRota('') }} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Rotaları Yönet</h3>
            <p className="text-sm text-gray-500 mb-5">Güzergah ekle veya sil. Okullar bu rotalara atanır.</p>

            {/* Yeni rota ekle */}
            <form onSubmit={handleRotaEkle} className="flex gap-2 mb-4">
              <input
                type="text"
                value={yeniRota}
                onChange={(e) => setYeniRota(e.target.value)}
                placeholder="Rota adı (ör: Kuzey Güzergahı)"
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
              <button
                type="submit"
                disabled={isPending || !yeniRota.trim()}
                className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50 transition-colors"
              >
                Ekle
              </button>
            </form>

            {rotaHata && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">
                {rotaHata}
              </p>
            )}

            {/* Rota listesi */}
            {rotalar.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-6">Henüz rota eklenmemiş</p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {rotalar.map((r) => (
                  <li key={r.id} className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg">
                    <span className="text-sm text-gray-700 font-medium">{r.rota_adi}</span>
                    <button
                      onClick={() => handleRotaSil(r.id)}
                      disabled={isPending}
                      className="text-xs text-red-500 hover:text-red-700 font-medium disabled:opacity-50"
                    >
                      Sil
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 text-right">
              <button
                onClick={() => { setModal(null); setRotaHata(null); setYeniRota('') }}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sil Onay Modal */}
      {modal === 'sil' && seciliOkul && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Okul Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{seciliOkul.okul_adi}</strong> kalıcı olarak silinecek. Bu okula ait
              kontenjan ve sevkiyat kayıtları da silinir.
            </p>
            <div className="flex gap-3">
              <button
                onClick={modalKapat}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
              >
                İptal
              </button>
              <button
                onClick={handleSil}
                disabled={isPending}
                className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50"
              >
                {isPending ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
