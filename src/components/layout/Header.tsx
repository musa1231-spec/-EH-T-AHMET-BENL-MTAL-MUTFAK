'use client'

import { usePathname } from 'next/navigation'

const pageTitles: Record<string, { title: string; description: string }> = {
  '/':                   { title: 'Genel Bakış',          description: 'Günlük durum özeti' },
  '/okullar':            { title: 'Okullar',               description: 'Servis yapılan okullar ve rotalar' },
  '/menuler':            { title: 'Aylık Menüler',         description: 'Günlük yemek planlaması' },
  '/kontenjanlar':       { title: 'Kontenjanlar',          description: 'Okul bazlı günlük öğrenci/öğretmen sayıları' },
  '/uretim':             { title: 'Üretim Planı',          description: 'Reçete bazlı malzeme ihtiyaç hesabı' },
  '/uretim-kayitlari':   { title: 'Üretim Kayıtları',      description: 'Günlük üretim ve personel takibi' },
  '/sevkiyat':           { title: 'Sevkiyat Takip',        description: 'HACCP teslim kayıtları ve sıcaklık takibi' },
  '/depo':               { title: 'Depo & Stok',           description: 'Ham madde stok durumu ve kritik seviye uyarıları' },
  '/personeller':        { title: 'Personeller',           description: 'Çalışan takibi ve nöbet takvimi' },
  '/ogrenciler':         { title: 'İşletme Öğrencileri',  description: 'Staj ve işletme öğrencileri' },
  '/muhasebe':           { title: 'Muhasebe',             description: 'Gelir-gider takibi ve öğrenci yevmiye hesabı' },
}

export default function Header() {
  const pathname = usePathname()
  const page = pageTitles[pathname] ?? { title: 'Sayfa', description: '' }

  const bugun = new Date().toLocaleDateString('tr-TR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
      <div>
        <h2 className="text-xl font-semibold text-gray-800">{page.title}</h2>
        <p className="text-sm text-gray-500 mt-0.5">{page.description}</p>
      </div>
      <div className="text-sm text-gray-500 text-right">
        <p className="font-medium text-gray-700">Bugün</p>
        <p>{bugun}</p>
      </div>
    </header>
  )
}
