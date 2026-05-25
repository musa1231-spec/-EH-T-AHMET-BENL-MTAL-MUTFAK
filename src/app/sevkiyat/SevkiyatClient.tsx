'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { sevkiyatKaydet, sevkiyatSil } from './actions'

type Okul = {
  id: string
  okul_adi: string
  ilce: string
  rota_id: string | null
  rotalar?: { rota_adi: string } | { rota_adi: string }[] | null
}

type Kayit = {
  id: string
  okul_id: string
  tarih: string
  teslim_saati: string | null
  teslim_sicakligi: number | null
  teslim_alan_kisi: string | null
  termobox_sayisi: number
  imza_alindi_mi: boolean
  notlar: string | null
}

type Props = { tarih: string; okullar: Okul[]; kayitlar: Kayit[] }

type Form = {
  teslim_saati: string
  teslim_sicakligi: string
  teslim_alan_kisi: string
  termobox_sayisi: string
  imza_alindi_mi: boolean
  notlar: string
}

const bosForm: Form = {
  teslim_saati: '', teslim_sicakligi: '', teslim_alan_kisi: '',
  termobox_sayisi: '1', imza_alindi_mi: false, notlar: '',
}

const HACCP_MIN = 60
const HACCP_MAX = 65

function sicaklikDurum(s: number | null): 'ok' | 'uyari' | 'bilinmiyor' {
  if (s == null) return 'bilinmiyor'
  return s >= HACCP_MIN && s <= HACCP_MAX ? 'ok' : 'uyari'
}

