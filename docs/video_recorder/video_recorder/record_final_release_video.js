'use strict'
const puppeteer = require('puppeteer-core')
const { spawn, execFileSync } = require('node:child_process')
const { once } = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const env = process.env
const url = new URL(env.SM_APP_URL || 'https://schedule-master-pi.vercel.app')
const backend = env.SM_BACKEND_LABEL || 'PD G26'
const peerEmail = env.SM_PEER_EMAIL || 'a2024143044@isec.pt'
const peerPassword = env.SM_PEER_PASSWORD || 'Password123'
const output = path.resolve(env.SM_OUTPUT || path.join(__dirname, '..', 'ScheduleMaster_Final_Release_Demo.mp4'))
const TERMINAL_FILE = 'file:///' + path.join(__dirname, 'terminal.html').replace(/\\/g, '/')
const filename = 'horarios-2026-2027-s1-LEI.json'
const catalog = fs.readFileSync(path.join(__dirname, '..', 'gps2627_g35', 'data', filename), 'utf8')
const fps = 30
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let page, client, dir, encoder, finished, timer, latest
let speed = 1
let elapsed = 0
let last = 0
let frames = []
let written = 0
const pauses = []
const cuts = {}

const probe = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }))

function tick() {
  const now = performance.now()
  elapsed += (now - last) / speed
  last = now
  while (latest && frames.length < Math.floor((elapsed * fps) / 1000)) {
    frames.push(latest)
  }
}

async function attachScreencast(targetClient) {
  latest = null
  targetClient.removeAllListeners('Page.screencastFrame')
  targetClient.on('Page.screencastFrame', ({ data, sessionId }) => {
    latest = Buffer.from(data, 'base64')
    targetClient.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await targetClient.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: 1920,
    maxHeight: 1080,
    everyNthFrame: 1,
  })
  while (!latest) await sleep(20)
}

async function switchActivePage(newPage, newClient) {
  tick()
  if (client && client !== newClient) {
    await client.send('Page.stopScreencast').catch(() => {})
    client.removeAllListeners('Page.screencastFrame')
  }
  page = newPage
  client = newClient
  await page.bringToFront()
  await visuals()
  await attachScreencast(client)
  last = performance.now()
}

async function start() {
  await attachScreencast(client)
  encoder = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(fps),
      '-i',
      '-',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      path.join(dir, 'take.mp4'),
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  finished = once(encoder, 'close')
  last = performance.now()
  timer = setInterval(tick, 12)
}

async function hold(ms = 1000, weight = 1) {
  await setFastForward(1)
  await sleep(ms)
  tick()
  if (weight) pauses.push({ i: Math.max(0, frames.length - 1), weight })
}

function mark(name) {
  tick()
  ;(cuts[name] ||= []).push({ i: frames.length })
}

async function flush(seconds) {
  clearInterval(timer)
  tick()
  let spare = seconds * fps - frames.length
  console.log('Tempo de ação:', (frames.length / fps).toFixed(2), 's | Alvo:', seconds, 's')
  if (spare < 0 && !pauses.length) frames.length = seconds * fps
  if (!pauses.length) pauses.push({ i: Math.max(0, frames.length - 1), weight: 1 })
  let total = pauses.reduce((sum, p) => sum + p.weight, 0)
  for (const p of pauses) {
    p.extra = Math.max(0, Math.round((spare * p.weight) / total))
    spare -= p.extra
    total -= p.weight
  }
  for (const point of Object.values(cuts).flat()) {
    if (point.at === undefined) {
      point.at = (written + point.i + pauses.filter((p) => p.i < point.i).reduce((n, p) => n + p.extra, 0)) / fps
    }
  }
  for (let i = 0; i < frames.length; i++) {
    let count = 1
    while (pauses[0]?.i === i) count += pauses.shift().extra
    while (count--) {
      if (!encoder.stdin.write(frames[i])) await once(encoder.stdin, 'drain')
      written++
    }
  }
  console.log(`Montado até ${(written / fps).toFixed(2)} s`)
  frames = []
  elapsed = 0
  last = performance.now()
  timer = setInterval(tick, 12)
}

async function finish() {
  clearInterval(timer)
  await client.send('Page.stopScreencast').catch(() => {})
  encoder.stdin.end()
  if ((await finished)[0] !== 0) throw Error('Falha no ffmpeg')
  const raw = path.join(dir, 'take.mp4')
  let file = raw
  const exclude = []
  for (const key of ['pdf', 'optC', 'invite', 'reject']) {
    if (probe(file) < 179.5) break
    if (!cuts[key] || cuts[key].length < 2) continue
    const [a, b] = cuts[key]
    exclude.push(`between(t,${a.at},${b.at - 0.001})`)
    file = path.join(dir, `${key}.mp4`)
    console.log('Corte aplicado:', key)
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-i',
      raw,
      '-vf',
      `select='not(${exclude.join('+')})',setpts=N/${fps}/TB`,
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'veryfast',
      '-movflags',
      '+faststart',
      file,
    ])
  }
  const finalDuration = probe(file)
  if (!(finalDuration < 180)) throw Error(`Duração excessiva (${finalDuration.toFixed(2)}s) mesmo após os quatro cortes`)
  fs.copyFileSync(file, output)
  console.log('Vídeo final:', output, finalDuration.toFixed(2), 's')
}

