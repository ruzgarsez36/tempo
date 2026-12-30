// Approximate nutrition per listed portion (typical Turkish kitchen units). [id,name,unit,kcal,protein,carb,fat,group]
const rows=[
['muz','Muz','1 adet (orta)',105,1.3,27,0.4,'Meyve'],['elma','Elma','1 adet (orta)',95,0.5,25,0.3,'Meyve'],['portakal','Portakal','1 adet (orta)',85,1.7,21,0.2,'Meyve'],
['mandalina','Mandalina','1 adet',40,0.6,10,0.2,'Meyve'],['uzum','Üzüm','1 su bardağı',100,1,27,0.2,'Meyve'],['cilek','Çilek','1 su bardağı',48,1,11,0.5,'Meyve'],
['karpuz','Karpuz','1 dilim',90,1.8,23,0.4,'Meyve'],['armut','Armut','1 adet (orta)',100,0.6,27,0.2,'Meyve'],['kivi','Kivi','1 adet',42,0.8,10,0.4,'Meyve'],
['hurma','Hurma','1 adet',23,0.2,6,0,'Meyve'],['kayisi','Kuru kayısı','3 adet',58,0.8,15,0.1,'Meyve'],
['yumurta','Haşlanmış yumurta','1 adet',72,6.3,0.4,4.8,'Süt ve yumurta'],['omlet','Omlet (2 yumurta)','1 porsiyon',190,13,1,14.5,'Süt ve yumurta'],['menemen','Menemen','1 porsiyon',220,12,8,15,'Süt ve yumurta'],
['sut','Süt (tam yağlı)','1 su bardağı',125,6.6,9.6,6.6,'Süt ve yumurta'],['yogurt','Yoğurt (tam yağlı)','1 kase (200 g)',122,7,9.4,6.4,'Süt ve yumurta'],['ayran','Ayran','1 su bardağı',70,3.4,4.5,3.6,'Süt ve yumurta'],
['beyazpeynir','Beyaz peynir','1 dilim (30 g)',80,4.2,1.2,6.4,'Süt ve yumurta'],['lor','Lor peyniri','100 g',98,11,3.4,4.3,'Süt ve yumurta'],['kasar','Kaşar peyniri','1 dilim (20 g)',70,4.5,0.2,5.6,'Süt ve yumurta'],
['tavuk','Tavuk göğsü (pişmiş)','100 g',165,31,0,3.6,'Et ve balık'],['dana','Dana kıyma (pişmiş)','100 g',239,26,0,15,'Et ve balık'],['ton','Ton balığı (suda)','100 g',116,26,0,1,'Et ve balık'],['somon','Somon (pişmiş)','100 g',208,22,0,13,'Et ve balık'],
['mercimek','Mercimek (pişmiş)','1 su bardağı',230,18,40,0.8,'Bakliyat ve tahıl'],['nohut','Nohut (haşlanmış)','1 su bardağı',270,14.5,45,4.2,'Bakliyat ve tahıl'],['kuruf','Kuru fasulye (pişmiş)','1 su bardağı',230,15,41,0.9,'Bakliyat ve tahıl'],
['pilav','Pirinç pilavı','1 porsiyon (150 g)',195,4,43,0.4,'Bakliyat ve tahıl'],['bulgur','Bulgur pilavı','1 porsiyon (150 g)',125,4.7,28,0.4,'Bakliyat ve tahıl'],['makarna','Makarna (pişmiş)','1 porsiyon (180 g)',280,10,55,1.7,'Bakliyat ve tahıl'],
['yulaf','Yulaf ezmesi','40 g (kuru)',150,5,27,2.7,'Bakliyat ve tahıl'],['tamekmek','Tam buğday ekmeği','1 dilim',75,3,13,1,'Bakliyat ve tahıl'],['ekmek','Beyaz ekmek','1 dilim',80,2.6,15,1,'Bakliyat ve tahıl'],['simit','Simit','1 adet',280,8,50,5,'Bakliyat ve tahıl'],
['patates','Haşlanmış patates','1 adet (orta)',130,2.8,30,0.2,'Sebze'],['tatlipatates','Fırın tatlı patates','1 adet (150 g)',135,2.4,31,0.2,'Sebze'],['domates','Domates','1 adet (orta)',22,1,4.8,0.2,'Sebze'],['salatalik','Salatalık','1 adet',15,0.7,3.6,0.1,'Sebze'],
['salata','Mevsim salata (yağsız)','1 kase',35,2,7,0.3,'Sebze'],['brokoli','Brokoli (pişmiş)','1 su bardağı',55,3.7,11,0.6,'Sebze'],['havuc','Havuç','1 adet (orta)',25,0.6,6,0.1,'Sebze'],['ispanak','Ispanak yemeği','1 porsiyon',100,5,8,6,'Sebze'],
['zeytinyagi','Zeytinyağı','1 yemek kaşığı',119,0,0,13.5,'Yağ ve kuruyemiş'],['ceviz','Ceviz','3 adet (iç)',98,2.3,2,9.8,'Yağ ve kuruyemiş'],['badem','Badem','10 adet',70,2.5,2.6,6,'Yağ ve kuruyemiş'],['fistikezmesi','Fıstık ezmesi','1 yemek kaşığı',95,4,3,8,'Yağ ve kuruyemiş'],
['zeytin','Zeytin','5 adet',40,0.3,2,4,'Yağ ve kuruyemiş'],['avokado','Avokado','yarım adet',120,1.5,6,11,'Yağ ve kuruyemiş'],['tahin','Tahin','1 yemek kaşığı',90,2.6,3,8,'Yağ ve kuruyemiş'],
['corba','Mercimek çorbası','1 kase',140,8,22,2.5,'Hazır ve diğer'],['whey','Protein tozu','1 ölçek',120,24,3,1.5,'Hazır ve diğer'],['bal','Bal','1 tatlı kaşığı',21,0,5.7,0,'Hazır ve diğer'],['cikolata','Bitter çikolata','20 g',110,1.5,9,8,'Hazır ve diğer'],
['findikezmesi','Fındık ezmesi (şekersiz)','1 yemek kaşığı (20 g)',130,3,3.5,12,'Yağ ve kuruyemiş'],['commandwhey','Command Quadro Whey','1 ölçek (30 g)',118,22,3,2,'Hazır ve diğer'],
['gainer','Hardline Progainer','1 ölçek (40 g)',157,7.5,31,0.3,'Hazır ve diğer'],['cicibebe','Cici Bebe bisküvi','30 g',133,1.4,22,4.2,'Hazır ve diğer'],
['su','Su','1 su bardağı',0,0,0,0,'Hazır ve diğer'],['kahve','Sade kahve / çay','1 fincan',2,0,0,0,'Hazır ve diğer'],
];
export const FOODS=rows.map(([id,name,unit,kcal,p,c,f,group])=>({id,name,unit,kcal,p,c,f,group}));
export const foodById=id=>FOODS.find(f=>f.id===id);
