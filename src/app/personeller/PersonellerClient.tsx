'use client'

import { useState, useTransition } from 'react'
import type { Personel, PersonelGorev, CalismaSekli, Okul, NobetGorevlendirme, NobetTuru } from '@/types/database'
import {
  personelEkle, personelGuncelle, personelSil, personelDurumDegistir,
  nobetGorevlendir, nobetGuncelle, nobetSil,
} from './actions'

const CALISMA_SEKILLERI: { deger: CalismaSekli; etiket: string }[] = [
  { deger: 'okul_mtal',        etiket: 'Şehit Ahmet Benli MTAL' },
  { deger: 'sozlesmeli',       etiket: 'Sözleşmeli' },
  { deger: 'sozlesmeli_ekders', etiket: 'Sözleşme + Ek Ders Karşılığı' },
]

type Props = { personeller: Personel[]; okullar: Okul[]; nobetler: NobetGorevlendirme[] }

const GOREVLER: { deger: PersonelGorev; etiket: string; renk: string }[] = [
  { deger: 'nobetci_ogretmen',        etiket: 'Nöbetçi Öğretmen',         renk: 'bg-blue-100 text-blue-700' },
  { deger: 'nobetci_idareci',         etiket: 'Nöbetçi İdareci',          renk: 'bg-purple-100 text-purple-700' },
  { deger: 'asci',                    etiket: 'Aşçı',                     renk: 'bg-orange-100 text-orange-700' },
  { deger: 'yardimci',                etiket: 'Yardımcı Personel',        renk: 'bg-green-100 text-green-700' },
  { deger: 'alan_sefi',               etiket: 'Alan Şefi',                renk: 'bg-rose-100 text-rose-700' },
  { deger: 'teknik_mudur_yardimcisi', etiket: 'Teknik Müdür Yardımcısı', renk: 'bg-teal-100 text-teal-700' },
  { deger: 'ogretmen',                etiket: 'Öğretmen',                 renk: 'bg-indigo-100 text-indigo-700' },
]

// Sekmeler: personel görevi veya özel sekme
type Sekme = PersonelGorev | 'tumu' | 'nobet_takvimi'

type PersonelForm = { ad_soyad: string; gorev: PersonelGorev; calisma_sekli: CalismaSekli | ''; telefon: string; maas: string; ek_ders: string; notlar: string }
const bosPersonelForm: PersonelForm = { ad_soyad: '', gorev: 'ogretmen', calisma_sekli: '', telefon: '', maas: '', ek_ders: '', notlar: '' }

type NobetForm = { personel_id: string; baslangic_tarihi: string; bitis_tarihi: string; nobet_turu: NobetTuru; notlar: string }
const bosNobetForm: NobetForm = { personel_id: '', baslangic_tarihi: '', bitis_tarihi: '', nobet_turu: 'haftalik', notlar: '' }