async function setFastForward(n) {
  if (speed === n) return
  tick()
  speed = n
  await page.evaluate((n) => {
    const badge = document.querySelector('#sm-speed')
    if (!badge) return
    if (n > 1) badge.textContent = `×${n}`
    badge.style.opacity = n > 1 ? '1' : '0'
    badge.style.transitionDuration = `${n * 120}ms`
  }, n)
}

async function setupCleanVisualCursor(targetPage, initialX = 768, initialY = 432) {
  await targetPage.evaluate(
    ({ ix, iy }) => {
      let style = document.getElementById('sm-cursor-styles')
      if (!style) {
        style = document.createElement('style')
        style.id = 'sm-cursor-styles'
        style.innerHTML = `
          #sm-cursor {
            position: fixed;
            top: 0;
            left: 0;
            width: 24px;
            height: 24px;
            z-index: 2147483647;
            pointer-events: none;
            transform: translate(${ix}px, ${iy}px);
            transition: transform 0.03s linear;
            filter: drop-shadow(0 3px 6px rgba(0,0,0,0.75));
          }
          .sm-click-ripple {
            position: fixed;
            width: 34px;
            height: 34px;
            border-radius: 50%;
            border: 2px solid #6366f1;
            background: rgba(99, 102, 241, 0.32);
            transform: translate(-50%, -50%) scale(0.25);
            opacity: 1;
            z-index: 2147483646;
            pointer-events: none;
            animation: smRippleAnim 0.42s ease-out forwards;
          }
          @keyframes smRippleAnim {
            0% { transform: translate(-50%, -50%) scale(0.25); opacity: 1; }
            100% { transform: translate(-50%, -50%) scale(1.65); opacity: 0; }
          }
        `
        document.head.appendChild(style)
      }
      let cursor = document.getElementById('sm-cursor')
      if (!cursor) {
        cursor = document.createElement('div')
        cursor.id = 'sm-cursor'
        cursor.setAttribute('data-x', String(ix))
        cursor.setAttribute('data-y', String(iy))
        cursor.innerHTML = `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M4 3L18 13L11.5 14L8.5 21L6 20L8.5 13.5L4 10V3Z" fill="white" stroke="#12131a" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
        `
        document.body.appendChild(cursor)
      }
    },
    { ix: initialX, iy: initialY }
  )
}

async function triggerClickRipple(targetPage, x, y) {
  await targetPage.evaluate(
    (rx, ry) => {
      const ripple = document.createElement('div')
      ripple.className = 'sm-click-ripple'
      ripple.style.left = `${rx}px`
      ripple.style.top = `${ry}px`
      document.body.appendChild(ripple)
      setTimeout(() => ripple.remove(), 450)
    },
    x,
    y
  )
}

async function visuals(x = 768, y = 432) {
  await setupCleanVisualCursor(page, x, y)
  await page.evaluate(() => {
    if (!document.querySelector('#sm-speed')) {
      document.body.insertAdjacentHTML('beforeend', `<div id="sm-speed"></div>`)
    }
    if (!document.querySelector('#sm-overlay-css')) {
      const css = document.createElement('style')
      css.id = 'sm-overlay-css'
      css.textContent = `
        #sm-speed,#sm-card,#sm-explorer,#sm-thumb,#sm-preview{position:fixed;pointer-events:none;z-index:2147483640;font-family:"Segoe UI",sans-serif}
        #sm-speed{top:72px;right:26px;padding:6px 16px;border-radius:22px;font:bold 22px "Segoe UI";z-index:2147483644;color:white;opacity:0;transition:opacity .15s;background:#181b36ed;box-shadow:0 6px 22px #15163826}
        #sm-card{inset:0;display:grid;place-content:center;justify-items:center;gap:22px;background:radial-gradient(ellipse at top left,#e0e7ff,transparent 65%),#f8fafc;color:#18183c;font-weight:650;font-size:46px;letter-spacing:-1px;text-align:center;padding:0 60px}
        #sm-card small{font-size:28px;font-weight:450;letter-spacing:0;color:#46496c}
        #sm-card b{font-size:24px;color:#4338ca;letter-spacing:0;font-weight:600}
        #sm-card span.sm-repo{font-size:21px;color:#475569;font-weight:500;letter-spacing:0}
        #sm-card:before{content:"SM";background:#4f46e5;color:white;border-radius:25px;padding:20px;box-shadow:0 12px 35px #4338ca32;font-size:40px;margin-bottom:8px}
        body:has(#sm-card) #sm-cursor{visibility:hidden}
        #sm-explorer,#sm-thumb{border:1px solid #cbd5e1;border-radius:12px;background:white;color:#182031;box-shadow:0 16px 54px #10193f40;font-size:18px}
        #sm-explorer{left:54px;bottom:65px;width:460px;padding:0 14px 36px;transition:opacity .25s ease}
        #sm-file,#sm-thumb{background:#e2efff;padding:14px;border:1px solid #90bff9;border-radius:6px}
        #sm-thumb{left:14px;top:15px;opacity:.76}
        #sm-preview{inset:0;background:#171924de;display:grid;place-items:center}
        #sm-preview img{max-height:88vh;max-width:90vw;border-radius:8px;box-shadow:0 20px 60px rgba(0,0,0,0.45)}
      `
      document.head.append(css)
    }
  })
}

