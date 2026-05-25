'use client'

import { useState, useTransition } from 'react'
import type { Ogrenci } from '@/types/database'

type OkulKisa = { id: string; okul_adi: string }
import { ogrenciEkle, ogrenciGuncelle, ogrenciSil } from './actions'

type Props = { ogrenciler: Ogrenci[]; okullar: OkulKisa[] }

type Form = { ad_soyad: string; okul_id: string; sinif: string }
const bosForm: Form = { ad_soyad: '', okul_id: '', sinif: '' }

export default function OgrencilerClient({ ogrenciler, okullar }: Props) {
  const [aramaOkul, setAramaOkul] = useState<string>('tumu')
  const [modal, setModal] = useState<'ekle' | 'duzenle' | 'sil' | null>(null)
  const [secili, setSecili] = useState<Ogrenci | null>(null)
  const [form, setForm] = useState<Form>(bosForm)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const liste = aramaOkul === 'tumu'
    ? ogrenciler
    : ogrenciler.filter(o => o.okul_id === aramaOkul)

  function duzenleAc(o: Ogrenci) {
    setSecili(o)
    setForm({ ad_soyad: o.ad_soyad, okul_id: o.okul_id, sinif: o.sinif ?? '' })
    setModal('duzenle')
    setHata(null)
  }

  function modalKapat() { setModal(null); setSecili(null); setForm(bosForm); setHata(null) }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = modal === 'ekle' ? await ogrenciEkle(fd) : await ogrenciGuncelle(secili!.id, fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleSil() {
    startTransition(async () => { await ogrenciSil(secili!.id); modalKapat() })
  }

  const okulAdi = (okul_id: string) => okullar.find(o => o.id === okul_id)?.okul_adi ?? '—'

  const okulSayilari = okullar.map(okul => ({
    ...okul,
    ogrenci_sayisi: ogrenciler.filter(o => o.okul_id === okul.id).length,
  })).filter(o => o.ogrenci_sayisi > 0)

  return (
    <>
      <div className="space-y-4">
        {/* Başlık + Buton */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Öğrenci Yönetimi</h2>
            <p className="text-xs text-gray-500 mt-0.5">Toplam {ogrenciler.length} öğrenci</p>
          </div>
          <button onClick={() => { setModal('ekle'); setHata(null) }}
            className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition-colors">
            + Öğrenci Ekle
          </button>
        </div>

        {/* Okul özet kartları */}
        {okulSayilari.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {okulSayilari.map(okul => (
              <button key={okul.id} onClick={() => setAramaOkul(aramaOkul === okul.id ? 'tumu' : okul.id)}
                className={`bg-white rounded-xl border p-3 text-left transition-all ${aramaOkul === okul.id ? 'border-orange-400 ring-1 ring-orange-300' : 'border-gray-200 hover:border-gray-300'}`}>
                <p className="text-xs text-gray-500 truncate">{okul.okul_adi}</p>
                <p className="text-xl font-bold text-gray-800 mt-0.5">{okul.ogrenci_sayisi}</p>
                <p className="text-xs text-gray-400">öğrenci</p>
              </button>
            ))}
          </div>
        )}

        {/* Okul filtre sekmeleri */}
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setAramaOkul('tumu')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${aramaOkul === 'tumu' ? 'bg-slate-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            Tümü ({ogrenciler.length})
          </button>
          {okullar.map(okul => {
            const sayi = ogrenciler.filter(o => o.okul_id === okul.id).length
            if (sayi === 0) return null
            return (
              <button key={okul.id} onClick={() => setAramaOkul(okul.id)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${aramaOkul === okul.id ? 'bg-slate-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                {okul.okul_adi} ({sayi})
              </button>
            )
          })}
        </div>

        {/* Tablo */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {liste.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-3xl mb-3">🎒</p>
              <p className="font-medium">Kayıtlı öğrenci yok</p>
              <p className="text-sm mt-1">Öğrenci Ekle butonuna bas</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-6 py-3 text-left">Ad Soyad</th>
                  <th className="px-6 py-3 text-left">Okul</th>
                  <th className="px-6 py-3 text-left">Sınıf</th>
                  <th className="px-6 py-3 text-center">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {liste.map(o => (
                  <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3 font-medium text-gray-800">{o.ad_soyad}</td>
                    <td className="px-6 py-3 text-gray-500">{(o as any).okullar?.okul_adi ?? okulAdi(o.okul_id)}</td>
                    <td className="px-6 py-3 text-gray-500">{o.sinif ?? '—'}</td>
                    <td className="px-6 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => duzenleAc(o)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                        <span className="text-gray-300">|</span>
                        <button onClick={() => { setSecili(o); setModal('sil') }} className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Ekle/Düzenle Modal */}
      {(modal === 'ekle' || modal === 'duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal === 'ekle' ? 'Yeni Öğrenci Ekle' : 'Öğrenci Düzenle'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ad Soyad <span className="text-red-500">*</span></label>
                <input required type="text" value={form.ad_soyad}
                  onChange={e => setForm({ ...form, ad_soyad: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Ad Soyad" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Okul <span className="text-red-500">*</span></label>
                <select required value={form.okul_id} onChange={e => setForm({ ...form, okul_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">— Okul Seç —</option>
                  {okullar.map(o => <option key={o.id} value={o.id}>{o.okul_adi}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sınıf</label>
                <input type="text" value={form.sinif} onChange={e => setForm({ ...form, sinif: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Örn: 5-A" />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={modalKapat}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : modal === 'ekle' ? 'Ekle' : 'Güncelle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sil Modal */}
      {modal === 'sil' && secili && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Öğrenci Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6"><strong>{secili.ad_soyad}</strong> kalıcı olarak silinecek.</p>
            <div className="flex gap-3">
              <button onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
              <button onClick={handleSil} disabled={isPending}
                className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50">
                {isPending ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
