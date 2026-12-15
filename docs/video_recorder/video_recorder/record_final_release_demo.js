'use strict'
const puppeteer = require('puppeteer-core')
const {spawn,execFileSync} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const env = process.env
const url = new URL(env.SM_APP_URL || 'http://localhost:5173')
const backend = env.SM_BACKEND_LABEL || 'Mock'
const mock = backend === 'Mock'
const services = mock ? 'Mock (teste)' : `Real: Backend ${backend} (Azure VM) • Azure OpenAI`
const output = path.resolve(env.SM_OUTPUT || path.join(__dirname,'..','ScheduleMaster_Final_Release_Demo.mp4'))
const filename = 'horarios-2026-2027-s1-LEI.json'
const catalog = fs.readFileSync(path.join(__dirname,'..','gps2627_g35','data',filename),'utf8')
const fps = 30
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
let page, client, dir, encoder, finished, timer, latest
let speed = 1, elapsed = 0, last = 0, frames = [], written = 0
const pauses = [], cuts = {}
const probe = file => Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file],{encoding:'utf8'}))

// Relógio do vídeo independente da cadência variável do screencast.
// Repetir a última imagem em ecrãs estáticos e descartar as intermédias a ×N.
function tick(){
  const now = performance.now()
  elapsed += (now-last)/speed
  last = now
  while(latest && frames.length < Math.floor(elapsed*fps/1000)) frames.push(latest)
}
async function start(){
  client.on('Page.screencastFrame',({data,sessionId})=>{
    latest = Buffer.from(data,'base64')
    client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  })
  await client.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:1920,maxHeight:1080,everyNthFrame:1})
  while(!latest) await sleep(20)
  encoder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dir,'take.mp4')],{stdio:['pipe','ignore','inherit']})
  finished = once(encoder,'close')
  last = performance.now()
  timer = setInterval(tick,12)
}
// Reservar tempo de leitura nos resultados, repartido ao longo de cada capítulo.
// Não mudar a velocidade das ações nem prolongar as esperas de rede.
async function hold(ms=1200,weight=1){
  await setFastForward(1)
  await sleep(ms)
  tick()
  if(weight) pauses.push({i:frames.length-1,weight})
}
function mark(name){tick();(cuts[name] ||= []).push({i:frames.length})}
async function flush(seconds){
  clearInterval(timer)
  tick()
  let spare = seconds*fps-frames.length
  console.log('Tempo de ação:',(frames.length/fps).toFixed(2))
  if(spare<0 && !pauses.length) frames.length=seconds*fps
  if(spare<0 && pauses.length){
    // Retirar tempos mortos entre ações, preservando as pausas dos resultados.
    const markers=[...pauses,...Object.values(cuts).flat().filter(p=>p.at===undefined)]
    let end=frames.length
    while(end>0 && spare<0){
      let start=end-1
      while(start>0 && frames[start-1]===frames[end-1]) start--
      if(!pauses.some(p=>p.i>=start && p.i<end)){
        const remove=Math.min(-spare,Math.max(0,end-start-8))
        frames.splice(start,remove)
        for(const m of markers) if(m.i>start) m.i=Math.max(start,m.i-remove)
        spare+=remove
      }
      end=start
    }
  }
  if(!pauses.length) pauses.push({i:frames.length-1,weight:1})
  let total=pauses.reduce((sum,p)=>sum+p.weight,0)
  for(const p of pauses){
    p.extra=Math.max(0,Math.round(spare*p.weight/total))
    spare-=p.extra
    total-=p.weight
  }
  for(const point of Object.values(cuts).flat()){
    if(point.at===undefined) point.at=(written+point.i+pauses.filter(p=>p.i<point.i).reduce((n,p)=>n+p.extra,0))/fps
  }
  for(let i=0;i<frames.length;i++){
    let count=1
    while(pauses[0]?.i===i) count+=pauses.shift().extra
    while(count--){
      if(!encoder.stdin.write(frames[i])) await once(encoder.stdin,'drain')
      written++
    }
  }
  console.log(`Montado até ${(written/fps).toFixed(2)} s`)
  frames=[]
  elapsed=0
  last=performance.now()
  timer=setInterval(tick,12)
}
async function finish(){
  clearInterval(timer)
  await client.send('Page.stopScreencast')
  encoder.stdin.end()
  if((await finished)[0]!==0) throw Error('Falha no ffmpeg')
  const raw=path.join(dir,'take.mp4')
  let file=raw
  const exclude=[]
  for(const key of ['pdf','filter','reject','import']){
    if(probe(file)<180) break
    const [a,b]=cuts[key]
    exclude.push(`between(t,${a.at},${b.at-0.001})`)
    file=path.join(dir,`${key}.mp4`)
    console.log('Corte:',key)
    execFileSync('ffmpeg',['-loglevel','error','-i',raw,'-vf',`select='not(${exclude.join('+')})',setpts=N/${fps}/TB`,'-c:v','libx264','-crf','16','-preset','veryfast','-movflags','+faststart',file])
  }
  if(!(probe(file)<180)) throw Error('Duração excessiva mesmo após os quatro cortes')
  fs.copyFileSync(file,output)
  console.log(output,probe(output),'s')
}
async function setFastForward(n){
  if(speed===n) return
  tick()
  speed=n
  await page.evaluate(n=>{
    const badge=document.querySelector('#sm-speed')
    if(n>1) badge.textContent=`×${n}`
    badge.style.opacity=n>1?'1':'0'
    badge.style.transitionDuration=`${n*120}ms`
  },n)
}
async function visuals(x=960,y=540){
  await setupCleanVisualCursor(page,x,y)
  await page.evaluate(()=>{
    document.body.insertAdjacentHTML('beforeend',`<div id="sm-speed"></div><div id="sm-caption"></div>`)
    const css=document.createElement('style')
    css.textContent=`
    #sm-speed,#sm-caption,#sm-card,#sm-explorer,#sm-thumb,#sm-preview{position:fixed;pointer-events:none;z-index:2147483640;font-family:"Segoe UI",sans-serif}
    #sm-speed,#sm-caption{color:white;opacity:0;transition:opacity .15s;background:#181b36ed;box-shadow:0 6px 22px #15163826}
    #sm-speed{top:72px;right:26px;padding:6px 16px;border-radius:22px;font:bold 22px "Segoe UI";z-index:2147483644}
    #sm-caption{bottom:22px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:12px 24px;font-size:23px;border-radius:12px;z-index:2147483643}
    #sm-card{inset:0;display:grid;place-content:center;justify-items:center;gap:26px;background:radial-gradient(ellipse at top left,#e0e7ff,transparent 65%),#f8fafc;color:#18183c;font-weight:650;font-size:48px;letter-spacing:-1px;text-align:center}
    #sm-card small{font-size:29px;font-weight:450;letter-spacing:0;color:#46496c}
    #sm-card b{font-size:24px;color:#4338ca;letter-spacing:0}
    #sm-card:before{content:"SM";background:#4f46e5;color:white;border-radius:25px;padding:20px;box-shadow:0 12px 35px #4338ca32;font-size:40px;margin-bottom:12px}
    body:has(#sm-card) #sm-cursor{visibility:hidden}
    #sm-explorer,#sm-thumb{border:1px solid #cbd5e1;border-radius:12px;background:white;color:#182031;box-shadow:0 16px 54px #10193f40;font-size:18px}
    #sm-explorer{left:54px;bottom:65px;width:460px;padding:0 14px 36px}
    #sm-file,#sm-thumb{background:#e2efff;padding:14px;border:1px solid #90bff9;border-radius:6px}
    #sm-thumb{left:14px;top:15px;opacity:.76}
    #sm-preview{inset:0;background:#171924de;display:grid;place-items:center}
    #sm-preview img{max-height:88vh;max-width:90vw}
    `
    document.head.append(css)
  })
}
async function caption(line=''){
  await page.evaluate(line=>{
    const el=document.querySelector('#sm-caption')
    el.textContent=line
    el.style.opacity=line?1:0
  },line)
}
async function card(title,sub='',seconds=.6){
  await setFastForward(1)
  await caption()
  await page.evaluate((title,sub,services,seconds)=>{
    const el=document.createElement('div')
    el.id='sm-card'
    el.textContent=title
    if(sub){
      const detail=document.createElement('small'), label=document.createElement('b')
      detail.textContent=sub
      label.textContent=services
      el.append(detail,label)
    }
    document.body.append(el)
    const offset=sub ? .06 : .22
    el.animate([{opacity:0},{opacity:1,offset},{opacity:1,offset:1-offset},{opacity:0}],{duration:seconds*1000,fill:'forwards'})
  },title,sub,services,seconds)
  await sleep(seconds*1000)
  await page.$eval('#sm-card',e=>e.remove())
}
async function move(x,y,ms=650){
  await page.evaluate((x,y,ms)=>new Promise(resolve=>{
    const c=document.querySelector('#sm-cursor'), thumb=document.querySelector('#sm-thumb')
    const sx=+c.dataset.x,sy=+c.dataset.y,t0=performance.now()
    const draw=now=>{
      const t=Math.max(0,Math.min(1,(now-t0)/ms)),u=t*t*(3-2*t)
      const arc=Math.sin(Math.PI*u)*.11
      c.dataset.x=sx+(x-sx)*u+(y-sy)*arc
      c.dataset.y=sy+(y-sy)*u-(x-sx)*arc
      c.style.transform=`translate(${c.dataset.x}px,${c.dataset.y}px)`
      if(thumb){
        thumb.style.transform=c.style.transform
        const zone=document.querySelector('[data-testid="admin-import-dropzone-container"]')
        const r=zone.getBoundingClientRect()
        if(+c.dataset.x>=r.left && +c.dataset.x<=r.right && +c.dataset.y>=r.top && +c.dataset.y<=r.bottom){
          if(!thumb.entered) window.smDrag('dragenter')
          thumb.entered=true
          window.smDrag('dragover')
        }
      }
      if(t<1) requestAnimationFrame(draw)
      else resolve()
    }
    requestAnimationFrame(draw)
  }),x,y,ms)
  await page.mouse.move(x,y)
  await sleep(150)
}
async function find(sel,txt='',timeout=10000){
  try{
    return await page.waitForFunction((sel,txt)=>[...document.querySelectorAll(sel)].find(e=>e.getClientRects().length && !e.disabled && e.textContent.trim().includes(txt)),{timeout,polling:80},sel,txt)
  }catch{throw Error(`Elemento indisponível: ${sel} ${txt}`)}
}
async function aim(el,ms){
  if(await el.evaluate(e=>{
    const r=e.getBoundingClientRect()
    if(!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))){
      e.scrollIntoView({block:'center',behavior:'smooth'})
      return true
    }
  })) await sleep(1050)
  const r=await el.boundingBox()
  const x=r.x+r.width/2,y=r.y+r.height/2
  await move(x,y,ms)
  return {x,y}
}
async function click(sel,txt='',n=2,delay=270){
  await setFastForward(n)
  const el=typeof sel==='string'?await find(sel,txt):sel
  const {x,y}=await aim(el, n===1?420:540)
  await triggerClickRipple(page,x,y)
  await page.mouse.click(x,y)
  await sleep(delay)
}
const button=(txt,n,delay)=>click('button',txt,n,delay)
async function type(sel,value,delay=65){
  await click(sel,'',2,100)
  await page.keyboard.type(value,{delay})
  await sleep(170)
}
async function highlight(sel,zoom=false,ms=1500){
  await setFastForward(1)
  const el=typeof sel==='string'?await find(sel):sel
  await el.evaluate((el,zoom)=>{
    el.scrollIntoView({block:'nearest'})
    const targets=el.dataset.shared?[...document.querySelectorAll('[data-shared=true]')]:[el]
    for(const node of targets) node.animate([{boxShadow:'none'},{boxShadow:'inset 0 0 0 4px #6366f1,0 0 22px #6366f166',offset:.2},{boxShadow:'inset 0 0 0 4px #6366f1',offset:.8},{boxShadow:'none'}],1000)
    if(zoom) el.animate([{transform:'scale(1)'},{transform:'scale(1.075)',offset:.4},{transform:'scale(1.075)',offset:.65},{transform:'scale(1)'}],{duration:1350,easing:'ease-in-out'})
  },zoom)
  await hold(ms)
}