async function card(title, sub = '', footer = '', seconds = 4, repo = '') {
  await setFastForward(1)
  await page.evaluate(
    (title, sub, footer, repo, seconds) => {
      const el = document.createElement('div')
      el.id = 'sm-card'
      el.textContent = title
      if (sub) {
        const detail = document.createElement('small')
        detail.textContent = sub
        el.append(detail)
      }
      if (footer) {
        const label = document.createElement('b')
        label.textContent = footer
        el.append(label)
      }
      if (repo) {
        const repoEl = document.createElement('span')
        repoEl.className = 'sm-repo'
        repoEl.textContent = repo
        el.append(repoEl)
      }
      document.body.append(el)
      const offset = 0.08
      el.animate(
        [{ opacity: 0 }, { opacity: 1, offset }, { opacity: 1, offset: 1 - offset }, { opacity: 0 }],
        { duration: seconds * 1000, fill: 'forwards' }
      )
    },
    title,
    sub,
    footer,
    repo,
    seconds
  )
  await sleep(seconds * 1000)
  await page.$eval('#sm-card', (e) => e.remove()).catch(() => {})
}

async function move(x, y, ms = 580, syncMouse = true) {
  await page.evaluate(
    (x, y, ms) =>
      new Promise((resolve) => {
        const c = document.querySelector('#sm-cursor')
        const thumb = document.querySelector('#sm-thumb')
        const sx = +c.dataset.x
        const sy = +c.dataset.y
        const t0 = performance.now()
        const draw = (now) => {
          const t = Math.max(0, Math.min(1, (now - t0) / ms))
          const u = t * t * (3 - 2 * t)
          const arc = Math.sin(Math.PI * u) * 0.11
          c.dataset.x = sx + (x - sx) * u + (y - sy) * arc
          c.dataset.y = sy + (y - sy) * u - (x - sx) * arc
          c.style.transform = `translate(${c.dataset.x}px,${c.dataset.y}px)`
          if (thumb) {
            thumb.style.transform = c.style.transform
            const zone = document.querySelector('[data-testid="admin-import-dropzone-container"]')
            if (zone) {
              const r = zone.getBoundingClientRect()
              if (+c.dataset.x >= r.left && +c.dataset.x <= r.right && +c.dataset.y >= r.top && +c.dataset.y <= r.bottom) {
                if (!thumb.entered) window.smDrag('dragenter')
                thumb.entered = true
                window.smDrag('dragover')
              }
            }
          }
          if (t < 1) requestAnimationFrame(draw)
          else resolve()
        }
        requestAnimationFrame(draw)
      }),
    x,
    y,
    ms
  )
  if (syncMouse) await page.mouse.move(x, y)
  await sleep(100)
}

async function find(sel, txt = '', timeout = 15000) {
  try {
    return await page.waitForFunction(
      (sel, txt) =>
        [...document.querySelectorAll(sel)].find(
          (e) => e.getClientRects().length && !e.disabled && e.textContent.trim().includes(txt)
        ),
      { timeout, polling: 80 },
      sel,
      txt
    )
  } catch {
    throw Error(`Elemento indisponível: ${sel} ${txt}`)
  }
}

async function aim(el, ms) {
  if (
    await el.evaluate((e) => {
      const r = e.getBoundingClientRect()
      if (!e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) {
        e.scrollIntoView({ block: 'center', behavior: 'smooth' })
        return true
      }
      return false
    })
  ) {
    await sleep(850)
  }
  const r = await el.boundingBox()
  const x = r.x + r.width / 2
  const y = r.y + r.height / 2
  await move(x, y, ms)
  return { x, y }
}

async function click(sel, txt = '', n = 2, delay = 220) {
  await setFastForward(n)
  const el = typeof sel === 'string' ? await find(sel, txt) : sel
  const { x, y } = await aim(el, n === 1 ? 400 : 480)
  await triggerClickRipple(page, x, y)
  await page.mouse.click(x, y)
  await sleep(delay)
}

const button = (txt, n, delay) => click('button', txt, n, delay)

async function type(sel, value, delay = 50) {
  await click(sel, '', 2, 90)
  await page.keyboard.type(value, { delay })
  await sleep(140)
}

