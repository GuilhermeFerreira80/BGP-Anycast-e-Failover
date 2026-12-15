const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const APP_URL = 'http://localhost:5173/';
const OUTPUT_VIDEO = path.join(__dirname, '..', 'ScheduleMaster_Sprint1_Demo.mp4');
const TERMINAL_FILE = 'file:///' + path.join(__dirname, 'terminal.html').replace(/\\/g, '/');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Configuração de cursor de alta definição limpo (sem HUD ou banners)
async function setupCleanVisualCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById('sm-cursor')) return;

    const style = document.createElement('style');
    style.id = 'sm-cursor-styles';
    style.innerHTML = `
      #sm-cursor {
        position: fixed;
        top: 0;
        left: 0;
        width: 24px;
        height: 24px;
        z-index: 9999999;
        pointer-events: none;
        transform: translate(960px, 540px);
        transition: transform 0.035s linear;
        filter: drop-shadow(0 3px 6px rgba(0,0,0,0.7));
      }
      .sm-click-ripple {
        position: fixed;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 2px solid #6366f1;
        background: rgba(99, 102, 241, 0.3);
        transform: translate(-50%, -50%) scale(0.25);
        opacity: 1;
        z-index: 9999998;
        pointer-events: none;
        animation: smRippleAnim 0.4s ease-out forwards;
      }
      @keyframes smRippleAnim {
        0% { transform: translate(-50%, -50%) scale(0.25); opacity: 1; }
        100% { transform: translate(-50%, -50%) scale(1.6); opacity: 0; }
      }
    `;
    document.head.appendChild(style);

    const cursor = document.createElement('div');
    cursor.id = 'sm-cursor';
    cursor.setAttribute('data-x', '960');
    cursor.setAttribute('data-y', '540');
    cursor.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M4 3L18 13L11.5 14L8.5 21L6 20L8.5 13.5L4 10V3Z" fill="white" stroke="#12131a" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
    `;
    document.body.appendChild(cursor);
  });
}

// Movimento do cursor suave e ágil (interpolação cúbica natural)
async function smoothMoveTo(page, targetX, targetY, duration = 320) {
  const steps = Math.max(10, Math.floor(duration / 16));
  const currentPos = await page.evaluate(() => {
    const c = document.getElementById('sm-cursor');
    if (!c) return { x: 960, y: 540 };
    const x = parseFloat(c.getAttribute('data-x') || '960');
    const y = parseFloat(c.getAttribute('data-y') || '540');
    return { x, y };
  });

  const startX = currentPos.x;
  const startY = currentPos.y;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const curX = startX + (targetX - startX) * ease;
    const curY = startY + (targetY - startY) * ease;

    await page.evaluate((x, y) => {
      const c = document.getElementById('sm-cursor');
      if (c) {
        c.style.transform = `translate(${x}px, ${y}px)`;
        c.setAttribute('data-x', x);
        c.setAttribute('data-y', y);
      }
    }, curX, curY);

    await sleep(16);
  }
}

// Disparo de pulso visual de clique
async function triggerClickRipple(page, x, y) {
  await page.evaluate((rx, ry) => {
    const ripple = document.createElement('div');
    ripple.className = 'sm-click-ripple';
    ripple.style.left = `${rx}px`;
    ripple.style.top = `${ry}px`;
    document.body.appendChild(ripple);
    setTimeout(() => ripple.remove(), 400);
  }, x, y);
}

// Coordenadas de um seletor
async function getElementCenter(page, selector) {
  return await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2)
    };
  }, selector);
}

// Clica num elemento pelo seletor CSS com cadência ágil
async function clickElement(page, selector, delayAfter = 350) {
  const center = await getElementCenter(page, selector);
  if (!center) return false;
  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(60);
  await triggerClickRipple(page, center.x, center.y);
  await page.click(selector);
  await sleep(delayAfter);
  return true;
}

// Clica num elemento pelo texto que contém com cadência ágil
async function clickElementByText(page, tag, textSubstr, delayAfter = 350) {
  const center = await page.evaluate((tagname, txt) => {
    const elements = Array.from(document.querySelectorAll(tagname));
    const target = elements.find(el => el.textContent && el.textContent.includes(txt));
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2)
    };
  }, tag, textSubstr);

  if (!center) return false;

  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(60);
  await triggerClickRipple(page, center.x, center.y);

  await page.evaluate((tagname, txt) => {
    const elements = Array.from(document.querySelectorAll(tagname));
    const target = elements.find(el => el.textContent && el.textContent.includes(txt));
    if (target) target.click();
  }, tag, textSubstr);

  await sleep(delayAfter);
  return true;
}

// Digitação dinâmica com ritmo contínuo
async function typeInElement(page, selector, text, clearFirst = true) {
  const center = await getElementCenter(page, selector);
  if (center) {
    await smoothMoveTo(page, center.x, center.y, 250);
    await triggerClickRipple(page, center.x, center.y);
  }
  await page.focus(selector);

  if (clearFirst) {
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.value = '';
    }, selector);
    await page.type(selector, ' ');
    await page.keyboard.press('Backspace');
  }

  for (let char of text) {
    await page.type(selector, char);
    await sleep(35 + Math.random() * 20);
  }
  await sleep(150);
}

// Apagar caracteres com backspace rápido
async function backspaceInElement(page, selector, count = 1) {
  await page.focus(selector);
  for (let i = 0; i < count; i++) {
    await page.keyboard.press('Backspace');
    await sleep(55);
  }
  await sleep(120);
}

// Clica com precisão na checkbox de uma UC pelo seu código oficial
async function clickUnitCardCheckbox(page, unitCode, delayAfter = 450) {
  const coords = await page.evaluate((code) => {
    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) return null;
    const cards = Array.from(dialog.querySelectorAll('div.flex.items-center.justify-between.p-3'));
    const target = cards.find(c => {
      const strong = c.querySelector('span.font-bold');
      return strong && strong.textContent.trim() === code;
    });
    if (!target) return null;
    target.scrollIntoView({ block: 'nearest' });
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 24),
      y: Math.round(rect.top + rect.height / 2)
    };
  }, unitCode);

  if (coords) {
    await smoothMoveTo(page, coords.x, coords.y, 280);
    await sleep(60);
    await triggerClickRipple(page, coords.x, coords.y);
    await page.evaluate((code) => {
      const dialog = document.querySelector('div[role="dialog"]');
      if (!dialog) return;
      const cards = Array.from(dialog.querySelectorAll('div.flex.items-center.justify-between.p-3'));
      const target = cards.find(c => {
        const strong = c.querySelector('span.font-bold');
        return strong && strong.textContent.trim() === code;
      });
      if (target) target.click();
    }, unitCode);
    await sleep(delayAfter);
  }
}

// Clica na checkbox de uma opção no modal de Personalizar
async function clickCustomizeCheckbox(page, titleText, delayAfter = 500) {
  const coords = await page.evaluate((title) => {
    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) return null;
    const cards = Array.from(dialog.querySelectorAll('div[role="button"]'));
    const target = cards.find(c => c.textContent && c.textContent.includes(title));
    if (!target) return null;
    target.scrollIntoView({ block: 'nearest' });
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 24),
      y: Math.round(rect.top + rect.height / 2)
    };
  }, titleText);

  if (coords) {
    await smoothMoveTo(page, coords.x, coords.y, 280);
    await sleep(60);
    await triggerClickRipple(page, coords.x, coords.y);
    await page.evaluate((title) => {
      const dialog = document.querySelector('div[role="dialog"]');
      if (!dialog) return;
      const cards = Array.from(dialog.querySelectorAll('div[role="button"]'));
      const target = cards.find(c => c.textContent && c.textContent.includes(title));
      if (target) target.click();
    }, titleText);
    await sleep(delayAfter);
  }
}

// Clica na checkbox de um critério do Copilot
async function clickCopilotCriterionCheckbox(page, labelText, delayAfter = 450) {
  const coords = await page.evaluate((lbl) => {
    const labels = Array.from(document.querySelectorAll('aside label'));
    const target = labels.find(l => l.textContent && l.textContent.includes(lbl));
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 16),
      y: Math.round(rect.top + rect.height / 2)
    };
  }, labelText);

  if (coords) {
    await smoothMoveTo(page, coords.x, coords.y, 280);
    await sleep(60);
    await triggerClickRipple(page, coords.x, coords.y);
    await page.evaluate((lbl) => {
      const labels = Array.from(document.querySelectorAll('aside label'));
      const target = labels.find(l => l.textContent && l.textContent.includes(lbl));
      if (target) {
        const input = target.querySelector('input[type="checkbox"]');
        if (input) input.click();
        else target.click();
      }
    }, labelText);
    await sleep(delayAfter);
  }
}

// EXECUÇÃO COMPLETA DO VÍDEO (RITMO DINÂMICO CONTÍNUO, SEM TEMPOS MORTOS)
async function runDynamicDemoRecording() {
  console.log('=== A INICIAR GRAVAÇÃO DINÂMICA (SEM PARAGENS MORTAS) ===');
  if (fs.existsSync(OUTPUT_VIDEO)) fs.unlinkSync(OUTPUT_VIDEO);

  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', '30',
    '-i', '-',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'fast',
    '-crf', '19',
    OUTPUT_VIDEO
  ]);

  ffmpeg.stderr.on('data', () => {});

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: [
      '--window-size=1920,1080',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--hide-scrollbars'
    ],
    defaultViewport: {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1
    }
  });

  const page = await browser.newPage();
  await page.goto(APP_URL, { waitUntil: 'networkidle0' });

  let currentFrame = null;
  const client = await page.createCDPSession();
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: 1920,
    maxHeight: 1080,
    everyNthFrame: 1
  });

  client.on('Page.screencastFrame', async ({ data, sessionId }) => {
    try {
      currentFrame = Buffer.from(data, 'base64');
      await client.send('Page.screencastFrameAck', { sessionId });
    } catch (e) {}
  });

  while (!currentFrame) {
    await sleep(50);
  }

  // Ticker constante a 30 FPS
  const fpsInterval = setInterval(() => {
    if (currentFrame && !ffmpeg.stdin.destroyed) {
      ffmpeg.stdin.write(currentFrame);
    }
  }, 1000 / 30);

  // =========================================================================
  // 1. AUTENTICAÇÃO & VALIDAÇÕES CLIENT-SIDE (/login)
  // =========================================================================
  console.log('[1/5] 1. Autenticação & Validações Client-Side...');
  await setupCleanVisualCursor(page);
  await smoothMoveTo(page, 960, 480, 400);
  await sleep(600);

  // 1.1 Alternador de Modo: Criar Conta -> Iniciar Sessão -> Criar Conta
  await clickElementByText(page, 'button', 'Criar Conta', 500);
  await clickElementByText(page, 'button', 'Iniciar Sessão', 500);
  await clickElementByText(page, 'button', 'Criar Conta', 600);

  // 1.2 Validações de Formulário Vazio & Segurança
  await clickElement(page, 'button[type="submit"]', 900); // Dispara os alertas vermelhos

  // Digita no campo de palavra-passe para testar segurança e o botão do olho
  await typeInElement(page, 'input[name="password"]', 'PasswordSecreta123');
  await sleep(350);

  // Clica no botão do olho para alternar para visível
  const eyeCoords = await page.evaluate(() => {
    const pwInput = document.querySelector('input[name="password"]');
    if (!pwInput || !pwInput.parentElement) return null;
    const btn = pwInput.parentElement.querySelector('button');
    if (!btn) return null;
    const rect = btn.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  });

  if (eyeCoords) {
    await smoothMoveTo(page, eyeCoords.x, eyeCoords.y, 250);
    await triggerClickRipple(page, eyeCoords.x, eyeCoords.y);
    await page.evaluate(() => {
      const pwInput = document.querySelector('input[name="password"]');
      if (pwInput && pwInput.parentElement) {
        const btn = pwInput.parentElement.querySelector('button');
        if (btn) btn.click();
      }
    });
    await sleep(650); // Vê password legível

    // Oculta novamente a password
    await triggerClickRipple(page, eyeCoords.x, eyeCoords.y);
    await page.evaluate(() => {
      const pwInput = document.querySelector('input[name="password"]');
      if (pwInput && pwInput.parentElement) {
        const btn = pwInput.parentElement.querySelector('button');
        if (btn) btn.click();
      }
    });
    await sleep(400);
  }

  // 1.3 Rejeição de Credenciais Inválidas & Entrada com Sucesso
  await clickElementByText(page, 'button', 'Iniciar Sessão', 500);
  await typeInElement(page, 'input[type="email"]', 'errado@isec.pt');
  await typeInElement(page, 'input[type="password"]', 'Errada123456');
  await clickElement(page, 'button[type="submit"]', 850); // Exibe erro da API

  // Preenche credenciais válidas: estudante@isec.pt / Password123
  await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
  await typeInElement(page, 'input[type="password"]', 'Password123');
  await clickElement(page, 'button[type="submit"]', 500);

  // Transição instantânea para o Dashboard (aguarda botão do Header sem timeout de SPA)
  await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 5000 });
  await setupCleanVisualCursor(page);

  // =========================================================================
  // 2. APPLICATION SHELL & DASHBOARD SEMANAL (DINÂMICO, SEM ESPERAS MORTAS)
  // =========================================================================
  console.log('[2/5] 2. Application Shell & Dashboard Semanal...');
  // Move imediatamente o cursor para o seletor de semestre no Header
  await smoothMoveTo(page, 200, 30, 250);
  await sleep(250);

  // 2.1 Persistência de Sessão JWT (Reload rápido da página)
  console.log('    -> Testando persistência JWT (Reload)...');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 5000 });
  await setupCleanVisualCursor(page);
  await smoothMoveTo(page, 220, 28, 200);
  await sleep(350);

  // 2.2 Barra Superior & Barra Lateral (Header & Sidebar)
  // Abre o seletor de semestre/ano no Header
  await clickElement(page, 'button[title="Selecionar ano e semestre"]', 650);
  await clickElement(page, 'button[title="Selecionar ano e semestre"]', 350);

  // Menu de Exportar (.ics, .pdf, .png)
  await clickElement(page, 'button[title="Exportar opções"]', 700);
  await clickElement(page, 'button[title="Exportar opções"]', 350);

  // Botão hambúrguer no topo: recolhe barra lateral com animação
  await clickElement(page, 'button[title="Abrir / Fechar menu do horário"]', 600);
  // Reabre barra lateral
  await clickElement(page, 'button[title="Abrir / Fechar menu do horário"]', 500);

  // Cursor desce pela barra lateral e destaca a secção de disciplinas e créditos
  const sideUCs = await getElementCenter(page, 'aside div.p-3\\.5.border-t');
  if (sideUCs) {
    await smoothMoveTo(page, sideUCs.x, sideUCs.y - 30, 350);
    await sleep(600);
  }

  // 2.3 Grelha do Horário & Personalização ao Vivo
  // Cursor percorre as colunas do horário semanal
  await smoothMoveTo(page, 620, 260, 320);
  await sleep(250);
  await smoothMoveTo(page, 920, 380, 320);
  await sleep(250);

  // Clica em 'Personalizar' no cabeçalho do horário
  await clickElementByText(page, 'button', 'Personalizar', 550);

  // Desliga 'Sala / Laboratório' -> Preview reage no topo
  await clickCustomizeCheckbox(page, 'Sala / Laboratório', 600);

  // Desliga 'Nome do Docente' -> Preview reage no topo
  await clickCustomizeCheckbox(page, 'Nome do Docente', 600);

  // Reativa ambas as opções
  await clickCustomizeCheckbox(page, 'Sala / Laboratório', 450);
  await clickCustomizeCheckbox(page, 'Nome do Docente', 450);

  // Clica em 'Guardar preferências'
  await clickElementByText(page, 'button', 'Guardar preferências', 500);

  // 2.4 StudentCopilot
  // Clica nas preferências do assistente IA
  await clickCopilotCriterionCheckbox(page, 'Priorizar manhãs', 450);
  await clickCopilotCriterionCheckbox(page, 'Evitar furos', 450);

  // Digita no input do Copilot
  await typeInElement(
    page,
    'textarea[placeholder*="Conversa com a IA"]',
    'Priorizar manhãs e evitar furos às terças-feiras'
  );
  await sleep(800);

  // =========================================================================
  // 3. GESTÃO E SELEÇÃO DE UNIDADES CURRICULARES (US03)
  // =========================================================================
  console.log('[3/5] 3. Gestão e Seleção de Unidades Curriculares (US03)...');

  // 3.1 Abrir modal clicando em 'Gerir UCs' na barra lateral
  await clickElementByText(page, 'button', 'Gerir UCs', 600);

  // Pesquisa instantânea por 'GPS'
  const searchInput = 'input[placeholder*="Pesquisar por código"]';
  await typeInElement(page, searchInput, 'GPS');
  await sleep(650);

  // Apaga e pesquisa por 'Bases'
  await backspaceInElement(page, searchInput, 3);
  await typeInElement(page, searchInput, 'Bases');
  await sleep(650);

  // Limpa a busca com o botão ✕
  await clickElement(page, 'button[title="Limpar pesquisa"]', 450);
  await sleep(400);

  // 3.2 Tirar 1 ou 2 UCs para demonstrar a subtração imediata dos ECTS
  // Inicialmente estão selecionadas: GPS, PD e PWEB (18 ECTS)
  console.log('    -> Desmarcando PWEB (subtração para 12 ECTS)...');
  await clickUnitCardCheckbox(page, 'PWEB', 400);
  // Cursor aponta para o rodapé (12 ECTS)
  await smoothMoveTo(page, 950, 780, 250);
  await sleep(500);

  console.log('    -> Desmarcando PD (subtração para 6 ECTS)...');
  await clickUnitCardCheckbox(page, 'PD', 400);
  // Cursor aponta para o rodapé (6 ECTS)
  await smoothMoveTo(page, 950, 780, 250);
  await sleep(500);

  // 3.3 Adicionar outras UCs para ver os ECTS e contagem a subir em direto
  console.log('    -> Adicionando AM1 (+6 ECTS -> 12 ECTS)...');
  await clickUnitCardCheckbox(page, 'AM1', 350);

  console.log('    -> Adicionando IP (+6 ECTS -> 18 ECTS)...');
  await clickUnitCardCheckbox(page, 'IP', 350);

  console.log('    -> Adicionando TWEB (+6 ECTS -> 24 ECTS)...');
  await clickUnitCardCheckbox(page, 'TWEB', 350);

  console.log('    -> Adicionando POO (+6 ECTS -> 30 ECTS)...');
  await clickUnitCardCheckbox(page, 'POO', 450);

  // Cursor aponta para o total de 30 ECTS no rodapé
  await smoothMoveTo(page, 950, 780, 250);
  await sleep(700);

  // Clica no botão 'Confirmar Seleção' (azul e ativo)
  await clickElementByText(page, 'button', 'Confirmar Seleção', 650);

  // Modal fecha e Sidebar atualiza imediatamente com as 5 UCs e 30 ECTS
  await smoothMoveTo(page, 200, 620, 350);
  await sleep(950);

  // =========================================================================
  // 4. TERMINAR SESSÃO (SIGN OUT - US02-AC03)
  // =========================================================================
  console.log('[4/5] 4. Terminar Sessão (Sign Out)...');
  // Clica no menu do estudante no topo direito
  await clickElement(page, 'button[title="Menu do utilizador"]', 600);

  // Cursor percorre o perfil
  await smoothMoveTo(page, 1800, 100, 250);
  await sleep(750);

  // Clica em 'Terminar sessão'
  await clickElementByText(page, 'button', 'Terminar sessão', 750);

  // Redirecionado de volta para /login
  await sleep(900);

  // =========================================================================
  // 5. ENGENHARIA DE SOFTWARE, TESTES & DOD (TERMINAL)
  // =========================================================================
  console.log('[5/5] 5. Terminal de Engenharia de Software, Testes & DoD...');
  await page.goto(TERMINAL_FILE, { waitUntil: 'load' });
  await setupCleanVisualCursor(page);
  await smoothMoveTo(page, 960, 540, 350);
  await sleep(500);

  // Executa os testes e o linter com visual de terminal limpo
  await page.evaluate(async () => {
    if (window.runTestAutomation) {
      await window.runTestAutomation();
    }
  });

  // Aguarda a conclusão dos testes e linter
  await sleep(5500);

  console.log('=== GRAVAÇÃO CONCLUÍDA! A FINALIZAR FICHEIRO MP4 ===');
  clearInterval(fpsInterval);

  await client.send('Page.stopScreencast');
  await browser.close();

  ffmpeg.stdin.end();
  await new Promise((resolve) => ffmpeg.on('close', resolve));

  const stats = fs.statSync(OUTPUT_VIDEO);
  console.log(`VÍDEO FINAL GERADO COM SUCESSO!`);
  console.log(`Caminho: ${OUTPUT_VIDEO}`);
  console.log(`Tamanho: ${(stats.size / (1024 * 1024)).toFixed(2)} MB`);
}

runDynamicDemoRecording().catch((err) => {
  console.error('Erro na gravação:', err);
  process.exit(1);
});