async function setupCleanVisualCursor(page, initialX = 768, initialY = 432) {
  await page.evaluate(
    ({ ix, iy }) => {
      let style = document.getElementById('sm-cursor-styles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'sm-cursor-styles';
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
        `;
        document.head.appendChild(style);
      }

      let cursor = document.getElementById('sm-cursor');
      if (!cursor) {
        cursor = document.createElement('div');
        cursor.id = 'sm-cursor';
        cursor.setAttribute('data-x', String(ix));
        cursor.setAttribute('data-y', String(iy));
        cursor.innerHTML = `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M4 3L18 13L11.5 14L8.5 21L6 20L8.5 13.5L4 10V3Z" fill="white" stroke="#12131a" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
        `;
        document.body.appendChild(cursor);
      }
    },
    { ix: initialX, iy: initialY }
  );
}

async function triggerClickRipple(page, x, y) {
  await page.evaluate(
    (rx, ry) => {
      const ripple = document.createElement('div');
      ripple.className = 'sm-click-ripple';
      ripple.style.left = `${rx}px`;
      ripple.style.top = `${ry}px`;
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 430);
    },
    x,
    y
  );
}


async function login(role){
  await type('input[type=email]',env[`SM_${role}_EMAIL`],40)
  await type('input[type=password]',env[`SM_${role}_PASSWORD`],40)
  await click('button[type=submit]')
  await find('[title="Menu do utilizador"]')

}
async function auth(){
  await card('Entrar • US01 • US02')
  await caption(mock?services:`Escolhemos o backend real do grupo ${backend}, sem recompilar a app.`)
  const selector='button[aria-label="Selecionar ambiente"]'
  if(!mock || await page.$(selector)){
    await click(selector,'',1)
    const choice=await find('[data-testid^="backend-target-"]',backend)
    const active=await choice.evaluate(e=>e.getAttribute('aria-pressed')==='true')
    await hold(900)
    if(active) await click(choice,'',1)
    else{
      const {x,y}=await aim(choice)
      await triggerClickRipple(page,x,y)
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.mouse.click(x,y)])
      await visuals(x,y)
      await find(selector)
      const actual=await page.evaluate(async()=> (await (await fetch('/api/backend-target',{headers:{'x-sm-selection-only':'1'}})).json()).activeTarget)
      if(actual!==backend.toLowerCase().replace('pd ','')) throw Error('Backend incorreto')
    }
  }
  await hold(650)
  await caption()
  await button('Criar Conta')
  await click('button[type=submit]')
  await find('form','O email é obrigatório')
  await hold(1000)
  await type('[name=email]','demo@example.org')
  await click('button[type=submit]')
  await find('form','@isec.pt válido')
  await caption('Só emails institucionais.')
  await hold(1100)
  await caption()
  await button('Iniciar Sessão')
  await login('STUDENT')
  await hold(900)
}
async function courses(){
  await card('Escolher UCs • US03')
  await button('Gerir UCs')
  await type('[aria-label="Pesquisar unidades curriculares"]','GPS',170)
  await hold(850)
  await click('[role=dialog] button','3º')
  await click('[role=dialog] button','1º Sem')
  await click('[title="Limpar pesquisa"]')
  await caption('Catálogo oficial da LEI 2026/2027'+(mock?'.':', vindo da API PD.'))
  for(const code of ['GPS','PD','PWEB','EST. DADOS','AM']){
    const sel=`[aria-label="Selecionar ${code}"]`
    await click(sel,'',1,110)
    await find(sel+':checked')
  }
  await hold(1000)
  await caption()
  await button('Confirmar Seleção')
  await hold(650)
}
const comment='Explicações claras e bom acompanhamento nas aulas práticas.'
async function reviews(){
  await card('Avaliar docentes • US10 • US11 • US12')
  await click('a[href="/reviews"]')
  const rows='[aria-label="Lista de docentes"] button[aria-pressed]'
  await find(rows)
  const [rated,empty]=await page.evaluate(async()=>{
    const {reviewService}=await import('/src/services/reviewService.js')
    const list=await reviewService.getAllProfessors()
    const rated=list.find(p=>p.reviewCount>0)
    return [rated?.name,list.find(p=>p.id!==rated?.id && !p.curricularUnits?.length && !p.unitCode && !p.unitName)?.name]
  })
  if(!rated || !empty) throw Error('Falta docente com avaliações ou sem UCs')
  const search='[aria-label="Pesquisar docente ou disciplina"]'
  await type(search,rated)
  await click(rows,rated)
  await find('article','Avaliação anónima')
  await caption('Nunca aparece o nome nem o número do aluno.')
  await hold(1500)
  const vote=await find('article button[aria-label="Útil"][aria-pressed=false]')
  const count=()=>vote.evaluate(e=>Number(e.nextElementSibling.textContent.trim()))
  const before=await count()
  await click(vote,'',1)
  await find('article button[aria-label="Útil"][aria-pressed=true]')
  if(await count()!==before+1) throw Error('Voto não registado')
  await hold()
  await caption()
  await click('[aria-label="Limpar pesquisa"]')
  await type(search,empty)
  await click(rows,empty)
  await hold()
  await button('Avaliar '+empty)
  await find('[role=dialog]','Escolhe a disciplina')
  await hold()
  await button('Escolhe a disciplina')
  await hold(950)
  await click('[role=option]','(GPS)')
  await click('[aria-label="4 estrelas"]')
  await hold(900)
  await type('[role=dialog] textarea',comment,95)
  await hold(850)
  await button('Enviar avaliação')
  await highlight(await find('[role=dialog]','Avaliação submetida com sucesso'))
  await click('[role=dialog] button','Fechar')
}
async function dragCatalog(){
  const zone=await find('[data-testid=admin-import-dropzone-container]')
  await setFastForward(1)
  await page.evaluate((name,json,zone)=>{
    zone.scrollIntoView({block:'center'})
    const explorer=document.createElement('div')
    explorer.id='sm-explorer'
    explorer.innerHTML=`<div style="padding:14px 6px">📁　data　 —　 Explorador de Ficheiros　　 ×</div>
    <div style="background:#f1f5f9;padding:9px;margin-bottom:16px">　gps2627_g35　›　data</div>
    <div id="sm-file"><strong style="color:#c25a07;font: bold 22px Consolas">{ }</strong>　${name}</div>`
    document.body.append(explorer)
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File([json],name,{type:'application/json'}))
    window.smDrag=type=>{
      const c=document.querySelector('#sm-cursor')
      zone.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer,clientX:+c.dataset.x,clientY:+c.dataset.y}))
    }
  },filename,catalog,zone)
  await sleep(280)
  const {x,y}=await aim(await find('#sm-file'),750)
  await triggerClickRipple(page,x,y)
  await page.mouse.down()
  await page.evaluate(()=>{
    const thumb=document.querySelector('#sm-file').cloneNode(true)
    thumb.id='sm-thumb'
    thumb.style.transform=document.querySelector('#sm-cursor').style.transform
    document.body.append(thumb)
  })
  const r=await zone.boundingBox()
  await move(r.x+r.width*.56,r.y+r.height*.46,1330)
  await sleep(330)
  await page.mouse.up()
  await page.evaluate(()=>{
    if(!document.querySelector('#sm-thumb').entered) throw Error('Arrasto fora da zona')
    window.smDrag('drop')
    document.querySelector('#sm-thumb').remove()
    document.querySelector('#sm-explorer').remove()
    delete window.smDrag
  })
  await setFastForward(4)
  await find('[data-testid=import-success-alert]','Aplicado',60000)
  await highlight('[data-testid=import-summary-card]',true,1700)
}
async function admin(){
  await card('Administrador • US14 • US13')
  await click('[title="Menu do utilizador"]')
  await button('Terminar sessão')
  await login('ADMIN')
  await click('a[href="/admin/moderation"]')
  const row='[data-testid=moderation-review-card]'
  const pending=await find(row,comment)
  await highlight(pending)
  await caption('Aprovada, fica logo pública e atualiza a média do docente.')
  await click(await pending.$('button'),'',1)
  await page.waitForFunction(e=>!e.isConnected,{},pending)
  await hold(1100)
  await caption()
  mark('reject')
  await click(row+' button','Remover avaliação')
  await hold(900)
  await button('Confirmar remoção')
  await page.waitForSelector('[data-testid=moderation-reject-dialog]',{hidden:true})
  await hold(750)
  mark('reject')
  mark('import')
  await click('a[href="/admin/import"]')
  await click('label','Substituir unidades curriculares existentes')
  await dragCatalog()
  mark('import')
}

async function ai(label,n){
  await button(label,2,260)
  await setFastForward(n)
  const busy='[role=log] [role=status]'
  tick()
  const from=frames.length
  await page.waitForSelector(busy,{hidden:true,timeout:150000})
  tick()
  if(frames.length-from>3*fps){
    frames.splice(from+fps,frames.length-from-3*fps)
    elapsed=frames.length*1000/fps
  }
  const error=await page.$('[role=log] [role=alert]')
  if(error) throw Error(await error.evaluate(e=>e.innerText))
  await setFastForward(1)
}
async function preferences(){
  await card('Preferências e linguagem natural • US04 • US06')
  for(const pref of ['Priorizar manhãs','Sextas sem aulas']){
    await click('aside label',pref)
    await hold(900)
  }
  await type('textarea[aria-label="Mensagem para o assistente"]','Quero as tardes de quarta livres e prefiro o professor Nuno Seixas em GPS.',140)
  await hold(1250)
  await caption('O pedido vai para o Azure OpenAI pelo servidor. A chave nunca chega ao browser.')
  await ai('Enviar',6)
  await hold(2000)
  await caption()
}
async function generate(){
  await card('Gerar horários • US05 • US06')
  await ai('Gerar horário',8)
  const option='aside button[aria-pressed]'
  await find(option,'Opção A')
  await highlight('main',true,2000)
  await aim(await find(option,'Opção A'),850)
  await hold(1350)
  await caption('Cada proposta é validada contra o catálogo.')
  for(const letter of ['B','C']){
    const el=await find(option,'Opção '+letter)
    await click(el)
    await hold(1600)
    await aim(await find('main .grid'),900)
    await hold(950)
    await caption(letter==='B'?'Turnos inventados ou sobreposições não pedidas são corrigidos automaticamente.':'')
  }
  await aim(await find('[role=log]'))
  await hold(1000,0)
}
async function download(ext,name){
  await click('[data-testid=export-dropdown-button]')
  await button(name,2,60)
  await setFastForward(4)
  for(let i=0;i<200;i++){
    const file=fs.readdirSync(dir).find(f=>f.endsWith(ext))
    if(file && fs.statSync(path.join(dir,file)).size>0) return path.join(dir,file)
    await sleep(100)
  }
  throw Error(`Falta download ${ext}`)
}
async function history(){
  await card('Guardar e exportar • US07')
  // A interface gera o título automaticamente. Alterar apenas o título no POST
  // seguinte, preservando o pedido e a resposta efetivos do serviço.
  await page.evaluate(()=>{
    const original=window.fetch
    window.fetch=function(input,init){
      if(init?.method==='POST' && String(input).endsWith('/api/sm/schedules')){
        window.fetch=original
        init={...init,body:JSON.stringify({...JSON.parse(init.body),title:'Final'})}
      }
      return original.call(window,input,init)
    }
  })
  await button('Guardar no histórico')
  await find('button span','Guardado no histórico')
  await find('[aria-label="Carregar horário Final"]')
  await hold(1500)
  await caption('Exportação para .ics, .pdf e .png.')
  await download('.ics','Calendar (.ics)')
  await hold(900)
  const pdf=await download('.pdf','Documento PDF (.pdf)')
  await caption()
  mark('pdf')
  const png=execFileSync('pdftoppm',['-f','1','-l','1','-singlefile','-scale-to','1600','-png',pdf],{maxBuffer:15e6})
  await page.evaluate(async data=>{
    const preview=document.createElement('div')
    preview.id='sm-preview'
    const img=new Image()
    img.src='data:image/png;base64,'+data
    await img.decode()
    preview.append(img)
    document.body.append(preview)
  },png.toString('base64'))
  await hold(1050,0)
  await page.$eval('#sm-preview',el=>el.remove())
  mark('pdf')
  await hold(750)
}
async function group(){
  await card('Grupo • US08 • US09')
  await click('a[href="/group"]')
  await find('[title="Convidar membro"]')
  await hold(1500)
  await click('[aria-label="Ver membros do grupo"]')
  await hold(1350)
  await click('[role=dialog] button','Fechar')
  await click('[title="Convidar membro"]')
  await find('button','Copiar ligação')
  await hold(1100)
  if(!mock) await caption('A ligação já leva o backend escolhido e funciona com PD G02 e PD G26.')
  await button('Copiar ligação',1,100)
  await find('button','Copiado!')
  if(!await page.evaluate(async()=>await navigator.clipboard.readText()===document.querySelector('[data-testid=invite-link-input]').value)) throw Error('Ligação não copiada')
  await hold(1000,0)
  await caption()
  await button('Concluído')
  await ai('Gerar horário de grupo',8)
  await find('[data-testid=group-free-block]')
  await highlight('[data-shared=true]',false,2000)
  await aim(await find('[data-testid=group-free-block]'))
  await caption('Livre para todos')
  await hold(1300)
  await caption()
  mark('filter')
  for(let i=0;i<2;i++){
    await click('label','Mostrar só aulas em comum')
    await hold(1100)
  }
  mark('filter')
  await caption('Cada membro aprova e a proposta fica partilhada pela API.')
  await click('[data-testid=group-sidebar] .shadow-2xs > div > button[title^="Aprovar este horário"]','',1)
  await page.waitForSelector('[data-testid=group-sidebar] .shadow-2xs > div > button[title="Já aprovaste esta proposta"]',{timeout:15000})
  await hold(1450)
  await caption()
}

async function main(){
  if(!['Mock','PD G02','PD G26'].includes(backend)) throw Error('SM_BACKEND_LABEL inválido')
  if(mock && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) throw Error('Mock apenas local')
  for(const key of ['STUDENT_EMAIL','STUDENT_PASSWORD','ADMIN_EMAIL','ADMIN_PASSWORD']){
    if(!env['SM_'+key]) throw Error(`Falta SM_${key}`)
  }
  for(const tool of ['ffmpeg','ffprobe','pdftoppm']) execFileSync(tool,[tool==='pdftoppm'?'-v':'-version'],{stdio:'ignore'})
  const browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,defaultViewport:{width:1920,height:1080,deviceScaleFactor:1},args:['--hide-scrollbars','--window-size=1920,1080']})
  try{
    dir=fs.mkdtempSync(path.join(os.tmpdir(),'sm-final-'))
    page=await browser.newPage()
    // Área de transferência isolada, como na Sprint 3. Não sobrescreve a do utilizador.
    await page.evaluateOnNewDocument(()=>{
      let copied=''
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText:async text=>{copied=String(text)},
        readText:async ()=>copied
      }})
    })
    client=await page.createCDPSession()
    await client.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir})
    if(mock){
      // O mock responde dentro do browser. Nunca deixar pedidos PD chegarem ao proxy.
      await client.send('Network.enable')
      await client.send('Network.setBlockedURLs',{urls:['*/api/sm/*']})
    }
    await page.goto(new URL('/login',url).href,{waitUntil:'networkidle2'})
    await find('input[type=email]')
    if(mock){
      // Só no perfil temporário. A geração requer o papel ADMIN do grupo.
      await page.evaluate(async email=>{
        await fetch('/api/sm/professors?pageSize=1')
        const key='sm_mock_state_v7', state=JSON.parse(localStorage.getItem(key))
        const id=state.users.find(u=>u.email===email).id
        const group=state.groups.find(g=>g.members.some(m=>m.userId===id))
        for(const m of group.members) m.role=m.userId===id?'ADMIN':'MEMBER'
        localStorage.setItem(key,JSON.stringify(state))
      },env.SM_STUDENT_EMAIL)
    }
    await visuals()
    await start()
    await card('ScheduleMaster • Final Release (v2.0.0)','Grupo 35 • GPS 2026/2027 • DEIS-ISEC',7)
    await flush(7)
    for(const [scene,seconds] of [[auth,13],[courses,12],[preferences,18],[generate,22],[history,12],[group,30],[reviews,26],[admin,24]]){
      console.log(scene.name)
      await scene()
      await flush(seconds)
    }
    await card('14/14 US • 48/48 AC • 649 testes unitários • 18/19 contrato PD em G02 e G26','Repositório: gitlab.com/deis-isec/gps2627/gps2627_g35',8)
    await flush(8)
    await finish()
  } catch(e){
    if(page) console.error(await page.$$eval('[role=alert]',nodes=>nodes.map(e=>e.innerText)).catch(()=>[]))
    throw e
  } finally{
    clearInterval(timer)
    if(encoder && !encoder.stdin.writableEnded){encoder.stdin.end();await finished}
    await browser.close()
    if(dir) fs.rmSync(dir,{recursive:true,force:true})
  }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})

