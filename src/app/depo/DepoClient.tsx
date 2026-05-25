'use client'

import { useState, useTransition, useMemo } from 'react'
import type { DepoStok } from '@/types/database'
import { stokGirisYap, stokCikisYap, stokDuzelt, malzemeEkle, malzemeSil } from './actions'

type Yetkili = { id: string; ad_soyad: string; gorev: string }

type StokGiris = {
  id: string; malzeme_adi: string; miktar: number; birim: string
  giris_tarihi: string; giris_yapan_ad: string | null
  tedarikci: string | null; birim_fiyat: number | null; notlar: string | null
}

type StokCikis = {
  id: string; malzeme_adi: string; miktar: number; birim: string
  cikis_tarihi: string; cikis_sebebi: string; cikis_yapan_ad: string | null; notlar: string | null
}

type Props = {
  stoklar: DepoStok[]
  girisler: StokGiris[]
  cikislar: StokCikis[]
  yetkililer: Yetkili[]
}

type GirisForm = { malzeme_adi: string; miktar: string; birim: string; kritik_seviye: string; tedarikci: string; birim_fiyat: string; notlar: string }
type CikisForm = { malzeme_adi: string; miktar: string; birim: string; cikis_sebebi: string; notlar: string }
type DuzeltForm = { miktar: string; birim: string; kritik_seviye: string }
type EkleForm = { malzeme_adi: string; miktar: string; birim: string; kritik_seviye: string }

const BIRIMLER = ['kg', 'gr', 'lt', 'adet', 'kutu', 'paket', 'çuval']
const CIKIS_SEBEPLERI = [
  { deger: 'uretim', etiket: 'Üretimde Kullanıldı' },
  { deger: 'fire', etiket: 'Fire / Bozulma' },
  { deger: 'iade', etiket: 'İade' },
  { deger: 'manuel', etiket: 'Diğer' },
]

const bosGiris: GirisForm = { malzeme_adi: '', miktar: '', birim: 'kg', kritik_seviye: '0', tedarikci: '', birim_fiyat: '', notlar: '' }
const bosCikis: CikisForm = { malzeme_adi: '', miktar: '', birim: 'kg', cikis_sebebi: 'uretim', notlar: '' }
const bosEkle: EkleForm = { malzeme_adi: '', miktar: '0', birim: 'kg', kritik_seviye: '0' }

