-- Öneri motoru: değişikliği Path of Building'de dener, gerçekten kazandıranı uygular, her adımdan sonra yeniden hesaplar.
local O = {}
local VURUS = { "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken" }
local GEREK = { "Str", "Dex", "Int" }
local f, B            -- hesap işlevi, şu anki sonuç
local saat = os.clock
local bitis
local dpsYok, agirlik = false, 1   -- hasar yeteneği yoksa yalnız dayanıma bakılır; dayanımı çok düşük karakterde savunma ağır basar

local function say(v) return type(v) == "number" and v == v and v > -1e300 and v < 1e300 and v or nil end
local function dps(o) return math.max(say(o.CombinedDPS) or 0, o.Minion and say(o.Minion.CombinedDPS) or 0) end
local function sav(o)
  local en, top, n = math.huge, 0, 0
  for _, v in ipairs(VURUS) do local x = say(o[v]) if x and x > 0 then en = math.min(en, x) top = top + math.log(x) n = n + 1 end end
  if n == 0 then return 0 end
  return 0.5 * math.log(math.max(1, say(o.TotalEHP) or 1)) + 0.25 * math.log(en) + 0.25 * top / n
end
-- Yeni bir eksik (nitelik, Ruh, direnç) doğuruyorsa öneri geçersiz
local function bozar(o, b)
  for _, n in ipairs(GEREK) do
    local e, y = (b["Req" .. n] or 0) - (b[n] or 0), (o["Req" .. n] or 0) - (o[n] or 0)
    if y > 0 and y > math.max(0, e) then return true end
  end
  local s0, s1 = say(b.SpiritUnreserved) or 0, say(o.SpiritUnreserved) or 0
  if s1 < 0 and s1 < s0 then return true end
  for _, r in ipairs({ "FireResist", "ColdResist", "LightningResist" }) do
    if (o[r] or 0) < 75 and (o[r] or 0) < (b[r] or 0) then return true end
  end
  -- Hasar uğruna savunmayı, savunma uğruna hasarı düşürme
  if sav(o) - sav(b) < -0.03 or not dpsYok and dps(o) < dps(b) * 0.97 then return true end
  for _, v in ipairs(VURUS) do local x, z = say(o[v]), say(b[v]) if x and z and x < z * 0.92 then return true end end
  if (say(o.EffectiveMovementSpeedMod) or 1) < (say(b.EffectiveMovementSpeedMod) or 1) - 0.011 then return true end
  if (say(o.ManaUnreserved) or 1) < 0 and (say(b.ManaUnreserved) or 1) >= 0 then return true end
  return false
end
local function acik(o) local t = 0 for _, r in ipairs({ "FireResist", "ColdResist", "LightningResist" }) do t = t + math.max(0, 75 - (o[r] or 0)) end return t end
local function deger(o, b) return 0.01 * (acik(b) - acik(o)) + (not dpsYok and dps(b) > 0 and math.log(math.max(1, dps(o)) / math.max(1, dps(b))) or 0) + agirlik * (sav(o) - sav(b)) end

