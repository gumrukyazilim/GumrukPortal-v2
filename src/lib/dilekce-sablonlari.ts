// Portaldaki DILEKCE_SABLONLARI'ndan üretildi (BİLGE, redrese ve tutanak şablonları portalda kalır).
// Metinler portalla aynıdır; npm run karsilastir farkı yakalar.
export interface DilekceAlani { id: string; etiket: string; tip?: 'date'; hesaplanan?: boolean; varsayilan?: string; bugun?: boolean }
export interface DilekceSablonu { baslik: string; makam: string; alanlar: DilekceAlani[]; metin: string | ((raw: Record<string, string>) => string) }

export const SABLONLAR: Record<string, DilekceSablonu> = {
  kiymet_farki: {
    baslik: "Kıymet Farkı Kabul (GK 234)",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE",
    alanlar: [{"id":"beyanname","etiket":"Beyanname No"},{"id":"sasi","etiket":"Şasi No"},{"id":"marka","etiket":"Marka"},{"id":"model","etiket":"Model"},{"id":"fatura","etiket":"Beyan Edilen Kıymet (€)"},{"id":"distributor","etiket":"Türkiye Distribütörü"},{"id":"kiymet_tarihi","etiket":"Kıymet Yazı Tarihi","tip":"date"},{"id":"dosya_no","etiket":"Dosya / Yazı No"},{"id":"kiymet","etiket":"Tespit Edilen Kıymet (€)"},{"id":"fark","etiket":"Kıymet Farkı (€)","hesaplanan":true},{"id":"firma","etiket":"İthalatçı Firma"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE\n\nKonu: {{BEYANNAME}} tescil numaralı beyanname muhteviyatı aracın kıymet farkı hk.\n\nGümrük Müdürlüğünüzde işlem gören {{BEYANNAME}} tescil numaralı beyanname kapsamındaki {{SASI}} şasi numaralı {{MARKA}} {{MODEL}} model aracın gümrük kıymeti, tarafımızca {{FATURA}} € olarak beyan edilmiştir.\n\nAncak, üretici firma {{MARKA}} Türkiye distribütörü {{DISTRIBUTOR}} tarafından düzenlenen {{KIYMET_TARIHI}} tarihli ve Dosya No: {{DOSYA_NO}} sayılı yazıya istinaden; aracın toplam kıymetinin {{KIYMET}} € olduğu tespit edilmiştir. İşlemlerde bu güncel kıymetin esas alınmasını talep ediyoruz.\n\nİlk beyanımız ile güncel kıymet arasındaki {{FARK}} € tutarındaki fark nedeniyle doğacak ek gümrük vergilerini ve 4458 sayılı Gümrük Kanunu'nun 234. maddesi uyarınca uygulanacak idari para cezasını peşinen kabul ettiğimizi bildiririz.\n\nGerekli ek vergi ve cezaların tahsil edilerek aracın serbest dolaşıma giriş işlemlerinin tamamlanmasını arz ederiz.\n\nSaygılarımızla,\n{{FIRMA}}\n{{IMZA}}",
  },
  cevapsiz_kiymet: {
    baslik: "Cevapsız Kıymet Dilekçesi",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE",
    alanlar: [{"id":"firma","etiket":"İthalatçı Firma"},{"id":"beyanname","etiket":"Gümrük Beyanname No"},{"id":"sasi","etiket":"Şasi No"},{"id":"marka","etiket":"Marka"},{"id":"distributor","etiket":"Türkiye Distribütörü"},{"id":"kiymet_yazi_no_1","etiket":"1. Kıymet Yazı No"},{"id":"kiymet_yazi_tarih_1","etiket":"1. Kıymet Yazı Tarihi","tip":"date"},{"id":"kiymet_yazi_no_2","etiket":"2. Kıymet Tekit Yazı No"},{"id":"kiymet_yazi_tarih_2","etiket":"2. Kıymet Tekit Yazı Tarihi","tip":"date"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE\n\nKonu: Kıymet yazısına distribütör tarafından cevap verilmemesi nedeniyle ithalat işlemlerinin devam ettirilmesi talebi.\n\nŞirketimiz {{FIRMA}} ithalatına konu olan aşağıdaki araçla ilgili Yeşilköy Gümrük Müdürlüğü'nüzce düzenlenen kıymet yazısına (Bilgi Belge talebi) üretici firma {{MARKA}} Türkiye distribütörü {{DISTRIBUTOR}} tarafından yasal süresi içerisinde cevap verilmemiştir.\n\nAraç Bilgileri:\n● Gümrük Beyanname No: {{BEYANNAME}}\n● Şasi No: {{SASI}}\n\nKıymet Yazısı Numaraları:\n● 1. Kıymet Yazısı: {{KIYMET_YAZI_NO_1}} ({{KIYMET_YAZI_TARIH_1}})\n● 2. Kıymet Tekit Yazısı: {{KIYMET_YAZI_NO_2}} ({{KIYMET_YAZI_TARIH_2}})\n\nDistribütörün cevap vermemesi nedeniyle oluşan gecikmeden kaynaklanan her türlü ceza, faiz ve idari yaptırımı ve sonradan gelecek kıymete göre doğabilecek farklara ait sorumlulukları peşinen kabul ve taahhüt etmekteyiz.\n\nBu nedenle, ithalat işlemlerimizin bir an önce tamamlanmasını arz ederiz.\n\nSaygılarımızla,\n{{IMZA}}\n{{FIRMA}}",
  },
  tse_kontrol: {
    baslik: "TSE Saha Kontrol İzin Dilekçesi",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE",
    alanlar: [{"id":"firma","etiket":"İthalatçı Firma"},{"id":"mrn","etiket":"Taşıma Belge No"},{"id":"sasi","etiket":"Şasi Numarası"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE\n\nMüdürlüğünüz sahasına altta belirtilen Taşıma Belge Numarası ile intikal etmiş olan, firmamız {{FIRMA}} adına kayıtlı araç ile ilgili olarak, TSE Teknik Kontrolü ve gümrükleme işlemleri öncesinde aracın genel bir kontrolden geçirilmesi gerekmektedir.\n\nBu nedenle, altta şasi numarası belirtilen aracın Gümrük sahası dahilinde, Gümrük gözetimi altında ve gümrük mevzuatına uygun şekilde, gerekli genel kontrolüne müsaade edilmesini talep etmekteyiz.\n\nGereğini bilgilerinize arz ederiz.\n\nTaşıma Belge No: {{MRN}}\nŞasi Numarası: {{SASI}}\n\nEKLER:\n- Taşıma Belgesi\n\nSaygılarımızla,\n{{IMZA}}\n{{FIRMA}}",
  },
  bursa_tse: {
    baslik: "Bursa TSE Dilekçesi (Bursa TSE Merkezine Yönlendirme Talebi)",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE",
    alanlar: [{"id":"giris_tarihi","etiket":"Geçici Ambara Giriş Tarihi","tip":"date"},{"id":"mrn","etiket":"Özet Beyan (MRN) No"},{"id":"yil","etiket":"Model Yılı"},{"id":"marka","etiket":"Marka"},{"id":"model","etiket":"Model"},{"id":"sasi","etiket":"Şasi No"},{"id":"tse_yazi_tarih","etiket":"TSE Yazı Tarihi","tip":"date"},{"id":"tse_yazi_sayi","etiket":"TSE Yazı Sayısı"},{"id":"firma","etiket":"İthalatçı Firma"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE\n\nKONU : Bursa TSE Merkezine Yönlendirilmesi Talebi.\n\n{{GIRIS_TARIHI}} tarihinde {{MRN}} Özet beyan ile geçici ambara giriş yapan {{YIL}} model {{MARKA}} {{MODEL}} marka, {{SASI}} şase numaralı aracımıza ilişkin Türkiye Standartları Enstitüsü Ulaşım Sistemleri Merkez Başkanlığı'nın {{TSE_YAZI_TARIH}} tarihli ve {{TSE_YAZI_SAYI}} sayılı yazıları doğrultusunda gerekli işlemlerin başlatılması talep edilmektedir.\n\nTSE'nin ilgili muayene cihazlarının taşınabilir olmaması ve gümrük sahasında bu testlerin gerçekleştirilememesi nedeniyle, aracımızın Bursa TSE merkezine yönlendirilmesi gerektiği tarafımıza bildirilmiştir. Bu doğrultuda, ilgili aracımızın Bursa TSE merkezinde gerekli test ve muayene işlemlerinin yapılabilmesi için tarafınıza başvurumuzu sunar, gereğini bilgilerinize arz ederiz.\n\nEkte, Türkiye Standartları Enstitüsü'nün {{TSE_YAZI_TARIH}} tarihli yazısı sunulmaktadır.\n\nEKLER :\n1. Ordino\n2. Fatura\n3. TSE Yazısı\n4. Dekont (Harcırah,Yolluk,Mesai)\n\nSaygılarımızla,\n{{FIRMA}}\n{{IMZA}}",
  },
  tasfiye_cif: {
    baslik: "Tasfiye (CIF %1) Dilekçesi",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE",
    alanlar: [{"id":"firma","etiket":"İthalatçı Firma"},{"id":"mrn","etiket":"Özet Beyan No"},{"id":"gelis_tarihi","etiket":"Geliş Tarihi","tip":"date"},{"id":"sasi","etiket":"Şasi No"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'NE\n\nKonu: CIF bedelinin %1'i tahsil edilerek serbest dolaşıma giriş işlemleri hk.\n\nİşlem Bilgileri:\n● Firma: {{FIRMA}}\n● Özet Beyan No: {{MRN}}\n● Geliş Tarihi: {{GELIS_TARIHI}}\n● Şasi No: {{SASI}}\n\nGümrük Kanunu ve Tasfiye Tüzüğü'nün ilgili maddeleri gereğince, CIF bedelinin %1'inin tahsil edilerek serbest dolaşıma giriş işlemlerinin yapılması hususunda gereğini emir ve müsaadelerinize arz ederiz.\n\nSaygılarımızla,\n{{FIRMA}}\n{{IMZA}}",
  },
  sure_uzatimi: {
    baslik: "Süre Uzatımı Dilekçesi",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE",
    alanlar: [{"id":"firma","etiket":"İthalatçı Firma"},{"id":"mrn","etiket":"Özet Beyan No"},{"id":"sasi","etiket":"Şasi No"},{"id":"imza","etiket":"İmza Yetkilisi"}],
    metin: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE\n\nGümrüğünüzde tescilli altta özet beyan muhteviyatına sahip eşyamızın ambar bekleme süresi dolmak üzere olduğundan, 4458 sayılı Gümrük Kanunu'na ilişkin Gümrük Yönetmeliği'nin 76. maddesi gereğince söz konusu özet beyan için 30 gün ek süre verilmesini talep etmekteyiz.\n\nGereğini emir ve müsaadelerinize arz ederiz.\n\nÖzet Beyan Numarası: {{MRN}}\nŞase No: {{SASI}}\n\nSaygılarımızla,\n{{FIRMA}}\n{{IMZA}}",
  },
  mahrece_iade: {
    baslik: "Mahrece İade",
    makam: "YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ’NE",
    alanlar: [{"id":"firma","etiket":"Firma"},{"id":"vkn","etiket":"Vergi No"},{"id":"sasi","etiket":"Şasi No"},{"id":"marka","etiket":"Marka"},{"id":"model","etiket":"Model"},{"id":"beyanname","etiket":"Beyanname No"},{"id":"tescil_tarihi","etiket":"Tescil Tarihi (GG.AA.YYYY)"},{"id":"saha","etiket":"Bulunduğu Saha / Antrepo","varsayilan":"Bakırköy TASİŞ"},{"id":"dilekce_tarihi","etiket":"Dilekçe Tarihi","bugun":true},{"id":"ceza_karar_no","etiket":"Ceza Karar No (ops.)"},{"id":"uzlasma_no","etiket":"Uzlaşma Başvuru No (ops.)"},{"id":"makbuz_tarihi","etiket":"Uzlaşma Makbuz / Dekont Tarihi"},{"id":"makbuz_no","etiket":"Uzlaşma Makbuz / Dekont No"}],
    metin: function (raw: Record<string, string>){
      const uzlasmaVar = !!(String(raw.ceza_karar_no || '').trim() || String(raw.uzlasma_no || '').trim());
      const giris = uzlasmaVar
        ? `Müdürlüğünüzde tescilli {{TESCIL_TARIHI}} tarih ve {{BEYANNAME}} sayılı beyanname kapsamındaki {{SASI}} şasi numaralı {{MARKA}} {{MODEL}} aracımıza ilişkin {{CEZA_KARAR_NO}} sayılı idari para cezası kararı için {{UZLASMA_NO}} numaralı başvuru ile uzlaşma sağlanmış ve uzlaşılan ceza tutarı {{MAKBUZ_TARIHI}} tarih ve {{MAKBUZ_NO}} sayılı makbuz/dekont ile ödenmiştir.

Aracın ithalat vergileri henüz ödenmemiş olup, araç gümrük gözetimi altında {{SAHA}} sahasında beklemektedir.`
        : `Müdürlüğünüzde tescilli {{TESCIL_TARIHI}} tarih ve {{BEYANNAME}} sayılı beyanname kapsamındaki {{SASI}} şasi numaralı {{MARKA}} {{MODEL}} aracımızın ithalat vergileri henüz ödenmemiş olup, araç gümrük gözetimi altında {{SAHA}} sahasında beklemektedir.`;
      return `YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ’NE

Konu: {{BEYANNAME}} Sayılı Beyannamenin İptali ve Mahrece İade Talebi Hk.

${giris}

4458 sayılı Gümrük Kanunu’nun 64. ve 165. maddeleri ile Gümrük Yönetmeliği’nin 121. maddesi uyarınca {{BEYANNAME}} sayılı beyannamenin iptal edilerek tahakkuk eden vergilerinin terkin edilmesini ve aracın mahrecine iadesine izin verilmesini arz ederiz.

Saygılarımızla,
{{FIRMA}}
Vergi No: {{VKN}}`;
    },
  },
}

export const DISTRIBUTORLER: { markalar: string[]; dist: string }[] = [{"markalar":["GMC","CADILLAC","CADİLLAC","CHEVROLET","CHEVY","CORVETTE"],"dist":"Tur Oto Pazarlama Ticaret A.Ş."},{"markalar":["AUDI","AUDİ","BENTLEY","CUPRA","LAMBORGHINI","LAMBORGHİNİ","PORSCHE","SEAT","VOLKSWAGEN","VW"],"dist":"DOĞUŞ OTOMOTİV SERVİS VE TİC. A.Ş."},{"markalar":["FERRARI","FERRARİ","MASERATI","MASERATİ"],"dist":"FER MAS OTO TİCARET A.Ş."},{"markalar":["BMW","MINI","MİNİ","ROLLS-ROYCE","ROLLS ROYCE"],"dist":"BORUSAN OTOMOTİV İTHALAT VE DAĞITIM A.Ş."},{"markalar":["JAGUAR","LAND ROVER","RANGE ROVER","LAND ROWER","DEFENDER","DISCOVERY"],"dist":"BORUSAN OTOMOTİV PAZARLAMA VE TİCARET A.Ş."},{"markalar":["MERCEDES","MERCEDES-BENZ","SMART"],"dist":"MERCEDES-BENZ OTOMOTİV TİCARET VE HİZMETLERİ A.Ş."},{"markalar":["APRILIA","MG","MOTO GUZZI","PIAGGIO","SILENCE","VESPA","KYMCO"],"dist":"DOĞAN TREND OTOMOTİV TİC. HİZMET VE TEKNOLOJİ A.Ş."},{"markalar":["ASTON MARTIN"],"dist":"D ve D MOTORLU ARAÇLAR A.Ş."},{"markalar":["BYD"],"dist":"ALJ Pazarlama ve Satış A.Ş. / BYD TURKEY OTOMOTİV LTD. ŞTİ."},{"markalar":["CHERY"],"dist":"CHERY OTOMOBİL SANAYİ VE TİCARET A.Ş."},{"markalar":["CITROEN","DS","FIAT","TOFAS","TOFAŞ","OPEL","PEUGEOT"],"dist":"TOFAŞ TÜRK OTOMOBİL FABRİKASI A.Ş."},{"markalar":["DACIA","RENAULT","ALPINE"],"dist":"MAIS MOTORLU ARAÇLAR İMAL VE SATIŞ A.Ş."},{"markalar":["EVPOWER"],"dist":"Evpower Elektrikli Araçlar A.Ş."},{"markalar":["FORD"],"dist":"FORD OTOMOTİV SAN. A.Ş."},{"markalar":["HONDA"],"dist":"HONDA TÜRKİYE A.Ş."},{"markalar":["HYUNDAI"],"dist":"Hyundai Motor Türkiye Otomotiv A.Ş."},{"markalar":["IVECO"],"dist":"IVECO ARAÇ SANAYİ VE TİC. A.Ş."},{"markalar":["KIA"],"dist":"ÇELİK MOTOR TİC. A.Ş."},{"markalar":["LEXUS","TOYOTA"],"dist":"TOYOTA TÜRKİYE PAZARLAMA VE SATIŞ A.Ş."},{"markalar":["MITSUBISHI"],"dist":"TEMSA MOTORLU ARAÇLAR PAZARLAMA ve DAĞITIM A.Ş."},{"markalar":["NISSAN"],"dist":"NISSAN OTOMOTİV A.Ş."},{"markalar":["OTOKAR"],"dist":"OTOKAR OTOMOTİV VE SAVUNMA SANAYİ A.Ş."},{"markalar":["SKODA"],"dist":"YÜCE AUTO MOTORLU ARAÇLAR TİC. A.Ş."},{"markalar":["SSANGYONG","KGM"],"dist":"ŞAHSUVAROĞLU İTHALAT İHRACAT OTOMOTİV SAN. A.Ş."},{"markalar":["SUBARU"],"dist":"BAYTUR MOTORLU VASITALAR TİC. A.Ş."},{"markalar":["SUZUKI"],"dist":"SUZUKİ MOTORLU ARAÇLAR PAZARLAMA A.Ş."},{"markalar":["TENAX"],"dist":"MARMARA NOVA OTOMOTİV SAN. VE TİC. A.Ş."},{"markalar":["VOLVO"],"dist":"VOLVO CAR TURKEY OTOMOBİL LTD. ŞTİ."}]
