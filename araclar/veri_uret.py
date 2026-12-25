# Ürünün veri paketini üretir. Yalnız geliştirici için; oyuncunun çalıştırması gerekmez.
# Kullanım: python veri_uret.py <pob_veri_klasörü> <site_veri_klasörü> <eşsiz_klasörü> <trade_stats.lua>
#   pob_veri  : ModItem.lua (PathOfBuilding-PoE2, MIT)      site_veri: mods.json, sozluk.json, base_items.json (PoE2DB TR)
import collections, glob, json, os, re, sys
POB, SITE, UNIQ, TS = sys.argv[1:5]
CIK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'veri')
def oku(*p): return open(os.path.join(*p), encoding='utf-8').read()
def yaz(ad, veri):
    s = json.dumps(veri, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(CIK, ad), 'w', encoding='utf-8', newline='\n').write(s)
    print('%-16s %6d KB  %d kayıt' % (ad, len(s.encode()) // 1024, len(veri)))
liste = lambda s: re.findall(r'"((?:[^"\\]|\\.)*)"', s)

# 1) Mod kademeleri: kimlik -> [P/S, [metin], seviye, grup, [ağırlık anahtarları], [takas kimliği]]
modlar = {}
for m in re.finditer(r'^\t\["(\w+)"\] = \{ type = "(Prefix|Suffix)", affix = "[^"]*", (.*?)statOrder = .*?level = (\d+), group = "([^"]*)", weightKey = \{(.*?)\}, weightVal = \{(.*?)\}.*?tradeHashes = \{(.*)\} \},?$', oku(POB, 'ModItem.lua'), re.M):
    kim, tip, metin, lv, grup, wk, wv, th = m.groups()
    ag = []
    for k, v in zip(liste(wk), re.findall(r'\d+', wv)):
        if k == 'default':
            if v != '0': ag.append('*')
            break
        ag.append(k if v != '0' else '!' + k)
    if not any(a[0] != '!' for a in ag): continue
    modlar[kim] = [tip[0], liste(metin), int(lv), grup, ag, [int(x) for x in re.findall(r'\[(\d+)\]', th)]]
yaz('modlar.json', modlar)

# 2) Taban adı -> [sınıf, etiketler, seviye]
SINIF = {'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Shield', 'TowerShield', 'Targe', 'CrestShield', 'Buckler', 'Focus', 'Quiver', 'Ring', 'Amulet', 'Belt', 'Jewel', 'Bow', 'Crossbow', 'Wand', 'Staff', 'Sceptre', 'Warstaff', 'Quarterstaff', 'Spear', 'Flail', 'Claw', 'Dagger', 'One Hand Sword', 'Two Hand Sword', 'One Hand Axe', 'Two Hand Axe', 'One Hand Mace', 'Two Hand Mace', 'Talisman', 'UtilityFlask', 'LifeFlask', 'ManaFlask'}
tabanlar = {}
for b in json.loads(oku(SITE, 'base_items.json')).values():
    if b.get('item_class') in SINIF and b.get('release_state') == 'released' and b.get('name') and b['name'] not in tabanlar:
        tabanlar[b['name']] = [b['item_class'], [t for t in b.get('tags', []) if t != 'default'], b.get('drop_level', 0)]
yaz('tabanlar.json', tabanlar)

# 3) Türkçe mod satırları ("#" kalıbı -> "{0}") ve terimler
yaz('ceviri.json', json.loads(oku(SITE, 'mods.json')))
yaz('terimler.json', {k: v for k, v in json.loads(oku(SITE, 'sozluk.json')).items() if not k.startswith('_') and isinstance(v, str)})

# 4) Takas sitesinin stat kimlikleri (Path of Building'in dosyasından)
# Değer: [metin, aynı modun başka kaynakları]  f=fractured d=desecrated c=crafted
takas, ham = {}, oku(TS)
for tur, kim, metin in re.findall(r'\["id"\] = "(\w+)\.([^"]+)",\s*\["text"\] = "((?:[^"\\]|\\.)*)"', ham):
    if tur in ('pseudo', 'explicit', 'implicit'): takas[tur + '.' + kim] = [metin.replace('\\"', '"').replace('\\n', '\n'), '']
for tur, kim in re.findall(r'\["id"\] = "(fractured|desecrated|crafted)\.([^"]+)"', ham):
    if 'explicit.' + kim in takas: takas['explicit.' + kim][1] += tur[0]
yaz('takas.json', takas)

# 5) Eşsiz eşya adı -> taban
essiz = {}
for f in glob.glob(os.path.join(UNIQ, '*.lua')):
    for g in re.findall(r'\[\[\n(.*?)\]\]', oku(f), re.S):
        s = [x.strip() for x in g.split('\n') if x.strip()]
        if len(s) > 1: essiz.setdefault(s[0], s[1])
yaz('essiz.json', essiz)
