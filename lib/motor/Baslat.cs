// Path of Building'in kendi lua51.dll dosyasını (LuaJIT) ekransız çalıştırır. Kullanım: usta-motor.exe <runtime klasörü> <kopru.lua>
// Çalışma klasörü motorun src klasörü olmalı.
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
static class Baslat {
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool SetDllDirectory(string yol);
  const string D = "lua51.dll"; const CallingConvention C = CallingConvention.Cdecl;
  [DllImport(D, CallingConvention = C)] static extern IntPtr luaL_newstate();
  [DllImport(D, CallingConvention = C)] static extern void luaL_openlibs(IntPtr L);
  [DllImport(D, CallingConvention = C)] static extern int luaL_loadbuffer(IntPtr L, byte[] b, UIntPtr n, byte[] ad);
  [DllImport(D, CallingConvention = C)] static extern int lua_pcall(IntPtr L, int a, int r, int h);
  [DllImport(D, CallingConvention = C)] static extern IntPtr lua_tolstring(IntPtr L, int i, out UIntPtr n);
  static int kod = 0;
  static int Main(string[] a) {
    SetDllDirectory(a[0]);
    var t = new Thread(() => {
      IntPtr L = luaL_newstate(); luaL_openlibs(L);
      byte[] b = System.IO.File.ReadAllBytes(a[1]);
      if (luaL_loadbuffer(L, b, (UIntPtr)b.Length, Encoding.UTF8.GetBytes("@kopru.lua\0")) != 0 || lua_pcall(L, 0, 0, 0) != 0) {
        UIntPtr n; IntPtr p = lua_tolstring(L, -1, out n); var m = new byte[(int)n]; if (p != IntPtr.Zero) Marshal.Copy(p, m, 0, m.Length);
        Console.Error.WriteLine("motor hatasi: " + Encoding.UTF8.GetString(m)); kod = 1;
      }
    }, 64 * 1024 * 1024);
    t.Start(); t.Join(); return kod;
  }
}