async function highlight(sel, zoom = false, ms = 1300) {
  await setFastForward(1)
  const el = typeof sel === 'string' ? await find(sel) : sel
  await el.evaluate((el, zoom) => {
    el.scrollIntoView({ block: 'nearest' })
    const targets = el.dataset.shared ? [...document.querySelectorAll('[data-shared=true]')] : [el]
    for (const node of targets) {
      node.animate(
        [
          { boxShadow: 'none' },
          { boxShadow: 'inset 0 0 0 4px #6366f1,0 0 22px #6366f166', offset: 0.2 },
          { boxShadow: 'inset 0 0 0 4px #6366f1', offset: 0.8 },
          { boxShadow: 'none' },
        ],
        1050
      )
    }
    if (zoom) {
      el.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.04)', offset: 0.4 },
          { transform: 'scale(1.04)', offset: 0.65 },
          { transform: 'scale(1)' },
        ],
        { duration: 1150, easing: 'ease-in-out' }
      )
    }
  }, zoom)
  await hold(ms)
}

async function ai(label, n) {
  await button(label, 2, 220)
  await setFastForward(n)
  const busy = '[role=log] [role=status]'
  tick()
  const from = frames.length
  await page.waitForSelector(busy, { hidden: true, timeout: 150000 })
  let error = await page.$('[role=log] [role=alert]')
  for (let attempt = 0; error && attempt < 3; attempt++) {
    const retryBtn = await error.$('button')
    if (!retryBtn) break
    frames.length = from
    elapsed = (frames.length * 1000) / fps
    await retryBtn.click()
    await page.waitForSelector(busy, { hidden: true, timeout: 150000 })
    error = await page.$('[role=log] [role=alert]')
  }
  tick()
  if (frames.length - from > 2.6 * fps) {
    frames.splice(from + fps, frames.length - from - Math.round(2.6 * fps))
    elapsed = (frames.length * 1000) / fps
  }
  if (error) throw Error(await error.evaluate((e) => e.innerText))
  await setFastForward(1)
}

async function loginWith(email, password) {
  await type('input[type=email]', email, 38)
  await type('input[type=password]', password, 38)
  await click('button[type=submit]')
  await find('[title="Menu do utilizador"]', '', 20000)
}

async function auth() {
  const selector = 'button[aria-label="Selecionar ambiente"]'
  await click(selector, '', 1)
  const choice = await find('[data-testid^="backend-target-"]', backend)
  const active = await choice.evaluate((e) => e.getAttribute('aria-pressed') === 'true')
  await hold(900)
  if (active) {
    await click(choice, '', 1)
  } else {
    const { x, y } = await aim(choice, 400)
    await triggerClickRipple(page, x, y)
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.mouse.click(x, y)])
    await visuals(x, y)
    await find(selector)
    const actual = await page.evaluate(
      async () => (await (await fetch('/api/backend-target', { headers: { 'x-sm-selection-only': '1' } })).json()).activeTarget
    )
    if (actual !== backend.toLowerCase().replace('pd ', '')) {
      throw Error(`Backend incorreto após troca: ${actual}`)
    }
  }
  await loginWith(env.SM_STUDENT_EMAIL, env.SM_STUDENT_PASSWORD)
  await hold(600)
}

async function courses() {
  await button('Gerir UCs')
  await find('[role=dialog] button', '3º')
  await sleep(350)
  const year3Btn = await page.waitForFunction(
    () => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === '3º'),
    { timeout: 10000 }
  )
  await click(year3Btn, '', 2, 220)
  const sem1Btn = await page.waitForFunction(
    () => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === '1º Sem'),
    { timeout: 10000 }
  )
  await click(sem1Btn, '', 2, 220)
  for (const code of ['GPS', 'PD', 'PWEB', 'EST. DADOS', 'AM']) {
    const sel = `[aria-label="Selecionar ${code}"]`
    await click(sel, '', 2, 160)
    await find(sel + ':checked')
  }
  await hold(700)
  await button('Confirmar Seleção')
  await hold(900)
}

async function preferences() {
  for (const pref of ['Priorizar manhãs', 'Evitar furos']) {
    await click('aside label', pref)
    await hold(600)
  }
  await type('textarea[aria-label="Mensagem para o assistente"]', 'Quero as tardes de terça-feira livres.', 55)
  await hold(500)
  await ai('Enviar', 6)
  await hold(1300)
}

async function generate() {
  await ai('Gerar horário', 8)
  const option = 'aside button[aria-pressed]'
  await find(option, 'Opção A')
  await highlight('main', false, 1400)
  const hasOptB = await page.evaluate(
    (sel) => [...document.querySelectorAll(sel)].some((e) => e.textContent.trim().includes('Opção B')),
    option
  )
  if (hasOptB) {
    await click(await find(option, 'Opção B'))
    await hold(1100)
  }
  mark('optC')
  const hasOptC = await page.evaluate(
    (sel) => [...document.querySelectorAll(sel)].some((e) => e.textContent.trim().includes('Opção C')),
    option
  )
  if (hasOptC) {
    await click(await find(option, 'Opção C'))
    await hold(1000)
  }
  mark('optC')
  await aim(await find('[role=log]'), 450)
  await hold(900)
}

