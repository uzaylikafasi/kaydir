#!/usr/bin/env node
// YouTube Shorts kaydırır. Ek paket istemez: Node 20.10+, chromium, ffmpeg.
// ac | sonraki [--izle sn] | begen <video-id> | durum | giris | kapat
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Node 20'de WebSocket bayrakla açılıyor.
if (typeof WebSocket === 'undefined') {
  if (process.execArgv.includes('--experimental-websocket')) { console.error('Node 20.10 ya da yenisi gerekli.'); process.exit(1) }
  process.exit(spawnSync(process.execPath, ['--experimental-websocket', process.argv[1], ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1)
}

const KOK = path.join(os.homedir(), '.local/share/shorts-kaydir')
const PROFIL = path.join(KOK, 'profil'), KARE = path.join(KOK, 'kare'), DURUM = path.join(KOK, 'durum.json')
const TAVAN = 30, BEGENI_TAVAN = 10 // tek oturumda
const bekle = ms => new Promise(r => setTimeout(r, ms))
const oku = () => { try { return JSON.parse(fs.readFileSync(DURUM, 'utf8')) } catch { return null } }
const yaz = d => fs.writeFileSync(DURUM, JSON.stringify(d, null, 1), { mode: 0o600 })
const bitir = m => { console.error(m); process.exit(1) }

function baslat(ekran) {
  fs.mkdirSync(PROFIL, { recursive: true, mode: 0o700 }); fs.mkdirSync(KARE, { recursive: true, mode: 0o700 })
  fs.chmodSync(KOK, 0o700)
  const a = [`--user-data-dir=${PROFIL}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--lang=tr-TR', '--window-size=520,760']
  // Girişte uzaktan kontrol kapalı: hesap sahibi normal bir tarayıcıda kendisi giriş yapar.
  if (!ekran) a.push('--headless=new', '--remote-debugging-port=0', '--autoplay-policy=no-user-gesture-required', 'about:blank')
  else a.push('https://accounts.google.com/ServiceLogin?service=youtube&continue=https://www.youtube.com/')
  fs.rmSync(path.join(PROFIL, 'DevToolsActivePort'), { force: true })
  const p = spawn(process.env.KAYDIR_TARAYICI || 'chromium', a, { detached: true, stdio: 'ignore' }); p.unref(); return p.pid
}

async function baglan(port) {
  const s = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(x => x.type === 'page')
  const ws = new WebSocket(s.webSocketDebuggerUrl); let n = 0; const b = new Map()
  await new Promise((r, h) => { ws.onopen = r; ws.onerror = () => h(new Error('tarayıcıya bağlanılamadı')) })
  ws.onmessage = e => { const m = JSON.parse(e.data); if (b.has(m.id)) { b.get(m.id)(m); b.delete(m.id) } }
  const cdp = (method, params = {}) => new Promise((r, h) => {
    const id = ++n, t = setTimeout(() => h(new Error(method + ' cevap vermedi')), 30000)
    b.set(id, m => { clearTimeout(t); m.error ? h(new Error(m.error.message)) : r(m.result) }); ws.send(JSON.stringify({ id, method, params }))
  })
  const js = async k => { const r = await cdp('Runtime.evaluate', { expression: k, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'sayfa hatası'); return r.result.value }
  return { cdp, js, kapat: () => process.exit(0) }
}

async function tarayici() {
  const d = oku(); if (!d?.port) bitir('Açık tarayıcı yok. Önce: ac')
  try { return { d, t: await baglan(d.port) } } catch { bitir('Tarayıcı kapanmış. Yeniden: ac') }
}

const kimlik = t => t.js(`(location.pathname.match(/^\\/shorts\\/([\\w-]{11})/)||[])[1]||null`)
const BILGI = `(()=>{
  const gor=e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top<innerHeight/2&&r.bottom>innerHeight/2}
  const a=[...document.querySelectorAll('ytd-reel-video-renderer')].find(gor)||document
  const y=s=>a.querySelector(s)?.textContent.trim().replace(/\\s+/g,' ')||null
  const b=a.querySelector('like-button-view-model button, #like-button button')
  const v=[...document.querySelectorAll('video')].find(gor)
  return {baslik:y('yt-shorts-video-title-view-model')||(document.title.match(/^(.+) - YouTube$/)||[])[1]||null,
   kanal:y('yt-reel-channel-bar-view-model a')||y('ytd-channel-name a'),
   begeni:b?.textContent.trim()||b?.getAttribute('aria-label')||null, begenildi:b?.getAttribute('aria-pressed')==='true',
   sure:v&&isFinite(v.duration)?Math.round(v.duration):null, oynuyor:v?!v.paused&&v.currentTime>0:false,
   reklam:!!a.querySelector('ytd-ad-slot-renderer, .ytwReelsAdCardButtonedViewModelHost')||[...document.querySelectorAll('ad-badge-view-model, reels-ad-metadata-view-model')].some(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight}),
   giris:!!document.querySelector('button#avatar-btn')}})()`

async function bak(t, d, izle) {
  let k = null
  for (let i = 0; i < 40 && !(k = await kimlik(t)); i++) await bekle(500)
  if (!k) { await cek(t, path.join(KARE, 'hata.jpg')); bitir('Shorts açılmadı. Görüntü: ' + path.join(KARE, 'hata.jpg')) }
  let b; for (let i = 0; i < 20; i++) { b = await t.js(BILGI); if (b.oynuyor && (b.baslik || b.reklam)) break; await bekle(500) }
  const parca = []
  for (let i = 0; i < 3; i++) { await bekle(izle * 1000 / 3); const f = path.join(KARE, `p${i}.jpg`); await cek(t, f); parca.push(f) }
  b = await t.js(BILGI)
  const son = path.join(KARE, `${k}.jpg`)
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...parca.flatMap(p => ['-i', p]), '-filter_complex', 'hstack=inputs=3,scale=1200:-2', son])
  d.sira.push({ id: k, baslik: b.baslik }); yaz(d)
  console.log(JSON.stringify({ no: d.sira.length, id: k, ...b, link: 'https://www.youtube.com/shorts/' + k, kare: r.status === 0 ? son : parca[2] }, null, 1))
}

async function cek(t, f) {
  const k = await t.js(`(()=>{const v=[...document.querySelectorAll('video')].map(v=>v.getBoundingClientRect()).find(r=>r.height>100&&r.top<innerHeight/2&&r.bottom>innerHeight/2);return v?{x:Math.max(0,v.x),y:Math.max(0,v.y),width:v.width,height:v.height,scale:1}:null})()`)
  const r = await t.cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70, ...(k ? { clip: k } : {}) }); fs.writeFileSync(f, Buffer.from(r.data, 'base64'))
}

const [is = '', ...kalan] = process.argv.slice(2)
const i = kalan.indexOf('--izle'), izle = Math.min(60, Math.max(2, Number(i >= 0 ? kalan[i + 1] : 6) || 6))

if (is === 'ac') {
  // Bellek dolunca küçük makineler kilitleniyor; yer yoksa hiç açma.
  const bos = +(fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)?.[1] ?? 0) / 1024
  if (bos < 1200) bitir(`Boş bellek az (${Math.round(bos)} MB), açılmadı.`)
  kapat(true)
  const pid = baslat(false); let port
  for (let n = 0; n < 90 && !port; n++) { await bekle(500); try { port = fs.readFileSync(path.join(PROFIL, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch {} }
  if (!port) { kapat(true); bitir('Tarayıcı açılmadı.') }
  const d = { pid, port: +port, sira: [], begenilen: [] }; yaz(d)
  const t = await baglan(port); await t.cdp('Page.navigate', { url: 'https://www.youtube.com/shorts' }); await bekle(4000)
  // Çerez sayfası: yalnız gerekli çerezler.
  if (await t.js(`location.host.startsWith('consent.')`)) { await t.js(`[...document.querySelectorAll('button')].find(b=>/tümünü reddet|reject all/i.test(b.textContent+b.ariaLabel))?.click()`); await bekle(4000) }
  await bak(t, d, izle); t.kapat()
} else if (is === 'sonraki') {
  const { d, t } = await tarayici()
  if (d.sira.length >= TAVAN) bitir(`${TAVAN} video oldu, bu oturum bitti: kapat`)
  const once = await kimlik(t); let simdi = once
  for (let n = 0; n < 3 && simdi === once; n++) {
    for (const type of ['keyDown', 'keyUp']) await t.cdp('Input.dispatchKeyEvent', { type, key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 })
    for (let m = 0; m < 10 && simdi === once; m++) { await bekle(400); simdi = await kimlik(t) }
  }
  if (simdi === once) bitir('Kaymadı, aynı videoda kaldı.')
  await bak(t, d, izle); t.kapat()
} else if (is === 'begen') {
  const { d, t } = await tarayici(), k = await kimlik(t)
  if (!kalan[0] || kalan[0] !== k) bitir(`Ekrandaki video ${k}. Beğenmek için onun kimliğini ver.`)
  if (d.begenilen.length >= BEGENI_TAVAN) bitir(`Bu oturumda ${BEGENI_TAVAN} beğeni oldu, yeter.`)
  let b = await t.js(BILGI)
  if (b.reklam) bitir('Reklam beğenilmez.')
  if (!b.giris) bitir('Giriş yok, beğenilemez. Hesap sahibi bir kez giriş yapmalı: giris')
  if (!b.begenildi) {
    await t.js(`[...document.querySelectorAll('ytd-reel-video-renderer')].find(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top<innerHeight/2&&r.bottom>innerHeight/2})?.querySelector('like-button-view-model button, #like-button button')?.click()`)
    await bekle(2000); b = await t.js(BILGI)
  }
  if (!b.begenildi) bitir('Beğeni işlenmedi.')
  if (!d.begenilen.includes(k)) d.begenilen.push(k); yaz(d); console.log('Beğenildi: ' + b.baslik); t.kapat()
} else if (is === 'durum') {
  const d = oku(); console.log(d ? JSON.stringify(d, null, 1) : 'Kapalı.')
} else if (is === 'giris') {
  if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) bitir('Ekran yok. Girişi masaüstü olan bir oturumda yap.')
  kapat(true)
  baslat(true); console.log('Pencere açıldı. Girişi hesap sahibi yapar; bitince pencereyi kapatır.')
} else if (is === 'kapat') kapat()
else { console.log('kaydir.mjs ac|sonraki [--izle sn]|begen <id>|durum|giris|kapat'); process.exit(is ? 1 : 0) }

// Yalnız bizim profille açılmış tarayıcılar; yarım kalan denemeden artık kalmış olabilir.
function bizimkiler() {
  return fs.readdirSync('/proc').filter(p => /^\d+$/.test(p) && +p !== process.pid).filter(p => {
    try { return fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').split('\0').some(a => a === '--user-data-dir=' + PROFIL) } catch { return false }
  }).map(Number)
}

function kapat(sessiz) {
  const d = oku()
  for (const sinyal of ['SIGTERM', 'SIGKILL']) {
    const p = bizimkiler(); if (!p.length) break
    for (const x of p) try { process.kill(x, sinyal) } catch {}
    for (let n = 0; n < 20 && bizimkiler().length; n++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
  }
  fs.rmSync(KARE, { recursive: true, force: true }); fs.rmSync(DURUM, { force: true })
  if (!sessiz) console.log(d ? `Kapandı: ${d.sira.length} video, ${d.begenilen.length} beğeni.` : 'Zaten kapalı.')
}
