'use client'

import { useState, useTransition, useMemo } from 'react'
import type { UretimKaydi, Personel } from '@/types/database'
import { uretimKaydiOlustur, uretimKaydiGuncelle, uretimKaydiSil } from './actions'

type NobetSatir = { personel_id: string; baslangic_tarihi: string; bitis_tarihi: string }
type ReceteSatir = { malzeme_adi: string; birim: string; porsiyon_gramaj: number }

type Props = {
  kayitlar: UretimKaydi[]
  personeller: Pick<Personel, 'id' | 'ad_soyad' | 'gorev'>[]
  nobetler: NobetSatir[]
  menuByTarih: Record<string, string>
  menuIdsByTarih: Record<string, string[]>
  recetelerByYemek: Record<string, ReceteSatir[]>
  toplamOkulOgrencisi: number
}

type KayitForm = {
  tarih: string
  asci_id: string
  yardimci_ids: string[]
  ogretmen_ids: string[]
  ogrenci_notu: string
  uretilen_yemekler: string
  notlar: string
}

const bosForm = (bugun: string): KayitForm => ({
  tarih: bugun,
  asci_id: '',
  yardimci_ids: [],
  ogretmen_ids: [],
  ogrenci_notu: '',
  uretilen_yemekler: '',
  notlar: '',
})

function miktarGoster(miktar: number, birim: string): string {
  if (birim === 'adet') return `${Math.round(miktar)} adet`
  if (birim === 'litre') return `${miktar.toFixed(1)} L`
  const gram = birim === 'kg' ? miktar * 1000 : miktar
  if (gram >= 1000) return `${(gram / 1000).toFixed(2)} kg`
  return `${Math.round(gram)} gr`
}