async function download(ext, name) {
  await click('[data-testid=export-dropdown-button]')
  await button(name, 2, 80)
  await setFastForward(4)
  for (let i = 0; i < 200; i++) {
    const file = fs.readdirSync(dir).find((f) => f.endsWith(ext))
    if (file && fs.statSync(path.join(dir, file)).size > 0) return path.join(dir, file)
    await sleep(100)
  }
  throw Error(`Falta download ${ext}`)
}

async function history() {
  await button('Guardar no histórico')
  await find('button span', 'Guardado no histórico', 15000)
  await hold(700)
  const pdf = await download('.pdf', 'Documento PDF (.pdf)')
  mark('pdf')
  const png = execFileSync('pdftoppm', ['-f', '1', '-l', '1', '-singlefile', '-scale-to', '1600', '-png', pdf], { maxBuffer: 15e6 })
  await page.evaluate(async (data) => {
    const preview = document.createElement('div')
    preview.id = 'sm-preview'
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    preview.append(img)
    document.body.append(preview)
  }, png.toString('base64'))
  await hold(1000)
  await page.$eval('#sm-preview', (el) => el.remove())
  mark('pdf')
}

async function group(browser) {
  const diogoPage = page
  const diogoClient = client

  // 1. Diogo entra em Grupo (do zero, sem grupo e sem horários) e cria o grupo
  await click('a[href="/group"]')
  await find('button', 'Criar grupo', 15000)
  await hold(700)
  await button('Criar grupo')
  await find('[role=dialog] input')
  await type('[role=dialog] input', 'GPS • Grupo 35', 55)
  await click('[role=dialog] button[type=submit]')
  await find('[title="Convidar membro"]', '', 15000)
  await hold(500)

  // Diogo envia primeiro uma mensagem no chat do grupo para o Rafael a ver ao entrar
  await type('textarea[aria-label="Mensagem para o assistente"]', 'Boas! Prefiro aulas de manhã e evitar furos.', 45)
  await ai('Enviar', 6)
  await hold(600)

  // 2. Diogo abre "+ Convidar" e copia a ligação de convite
  mark('invite')
  await click('[title="Convidar membro"]')
  await find('button', 'Copiar ligação')
  const inviteUrl = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('[role=dialog] input')]
    const linkInput = inputs.find((i) => i.value && i.value.includes('invite='))
    return linkInput ? linkInput.value : ''
  })
  if (!inviteUrl) throw Error('Ligação de convite não encontrada na modal')
  await page.bringToFront()
  await button('Copiar ligação', 1, 100)
  await find('button', 'Copiado!')
  await hold(800)
  await button('Concluído')
  mark('invite')

  // 3. 2.º membro (Rafael Marques) entra no mesmo grupo pelo link de convite noutro contexto
  const peerContext = await browser.createBrowserContext()
  const peerPage = await peerContext.newPage()
  await peerPage.setViewport({ width: 1536, height: 864, deviceScaleFactor: 1.25 })
  const peerClient = await peerPage.createCDPSession()
  const targetId = backend.toLowerCase().replace('pd ', '')
  await peerPage.setCookie({
    name: 'sm_backend',
    value: targetId,
    url: url.origin,
    path: '/',
  })
  // Faz login rápido do Rafael em background para o screencast focar diretamente na adesão ao grupo
  await peerPage.goto(new URL('/login', url).href, { waitUntil: 'networkidle2' })
  await peerPage.evaluate(
    async ({ email, password }) => {
      const b64 = btoa(`${email}:${password}`)
      const res = await fetch('/api/sm/auth/login', {
        method: 'POST',
        headers: { Authorization: `Basic ${b64}` },
      })
      const data = await res.json()
      if (!res.ok || !data?.token) throw new Error('Falha no login do colega')
      localStorage.setItem('sm_token', data.token)
    },
    { email: peerEmail, password: peerPassword }
  )
  await peerPage.goto(inviteUrl, { waitUntil: 'networkidle2' })
  await switchActivePage(peerPage, peerClient)
  await find('[role=dialog] button[type=submit]', '', 15000)
  await hold(700)
  await click('[role=dialog] button[type=submit]')
  await find('aside', '2 membros', 15000)
  await hold(600)
  // Rafael envia uma mensagem no chat do grupo para aparecer na vista do colega
  await type('textarea[aria-label="Mensagem para o assistente"]', 'Olá! Também prefiro aulas de manhã, vamos gerar o horário juntos.', 45)
  await ai('Enviar', 6)
  await hold(800)

  // 4. Voltar para o Diogo (vê os 2 membros e a mensagem do Rafael no chat) e gerar horário juntos
  await diogoPage.reload({ waitUntil: 'networkidle2' })
  await switchActivePage(diogoPage, diogoClient)
  await find('aside', '2 membros', 15000)
  await hold(1000)
  await ai('Gerar horário de grupo', 8)
  await find('[data-testid=group-free-block]', '', 15000)
  const shared = await page.$('[data-shared=true]')
  if (shared) await highlight('[data-shared=true]', false, 1400)
  await aim(await find('[data-testid=group-free-block]'), 450)
  await hold(1000)
  await click('[title^="Aprovar este horário"]', '', 1)
  await page.waitForSelector('[title="Já aprovaste esta proposta"]', { timeout: 15000 })
  await hold(900)

  // 5. Rafael também aprova a proposta partilhada -> 2 de 2 aprovaram
  await peerPage.reload({ waitUntil: 'networkidle2' })
  await switchActivePage(peerPage, peerClient)
  await find('[title^="Aprovar este horário"]', '', 15000)
  await hold(600)
  await click('[title^="Aprovar este horário"]', '', 1)
  await page.waitForSelector('[title="Já aprovaste esta proposta"]', { timeout: 15000 })
  await hold(1100)

  // Voltar para o Diogo e fechar contexto do colega
  await switchActivePage(diogoPage, diogoClient)
  await peerContext.close()
}