export default function SevkiyatClient({ tarih, okullar, kayitlar }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [modal, setModal] = useState<{ okul: Okul; mevcut: Kayit | null } | null>(null)
  const [form, setForm] = useState<Form>(bosForm)
  const [hata, setHata] = useState<string | null>(null)
  const [silOnay, setSilOnay] = useState<Kayit | null>(null)

  const kayitMap = new Map(kayitlar.map(k => [k.okul_id, k]))

  const teslimEdilen = kayitlar.length
  const bekleyen = okullar.length - teslimEdilen
  const sicaklikUyari = kayitlar.filter(k => sicaklikDurum(k.teslim_sicakligi) === 'uyari').length
  const imzaEksik = kayitlar.filter(k => !k.imza_alindi_mi).length

  function oncekiGun() {
    const d = new Date(tarih); d.setDate(d.getDate() - 1)
    router.push(`/sevkiyat?tarih=${d.toISOString().split('T')[0]}`)
  }
  function sonrakiGun() {
    const d = new Date(tarih); d.setDate(d.getDate() + 1)
    router.push(`/sevkiyat?tarih=${d.toISOString().split('T')[0]}`)
  }

  function kayitAc(okul: Okul) {
    const mevcut = kayitMap.get(okul.id) ?? null
    setForm(mevcut ? {
      teslim_saati: mevcut.teslim_saati ?? '',
      teslim_sicakligi: mevcut.teslim_sicakligi != null ? String(mevcut.teslim_sicakligi) : '',
      teslim_alan_kisi: mevcut.teslim_alan_kisi ?? '',
      termobox_sayisi: String(mevcut.termobox_sayisi),
      imza_alindi_mi: mevcut.imza_alindi_mi,
      notlar: mevcut.notlar ?? '',
    } : bosForm)
    setModal({ okul, mevcut })
    setHata(null)
  }

  function handleKaydet(e: React.FormEvent) {
    e.preventDefault()
    if (!modal) return
    startTransition(async () => {
      const sonuc = await sevkiyatKaydet({
        okul_id: modal.okul.id,
        tarih,
        teslim_saati: form.teslim_saati || null,
        teslim_sicakligi: form.teslim_sicakligi ? parseFloat(form.teslim_sicakligi) : null,
        teslim_alan_kisi: form.teslim_alan_kisi || null,
        termobox_sayisi: parseInt(form.termobox_sayisi) || 1,
        imza_alindi_mi: form.imza_alindi_mi,
        notlar: form.notlar || null,
      })
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else setModal(null)
    })
  }

  function handleSil() {
    if (!silOnay) return
    startTransition(async () => { await sevkiyatSil(silOnay.id); setSilOnay(null) })
  }

  const formatTarih = (t: string) =>
    new Date(t + 'T00:00:00').toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const bugun = new Date().toISOString().split('T')[0]

  return (
    <>
      <div className="space-y-4">

        {/* Başlık + Tarih nav */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Sevkiyat & HACCP Takip</h2>
            <p className="text-xs text-gray-500 mt-0.5">Teslim sıcaklığı: {HACCP_MIN}–{HACCP_MAX} °C arası HACCP uygun</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={oncekiGun} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">‹</button>
            <div className="flex items-center gap-2">
              <span className="px-4 py-1.5 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg min-w-48 text-center">
                {formatTarih(tarih)}
              </span>
              <input type="date" value={tarih}
                onChange={e => router.push(`/sevkiyat?tarih=${e.target.value}`)}
                className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
            </div>
            <button onClick={sonrakiGun} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">›</button>
            {tarih !== bugun && (
              <button onClick={() => router.push('/sevkiyat')}
                className="px-3 py-1.5 text-xs font-medium text-orange-600 border border-orange-200 bg-orange-50 rounded-lg hover:bg-orange-100">
                Bugün
              </button>
            )}
          </div>
        </div>

        {/* Özet kartlar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Toplam Okul', val: okullar.length, renk: 'bg-white border-gray-200 text-gray-700' },
            { label: 'Teslim Edildi', val: teslimEdilen, renk: 'bg-green-50 border-green-200 text-green-700' },
            { label: 'Bekliyor', val: bekleyen, renk: bekleyen > 0 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-gray-50 border-gray-200 text-gray-400' },
            { label: 'Sıcaklık Uyarısı', val: sicaklikUyari, renk: sicaklikUyari > 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-400' },
          ].map(k => (
            <div key={k.label} className={`rounded-xl border p-4 ${k.renk}`}>
              <p className="text-xs font-medium opacity-70">{k.label}</p>
              <p className="text-2xl font-bold mt-1">{k.val}</p>
            </div>
          ))}
        </div>

        {/* Okul listesi */}
        {okullar.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 text-center py-16 text-gray-400">
            <p className="text-3xl mb-3">🚚</p>
            <p className="font-medium">Aktif okul yok</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-5 py-3 text-left">Okul</th>
                  <th className="px-5 py-3 text-left">Rota</th>
                  <th className="px-5 py-3 text-center">Teslim Saati</th>
                  <th className="px-5 py-3 text-center">Sıcaklık (°C)</th>
                  <th className="px-5 py-3 text-left">Teslim Alan</th>
                  <th className="px-5 py-3 text-center">Termobox</th>
                  <th className="px-5 py-3 text-center">İmza</th>
                  <th className="px-5 py-3 text-center">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {okullar.map(okul => {
                  const k = kayitMap.get(okul.id)
                  const sd = k ? sicaklikDurum(k.teslim_sicakligi) : 'bilinmiyor'
                  const teslim = !!k
                  return (
                    <tr key={okul.id} className={`hover:bg-gray-50 transition-colors ${!teslim ? 'opacity-70' : ''}`}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-800">{okul.okul_adi}</p>
                        <p className="text-xs text-gray-400">{okul.ilce}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-gray-500">
                        {(okul.rotalar as any)?.rota_adi ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-center text-gray-700">
                        {k?.teslim_saati ? k.teslim_saati.slice(0, 5) : '—'}
                      </td>
                      <td className="px-5 py-3 text-center">
                        {k?.teslim_sicakligi != null ? (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            sd === 'ok' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}>
                            {k.teslim_sicakligi} °C
                            {sd === 'uyari' && ' ⚠'}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-600">{k?.teslim_alan_kisi ?? '—'}</td>
                      <td className="px-5 py-3 text-center text-gray-600">{k ? k.termobox_sayisi : '—'}</td>
                      <td className="px-5 py-3 text-center">
                        {teslim ? (
                          k!.imza_alindi_mi
                            ? <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Alındı</span>
                            : <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Eksik</span>
                        ) : '—'}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => kayitAc(okul)}
                            className="text-xs font-medium text-orange-600 hover:text-orange-800">
                            {teslim ? 'Düzenle' : 'Kaydet'}
                          </button>
                          {teslim && (
                            <>
                              <span className="text-gray-300">|</span>
                              <button onClick={() => setSilOnay(k!)}
                                className="text-xs font-medium text-red-500 hover:text-red-700">Sil</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* İmza eksik uyarısı */}
        {imzaEksik > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3">
            <p className="text-sm text-amber-800 font-medium">
              {imzaEksik} okulda imza kaydı eksik — HACCP kaydı için imza zorunludur.
            </p>
          </div>
        )}
      </div>

      {/* KAYIT MODAL */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Teslim Kaydı</h3>
            <p className="text-xs text-gray-500 mb-4">
              {modal.okul.okul_adi} — {formatTarih(tarih)}
            </p>
            <form onSubmit={handleKaydet} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teslim Saati</label>
                  <input type="time" value={form.teslim_saati}
                    onChange={e => setForm(f => ({ ...f, teslim_saati: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sıcaklık (°C)
                    <span className="ml-1 text-xs text-gray-400 font-normal">HACCP: {HACCP_MIN}–{HACCP_MAX}</span>
                  </label>
                  <input type="number" step="0.1" value={form.teslim_sicakligi}
                    onChange={e => setForm(f => ({ ...f, teslim_sicakligi: e.target.value }))}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 ${
                      form.teslim_sicakligi && (parseFloat(form.teslim_sicakligi) < HACCP_MIN || parseFloat(form.teslim_sicakligi) > HACCP_MAX)
                        ? 'border-red-400 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="ör: 63.5" />
                  {form.teslim_sicakligi && (parseFloat(form.teslim_sicakligi) < HACCP_MIN || parseFloat(form.teslim_sicakligi) > HACCP_MAX) && (
                    <p className="text-xs text-red-600 mt-0.5">HACCP dışı sıcaklık!</p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teslim Alan Kişi</label>
                <input type="text" value={form.teslim_alan_kisi}
                  onChange={e => setForm(f => ({ ...f, teslim_alan_kisi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Ad Soyad" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Termobox Sayısı</label>
                <input type="number" min="0" value={form.termobox_sayisi}
                  onChange={e => setForm(f => ({ ...f, termobox_sayisi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input type="checkbox" checked={form.imza_alindi_mi}
                  onChange={e => setForm(f => ({ ...f, imza_alindi_mi: e.target.checked }))}
                  className="w-4 h-4 accent-orange-500" />
                <span className="text-sm font-medium text-gray-700">İmza alındı (HACCP zorunlu)</span>
              </label>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <textarea value={form.notlar}
                  onChange={e => setForm(f => ({ ...f, notlar: e.target.value }))}
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Opsiyonel..." />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SİL ONAY */}
      {silOnay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSilOnay(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Kayıt Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              {okullar.find(o => o.id === silOnay.okul_id)?.okul_adi} için {formatTarih(tarih)} sevkiyat kaydı silinecek.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setSilOnay(null)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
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
