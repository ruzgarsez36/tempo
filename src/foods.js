// Approximate nutrition per listed portion (typical Turkish kitchen units). [id,name,unit,kcal,protein,carb,fat]
const groups={
'Süt ve yumurta':[
['yumurta','Haşlanmış yumurta','1 adet',72,6.3,0.4,4.8],['omlet','Omlet (2 yumurta)','1 porsiyon',190,13,1,14.5],['menemen','Menemen','1 porsiyon',220,12,8,15],
['sut','Süt (tam yağlı)','1 su bardağı',125,6.6,9.6,6.6],['yogurt','Yoğurt (tam yağlı)','1 kase (200 g)',122,7,9.4,6.4],['suzme','Süzme yoğurt','1 kase (150 g)',145,12,6,8],['ayran','Ayran','1 su bardağı',70,3.4,4.5,3.6],['kefir','Kefir','1 su bardağı',110,6.5,8.5,5.5],
['beyazpeynir','Beyaz peynir','1 dilim (30 g)',80,4.2,1.2,6.4],['lor','Lor peyniri','100 g',98,11,3.4,4.3],['kasar','Kaşar peyniri','1 dilim (20 g)',70,4.5,0.2,5.6]],
'Kahvaltılık':[
['tost','Kaşarlı tost','1 adet',330,14,32,16],['sucuk','Sucuk','5 dilim (50 g)',225,11,1.5,19.5],['simit','Simit','1 adet',280,8,50,5],['borek','Börek','1 dilim (100 g)',300,8,30,16],['pogaca','Poğaça','1 adet (70 g)',250,5.5,29,12.5],
['acma','Açma','1 adet (80 g)',290,6,38,13],['bal','Bal','1 tatlı kaşığı',21,0,5.7,0],['recel','Reçel','1 yemek kaşığı',50,0.1,13,0],['pekmez','Pekmez','1 yemek kaşığı',58,0,14.5,0],['tereyagi','Tereyağı','1 tatlı kaşığı',36,0,0,4],['kaymak','Kaymak','1 yemek kaşığı',90,0.5,1,9.5],
['zeytin','Zeytin','5 adet',40,0.3,2,4],['musli','Müsli','50 g',215,5,32,7.5],['gevrek','Mısır gevreği','30 g',113,2,25,0.3]],
'Et ve balık':[
['tavuk','Tavuk göğsü (pişmiş)','100 g',165,31,0,3.6],['hindi','Hindi göğüs (pişmiş)','100 g',135,29,0,1.5],['dana','Dana kıyma (pişmiş)','100 g',239,26,0,15],['biftek','Dana biftek (pişmiş)','100 g',217,28,0,11],['kofte','Izgara köfte','3 adet (100 g)',230,20,6,14],
['ton','Ton balığı (suda)','100 g',116,26,0,1],['somon','Somon (pişmiş)','100 g',208,22,0,13],['hamsi','Hamsi tava','100 g',230,20,9,13]],
'Bakliyat ve tahıl':[
['mercimek','Mercimek (pişmiş)','1 su bardağı',230,18,40,0.8],['nohut','Nohut (haşlanmış)','1 su bardağı',270,14.5,45,4.2],['kuruf','Kuru fasulye (pişmiş)','1 su bardağı',230,15,41,0.9],['barbunya','Barbunya','1 porsiyon',240,11,32,8],
['pilav','Pirinç pilavı','1 porsiyon (150 g)',195,4,43,0.4],['bulgur','Bulgur pilavı','1 porsiyon (150 g)',125,4.7,28,0.4],['makarna','Makarna (pişmiş)','1 porsiyon (180 g)',280,10,55,1.7],
['yulaf','Yulaf ezmesi','40 g (kuru)',150,5,27,2.7],['tamekmek','Tam buğday ekmeği','1 dilim',75,3,13,1],['ekmek','Beyaz ekmek','1 dilim',80,2.6,15,1]],
'Yemekler':[
['corba','Mercimek çorbası','1 kase',140,8,22,2.5],['ezogelin','Ezogelin çorbası','1 kase',130,6,20,3],['tavuksote','Tavuk sote','1 porsiyon (200 g)',290,32,8,14],['tazefasulye','Etli taze fasulye','1 porsiyon',220,12,14,13],['karniyarik','Karnıyarık','1 porsiyon',340,14,16,25],
['manti','Mantı','1 porsiyon (250 g)',480,19,62,17],['sarma','Zeytinyağlı sarma','5 adet',200,3,26,9.5],['kisir','Kısır','1 porsiyon (150 g)',230,5,33,9],['humus','Humus','2 yemek kaşığı',120,4,10,7.5],
['tavukdurum','Tavuk döner dürüm','1 adet',480,28,48,19],['etdurum','Et döner dürüm','1 adet',560,28,50,27],['lahmacun','Lahmacun','1 adet',290,12,38,10],['pide','Kıymalı pide','1 porsiyon',720,32,88,26],['cigkofte','Çiğ köfte dürüm','1 adet',380,10,68,7],
['pizza','Pizza','1 dilim (100 g)',265,11,33,10],['hamburger','Hamburger','1 adet',500,26,42,25],['kizartma','Patates kızartması','1 porsiyon (100 g)',310,3.4,41,15]],
'Sebze':[
['patates','Haşlanmış patates','1 adet (150 g)',130,2.8,30,0.2],['tatlipatates','Fırın tatlı patates','1 adet (150 g)',135,2.4,31,0.2],['domates','Domates','1 adet',22,1,4.8,0.2],['salatalik','Salatalık','1 adet',15,0.7,3.6,0.1],
['salata','Mevsim salata (yağsız)','1 kase',35,2,7,0.3],['brokoli','Brokoli (pişmiş)','1 su bardağı',55,3.7,11,0.6],['havuc','Havuç','1 adet',25,0.6,6,0.1],['ispanak','Ispanak yemeği','1 porsiyon',100,5,8,6]],
'Meyve':[
['muz','Muz','1 adet',105,1.3,27,0.4],['elma','Elma','1 adet',95,0.5,25,0.3],['portakal','Portakal','1 adet',85,1.7,21,0.2],['mandalina','Mandalina','1 adet',40,0.6,10,0.2],['uzum','Üzüm','1 su bardağı',100,1,27,0.2],['cilek','Çilek','1 su bardağı',48,1,11,0.5],
['karpuz','Karpuz','1 dilim',90,1.8,23,0.4],['armut','Armut','1 adet',100,0.6,27,0.2],['kivi','Kivi','1 adet',42,0.8,10,0.4],['hurma','Hurma','1 adet',23,0.2,6,0],['kayisi','Kuru kayısı','3 adet',58,0.8,15,0.1],['incir','Kuru incir','1 adet',50,0.7,12.5,0.2],['kuruuzum','Kuru üzüm','2 yemek kaşığı',90,1,23,0.1]],
'Yağ ve kuruyemiş':[
['zeytinyagi','Zeytinyağı','1 yemek kaşığı',119,0,0,13.5],['ceviz','Ceviz','3 adet (iç)',98,2.3,2,9.8],['badem','Badem','10 adet',70,2.5,2.6,6],['findik','Fındık','15 adet',94,2.2,2.5,9],['antepfistigi','Antep fıstığı','20 adet',84,3,4,7],
['fistikezmesi','Fıstık ezmesi','1 yemek kaşığı',95,4,3,8],['findikezmesi','Fındık ezmesi (şekersiz)','1 yemek kaşığı (20 g)',130,3,3.5,12],['tahin','Tahin','1 yemek kaşığı',90,2.6,3,8],['avokado','Avokado','yarım adet',120,1.5,6,11]],
'Sporcu ürünleri':[
['commandwhey','Command Quadro Whey','1 ölçek (30 g)',118,22,3,2],['gainer','Hardline Progainer','1 ölçek (40 g)',157,7.5,31,0.3],['whey','Protein tozu (genel)','1 ölçek',120,24,3,1.5],['proteinbar','Protein bar','1 adet (50 g)',190,17,17,6]],
'Atıştırmalık ve içecek':[
['cicibebe','Cici Bebe bisküvi','30 g',133,1.4,22,4.2],['biskuvi','Bisküvi','5 adet (30 g)',140,2,21,5.5],['gofret','Çikolatalı gofret','1 adet (35 g)',185,2.5,21,10],['cikolata','Bitter çikolata','20 g',110,1.5,9,8],['cips','Patates cipsi','40 g',215,2.5,21,13.5],
['dondurma','Dondurma','2 top',207,3.5,24,11],['sutlac','Sütlaç','1 kase',260,7,44,6],['baklava','Baklava','1 dilim (50 g)',215,3,25,11.5],
['kahve','Sade kahve / çay','1 fincan',2,0,0,0],['sekerlicay','Şekerli çay (2 küp)','1 bardak',20,0,5,0],['latte','Sütlü kahve (latte)','1 bardak (300 ml)',150,8,12,8],['kola','Kola','1 kutu (330 ml)',139,0,35,0],['meyvesuyu','Meyve suyu','1 su bardağı',95,0.5,23,0],['su','Su','1 su bardağı',0,0,0,0]],
};
export const FOODS=Object.entries(groups).flatMap(([group,rows])=>rows.map(([id,name,unit,kcal,p,c,f])=>({id,name,unit,kcal,p,c,f,group})));
export const FOOD_GROUPS=Object.keys(groups);
const byId=new Map(FOODS.map(f=>[f.id,f]));
export const foodById=id=>byId.get(id);
