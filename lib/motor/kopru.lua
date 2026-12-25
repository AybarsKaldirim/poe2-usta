-- Path of Building'i ekransız açar, satır satır JSON istek alır. stdout'a yalnız cevap yazılır.
package.path = "../runtime/lua/?.lua;../runtime/lua/?/init.lua;" .. package.path
package.cpath = "../runtime/?.dll;" .. package.cpath
local cikis = io.stdout
collectgarbage("setpause", 300)
print = function(...) io.stderr:write(table.concat((function(...) local t = {} for i = 1, select("#", ...) do t[i] = tostring((select(i, ...))) end return t end)(...), "\t"), "\n") end
arg = arg or {}
local json = require("dkjson")
local ONER_YOL = os.getenv("USTA_ONER")
local function yaz(t) cikis:write(json.encode(t), "\n") cikis:flush() end
dofile("HeadlessWrapper.lua")
if not build then yaz({ hazir = false, hata = tostring(__mainObject__ and __mainObject__.promptMsg) }) return end

local islem = {}
local function degerler()
  local o, s = build.calcsTab.mainOutput, {}
  for k, v in pairs(o) do if type(v) == "number" and v == v and v ~= math.huge and v ~= -math.huge then s[k] = v end end
  return s
end
-- Bazı kodlarda ağacın sınıf numarası yok; Build bilgisindeki adlardan tamamlanır.
local function tamamla(xml)
  xml = xml:gsub(' source="nil"', ""):gsub(' slot="nil"', "")
  local spec = xml:match("<Spec[^>]*>")
  if not spec or spec:find("classId=") or spec:find("classInternalId=") then return xml end
  local tree, ad, yuk = build.spec.tree, xml:match('className="([^"]*)"'), xml:match('ascendClassName="([^"]*)"')
  for cid, c in pairs(tree.classes) do
    if c.name == ad then
      local aid = 0
      for i, a in pairs(c.classes or {}) do if type(a) == "table" and a.name == yuk then aid = i end end
      return (xml:gsub("<Spec ", '<Spec classId="' .. cid .. '" ascendClassId="' .. aid .. '" ', 1))
    end
  end
  return xml
end
-- Bazı kodlarda hangi nitelik düğümünün Kuvvet/Çeviklik/Zekâ yapıldığı yazmaz; koddaki toplamlara göre doldurulur.
local NITELIK = { { "Str", "Strength" }, { "Dex", "Dexterity" }, { "Int", "Intelligence" } }
local function nitelikDoldur(hedef)
  local spec, set, bos = build.spec, build.itemsTab.activeItemSet.weaponSet or 1, {}
  for id, n in pairs(spec.allocNodes) do
    if n.isAttribute and not spec.hashOverrides[id] and ((n.allocMode or 0) == 0 or n.allocMode == set) then bos[#bos + 1] = id end
  end
  table.sort(bos)
  local say = 0
  for tur = 1, 3 do
    local o, l = build.calcsTab.mainOutput, {}
    for _, x in ipairs(NITELIK) do l[#l + 1] = { ad = x[2], n = math.floor(((hedef[x[1]] or 0) - (o[x[1]] or 0)) / 5 + 0.3) } end
    table.sort(l, function(a, b) return a.n > b.n end)
    local degisti = false
    for _, x in ipairs(l) do
      while x.n > 0 and #bos > 0 do
        local id = table.remove(bos)
        for j, op in ipairs(spec.tree.nodes[id].options) do if op.dn == x.ad or op.name == x.ad then spec:SwitchAttributeNode(id, j) end end
        x.n = x.n - 1 say = say + 1 degisti = true
      end
    end
    if not degisti then break end
    spec:BuildAllDependsAndPaths()
    build.buildFlag = true runCallback("OnFrame")
  end
  return say
end
function islem.yukle(i)
  loadBuildFromXML(tamamla(i.xml), "usta")
  local dolan = i.nitelik and nitelikDoldur(i.nitelik) or 0
  return { stat = degerler(), nitelikDolan = dolan }
end
function islem.oner(i) return ONER[i.asama](i) end
function islem.lua(i) return assert(loadstring(i.kod))(i) end
ONER = dofile(ONER_YOL)
yaz({ hazir = true })
for satir in io.lines() do
  local i = json.decode(satir)
  if not i or i.op == "kapat" then break end
  local ok, c = xpcall(function() return assert(islem[i.op], "bilinmeyen islem")(i) end, debug.traceback)
  yaz(ok and { id = i.id, sonuc = c } or { id = i.id, hata = tostring(c) })
end
