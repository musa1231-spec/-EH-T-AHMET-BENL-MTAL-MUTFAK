'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  ozetKaydet, giderEkle, giderGuncelle, giderSil,
  soforEkle, soforGuncelle, soforSil, yevmiyeKaydet,
} from './actions'

const AYLAR = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

const para = (n: number) =>
  n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺'

type Ozet = {
  gelen_odenek: number
  ogrenci_dagitim_yuzdesi: number
  ogretmen_dagitim_yuzdesi: number
  notlar: string | null
} | null

type Gider = {
  id: string
  gider_turu: 'personel_maas' | 'malzeme_alim' | 'diger'
  aciklama: string
  miktar: number
  created_at: string
}

type Sofor = {
  id: string
  sofor_adi: string
  aylik_ucret: number
  aktif_mi: boolean
  notlar: string | null
}

type Ogrenci = { id: string; ad_soyad: string; okullar?: any }
type YevmiyeKayit = { ogrenci_id: string; gun_sayisi: number }
type Sozlesmeli = { id: string; ad_soyad: string; calisma_sekli: string; maas: number | null; ek_ders: number | null }

type Props = {
  yil: number
  ay: number
  ozet: Ozet
  giderler: Gider[]
  soforler: Sofor[]
  yevmiyeler: YevmiyeKayit[]
  ogrenciler: Ogrenci[]
  sozlesmeli: Sozlesmeli[]
}

type GiderForm = { gider_turu: string; aciklama: string; miktar: string }
type SoforForm = { sofor_adi: string; aylik_ucret: string; aktif_mi: boolean; notlar: string }
type Modal =
  | { tur: 'gider_ekle'; oncedenTur: string }
  | { tur: 'gider_duzenle'; gider: Gider }
  | { tur: 'gider_sil'; gider: Gider }
  | { tur: 'sofor_ekle' }
  | { tur: 'sofor_duzenle'; sofor: Sofor }
  | { tur: 'sofor_sil'; sofor: Sofor }
  | null