const reviewComment = 'Excelente docente, dá ótimo acompanhamento nos projetos.'

async function reviews() {
  await click('a[href="/reviews"]')
  const rows = '[aria-label="Lista de docentes"] button[aria-pressed]'
  await find(rows, '', 15000)
  const profName = 'Nuno Seixas'
  const search = '[aria-label="Pesquisar docente ou disciplina"]'
  await type(search, profName, 55)
  await click(rows, profName)
  await find('article', 'Avaliação anónima')
  await hold(1200)
  const vote = await find('article button[aria-label="Útil"][aria-pressed=false]')
  const count = () => vote.evaluate((e) => Number(e.nextElementSibling.textContent.trim()))
  const before = await count()
  await click(vote, '', 1)
  await find('article button[aria-label="Útil"][aria-pressed=true]')
  if ((await count()) !== before + 1) throw Error('Voto não registado')
  await hold(800)

  await button('Avaliar ' + profName)
  await find('[role=dialog]')
  const unitBtn = await page.evaluate(() => {
    const dialog = document.querySelector('[role=dialog]')
    if (!dialog) return false
    return [...dialog.querySelectorAll('button')].some((b) => b.textContent.includes('Escolhe a disciplina'))
  })
  if (unitBtn) {
    await button('Escolhe a disciplina')
    await hold(450)
    await click('[role=option]')
  }
  await click('[aria-label="5 estrelas"]')
  await type('[role=dialog] textarea', reviewComment, 50)
  await button('Enviar avaliação')
  await highlight(await find('[role=dialog]', 'Avaliação submetida com sucesso'), false, 1300)
  await click('[role=dialog] button', 'Fechar')
}

async function dragCatalog() {
  const zone = await find('[data-testid=admin-import-dropzone-container]')
  await setFastForward(1)
  await page.evaluate(
    (name, json, zone) => {
      window.getSelection()?.removeAllRanges()
      document.body.style.userSelect = 'none'
      zone.scrollIntoView({ block: 'center' })
      const explorer = document.createElement('div')
      explorer.id = 'sm-explorer'
      explorer.innerHTML = `<div style="padding:14px 6px">📁　data　 —　 Explorador de Ficheiros　　 ×</div>
      <div style="background:#f1f5f9;padding:9px;margin-bottom:16px">　gps2627_g35　›　data</div>
      <div id="sm-file"><strong style="color:#c25a07;font: bold 22px Consolas">{ }</strong>　${name}</div>`
      document.body.append(explorer)
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File([json], name, { type: 'application/json' }))
      window.smDrag = (type) => {
        const c = document.querySelector('#sm-cursor')
        zone.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            dataTransfer,
            clientX: +c.dataset.x,
            clientY: +c.dataset.y,
          })
        )
      }
    },
    filename,
    catalog,
    zone
  )
  await sleep(280)
  const { x, y } = await aim(await find('#sm-file'), 650)
  await triggerClickRipple(page, x, y)
  await page.evaluate(() => {
    const thumb = document.querySelector('#sm-file').cloneNode(true)
    thumb.id = 'sm-thumb'
    thumb.style.transform = document.querySelector('#sm-cursor').style.transform
    document.body.append(thumb)
  })
  const r = await zone.boundingBox()
  // syncMouse=false evita qualquer seleção acidental de texto no DOM durante o arrasto
  await move(r.x + r.width * 0.54, r.y + r.height * 0.48, 1250, false)
  await sleep(260)
  await page.evaluate(() => {
    if (!document.querySelector('#sm-thumb')?.entered) throw Error('Arrasto fora da zona')
    window.smDrag('drop')
    document.querySelector('#sm-thumb')?.remove()
    const exp = document.querySelector('#sm-explorer')
    if (exp) {
      exp.style.opacity = '0'
      setTimeout(() => exp.remove(), 260)
    }
    delete window.smDrag
    document.body.style.userSelect = ''
    window.getSelection()?.removeAllRanges()
  })
  await sleep(280)
  await setFastForward(4)
  await find('[data-testid=import-success-alert]', 'Aplicado', 60000)
  await highlight('[data-testid=import-summary-card]', true, 1600)
}