const tarihStr = (t: string) => new Date(t + 'T00:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })

export default function DepoClient({ stoklar, girisler, cikislar, yetkililer }: Props) {
  const [aktifKisi, setAktifKisi] = useState<Yetkili | null>(null)
  const [aktifSekme, setAktifSekme] = useState<'stok' | 'giris' | 'cikis'>('stok')
  const [modal, setModal] = useState<'giris' | 'cikis' | 'duzelt' | 'ekle' | 'sil' | null>(null)
  const [secili, setSecili] = useState<DepoStok | null>(null)
  const [girisForm, setGirisForm] = useState<GirisForm>(bosGiris)
  const [cikisForm, setCikisForm] = useState<CikisForm>(bosCikis)
  const [duzeltForm, setDuzeltForm] = useState<DuzeltForm>({ miktar: '', birim: 'kg', kritik_seviye: '0' })
  const [ekleForm, setEkleForm] = useState<EkleForm>(bosEkle)
  const [hata, setHata] = useState<string | null>(null)
  const [ara, setAra] = useState('')
  const [filtre, setFiltre] = useState<'tumu' | 'kritik' | 'az' | 'yeterli'>('tumu')
  const [isPending, startTransition] = useTransition()

  const kritikler = stoklar.filter(s => s.kritik_seviye > 0 && s.miktar <= s.kritik_seviye)

  const filtreli = useMemo(() => {
    let liste = stoklar
    if (ara.trim()) {
      const q = ara.toLowerCase()
      liste = liste.filter(s => s.malzeme_adi.toLowerCase().includes(q))
    }
    if (filtre === 'kritik') liste = liste.filter(s => s.kritik_seviye > 0 && s.miktar <= s.kritik_seviye)
    else if (filtre === 'az') liste = liste.filter(s => s.kritik_seviye > 0 && s.miktar > s.kritik_seviye && s.miktar <= s.kritik_seviye * 1.5)
    else if (filtre === 'yeterli') liste = liste.filter(s => s.kritik_seviye === 0 || s.miktar > s.kritik_seviye * 1.5)
    return liste
  }, [stoklar, ara, filtre])

  function modalKapat() { setModal(null); setSecili(null); setHata(null); setGirisForm(bosGiris); setCikisForm(bosCikis) }

  function girisAc(stok?: DepoStok) {
    setGirisForm(stok ? { ...bosGiris, malzeme_adi: stok.malzeme_adi, birim: stok.birim } : bosGiris)
    setModal('giris'); setHata(null)
  }

  function cikisAc(stok?: DepoStok) {
    setCikisForm(stok ? { ...bosCikis, malzeme_adi: stok.malzeme_adi, birim: stok.birim } : bosCikis)
    setModal('cikis'); setHata(null)
  }

  function duzeltAc(stok: DepoStok) {
    setSecili(stok)
    setDuzeltForm({ miktar: String(stok.miktar), birim: stok.birim, kritik_seviye: String(stok.kritik_seviye) })
    setModal('duzelt'); setHata(null)
  }

  function handleGiris(e: React.FormEvent) {
    e.preventDefault()
    if (!aktifKisi) { setHata('Lütfen önce yetkili kişiyi seçin.'); return }
    const fd = new FormData()
    Object.entries(girisForm).forEach(([k, v]) => fd.set(k, v))
    fd.set('giris_yapan_id', aktifKisi.id)
    fd.set('giris_yapan_ad', aktifKisi.ad_soyad)
    startTransition(async () => {
      const sonuc = await stokGirisYap(fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleCikis(e: React.FormEvent) {
    e.preventDefault()
    const fd = new FormData()
    Object.entries(cikisForm).forEach(([k, v]) => fd.set(k, v))
    if (aktifKisi) fd.set('cikis_yapan_ad', aktifKisi.ad_soyad)
    startTransition(async () => {
      const sonuc = await stokCikisYap(fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleDuzelt(e: React.FormEvent) {
    e.preventDefault()
    const fd = new FormData()
    Object.entries(duzeltForm).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = await stokDuzelt(secili!.id, fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleEkle(e: React.FormEvent) {
    e.preventDefault()
    const fd = new FormData()
    Object.entries(ekleForm).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = await malzemeEkle(fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else { setModal(null); setEkleForm(bosEkle); setHata(null) }
    })
  }

  function handleSil() {
    startTransition(async () => { await malzemeSil(secili!.id); modalKapat() })
  }

  const durum = (s: DepoStok) => {
    if (s.kritik_seviye > 0 && s.miktar <= s.kritik_seviye) return 'kritik'
    if (s.kritik_seviye > 0 && s.miktar <= s.kritik_seviye * 1.5) return 'az'
    return 'yeterli'
  }

  return (
    <>
      <div className="space-y-4">

        {/* Yetkili Kişi */}
        <div className={`rounded-xl border px-6 py-4 ${aktifKisi ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-800">İşlem Yapan Kişi</p>
              <p className="text-xs text-gray-500 mt-0.5">Stok girişi için zorunlu, çıkış için opsiyonel</p>
            </div>
            <div className="flex items-center gap-3">
              {aktifKisi ? (
                <>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-green-800">{aktifKisi.ad_soyad}</p>
                  </div>
                  <button onClick={() => setAktifKisi(null)}
                    className="text-xs text-gray-500 hover:text-red-600 border border-gray-300 rounded-lg px-2 py-1">
                    Değiştir
                  </button>
                </>
              ) : (
                <select onChange={e => setAktifKisi(yetkililer.find(y => y.id === e.target.value) ?? null)}
                  defaultValue=""
                  className="border border-amber-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="" disabled>— Kişi Seç —</option>
                  {yetkililer.map(p => <option key={p.id} value={p.id}>{p.ad_soyad}</option>)}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Kritik Uyarı */}
        {kritikler.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3">
            <p className="text-sm font-semibold text-red-700 mb-2">Kritik Stok Uyarısı ({kritikler.length} malzeme)</p>
            <div className="flex flex-wrap gap-2">
              {kritikler.map(s => (
                <span key={s.id} className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                  {s.malzeme_adi}: {s.miktar} {s.birim}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sekmeler + Butonlar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-wrap gap-3">
            <div className="flex gap-1">
              {([
                { key: 'stok', label: `Stok (${stoklar.length})` },
                { key: 'giris', label: `Girişler (${girisler.length})` },
                { key: 'cikis', label: `Çıkışlar (${cikislar.length})` },
              ] as const).map(t => (
                <button key={t.key} onClick={() => setAktifSekme(t.key)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${aktifSekme === t.key ? 'bg-slate-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setModal('ekle'); setHata(null) }}
                className="px-3 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">
                + Malzeme Tanımla
              </button>
              <button onClick={() => cikisAc()}
                className="px-3 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600">
                - Stok Çıkışı
              </button>
              <button
                onClick={() => { if (!aktifKisi) { alert('Önce yetkili kişiyi seçin!'); return } girisAc() }}
                disabled={isPending}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${aktifKisi ? 'bg-orange-500 hover:bg-orange-600 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                + Stok Girişi
              </button>
            </div>
          </div>

          {/* STOK SEKMESİ */}
          {aktifSekme === 'stok' && (
            <>
              {/* Arama + Filtre */}
              <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-3 flex-wrap">
                <input
                  type="text"
                  value={ara}
                  onChange={e => setAra(e.target.value)}
                  placeholder="Malzeme ara..."
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 w-56"
                />
                <div className="flex gap-1">
                  {([
                    { key: 'tumu', label: 'Tümü' },
                    { key: 'kritik', label: 'Kritik' },
                    { key: 'az', label: 'Az' },
                    { key: 'yeterli', label: 'Yeterli' },
                  ] as const).map(f => (
                    <button key={f.key} onClick={() => setFiltre(f.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${filtre === f.key
                        ? f.key === 'kritik' ? 'bg-red-500 text-white border-red-500'
                        : f.key === 'az' ? 'bg-amber-500 text-white border-amber-500'
                        : f.key === 'yeterli' ? 'bg-green-500 text-white border-green-500'
                        : 'bg-slate-700 text-white border-slate-700'
                        : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-gray-400">{filtreli.length} sonuç</span>
              </div>

              {filtreli.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                  <p className="text-3xl mb-3">📦</p>
                  <p className="font-medium">{ara ? 'Eşleşen malzeme yok' : 'Depoda kayıtlı malzeme yok'}</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <tr>
                      <th className="px-5 py-3 text-left">Malzeme</th>
                      <th className="px-5 py-3 text-right">Mevcut</th>
                      <th className="px-5 py-3 text-right">Kritik Seviye</th>
                      <th className="px-5 py-3 text-center">Durum</th>
                      <th className="px-5 py-3 text-center">Son Güncelleme</th>
                      <th className="px-5 py-3 text-center">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filtreli.map(s => {
                      const d = durum(s)
                      return (
                        <tr key={s.id} className={`hover:bg-gray-50 ${d === 'kritik' ? 'bg-red-50/40' : ''}`}>
                          <td className="px-5 py-3 font-medium text-gray-800">{s.malzeme_adi}</td>
                          <td className="px-5 py-3 text-right font-semibold text-gray-900">
                            {s.miktar} <span className="text-gray-400 font-normal text-xs">{s.birim}</span>
                          </td>
                          <td className="px-5 py-3 text-right text-gray-500">
                            {s.kritik_seviye > 0 ? `${s.kritik_seviye} ${s.birim}` : '—'}
                          </td>
                          <td className="px-5 py-3 text-center">
                            {d === 'kritik' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">Kritik</span>}
                            {d === 'az' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Az</span>}
                            {d === 'yeterli' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Yeterli</span>}
                          </td>
                          <td className="px-5 py-3 text-center text-xs text-gray-400">
                            {new Date(s.son_guncelleme).toLocaleDateString('tr-TR')}
                          </td>
                          <td className="px-5 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => { if (!aktifKisi) { alert('Önce yetkili kişiyi seçin!'); return } girisAc(s) }}
                                className={`text-xs font-medium ${aktifKisi ? 'text-orange-600 hover:text-orange-800' : 'text-gray-300'}`}>
                                Giriş
                              </button>
                              <span className="text-gray-300">|</span>
                              <button onClick={() => cikisAc(s)} className="text-red-500 hover:text-red-700 text-xs font-medium">Çıkış</button>
                              <span className="text-gray-300">|</span>
                              <button onClick={() => duzeltAc(s)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzelt</button>
                              <span className="text-gray-300">|</span>
                              <button onClick={() => { setSecili(s); setModal('sil') }} className="text-red-400 hover:text-red-600 text-xs font-medium">Sil</button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </>
          )}

          {/* GİRİŞLER SEKMESİ */}
          {aktifSekme === 'giris' && (
            girisler.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-3xl mb-3">📥</p>
                <p className="font-medium">Henüz stok girişi yok</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-5 py-3 text-left">Tarih</th>
                    <th className="px-5 py-3 text-left">Malzeme</th>
                    <th className="px-5 py-3 text-right">Miktar</th>
                    <th className="px-5 py-3 text-left">Tedarikçi</th>
                    <th className="px-5 py-3 text-right">Birim Fiyat</th>
                    <th className="px-5 py-3 text-left">Giriş Yapan</th>
                    <th className="px-5 py-3 text-left">Notlar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {girisler.map(g => (
                    <tr key={g.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-xs text-gray-500">{tarihStr(g.giris_tarihi)}</td>
                      <td className="px-5 py-3 font-medium text-gray-800">{g.malzeme_adi}</td>
                      <td className="px-5 py-3 text-right font-semibold text-green-700">
                        +{g.miktar} <span className="text-gray-400 font-normal text-xs">{g.birim}</span>
                      </td>
                      <td className="px-5 py-3 text-gray-600">{g.tedarikci ?? '—'}</td>
                      <td className="px-5 py-3 text-right text-gray-600">
                        {g.birim_fiyat != null ? `${g.birim_fiyat.toLocaleString('tr-TR')} ₺` : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-600">{g.giris_yapan_ad ?? '—'}</td>
                      <td className="px-5 py-3 text-gray-400 text-xs">{g.notlar ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {/* ÇIKIŞLAR SEKMESİ */}
          {aktifSekme === 'cikis' && (
            cikislar.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-3xl mb-3">📤</p>
                <p className="font-medium">Henüz stok çıkışı yok</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-5 py-3 text-left">Tarih</th>
                    <th className="px-5 py-3 text-left">Malzeme</th>
                    <th className="px-5 py-3 text-right">Miktar</th>
                    <th className="px-5 py-3 text-left">Sebep</th>
                    <th className="px-5 py-3 text-left">Yapan</th>
                    <th className="px-5 py-3 text-left">Notlar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {cikislar.map(c => {
                    const sebep = CIKIS_SEBEPLERI.find(s => s.deger === c.cikis_sebebi)?.etiket ?? c.cikis_sebebi
                    const renk = c.cikis_sebebi === 'uretim' ? 'bg-blue-100 text-blue-700'
                      : c.cikis_sebebi === 'fire' ? 'bg-red-100 text-red-700'
                      : 'bg-gray-100 text-gray-600'
                    return (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-xs text-gray-500">{tarihStr(c.cikis_tarihi)}</td>
                        <td className="px-5 py-3 font-medium text-gray-800">{c.malzeme_adi}</td>
                        <td className="px-5 py-3 text-right font-semibold text-red-600">
                          -{c.miktar} <span className="text-gray-400 font-normal text-xs">{c.birim}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${renk}`}>{sebep}</span>
                        </td>
                        <td className="px-5 py-3 text-gray-600">{c.cikis_yapan_ad ?? '—'}</td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{c.notlar ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          )}
        </div>
      </div>

      {/* STOK GİRİŞİ MODAL */}
      {modal === 'giris' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Stok Girişi</h3>
            {aktifKisi && <p className="text-xs text-green-700 bg-green-50 rounded-lg px-3 py-1.5 mb-4">Giriş yapan: <strong>{aktifKisi.ad_soyad}</strong></p>}
            <form onSubmit={handleGiris} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Malzeme <span className="text-red-500">*</span></label>
                <input required list="malzeme-list" type="text" value={girisForm.malzeme_adi}
                  onChange={e => setGirisForm(f => ({ ...f, malzeme_adi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Malzeme adı" />
                <datalist id="malzeme-list">{stoklar.map(s => <option key={s.id} value={s.malzeme_adi} />)}</datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Miktar <span className="text-red-500">*</span></label>
                  <input required type="number" min="0.01" step="0.01" value={girisForm.miktar}
                    onChange={e => setGirisForm(f => ({ ...f, miktar: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Birim</label>
                  <select value={girisForm.birim} onChange={e => setGirisForm(f => ({ ...f, birim: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                    {BIRIMLER.map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tedarikçi</label>
                  <input type="text" value={girisForm.tedarikci}
                    onChange={e => setGirisForm(f => ({ ...f, tedarikci: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder="Tedarikçi adı" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Birim Fiyat (₺)</label>
                  <input type="number" min="0" step="0.01" value={girisForm.birim_fiyat}
                    onChange={e => setGirisForm(f => ({ ...f, birim_fiyat: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder="0.00" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kritik Seviye (yeni malzeme için)</label>
                <input type="number" min="0" step="0.01" value={girisForm.kritik_seviye}
                  onChange={e => setGirisForm(f => ({ ...f, kritik_seviye: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <input type="text" value={girisForm.notlar}
                  onChange={e => setGirisForm(f => ({ ...f, notlar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Fatura no, parti no vb." />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Girişi Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STOK ÇIKIŞI MODAL */}
      {modal === 'cikis' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Stok Çıkışı</h3>
            <form onSubmit={handleCikis} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Malzeme <span className="text-red-500">*</span></label>
                <input required list="malzeme-cikis-list" type="text" value={cikisForm.malzeme_adi}
                  onChange={e => setCikisForm(f => ({ ...f, malzeme_adi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Malzeme adı" />
                <datalist id="malzeme-cikis-list">{stoklar.map(s => <option key={s.id} value={s.malzeme_adi} />)}</datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Miktar <span className="text-red-500">*</span></label>
                  <input required type="number" min="0.01" step="0.01" value={cikisForm.miktar}
                    onChange={e => setCikisForm(f => ({ ...f, miktar: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Birim</label>
                  <select value={cikisForm.birim} onChange={e => setCikisForm(f => ({ ...f, birim: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                    {BIRIMLER.map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Çıkış Sebebi</label>
                <select value={cikisForm.cikis_sebebi} onChange={e => setCikisForm(f => ({ ...f, cikis_sebebi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {CIKIS_SEBEPLERI.map(s => <option key={s.deger} value={s.deger}>{s.etiket}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <input type="text" value={cikisForm.notlar}
                  onChange={e => setCikisForm(f => ({ ...f, notlar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Opsiyonel..." />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Çıkışı Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STOK DÜZELT */}
      {modal === 'duzelt' && secili && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Stok Düzelt</h3>
            <p className="text-xs text-gray-500 mb-4">{secili.malzeme_adi} — Manuel düzeltme</p>
            <form onSubmit={handleDuzelt} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mevcut Miktar</label>
                <input required type="number" min="0" step="0.01" value={duzeltForm.miktar}
                  onChange={e => setDuzeltForm(f => ({ ...f, miktar: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Birim</label>
                  <select value={duzeltForm.birim} onChange={e => setDuzeltForm(f => ({ ...f, birim: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                    {BIRIMLER.map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kritik Seviye</label>
                  <input type="number" min="0" step="0.01" value={duzeltForm.kritik_seviye}
                    onChange={e => setDuzeltForm(f => ({ ...f, kritik_seviye: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MALZEME EKLE */}
      {modal === 'ekle' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setModal(null); setHata(null) }} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Yeni Malzeme Tanımla</h3>
            <form onSubmit={handleEkle} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Malzeme Adı <span className="text-red-500">*</span></label>
                <input required type="text" value={ekleForm.malzeme_adi}
                  onChange={e => setEkleForm(f => ({ ...f, malzeme_adi: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Örn: Pirinç" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Başlangıç Miktar</label>
                  <input type="number" min="0" step="0.01" value={ekleForm.miktar}
                    onChange={e => setEkleForm(f => ({ ...f, miktar: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Birim</label>
                  <select value={ekleForm.birim} onChange={e => setEkleForm(f => ({ ...f, birim: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                    {BIRIMLER.map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kritik Seviye</label>
                <input type="number" min="0" step="0.01" value={ekleForm.kritik_seviye}
                  onChange={e => setEkleForm(f => ({ ...f, kritik_seviye: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="0 = uyarı yok" />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setModal(null); setHata(null) }} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50">
                  {isPending ? 'Ekleniyor...' : 'Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SİL */}
      {modal === 'sil' && secili && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Malzeme Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6"><strong>{secili.malzeme_adi}</strong> stok kaydı silinecek.</p>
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
