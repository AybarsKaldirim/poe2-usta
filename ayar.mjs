// Kullandığın yapay zekâ için hazır ayar metnini yazar. Hiçbir dosyayı değiştirmez. Kullanım: node ayar.mjs [istemci]
import { fileURLToPath } from 'node:url';
const yol = fileURLToPath(new URL('./sunucu.mjs', import.meta.url)).replace(/\\/g, '/');
const json = (anahtar, ek = {}) => JSON.stringify({ [anahtar]: { 'poe2-usta': { ...ek, command: 'node', args: [yol] } } }, null, 2);
const ISTEMCI = {
  codex: ['Codex (OpenAI), şu komutu çalıştır', `codex mcp add poe2-usta -- node "${yol}"`],
  'claude-code': ['Claude Code, şu komutu çalıştır', `claude mcp add --scope user poe2-usta -- node "${yol}"`],
  'claude-desktop': ['Claude Desktop, claude_desktop_config.json', json('mcpServers')],
  gemini: ['Gemini CLI, ~/.gemini/settings.json', json('mcpServers')],
  cursor: ['Cursor, ~/.cursor/mcp.json', json('mcpServers')],
  vscode: ['VS Code, .vscode/mcp.json', json('servers', { type: 'stdio' })],
  lmstudio: ['LM Studio (yerel modeller), mcp.json', json('mcpServers')],
};
const sec = process.argv[2]?.toLowerCase();
if (sec && !ISTEMCI[sec]) { console.error(`Bilmiyorum: ${sec}. Seçenekler: ${Object.keys(ISTEMCI).join(', ')}`); process.exit(1); }
for (const [a, [b, m]] of Object.entries(ISTEMCI)) if (!sec || sec === a) console.log(`${b}:\n\n${m}\n`);
if (!sec) console.log('Dosyada başka sunucular varsa üstüne yazma, sadece "poe2-usta" bölümünü ekle.\nListede olmayan bir uygulama MCP (stdio) destekliyorsa komut: node, argüman: ' + yol);