export default function PersonellerClient({ personeller, okullar, nobetler }: Props) {
  const [aktifSekme, setAktifSekme] = useState<Sekme>('tumu')
  const [modal, setModal] = useState<'ekle' | 'duzenle' | 'sil' | 'nobet_ekle' | 'nobet_duzenle' | 'nobet_sil' | null>(null)
  const [secili, setSecili] = useState<Personel | null>(null)
  const [seciliNobet, setSeciliNobet] = useState<NobetGorevlendirme | null>(null)
  const [personelForm, setPersonelForm] = useState<PersonelForm>(bosPersonelForm)
  const [nobetForm, setNobetForm] = useState<NobetForm>(bosNobetForm)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const bugun = new Date().toISOString().split('T')[0]

  // Öğretmenler (gorev = ogretmen veya nobetci_ogretmen) nöbet atanabilir havuz
  const ogretmenHavuzu = personeller.filter(p =>
    (p.gorev === 'ogretmen' || p.gorev === 'nobetci_ogretmen') && p.aktif_mi
  )

  const liste = aktifSekme === 'tumu' || aktifSekme === 'nobet_takvimi'
    ? personeller
    : personeller.filter(p => p.gorev === aktifSekme)

  function gorevBilgi(g: PersonelGorev) { return GOREVLER.find(x => x.deger === g)! }

  function personelDuzenleAc(p: Personel) {
    setSecili(p)
    setPersonelForm({ ad_soyad: p.ad_soyad, gorev: p.gorev, calisma_sekli: p.calisma_sekli ?? '', telefon: p.telefon ?? '', maas: p.maas != null ? String(p.maas) : '', ek_ders: p.ek_ders != null ? String(p.ek_ders) : '', notlar: p.notlar ?? '' })
    setModal('duzenle')
    setHata(null)
  }

  function nobetDuzenleAc(n: NobetGorevlendirme) {
    setSeciliNobet(n)
    setNobetForm({
      personel_id: n.personel_id,
      baslangic_tarihi: n.baslangic_tarihi,
      bitis_tarihi: n.bitis_tarihi,
      nobet_turu: n.nobet_turu,
      notlar: n.notlar ?? '',
    })
    setModal('nobet_duzenle')
    setHata(null)
  }

  function modalKapat() { setModal(null); setSecili(null); setSeciliNobet(null); setHata(null) }

  // Haftalık seçilince bitis_tarihi'ni otomatik doldur (7 gün sonra)
  function nobetTuruDegistir(tur: NobetTuru) {
    let bitis = nobetForm.bitis_tarihi
    if (nobetForm.baslangic_tarihi) {
      const bas = new Date(nobetForm.baslangic_tarihi)
      if (tur === 'haftalik') { bas.setDate(bas.getDate() + 6); bitis = bas.toISOString().split('T')[0] }
      else if (tur === 'aylik') { bas.setMonth(bas.getMonth() + 1); bas.setDate(bas.getDate() - 1); bitis = bas.toISOString().split('T')[0] }
    }
    setNobetForm(f => ({ ...f, nobet_turu: tur, bitis_tarihi: bitis }))
  }

  function baslangicDegistir(tarih: string) {
    const bas = new Date(tarih)
    let bitis = ''
    if (nobetForm.nobet_turu === 'haftalik') { const b = new Date(bas); b.setDate(b.getDate() + 6); bitis = b.toISOString().split('T')[0] }
    else { const b = new Date(bas); b.setMonth(b.getMonth() + 1); b.setDate(b.getDate() - 1); bitis = b.toISOString().split('T')[0] }
    setNobetForm(f => ({ ...f, baslangic_tarihi: tarih, bitis_tarihi: bitis }))
  }

  function handlePersonelSubmit(e: React.FormEvent) {
    e.preventDefault(); setHata(null)
    const fd = new FormData()
    Object.entries(personelForm).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = modal === 'ekle' ? await personelEkle(fd) : await personelGuncelle(secili!.id, fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handleNobetSubmit(e: React.FormEvent) {
    e.preventDefault(); setHata(null)
    if (!nobetForm.personel_id) { setHata('Öğretmen seçiniz.'); return }
    if (!nobetForm.baslangic_tarihi || !nobetForm.bitis_tarihi) { setHata('Tarihler zorunludur.'); return }
    const fd = new FormData()
    Object.entries(nobetForm).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = modal === 'nobet_ekle'
        ? await nobetGorevlendir(fd)
        : await nobetGuncelle(seciliNobet!.id, fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else modalKapat()
    })
  }

  function handlePersonelSil() {
    startTransition(async () => { await personelSil(secili!.id); modalKapat() })
  }

  function handleNobetSil() {
    startTransition(async () => { await nobetSil(seciliNobet!.id); modalKapat() })
  }

  function handleDurum(p: Personel) {
    startTransition(async () => { await personelDurumDegistir(p.id, !p.aktif_mi) })
  }

  function nobetDurumu(n: NobetGorevlendirme): 'aktif' | 'gelecek' | 'gecmis' {
    if (n.bitis_tarihi < bugun) return 'gecmis'
    if (n.baslangic_tarihi > bugun) return 'gelecek'
    return 'aktif'
  }

  const formatTarih = (t: string) => new Date(t + 'T00:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })

  // Nöbet sıralama: aktif → gelecek → geçmiş
  const siraliNobetler = [...nobetler].sort((a, b) => {
    const s = { aktif: 0, gelecek: 1, gecmis: 2 }
    return s[nobetDurumu(a)] - s[nobetDurumu(b)] || a.baslangic_tarihi.localeCompare(b.baslangic_tarihi)
  })

  const SEKME_TANIM: { deger: Sekme; etiket: string }[] = [
    { deger: 'tumu', etiket: 'Tümü' },
    { deger: 'ogretmen', etiket: 'Öğretmenler' },
    { deger: 'nobet_takvimi', etiket: 'Nöbet Takvimi' },
    { deger: 'nobetci_idareci', etiket: 'Nöbetçi İdareci' },
    { deger: 'asci', etiket: 'Aşçı' },
    { deger: 'yardimci', etiket: 'Yardımcı' },
    { deger: 'alan_sefi', etiket: 'Alan Şefi' },
    { deger: 'teknik_mudur_yardimcisi', etiket: 'Teknik Müd. Yard.' },
  ]

  const sayilar: Record<string, number> = {}
  GOREVLER.forEach(g => { sayilar[g.deger] = personeller.filter(p => p.gorev === g.deger).length })

  return (
    <>
      <div className="space-y-4">
        {/* Başlık + Buton */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Personel Yönetimi</h2>
            <p className="text-xs text-gray-500 mt-0.5">Toplam {personeller.length} personel</p>
          </div>
          <div className="flex gap-2">
            {aktifSekme === 'nobet_takvimi' ? (
              <button onClick={() => { setNobetForm(bosNobetForm); setModal('nobet_ekle'); setHata(null) }}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors">
                + Nöbet Görevlendir
              </button>
            ) : (
              <button onClick={() => { setPersonelForm(bosPersonelForm); setModal('ekle'); setHata(null) }}
                className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition-colors">
                + Personel Ekle
              </button>
            )}
          </div>
        </div>

        {/* Sekmeler */}
        <div className="flex gap-2 flex-wrap">
          {SEKME_TANIM.map(s => {
            const sayi = s.deger === 'tumu' ? personeller.length
              : s.deger === 'nobet_takvimi' ? nobetler.length
              : sayilar[s.deger] ?? 0
            return (
              <button key={s.deger} onClick={() => setAktifSekme(s.deger)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${aktifSekme === s.deger ? 'bg-slate-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                {s.etiket} ({sayi})
              </button>
            )
          })}
        </div>

        {/* PERSONEL TABLOSU */}
        {aktifSekme !== 'nobet_takvimi' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {liste.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-3xl mb-3">👤</p>
                <p className="font-medium">Bu kategoride kayıtlı personel yok</p>
                <p className="text-sm mt-1">Personel Ekle butonuna bas</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-6 py-3 text-left">Ad Soyad</th>
                    <th className="px-6 py-3 text-left">Görev</th>
                    <th className="px-6 py-3 text-left">Çalışma Şekli</th>
                    <th className="px-6 py-3 text-right">Maaş</th>
                    <th className="px-6 py-3 text-left">Telefon</th>
                    <th className="px-6 py-3 text-center">Durum</th>
                    <th className="px-6 py-3 text-center">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {liste.map(p => {
                    const g = gorevBilgi(p.gorev)
                    return (
                      <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-3 font-medium text-gray-800">{p.ad_soyad}</td>
                        <td className="px-6 py-3">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${g.renk}`}>{g.etiket}</span>
                        </td>
                        <td className="px-6 py-3 text-gray-500 text-xs">
                          {CALISMA_SEKILLERI.find(c => c.deger === p.calisma_sekli)?.etiket ?? '—'}
                        </td>
                        <td className="px-6 py-3 text-right text-gray-700 font-medium text-sm">
                          {p.calisma_sekli === 'okul_mtal' ? (
                            <span className="text-xs text-gray-400 font-normal">Okul öder</span>
                          ) : p.maas != null ? (
                            <span>
                              {p.maas.toLocaleString('tr-TR')} ₺
                              {p.calisma_sekli === 'sozlesmeli_ekders' && p.ek_ders != null && (
                                <span className="block text-xs text-indigo-600 font-normal">
                                  + {p.ek_ders.toLocaleString('tr-TR')} ₺ ek ders
                                </span>
                              )}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-6 py-3 text-gray-500">{p.telefon ?? '—'}</td>
                        <td className="px-6 py-3 text-center">
                          <button onClick={() => handleDurum(p)} disabled={isPending}
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${p.aktif_mi ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                            {p.aktif_mi ? 'Aktif' : 'Pasif'}
                          </button>
                        </td>
                        <td className="px-6 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {(p.gorev === 'ogretmen' || p.gorev === 'nobetci_ogretmen') && (
                              <>
                                <button onClick={() => { setNobetForm({ ...bosNobetForm, personel_id: p.id }); setModal('nobet_ekle'); setHata(null) }}
                                  className="text-indigo-600 hover:text-indigo-800 text-xs font-medium">Nöbet</button>
                                <span className="text-gray-300">|</span>
                              </>
                            )}
                            <button onClick={() => personelDuzenleAc(p)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => { setSecili(p); setModal('sil') }} className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* NÖBET TAKVİMİ */}
        {aktifSekme === 'nobet_takvimi' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {siraliNobetler.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-3xl mb-3">📅</p>
                <p className="font-medium">Henüz nöbet görevlendirmesi yok</p>
                <p className="text-sm mt-1">Nöbet Görevlendir butonuna bas</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-5 py-3 text-left">Öğretmen</th>
                    <th className="px-5 py-3 text-center">Tür</th>
                    <th className="px-5 py-3 text-left">Başlangıç</th>
                    <th className="px-5 py-3 text-left">Bitiş</th>
                    <th className="px-5 py-3 text-center">Durum</th>
                    <th className="px-5 py-3 text-left">Notlar</th>
                    <th className="px-5 py-3 text-center">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {siraliNobetler.map(n => {
                    const durum = nobetDurumu(n)
                    return (
                      <tr key={n.id} className={`hover:bg-gray-50 transition-colors ${durum === 'aktif' ? 'bg-indigo-50/30' : ''}`}>
                        <td className="px-5 py-3 font-medium text-gray-800">
                          {(n as any).personeller?.ad_soyad ?? '—'}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${n.nobet_turu === 'haftalik' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                            {n.nobet_turu === 'haftalik' ? 'Haftalık' : 'Aylık'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-600">{formatTarih(n.baslangic_tarihi)}</td>
                        <td className="px-5 py-3 text-gray-600">{formatTarih(n.bitis_tarihi)}</td>
                        <td className="px-5 py-3 text-center">
                          {durum === 'aktif' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Aktif</span>}
                          {durum === 'gelecek' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Yaklaşan</span>}
                          {durum === 'gecmis' && <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">Tamamlandı</span>}
                        </td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{n.notlar ?? '—'}</td>
                        <td className="px-5 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => nobetDuzenleAc(n)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Düzenle</button>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => { setSeciliNobet(n); setModal('nobet_sil') }} className="text-red-500 hover:text-red-700 text-xs font-medium">Sil</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* PERSONEL EKLE/DÜZENLE MODAL */}
      {(modal === 'ekle' || modal === 'duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal === 'ekle' ? 'Yeni Personel Ekle' : 'Personel Düzenle'}
            </h3>
            <form onSubmit={handlePersonelSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ad Soyad <span className="text-red-500">*</span></label>
                <input required type="text" value={personelForm.ad_soyad}
                  onChange={e => setPersonelForm({ ...personelForm, ad_soyad: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Ad Soyad" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Görev <span className="text-red-500">*</span></label>
                <select value={personelForm.gorev} onChange={e => setPersonelForm({ ...personelForm, gorev: e.target.value as PersonelGorev })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {GOREVLER.map(g => <option key={g.deger} value={g.deger}>{g.etiket}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Çalışma Şekli</label>
                <select value={personelForm.calisma_sekli}
                  onChange={e => setPersonelForm({ ...personelForm, calisma_sekli: e.target.value as CalismaSekli | '' })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">— Seç —</option>
                  {CALISMA_SEKILLERI.map(c => <option key={c.deger} value={c.deger}>{c.etiket}</option>)}
                </select>
              </div>
              {personelForm.calisma_sekli === 'okul_mtal' ? (
                <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3">
                  <p className="text-xs text-gray-500">Maaş bilgisi girilmez — MTAL kadrosundaki personel okul tarafından ödenir.</p>
                </div>
              ) : (
                <div className={personelForm.calisma_sekli === 'sozlesmeli_ekders' ? 'grid grid-cols-2 gap-3' : ''}>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Aylık Maaş (₺)</label>
                    <input type="number" min="0" step="0.01" value={personelForm.maas}
                      onChange={e => setPersonelForm({ ...personelForm, maas: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                      placeholder="örn: 25000" />
                  </div>
                  {personelForm.calisma_sekli === 'sozlesmeli_ekders' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Ek Ders (₺)</label>
                      <input type="number" min="0" step="0.01" value={personelForm.ek_ders}
                        onChange={e => setPersonelForm({ ...personelForm, ek_ders: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                        placeholder="örn: 5000" />
                    </div>
                  )}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
                <input type="tel" value={personelForm.telefon} onChange={e => setPersonelForm({ ...personelForm, telefon: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="0555 123 45 67" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <textarea value={personelForm.notlar} onChange={e => setPersonelForm({ ...personelForm, notlar: e.target.value })}
                  rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Branş, ek bilgi..." />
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

      {/* NÖBET EKLE/DÜZENLE MODAL */}
      {(modal === 'nobet_ekle' || modal === 'nobet_duzenle') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-5">
              {modal === 'nobet_ekle' ? 'Nöbet Görevlendir' : 'Nöbet Düzenle'}
            </h3>
            <form onSubmit={handleNobetSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Öğretmen <span className="text-red-500">*</span></label>
                <select required value={nobetForm.personel_id}
                  onChange={e => setNobetForm({ ...nobetForm, personel_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">— Öğretmen Seç —</option>
                  {ogretmenHavuzu.map(p => (
                    <option key={p.id} value={p.id}>{p.ad_soyad}</option>
                  ))}
                </select>
                {ogretmenHavuzu.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">Önce Öğretmenler sekmesinden mutfak öğretmeni ekleyin.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nöbet Türü</label>
                <div className="flex gap-3">
                  {(['haftalik', 'aylik'] as NobetTuru[]).map(t => (
                    <label key={t} className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="nobet_turu" value={t} checked={nobetForm.nobet_turu === t}
                        onChange={() => nobetTuruDegistir(t)}
                        className="accent-indigo-600" />
                      <span className="text-sm text-gray-700">{t === 'haftalik' ? 'Haftalık (7 gün)' : 'Aylık (30 gün)'}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Başlangıç <span className="text-red-500">*</span></label>
                  <input required type="date" value={nobetForm.baslangic_tarihi}
                    onChange={e => baslangicDegistir(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bitiş <span className="text-red-500">*</span></label>
                  <input required type="date" value={nobetForm.bitis_tarihi}
                    onChange={e => setNobetForm({ ...nobetForm, bitis_tarihi: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <input type="text" value={nobetForm.notlar}
                  onChange={e => setNobetForm({ ...nobetForm, notlar: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  placeholder="Ek bilgi..." />
              </div>
              {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={modalKapat}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
                <button type="submit" disabled={isPending}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                  {isPending ? 'Kaydediliyor...' : modal === 'nobet_ekle' ? 'Görevlendir' : 'Güncelle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PERSONEL SİL MODAL */}
      {modal === 'sil' && secili && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Personel Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6"><strong>{secili.ad_soyad}</strong> kalıcı olarak silinecek.</p>
            <div className="flex gap-3">
              <button onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
              <button onClick={handlePersonelSil} disabled={isPending}
                className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50">
                {isPending ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NÖBET SİL MODAL */}
      {modal === 'nobet_sil' && seciliNobet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Nöbet Silinsin mi?</h3>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{(seciliNobet as any).personeller?.ad_soyad}</strong> adlı öğretmenin{' '}
              {formatTarih(seciliNobet.baslangic_tarihi)} – {formatTarih(seciliNobet.bitis_tarihi)} nöbet kaydı silinecek.
            </p>
            <div className="flex gap-3">
              <button onClick={modalKapat} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50">İptal</button>
              <button onClick={handleNobetSil} disabled={isPending}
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