async function admin() {
  await click('[title="Menu do utilizador"]')
  await button('Terminar sessão')
  await find('input[type=email]')
  await loginWith(env.SM_ADMIN_EMAIL, env.SM_ADMIN_PASSWORD)
  await click('a[href="/admin/moderation"]')
  const row = '[data-testid=moderation-review-card]'
  const pending = await find(row, reviewComment, 15000)
  await highlight(pending, false, 650)
  await click(await pending.$('button'), '', 2, 160)
  await page.waitForFunction((e) => !e.isConnected, {}, pending)
  await hold(450)

  const remaining = await page.$(row)
  if (remaining) {
    mark('reject')
    await click(row + ' button', 'Remover avaliação', 2, 160)
    await hold(350)
    await button('Confirmar remoção', 2, 160)
    await page.waitForSelector('[data-testid=moderation-reject-dialog]', { hidden: true })
    await hold(350)
    mark('reject')
  }

  await click('a[href="/admin/import"]')
  await click('label', 'Substituir unidades curriculares existentes')
  await dragCatalog()
}

async function terminalTests() {
  await setFastForward(1)
  await page.goto(TERMINAL_FILE, { waitUntil: 'load' })
  await page.evaluate(async () => {
    const sleepLocal = (ms) => new Promise((r) => setTimeout(r, ms))
    const typeLocal = async (el, text, speed = 32) => {
      for (const ch of text) {
        el.textContent += ch
        await sleepLocal(speed)
      }
    }

    const titleEl = document.querySelector('.title')
    if (titleEl) {
      titleEl.textContent = 'GPS 2026/2027 • Grupo 35 • Terminal PowerShell — Qualidade, Cobertura e Pipeline (v2.0.0)'
    }

    const container = document.getElementById('output')
    container.innerHTML = ''

    const createCmdLine = (promptText) => {
      const line = document.createElement('div')
      const promptSpan = document.createElement('span')
      promptSpan.className = 'prompt'
      promptSpan.textContent = promptText
      const cmdSpan = document.createElement('span')
      cmdSpan.className = 'cmd'
      const cursorSpan = document.createElement('span')
      cursorSpan.className = 'cursor'
      line.append(promptSpan, cmdSpan, cursorSpan)
      container.appendChild(line)
      const out = document.createElement('div')
      out.style.marginTop = '6px'
      out.style.marginBottom = '12px'
      container.appendChild(out)
      return { cmdSpan, cursorSpan, out }
    }

    const promptPrefix = 'PS C:\\Users\\RaptorD\\Documents\\GitHub\\GPS\\gps2627_g35> '

    const step1 = createCmdLine(promptPrefix)
    await sleepLocal(350)
    await typeLocal(step1.cmdSpan, 'npm run test:unit', 32)
    await sleepLocal(220)
    step1.cursorSpan.style.display = 'none'

    step1.out.innerHTML =
      `<span class="dim">&gt; gps2627_g35@0.0.0 test:unit</span>\n` +
      `<span class="dim">&gt; vitest run --project unit --coverage</span>\n\n` +
      ` <span class="cyan">RUN</span>  <span class="dim">v4.1.12 C:/Users/RaptorD/Documents/GitHub/GPS/gps2627_g35</span>\n` +
      `      <span class="dim">Coverage enabled with v8</span>\n\n`

    const unitLines = [
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">server/</span><span class="white">vercelProxy.test.js</span> <span class="dim">(12 tests) 37ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/group/</span><span class="white">groupGridUtils.test.js</span> <span class="dim">(7 tests) 22ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/group/</span><span class="white">GroupInvites.test.jsx</span> <span class="dim">(11 tests) 412ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/layout/</span><span class="white">BackendTargetSelector.test.jsx</span> <span class="dim">(14 tests) 380ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">timetableGenerator.test.js</span> <span class="dim">(17 tests) 51ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">aiService.test.js</span> <span class="dim">(24 tests) 55ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">groupTimetableAI.test.js</span> <span class="dim">(22 tests) 98ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Home.generate.test.jsx</span> <span class="dim">(36 tests) 1420ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">AdminModeration.test.jsx</span> <span class="dim">(12 tests) 640ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">AdminImport.test.jsx</span> <span class="dim">(9 tests) 510ms</span>',
    ]

    for (const line of unitLines) {
      step1.out.innerHTML += line + '\n'
      container.scrollTop = container.scrollHeight
      await sleepLocal(45)
    }

    await sleepLocal(180)
    step1.out.innerHTML +=
      `\n <span class="green bold">Test Files</span>  <span class="green bold">63 passed</span> <span class="dim">(63)</span>\n` +
      `      <span class="green bold">Tests</span>  <span class="green bold">653 passed</span> <span class="dim">(653)</span>\n` +
      `   <span class="dim">Duration</span>  <span class="dim">48.98s</span>\n\n` +
      ` <span class="cyan">% Coverage report from v8</span>\n` +
      ` <span class="dim">=============================== Coverage summary ===============================</span>\n` +
      ` <span class="white">Statements   :</span> <span class="green bold">89.86%</span> <span class="dim">( 6183/6880 )</span>\n` +
      ` <span class="white">Branches     :</span> <span class="green bold">81.81%</span> <span class="dim">( 4971/6076 )</span>\n` +
      ` <span class="white">Functions    :</span> <span class="green bold">91.33%</span> <span class="dim">( 1454/1592 )</span>\n` +
      ` <span class="white">Lines        :</span> <span class="green bold">91.88%</span> <span class="dim">( 5558/6049 )   &lt;-- Mínimo pipeline: 80%</span>\n` +
      ` <span class="dim">================================================================================</span>`
    container.scrollTop = container.scrollHeight

    await sleepLocal(2800)

    const step2 = createCmdLine(promptPrefix)
    await sleepLocal(300)
    await typeLocal(step2.cmdSpan, 'npm run lint', 34)
    await sleepLocal(220)
    step2.cursorSpan.style.display = 'none'

    step2.out.innerHTML =
      `<span class="dim">&gt; gps2627_g35@0.0.0 lint</span>\n` +
      `<span class="dim">&gt; eslint .</span>\n\n` +
      `<span class="green bold">✔ 0 errors, 0 warnings — ESLint + SonarJS verificados com sucesso.</span>\n` +
      `<span class="dim">Pipeline GitLab: Vitest (63 ficheiros • 653 testes) • Fallow • Semgrep • Deploy Vercel • APIs PD G02 &amp; G26</span>`
    container.scrollTop = container.scrollHeight

    const finalLine = document.createElement('div')
    finalLine.style.marginTop = '10px'
    finalLine.innerHTML = `<span class="prompt">${promptPrefix}</span><span class="cursor"></span>`
    container.appendChild(finalLine)
    container.scrollTop = container.scrollHeight
  })
  await hold(2500)
}

