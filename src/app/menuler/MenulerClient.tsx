'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { AylikMenu, Yemek } from '@/types/database'
import { read, utils, writeFile } from 'xlsx'
import { menuEkle, menuGuncelle, menuSil, yemekEkle, yemekGuncelle, yemekSil, excelMenuYukle } from './actions'

type Props = {
  menuler: AylikMenu[]
  yemekler: Yemek[]
  baslangicYil: number
  baslangicAy: number
}

const AY_ADLARI = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
]

const YEMEK_TURLERI = [
  { deger: 'corba', etiket: 'Çorba' },
  { deger: 'ana_yemek', etiket: 'Ana Yemek' },
  { deger: 'yardimci_yemek', etiket: 'Yardımcı Yemek' },
  { deger: 'meyve_tatli', etiket: 'Meyve / Tatlı' },
]

type MenuForm = {
  corba_id: string
  ana_yemek_id: string
  yardimci_yemek_id: string
  meyve_tatli_id: string
}

const bosMenuForm: MenuForm = {
  corba_id: '',
  ana_yemek_id: '',
  yardimci_yemek_id: '',
  meyve_tatli_id: '',
}

type YemekForm = {
  yemek_adi: string
  yemek_turu: string
  porsiyon_kalori: string
}

export default function MenulerClient({ menuler, yemekler, baslangicYil, baslangicAy }: Props) {
  const router = useRouter()
  const [yil, setYil] = useState(baslangicYil)
  const [ay, setAy] = useState(baslangicAy)
  const [modal, setModal] = useState<'menu' | 'yemekler' | 'excel' | null>(null)
  const [excelAy, setExcelAy] = useState(baslangicAy)
  const [excelYil, setExcelYil] = useState(baslangicYil)
  const excelAyRef = useRef(baslangicAy)
  const excelYilRef = useRef(baslangicYil)
  const [seciliTarih, setSeciliTarih] = useState<string | null>(null)
  const [seciliMenu, setSeciliMenu] = useState<AylikMenu | null>(null)
  const [menuForm, setMenuForm] = useState<MenuForm>(bosMenuForm)
  const [yemekForm, setYemekForm] = useState<YemekForm>({ yemek_adi: '', yemek_turu: 'ana_yemek', porsiyon_kalori: '' })
  const [duzenleYemek, setDuzenleYemek] = useState<Yemek | null>(null)
  const [duzenleForm, setDuzenleForm] = useState<YemekForm>({ yemek_adi: '', yemek_turu: 'ana_yemek', porsiyon_kalori: '' })
  const [hata, setHata] = useState<string | null>(null)
  const [yemekHata, setYemekHata] = useState<string | null>(null)
  const [excelSonuc, setExcelSonuc] = useState<{ eklenen: number; hatalar: string[] } | null>(null)
  const [isPending, startTransition] = useTransition()

  const menuMap = new Map(menuler.map((m) => [m.tarih, m]))

  function aydakiGunler() {
    const gun = new Date(yil, ay, 0).getDate()
    return Array.from({ length: gun }, (_, i) => i + 1)
  }

  function ilkGunHaftaIci() {
    const gun = new Date(yil, ay - 1, 1).getDay()
    return gun === 0 ? 6 : gun - 1
  }

  function tarihStr(gun: number) {
    return `${yil}-${String(ay).padStart(2, '0')}-${String(gun).padStart(2, '0')}`
  }

  function gunAc(gun: number) {
    const tarih = tarihStr(gun)
    const mevcut = menuMap.get(tarih)
    setSeciliTarih(tarih)
    setSeciliMenu(mevcut ?? null)
    setMenuForm(
      mevcut
        ? {
            corba_id: mevcut.corba_id ?? '',
            ana_yemek_id: mevcut.ana_yemek_id ?? '',
            yardimci_yemek_id: mevcut.yardimci_yemek_id ?? '',
            meyve_tatli_id: mevcut.meyve_tatli_id ?? '',
          }
        : bosMenuForm
    )
    setHata(null)
    setModal('menu')
  }

  function modalKapat() {
    setModal(null)
    setSeciliTarih(null)
    setSeciliMenu(null)
    setMenuForm(bosMenuForm)
    setHata(null)
  }

  function handleMenuSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!menuForm.ana_yemek_id) { setHata('Ana yemek zorunludur.'); return }
    setHata(null)
    const fd = new FormData()
    if (seciliTarih) fd.set('tarih', seciliTarih)
    Object.entries(menuForm).forEach(([k, v]) => fd.set(k, v))

    startTransition(async () => {
      const sonuc = seciliMenu
        ? await menuGuncelle(seciliMenu.id, fd)
        : await menuEkle(fd)
      if ('hata' in sonuc) setHata(sonuc.hata ?? null)
      else { modalKapat(); router.refresh() }
    })
  }

  function handleMenuSil() {
    if (!seciliMenu) return
    startTransition(async () => {
      await menuSil(seciliMenu.id)
      modalKapat()
      router.refresh()
    })
  }

  function handleYemekEkle(e: React.FormEvent) {
    e.preventDefault()
    if (!yemekForm.yemek_adi.trim()) return
    setYemekHata(null)
    const fd = new FormData()
    Object.entries(yemekForm).forEach(([k, v]) => fd.set(k, v))
    startTransition(async () => {
      const sonuc = await yemekEkle(fd)
      if ('hata' in sonuc) setYemekHata(sonuc.hata ?? null)
      else setYemekForm({ yemek_adi: '', yemek_turu: 'ana_yemek', porsiyon_kalori: '' })
    })
  }

  function handleYemekSil(id: string) {
    startTransition(async () => { await yemekSil(id) })
  }

  function duzenleAc(yemek: Yemek) {
    setDuzenleYemek(yemek)
    setDuzenleForm({ yemek_adi: yemek.yemek_adi, yemek_turu: yemek.yemek_turu, porsiyon_kalori: '' })
  }

  function duzenleKapat() {
    setDuzenleYemek(null)
    setDuzenleForm({ yemek_adi: '', yemek_turu: 'ana_yemek', porsiyon_kalori: '' })
    setYemekHata(null)
  }

  function handleYemekGuncelle(e: React.FormEvent) {
    e.preventDefault()
    if (!duzenleYemek || !duzenleForm.yemek_adi.trim()) return
    setYemekHata(null)
    const fd = new FormData()
    fd.set('yemek_adi', duzenleForm.yemek_adi)
    fd.set('yemek_turu', duzenleForm.yemek_turu)
    startTransition(async () => {
      const sonuc = await yemekGuncelle(duzenleYemek.id, fd)
      if ('hata' in sonuc) setYemekHata(sonuc.hata ?? null)
      else duzenleKapat()
    })
  }

  function handleExcelYukle(e: React.ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0]
    if (!dosya) return
    e.target.value = ''
    setExcelSonuc(null)
    setModal(null)
    // Ref'ten al — closure bayatlığından etkilenmez
    const hedefAy = excelAyRef.current
    const hedefYil = excelYilRef.current

    const reader = new FileReader()
    reader.onload = (ev) => {
      const data = new Uint8Array(ev.target!.result as ArrayBuffer)
      const workbook = read(data, { type: 'array' })
      const parsed: { tarih: string; corba?: string; ana_yemek: string; yardimci_yemek?: string; meyve_tatli?: string }[] = []

      for (const sayfaAdi of workbook.SheetNames) {
        const sheet = workbook.Sheets[sayfaAdi]
        const satirlar = utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false })

        for (let i = 2; i < satirlar.length; i++) {
          const satir = satirlar[i]
          const tarihHam = satir[0]?.toString().trim()
          if (!tarihHam) continue

          // M/D/YY → YYYY-MM-DD
          const parca = tarihHam.split('/')
          if (parca.length !== 3) continue
          const ayStr = parca[0].padStart(2, '0')
          const gun = parca[1].padStart(2, '0')
          const yilSon = parseInt(parca[2])
          const yilTam = yilSon < 50 ? 2000 + yilSon : 1900 + yilSon
          const tarih = `${yilTam}-${ayStr}-${gun}`

          // Sadece seçilen ay/yıl
          if (yilTam !== hedefYil || parseInt(ayStr) !== hedefAy) continue

          // Yemekleri topla (sütun 2, 3, 4)
          const yemekler = [satir[2], satir[3], satir[4]]
            .map((y) => y?.toString().trim())
            .filter((y): y is string => !!y)

          if (yemekler.length === 0) continue

          // Çorba tespiti — hangi sütunda olursa olsun
          const corbaIdx = yemekler.findIndex((y) =>
            y.toLowerCase().includes('çorba') || y.toLowerCase().includes('corba')
          )

          let corba: string | undefined
          const kalanlar: string[] = [...yemekler]
          if (corbaIdx !== -1) {
            corba = kalanlar.splice(corbaIdx, 1)[0]
          }

          const anaYemek = kalanlar[0]
          if (!anaYemek) continue

          parsed.push({
            tarih,
            corba,
            ana_yemek: anaYemek,
            yardimci_yemek: kalanlar[1],
            meyve_tatli: kalanlar[2],
          })
        }
      }

      if (parsed.length === 0) {
        setExcelSonuc({ eklenen: 0, hatalar: [`${AY_ADLARI[hedefAy - 1]} ${hedefYil} için dosyada geçerli satır bulunamadı. Ay/yıl seçiminizi kontrol edin.`] })
        return
      }

      startTransition(async () => {
        const sonuc = await excelMenuYukle(parsed)
        setExcelSonuc({ ...sonuc, eklenen: sonuc.eklenen })
        if (sonuc.eklenen > 0) {
          router.refresh()
        }
      })
    }
    reader.readAsArrayBuffer(dosya)
  }

  function excelIndir() {
    const gunler = aydakiGunler()
    const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

    const satirlar = gunler.map((gun) => {
      const tarih = tarihStr(gun)
      const menu = menuMap.get(tarih)
      const gunAdi = GUN_ADLARI[new Date(tarih + 'T00:00:00').getDay()]
      const gunFormatli = `${String(gun).padStart(2, '0')}.${String(ay).padStart(2, '0')}.${yil}`

      return {
        Tarih: gunFormatli,
        Gün: gunAdi,
        Çorba: menu?.corba?.yemek_adi ?? '',
        'Ana Yemek': menu?.ana_yemek?.yemek_adi ?? '',
        'Yardımcı Yemek': menu?.yardimci_yemek?.yemek_adi ?? '',
        'Meyve/Tatlı': menu?.meyve_tatli?.yemek_adi ?? '',
      }
    })

    const ws = utils.json_to_sheet(satirlar)
    const wb = { SheetNames: [`${AY_ADLARI[ay - 1]} ${yil}`], Sheets: { [`${AY_ADLARI[ay - 1]} ${yil}`]: ws } }
    writeFile(wb, `Menu_${AY_ADLARI[ay - 1]}_${yil}.xlsx`)
  }

  function ayGit(yeniYil: number, yeniAy: number) {
    setYil(yeniYil)
    setAy(yeniAy)
    router.push(`/menuler?yil=${yeniYil}&ay=${yeniAy}`)
  }

  function ayGeri() {
    if (ay === 1) ayGit(yil - 1, 12)
    else ayGit(yil, ay - 1)
  }

  function ayIleri() {
    if (ay === 12) ayGit(yil + 1, 1)
    else ayGit(yil, ay + 1)
  }

  const gunler = aydakiGunler()
  const bosluk = ilkGunHaftaIci()

  const corbalar = yemekler.filter(y => y.yemek_turu === 'corba')
  const anaYemekler = yemekler.filter(y => y.yemek_turu === 'ana_yemek')
  const yardimcilar = yemekler.filter(y => y.yemek_turu === 'yardimci_yemek')
  const tatlilar = yemekler.filter(y => y.yemek_turu === 'meyve_tatli')

  return (
    <>
      <div className="space-y-4">
        {/* Üst bar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={ayGeri} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-800 w-44 text-center">
              {AY_ADLARI[ay - 1]} {yil}
            </h2>
            <button onClick={ayIleri} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={excelIndir}
              className="px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
            >
              Excel İndir
            </button>
            <button
              onClick={() => { setExcelAy(ay); setExcelYil(yil); excelAyRef.current = ay; excelYilRef.current = yil; setModal('excel') }}
              disabled={isPending}
              className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? '⏳ Yükleniyor...' : '📂 Aylık Yemek Listesi Yükle (Excel)'}
            </button>
            <button
              onClick={() => { setModal('yemekler'); setYemekHata(null) }}
              className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
            >
              Yemek Listesi ({yemekler.length})
            </button>
          </div>
        </div>

        {/* Excel yükleme sonucu */}
        {excelSonuc && (
          <div className={`rounded-xl border px-5 py-4 text-sm ${excelSonuc.hatalar.length === 0 ? 'bg-green-50 border-green-200 text-green-800' : 'bg-yellow-50 border-yellow-200 text-yellow-800'}`}>
            <div className="flex items-center justify-between">
              <span className="font-medium">{excelSonuc.eklenen} gün başarıyla yüklendi ({AY_ADLARI[excelAy - 1]} {excelYil}).</span>
              <button onClick={() => setExcelSonuc(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            {excelSonuc.hatalar.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs">
                {excelSonuc.hatalar.map((h, i) => <li key={i}>⚠ {h}</li>)}
              </ul>
            )}
          </div>
        )}

        {/* Takvim */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          {/* Gün başlıkları */}
          <div className="grid grid-cols-7 mb-2">
            {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(g => (
              <div key={g} className="text-center text-xs font-semibold text-gray-400 py-2">{g}</div>
            ))}
          </div>

          {/* Günler */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: bosluk }).map((_, i) => (
              <div key={`bos-${i}`} />
            ))}
            {gunler.map((gun) => {
              const tarih = tarihStr(gun)
              const menu = menuMap.get(tarih)
              const bugun = new Date().toISOString().split('T')[0] === tarih

              return (
                <button
                  key={gun}
                  onClick={() => gunAc(gun)}
                  className={`rounded-lg p-2 text-left transition-colors min-h-[80px] border ${
                    bugun
                      ? 'border-orange-400 bg-orange-50'
                      : menu
                      ? 'border-green-200 bg-green-50 hover:bg-green-100'
                      : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <span className={`text-xs font-semibold ${bugun ? 'text-orange-600' : 'text-gray-600'}`}>
                    {gun}
                  </span>
                  {menu && (
                    <div className="mt-1 space-y-0.5">
                      {menu.corba && (
                        <p className="text-[10px] text-gray-500 truncate">{menu.corba.yemek_adi}</p>
                      )}
                      {menu.ana_yemek && (
                        <p className="text-[10px] font-medium text-gray-700 truncate">{menu.ana_yemek.yemek_adi}</p>
                      )}
                      {menu.yardimci_yemek && (
                        <p className="text-[10px] text-gray-500 truncate">{menu.yardimci_yemek.yemek_adi}</p>
                      )}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Menü Ekle/Düzenle Modal */}
      {modal === 'menu' && seciliTarih && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={modalKapat} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">
              {seciliMenu ? 'Menüyü Düzenle' : 'Menü Ekle'}
            </h3>
            <p className="text-sm text-gray-400 mb-5">
              {new Date(seciliTarih + 'T00:00:00').toLocaleDateString('tr-TR', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </p>

            {yemekler.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p className="text-sm">Önce yemek listesine yemek ekleyin.</p>
                <button
                  onClick={() => { modalKapat(); setModal('yemekler') }}
                  className="mt-3 text-sm text-orange-500 underline"
                >
                  Yemek Listesine Git
                </button>
              </div>
            ) : (
              <form onSubmit={handleMenuSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Çorba</label>
                  <select
                    value={menuForm.corba_id}
                    onChange={(e) => setMenuForm({ ...menuForm, corba_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <option value="">— Seç —</option>
                    {corbalar.map(y => <option key={y.id} value={y.id}>{y.yemek_adi}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ana Yemek <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={menuForm.ana_yemek_id}
                    onChange={(e) => setMenuForm({ ...menuForm, ana_yemek_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <option value="">— Seç —</option>
                    {anaYemekler.map(y => <option key={y.id} value={y.id}>{y.yemek_adi}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Yardımcı Yemek</label>
                  <select
                    value={menuForm.yardimci_yemek_id}
                    onChange={(e) => setMenuForm({ ...menuForm, yardimci_yemek_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <option value="">— Seç —</option>
                    {yardimcilar.map(y => <option key={y.id} value={y.id}>{y.yemek_adi}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Meyve / Tatlı</label>
                  <select
                    value={menuForm.meyve_tatli_id}
                    onChange={(e) => setMenuForm({ ...menuForm, meyve_tatli_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <option value="">— Seç —</option>
                    {tatlilar.map(y => <option key={y.id} value={y.id}>{y.yemek_adi}</option>)}
                  </select>
                </div>

                {hata && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>
                )}

                <div className="flex gap-3 pt-2">
                  {seciliMenu && (
                    <button
                      type="button"
                      onClick={handleMenuSil}
                      disabled={isPending}
                      className="px-4 py-2 bg-red-50 text-red-600 text-sm font-medium rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
                    >
                      Sil
                    </button>
                  )}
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
                    {isPending ? 'Kaydediliyor...' : seciliMenu ? 'Güncelle' : 'Kaydet'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Excel Ay Seçim Modalı */}
      {modal === 'excel' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Aylık Menü Yükle</h3>
            <p className="text-sm text-gray-500 mb-5">Hangi aya ait menüyü yüklemek istiyorsunuz?</p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Ay</label>
                <select
                  value={excelAy}
                  onChange={(e) => { const v = parseInt(e.target.value); setExcelAy(v); excelAyRef.current = v }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  {AY_ADLARI.map((ad, i) => (
                    <option key={i + 1} value={i + 1}>{ad}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Yıl</label>
                <select
                  value={excelYil}
                  onChange={(e) => { const v = parseInt(e.target.value); setExcelYil(v); excelYilRef.current = v }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setModal(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                İptal
              </button>
              <label className="flex-1 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors cursor-pointer text-center">
                Dosya Seç
                <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelYukle} />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Yemek Listesi Modal */}
      {modal === 'yemekler' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Yemek Listesi</h3>
            <p className="text-sm text-gray-500 mb-5">Menülerde kullanılacak yemekleri buradan ekleyin.</p>

            <form onSubmit={handleYemekEkle} className="flex gap-2 mb-2">
              <input
                type="text"
                value={yemekForm.yemek_adi}
                onChange={(e) => setYemekForm({ ...yemekForm, yemek_adi: e.target.value })}
                placeholder="Yemek adı"
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
              <select
                value={yemekForm.yemek_turu}
                onChange={(e) => setYemekForm({ ...yemekForm, yemek_turu: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
              >
                {YEMEK_TURLERI.map(t => (
                  <option key={t.deger} value={t.deger}>{t.etiket}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={isPending || !yemekForm.yemek_adi.trim()}
                className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50 transition-colors"
              >
                Ekle
              </button>
            </form>

            {yemekHata && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">{yemekHata}</p>
            )}

            <div className="space-y-4 max-h-72 overflow-y-auto mt-4">
              {YEMEK_TURLERI.map(tur => {
                const liste = yemekler.filter(y => y.yemek_turu === tur.deger)
                if (liste.length === 0) return null
                return (
                  <div key={tur.deger}>
                    <p className="text-xs font-semibold text-gray-400 uppercase mb-1">{tur.etiket}</p>
                    <ul className="space-y-1">
                      {liste.map(y => (
                        <li key={y.id}>
                          {duzenleYemek?.id === y.id ? (
                            <form onSubmit={handleYemekGuncelle} className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={duzenleForm.yemek_adi}
                                onChange={(e) => setDuzenleForm({ ...duzenleForm, yemek_adi: e.target.value })}
                                className="flex-1 border border-orange-300 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                                autoFocus
                              />
                              <select
                                value={duzenleForm.yemek_turu}
                                onChange={(e) => setDuzenleForm({ ...duzenleForm, yemek_turu: e.target.value })}
                                className="border border-gray-300 rounded-lg px-2 py-1 text-xs bg-white focus:outline-none"
                              >
                                {YEMEK_TURLERI.map(t => (
                                  <option key={t.deger} value={t.deger}>{t.etiket}</option>
                                ))}
                              </select>
                              <button type="submit" disabled={isPending} className="text-xs text-green-600 font-medium hover:text-green-800 disabled:opacity-50">Kaydet</button>
                              <button type="button" onClick={duzenleKapat} className="text-xs text-gray-400 hover:text-gray-600">İptal</button>
                            </form>
                          ) : (
                            <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 rounded-lg">
                              <span className="text-sm text-gray-700">{y.yemek_adi}</span>
                              <div className="flex gap-3">
                                <button
                                  onClick={() => duzenleAc(y)}
                                  className="text-xs text-blue-500 hover:text-blue-700 font-medium"
                                >
                                  Düzenle
                                </button>
                                <button
                                  onClick={() => handleYemekSil(y.id)}
                                  disabled={isPending}
                                  className="text-xs text-red-500 hover:text-red-700 font-medium disabled:opacity-50"
                                >
                                  Sil
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
              {yemekler.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">Henüz yemek eklenmemiş</p>
              )}
            </div>

            <div className="mt-5 text-right">
              <button
                onClick={() => setModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
