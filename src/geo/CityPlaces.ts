// The well-known buildings of the five cities of Jakarta and how each really
// looks: style, colours and height. The key is the OpenStreetMap id of the
// building, or of the grounds it stands in (a campus, a hospital), so position,
// direction and footprint are always the real ones on the map.
//
// One line each: id | name | style | wall | trim | glass | options
// Options: h = height in metres, n = number of towers, minarets or spires,
// t = height of those, roof = roof or dome colour, top = crown of a tower.
// Styles are drawn in src/world/city. Leaving a colour empty takes the style's own.

export type CityKind = 'tower' | 'mall' | 'church' | 'mosque' | 'temple' | 'university' | 'school' | 'hospital' | 'police' | 'club' | 'station' | 'halte' | 'terminal' | 'bridge';

export interface Look {
  kind: CityKind;
  name: string;
  style: string;
  wall?: number;
  trim?: number;
  glass?: number;
  roof?: number;
  h?: number;
  n?: number;
  t?: number;
  top?: string;
}

const TABLE: Partial<Record<CityKind, string>> = {
  // --- Offices, hotels and residences ---------------------------------------
  // Faces: glass, fins (upright ribs), bands (floors as stripes), grid (deep frames), stone (windows in walls), homes (balconies).
  // Crowns: flat, slant, step, spire, sail, pen, frame, dome, pyramid, blade, disc.
  tower: `
851599141|Autograph Tower|fins|b9c4ca|e8ecee|3f6078|h=383,top=blade
851599140|Luminary Tower|fins|b9c4ca|e8ecee|45687e|h=304,top=blade
851599144|Indonesia-1 South|glass|8fa3b0|dfe6ea|35566e|h=306,top=slant
851599145|Indonesia-1 North|glass|8fa3b0|dfe6ea|35566e|h=303,top=slant
1098419496|Jakarta Mori Tower|fins|cfd6d8|f0f2f2|4b6c7c|h=266,top=frame
334982528|Wisma 46|glass|f2f3f2|ffffff|2f5f86|h=262,top=pen
455441406|Menara Astra|glass|a9b9c2|e6ecef|4a7690|h=261,top=sail
469597080|Sahid Sudirman Center|glass|9fb0b8|dde3e6|3d6277|h=258,top=slant
120827530|Millennium Centennial Center|fins|a4b2b9|dfe5e7|3a5b6e|h=254,top=frame
659613480|Ciputra World Jakarta 1|bands|cdbfa8|efe6d6|4c5f68|h=253,top=step
850317449|Trinity Tower|glass|93a7b2|e2e8ea|31536a|h=246,top=slant
494146333|Sinar Mas MSIG Tower|glass|b9c6cc|eef2f3|4f7f96|h=245,top=sail
657098275|World Capital Tower|glass|8da2ad|dbe3e6|3f6c84|h=244,top=slant
885931582|St. Regis Residences|grid|d8d0c2|efe9de|45555c|h=244,top=step
492250605|Menara BCA|glass|9fb3bd|e9eef0|3e6e8c|h=230,top=slant
1188471209|Mangkuluhur City Tower One|glass|a6b3b8|e6eaea|46646f|h=224,top=frame
483378449|Menara SMBC|glass|b0bdc4|edf0f1|4a7086|h=223,top=flat
156830023|Telkom Landmark Tower|glass|c3ccd0|f2f4f4|557f95|h=220,top=slant
396809778|Capital Place|glass|a3b4bd|e8edef|3c6780|h=215,top=blade
121129239|Bakrie Tower|glass|9db4c0|e2eaed|3a6f8f|h=214,top=twist
228957616|International Financial Centre 2|fins|b4c0c5|f0f2f2|456474|h=213,top=flat
120840857|The Tower|glass|8fa6b2|dce4e8|2f5870|h=211,top=slant
456738046|World Trade Center 3|glass|a2b5bd|e5ebed|44697b|h=209,top=slant
116712464|World Trade Center 2|glass|a2b5bd|e5ebed|44697b|h=160,top=flat
484645138|Menara Tokopedia|glass|a7bcc0|eef3f2|3f7d72|h=207,top=slant
798556614|Menara RDTX Place|fins|b9b6ac|f1efe8|4d6068|h=196,top=frame
660496973|Kuningan City AXA Tower|glass|a9b6be|e5eaec|42627a|h=195,top=step
484639237|Wisma Mulia|glass|8d9fa5|dde4e4|2f5c62|h=195,top=pyramid
484661246|Wisma Mulia 2|glass|8d9fa5|dde4e4|2f5c62|h=122,top=flat
512873524|DBS Bank Tower|bands|c5ccd0|eef1f2|4c6a7a|h=194,top=flat
512873523|Ascott Kuningan|bands|c5ccd0|eef1f2|4c6a7a|h=207,top=flat
120827509|UOB Plaza|glass|8ea2ac|dfe5e8|305d78|h=194,top=sail
488399878|Pakuwon Tower|glass|b3bdc1|eceff0|4a6877|h=172,top=frame
121158377|Menara Kadin|bands|c9ced0|eff1f1|456374|h=169,top=step
483610514|Sopo Del Tower A|glass|9eaeb6|e4e9ea|3c5c6b|h=167,top=slant
483602802|Sopo Del Tower B|glass|9eaeb6|e4e9ea|3c5c6b|h=148,top=slant
123422053|Centennial Tower|glass|96abb6|dfe6e9|35607b|h=164,top=slant
491265975|AIA Central|glass|a4b2b8|e9ecec|41616f|h=163,top=blade
120827477|Indofood Tower|glass|8fa0a9|dfe4e6|2e5267|h=158,top=flat
116712470|Sampoerna Strategic Square South|stone|c8b38c|e5d6b6|4a4f4c|h=158,top=pyramid
116712467|Sampoerna Strategic Square North|stone|c8b38c|e5d6b6|4a4f4c|h=158,top=pyramid
125699132|Cyber 2 Tower|glass|9fb0b8|e2e8ea|3a6075|h=156,top=step
655780514|Ayana Midplaza|bands|d6cfbf|f0ebe0|4a5a60|h=155,top=step
120691263|The City Tower|glass|92a5af|dfe5e8|33566c|h=150,top=slant
483611726|Menara Pertiwi|glass|a9b6ba|e9ecec|44636f|h=150,top=flat
678301551|Mercu Buana Wisma Betawi|bands|d9d3c4|f2eee4|4f5e64|h=150,top=flat
521474163|Mandiri Digital Tower|glass|8c9da9|f0c040|2d4f6e|h=150,top=slant
120691249|Sinar Mas Land Plaza 2|bands|e6e4dd|fbfaf6|35606c|h=148,top=flat
1390073974|Menara TVRI|stone|d5d8d8|eef0f0|46606e|h=60,top=flat
119919347|Hotel Mulia Senayan|stone|e8dcc4|f6efe0|51636a|h=144,top=pyramid
1039442041|The Ritz-Carlton Pacific Place|stone|d9cfbc|efe8da|4c5a5f|h=144,top=step
104760635|JW Marriott Jakarta|stone|d8c9ab|efe5cf|49575c|h=122,top=step
120834549|Gedung BRI II|glass|7f98a8|dfe7ec|23527e|h=143,top=step
120837226|Gedung BRI I|glass|7f98a8|dfe7ec|23527e|h=95,top=step
439822483|Menara Satrio|glass|a2b1b8|e4e9ea|3f6070|h=139,top=slant
657098277|The East|glass|9aabb3|e0e6e8|3a5d6e|h=138,top=flat
483409337|Menara Prima|glass|a0aeb5|e3e7e9|3b5a68|h=138,top=dome
367527389|Menara BNI|bands|dfe2e2|f7f8f8|3a6c86|h=136,top=flat
497570491|Menara Merdeka|glass|a9b8bf|e8edee|47707f|h=135,top=sail
120827497|Landmark Tower 1|glass|a7a08c|d9d2bd|6b5a3a|h=133,top=flat
651622334|Landmark Tower 2|glass|a7a08c|d9d2bd|6b5a3a|h=133,top=flat
385503393|XL Axiata Tower|glass|a3b0b8|eceff0|35589a|h=133,top=slant
885931583|Rajawali Place|glass|a6b1b3|e7e9e8|48656c|h=132,top=flat
119773303|Wisma GKBI|bands|c9d2d5|f1f4f4|3e6b7a|h=131,top=spire
334969767|Menara Batavia|glass|9eacb0|dfe5e6|39626c|h=130,top=step
334969773|TCC Batavia Tower One|glass|93a8b3|dee6e9|2f5b74|h=208,top=slant
659806413|Menara Sentraya|glass|9fb0b6|e6ebec|3c6470|h=129,top=slant
482088711|88@Kasablanka|glass|9cadb4|e3e9ea|3c6374|h=129,top=slant
120390245|Menara Bidakara|bands|d7d2c3|f0ece0|3f6467|h=126,top=step
538319724|Grand Hyatt Jakarta|stone|d8c7a8|eee2ca|4f5a5c|h=122,top=step
485252668|MNC Media Tower|glass|93a4ae|e1e7ea|2f5473|h=122,top=slant
485239050|Menara Kuningan|bands|cdd2d3|f0f2f2|46697a|h=122,top=flat
228911938|Noble House|glass|98a6ab|dfe4e4|3a5862|h=160,top=step
14717268|Fairmont Jakarta|stone|d6cab4|eee6d6|4d5c62|h=122,top=flat
656621434|Menara Mandiri 2|glass|8fa2b0|dfe6ea|2f567a|h=118,top=slant
113880139|Menara Mandiri 1|glass|8fa2b0|dfe6ea|2f567a|h=118,top=slant
497633845|Bank Syariah Indonesia Tower|glass|a9bcbc|eef2f1|2f8582|h=118,top=slant
120691360|Wisma Nusantara|bands|cfd2cf|eef0ed|4a5e62|h=117,top=flat
120827519|Wisma Keiai|bands|c9ccca|eceeec|475b63|h=100,top=flat
506865791|Shangri-La Jakarta|stone|e3d5ba|f4ebd9|56666a|h=115,top=step
852568621|ASG Tower|glass|8fa6b4|dfe7eb|2c5a7c|h=114,top=slant
852568620|Menara Indomaret|glass|a7b2ba|e9edee|31598c|h=114,top=flat
626432196|Menara BNI Pejompongan|glass|a5b4b9|e7ecec|33707a|h=114,top=sail
483766179|Tempo Scan Tower|glass|9babb3|e0e6e9|335a78|h=114,top=slant
1335330132|Gandaria 8|glass|a4afb3|e6e9e9|40606c|h=114,top=flat
482138747|Prudential Tower|glass|a7a49a|dedbd0|5e5f5a|h=110,top=step
120827529|Intiland Tower|step|e9ebea|ffffff|48606c|h=85,top=step
485279451|Menara Bank Danamon|glass|a2afb6|e5e9eb|41627a|h=108,top=slant
1331313604|Wisma Barito Pacific|glass|9eb0ae|e2e9e7|357068|h=108,top=flat
122152224|Gedung Artha Graha|glass|b1b8b9|e9ecec|4d6570|h=106,top=dome
489478000|Telkomsel Smart Office|glass|b3b8bc|f0f1f2|a03a3c|h=105,top=frame
496078567|Gajah Mada Tower|glass|9aa9ae|dee3e4|3b5c68|h=105,top=step
483409338|Menara Sun Life|glass|9fadb3|e3e8e9|3a6072|h=103,top=flat
122152308|Gedung Utama Ditjen Pajak|glass|a7b3bc|e8ecee|2f5a8a|h=103,top=slant
122152250|Midplaza 2|bands|d7d9d6|f3f4f1|4a5f68|h=100,top=flat
120827475|ANZ Tower|glass|9caab1|e0e5e7|3b5c70|h=100,top=flat
119744573|Plaza Asia|glass|9aa7a9|dde2e2|3c6164|h=100,top=step
501899081|Menara BTN|bands|c7cfd6|eff2f5|2f5a94|h=99,top=flat
262167416|Menara Thamrin|bands|cfcabb|ebe7da|4b5b60|h=99,top=flat
156834772|Menara Jamsostek|glass|9fb1a9|e3eae6|3b7560|h=99,top=step
121158391|Menara BCA Kuningan|glass|a3b2bd|e6ebef|2f5c96|h=99,top=flat
655649067|Menara Sjafruddin Prawiranegara|bands|d9d6cb|f3f1e9|466070|h=95,top=pyramid
655649064|Menara Radius Prawiro|bands|d9d6cb|f3f1e9|466070|h=95,top=pyramid
514721543|Menara 165|glass|a4b5ad|eaf0ec|3b7a5c|h=95,top=letter
497570489|Gedung Sapta Pesona|bands|e3e1d8|f8f7f1|4d6d7d|h=95,top=flat
121158379|RDTX Tower|glass|b3b2aa|e8e6de|4d6069|h=95,top=flat
119773145|Plaza Senayan Arcadia|glass|b8b5ab|eceae2|50656a||
513330876|District 8 Office|glass|96a7b0|e2e8ea|355a70|h=161,top=blade
121870613|Sentral Senayan 2|glass|a8b2b2|e7eaea|40696c|h=116,top=sail
162174050|Sentral Senayan 3|glass|a8b2b2|e7eaea|40696c|h=106,top=sail
120908548|Grand Slipi Tower|glass|a3afb7|e4e8eb|35597c|h=141,top=step
505765842|ITS Tower|glass|98a7ae|dfe5e7|37596a|h=99,top=slant
528634217|Liberty Tower PIK|bands|d8d2c6|f1ede4|4e6068|h=126,top=step
528467728|Eiffel Tower PIK|bands|d8d2c6|f1ede4|4e6068|h=126,top=step
516569668|The Sima|glass|9daab0|e1e6e8|3a5a69|h=118,top=slant
485239056|Lippo Kuningan|glass|9fb0b7|e3e9eb|3c6779|h=95,top=slant
483587169|Menara Anugrah|bands|c8cdce|edefef|44606d|h=95,top=flat
121261440|Talavera Office Park|glass|a8b0b0|e6e9e8|426468|h=95,top=slant
484480413|K-Link Tower|glass|a7b7a4|e8eee6|4a7f56|h=95,top=dome`,

  // --- Shopping centres ------------------------------------------------------
  // panels, glass, classic (cornices and columns), wave (curved ribs), louvre, trade (blocks of kiosks), garden, screen (lattice).
  mall: `
391510441|Summarecon Mall Kelapa Gading|panels|f0e8da|d9822b|3f6d7a|h=28
121919489|Mall of Indonesia|classic|efe0c2|c79a56|4a5f66|h=34
119772912|Plaza Senayan|classic|e6dccb|f6f1e6|4c5f66|h=20
482882608|AEON Mall Jakarta Garden City|louvre|ece8ee|a23b87|59717c|h=24
121706055|Thamrin City|trade|d9d3c6|b5743a|4b6169|h=42
483395918|One Satrio|garden|c9c2b2|5f8a4a|4c6a68|h=12
99362081|Mall Artha Gading|classic|ead9b4|b98a4a|50646a|h=32
156924651|Mall Taman Anggrek|screen|dfe3e8|3f6fc0|35506e|h=30
176433009|Kota Kasablanka|glass|dcd9d2|a88b5e|45626f|h=26
211383578|Pluit Village|panels|efe6d6|3f8f86|47656e|h=20
119540859|Gandaria City|louvre|d8c4a4|8a6a45|4c5f64|h=28
493624223|Puri Indah Mall|panels|efe3cc|c9803a|49646b|h=18
99491651|ITC Cempaka Mas|trade|e8dfcc|3f7fb0|44606e|h=36
391511052|Mangga Dua Square|trade|e6dcc6|b5452f|49606a|h=40
506711807|Ancol Beach City|wave|dfe8ec|2f8fb5|3f7f9a|h=20
625889355|Lippo Mall Puri 2|louvre|d9d4ca|a9794a|48626c|h=26
625889357|Lippo Mall Puri|louvre|d9d4ca|a9794a|48626c|h=30
121919510|Kelapa Gading Trade Center|trade|eae0c8|2f7fa8|49626c|h=20
121551455|ITC Mangga Dua|trade|e5dac2|c2542f|49626c|h=24
34334670|WTC Mangga Dua|trade|dfe1df|3a6fae|44616f|h=30
512873522|Lotte Shopping Avenue|wave|ebe6de|b8323a|4a6470|h=34
121986296|Lindeteves Trade Center|trade|e8dfc9|2f6fa5|48606b|h=36
524571822|PIK Avenue|wave|e6ddcc|b28a5a|4a636c|h=30
343470919|Mall Taman Palem|trade|ecdfc2|3f8f5a|4a636a|h=24
529392697|Baywalk Mall|wave|e3e9eb|3a86ab|3f7a92|h=30
157361852|ITC Permata Hijau|trade|e8dec8|3f8f6a|47616a|h=26
925035536|Trans Studio Mall Cibubur|panels|e9e4da|c8902f|44606c|h=30
1219363049|Lippo Mall Kemang|louvre|d8c8ae|a57c4c|4a5f68|h=37
330323332|Daan Mogot Mall|panels|f0e6d2|c23a32|49626b|h=16
481794040|Puri Indah Mall 2|glass|e6e0d4|b98a4e|45646e|h=22
391476937|Emporium Pluit|classic|e2d3b4|a87a45|4b5f66|h=34
119451617|Pusat Grosir Cililitan|trade|e4e0d2|cf6a2c|47616a|h=36
516775426|Blok M Square|trade|dcd8cc|b8452f|46606a|h=30
121261411|Cilandak Town Square|louvre|cfc3ad|8a5a3a|4a5f63|h=17
155954026|Pulogadung Trade Center|trade|e6e0cc|2f7f9f|48626b|h=16
511934520|Mega Glodok Kemayoran|trade|dfe0dc|c23b34|44606e|h=38
529377488|Pasar Pagi Mangga Dua|trade|e9dfc6|3f8f72|49626b|h=22
125585295|Plaza Festival|garden|d9d2c2|c96a35|4a6468|h=11
119901489|Tamini Square|panels|efe3c9|c84a30|47616a|h=22
119451364|Lippo Plaza Kramat Jati|panels|e9e3d6|2f6fb0|48626c|h=22
228763259|Kuningan City Mall|glass|d5d3cc|a99368|45606f|h=36
780563902|AEON Mall Tanjung Barat|louvre|ece9ea|a23b87|56707b|h=26
516775418|Pasaraya Blok M|classic|cfa97a|8f5f38|4d5c60|h=34
156922051|Mal Ciputra|classic|e9d9b8|b5803e|4a6067|h=36
155116043|Mal Mangga Dua|trade|e8dfc8|b84a34|47606a|h=24
119451739|Plaza Kalibata|panels|eee4cf|d0622d|47616a|h=20
119742886|Lippo Mall Nusantara|glass|d6d5cf|8f7a56|44606e|h=34
1075721000|Green Pramuka Square|panels|e6ead8|4f9a4c|47646a|h=22
119784539|Atrium Senen|classic|dccdb0|a5683c|4a5f66|h=30
754516405|Senayan Park|garden|e6e2d6|6a8f55|4a6a70|h=16
442212867|Harco Mangga Dua|trade|e4dcc6|2f6fa5|47606b|h=30
341901960|La Piazza|garden|e8d3ae|b5653a|4b6268|h=14
157348300|The Park Pejaten|panels|e7dfcd|c4882f|47616b|h=26
121716529|ITC Roxy Mas|trade|e7decb|3a7fb0|46606c|h=32
387636345|Gajah Mada Plaza|classic|e0d2b6|a8743e|4a5f66|h=32
1115929347|Central Market PIK|garden|e0d6c0|a5603a|4a6266|h=14
881967800|Mall Bassura|panels|ece4d4|d8782c|47616b|h=22
119425546|Mall Graha Cijantung|panels|ece2c8|3f8a5a|48626a|h=14
121870309|Plaza Blok M|classic|e6d9bf|c06a34|4a6067|h=34
156270958|Pluit Junction|panels|ebe3d3|c9422f|47616c|h=24
489332606|Season City|trade|e5e1d4|3f8f9a|47616c|h=30
119784336|Plaza Kenari Mas|trade|e8dcc0|c78f2c|48616a|h=30
121158386|ITC Kuningan|trade|e3dccb|b8432f|46606b|h=26
121158396|Mall Ambassador|trade|e3dccb|2f6fa5|46606b|h=26
508303805|Cibubur Junction|panels|efe6d2|d9692c|47616a|h=20
391402193|The Dharmawangsa Square|classic|e4d9c2|8f7a5a|4c5f62|h=17
119772917|Ratu Plaza|classic|ddd0b6|a8804a|4a5e65|h=22
494066797|Roxy Square|panels|ebe1cd|b83a48|47616b|h=22
391479713|ITC Fatmawati|trade|e6decb|3f7fae|47616b|h=18
121370647|Poins Square|panels|e9dfc9|c46a30|48616a|h=24
119772918|fX Sudirman|glass|c9cfd2|c9303a|3e6480|h=34
121129218|Setiabudi One|garden|d6cfbe|8a6a48|4a6266|h=16
159958655|Atria Mall|panels|e6e0d2|3f7f8f|47616b|h=14
119772927|STC Senayan|trade|dfd9ca|b8862f|47606b|h=28
539176312|Blok M Hub|glass|dfe3e4|2f6fc0|45687c|h=9
389523270|Arion Mall|panels|ebe2cc|c8402f|48616a|h=20
120827484|Citywalk Sudirman|garden|d3ccbd|a87846|4a6268|h=30
120908549|Jakarta Design Center|screen|d9d6cd|7a5a48|46606a|h=30
120911811|Plaza Slipi Jaya|panels|eae0ca|c23b32|48616a|h=22
121827997|Metro Sunter Plaza|panels|ebe2d0|d08a2f|48616b|h=17
516775412|Melawai Plaza|classic|e2d4b6|b5803f|4a5f66|h=15
155110696|Harco Pasar Baru|trade|e7ddc6|b84a35|47606a|h=18
1156109444|K-Mall at Menara Jakarta|glass|d8dbdc|c94a5a|42637a|h=26
1595394795|Travoy Hub|glass|dfe3e4|2f8f7a|45687a|h=10`,

  // --- Churches --------------------------------------------------------------
  // gothic, dutch (plain 17th-19th century), modern (tall folded roof), tent (low spreading roof), hall (gable and bell tower), batak, toraja, grand (dome and columns).
  church: `
515874339|Gereja St. Fransiskus Xaverius|hall|f1ebdd|8a4a34|4a5f6c|roof=9a4a34,n=1,t=24
494646910|Gereja Bala Keselamatan|hall|f0eee6|a8252c|44596a|roof=8a4634,n=1,t=18
498426170|Gereja St. Yohanes Bosco|tent|efe9dc|8c5a3a|4a5e68|roof=8f4632,n=1,t=22
515247684|HKBP Tanjung Priok Timur|batak|f2efe6|7a2f2a|44596a|roof=7a3a30,n=1,t=24
501627830|Gereja Santo Gabriel|tent|ede5d4|7a5a40|4a5f66|roof=8a4a36,n=1,t=22
1433665746|Gilgal Center|grand|e9e3d6|b8a070|48626e|roof=c9c4b8,n=0
516775432|GPIB Effatha|hall|efe8d8|7a5238|4a5d66|roof=934a34,n=1,t=20
499771748|Gereja Keluarga Kudus Rawamangun|tent|ece3cf|8a5a3c|4b5f66|roof=964b34,n=1,t=20
154835466|GBI Mawar Sharon|modern|e6e4de|a83a44|48657a|roof=c4c8c8,n=0
154830539|Gereja Regina Caeli PIK|grand|eadfc8|c3a574|50667a|roof=8fb0a4,n=2,t=34
156917850|GKY Mangga Besar|modern|efe9dc|8f5a3e|4a6270|roof=8a4a38,n=1,t=28
157362737|Gereja Bahtera Kasih|modern|ebe4d5|7a5a42|4a6068|roof=6f4a3a,n=1,t=20
508064967|Gereja Maria Bunda Karmel|tent|efe6d3|9a6238|4b6068|roof=a0502f,n=1,t=26
509646704|Katedral Mesias (GRII)|grand|ece5d6|cbb58c|4a5f6e|roof=c98f3a,n=0,t=31
525538720|GKY Pluit|modern|e9e4d9|a06a44|486272|roof=b9bcbb,n=1,t=30
513554729|Gereja St. Thomas Rasul|tent|efe8da|8f5a3a|4a6068|roof=8f4a34,n=1,t=22
155955668|Gereja Santa Anna|tent|efe7d6|7f5a42|4a5f68|roof=934c36,n=1,t=24
120390234|Gedung Pertemuan Advent|hall|e9e5da|47617a|486274|roof=6f6f6d,n=1,t=20
514481457|GKPS Jakarta|batak|f1ece0|8a2f2a|46596a|roof=7f3a30,n=1,t=22
502327620|Gereja Santa Maria Imakulata|tent|eee6d5|8f5f3f|4a5f68|roof=954d36,n=1,t=24
500876979|Gereja Kristen Indonesia|hall|efeadf|7a5540|4a5f68|roof=8a4a36,n=1,t=20
159803873|Gereja Maria Kusuma Karmel|tent|eee4cf|9a6a40|4b6068|roof=9a4e34,n=1,t=22
499216023|HKBP Pasar Rebo|batak|f2ede2|7f2f2a|46596a|roof=7a3a30,n=1,t=22
154831765|Gereja Santo Yakobus Kelapa Gading|modern|efe8d9|a5744a|4a6272|roof=8f4e3a,n=1,t=34
508136146|Gereja St. Yohanes Maria Vianney|tent|eee7d8|84583c|4a5f68|roof=904a35,n=1,t=22
516542345|Gereja Trinitas Cengkareng|hall|ede4d0|8f5a3c|4a5f68|roof=984d35,n=1,t=24
156920984|Gereja Santa Maria de Fatima|klenteng|c8322a|e0b23a|4a3a30|roof=a8452f
515426818|Gereja Santo Matias Rasul|tent|efe8d8|87593c|4a5f68|roof=904a34,n=1,t=22
156270900|GKY Pluit Selatan|hall|ebe5d9|8f5a3f|4a6070|roof=8f4c38,n=1,t=20
500897407|GPIB Pasar Minggu|hall|efe9dc|7a5238|4a5d66|roof=8f4a35,n=1,t=18
154831764|Tongkonan Toraya|toraja|7a3a24|d9a23a|3a3230|roof=3a322c
521418505|Gereja Tiberias|modern|e6e1d6|7a2f44|48627a|roof=b5b8b7,n=0
155114882|HKBP Sudirman|batak|f3efe5|7a2f2a|44596a|roof=7a3a30,n=1,t=26
520277814|Gereja St. Alfonsus Rodriguez|tent|eee6d6|8f5f40|4a5f68|roof=934c36,n=1,t=22
492463569|Gereja St. Bonaventura|tent|efe7d7|87583a|4a5f68|roof=8f4934,n=1,t=24
519904288|GKY Sunter|modern|e9e4d8|94603f|486272|roof=8f4e3a,n=1,t=26
512260799|Gereja St. Andreas Kedoya|tent|eee7d8|8a5b3c|4a5f68|roof=8f4a35,n=1,t=24
519937922|Gereja St. Andreas Kim Tae Gon|modern|efe9db|9a6a45|4a6270|roof=8f4c38,n=1,t=28
176663650|Gereja Keluarga Kudus Pasar Minggu|tent|efe8d9|80563a|4a5f68|roof=8c4833,n=1,t=20
119913346|Gereja Lahai Roi|hall|eee9de|84563c|4a5f68|roof=8f4b36,n=1,t=20
156923945|Gereja St. Kristoforus|tent|eee6d5|8f6040|4a5f68|roof=954d36,n=1,t=24
157349935|Gereja Santa Perawan Maria Ratu Blok Q|tent|f0eadd|7f573c|4a5f68|roof=8e4a35,n=1,t=22
518173594|HKBP Tanjung Priok|batak|f2ede2|7f2f2a|46596a|roof=7c3a30,n=1,t=22
512260734|GKI Surya Utama|hall|ebe6da|6a7f8a|4a6272|roof=7f4a3a,n=1,t=20
505492127|Gereja Santo Stefanus Cilandak|tent|efe8d8|85583a|4a5f68|roof=8e4934,n=1,t=26
501919931|Gereja Oikoumene Halim|hall|efebdf|4a6a8a|4a6272|roof=8a4a38,n=1,t=18
155115807|Gereja Kristus Raja Pejompongan|tent|eee7d8|8a5b3d|4a5f68|roof=904b35,n=1,t=22
527501661|Gereja Tugu|dutch|f7f5ee|3f6a4a|3c4d55|roof=a04a34,n=1,t=9
498433324|Gereja St. Yohanes Penginjil Blok B|tent|efe9db|7f5a40|4a5f68|roof=7a4636,n=1,t=22
174132864|HKBP Rawamangun|batak|f2eee3|7a2f2a|46596a|roof=7a3a30,n=1,t=24
156270902|Gereja Stella Maris Pluit|modern|e9eef0|3f7fa5|4a7690|roof=9fb4bf,n=1,t=30
156918936|Gereja Sion|dutch|f3efe3|8a7a62|3f4f55|roof=9c4a34,n=0
155952561|Gereja St. Aloysius Gonzaga|tent|eee7d7|8a5c3e|4a5f68|roof=904b35,n=1,t=20
155938271|Gereja St. Yoseph Matraman|gothic|ede4d2|b89a74|3f5264|roof=9a4d36,n=1,t=30
156909653|Gereja St. Polikarpus|tent|ece5d6|8a5c40|4a5f68|roof=8e4a36,n=1,t=22
493558366|Gereja Hati Kudus Kramat|gothic|ece6d8|a8825c|3f5266|roof=944a35,n=1,t=26
518511783|GPIB Kharisma|hall|eee9dd|7a5238|4a5d66|roof=8c4934,n=1,t=18
155956671|HKBP Jatinegara|batak|f2eee3|7a2f2a|46596a|roof=7a3a30,n=1,t=22`,

  // --- Mosques ---------------------------------------------------------------
  // dome (hall under a dome), tiers (stacked Javanese roofs), betawi (gabled wings), pyramid (one tall roof), kubus (plain modern block with a screen).
  mosque: `
487174789|Masjid KH Hasyim Asy'ari|betawi|f3efe2|3f8f5a|4a6a62|roof=9a4a34,n=5,t=40,h=16
511963815|Masjid Daarul Adzkaar|dome|f2efe6|2f8a6a|48686a|roof=3f9a7a,n=2,t=30,h=12
516044724|Masjid Raya Jakarta Islamic Centre|dome|f3f2ee|c8a45a|3f6f86|roof=e9ecec,n=1,t=114,h=18
123452165|Masjid At-Tin|arches|efe6d4|d8c4a0|4a5f62|roof=c4a06a,n=4,t=45,h=17
498482968|Masjid Agung Al-Azhar|dome|f7f6f1|dfe3df|46585e|roof=f2f3f0,n=1,t=44,h=12
119772381|Masjid Raya Al-Azhar|dome|f7f6f1|dfe3df|46585e|roof=f2f3f0,n=1,t=44,h=11
157211716|Masjid At-Taqwa|dome|f0ebde|3f8f5f|4a6264|roof=3f8f6a,n=1,t=26,h=10
1236159539|Masjid Babah Alun|klenteng|e9dcc0|b8322a|4a5a5a|roof=2f8a5a,h=9
157362148|Masjid Nurul Iman|dome|f2efe4|5a9a6a|4a6264|roof=4a9a7a,n=1,t=24,h=10
502507938|Masjid An-Nur|dome|f1ecdf|4a8f9a|4a6264|roof=3f86a0,n=1,t=24,h=10
497570484|Masjid Baitul Ihsan Bank Indonesia|kubus|ebe5d6|b59a6a|4a6068|roof=c0a472,n=1,t=30,h=15
155961357|Masjid Al-Furqaan|dome|f2eee2|3f8f5f|4a6264|roof=3f8f6a,n=2,t=22,h=9
119907085|Masjid Panglima Besar Soedirman|tiers|ede6d4|7a5a3c|4a5a58|roof=8f4632,n=1,t=24,h=10
518253441|Masjid Baitushshidqi|dome|f2efe5|4a9a72|4a6264|roof=4f9f82,n=1,t=24,h=10
498484982|Masjid Nurul Bahri|dome|f0f0ec|3f7faa|4a6470|roof=3f86b0,n=1,t=22,h=9
154831927|Masjid Jami Nurul Wathan|dome|f1ecde|5a9a5a|4a6264|roof=4f9a6a,n=2,t=26,h=11
500592836|Masjid Raya Ibadurrahman|dome|f2eee3|3f8f6a|4a6264|roof=3f8f72,n=1,t=24,h=10
483595331|Masjid Bimantara|kubus|ede8dc|a88a58|4a6068|roof=b89a62,n=1,t=22,h=11
481717806|Masjid Ar-Rayhan|kubus|ece7dc|7f8f6a|4a6068|roof=8f9f7a,n=1,t=22,h=11
508113429|Masjid Bilalussalam|dome|f1ecdf|4a905f|4a6264|roof=4a9270,n=1,t=22,h=9
155112959|Masjid Akbar Kemayoran|dome|f3f1ea|c0a060|446470|roof=3f8f9a,n=4,t=45,h=14
156921772|Masjid Jami Al-Anwar Angke|tiers|f3efe4|5f7a4a|3f4f50|roof=96482f,h=7
157359387|Masjid Raya Pondok Indah|dome|f4f1e8|5f9a8a|48666a|roof=4fa090,n=1,t=32,h=12
369813562|Masjid Jami Al-Husna|dome|f0ebdd|3f8f5a|4a6264|roof=3f8f60,n=1,t=24,h=12
510931659|Masjid Jami Kebon Jeruk|tiers|f5f2e8|4a7a5a|3f4f50|roof=8f4632,n=1,t=18,h=9
514074367|Masjid Raya Al-Husna|dome|f1ecdf|4f8f7a|4a6264|roof=459080,n=1,t=24,h=10
492944998|Masjid Jami Al-Ma'mur Cikini|moor|f3eedf|6f8f6a|3f5050|roof=a8a89a,n=2,t=14,h=10
121986294|Masjid Jami Al-Mubarok Krukut|dome|f2ede0|4a8f5a|4a6264|roof=4a8f62,n=1,t=18,h=9
510628181|Masjid Jannatin|dome|f2eee4|4a9088|4a6264|roof=459088,n=1,t=22,h=9
492512041|Masjid Al-Amanah|dome|f1ecde|5a905a|4a6264|roof=50906a,n=1,t=24,h=10
487555452|Masjid Jami Al-Muttaqien|dome|f1ecdf|4a905f|4a6264|roof=4a926a,n=1,t=22,h=10
493547926|Masjid Assahara|kubus|ede8dc|5f8f7a|4a6068|roof=5f9f8a,n=1,t=20,h=9`,

  // --- Viharas, klenteng, pura and kuil -------------------------------------
  // klenteng, vihara (stacked roofs), stupa, hall (storeyed vihara), pura, kuil, japan.
  temple: `
154830850|Vihara Dhammacakka Jaya|stupa|f3efe4|c9a24a|4a4a44|roof=9a4a30
528013983|Vihara Lalitavistara|vihara|c9382e|e0b43a|3f3a34|roof=c87a2a,n=2
527222747|Mahavira Graha Pusat|hall|e6d3ae|b8322a|4a5558|roof=d0862a,h=26
494065329|Vihara Karuna Murti|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
514126277|Wihara Dharma Bakti|klenteng|c4302a|e0b23a|3a3430|roof=96442f
519256588|Vihara Hua Zang|hall|ead9b8|b5382c|4a5558|roof=c67f2c,h=24
528649901|Vihara Bahtera Bhakti|klenteng|c63a2e|e2b63c|3a3430|roof=5f8f5a
524830117|Vihara Dharma Suci|hall|e8d8b6|b8362c|4a5558|roof=c97f2c,h=16
491583118|Vihara Dewi Samudera|klenteng|c2342b|e0b23a|3a3430|roof=3f7f72
495235605|Klenteng Kiu Lie Tong|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
154832483|Kuil Sri Ananpur|kuil|efe2c4|d8902c|3a3a38|h=8,t=16
498451098|Bio Hok Tek Tjeng Sin|klenteng|c4302a|e0b23a|3a3430|roof=9a4632
521856831|Pura Candra Prabha|pura|b5623c|6a6660|3a3a38|
197149862|Pura Penataran Agung Kertabhumi|pura|b5623c|6a6660|3a3a38|
447218518|Pura|pura|b5623c|6a6660|3a3a38|
528013941|Pura Segara|pura|b5623c|6a6660|3a3a38|
499225164|Pura Aditya Jaya|pura|b5623c|6a6660|3a3a38|
506990724|Pura Puri Agung|pura|b5623c|6a6660|3a3a38|
510329045|Pura Mustika Dharma|pura|b5623c|6a6660|3a3a38|
492079690|Vihara Padi Lapa|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
154830851|Vihara Dharma Jaya Toasebio|klenteng|c22e28|e2b63c|3a3430|roof=8f4630
582759325|Vihara Cua Niu Niu|klenteng|c4342a|e0b23a|3a3430|roof=c8862c
482098401|Kuil Hoseiji|japan|efe9dc|5a4436|3a3a38|roof=4a4e50
525800763|Vihara Satrya Dharma|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
525766083|Vihara Su Kong Bio|klenteng|c4302a|e0b23a|3a3430|roof=5a8f62
515426811|Vihara Kesejahteraan|hall|e9d9b8|b8362c|4a5558|roof=c9822c,h=13
155112719|Vihara Chandra Metta|vihara|c23a2f|dfb23a|3f3a34|roof=c27a2c
496078582|Vihara Maha Dharma|hall|e7d6b4|b5342a|4a5558|roof=c67c2a,h=13
155112402|Vihara Buddha Dharma Gotama|vihara|bf3a2f|dcae3a|3f3a34|roof=b86f2c
156271013|Vihara Satya Dharma|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
154835526|Vihara Theravada Buddha Sasana|stupa|efe8d8|c49c48|4a4a44|roof=9a4a30
156917860|Vihara Vaipulyasasana|hall|ead9b6|b8362c|4a5558|roof=c87f2c,h=17
515984641|Klenteng Lupan|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
524571156|Vihara Buddha Dharma|hall|e8d7b4|b5342a|4a5558|roof=c67c2a,h=13
501559896|Vihara Mahavira Graha Lautze|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
526701911|Vihara Bodhi|klenteng|c4342a|e0b23a|3a3430|roof=9a4632
314067043|Vihara Tan Siu Chen|klenteng|c4342a|e0b23a|3a3430|roof=9a4632`,

  // --- Universities ----------------------------------------------------------
  // tropis (brick and tall tiled hipped roofs), slab (white with sun shades), bata (brick), kaca (glass), klasik.
  university: `
401969868|Universitas Indonesia|tropis|b5653f|e6dcc6|46565a|roof=9a4a30
491242369|Universitas Indonesia Salemba|klasik|f2eee2|c9bda2|46565a|roof=9a4a32
499800667|Universitas Pancasila|slab|f0ece0|a8322c|46606a|roof=9a4c36
157396411|Universitas Negeri Jakarta|slab|e8ece4|3f8a5a|466268|
153318591|Universitas Negeri Jakarta|slab|e8ece4|3f8a5a|466268|
946805003|Universitas Pertamina|kaca|e6e9ea|2f6fb5|45687c|
516577952|Sekolah Tinggi Ilmu Kepolisian|klasik|ece2cb|7a5a3c|46565a|roof=8f4632
518483243|Universitas Trisakti|slab|e9e6dc|2f5f9a|45606e|
156922212|Universitas Mercu Buana|slab|e6ebef|2f6fa8|45647a|
487604623|Universitas Kristen Indonesia|slab|ece8dc|7a3a34|46606a|
155952116|Universitas Darma Persada|slab|f0ede3|c23a34|46606a|
933701720|Universitas Al-Azhar Indonesia|klasik|f5f3ea|3f8a5f|46606a|
518483233|Universitas Tarumanagara|slab|eae4d6|a82f2c|45606c|
515222143|Universitas Tarumanagara Kampus II|slab|eae4d6|a82f2c|45606c|
389845678|UPN Veteran Jakarta|slab|eef0e4|4f8a3f|46626a|
484635861|Unika Atma Jaya|bata|b8714c|e6dccb|45565c|
527731906|Unika Atma Jaya Pluit|bata|b8714c|e6dccb|45565c|
514725818|Universitas Budi Luhur|slab|eaeef0|2f5fa8|45627a|
119788128|Universitas Yarsi|kaca|e9efe9|3f9a5f|446c66|
120161323|Universitas Borobudur|slab|efe9d8|a87a35|46606a|
499800587|Politeknik Negeri Media Kreatif|slab|e8eaec|d0702c|45606e|
496795716|Uhamka|slab|eef0e8|2f8a5a|46646a|
492989002|Universitas Muhammadiyah Jakarta|slab|eef0e8|2f8a4a|46646a|
1316349688|Universitas Paramadina|kaca|dfe4e8|2f4f8a|43637c|
487569593|Universitas Paramadina|slab|e6e9ec|2f4f8a|45627a|
509530238|BINUS Kampus Anggrek|kaca|e6e8ea|d8782c|3f6480|
901009301|BINUS Kampus Syahdan|slab|ece9e2|d8782c|45606e|
623686889|BINUS Kampus Kijang|kaca|e4e7ea|d8782c|3f6480|
1218554819|Universitas Bunda Mulia|kaca|e9e4da|a83a34|456478|
1334434680|Kwik Kian Gie School of Business|kaca|e2e6ea|2f5f9a|42637c|
157364898|Universitas Trilogi|slab|eceae0|3f8a72|46626a|
1271094728|Perbanas Institute|bata|b06a48|e6dccb|45565c|
157365910|Universitas Nasional|slab|eef0ea|3f8a4a|46626a|
905707247|Universitas 17 Agustus 1945|slab|efece2|b83a32|46606a|
512193816|Universitas Prasetiya Mulya|bata|b5704c|e8dfce|45565c|
491244202|Institut Kesenian Jakarta|bata|b06a48|dcd4c4|45565c|
505010318|Universitas Jayabaya|slab|ece9dd|c8902c|46606a|
119417286|Universitas Jayabaya|slab|ece9dd|c8902c|46606a|
662237522|UKRIDA|slab|eae7de|2f5f9a|45607a|
527415744|Universitas Ciputra Jakarta|kaca|e6e6e2|e07a2a|42637a|
516528259|Tanri Abeng University|kaca|dfe3e6|b8322f|42607a|
486074780|Politeknik Statistika STIS|slab|e6ecf0|2f7fae|45667a|
1427562571|Telkom University Jakarta|kaca|e8e8e8|c22a34|45647a|
495427385|Magister Manajemen UGM|klasik|efe8d8|a8823c|46565a|roof=964a32
485868933|STF Driyarkara|tropis|e9dfca|8a5a3c|46565a|roof=8f4632`,

  // --- Schools: public first, then private -----------------------------------
  // galeri (open galleries under tiles), kolonial, modern (flat blocks with coloured fins), kampus (brick), blok.
  school: `
482339591|SMA Negeri 8 Jakarta|galeri|e9ecec|3f7fae|46606c|roof=964a36
482150461|SMA Negeri 3 Jakarta|galeri|efe6d2|b5702f|46606a|roof=964a36
1295492656|SMA Negeri 6 Jakarta|galeri|eef0ea|3f8a5a|46606a|roof=964a36
1295492657|SMA Negeri 70 Jakarta|modern|ece8dc|c23a34|46606a|
120385729|SMA Negeri 28 Jakarta|modern|e9eef0|2f6fa8|45647a|
155812922|SMA Negeri 34 Jakarta|galeri|f0ead9|3f7f6a|46606a|roof=964a36
491242347|SMA Negeri 68 Jakarta|modern|e6ebe6|3f8f5a|46626a|
120171563|SMA Negeri 81 Jakarta|galeri|eef0e6|c88a2c|46606a|roof=964a36
120161353|SMA Negeri 14 Jakarta|galeri|e9efe6|4f9a4f|46606a|roof=964a36
515876864|SMA Negeri 13 Jakarta|modern|ebeef0|2f7fb0|45647a|
501941663|SMA Negeri 1 Jakarta|kolonial|f6f3ea|8f8a7a|3f4f55|roof=9a4a34
157362647|SMA Negeri 26 Jakarta|galeri|efe9da|b5452f|46606a|roof=964a36
119425850|SMA Negeri 39 Jakarta|galeri|e8eee4|4a8f4a|46606a|roof=964a36
155955670|SMA Negeri 61 Jakarta|galeri|eeeadc|3f7fae|46606a|roof=964a36
155930198|SMA Negeri 48 Jakarta|galeri|efe8d6|c8702c|46606a|roof=964a36
500300750|SMA Negeri 21 Jakarta|galeri|ecebe0|3f8f7a|46606a|roof=964a36
492899430|SMA Negeri 78 Jakarta|modern|eaeef0|2f6fae|45647a|
508109529|SMA Negeri 65 Jakarta|galeri|efe9d9|a83f34|46606a|roof=964a36
518301895|SMA Negeri 23 Jakarta|galeri|eceee6|3f8a6a|46606a|roof=964a36
512018214|SMAN Unggulan M.H. Thamrin|modern|e6eaec|d08a2c|45647a|
496025681|SMA Negeri 24 Jakarta|modern|eae9e2|b83a34|46606a|
495634340|SMK Negeri 5 Jakarta|galeri|e9ece8|3f6fae|46606a|roof=964a36
496252437|SMK Negeri 26 Jakarta|kolonial|f0ead8|8a7a5c|46565a|roof=964a34
501941639|SMK Negeri 1 Jakarta|kolonial|f2eee2|8a8470|46565a|roof=964a34
500577012|SMK Negeri 45 Jakarta|galeri|eae6da|3f8a8a|46606a|roof=964a36
521454684|MAN 4 Jakarta|modern|eef1ea|2f8a4f|46646a|
121919494|SMA Negeri 45 Jakarta|galeri|eeeadd|3f7f9f|46606a|roof=964a36
490032571|SMA Negeri 4 Jakarta|galeri|efe9da|a8622f|46606a|roof=964a36
490032595|SMK Negeri 2 Jakarta|kolonial|f1ecdf|8a8068|46565a|roof=964a34
489985243|Kolese Kanisius|kolonial|efe9dc|7a5a44|46565a|roof=8f4632
486500800|Sekolah St. Theresia|kolonial|f2ede0|7a6248|46565a|roof=934a34
482204976|Sekolah Santa Maria|kolonial|f0ebde|80684c|46565a|roof=934a34
509782696|SMA Kolese Gonzaga|kampus|b0694a|e2d8c6|46565a|roof=8f4632
510341363|SMA Pangudi Luhur|modern|e6e3da|2f5f9a|45607a|
1384091781|SMA Pangudi Luhur Jakarta|modern|e6e3da|2f5f9a|45607a|
117086163|Labschool Rawamangun|modern|e8ecee|2f6fae|45647a|
153310676|Labschool Kebayoran|modern|e8ecee|2f6fae|45647a|
157350379|Al-Azhar Pusat|modern|f2f3ee|3f8a5a|46646a|
153318578|Al-Azhar Rawamangun|modern|f2f3ee|3f8a5a|46646a|
525520477|Al-Azhar Kelapa Gading|modern|f2f3ee|3f8a5a|46646a|
509162138|Al-Izhar Pondok Labu|kampus|b5704e|e4dac8|46565a|roof=8f4a34
512198445|Jakarta Intercultural School|kampus|c08a62|e8dfcf|46606a|roof=8a4a36
526034322|Jakarta Intercultural School Pattimura|kampus|c08a62|e8dfcf|46606a|roof=8a4a36
483352374|Sekolah Pelita Harapan|modern|e6e2d8|2f4f7a|456078|
157364414|BINUS School Simprug|modern|e6e8ea|d8782c|42647c|
508069783|Lycee Francais de Jakarta|modern|eaeef2|2f5fb0|42647c|
155951156|Jakarta Indonesia Korean School|modern|e8ebee|c23a44|45647a|
156921003|Sekolah Ricci|kolonial|f0eadb|8a5a40|46565a|roof=934a34
513840197|SMA Negeri 2 Jakarta|galeri|ebeee8|4a8a5a|46606a|roof=964a36
524614240|SMA Tarakanita|kampus|b8785a|ebe2d2|46565a|roof=8f4a35
7190278|SMA Tarakanita 1|kampus|b8785a|ebe2d2|46565a|roof=8f4a35
493547921|Sekolah Notre Dame|kampus|b87656|e9e0d0|46565a|roof=8f4a35
497546314|Sekolah Kristen Kanaan|modern|ebe8de|c8862c|45607a|
157206001|IPEKA Integrated Christian School|modern|e6e9ec|2f6fae|42647c|
526701971|IPEKA Sunter|modern|e6e9ec|2f6fae|42647c|
492513793|SMAK 5 Penabur|modern|eae9e2|2f5fa8|45607a|
598568513|Penabur International School|modern|eae9e2|2f5fa8|42647c|
510153351|SMAK 7 Penabur|modern|eae9e2|2f5fa8|45607a|
521441455|Tirta Marta BPK Penabur|modern|eae9e2|2f5fa8|45607a|
521441457|SMA Don Bosco Pondok Indah|modern|ece6d8|a83f34|45607a|
7331180|SMA Don Bosco Kelapa Gading|modern|ece6d8|a83f34|45607a|
352856580|Sekolah Bunda Mulia|modern|ece8de|b83a3a|45607a|
529377417|Sekolah Bunda Mulia Ancol|modern|ece8de|b83a3a|45607a|
344087071|Sekolah Dian Harapan|modern|e9e6dc|3f7f5a|45627a|
1084293410|Gandhi Memorial Intercontinental School|klasik|efe2c8|c87a2c|46606a|
506608907|Mahatma Gandhi School|modern|efe4cc|d8822c|46606a|
526082305|North Jakarta Intercultural School|modern|e6eaee|3f7fc0|42647c|
1433665737|Singapore International School|modern|e9ebee|c22f3a|42647c|
157367041|Mentari Intercultural School|modern|ede8dc|e08a2c|42647c|
514735124|Narada School|modern|e8ebe2|5f9a3f|45647a|
511944659|Sekolah Cikal Lebak Bulus|modern|ece6da|d8622c|45607a|
512189810|HighScope Indonesia|modern|e8eae4|4f9a4a|45647a|
500346198|HighScope Indonesia|modern|e8eae4|4f9a4a|45647a|`,

  // --- Hospitals: public, then private ---------------------------------------
  hospital: `
153318583|RSUP Persahabatan|tile|f4f5f1|2f8a5a|45808c|roof=9a4a36
513565284|RSUP Fatmawati|flat|f2f4f4|2f8f8a|45808c|
500318061|RSPAD Gatot Soebroto|flat|eef0ea|4a7a3f|44707c|
496038039|RSAB Harapan Kita|flat|f3f1ea|3f86b8|45768c|
510416128|RS Husada|tile|f3f0e6|b8362f|466a78|roof=964a36
518483232|RS Sumber Waras|tile|f2efe4|a83a34|466a78|roof=964a36
156928888|RS Pelni|flat|f1f4f6|2f6fb0|45708c|
491242356|RS St. Carolus|flat|f4f2ec|8a4a5a|466a78|
521154271|RS Pertamina Jaya|flat|eff2f4|2f6fb5|45708c|
1221031552|RSPI Sulianti Saroso|flat|f2f5f4|2f8f7a|45808a|
927020149|RS Pusat Otak Nasional|flat|eff2f2|5f8fa8|43708a|
517182375|RSJ Soeharto Heerdjan|tile|f2f0e6|4f8a5a|466a78|roof=964a36
1215624275|Mayapada Hospital Jakarta Selatan|glass|e9eef0|2f8a9a|3f7490|
1416301560|Mayapada Hospital|glass|e9eef0|2f8a9a|3f7490|
121195900|RSU UKI|flat|f1eee4|7a3a34|466a78|
492989001|RS Islam Jakarta Cempaka Putih|flat|f3f5ef|2f8a4a|44746e|
155115832|RSAL Mintohardjo|flat|eef1f4|2f4f86|456a88|
933179109|RS Pusat Pertamina|flat|eef1f2|2f6fae|45708a|
495395057|RS Kanker Dharmais|flat|f2efe6|8f5a9a|456a80|
783775577|RSUD Cengkareng|flat|f5f7f5|1f9a5a|3f9fb0|
1278557235|Tzu Chi Hospital|classic|cfd0cc|8f9490|46565e|
519470129|RS Pelabuhan Jakarta|flat|eff3f6|2f7fae|45748c|
917333594|RSUD Pasar Minggu|flat|f5f7f5|1f9a5a|3f9fb0|
525515460|RS Atma Jaya|flat|efe9dd|a85a3a|466a78|
920699992|Siloam Hospitals|glass|eef1f4|2f4f9a|3a6494|
485074669|Siloam Hospitals|glass|eef1f4|2f4f9a|3a6494|
1215624271|Siloam Hospitals|glass|eef1f4|2f4f9a|3a6494|
1413415663|Siloam Hospitals Mampang|glass|eef1f4|2f4f9a|3a6494|
933304329|RS PIK|glass|edf1f2|3f8f7a|3f748a|
506663668|RS Islam Pondok Kopi|flat|f3f5ef|2f8a4a|44746e|
526051882|RS Islam Sukapura|flat|f3f5ef|2f8a4a|44746e|
517559312|RSUD Koja|flat|f5f7f5|1f9a5a|3f9fb0|
1595394793|RS Brawijaya|glass|f0ece4|b0467a|45708a|
527999398|RSIA Brawijaya Antasari|flat|f3eee8|b0467a|456a80|
1289553197|RS Mitra Keluarga Kalideres|flat|f1f4ee|3f9a4f|456f7a|
784967771|RS Mitra Keluarga Kemayoran|flat|f1f4ee|3f9a4f|456f7a|
1151600428|RS Mitra Keluarga Kelapa Gading|flat|f1f4ee|3f9a4f|456f7a|
784978246|Columbia Asia Pulomas|glass|eef2f2|2f8f9a|3f7488|
913499828|RS Pondok Indah|glass|eceae4|3f7f8a|3f6e84|
493574020|RS Pondok Indah Puri Indah|glass|eceae4|3f7f8a|3f6e84|
488404220|RS PGI Cikini|tile|f4f1e8|7a5a44|466a78|roof=964a36
1433665749|RSIA Grand Family|classic|f0e6d6|c89a5a|466a78|
513191029|RS Grha Kedoya|glass|eceff0|2f7f9f|3f7088|
155931564|RS Premier Jatinegara|flat|eff1f4|3f5fa8|45688a|
1483467070|RS Mata JEC Kedoya|glass|eaeef2|e0842a|3a6490|
155110911|RS Budi Kemuliaan|tile|f4f1e6|3f8a5a|466a78|roof=964a36
482154808|RS Hermina Jatinegara|flat|f2f5ee|3f9a5a|446f78|
489236891|RS Hermina Kemayoran|glass|f0f4ee|3f9a5a|3f707a|
500647932|RS Hermina Daan Mogot|flat|f2f5ee|3f9a5a|446f78|
507486834|Ciputra Hospital|glass|efeee9|d8822c|42708a|
507486831|RSUD Kalideres|flat|f5f7f5|1f9a5a|3f9fb0|
153303478|RSUD Pasar Rebo|flat|f5f7f5|1f9a5a|3f9fb0|
492535915|RSUD Tarakan|flat|f5f7f5|1f9a5a|3f9fb0|
483648323|RSUD Budhi Asih|flat|f5f7f5|1f9a5a|3f9fb0|
511269098|RSKD Duren Sawit|flat|f5f7f5|1f9a5a|3f9fb0|
1476920023|RSUD Cipayung|flat|f5f7f5|1f9a5a|3f9fb0|
489540663|RSUD Kramat Jati|flat|f5f7f5|1f9a5a|3f9fb0|
499215999|RSUD Ciracas|flat|f5f7f5|1f9a5a|3f9fb0|
489532008|RSUD Matraman|flat|f5f7f5|1f9a5a|3f9fb0|
512761969|RS Harapan Bunda|flat|f3f1ea|c84a7a|456a7c|
517115182|RS Royal Taruma|flat|f0eee6|2f7f8f|456a7c|
154835529|RS Gading Pluit|flat|f0f1ec|3f8a9a|456f80|
526701955|RS Royal Progress|flat|eef0f2|2f5fa8|45688a|
154830418|RS Pluit|flat|f1efe8|3f7fa8|456a80|
121129268|RS MMC|flat|f0eee6|b83f3f|456a7c|
124163125|RS Jakarta|flat|f1efe6|3f7f6a|466a78|
783767234|RSIA Bunda Jakarta|flat|f4eee8|c85a8a|456a7c|
509782590|Kemang Medical Care|flat|f2ede4|8f5a9a|456a7c|
1473760265|Primaya Hospital Kelapa Gading|glass|eef1f2|2f8a7a|3f7084|
1279302859|Mayapada Hospital Kuningan|glass|e9eef0|2f8a9a|3f7490|
155947535|RS EMC Pulomas|flat|f0f1ee|d0702c|456a7c|
488197083|RS Tebet|flat|f2f0e8|3f8a6a|466a78|
511186795|RS UKRIDA|glass|eceef0|2f5f9a|3f6888|`,

  // --- Police -----------------------------------------------------------------
  police: `
521807758|Polda Metro Jaya|hq|d9cfb8|5a4030|45565c|
519511021|Mabes Polri|hq|e2d8c2|6a4c34|45565c|
157345075|Mabes Polri|hq|e2d8c2|6a4c34|45565c|
483372751|NTMC Polri|hq|dfe2e4|2f4f7a|3f6078|
494647344|Polres Metro Jakarta Pusat|hq|e6dcc4|5a4030|45565c|
515874340|Polres Metro Jakarta Utara|hq|e6dcc4|5a4030|45565c|
497089957|Polres Metro Jakarta Barat|hq|e6dcc4|5a4030|45565c|
1165309157|Polres Metro Jakarta Barat|hq|e6dcc4|5a4030|45565c|
498505423|Polres Metro Jakarta Selatan|hq|e6dcc4|5a4030|45565c|
512603745|Polres Metro Jakarta Selatan|hq|e6dcc4|5a4030|45565c|
155950048|Polres Metro Jakarta Timur|hq|e6dcc4|5a4030|45565c|h=24
1426002486|Satbrimob Polda Metro Jaya|hq|d8d4c4|3a3f3a|45565c|
482147147|Ditlantas Polda Metro Jaya|hq|dfe2e4|2f4f7a|3f6078|`,

  // --- Night life ---------------------------------------------------------------
  // box (dark front with light lines), teras (open terraces), rumah (house turned bar).
  club: `
492281468|The H Club SCBD|box|17181c|c9a24a|2a2f38|h=14
1560949446|Black Owl SCBD|box|1c1a18|e0a83a|2f2a26|h=10
511637698|HW Helen's Night Mart|teras|2a1a1c|e8402f|3a2a2a|h=9
1229958647|Mantra|box|2a221c|d8923a|3a302a|h=11
885047704|Holywings Epicentrum|teras|22242a|e8b43a|33343a|h=11
483346649|Holywings Kemang|teras|22242a|e8b43a|33343a|h=8
524567507|Holywings PIK|teras|22242a|e8b43a|33343a|h=8
528332248|Holywings Gunawarman|teras|22242a|e8b43a|33343a|h=8
482141485|Holywings Club V Gatsu|box|1a1a20|b03ae0|2a2a34|h=9
529321005|Bottom Parlour|box|1c1a1e|e03a6a|2f2a30|h=8
483341287|Parc 19|rumah|e6dccb|8a5a3a|3a3a38|h=7
483355916|Murphy's Irish Pub|rumah|1f4a34|c9a24a|2f3a34|h=7
484853345|Tipsy Bar & Lounge|box|1e1c22|3ac0e0|2a2c34|h=8`,
};

function read(): Map<number, Look> {
  const out = new Map<number, Look>();
  const hex = (s?: string) => (s ? parseInt(s, 16) : undefined);
  for (const [kind, text] of Object.entries(TABLE) as Array<[CityKind, string]>) for (const line of text.trim().split('\n')) {
    const [id, name, style, wall, trim, glass, more = ''] = line.split('|');
    const look: Look = { kind, name, style, wall: hex(wall), trim: hex(trim), glass: hex(glass) };
    for (const o of more.split(',')) {
      const [k, v] = o.split('=');
      if (k === 'roof') look.roof = hex(v);
      else if (k === 'top') look.top = v;
      else if (k === 'h' || k === 'n' || k === 't') look[k] = Number(v);
    }
    out.set(Number(id), look);
  }
  return out;
}

/** Look of every well-known building or campus, by its OpenStreetMap id. */
export const CITY: ReadonlyMap<number, Look> = read();