local ALAN = { "Life", "EnergyShield", "Mana", "Ward", "TotalEHP", "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist", "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt",
  "SpiritUnreserved", "TotalDPS", "CritChance", "Speed", "EffectiveMovementSpeedMod", "ManaCost", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken" }
local function ozet(o)
  local s = { dps = dps(o) }
  for _, k in ipairs(ALAN) do s[k] = say(o[k]) end
  return s
end

local function yenile()
  build.buildFlag = true
  runCallback("OnFrame")
  f = build.calcsTab:GetMiscCalculator()
  B = f({}, false)
end
local kesildi = false   -- süre yetmeyip bir aramayı yarım bıraktı mı; rapor bunu oyuncuya söyler
local function sureVar(pay) if saat() < bitis - (pay or 0) then return true end kesildi = true return false end

-- ---------------------------------------------------------------- ana yetenek
local function yetenekler()
  local l = {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled ~= false and g.source ~= "Thorns" and g.source ~= "Default Attack" then
      for j, a in ipairs(g.displaySkillList or {}) do
        l[#l + 1] = { grup = i, sira = j, ad = a.activeEffect.grantedEffect.name, tas = #g.gemList, esyadan = g.source ~= nil }
      end
    end
  end
  return l
end
local function sec(ad)
  local en
  for _, y in ipairs(yetenekler()) do if y.ad == ad and (not en or y.tas > en.tas) then en = y end end
  if not en then return false end
  build.mainSocketGroup = en.grup
  build.skillsTab.socketGroupList[en.grup].mainActiveSkill = en.sira
  yenile()
  return true
end

-- Bir taşın birden çok vuruşu olabilir: Despair'in kendisi vurmaz ama Doedre's Undoing ile Dark Consequences, Imminent Doom ile Doom Blast vurur
local function anaGrup() return build.skillsTab.socketGroupList[build.mainSocketGroup] end
local function kalici() local s = build.calcsTab.mainEnv.player.mainSkill return not B.Minion and s.skillTypes and s.skillTypes[SkillType.Persistent] or false end
local function vuranSec()
  local g, en = anaGrup(), nil
  if not g or #(g.displaySkillList or {}) < 2 then return end
  local eski = g.mainActiveSkill
  for j = 1, #g.displaySkillList do
    g.mainActiveSkill = j
    yenile()
    if dps(B) > (en and en.d or 0) and not kalici() then en = { j = j, d = dps(B) } end
  end
  g.mainActiveSkill = en and en.j or eski
  yenile()
end
-- Aynı taştan çıkan, hasara katılmayan öbür vuruşlar
local function oburVuruslar()
  local g, l = anaGrup(), {}
  if not g or #(g.displaySkillList or {}) < 2 then return l end
  local eski = g.mainActiveSkill or 1
  for j, a in ipairs(g.displaySkillList) do
    if j ~= eski then
      g.mainActiveSkill = j
      local ok, o = pcall(f, {}, false)
      if ok and dps(o) > 0.05 * dps(B) then l[#l + 1] = { ad = a.activeEffect.grantedEffect.name, dps = dps(o) } end
    end
  end
  g.mainActiveSkill = eski
  return l
end
-- Bu destek taşı kendi vuruşunu getiriyor mu? Öyleyse seçili vuruşun sayısında görünmese de sökülmez
local function vurusGetirir(g, x)
  if #(g.displaySkillList or {}) < 2 then return false end
  local once = #g.displaySkillList
  x.enabled = false build.skillsTab:ProcessSocketGroup(g) yenile()
  local az = #(g.displaySkillList or {}) < once
  x.enabled = true build.skillsTab:ProcessSocketGroup(g) yenile()
  return az
end

-- ---------------------------------------------------------------- destek taşları
local function tasYap(gd, eski)
  return { level = gd.naturalMaxLevel or 1, quality = 0, count = 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, gemId = gd.id, nameSpec = gd.name, skillId = gd.grantedEffectId, gemData = gd, corrupted = false, corruptLevel = 0 }
end
local function aile(gd)
  local t = {}
  for _, a in ipairs(gd.grantedEffect.gemFamily or {}) do t[a] = true end
  if gd.gemFamily then t[gd.gemFamily] = true end
  t[gd.name:gsub(" [IV]+$", "")] = true
  return t
end
-- Dondurma, tutuşturma, şok gibi etkilere bağlı bir şey var mı? Varsa onları kapatan taş (Elemental Focus) önerilmez.
local ETKI = { "conditionEnemyChilled", "conditionEnemyFrozen", "conditionEnemyShocked", "conditionEnemyIgnited", "conditionEnemyElectrocuted" }
local function etkiyeBagli()
  for _, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled ~= false and g.source ~= "Default Attack" then
      for _, x in ipairs(g.gemList) do
        local ge = x.enabled ~= false and x.gemData and x.gemData.grantedEffect
        local a = ge and ge.description or ""
        if ge and not ge.name:find("^Elemental Focus") and (a:find("Fr[eo]ez") or a:find("Frozen") or a:find("Shock") or a:find("Ignit") or a:find("Chill") or a:find("Electrocut") or a:find("Shatter")) then return true end
      end
    end
  end
  local c, eski, var = build.configTab, {}, false
  for _, k in ipairs(ETKI) do if c.input[k] then eski[k] = c.input[k] c.input[k] = nil var = true end end
  if not var then return false end
  local once = dps(B)
  c:BuildModList() yenile()
  local kapali = dps(B)
  for k, v in pairs(eski) do c.input[k] = v end
  c:BuildModList() yenile()
  return kapali < once * 0.995
end
local function ailesi(ad) return (ad:gsub(" [IV]+$", "")) end
-- Yetenek zaten kanatıyor/zehirliyor/tutuşturuyor ama motor bunu saymıyorsa (ör. Perforate'in son vuruşu) o etkiyi ekleyen taşın kazancı sahtedir
local ETKI_TAS = { Bleed = "Bleed", ["Deep Cuts"] = "Bleed", Poison = "Poison", ["Deadly Poison"] = "Poison", Ignite = "Ignit", ["Searing Flame"] = "Ignit" }
local ETKI_DPS = { Bleed = "BleedDPS", Poison = "PoisonDPS", Ignit = "IgniteDPS" }
local function korlenen(ad)
  local e = ETKI_TAS[ailesi(ad)]
  if not e or (say(B[ETKI_DPS[e]]) or 0) > 0 then return false end
  local ms = build.calcsTab.mainEnv.player.mainSkill.activeEffect.grantedEffect
  return ((ms.description or ""):find(e)) ~= nil
end
-- Motorun saymadığı etki: "Bleed", "Poison", "Ignit" ya da nil. Karakter o etkiyi güçlendiren taş taşıyorsa asıl hasarı odur.
local function gorunmeyenEtki()
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
  for _, x in ipairs(g and g.gemList or {}) do if x.gemData and x.enabled ~= false and korlenen(x.gemData.name) then return ETKI_TAS[ailesi(x.gemData.name)] end end
end
local function kaybi(x) x.enabled = false local o = f({}, false) x.enabled = true return deger(B, o) end
local function denetle(g, hedef, gd)
  local var, cikan = {}, g.gemList[hedef]
  for i, x in ipairs(g.gemList) do if i ~= hedef and x.gemData then for a in pairs(aile(x.gemData)) do var[a] = true end end end
  for a in pairs(aile(gd)) do if var[a] then return end end
  g.gemList[hedef] = tasYap(gd)
  local ok, o = pcall(f, {}, false)
  g.gemList[hedef] = cikan
  if ok and not bozar(o, B) then return deger(o, B), o end
end
-- Oynanışı değiştiren taş ana listeye girmez, oyuncunun tercihine bırakılır (25.12, Aybars: alan küçülten taş tercihe bağlı olmalı)
local TERCIH = { ["Concentrated Area"] = true }
local function tara(g, hedef, i0, bagli, tercih, yalniz)
  local l = {}
  for _, gd in pairs(data.gems) do
    local ge = gd.grantedEffect
    if ge and ge.support and not (gd.tags and gd.tags.lineage) and not ge.unsupported and not ge.fromItem and gd.name and i0.destekler[ailesi(gd.name)] and (TERCIH[ailesi(gd.name)] or false) == (tercih or false) and not (bagli and gd.name:find("^Elemental Focus")) and not korlenen(gd.name) then
      local uyar = false
      for _, s in ipairs(g.displaySkillList or {}) do if calcLib.canGrantedEffectSupportActiveSkill(ge, s) then uyar = true break end end
      -- yalniz: hedefteki taşla aynı aileden olanlar
      if uyar and yalniz then uyar = false for a in pairs(aile(gd)) do if yalniz[a] then uyar = true end end end
      if uyar and sureVar(1) then
        local d, o = denetle(g, hedef, gd)
        if d and d > 0 then l[#l + 1] = { gd = gd, d = d, o = o } end
      end
    end
  end
  table.sort(l, function(a, b) if a.d ~= b.d then return a.d > b.d end return a.gd.name < b.gd.name end)
  return l
end
local sokulen = {}   -- ana listede söktürülen taş, tercihlerde geri önerilmez
local function destek(adimlar, i0)
  if dpsYok or gorunmeyenEtki() then return end
  local bagli = etkiyeBagli()
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
  if not g or g.source then return end
  for tur = 1, 4 do
    if not sureVar(4) then return end
    local yerler, dolu = {}, 0
    for i, x in ipairs(g.gemList) do
      if x.gemData and x.gemData.grantedEffect and x.gemData.grantedEffect.support then
        dolu = dolu + 1
        if not x.usta and not (x.gemData.tags and x.gemData.tags.lineage) and not vurusGetirir(g, x) then
          local k = kaybi(x)
          -- Hasar sayısına girmeyen taşın başka işi vardır; onu ana listede söktürme (bkz. O.son, secenek)
          if k >= 0.002 or i0.destekler[ailesi(x.gemData.name)] and not korlenen(x.gemData.name) then yerler[#yerler + 1] = { i = i, x = x, k = k } end
        end
      end
    end
    if dolu < 5 then yerler = { { i = #g.gemList + 1, k = 0 } } end
    if #yerler == 0 then return end
    table.sort(yerler, function(a, b) return a.k < b.k end)
    local l = tara(g, yerler[1].i, i0, bagli)
    local en
    for n, a in ipairs(l) do
      if not en or a.d > en.d then en = { gd = a.gd, d = a.d, y = yerler[1] } end
      -- Umut veren taşı öbür yuvalarda da dene: birlikte daha iyi çalışan taşı sökmeyelim
      if n <= 5 then for m = 2, #yerler do
        local d = sureVar(3) and denetle(g, yerler[m].i, a.gd)
        if d and d > en.d then en = { gd = a.gd, d = d, y = yerler[m] } end
      end end
    end
    -- Aynı aileden taş (Heavy Projectiles / Ballistics) öteki takılıyken aday olamaz: onu ancak kendi yuvasında denemek gösterir
    for m = 2, #yerler do
      local a = tara(g, yerler[m].i, i0, bagli, false, aile(yerler[m].x.gemData))[1]
      if a and (not en or a.d > en.d) then en = { gd = a.gd, d = a.d, y = yerler[m] } end
    end
    if not en or en.d < 0.04 then return end
    local once, eskiB, hedef, cikan = ozet(B), B, en.y.i, en.y.x
    local yeni = tasYap(en.gd) yeni.usta = true
    g.gemList[hedef] = yeni
    build.skillsTab:ProcessSocketGroup(g)
    yenile()
    if deger(B, eskiB) < 0.03 or bozar(B, eskiB) then
      g.gemList[hedef] = cikan build.skillsTab:ProcessSocketGroup(g) yenile() return
    end
    if cikan then sokulen[ailesi(cikan.nameSpec)] = true end
    adimlar[#adimlar + 1] = { tur = "destek", yeni = en.gd.name, eski = cikan and cikan.nameSpec or nil, once = once, sonra = ozet(B) }
  end
end
-- Hasar sayısında görünmeyen ama bir işi olan taşların yerine ne gelse ne kazandırırdı? Uygulanmaz, sonuca katılmaz.
local function secenekler(i0)
  local g, l = build.skillsTab.socketGroupList[build.mainSocketGroup], {}
  if dpsYok or not g or g.source or gorunmeyenEtki() then return l end
  local bagli = etkiyeBagli()
  for i, x in ipairs(g.gemList) do
    if x.gemData and x.gemData.grantedEffect.support and not x.usta and not (x.gemData.tags and x.gemData.tags.lineage) and sureVar(2) and kaybi(x) < 0.002 and not vurusGetirir(g, x) then
      local a
      for _, y in ipairs(tara(g, i, i0, bagli)) do if not sokulen[ailesi(y.gd.name)] then a = y break end end
      if a and dps(a.o) / math.max(1, dps(B)) > 1.08 then l[#l + 1] = { eski = x.nameSpec, yeni = a.gd.name, oran = dps(a.o) / math.max(1, dps(B)) } end
    end
  end
  table.sort(l, function(a, b) return a.oran > b.oran end)
  -- Aynı taşı iki kez önerme
  local r, var = {}, {}
  -- Alan küçülten taş: hangi yuvada en çok kazandırıyorsa
  local en
  for i, x in ipairs(g.gemList) do
    if x.gemData and x.gemData.grantedEffect.support and not TERCIH[ailesi(x.nameSpec)] and not (x.gemData.tags and x.gemData.tags.lineage) and sureVar(2) and kaybi(x) >= 0.002 and not vurusGetirir(g, x) then
      local a = tara(g, i, i0, bagli, true)[1]
      local o = a and dps(a.o) / math.max(1, dps(B)) or 0
      if o > 1.04 and (not en or o > en.oran) then en = { eski = x.nameSpec, yeni = a.gd.name, oran = o, tercih = true } end
    end
  end
  if en then r[1] = en var[ailesi(en.yeni)] = true end
  for _, a in ipairs(l) do if not var[ailesi(a.yeni)] and #r < (en and 3 or 2) then var[ailesi(a.yeni)] = true r[#r + 1] = a end end
  return r
end

-- ---------------------------------------------------------------- ana taş: kalite ve seviye
local function anaTas(adimlar, alan, v, tur)
  if dpsYok then return end
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
  if not g or g.source then return end
  local ms = build.calcsTab.mainEnv.player.mainSkill.activeEffect.srcInstance
  local x
  for _, y in ipairs(g.gemList) do if y == ms or (ms and y.skillId == ms.skillId and y.gemData and not y.gemData.grantedEffect.support) then x = y end end
  if not x or (x[alan] or 0) >= v then return end
  if tur == "tasKes" and x[alan] >= 17 or tur == "tasSeviye" and x[alan] < 18 then return end
  local eski, once, eB = x[alan], ozet(B), B
  x[alan] = v
  if tur == "tasKes" then
    local L = x.gemData.grantedEffect.levels
    while v > eski and L[v] and (L[v].levelRequirement or 0) > build.characterLevel do v = v - 1 end
    if v <= eski then return end
    x[alan] = v
  end
  build.skillsTab:ProcessSocketGroup(g) yenile()
  if deger(B, eB) < 0.005 or (tur ~= "tasSeviye" and bozar(B, eB)) then x[alan] = eski build.skillsTab:ProcessSocketGroup(g) yenile() return end
  adimlar[#adimlar + 1] = { tur = tur, yeni = x.nameSpec, eskiDeger = eski, yeniDeger = v, once = once, sonra = ozet(B) }
end

-- ---------------------------------------------------------------- ağaç
-- "Son 8 saniyede şunu yaptıysan" gibi her zaman geçerli olmayan düğümler önerilmez
-- Mesafe şartı (2 metre içinde, yakın menzil) motorda hep sağlanmış sayılıyor, oyunda sağlanmaz
local function mesafeli(t) return t:find("within %d") or t:find("urther than") or t:find("[Cc]lose [Rr]ange") or t:find("%d+m or") end
-- ---------------------------------------------------------------- yan yetenekler
-- 25.12'de on karakterde ölçüldü: yan gruplara yeni destek taşı gerçek kazanç vermiyor; Mark'lar, Into the Breach, Virtuous Barrier ve
-- yük ya da öfke isteyenler motorda hep açık sayıldığı için sahte kazanç gösteriyor. Listeler bu yüzden elle seçilmiş, şartsız olanlar.
local RUH_TAS = { ["Elemental Conflux"] = true, Archmage = true }
local LANET = { ["Elemental Weakness"] = true, Vulnerability = true, Despair = true, Enfeeble = true }
-- Yan taş nitelik payını yerse sonradan daha kazançlı silah ya da takı sığmaz: şu anki en yüksek şartı yükselten seviye istenmez
local function sartArtti(o) for _, n in ipairs(GEREK) do if (o["Req" .. n] or 0) > (B["Req" .. n] or 0) then return true end end return false end
local function yanGruplar()
  local l = {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do if i ~= build.mainSocketGroup and g.enabled ~= false and not g.source then l[#l + 1] = g end end
  return l
end
-- Karakterin seviyesinin yettiği en yüksek taş seviyesi (19'dan yukarısı ucuz değil)
local function tasSeviyesi(gd, ust)
  local v, L = ust or 19, gd.grantedEffect.levels
  while v > 1 and (not L[v] or (L[v].levelRequirement or 0) > build.characterLevel) do v = v - 1 end
  return v
end
-- Düşük kalmış yan taşların seviyesi ve kalitesi: hepsi tek iş
local function yanTas(adimlar)
  local once, eB, l, geri = ozet(B), B, {}, {}
  for _, g in ipairs(yanGruplar()) do
    for _, x in ipairs(g.gemList) do
      local ge = x.gemData and x.gemData.grantedEffect
      -- Kapatınca hiçbir sayı değişmiyorsa seviyesi de bir şey değiştirmez: tek ölçümle ele
      local etkili = false
      if ge and not ge.support and x.enabled ~= false and not x.corrupted and (x.level < 17 or (x.quality or 0) < 20) and sureVar(3) then
        x.enabled = false
        local ok, o = pcall(f, {}, false)
        x.enabled = true
        etkili = ok and (math.abs(dps(o) - dps(B)) > 0.002 * math.max(1, dps(B)) or math.abs(sav(o) - sav(B)) > 0.002)
      end
      if etkili then
        local es, ek = x.level, x.quality or 0
        local s, en = es < 17 and math.max(es, tasSeviyesi(x.gemData)) or es, nil
        -- Taşın nitelik şartı ancak grup yeniden işlenince değişir; işlemeden denemek yetmeyen seviyeyi "olur" gösterir
        local function dene(v, k)
          x.level, x.quality = v, k build.skillsTab:ProcessSocketGroup(g)
          local ok, o = pcall(f, {}, false)
          return ok and not bozar(o, B) and not sartArtti(o) and deger(o, B) or nil
        end
        for v = s, es, -1 do
          local k = math.max(ek, 20)
          local d = (v > es or k > ek) and sureVar(3) and dene(v, k)
          if d then if d >= 0.004 then en = { s = v, k = k } end break end
        end
        -- Kazanç yalnız birinden geliyorsa ötekini boşuna isteme
        if en and en.s > es and en.k > ek then
          local d, a, b = dene(en.s, en.k) or 0, dene(en.s, ek) or 0, dene(es, en.k) or 0
          if d - b < 0.002 then en.s = es elseif d - a < 0.002 then en.k = ek end
        end
        x.level, x.quality = es, ek build.skillsTab:ProcessSocketGroup(g)
        if en then
          local bB = B
          x.level, x.quality = en.s, en.k build.skillsTab:ProcessSocketGroup(g) yenile()
          if deger(B, bB) < 0.003 or bozar(B, bB) then x.level, x.quality = es, ek build.skillsTab:ProcessSocketGroup(g) yenile()
          else
            geri[#geri + 1] = { x = x, g = g, s = es, k = ek }
            l[#l + 1] = { ad = x.nameSpec, seviye = en.s > es and en.s or nil, eskiSeviye = es, kalite = en.k > ek and en.k or nil }
          end
        end
      end
    end
  end
  if #l == 0 then return end
  if deger(B, eB) < 0.01 then for _, y in ipairs(geri) do y.x.level, y.x.quality = y.s, y.k build.skillsTab:ProcessSocketGroup(y.g) end yenile() return end
  adimlar[#adimlar + 1] = { tur = "yanTas", taslar = l, once = once, sonra = ozet(B) }
end
-- Yeni bir yan taşı geçici grupla dener. Nitelik yetmiyorsa daha düşük seviyesi denenir.
local function grupla(gd, seviye)
  local x = tasYap(gd) x.level = seviye
  return { label = "", enabled = true, gemList = { x }, mainActiveSkill = 1, mainActiveSkillCalcs = 1, includeInFullDPS = false, groupCount = 1 }
end
local function ekleDene(gd)
  local L, ust, yedekO, yedekV = build.skillsTab.socketGroupList, tasSeviyesi(gd), nil, nil
  for _, v in ipairs({ ust, 16, 13, 10, 7 }) do
    if v <= ust and sureVar(1) then
      local g = grupla(gd, v)
      L[#L + 1] = g
      local ok, o = pcall(function() build.skillsTab:ProcessSocketGroup(g) return f({}, false) end)
      L[#L] = nil
      if ok and not bozar(o, B) then
        if not sartArtti(o) then return o, v end
        yedekO, yedekV = o, v   -- hepsi şartı yükseltiyorsa en düşük seviyelisi kalır
      end
    end
  end
  return yedekO, yedekV
end
local function takili(ad) for _, g in ipairs(build.skillsTab.socketGroupList) do if g.enabled ~= false then for _, x in ipairs(g.gemList) do if x.gemData and x.gemData.name == ad then return true end end end end return false end
-- Boştaki Ruh'a sığan, şartsız güçlendirme
local function ruhTas(adimlar)
  local bos = say(B.SpiritUnreserved) or 0
  if dpsYok or bos < 30 or #yanGruplar() >= 8 then return end
  local en
  for _, gd in pairs(data.gems) do
    if RUH_TAS[gd.name] and not takili(gd.name) then
      local o, v = ekleDene(gd)
      local d = o and (say(o.SpiritUnreserved) or -1) >= 0 and deger(o, B) or 0
      if d > 0.04 and (not en or d > en.d) then en = { gd = gd, v = v, d = d, ruh = bos - o.SpiritUnreserved } end
    end
  end
  if not en then return end
  local L, once, eB = build.skillsTab.socketGroupList, ozet(B), B
  L[#L + 1] = grupla(en.gd, en.v) build.skillsTab:ProcessSocketGroup(L[#L]) yenile()
  if deger(B, eB) < 0.03 or bozar(B, eB) then L[#L] = nil yenile() return end
  adimlar[#adimlar + 1] = { tur = "ruhTas", yeni = en.gd.name, seviye = en.v, ruh = en.ruh, bos = bos, once = once, sonra = ozet(B) }
end
-- Lanet elle atılır, o yüzden sonuca katılmaz: "Tercihine bağlı" bölümüne gider
local function lanetler()
  local yer, var
  for _, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled ~= false then for i, x in ipairs(g.gemList) do
      if x.gemData and x.gemData.tags and x.gemData.tags.curse and not x.gemData.grantedEffect.support and x.enabled ~= false then
        if g.source or var or g == anaGrup() then return {} end   -- lanetle vuran yetenek ya da eşyadan gelen ya da birden çok lanet: karışma
        yer, var = { g = g, i = i }, x
      end
    end end
  end
  if not var and #yanGruplar() >= 8 then return {} end
  local hasar, savunma
  for _, gd in pairs(data.gems) do
    if LANET[gd.name] and not (var and var.gemData.name == gd.name) and sureVar(1) then
      local o, v
      if var then
        v = tasSeviyesi(gd, math.max(var.level, 1))
        local t = tasYap(gd) t.level = v
        yer.g.gemList[yer.i] = t
        local ok, x = pcall(function() build.skillsTab:ProcessSocketGroup(yer.g) return f({}, false) end)
        yer.g.gemList[yer.i] = var build.skillsTab:ProcessSocketGroup(yer.g)
        o = ok and not bozar(x, B) and x or nil
      else o, v = ekleDene(gd) end
      if o then
        local h, s = not dpsYok and dps(B) > 0 and dps(o) / dps(B) or 1, (say(o.TotalEHP) or 1) / math.max(1, say(B.TotalEHP) or 1)
        if h > 1.08 and (not hasar or h > hasar.oran) then hasar = { tur = "lanet", yeni = gd.name, seviye = v, eski = var and var.nameSpec or nil, oran = h } end
        if not var and (dpsYok or agirlik > 1) and s > 1.1 then savunma = { tur = "lanet", yeni = gd.name, seviye = v, dayanim = s } end
      end
    end
  end
  yenile()
  return { hasar or savunma }
end

local function sartliDugum(n) local t = table.concat(n.sd or {}, " ") return mesafeli(t) or t:find("Flask") or t:find("ecently") or t:find("in the past") or t:find("if you") or t:find("If you") or t:find("during ") end
local function satirlar(n) local t = {} for _, s in ipairs(n.sd or {}) do t[#t + 1] = s end return t end
local function bosPuan()
  local kul, _, _, _, w1, w2, w3 = build.spec:CountAllocNodes()
  return math.max(0, build.characterLevel - 1 + 24 + (say(B.ExtraPoints) or 0) - (kul - (w1 + w2 + w3 - math.max(w1, w2, w3))))
end
-- Sökülebilecek dallar: kaybı az olan önce. Hasar hesaplanamıyorsa hiçbir düğüm söktürülmez, sökülen hasar düğümü olabilir.
local function sokulebilir(gorunur)
  local sok = {}
  for _, n in pairs(dpsYok and {} or build.spec.allocNodes) do
    if (n.type == "Normal" or n.type == "Notable") and not n.ascendancyName and (n.allocMode or 0) == 0 and not n.isFreeAllocate and #n.depends <= 5 and sureVar(4) then
      local t, uygun = {}, true
      for _, d in ipairs(n.depends) do t[d] = true if d.type == "Socket" or d.type == "Keystone" or d.ascendancyName or (d.allocMode or 0) ~= 0 then uygun = false end end
      if uygun then for _, d in ipairs(n.depends) do if not gorunur(d) then uygun = false break end end end
      if uygun then
        local o = f({ removeNodes = t }, false)
        if not bozar(o, B) then sok[#sok + 1] = { n = n, t = t, adet = #n.depends, kayip = deger(B, o) } end
      end
    end
  end
  table.sort(sok, function(a, b) local x, z = a.kayip / a.adet, b.kayip / b.adet if x ~= z then return x < z end return a.n.id < b.n.id end)
  return sok
end
-- Sökülen dal, yeni yolun geçtiği yerse olmaz
local function cakisir(al, sok) for p in pairs(al) do for _, k in ipairs(p.linked) do if sok[k] then return true end end end return false end
local function agac(adimlar)
  local spec = build.spec
  -- Motorun etkisini göremediği düğüm (Rage, hazır duruş, can yenilenmesi...) boş sayılmaz, söktürülmez
  local gorulen = {}
  local function gorunur(d)
    if d.isAttribute then return true end
    if gorulen[d.id] == nil then
      local o = f({ removeNodes = { [d] = true } }, false)
      gorulen[d.id] = math.abs(dps(o) - dps(B)) > 1e-4 * math.max(1, dps(B)) or math.abs(sav(o) - sav(B)) > 1e-5 or math.abs(acik(o) - acik(B)) > 0
    end
    return gorulen[d.id]
  end
  local degisim = 0
  for tur = 1, 10 do
    if not sureVar(5) then return end
    local bos = bosPuan()
    -- Alınabilecek düğümler
    local al = {}
    for _, n in pairs(spec.nodes) do
      if n.type == "Notable" and not n.alloc and not n.ascendancyName and n.path and n.pathDist and n.pathDist <= math.max(5, math.min(8, bos)) and n.modKey ~= "" and not sartliDugum(n) and sureVar(3) then
        local t, uygun = {}, true
        for _, p in ipairs(n.path) do if not p.alloc then t[p] = true end if p.ascendancyName then uygun = false end end
        if uygun then
          local o = f({ addNodes = t }, false)
          local d = deger(o, B)
          if d > 0.01 and not bozar(o, B) then al[#al + 1] = { n = n, t = t, adet = n.pathDist, kazanc = d } end
        end
      end
    end
    table.sort(al, function(a, b) local x, z = a.kazanc / a.adet, b.kazanc / b.adet if x ~= z then return x > z end return a.n.id < b.n.id end)
    local en
    -- Önce boştaki puan: puan başına en çok kazandıran
    for _, a in ipairs(al) do if a.adet <= bos and a.kazanc > 0.012 then en = { a = a, net = a.kazanc } break end end
    -- Sonra zayıf düğümü iyisiyle değiştirme
    if not en and degisim < 3 then
      degisim = degisim + 1
      local sok = sokulebilir(gorunur)
      for k = 1, math.min(15, #al) do
        local a = al[k]
        local lazim = a.adet - bos
        for _, x in ipairs(sok) do
          if x.adet >= lazim and x.adet <= lazim + 2 then
            local net = a.kazanc - x.kayip
            if net > 0.03 and (not en or net > en.net) and not cakisir(a.t, x.t) then en = { a = a, s = x, net = net } end
          end
        end
      end
    end
    if not en then return end
    local geri, once, eB = spec:CreateUndoState(), ozet(B), B
    local cikan = {}
    if en.s then for d in pairs(en.s.t) do cikan[#cikan + 1] = d.dn end table.sort(cikan) spec:DeallocNode(en.s.n) end
    spec:AllocNode(en.a.n)
    yenile()
    if not en.a.n.alloc or deger(B, eB) < (en.s and 0.025 or 0.01) or bozar(B, eB) then spec:RestoreUndoState(geri) yenile() return end
    adimlar[#adimlar + 1] = { tur = "agac", yeni = en.a.n.dn, satirlar = satirlar(en.a.n), puan = en.a.adet, cikan = #cikan > 0 and cikan or nil, once = once, sonra = ozet(B) }
  end
end

-- ---------------------------------------------------------------- eşya
-- İlk ikisi hazirla() içinde etkin silah setinin yuvalarıyla değişir
local YUVA = { "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Belt" }
local function esya(yuva) local s = build.itemsTab.slots[yuva] return s and s.selItemId and build.itemsTab.items[s.selItemId] end
local function tak(yuva, it)
  build.itemsTab:AddItem(it, true)
  build.itemsTab.slots[yuva]:SetSelItemId(it.id)
  build.itemsTab:PopulateSlots()
end
local function kopya(it) return new("Item"):Item(it:BuildRaw()) end

local function rune(adimlar)
  -- Kalite: hepsi tek iş
  local once, eB, yer, geri = ozet(B), B, {}, {}
  for _, y in ipairs(YUVA) do
    local it = esya(y)
    if it and not it.corrupted and not it.sanctified and not it.mirrored and it.base and (it.base.weapon or it.base.armour) and (it.quality or 0) < 20 then
      local k = kopya(it) k.quality = 20 k:BuildAndParseRaw()
      geri[#geri + 1] = { y, it.id } yer[#yer + 1] = y tak(y, k)
    end
  end
  if #yer > 0 then
    yenile()
    if deger(B, eB) < 0.003 then for _, g in ipairs(geri) do build.itemsTab.slots[g[1]]:SetSelItemId(g[2]) end yenile()
    else adimlar[#adimlar + 1] = { tur = "kalite", yuvalar = yer, once = once, sonra = ozet(B) } end
  end
  -- Boş soketler
  for _, y in ipairs(YUVA) do
    local it = esya(y)
    if it and it.base and (it.itemSocketCount or 0) > 0 and sureVar(3) then
      local bosluk = {}
      for i = 1, it.itemSocketCount do if not it.runes[i] or it.runes[i] == "None" then bosluk[#bosluk + 1] = i end end
      if #bosluk > 0 then
        local bt, st = it:GetSocketedAugmentTypes()
        local en, enD, enIt
        for ad, r in pairs(data.itemMods.Runes) do
          local m = r[bt] or r[st]
          if m and m.type == "Rune" and (ad:match("^Greater %a+ Rune$") or ad:match("^%a+ Rune$")) and (m.levelReq or 0) <= build.characterLevel then
            local k = kopya(it)
            for _, i in ipairs(bosluk) do k.runes[i] = ad end
            k:UpdateRunes() k:BuildAndParseRaw()
            local o = f({ repSlotName = y, repItem = k }, false)
            local d = deger(o, B)
            if not bozar(o, B) and d > (enD or 0.003) then en, enD, enIt = ad, d, k end
          end
        end
        if en then
          local o0 = ozet(B) tak(y, enIt) yenile()
          adimlar[#adimlar + 1] = { tur = "run", yuva = y, yeni = en, adet = #bosluk, once = o0, sonra = ozet(B) }
        end
      end
    end
  end
end

-- Dolu soketteki rünü daha işe yarayanla değiştir (asıl amaç: eksik direnci parça almadan kapatmak)
local function runDegis(adimlar)
  for tur = 1, 2 do
    if acik(B) <= 0 then return end
    local en
    for _, y in ipairs(YUVA) do
      local it = esya(y)
      if it and it.base and it.base.armour and it.rarity ~= "UNIQUE" and (it.itemSocketCount or 0) > 0 then
        local bt, st = it:GetSocketedAugmentTypes()
        local gordum = {}
        for i = 1, it.itemSocketCount do
          local eski = it.runes[i]
          if eski and eski ~= "None" and not gordum[eski] then
            gordum[eski] = true
            for _, ad in ipairs({ "Desert", "Glacial", "Storm" }) do
              for _, on in ipairs({ "Greater ", "" }) do
                local yeni = on .. ad .. " Rune"
                local r = data.itemMods.Runes[yeni]
                local m = r and (r[bt] or r[st])
                if m and yeni ~= eski and (m.levelReq or 0) <= build.characterLevel and sureVar(3) then
                  local k = kopya(it) k.runes[i] = yeni k:UpdateRunes() k:BuildAndParseRaw()
                  local o = f({ repSlotName = y, repItem = k }, false)
                  local d = deger(o, B)
                  if acik(o) < acik(B) and not bozar(o, B) and d > 0.03 and (not en or d > en.d) then en = { y = y, k = k, d = d, yeni = yeni, eski = eski } end
                  break
                end
              end
            end
          end
        end
      end
    end
    if not en then return end
    local once = ozet(B) tak(en.y, en.k) yenile()
    adimlar[#adimlar + 1] = { tur = "runDegis", yuva = en.y, yeni = en.yeni, eski = en.eski, once = once, sonra = ozet(B) }
  end
end

-- Her zaman geçerli olmayan (iksir içince, son 4 saniyede...) modlar önerilmez
local function sartli(l) for _, s in ipairs(l) do if s:find("Flask") or s:find("during ") or s:find("while ") or s:find("ecently") or s:find("if you") or s:find("in the past") or s:find("when ") then return true end end return false end
local function kalip(m) local t = {} for i, s in ipairs(m) do t[i] = s:gsub("%(%-?[%d.]+%-+[%d.]+%)", "#"):gsub("[%d.]+", "#") end return m.type .. "|" .. m.group .. "|" .. table.concat(t, "\n") end
-- Pazarda bulunabilecek kademe: karakterin takabildiği merdivenin ortasının bir üstü, o kademenin en düşük değeri
local function aileler(it, lv, oran)
  local t = {}
  for kim, m in pairs(it.affixes or {}) do
    if (m.type == "Prefix" or m.type == "Suffix") and not sartli(m) and m.level * 0.8 <= lv and it:GetModSpawnWeight(m) > 0 then
      local k = kalip(m)
      t[k] = t[k] or {} t[k][#t[k] + 1] = { kim = kim, m = m }
    end
  end
  local l = {}
  for k, a in pairs(t) do
    table.sort(a, function(x, y) return x.m.level < y.m.level end)
    local sira = math.max(1, math.ceil(#a * (oran or (#a <= 5 and 0.5 or 0.55))))
    local x = a[sira]
    local s = {}
    local ar = itemLib.getModLineRanges(x.m, 0)
    for i, line in ipairs(x.m) do s[i] = itemLib.applyRange(line, ar[i]) end
    l[#l + 1] = { kim = x.kim, tip = x.m.type, grup = x.m.group, satir = s, kademe = sira, n = #a, anahtar = k }
  end
  table.sort(l, function(x, y) return x.anahtar < y.anahtar end)
  return l
end
local function yap(taban, ic, modlar, soket, runler, buyu)
  local s = { "Rarity: RARE", "Usta", taban, "Item Level: 82" }
  if soket and soket > 0 then s[#s + 1] = "Sockets:" .. (" S"):rep(soket) for i = 1, soket do if runler[i] and runler[i] ~= "None" then s[#s + 1] = "Rune: " .. runler[i] end end end
  s[#s + 1] = "Quality: 20"
  s[#s + 1] = "Implicits: " .. #ic
  for _, x in ipairs(ic) do s[#s + 1] = x end
  for _, m in ipairs(modlar) do for _, x in ipairs(m.satir) do s[#s + 1] = x end end
  local it = new("Item"):Item(table.concat(s, "\n"))
  if soket and soket > 0 and it.UpdateRunes then it:UpdateRunes() it:BuildAndParseRaw() end
  -- Kolyedeki büyü yeni kolyeye yeniden yapılır diye sayılır; yoksa her kolye değişimi haksız yere kötü görünür
  if buyu and #buyu > 0 then for i, l in ipairs(buyu) do it.enchantModLines[i] = { enchant = true, line = l } end it:BuildAndParseRaw() end
  return it
end
local function adayYap(y, oran)
  local it = esya(y)
  if not it or it.rarity == "UNIQUE" or it.rarity == "RELIC" or not it.base or it.type == "Quiver" and not it.affixes then return end
  local ic = {}
  for _, l in ipairs(it.implicitModLines or {}) do if not l.enchant and not l.rune then ic[#ic + 1] = itemLib.applyRange and l.range and itemLib.applyRange(l.line, l.range) or l.line end end
  local sk, rn = it.itemSocketCount or 0, it.runes or {}
  if it.corrupted then sk = math.min(sk, (it.base.socketLimit or 2)) end
  local lv, taban = build.characterLevel, it.baseName
  local bosIt = yap(taban, ic, {}, sk, rn)
  if not bosIt.base then return end
  local buyu = {}
  for _, l in ipairs(it.enchantModLines or {}) do if l.line:find("^Allocates ") then buyu[#buyu + 1] = l.line end end
  local L = aileler(bosIt, lv, oran)
  local secili, kul, grup = {}, { Prefix = 0, Suffix = 0 }, {}
  -- Yürüme hızı ve Ruh gibi, hasar/savunma sayısında görünmeyen ama vazgeçilmeyecek modlar korunur
  local metin = {}
  for _, l in ipairs(it.explicitModLines) do metin[#metin + 1] = l.line end
  metin = table.concat(metin, "\n")
  for _, a in ipairs(L) do
    if (a.grup == "MovementVelocity" and y == "Boots") or (a.satir[1]:find(" to Spirit$") and metin:find(" to Spirit")) then
      -- Çizmede en az şimdiki kadar hız aranır
      local hiz = a.grup == "MovementVelocity" and metin:match("%d+%% increased Movement Speed")
      if hiz then a.satir = { hiz } end
      if not grup[a.grup] then secili[#secili + 1] = a kul[a.tip] = kul[a.tip] + 1 grup[a.grup] = true a.zorunlu = true end
    end
  end
  local function olc(l) local x = yap(taban, ic, l, sk, rn, buyu) local ok, o = pcall(f, { repSlotName = y, repItem = x }, false) if ok then return o, x end end
  local taban0 = olc(secili)
  if not taban0 then return end
  -- Tek tek dene
  for _, a in ipairs(L) do
    if not grup[a.grup] and sureVar(2) then
      local l = { unpack(secili) } l[#l + 1] = a
      local o = olc(l)
      a.d = o and deger(o, taban0) or 0
    else a.d = 0 end
  end
  table.sort(L, function(x, z) if x.d ~= z.d then return x.d > z.d end return x.kim < z.kim end)
  local simdi, enO, enIt = taban0, taban0, nil
  local hedef = #secili + 4
  while #secili < math.min(5, hedef) and sureVar(2) do
    local en, enD, o2, i2
    local bak = 0
    for _, a in ipairs(L) do
      if bak >= 9 then break end
      if not grup[a.grup] and kul[a.tip] < 3 and a.d > 0.002 then
        bak = bak + 1
        local l = { unpack(secili) } l[#l + 1] = a
        local o, x = olc(l)
        -- Önce tavan altı direnç ve nitelik gibi eksiği kapatan mod seçilir
        local d = o and deger(o, simdi) or 0
        if o and bozar(simdi, B) then
          local function acik(z) local t = 0 for _, r in ipairs({ "FireResist", "ColdResist", "LightningResist" }) do t = t + math.max(0, math.min(75, B[r] or 0) - (z[r] or 0)) end for _, n in ipairs(GEREK) do t = t + math.max(0, (z["Req" .. n] or 0) - (z[n] or 0) - math.max(0, (B["Req" .. n] or 0) - (B[n] or 0))) end return t end
          d = d + (acik(simdi) - acik(o)) * 0.02
        end
        if d > (enD or 0.004) then en, enD, o2, i2 = a, d, o, x end
      end
    end
    if not en then break end
    secili[#secili + 1] = en kul[en.tip] = kul[en.tip] + 1 grup[en.grup] = true simdi, enIt = o2, i2
  end
  if not enIt or bozar(simdi, B) then return end
  return { yuva = y, it = enIt, d = deger(simdi, B), mod = secili, metin = metin, buyu = #buyu > 0 or nil }
end
local IYI = 0.8   -- "para kalırsa" kademesi: merdivenin beşte dördü
local function esyaAra(kat)
  local l = {}
  do
    for _, y in ipairs(YUVA) do
      if sureVar(2) then
        local a = adayYap(y, kat == "iyi" and IYI or nil)
        if a and a.d > 0.02 then l[#l + 1] = { yuva = y, kat = kat, ham = a.it:BuildRaw(), mod = a.mod, metin = a.metin, d = a.d, buyu = a.buyu } end
      end
    end
  end
  return l
end

-- ---------------------------------------------------------------- eşsiz parça
local function hepsiSayilir(it)
  for _, liste in ipairs({ it.implicitModLines or {}, it.explicitModLines or {} }) do
    for _, l in ipairs(liste) do if l.extra or l.line:find("Grants Skill") or l.line:find("Trigger") or l.line:find("ecently") or l.line:find("Flask") or mesafeli(l.line) then return false end end
  end
  return true
end
-- Yalnız motorun her satırını anladığı eşsizler: anlamadığı satır gizli bir bedel olabilir
local function essizAra(pahali)
  local yasak = {}
  for _, ad in ipairs(pahali or {}) do yasak[ad] = true end
  local l = {}
  for _, y in ipairs(YUVA) do
    local it, adaylar = esya(y), {}
    local eslesir = it and (it.rarity ~= "UNIQUE" and it.rarity ~= "RELIC" or hepsiSayilir(it))
    if eslesir then
      for _, u in pairs(main.uniqueDB.list) do
        local ay = u.base and (u.type == it.type or not y:find("^Weapon") and build.itemsTab:IsItemValidForSlot(u, y))
        if ay and sureVar(1) and not yasak[u.title] and u.title ~= it.title and (u.requirements and u.requirements.level or 0) <= build.characterLevel and not (u.raw or ""):find("[Uu]nobtainable") and not (u.raw or ""):find("No longer") and hepsiSayilir(u) then
          local k = new("Item"):Item(u.raw or u:BuildRaw())
          local ok, o = pcall(f, { repSlotName = y, repItem = k }, false)
          if ok and not bozar(o, B) then
            local d = deger(o, B)
            if d > (it.rarity == "UNIQUE" and 0.1 or 0.05) then adaylar[#adaylar + 1] = { yuva = y, kat = "essiz", ham = k:BuildRaw(), ad = u.title, taban = u.baseName, d = d } end
          end
        end
      end
    end
    table.sort(adaylar, function(a, b) return a.d > b.d end)
    for i = 1, math.min(3, #adaylar) do l[#l + 1] = adaylar[i] end
  end
  return l
end

-- ---------------------------------------------------------------- kolye büyüsü (anoint)
local function buyuAra()
  local it, l = esya("Amulet"), {}
  if not it or it.corrupted or it.sanctified or it.mirrored then return l end
  for _, n in pairs(build.spec.nodes) do
    if n.recipe and n.type == "Notable" and not n.alloc and not n.ascendancyName and n.modKey ~= "" and not sartliDugum(n) and sureVar(1) then
      local o = f({ addNodes = { [n] = true } }, false)
      local d = deger(o, B)
      if d > 0.02 and not bozar(o, B) then l[#l + 1] = { id = n.id, ad = n.dn, d = d } end
    end
  end
  table.sort(l, function(a, b) if a.d ~= b.d then return a.d > b.d end return a.id < b.id end)
  while #l > 8 do l[#l] = nil end
  return l
end
local function buyuTak(adimlar, adaylar)
  local it = esya("Amulet")
  if not it or it.corrupted or it.sanctified or it.mirrored then return end
  local eski
  for _, x in ipairs(it.enchantModLines) do eski = x.line:match("^Allocates (.+)$") or eski end
  local en
  for _, a in ipairs(adaylar) do
    local n = build.spec.nodes[a.id]
    if n and not n.alloc and sureVar(1) then
      local k = kopya(it)
      k.enchantModLines = { { enchant = true, line = "Allocates " .. n.dn } } k:BuildAndParseRaw()
      local o = f({ repSlotName = "Amulet", repItem = k }, false)
      local d = deger(o, B)
      if d > (eski and 0.05 or 0.02) and not bozar(o, B) and (not en or d > en.d) then en = { n = n, k = k, d = d } end
    end
  end
  if not en then return end
  local once, eB = ozet(B), B
  tak("Amulet", en.k) yenile()
  if deger(B, eB) < 0.015 or bozar(B, eB) then build.itemsTab.slots["Amulet"]:SetSelItemId(it.id) yenile() return end
  adimlar[#adimlar + 1] = { tur = "buyu", yeni = en.n.dn, eski = eski, satirlar = satirlar(en.n), recete = en.n.recipe, once = once, sonra = ozet(B) }
end

-- ---------------------------------------------------------------- mücevher
-- Üç iyi modlu nadir mücevher (dört tam mod aramak pazarda sonuç vermez), modların en düşük değeriyle
local function mucevherYap(taban, l)
  local s = { "Rarity: RARE", "Usta", taban, "Item Level: 82", "Implicits: 0" }
  for _, m in ipairs(l) do for _, x in ipairs(m.satir) do s[#s + 1] = x end end
  return new("Item"):Item(table.concat(s, "\n"))
end
local function mucevherAra()
  -- Hangi yuvada ölçüldüğü fark etmez: önce boş, yoksa ilk nadir mücevherin yuvası boşmuş gibi ölçülür
  local yuva
  for id, sl in pairs(build.itemsTab.sockets) do
    if build.spec.allocNodes[id] then local it = build.itemsTab.items[sl.selItemId] if not it then yuva = sl break elseif it.rarity ~= "UNIQUE" and not it.jewelRadiusLabel then yuva = yuva or sl end end
  end
  local ek
  if not yuva then
    -- Hiç yuvası yok: en yakın yuva açılmış gibi ölç
    local en
    for id, sl in pairs(build.itemsTab.sockets) do local n = build.spec.nodes[id] if n and not n.alloc and n.path and n.pathDist and not n.ascendancyName and (not en or n.pathDist < en.pathDist) then en, yuva = n, sl end end
    if not en then return {} end
    ek = { [en] = true }
  end
  local ad, l = yuva.slotName, {}
  local function olc(it) local ok, o = pcall(f, { repSlotName = ad, repItem = it, addNodes = ek }, false) if ok then return o end end
  local bosO = olc(mucevherYap("Ruby", {}))
  if not bosO then return {} end
  for _, taban in ipairs({ "Ruby", "Emerald", "Sapphire" }) do
    local bosIt, modlar = mucevherYap(taban, {}), {}
    for kim, m in pairs(bosIt.affixes or {}) do
      if (m.type == "Prefix" or m.type == "Suffix") and not sartli(m) and bosIt:GetModSpawnWeight(m) > 0 and sureVar(2) then
        local a, ar = { kim = kim, tip = m.type, grup = m.group, satir = {}, no = m.tradeHashes and next(m.tradeHashes) }, itemLib.getModLineRanges(m, 0)
        for i, line in ipairs(m) do a.satir[i] = itemLib.applyRange(line, ar[i]) end
        local o = olc(mucevherYap(taban, { a }))
        a.d = o and not bozar(o, bosO) and deger(o, bosO) or 0
        if a.d > 0.003 then modlar[#modlar + 1] = a end
      end
    end
    table.sort(modlar, function(a, b) if a.d ~= b.d then return a.d > b.d end return a.kim < b.kim end)
    local sec, kul, grup = {}, { Prefix = 0, Suffix = 0 }, {}
    for _, a in ipairs(modlar) do if #sec < 3 and kul[a.tip] < 2 and not grup[a.grup] then sec[#sec + 1] = a kul[a.tip] = kul[a.tip] + 1 grup[a.grup] = true end end
    if #sec > 0 then l[#l + 1] = { taban = taban, mod = sec, ham = mucevherYap(taban, sec):BuildRaw() } end
  end
  return l
end
local function mucevherTak(adimlar, adaylar)
  local spec, gorulen, sayi = build.spec, {}, 0
  local function gorunur(d)
    if d.isAttribute then return true end
    if gorulen[d.id] == nil then local o = f({ removeNodes = { [d] = true } }, false) gorulen[d.id] = math.abs(dps(o) - dps(B)) > 1e-4 * math.max(1, dps(B)) or math.abs(sav(o) - sav(B)) > 1e-5 end
    return gorulen[d.id]
  end
  for _, a in ipairs(adaylar) do a.it = new("Item"):Item(a.ham) end
  for tur = 1, 4 do
    if #adaylar == 0 or not sureVar(3) then return end
    local en
    -- Dolu ya da boş yuvalar
    for id, sl in pairs(build.itemsTab.sockets) do
      if spec.allocNodes[id] then
        local it = build.itemsTab.items[sl.selItemId]
        if not it or it.rarity ~= "UNIQUE" and it.rarity ~= "RELIC" and not it.jewelRadiusLabel and it.title ~= "Usta" then
          for _, a in ipairs(adaylar) do
            local o = f({ repSlotName = sl.slotName, repItem = a.it }, false)
            local d = deger(o, B)
            if d > (it and 0.04 or 0.012) and not bozar(o, B) and (not en or d > en.d) then en = { sl = sl, a = a, d = d, it = it } end
          end
        end
      end
    end
    -- Yeni yuva açmak: boş puanla ya da zayıf bir dalı sökerek
    if not en then
      local bos, sok = bosPuan(), nil
      for id, sl in pairs(build.itemsTab.sockets) do
        local n = spec.nodes[id]
        if n and not n.alloc and not n.ascendancyName and n.path and n.pathDist and n.pathDist <= 5 and sureVar(4) then
          local t = {}
          for _, p in ipairs(n.path) do if not p.alloc then t[p] = true end end
          for _, a in ipairs(adaylar) do
            local ok, o = pcall(f, { addNodes = t, repSlotName = sl.slotName, repItem = a.it }, false)
            local d = ok and deger(o, B) or 0
            if d > 0.03 and not bozar(o, B) then
              if n.pathDist <= bos then if not en or d > en.d then en = { sl = sl, a = a, d = d, n = n } end
              else
                sok = sok or sokulebilir(gorunur)
                for _, x in ipairs(sok) do
                  local lazim = n.pathDist - bos
                  if x.adet >= lazim and x.adet <= lazim + 2 and d - x.kayip > 0.03 and (not en or d - x.kayip > en.d) and not cakisir(t, x.t) then en = { sl = sl, a = a, d = d - x.kayip, n = n, s = x } end
                end
              end
            end
          end
        end
      end
    end
    if not en then return end
    local geri, once, eB, eskiId, cikan, puan = spec:CreateUndoState(), ozet(B), B, en.sl.selItemId, {}, en.n and en.n.pathDist or nil
    if en.s then for d in pairs(en.s.t) do cikan[#cikan + 1] = d.dn end table.sort(cikan) spec:DeallocNode(en.s.n) end
    if en.n then spec:AllocNode(en.n) end
    local it = new("Item"):Item(en.a.ham)
    build.itemsTab:AddItem(it, true) en.sl:SetSelItemId(it.id) build.itemsTab:PopulateSlots()
    yenile()
    if deger(B, eB) < 0.01 or bozar(B, eB) then en.sl:SetSelItemId(eskiId) spec:RestoreUndoState(geri) yenile() return end
    local mod = {}
    for _, m in ipairs(en.a.mod) do mod[#mod + 1] = { satir = m.satir, no = m.no } end
    adimlar[#adimlar + 1] = { tur = "mucevher", taban = en.a.taban, mod = mod, eski = en.it and (en.it.title or en.it.name) or nil, puan = puan, cikan = #cikan > 0 and cikan or nil, once = once, sonra = ozet(B) }
  end
end

-- Bulunan eşyaları son haliyle karakterde dener; her turda en çok kazandıranı takar, kalanı yeniden ölçer
local takildi, essizSay = {}, 0
local function esyaTak(adimlar, adaylar, enCok, kat)
  for tur = 1, enCok do
    local en
    local function bak(a)
      local ok, o = pcall(f, { repSlotName = a.yuva, repItem = a.it }, false)
      -- Eşsizin fiyatı ve gizli huyu bilinmez: nadir parçayı ancak belirgin farkla geçsin
      if ok and not bozar(o, B) then local d = deger(o, B) local puan = d - (a.kat == "essiz" and 0.04 or 0) if d > (kat == "iyi" and 0.05 or 0.03) and (not en or puan > en.puan) then en = { a = a, d = d, puan = puan } end end
    end
    for _, a in ipairs(adaylar) do
      if not takildi[a.yuva] and (a.kat == kat or kat == "orta" and a.kat == "essiz" and essizSay < 2) and sureVar(2) then a.it = a.it or new("Item"):Item(a.ham) bak(a) end
    end
    -- Önceki değişimlerden sonra ihtiyaç değişir (direnç doldu mu?): umut veren iki yuvayı yeniden ara
    if tur > 1 or kat == "iyi" then
      local n = 0
      for _, a in ipairs(adaylar) do if a.kat == kat and not takildi[a.yuva] and n < (kat == "iyi" and 1 or 2) and sureVar(5) then n = n + 1 local x = adayYap(a.yuva, kat == "iyi" and IYI or nil) if x then x.kat = kat bak(x) end end end
    end
    if not en then return end
    local a, once, eB, eski = en.a, ozet(B), B, esya(en.a.yuva)
    tak(a.yuva, a.it) yenile()
    if deger(B, eB) < 0.025 or bozar(B, eB) then build.itemsTab.slots[a.yuva]:SetSelItemId(eski.id) yenile() return end
    takildi[a.yuva] = true
    local ortak = { yuva = a.yuva, eski = eski.title or eski.name, eskiTaban = eski.baseName, eskiMetin = a.metin, kat = a.kat, once = once, sonra = ozet(B) }
    if a.kat == "essiz" then
      essizSay = essizSay + 1
      ortak.tur, ortak.yeni, ortak.taban, ortak.satirlar = "essiz", a.ad, a.taban, {}
      for _, l in ipairs(a.it.explicitModLines) do ortak.satirlar[#ortak.satirlar + 1] = l.range and itemLib.applyRange(l.line, l.range) or l.line end
    else
      local mod, it = {}, a.it
      for _, m in ipairs(a.mod) do mod[#mod + 1] = { kim = m.kim, satir = m.satir, tip = m.tip, kademe = m.kademe, n = m.n } end
      local w, z, zirh = it.weaponData and it.weaponData[1], it.armourData, nil
      if it.base.armour and z then zirh = { ar = say(z.Armour), ev = say(z.Evasion), es = say(z.EnergyShield) } end
      ortak.tur, ortak.taban, ortak.tip, ortak.mod, ortak.zirh, ortak.runler, ortak.buyu = "esya", it.baseName, it.type, mod, zirh, it.runes, a.buyu
      ortak.silah = w and it.base.weapon and { dps = say(w.TotalDPS), pdps = say(w.PhysicalDPS), edps = say(w.ElementalDPS), aps = say(w.AttackRate), kritik = say(w.CritChance) } or nil
    end
    adimlar[#adimlar + 1] = ortak
  end
end

-- ----------------------------------------------------------------
local function hazirla(i)
  bitis = saat() + (i.sure or 30)
  yenile()
  local bulundu, g = false, anaGrup()
  for _, y in ipairs(yetenekler()) do if y.ad == i.yetenek then bulundu = true end end
  -- Kodda seçili vuruş hasar veriyorsa ona dokunma: ada göre seçmek aynı taşın hasarsız ilk parçasına düşürür
  local ayni = false
  for _, a in ipairs(g and g.enabled ~= false and g.displaySkillList or {}) do if a.activeEffect.grantedEffect.name == i.yetenek then ayni = true end end
  if bulundu and not (ayni and dps(B) > 0) then sec(i.yetenek) end
  dpsYok, agirlik = false, 1
  if dps(B) <= 0 and not kalici() then vuranSec() end
  -- Herald gibi kalıcı güçlendirme kendi başına vurmaz: varsa dolu taşlı asıl saldırıya geç, yoksa hasarı hiç hesaplama
  local function vurmaz() return dps(B) <= 0 or kalici() end
  if vurmaz() and not i.elle then
    local en
    for _, y in ipairs(yetenekler()) do
      if not y.esyadan and y.tas >= 3 then
        local ok, o = pcall(f, { mainSocketGroup = y.grup }, false)
        if ok and dps(o) > (en and en.d or 0) then en = { d = dps(o), ad = y.ad } end
      end
    end
    local eskiAd = i.yetenek
    if en then sec(en.ad) if vurmaz() and eskiAd then sec(eskiAd) end end
  end
  dpsYok = vurmaz()
  if build.characterLevel >= 80 and (say(B.TotalEHP) or 0) < 10000 then agirlik = 1.5 end
  local set = build.calcsTab.mainEnv.weaponSet or 1
  for ad, s in pairs(build.itemsTab.slots) do
    if s.weaponSet == set and not s.nodeId then
      if ad:find("^Weapon 1") and not ad:find("Socket") then YUVA[1] = ad elseif ad:find("^Weapon 2") and not ad:find("Socket") then YUVA[2] = ad end
    end
  end
  return bulundu
end
local function kostur(r, isler)
  r.sure = r.sure or {}
  for _, b in ipairs(isler) do
    local t = saat()
    local ok, h = xpcall(function() b[2](r.adimlar) end, debug.traceback)
    r.sure[b[1]] = saat() - t
    if not ok then r.hatalar = r.hatalar or {} r.hatalar[#r.hatalar + 1] = b[1] .. ": " .. tostring(h) end
  end
end
-- 1. motor: taşlar, ağaç, rün. 2. motor: eşya araması. Sonra 1. motor hepsini birleştirir.
function O.ilk(i)
  local bulundu = hazirla(i)
  local r = { yetenekBulundu = bulundu, simdi = ozet(B), adimlar = {}, yetenekler = {}, hasarYok = dpsYok, gorunmeyen = not dpsYok and gorunmeyenEtki() or nil }
  -- Rapor taşın adını söyler; vuran parça başkaysa ayrıca yazılır
  local vuran, tas = build.calcsTab.mainEnv.player.mainSkill.activeEffect.grantedEffect.name, nil
  for _, x in ipairs(anaGrup() and anaGrup().gemList or {}) do
    local ge = x.enabled ~= false and x.gemData and x.gemData.grantedEffect
    if ge and not ge.support then if ge.name == vuran then tas = vuran break end tas = tas or ge.name end
  end
  r.yetenek = tas or vuran
  if r.yetenek ~= vuran then r.vuran = vuran if not dpsYok then r.obur = oburVuruslar() end end
  local gordum = {}
  for _, y in ipairs(yetenekler()) do
    if not gordum[y.grup] then
      gordum[y.grup] = true
      local ok, o = pcall(f, { mainSocketGroup = y.grup }, false)
      if ok and dps(o) > 0 then r.yetenekler[#r.yetenekler + 1] = { ad = y.ad, dps = dps(o), esyadan = y.esyadan, tas = y.tas } end
    end
  end
  if i.elle and not bulundu then return r end   -- ad yanlış: aramadan önce söyle
  kostur(r, { { "tasKes", function(a) anaTas(a, "level", 19, "tasKes") end }, { "destek", function(a) destek(a, i) end },
    { "tasKalite", function(a) anaTas(a, "quality", 20, "tasKalite") end }, { "yanTas", yanTas }, { "ruhTas", ruhTas }, { "agac", agac }, { "rune", rune }, { "runDegis", runDegis } })
  r.sonra = ozet(B)
  return r
end
function O.ara(i) hazirla(i) return esyaAra("orta") end
-- Birinci motor kendi işini bitirince, ötekileri beklerken pahalı kademeyi düzelmiş karakterde arar
function O.durum() return { kesildi = kesildi } end
function O.araIyi(i) bitis = saat() + (i.sure or 15) return esyaAra("iyi") end
function O.ara2(i)
  hazirla(i)
  local t, r, s = saat(), {}, {}
  for _, x in ipairs({ { "mucevher", mucevherAra }, { "buyu", buyuAra }, { "essiz", function() return essizAra(i.pahali) end } }) do r[x[1]] = x[2]() s[x[1]] = saat() - t t = saat() end
  r.sure = s
  return r
end
function O.son(i)
  bitis = saat() + (i.sure or 15)
  local r = { adimlar = {} }
  local ad = i.adaylar or {}
  kostur(r, {
    { "esya", function(a) esyaTak(a, ad, 3, "orta") end },
    { "buyu", function(a) buyuTak(a, i.buyu or {}) end },
    { "mucevher", function(a) mucevherTak(a, i.mucevher or {}) end },
    { "iyi", function(a) esyaTak(a, ad, 3, "iyi") end },
    { "tasSeviye", function(a) if build.characterLevel >= 80 then anaTas(a, "level", 21, "tasSeviye") end end },
  })
  r.sonra = ozet(B)
  kostur(r, { { "secenek", function() r.secenek = secenekler(i) end }, { "lanet", function() for _, x in ipairs(lanetler()) do r.secenek = r.secenek or {} r.secenek[#r.secenek + 1] = x end end } })
  return r
end
return O
