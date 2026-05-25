export type YemekTuru = 'corba' | 'ana_yemek' | 'yardimci_yemek' | 'meyve_tatli'
export type OnayDurumu = 'beklemede' | 'onaylandi' | 'reddedildi'

export interface Rota {
  id: string
  rota_adi: string
  aciklama: string | null
  aktif_mi: boolean
  created_at: string
}

export interface Okul {
  id: string
  okul_adi: string
  ilce: string
  rota_id: string | null
  sorumlu_kisi: string | null
  telefon: string | null
  ogrenci_sayisi: number | null
  aktif_mi: boolean
  created_at: string
  rotalar?: Pick<Rota, 'rota_adi'>
}

export interface Yemek {
  id: string
  yemek_adi: string
  yemek_turu: YemekTuru
  porsiyon_kalori: number | null
  alerjen_bilgisi: string[]
  aktif_mi: boolean
  created_at: string
}

export interface Recete {
  id: string
  yemek_id: string
  malzeme_adi: string
  porsiyon_gramaj: number
  birim: string
  created_at: string
}

export interface AylikMenu {
  id: string
  tarih: string
  corba_id: string | null
  ana_yemek_id: string
  yardimci_yemek_id: string | null
  meyve_tatli_id: string | null
  created_at: string
  updated_at: string
  corba?: Yemek
  ana_yemek?: Yemek
  yardimci_yemek?: Yemek
  meyve_tatli?: Yemek
}

export interface GunlukKontenjan {
  id: string
  okul_id: string
  tarih: string
  ogrenci_sayisi: number
  ogretmen_sayisi: number
  onay_durumu: OnayDurumu
  notlar: string | null
  created_at: string
  updated_at: string
  okullar?: Pick<Okul, 'okul_adi' | 'ilce'>
}

export interface SevkiyatTakip {
  id: string
  okul_id: string
  tarih: string
  teslim_saati: string | null
  teslim_sicakligi: number | null
  teslim_alan_kisi: string | null
  termobox_sayisi: number
  imza_alindi_mi: boolean
  notlar: string | null
  created_at: string
  okullar?: Pick<Okul, 'okul_adi' | 'ilce'>
}

export interface DepoStok {
  id: string
  malzeme_adi: string
  miktar: number
  birim: string
  kritik_seviye: number
  son_guncelleme: string
  created_at: string
}

export type PersonelGorev = 'nobetci_ogretmen' | 'nobetci_idareci' | 'asci' | 'yardimci' | 'alan_sefi' | 'teknik_mudur_yardimcisi' | 'ogretmen'
export type NobetTuru = 'haftalik' | 'aylik'

export type CalismaSekli = 'okul_mtal' | 'sozlesmeli' | 'sozlesmeli_ekders'

export interface Personel {
  id: string
  ad_soyad: string
  gorev: PersonelGorev
  calisma_sekli: CalismaSekli | null
  telefon: string | null
  maas: number | null
  ek_ders: number | null
  notlar: string | null
  aktif_mi: boolean
  created_at: string
}

export interface UretimKaydi {
  id: string
  tarih: string
  asci_id: string
  yardimci_ids: string[]
  ogretmen_ids: string[]
  ogrenci_notu: string | null
  uretilen_yemekler: string | null
  notlar: string | null
  created_at: string
}

export interface NobetGorevlendirme {
  id: string
  personel_id: string
  baslangic_tarihi: string
  bitis_tarihi: string
  nobet_turu: NobetTuru
  notlar: string | null
  created_at: string
  personeller?: Pick<Personel, 'ad_soyad' | 'gorev'>
}

export interface Ogrenci {
  id: string
  ad_soyad: string
  okul_id: string
  sinif: string | null
  aktif_mi: boolean
  created_at: string
  okullar?: Pick<Okul, 'okul_adi' | 'ilce'>
}

export type UretimIhtiyac = {
  malzeme_adi: string
  birim: string
  gereken_miktar: number
  mevcut_stok: number
  eksik_miktar: number
}

export interface StokGiris {
  id: string
  malzeme_adi: string
  miktar: number
  birim: string
  giris_tarihi: string
  giris_yapan_id: string | null
  giris_yapan_ad: string | null
  notlar: string | null
  created_at: string
}