export default function UretimKayitlariClient({ kayitlar, personeller, nobetler, menuByTarih, menuIdsByTarih, recetelerByYemek, toplamOkulOgrencisi }: Props) {
  const bugun = new Date().toISOString().split('T')[0]
  const [modal, setModal] = useState<'form' | 'detay' | 'sil' | null>(null)
  const [secili, setSecili] = useState<UretimKaydi | null>(null)
  const [form, setForm] = useState<KayitForm>(bosForm(bugun))
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [filtreTarih, setFiltreTarih] = useState('')

  const asciler = personeller.filter(p => p.gorev === 'asci')
  const yardimcilar = personeller.filter(p =>
    ['yardimci', 'alan_sefi', 'teknik_mudur_yardimcisi'].includes(p.gorev)
  )
  const ogretmenler = personeller.filter(p =>
    p.gorev === 'ogretmen' || p.gorev === 'nobetci_ogretmen'
  )

  const personelById = useMemo(() =>
    new Map(personeller.map(p => [p.id, p.ad_soyad])),
    [personeller]
  )

  // O gün nöbetçi olan öğretmenler
  function gunNobetcileri(tarih: string) {
    return nobetler
      .filter(n => n.baslangic_tarihi <= tarih && n.bitis_tarihi >= tarih)
      .map(n => n.personel_id)
  }

  function yeniKayitAc() {
    const nobetci = gunNobetcileri(bugun)
    setForm({ ...bosForm(bugun), ogretmen_ids: nobetci, uretilen_yemekler: menuByTarih[bugun] ?? '' })
    setSecili(null)
    setModal('form')
    setHata(null)
  }

  function duzenleAc(k: UretimKaydi) {
    setForm({
      tarih: k.tarih,
      asci_id: k.asci_id,
      yardimci_ids: k.yardimci_ids ?? [],
      ogretmen_ids: k.ogretmen_ids ?? [],
      ogrenci_notu: k.ogrenci_notu ?? '',
      uretilen_yemekler: k.uretilen_yemekler ?? '',
      notlar: k.notlar ?? '',
    })
    setSecili(k)
    setModal('form')
    setHata(null)
  }

  function detayAc(k: UretimKaydi) { setSecili(k); setModal('detay') }
  function modalKapat() { setModal(null); setSecili(null); setHata(null) }

  // Tarih değişince nöbet önerisi yap ve menüyü doldur
  function tarihDegistir(tarih: string) {
    const nobetci = gunNobetcileri(tarih)
    setForm(f => ({
      ...f,
      tarih,
      ogretmen_ids: nobetci,
      uretilen_yemekler: menuByTarih[tarih] ?? f.uretilen_yemekler,
    }))
  }

  function toggleSecim(alan: 'yardimci_ids' | 'ogretmen_ids', id: string) {
    setForm(f => {
      const mevcut = f[alan]
      return {
        ...f,
        [alan]: mevcut.includes(id) ? mevcut.filter(x => x !== id) : [...mevcut, id],
      }
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.asci_id) { setHata('Aşçı seçimi zorunludur.'); return }
    setHata(null)
    startTransition(async () => {
      const payload = {
        tarih: form.tarih,
        asci_id: form.asci_id,
        yardimci_ids: form.yardimci_ids,
        ogretmen_ids: form.ogretmen_ids,
        ogrenci_notu: form.ogrenci_notu,
        uretilen_yemekler: form.uretilen_yemekler,
        notlar: form.notlar,
      }
      const sonuc = secili
        ? await uretimKaydiGuncelle(secili.id, payload)
        : await uretimKaydiOlustur(payload)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleSil() {
    startTransition(async () => { await uretimKaydiSil(secili!.id); modalKapat() })
  }

  const filtreliKayitlar = filtreTarih
    ? kayitlar.filter(k => k.tarih.startsWith(filtreTarih))
    : kayitlar

  const formatTarih = (t: string) => new Date(t + 'T00:00:00').toLocaleDateString('tr-TR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  })

  const bugunKaydi = kayitlar.find(k => k.tarih === bugun)

  return (
    <>
      <div className="space-y-4">
        {/* Başlık */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Üretim Kayıtları</h2>
            <p className="text-xs text-gray-500 mt-0.5">Günlük üretim ve personel takibi — kalite kontrol</p>
          </div>
          <div className="flex items-center gap-3">
            {bugunKaydi ? (
              <span className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-1.5 font-medium">
                Bugün kayıt var
              </span>
            ) : (
              <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 font-medium">
                Bugün kayıt yok
              </span>
            )}
            <button onClick={yeniKayitAc}
              className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition-colors">
              + Yeni Kayıt
            </button>
          </div>
        </div>

        {/* Filtre */}
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-600 font-medium">Ay filtrele:</label>
          <input type="month" value={filtreTarih}
            onChange={e => setFiltreTarih(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
          {filtreTarih && (
            <button onClick={() => setFiltreTarih('')}
              className="text-xs text-gray-500 hover:text-red-600 border border-gray-300 rounded-lg px-2 py-1">
              Temizle
            </button>
          )}
          <span className="text-xs text-gray-400">{filtreliKayitlar.length} kayıt</span>
        </div>

        {/* Liste */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {filtreliKayitlar.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-3xl mb-3">📋</p>
              <p className="font-medium">Kayıt bulunamadı</p>
              <p className="text-sm mt-1">Yeni Kayıt butonuna basarak başla</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-5 py-3 text-left">Tarih</th>
                  <th className="px-5 py-3 text-left">Aşçı</th>
                  <th className="px-5 py-3 text-left">Yardımcı Personel</th>
                  <th className="px-5 py-3 text-left">Nöbetçi Öğretmen</th>
                  <th className="px-5 py-3 text-left">Yemekler</th>
                  <th className="px-5 py-3 text-center">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtreliKayitlar.map(k => (
                  <tr key={k.id} className={`hover:bg-gray-50 transition-colors ${k.tarih === bugun ? 'bg-orange-50/30' : ''}`}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-800 text-xs capitalize">
                        {new Date(k.tarih + 'T00:00:00').toLocaleDateString('tr-TR', { weekday: 'short', day: '2-digit', month: 'short' })}
                      </p>
                      <p className="text-gray-400 text-xs">{k.tarih}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-medium text-gray-800">
                        {personelById.get(k.asci_id) ?? '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-500 text-xs">
                      {(k.yardimci_ids ?? []).length === 0 ? '—' :
                        (k.yardimci_ids ?? []).map(id => personelById.get(id)).filter(Boolean).join(', ')
                      }
                    </td>
                    <td className="px-5 py-3 text-gray-500 text-xs">
                      {(k.ogretmen_ids ?? []).length === 0 ? '—' :
                        (k.ogretmen_ids ?? []).map(id => personelById.get(id)).filter(Boolean).join(', ')
                      }
                    </td>
                    <td className="px-5 py-3 text-gray-500 text-xs max-w-xs truncate">
                      {k.uretilen_yemekler ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => detayAc(k)} className="text-gray-600 hover:text-gray-800 text-xs font-medium">Detay</button>
                        <span className="text-gray-300">|</span>
                        <button onClick={() => duzenleAc(k)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                        <span className="text-gray-300">|</span>
                        <button onClick={() => { setSecili(k); setModal('sil') }} className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* KAYIT FORMU MODAL */}
      {modal === 'form' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto py-4">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {secili ? 'Üretim Kaydı Düzenle' : 'Yeni Üretim Kaydı'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Tarih */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tarih <span className="text-red-500">*</span></label>
                <input required type="date" value={form.tarih}
                  onChange={e => tarihDegistir(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>

              {/* Aşçı - ZORUNLU */}
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <label className="block text-sm font-semibold text-orange-800 mb-2">
                  Görevli Aşçı <span className="text-red-500">*</span>
                  <span className="ml-2 text-xs font-normal text-orange-600">(zorunlu alan)</span>
                </label>
                {asciler.length === 0 ? (
                  <p className="text-xs text-amber-700">Sistemde kayıtlı aşçı yok. Önce Personeller sayfasından aşçı ekleyin.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {asciler.map(p => (
                      <button key={p.id} type="button"
                        onClick={() => setForm(f => ({ ...f, asci_id: p.id }))}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${form.asci_id === p.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-700 border-gray-300 hover:border-orange-400'}`}>
                        {p.ad_soyad}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Yardımcı Personel */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Yardımcı Personel</label>
                {yardimcilar.length === 0 ? (
                  <p className="text-xs text-gray-400">Kayıtlı yardımcı personel yok.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {yardimcilar.map(p => (
                      <label key={p.id} className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-200">
                        <input type="checkbox"
                          checked={form.yardimci_ids.includes(p.id)}
                          onChange={() => toggleSecim('yardimci_ids', p.id)}
                          className="accent-orange-500 w-4 h-4" />
                        <span className="text-sm text-gray-700">{p.ad_soyad}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Nöbetçi Öğretmenler */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Nöbetçi Öğretmenler
                  {form.ogretmen_ids.length > 0 && (
                    <span className="ml-2 text-xs font-normal text-indigo-600">
                      (nöbet takvimine göre önerildi)
                    </span>
                  )}
                </label>
                {ogretmenler.length === 0 ? (
                  <p className="text-xs text-gray-400">Kayıtlı öğretmen yok.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {ogretmenler.map(p => (
                      <label key={p.id} className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-200">
                        <input type="checkbox"
                          checked={form.ogretmen_ids.includes(p.id)}
                          onChange={() => toggleSecim('ogretmen_ids', p.id)}
                          className="accent-indigo-500 w-4 h-4" />
                        <span className="text-sm text-gray-700">{p.ad_soyad}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Öğrenci Notu */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Öğrenciler / Notlar</label>
                <input type="text" value={form.ogrenci_notu}
                  onChange={e => setForm(f => ({ ...f, ogrenci_notu: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Görevli öğrenci sayısı, isimler vb." />
              </div>

              {/* Üretilen Yemekler */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Üretilen Yemek Listesi
                  {menuByTarih[form.tarih] && (
                    <span className="ml-2 text-xs text-green-600">(menüden otomatik dolduruldu)</span>
                  )}
                </label>
                <textarea value={form.uretilen_yemekler}
                  onChange={e => setForm(f => ({ ...f, uretilen_yemekler: e.target.value }))}
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Çorba, ana yemek, pilav..." />
              </div>

              {/* Notlar */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Genel Notlar</label>
                <textarea value={form.notlar}
                  onChange={e => setForm(f => ({ ...f, notlar: e.target.value }))}
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Kalite notu, sorun, öneri..." />
              </div>

              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={modalKapat}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : secili ? 'Güncelle' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAY MODAL */}
      {modal === 'detay' && secili && (() => {
        // O günün menüsündeki yemek reçetelerinden malzeme hesabı
        const yemekIdleri = menuIdsByTarih[secili.tarih] ?? []
        const malzemeGruplu = new Map<string, { malzeme_adi: string; birim: string; toplam: number }>()
        for (const yemekId of yemekIdleri) {
          for (const r of (recetelerByYemek[yemekId] ?? [])) {
            const key = r.malzeme_adi.trim().toLowerCase()
            const mevcut = malzemeGruplu.get(key) ?? { malzeme_adi: r.malzeme_adi, birim: r.birim, toplam: 0 }
            mevcut.toplam += r.porsiyon_gramaj * toplamOkulOgrencisi
            malzemeGruplu.set(key, mevcut)
          }
        }
        const malzemeler = Array.from(malzemeGruplu.values())

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto py-4">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-gray-800">Üretim Kaydı Detayı</h3>
              <p className="text-sm text-gray-500 capitalize">{formatTarih(secili.tarih)}</p>
            </div>
            <div className="space-y-4">
              <div className="bg-orange-50 rounded-xl p-4">
                <p className="text-xs text-orange-600 font-medium mb-1">Görevli Aşçı</p>
                <p className="text-base font-semibold text-gray-800">{personelById.get(secili.asci_id) ?? '—'}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 font-medium mb-1">Yardımcı Personel</p>
                  {(secili.yardimci_ids ?? []).length === 0 ? (
                    <p className="text-sm text-gray-400">—</p>
                  ) : (
                    <ul className="space-y-0.5">
                      {(secili.yardimci_ids ?? []).map(id => (
                        <li key={id} className="text-sm text-gray-700">{personelById.get(id) ?? id}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="bg-indigo-50 rounded-xl p-3">
                  <p className="text-xs text-indigo-600 font-medium mb-1">Nöbetçi Öğretmen</p>
                  {(secili.ogretmen_ids ?? []).length === 0 ? (
                    <p className="text-sm text-gray-400">—</p>
                  ) : (
                    <ul className="space-y-0.5">
                      {(secili.ogretmen_ids ?? []).map(id => (
                        <li key={id} className="text-sm text-indigo-800">{personelById.get(id) ?? id}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {secili.ogrenci_notu && (
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 font-medium mb-1">Öğrenciler</p>
                  <p className="text-sm text-gray-700">{secili.ogrenci_notu}</p>
                </div>
              )}
              {secili.uretilen_yemekler && (
                <div className="bg-green-50 rounded-xl p-3">
                  <p className="text-xs text-green-600 font-medium mb-1">Üretilen Yemekler</p>
                  <p className="text-sm text-gray-700">{secili.uretilen_yemekler}</p>
                </div>
              )}
              {/* Kullanılan Malzeme Miktarları */}
              {malzemeler.length > 0 && (
                <div className="rounded-xl border border-gray-200 overflow-hidden">
                  <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200">
                    <p className="text-xs font-semibold text-gray-700">
                      Kullanılan Malzemeler
                      <span className="ml-2 font-normal text-gray-400">({toplamOkulOgrencisi} porsiyon)</span>
                    </p>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="text-xs text-gray-500 bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left">Malzeme</th>
                        <th className="px-4 py-2 text-right">Miktar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {malzemeler.map((m, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-800 font-medium">{m.malzeme_adi}</td>
                          <td className="px-4 py-2 text-right text-gray-600 font-medium">{miktarGoster(m.toplam, m.birim)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {secili.notlar && (
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 font-medium mb-1">Notlar</p>
                  <p className="text-sm text-gray-700">{secili.notlar}</p>
                </div>
              )}
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={modalKapat}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">Kapat</button>
              <button onClick={() => duzenleAc(secili)}
                className="flex-1 px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600">Düzenle</button>
            </div>
          </div>
        </div>
        )
      })()}

      {/* SİL MODAL */}
      {modal === 'sil' && secili && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Kayıt Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{formatTarih(secili.tarih)}</strong> tarihli üretim kaydı kalıcı olarak silinecek.
            </p>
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