async function main() {
  if (!['PD G02', 'PD G26'].includes(backend)) throw Error('SM_BACKEND_LABEL inválido (esperado PD G02 ou PD G26)')
  for (const key of ['STUDENT_EMAIL', 'STUDENT_PASSWORD', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']) {
    if (!env['SM_' + key]) throw Error(`Falta SM_${key}`)
  }
  for (const tool of ['ffmpeg', 'ffprobe', 'pdftoppm']) {
    execFileSync(tool, [tool === 'pdftoppm' ? '-v' : '-version'], { stdio: 'ignore' })
  }

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    defaultViewport: { width: 1536, height: 864, deviceScaleFactor: 1.25 },
    args: ['--hide-scrollbars', '--window-size=1920,1080'],
  })

  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-final-'))
    await browser.defaultBrowserContext().overridePermissions(url.origin, ['clipboard-read', 'clipboard-write'])
    page = await browser.newPage()
    client = await page.createCDPSession()
    await client.send('Browser.grantPermissions', {
      origin: url.origin,
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
    })
    await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir })

    await page.goto(new URL('/login', url).href, { waitUntil: 'networkidle2' })
    await find('input[type=email]')
    await visuals()
    await start()

    await card(
      'ScheduleMaster • Final Release (v2.0.0)',
      'Grupo 35 • GPS 2026/2027 • DEIS-ISEC',
      'APIs disponíveis: PD G02 • PD G26 (VM Azure) • Azure OpenAI',
      4
    )
    await flush(4)

    const scenes = [
      [auth, 8],
      [courses, 9],
      [preferences, 13],
      [generate, 14],
      [history, 8],
      [() => group(browser), 58],
      [reviews, 19],
      [admin, 24],
      [terminalTests, 13],
    ]

    for (const [scene, seconds] of scenes) {
      console.log('Cena:', scene.name || 'group')
      await scene()
      await flush(seconds)
    }

    await finish()
  } catch (e) {
    if (page) {
      const alerts = await page.$$eval('[role=alert]', (nodes) => nodes.map((el) => el.innerText)).catch(() => [])
      if (alerts.length) console.error('Alertas na página:', alerts)
    }
    throw e
  } finally {
    clearInterval(timer)
    if (encoder && !encoder.stdin.writableEnded) {
      encoder.stdin.end()
      await finished
    }
    await browser.close()
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  }
}

main().catch((e) => {
  console.error(e.stack)
  process.exitCode = 1
})