export default function MuhasebeClient({
  yil, ay, ozet, giderler, soforler, yevmiyeler, ogrenciler, sozlesmeli,
}: Props) {
  const router = useRouter()
  const [sekme, setSekme] = useState<'ozet' | 'giderler' | 'yevmiye' | 'soforler'>('ozet')
  const [isPending, startTransition] = useTransition()
  const [modal, setModal] = useState<Modal>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [basari, setBasari] = useState<string | null>(null)

  const [ozetForm, setOzetForm] = useState({
    gelen_odenek: String(ozet?.gelen_odenek ?? 0),
    ogrenci_dagitim_yuzdesi: String(ozet?.ogrenci_dagitim_yuzdesi ?? 0),
    ogretmen_dagitim_yuzdesi: String(ozet?.ogretmen_dagitim_yuzdesi ?? 0),
    notlar: ozet?.notlar ?? '',
  })

  const [gunMap, setGunMap] = useState<Map<string, number>>(() => {
    const m = new Map<string, number>()
    ogrenciler.forEach(o => m.set(o.id, 0))
    yevmiyeler.forEach(y => m.set(y.ogrenci_id, y.gun_sayisi))
    return m
  })

  const [giderForm, setGiderForm] = useState<GiderForm>({
    gider_turu: 'personel_maas', aciklama: '', miktar: '',
  })
  const [soforForm, setSoforForm] = useState<SoforForm>({
    sofor_adi: '', aylik_ucret: '', aktif_mi: true, notlar: '',
  })

  // ── Hesaplamalar ─────────────────────────────────────────────────────────────
  const toplamPersonelMaas = useMemo(() =>
    giderler.filter(g => g.gider_turu === 'personel_maas').reduce((s, g) => s + g.miktar, 0), [giderler])
  const toplamMalzeme = useMemo(() =>
    giderler.filter(g => g.gider_turu === 'malzeme_alim').reduce((s, g) => s + g.miktar, 0), [giderler])
  const toplamDiger = useMemo(() =>
    giderler.filter(g => g.gider_turu === 'diger').reduce((s, g) => s + g.miktar, 0), [giderler])
  const toplamSofor = useMemo(() =>
    soforler.filter(s => s.aktif_mi).reduce((s, sf) => s + sf.aylik_ucret, 0), [soforler])
  const toplamSozlesmeli = useMemo(() =>
    sozlesmeli.reduce((s, p) => s + (p.maas ?? 0) + (p.ek_ders ?? 0), 0), [sozlesmeli])
  const toplamGider = toplamPersonelMaas + toplamMalzeme + toplamSofor + toplamDiger + toplamSozlesmeli

  const gelenOdenek = parseFloat(ozetForm.gelen_odenek) || 0
  const ogrenciYuzde = parseFloat(ozetForm.ogrenci_dagitim_yuzdesi) || 0
  const ogretmenYuzde = parseFloat(ozetForm.ogretmen_dagitim_yuzdesi) || 0
  const netKar = gelenOdenek - toplamGider
  const ogrenciHavuz = netKar > 0 ? (netKar * ogrenciYuzde) / 100 : 0
  const ogretmenHavuz = netKar > 0 ? (netKar * ogretmenYuzde) / 100 : 0

  const toplamGun = useMemo(() =>
    Array.from(gunMap.values()).reduce((s, g) => s + g, 0), [gunMap])
  const gunlukYevmiye = toplamGun > 0 ? ogrenciHavuz / toplamGun : 0

  // ── Ay navigasyon ────────────────────────────────────────────────────────────
  function oncekiAy() {
    if (ay === 1) router.push(`/muhasebe?yil=${yil - 1}&ay=12`)
    else router.push(`/muhasebe?yil=${yil}&ay=${ay - 1}`)
  }
  function sonrakiAy() {
    if (ay === 12) router.push(`/muhasebe?yil=${yil + 1}&ay=1`)
    else router.push(`/muhasebe?yil=${yil}&ay=${ay + 1}`)
  }

  // ── Özet kaydet ───────────────────────────────────────────────────────────────
  function handleOzetKaydet() {
    setHata(null); setBasari(null)
    startTransition(async () => {
      const sonuc = await ozetKaydet(yil, ay, {
        gelen_odenek: parseFloat(ozetForm.gelen_odenek) || 0,
        ogrenci_dagitim_yuzdesi: parseFloat(ozetForm.ogrenci_dagitim_yuzdesi) || 0,
        ogretmen_dagitim_yuzdesi: parseFloat(ozetForm.ogretmen_dagitim_yuzdesi) || 0,
        notlar: ozetForm.notlar || null,
      })
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else setBasari('Kaydedildi.')
    })
  }

  // ── Gider CRUD ────────────────────────────────────────────────────────────────
  function giderEkleAc(tur: string) {
    setGiderForm({ gider_turu: tur, aciklama: '', miktar: '' })
    setModal({ tur: 'gider_ekle', oncedenTur: tur })
    setHata(null)
  }
  function giderDuzenleAc(g: Gider) {
    setGiderForm({ gider_turu: g.gider_turu, aciklama: g.aciklama, miktar: String(g.miktar) })
    setModal({ tur: 'gider_duzenle', gider: g })
    setHata(null)
  }
  function handleGiderSubmit(e: React.FormEvent) {
    e.preventDefault(); setHata(null)
    const miktar = parseFloat(giderForm.miktar)
    if (!miktar || miktar <= 0) { setHata('Geçerli bir miktar giriniz.'); return }
    if (!giderForm.aciklama.trim()) { setHata('Açıklama giriniz.'); return }
    startTransition(async () => {
      const sonuc = modal?.tur === 'gider_ekle'
        ? await giderEkle({ yil, ay, gider_turu: giderForm.gider_turu, aciklama: giderForm.aciklama.trim(), miktar })
        : modal?.tur === 'gider_duzenle'
        ? await giderGuncelle(modal.gider.id, { gider_turu: giderForm.gider_turu, aciklama: giderForm.aciklama.trim(), miktar })
        : null
      if (sonuc && 'hata' in sonuc) setHata(sonuc.hata ?? null)
      else setModal(null)
    })
  }
  function handleGiderSil() {
    if (modal?.tur !== 'gider_sil') return
    startTransition(async () => { await giderSil(modal.gider.id); setModal(null) })
  }

  // ── Şoför CRUD ────────────────────────────────────────────────────────────────
  function soforEkleAc() {
    setSoforForm({ sofor_adi: '', aylik_ucret: '', aktif_mi: true, notlar: '' })
    setModal({ tur: 'sofor_ekle' }); setHata(null)
  }
  function soforDuzenleAc(s: Sofor) {
    setSoforForm({ sofor_adi: s.sofor_adi, aylik_ucret: String(s.aylik_ucret), aktif_mi: s.aktif_mi, notlar: s.notlar ?? '' })
    setModal({ tur: 'sofor_duzenle', sofor: s }); setHata(null)
  }
  function handleSoforSubmit(e: React.FormEvent) {
    e.preventDefault(); setHata(null)
    if (!soforForm.sofor_adi.trim()) { setHata('Şoför adı gereklidir.'); return }
    const miktar = parseFloat(soforForm.aylik_ucret)
    if (!miktar || miktar <= 0) { setHata('Geçerli bir ücret giriniz.'); return }
    startTransition(async () => {
      const sonuc = modal?.tur === 'sofor_ekle'
        ? await soforEkle({ sofor_adi: soforForm.sofor_adi.trim(), aylik_ucret: miktar, notlar: soforForm.notlar || undefined })
        : modal?.tur === 'sofor_duzenle'
        ? await soforGuncelle(modal.sofor.id, { sofor_adi: soforForm.sofor_adi.trim(), aylik_ucret: miktar, aktif_mi: soforForm.aktif_mi, notlar: soforForm.notlar || undefined })
        : null
      if (sonuc && 'hata' in sonuc) setHata(sonuc.hata ?? null)
      else setModal(null)
    })
  }
  function handleSoforSil() {
    if (modal?.tur !== 'sofor_sil') return
    startTransition(async () => { await soforSil(modal.sofor.id); setModal(null) })
  }

  // ── Yevmiye kaydet ───────────────────────────────────────────────────────────
  function handleYevmiyeKaydet() {
    setHata(null); setBasari(null)
    startTransition(async () => {
      const sonuc = await yevmiyeKaydet(yil, ay,
        Array.from(gunMap.entries()).map(([ogrenci_id, gun_sayisi]) => ({ ogrenci_id, gun_sayisi }))
      )
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else setBasari('Yevmiye kayıtları kaydedildi.')
    })
  }

  // ── Gider section ─────────────────────────────────────────────────────────────
  function GiderSection({ tur, baslik }: { tur: 'personel_maas' | 'malzeme_alim' | 'diger'; baslik: string }) {
    const liste = giderler.filter(g => g.gider_turu === tur)
    const toplam = liste.reduce((s, g) => s + g.miktar, 0)
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-gray-700">{baslik}</h4>
            <p className="text-xs text-gray-500 mt-0.5">Toplam: <span className="font-medium text-gray-700">{para(toplam)}</span></p>
          </div>
          <button onClick={() => giderEkleAc(tur)}
            className="px-3 py-1.5 bg-orange-500 text-white text-xs font-medium rounded-lg hover:bg-orange-600">
            + Ekle
          </button>
        </div>
        {liste.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">Henüz kayıt yok</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              {liste.map(g => (
                <tr key={g.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 text-gray-800">{g.aciklama}</td>
                  <td className="px-5 py-3 text-right font-medium text-gray-800 whitespace-nowrap">{para(g.miktar)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => giderDuzenleAc(g)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                      <span className="text-gray-300">|</span>
                      <button onClick={() => { setModal({ tur: 'gider_sil', gider: g }); setHata(null) }}
                        className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    )
  }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="space-y-4">

        {/* Başlık + Ay navigasyon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Muhasebe</h2>
            <p className="text-xs text-gray-500 mt-0.5">{AYLAR[ay]} {yil} dönemi</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={oncekiAy} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">‹</button>
            <span className="px-5 py-1.5 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg min-w-32 text-center">
              {AYLAR[ay]} {yil}
            </span>
            <button onClick={sonrakiAy} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-lg">›</button>
          </div>
        </div>

        {basari && !modal && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl">{basari}</div>
        )}
        {hata && !modal && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl">{hata}</div>
        )}

        {/* Sekmeler */}
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
          {([
            { key: 'ozet',      label: 'Genel Bakış' },
            { key: 'giderler',  label: 'Giderler' },
            { key: 'yevmiye',   label: 'Öğrenci Yevmiyeleri' },
            { key: 'soforler',  label: 'Şoför Ücretleri' },
          ] as const).map(t => (
            <button key={t.key} onClick={() => { setSekme(t.key); setHata(null); setBasari(null) }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                sekme === t.key ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── GENEL BAKIŞ ──────────────────────────────────────────────────────── */}
        {sekme === 'ozet' && (
          <div className="space-y-4">
            {/* Girdi formu */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">Gelir & Dağıtım Ayarları</h3>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Gelen Ödenek (₺)</label>
                  <input type="number" min="0" step="0.01" value={ozetForm.gelen_odenek}
                    onChange={e => setOzetForm(f => ({ ...f, gelen_odenek: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Öğrenci Dağıtım Oranı (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={ozetForm.ogrenci_dagitim_yuzdesi}
                    onChange={e => setOzetForm(f => ({ ...f, ogrenci_dagitim_yuzdesi: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Öğretmen Dağıtım Oranı (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={ozetForm.ogretmen_dagitim_yuzdesi}
                    onChange={e => setOzetForm(f => ({ ...f, ogretmen_dagitim_yuzdesi: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
              </div>
              <div className="mt-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">Notlar</label>
                <input type="text" value={ozetForm.notlar}
                  onChange={e => setOzetForm(f => ({ ...f, notlar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Opsiyonel..." />
              </div>
              <div className="mt-4 flex justify-end">
                <button onClick={handleOzetKaydet} disabled={isPending}
                  className="px-5 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </div>

            {/* Finansal özet */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                  <h4 className="text-sm font-semibold text-gray-700">Gider Özeti</h4>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    {[
                      { label: 'Sözleşmeli Personel Maaşları', val: toplamSozlesmeli },
                      { label: 'Diğer Personel Maaşları', val: toplamPersonelMaas },
                      { label: 'Malzeme Alım', val: toplamMalzeme },
                      { label: 'Şoför Ücretleri', val: toplamSofor },
                      { label: 'Diğer Harcamalar', val: toplamDiger },
                    ].map(r => (
                      <tr key={r.label} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-gray-600">{r.label}</td>
                        <td className="px-5 py-3 text-right font-medium text-gray-800">{para(r.val)}</td>
                      </tr>
                    ))}
                    <tr className="bg-red-50">
                      <td className="px-5 py-3 font-bold text-red-700">Toplam Gider</td>
                      <td className="px-5 py-3 text-right font-bold text-red-700">{para(toplamGider)}</td>
                    </tr>
                    <tr className="bg-green-50">
                      <td className="px-5 py-3 font-bold text-green-700">Gelen Ödenek</td>
                      <td className="px-5 py-3 text-right font-bold text-green-700">{para(gelenOdenek)}</td>
                    </tr>
                    <tr className={netKar >= 0 ? 'bg-blue-50' : 'bg-red-100'}>
                      <td className={`px-5 py-3 font-extrabold text-base ${netKar >= 0 ? 'text-blue-700' : 'text-red-700'}`}>
                        Net Kar
                      </td>
                      <td className={`px-5 py-3 text-right font-extrabold text-base ${netKar >= 0 ? 'text-blue-700' : 'text-red-700'}`}>
                        {para(netKar)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                  <h4 className="text-sm font-semibold text-gray-700">Dağıtım Hesabı</h4>
                </div>
                <div className="p-5 space-y-3">
                  {netKar < 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                      <p className="text-xs text-red-600 font-medium">Uyarı: Net kar negatif, dağıtım yapılamaz.</p>
                    </div>
                  )}
                  <div className={`rounded-xl p-4 ${ogrenciHavuz > 0 ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50 border border-gray-200'}`}>
                    <p className="text-xs font-medium text-gray-500 mb-1">
                      Öğrenci Havuzu &nbsp;
                      <span className="text-gray-400">(%{ogrenciYuzde} × Net Kar)</span>
                    </p>
                    <p className={`text-2xl font-bold ${ogrenciHavuz > 0 ? 'text-amber-700' : 'text-gray-400'}`}>
                      {para(ogrenciHavuz)}
                    </p>
                    {toplamGun > 0 ? (
                      <p className="text-xs text-amber-600 mt-1.5">
                        Günlük yevmiye: <strong>{para(gunlukYevmiye)}</strong>
                        <span className="text-gray-400 ml-1.5">({toplamGun} toplam gün üzerinden)</span>
                      </p>
                    ) : ogrenciHavuz > 0 ? (
                      <p className="text-xs text-amber-500 mt-1">
                        Yevmiye sekmesinden öğrenci gün sayılarını girin
                      </p>
                    ) : null}
                  </div>
                  <div className={`rounded-xl p-4 ${ogretmenHavuz > 0 ? 'bg-indigo-50 border border-indigo-200' : 'bg-gray-50 border border-gray-200'}`}>
                    <p className="text-xs font-medium text-gray-500 mb-1">
                      Öğretmen Havuzu &nbsp;
                      <span className="text-gray-400">(%{ogretmenYuzde} × Net Kar)</span>
                    </p>
                    <p className={`text-2xl font-bold ${ogretmenHavuz > 0 ? 'text-indigo-700' : 'text-gray-400'}`}>
                      {para(ogretmenHavuz)}
                    </p>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-gray-500 mb-1">Formül</p>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      Net Kar = Gelen Ödenek − Tüm Giderler<br />
                      Günlük Yevmiye = Öğrenci Havuzu ÷ Toplam Gün<br />
                      Öğrenci Ücreti = Kişi Günü × Günlük Yevmiye
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── GİDERLER ────────────────────────────────────────────────────────── */}
        {sekme === 'giderler' && (
          <div className="space-y-4">
            {/* Sözleşmeli personel — otomatik, salt-okunur */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-blue-50 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-blue-800">Sözleşmeli Personel Maaşları</h4>
                  <p className="text-xs text-blue-600 mt-0.5">
                    Personeller sayfasından otomatik çekilir. Toplam: <span className="font-medium">{para(toplamSozlesmeli)}</span>
                  </p>
                </div>
                <span className="text-xs text-blue-500 bg-blue-100 px-2 py-1 rounded-full">Otomatik</span>
              </div>
              {sozlesmeli.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">
                  Sözleşmeli veya sözleşme+ek ders çalışan aktif personel yok
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <tr>
                      <th className="px-5 py-3 text-left">Personel</th>
                      <th className="px-5 py-3 text-left">Çalışma Şekli</th>
                      <th className="px-5 py-3 text-right">Maaş</th>
                      <th className="px-5 py-3 text-right">Ek Ders</th>
                      <th className="px-5 py-3 text-right">Toplam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sozlesmeli.map(p => {
                      const toplam = (p.maas ?? 0) + (p.ek_ders ?? 0)
                      return (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3 font-medium text-gray-800">{p.ad_soyad}</td>
                          <td className="px-5 py-3 text-gray-500 text-xs">
                            {p.calisma_sekli === 'sozlesmeli_ekders' ? 'Sözleşme + Ek Ders' : 'Sözleşmeli'}
                          </td>
                          <td className="px-5 py-3 text-right text-gray-700">{p.maas != null ? para(p.maas) : '—'}</td>
                          <td className="px-5 py-3 text-right text-indigo-600">
                            {p.calisma_sekli === 'sozlesmeli_ekders' && p.ek_ders != null ? para(p.ek_ders) : '—'}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-gray-800">{para(toplam)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <GiderSection tur="personel_maas" baslik="Diğer Personel Maaşları" />
            <GiderSection tur="malzeme_alim" baslik="Malzeme Alım Harcamaları" />
            <GiderSection tur="diger" baslik="Diğer Harcamalar" />
          </div>
        )}

        {/* ── YEVMİYE ─────────────────────────────────────────────────────────── */}
        {sekme === 'yevmiye' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
                <p className="text-xs text-amber-600">Öğrenci Havuzu</p>
                <p className="text-xl font-bold text-amber-700 mt-1">{para(ogrenciHavuz)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
                <p className="text-xs text-gray-500">Toplam Gün</p>
                <p className="text-xl font-bold text-gray-700 mt-1">{toplamGun}</p>
              </div>
              <div className="bg-green-50 rounded-xl border border-green-200 p-4">
                <p className="text-xs text-green-600">Günlük Yevmiye</p>
                <p className="text-xl font-bold text-green-700 mt-1">
                  {toplamGun > 0 ? para(gunlukYevmiye) : '—'}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-gray-700">
                  Öğrenci Yevmiye Listesi
                  <span className="ml-2 text-xs font-normal text-gray-400">— her öğrencinin kaç gün mutfakta görev aldığını girin</span>
                </h4>
                <button onClick={handleYevmiyeKaydet} disabled={isPending}
                  className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
              {ogrenciler.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-12">Sisteme kayıtlı öğrenci yok</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <tr>
                      <th className="px-5 py-3 text-left">Öğrenci</th>
                      <th className="px-5 py-3 text-left">Okul</th>
                      <th className="px-5 py-3 text-center">Gün Sayısı</th>
                      <th className="px-5 py-3 text-right">Aylık Ücret</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {ogrenciler.map(o => {
                      const gun = gunMap.get(o.id) ?? 0
                      const ucret = gun * gunlukYevmiye
                      return (
                        <tr key={o.id} className={`hover:bg-gray-50 ${gun === 0 ? 'opacity-50' : ''}`}>
                          <td className="px-5 py-3 font-medium text-gray-800">{o.ad_soyad}</td>
                          <td className="px-5 py-3 text-gray-500 text-xs">{o.okullar?.okul_adi ?? '—'}</td>
                          <td className="px-5 py-3 text-center">
                            <input type="number" min="0" max="31" value={gun}
                              onChange={e => {
                                const v = Math.min(31, Math.max(0, parseInt(e.target.value) || 0))
                                setGunMap(m => { const nm = new Map(m); nm.set(o.id, v); return nm })
                              }}
                              className="w-16 text-center border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                            />
                          </td>
                          <td className="px-5 py-3 text-right font-medium text-gray-800">
                            {gun > 0 && toplamGun > 0 ? para(ucret) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── ŞOFÖRLER ────────────────────────────────────────────────────────── */}
        {sekme === 'soforler' && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start justify-between">
              <div>
                <p className="text-sm text-blue-800 font-medium">Sabit Aylık Şoför Ücretleri</p>
                <p className="text-xs text-blue-600 mt-0.5">
                  Aktif şoförlerin ücretleri her ay otomatik olarak toplam gidere eklenir.
                  Aktif şoför toplamı: <strong>{para(toplamSofor)}</strong>
                </p>
              </div>
              <button onClick={soforEkleAc}
                className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 shrink-0 ml-4">
                + Şoför Ekle
              </button>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              {soforler.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-12">Henüz şoför kaydı yok</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <tr>
                      <th className="px-5 py-3 text-left">Şoför Adı</th>
                      <th className="px-5 py-3 text-right">Aylık Ücret</th>
                      <th className="px-5 py-3 text-center">Durum</th>
                      <th className="px-5 py-3 text-left">Notlar</th>
                      <th className="px-5 py-3 text-center">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {soforler.map(s => (
                      <tr key={s.id} className={`hover:bg-gray-50 ${!s.aktif_mi ? 'opacity-50' : ''}`}>
                        <td className="px-5 py-3 font-medium text-gray-800">{s.sofor_adi}</td>
                        <td className="px-5 py-3 text-right font-medium text-gray-800">{para(s.aylik_ucret)}</td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            s.aktif_mi ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                          }`}>
                            {s.aktif_mi ? 'Aktif' : 'Pasif'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-500 text-xs">{s.notlar ?? '—'}</td>
                        <td className="px-5 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => soforDuzenleAc(s)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => { setModal({ tur: 'sofor_sil', sofor: s }); setHata(null) }}
                              className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── GİDER EKLE/DÜZENLE MODAL ─────────────────────────────────────────── */}
      {(modal?.tur === 'gider_ekle' || modal?.tur === 'gider_duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal.tur === 'gider_ekle' ? 'Gider Ekle' : 'Gider Düzenle'}
            </h3>
            <form onSubmit={handleGiderSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kategori</label>
                <select value={giderForm.gider_turu}
                  onChange={e => setGiderForm(f => ({ ...f, gider_turu: e.target.value }))}
                  disabled={modal.tur === 'gider_duzenle'}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:bg-gray-50 disabled:text-gray-500">
                  <option value="personel_maas">Personel Maaşı</option>
                  <option value="malzeme_alim">Malzeme Alımı</option>
                  <option value="diger">Diğer</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama <span className="text-red-500">*</span></label>
                <input required type="text" value={giderForm.aciklama}
                  onChange={e => setGiderForm(f => ({ ...f, aciklama: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Örn: Aşçı Maaşı, Un alımı..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Miktar (₺) <span className="text-red-500">*</span></label>
                <input required type="number" min="0" step="0.01" value={giderForm.miktar}
                  onChange={e => setGiderForm(f => ({ ...f, miktar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="0.00" />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : modal.tur === 'gider_ekle' ? 'Ekle' : 'Güncelle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── GİDER SİL MODAL ──────────────────────────────────────────────────── */}
      {modal?.tur === 'gider_sil' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Gider Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{modal.gider.aciklama}</strong> — {para(modal.gider.miktar)}
            </p>
            <div className="flex gap-3">
              <button onClick={() => setModal(null)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
              <button onClick={handleGiderSil} disabled={isPending}
                className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50">
                {isPending ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ŞOFÖR EKLE/DÜZENLE MODAL ─────────────────────────────────────────── */}
      {(modal?.tur === 'sofor_ekle' || modal?.tur === 'sofor_duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal.tur === 'sofor_ekle' ? 'Şoför Ekle' : 'Şoför Düzenle'}
            </h3>
            <form onSubmit={handleSoforSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Şoför Adı <span className="text-red-500">*</span></label>
                <input required type="text" value={soforForm.sofor_adi}
                  onChange={e => setSoforForm(f => ({ ...f, sofor_adi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Şoför adı soyadı" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Aylık Sabit Ücret (₺) <span className="text-red-500">*</span></label>
                <input required type="number" min="0" step="0.01" value={soforForm.aylik_ucret}
                  onChange={e => setSoforForm(f => ({ ...f, aylik_ucret: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="0.00" />
              </div>
              {modal.tur === 'sofor_duzenle' && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={soforForm.aktif_mi}
                    onChange={e => setSoforForm(f => ({ ...f, aktif_mi: e.target.checked }))}
                    className="w-4 h-4 accent-orange-500" />
                  <span className="text-sm text-gray-700">Aktif — aylık gidere dahil edilsin</span>
                </label>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <input type="text" value={soforForm.notlar}
                  onChange={e => setSoforForm(f => ({ ...f, notlar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Opsiyonel..." />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : modal.tur === 'sofor_ekle' ? 'Ekle' : 'Güncelle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ŞOFÖR SİL MODAL ──────────────────────────────────────────────────── */}
      {modal?.tur === 'sofor_sil' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Şoför Kaydı Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{modal.sofor.sofor_adi}</strong> — {para(modal.sofor.aylik_ucret)}/ay
            </p>
            <div className="flex gap-3">
              <button onClick={() => setModal(null)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
              <button onClick={handleSoforSil} disabled={isPending}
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
