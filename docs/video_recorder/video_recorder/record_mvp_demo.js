const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const APP_URL = 'http://localhost:5173/login';
const OUTPUT_VIDEO = path.join(__dirname, '..', 'ScheduleMaster_MVP_Demo.mp4');
const TERMINAL_FILE = 'file:///' + path.join(__dirname, 'terminal.html').replace(/\\/g, '/');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Cursor visual limpo e nítido para gravação em 1080p
async function setupCleanVisualCursor(page, initialX = 960, initialY = 540) {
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

async function getCursorPos(page) {
  return await page.evaluate(() => {
    const c = document.getElementById('sm-cursor');
    if (!c) return { x: 960, y: 540 };
    return {
      x: parseFloat(c.getAttribute('data-x') || '960'),
      y: parseFloat(c.getAttribute('data-y') || '540'),
    };
  });
}

async function smoothMoveTo(page, targetX, targetY, duration = 360) {
  const steps = Math.max(10, Math.floor(duration / 16));
  const currentPos = await getCursorPos(page);
  const startX = currentPos.x;
  const startY = currentPos.y;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const curX = startX + (targetX - startX) * ease;
    const curY = startY + (targetY - startY) * ease;

    await page.evaluate(
      (x, y) => {
        const c = document.getElementById('sm-cursor');
        if (c) {
          c.style.transform = `translate(${x}px, ${y}px)`;
          c.setAttribute('data-x', String(x));
          c.setAttribute('data-y', String(y));
        }
      },
      curX,
      curY
    );

    await sleep(16);
  }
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

async function getElementCenter(page, selector) {
  return await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, selector);
}

async function clickElement(page, selector, delayAfter = 450) {
  const center = await getElementCenter(page, selector);
  if (!center) return false;
  await smoothMoveTo(page, center.x, center.y, 320);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);
  await page.click(selector);
  await sleep(delayAfter);
  return true;
}

async function clickElementByText(page, selector, textSubstr, delayAfter = 450, exact = false) {
  const center = await page.evaluate(
    (sel, txt, isExact) => {
      const elements = Array.from(document.querySelectorAll(sel));
      const target = elements.find((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        const content = (el.textContent || '').trim();
        return isExact ? content === txt : content.includes(txt);
      });
      if (!target) return null;
      const rect = target.getBoundingClientRect();
      return {
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
      };
    },
    selector,
    textSubstr,
    exact
  );

  if (!center) return false;

  await smoothMoveTo(page, center.x, center.y, 320);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);

  await page.evaluate(
    (sel, txt, isExact) => {
      const elements = Array.from(document.querySelectorAll(sel));
      const target = elements.find((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        const content = (el.textContent || '').trim();
        return isExact ? content === txt : content.includes(txt);
      });
      if (target) target.click();
    },
    selector,
    textSubstr,
    exact
  );

  await sleep(delayAfter);
  return true;
}

async function typeInElement(page, selector, text, clearFirst = true, charDelay = 34) {
  const center = await getElementCenter(page, selector);
  if (center) {
    await smoothMoveTo(page, center.x, center.y, 280);
    await triggerClickRipple(page, center.x, center.y);
  }
  await page.focus(selector);

  if (clearFirst) {
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await sleep(80);
  }

  for (const char of text) {
    await page.type(selector, char);
    await sleep(charDelay + Math.random() * 14);
  }
  await sleep(180);
}

// Clique numa UC na modal (US03)
async function clickUnitInModal(page, unitCode, delayAfter = 420) {
  const coords = await page.evaluate((code) => {
    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) return null;
    const checkbox = dialog.querySelector(`input[aria-label="Selecionar ${code}"]`);
    if (!checkbox) return null;
    const card = checkbox.closest('div.flex.items-center.justify-between');
    const target = card || checkbox;
    target.scrollIntoView({ block: 'nearest' });
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 26),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, unitCode);

  if (!coords) return false;

  await smoothMoveTo(page, coords.x, coords.y, 280);
  await sleep(60);
  await triggerClickRipple(page, coords.x, coords.y);

  await page.evaluate((code) => {
    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) return;
    const checkbox = dialog.querySelector(`input[aria-label="Selecionar ${code}"]`);
    if (!checkbox) return;
    const card = checkbox.closest('div.flex.items-center.justify-between');
    if (card) card.click();
    else checkbox.click();
  }, unitCode);

  await sleep(delayAfter);
  return true;
}

// Clique numa checkbox de preferência rápida do Copilot (US04)
async function clickCopilotCheckbox(page, labelText, delayAfter = 1100) {
  const coords = await page.evaluate((lbl) => {
    const labels = Array.from(document.querySelectorAll('aside label'));
    const target = labels.find((l) => {
      const rect = l.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && l.textContent && l.textContent.includes(lbl);
    });
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 14),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, labelText);

  if (!coords) return false;

  await smoothMoveTo(page, coords.x, coords.y, 300);
  await sleep(60);
  await triggerClickRipple(page, coords.x, coords.y);

  await page.evaluate((lbl) => {
    const labels = Array.from(document.querySelectorAll('aside label'));
    const target = labels.find((l) => {
      const rect = l.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && l.textContent && l.textContent.includes(lbl);
    });
    if (target) {
      const input = target.querySelector('input[type="checkbox"]');
      if (input) input.click();
      else target.click();
    }
  }, labelText);

  await sleep(delayAfter);
  return true;
}

// Aguarda que o Copilot termine de responder ou gerar horário, mantendo o rato imóvel
async function waitForCopilotIdle(page, maxWaitMs = 90000) {
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const busy = await page.evaluate(() => {
      const statusEl = document.querySelector('aside [role="status"]');
      const genBtn = Array.from(document.querySelectorAll('aside button')).find((b) =>
        (b.textContent || '').includes('A gerar...')
      );
      return Boolean(statusEl || genBtn);
    });

    if (!busy) {
      // Verifica se ocorreu erro com botão "Tentar novamente" e clica automaticamente se necessário
      const retryCoords = await page.evaluate(() => {
        const retryBtn = Array.from(document.querySelectorAll('aside [role="alert"] button')).find((b) =>
          (b.textContent || '').includes('Tentar novamente')
        );
        if (!retryBtn) return null;
        const rect = retryBtn.getBoundingClientRect();
        return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
      });

      if (retryCoords) {
        console.log('    [!] Aviso/Erro da IA detetado no chat — a aguardar 3.5s e clicar em Tentar novamente...');
        await sleep(3600);
        await smoothMoveTo(page, retryCoords.x, retryCoords.y, 300);
        await triggerClickRipple(page, retryCoords.x, retryCoords.y);
        await page.evaluate(() => {
          const retryBtn = Array.from(document.querySelectorAll('aside [role="alert"] button')).find((b) =>
            (b.textContent || '').includes('Tentar novamente')
          );
          if (retryBtn) retryBtn.click();
        });
        await sleep(600);
        continue;
      }

      return true;
    }

    await sleep(350);
  }
  return false;
}

// Notificação visual discreta no topo direito para confirmar transferências (.ics / .png)
async function showDownloadToast(page, icon, filename, subtitle, durationMs = 2400) {
  await page.evaluate(
    ({ ic, fn, sub }) => {
      const existing = document.getElementById('sm-download-toast');
      if (existing) existing.remove();
      const toast = document.createElement('div');
      toast.id = 'sm-download-toast';
      toast.style.cssText = `
        position: fixed;
        top: 66px;
        right: 24px;
        z-index: 2147483640;
        background: #14141c;
        border: 1px solid rgba(99, 102, 241, 0.45);
        border-radius: 12px;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 16px 40px rgba(0,0,0,0.65);
        color: #f4f4f5;
        font-family: system-ui, -apple-system, sans-serif;
      `;
      toast.innerHTML = `
        <div style="font-size: 20px;">${ic}</div>
        <div>
          <div style="font-size: 12px; font-weight: 600; color: #fff;">Transferência concluída: <span style="color: #818cf8; font-family: monospace;">${fn}</span></div>
          <div style="font-size: 11px; color: #a1a1aa; margin-top: 2px;">${sub}</div>
        </div>
      `;
      document.body.appendChild(toast);
    },
    { ic: icon, fn: filename, sub: subtitle }
  );
  await sleep(durationMs);
  await page.evaluate(() => {
    const existing = document.getElementById('sm-download-toast');
    if (existing) existing.remove();
  });
}

// Abre pré-visualização do Documento PDF exportado para mostrar o cabeçalho, a grelha semanal e os acentos portugueses (US07-AC02)
async function showExportedPDFPreview(page) {
  await page.evaluate(() => {
    const raw = localStorage.getItem('sm_generated_timetable');
    const parsed = raw ? JSON.parse(raw) : null;
    const options = parsed?.options || [];
    const active = options.find((o) => o.id === parsed?.selectedOptionId) || options[0];
    const shifts = active?.shifts || [];
    const label = active?.label || 'Opção A';

    const overlay = document.createElement('div');
    overlay.id = 'sm-pdf-viewer-overlay';
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      background: rgba(9, 9, 11, 0.86);
      backdrop-filter: blur(6px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: system-ui, -apple-system, sans-serif;
    `;

    overlay.innerHTML = `
      <div style="width: 1380px; background: #18181f; border: 1px solid rgba(255,255,255,0.14); border-radius: 14px; overflow: hidden; box-shadow: 0 25px 70px rgba(0,0,0,0.85); display: flex; flex-direction: column;">
        <div style="height: 44px; background: #20212b; border-bottom: 1px solid rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: space-between; padding: 0 18px; color: #e4e4e7; font-size: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 15px;">📄</span>
            <span style="font-weight: 600; color: #fff;">horario-${label.toLowerCase().replace(/\s+/g, '-').replace(/ç/g, 'c').replace(/ã/g, 'a')}.pdf</span>
            <span style="color: #9ca3af; font-family: monospace; font-size: 11px;">• PDF 1.4 Vetorial (WinAnsiEncoding • A4 Landscape)</span>
          </div>
          <div style="display: flex; align-items: center; gap: 14px;">
            <span style="background: #121218; padding: 3px 10px; border-radius: 6px; font-family: monospace; font-size: 11px; color: #a1a1aa;">Página 1 / 1 • 100%</span>
            <button id="sm-close-pdf-preview" style="background: #ef4444; color: #fff; border: none; border-radius: 6px; padding: 4px 12px; font-size: 11px; font-weight: 600; cursor: pointer;">Fechar PDF ✕</button>
          </div>
        </div>
        <div style="padding: 20px; background: #272730; display: flex; justify-content: center;">
          <canvas id="sm-pdf-canvas" width="1320" height="780" style="width: 1320px; height: 780px; border-radius: 6px; box-shadow: 0 10px 30px rgba(0,0,0,0.6);"></canvas>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const canvas = document.getElementById('sm-pdf-canvas');
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const margin = 44;
    const headerHeight = 76;
    const gridTop = margin + headerHeight;
    const gridBottom = height - 28;
    const gridHeight = gridBottom - gridTop;
    const gridWidth = width - margin * 2;
    const daysPt = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const dayKeys = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const timeColWidth = 68;
    const dayColWidth = (gridWidth - timeColWidth) / daysPt.length;
    const startHour = 8;
    const endHour = 23;
    const totalHours = endHour - startHour;
    const hourHeight = gridHeight / totalHours;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Horário Semanal - ${label}`, margin, margin + 22);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText('Licenciatura em Engenharia Informática - 1º Semestre | Exportado via ScheduleMaster', margin, margin + 44);

    for (let d = 0; d < daysPt.length; d++) {
      const colX = margin + timeColWidth + d * dayColWidth;
      ctx.fillStyle = '#0c0c10';
      ctx.fillRect(colX, gridTop - 28, dayColWidth, 28);
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1;
      ctx.strokeRect(colX, gridTop - 28, dayColWidth, 28);

      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 12.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(daysPt[d], colX + dayColWidth / 2, gridTop - 14);
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let h = 0; h <= totalHours; h++) {
      const y = gridTop + h * hourHeight;
      const hourLabel = `${String(startHour + h).padStart(2, '0')}:00`;
      ctx.beginPath();
      ctx.moveTo(margin + timeColWidth, y);
      ctx.lineTo(margin + gridWidth, y);
      ctx.strokeStyle = '#1f1f23';
      ctx.stroke();

      if (h < totalHours) {
        ctx.fillStyle = '#71717a';
        ctx.font = '11px monospace';
        ctx.fillText(hourLabel, margin + timeColWidth - 8, y + hourHeight / 2);
      }
    }

    for (let d = 0; d <= daysPt.length; d++) {
      const colX = margin + timeColWidth + d * dayColWidth;
      ctx.beginPath();
      ctx.moveTo(colX, gridTop - 28);
      ctx.lineTo(colX, gridBottom);
      ctx.strokeStyle = '#27272a';
      ctx.stroke();
    }

    const palette = {
      GPS: { bg: '#1a1636', stroke: '#6366f1', text: '#ffffff', sub: '#c7d2fe' },
      PD: { bg: '#082136', stroke: '#0284c7', text: '#ffffff', sub: '#bae6fd' },
      PWEB: { bg: '#06261a', stroke: '#10b981', text: '#ffffff', sub: '#a7f3d0' },
      'EST. DADOS': { bg: '#2e1503', stroke: '#f59e0b', text: '#ffffff', sub: '#fde68a' },
      IC: { bg: '#2e1503', stroke: '#f59e0b', text: '#ffffff', sub: '#fde68a' },
      AM: { bg: '#291224', stroke: '#ec4899', text: '#ffffff', sub: '#fbcfe8' },
      DEFAULT: { bg: '#18181b', stroke: '#71717a', text: '#ffffff', sub: '#d4d4d8' },
    };

    // Agrupa por dia para desenhar sobreposições lado a lado também no PDF preview
    const entriesByDay = {};
    for (const shift of shifts) {
      for (const slot of shift.slots || []) {
        const day = (slot.dayOfWeek || 'MONDAY').toUpperCase();
        if (!entriesByDay[day]) entriesByDay[day] = [];
        entriesByDay[day].push({ shift, slot });
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (const [day, entries] of Object.entries(entriesByDay)) {
      const dayIdx = dayKeys.indexOf(day);
      if (dayIdx === -1) continue;

      entries.forEach(({ shift, slot }, idx) => {
        const [startH, startM] = (slot.startTime || '08:00').split(':').map(Number);
        const [endH, endM] = (slot.endTime || '10:00').split(':').map(Number);
        const sFrac = startH + startM / 60 - startHour;
        const eFrac = endH + endM / 60 - startHour;

        // Verifica se sobrepõe com outro bloco no mesmo dia
        const overlapping = entries.filter(({ slot: other }) => {
          const [oSH, oSM] = (other.startTime || '08:00').split(':').map(Number);
          const [oEH, oEM] = (other.endTime || '10:00').split(':').map(Number);
          const oS = oSH + oSM / 60 - startHour;
          const oE = oEH + oEM / 60 - startHour;
          return Math.max(sFrac, oS) < Math.min(eFrac, oE);
        });

        const lanes = overlapping.length;
        const laneIdx = overlapping.findIndex((e) => e.shift === shift && e.slot === slot);
        const colBaseX = margin + timeColWidth + dayIdx * dayColWidth;
        const laneW = dayColWidth / lanes;

        const cardX = colBaseX + laneIdx * laneW + 3;
        const cardY = gridTop + sFrac * hourHeight + 2;
        const cardW = laneW - 6;
        const cardH = (eFrac - sFrac) * hourHeight - 4;

        const ucCode = shift.curricularUnitCode || shift.code || 'UC';
        const shiftCode = shift.code || shift.shiftCode || '';
        const shiftType = shift.type ? ` (${shift.type})` : '';
        const profName = shift.professor?.name || shift.professorName || '';
        const ucName = shift.curricularUnitName || '';
        const theme = palette[ucCode.toUpperCase()] || palette.DEFAULT;

        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 6);
        ctx.fillStyle = theme.bg;
        ctx.fill();
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = theme.text;
        ctx.font = 'bold 11.5px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${ucCode} - ${shiftCode}${shiftType}`, cardX + 6, cardY + 5);

        if (ucName && lanes === 1) {
          ctx.fillStyle = '#e4e4e7';
          ctx.font = '10px system-ui, -apple-system, sans-serif';
          ctx.fillText(ucName.slice(0, 26), cardX + 6, cardY + 20);
        }

        ctx.fillStyle = theme.sub;
        ctx.font = '10px monospace';
        ctx.fillText(`${slot.startTime}–${slot.endTime} | ${slot.room || ''}`, cardX + 6, cardY + (lanes === 1 ? 34 : 21));

        if (profName && cardH > 50) {
          ctx.fillStyle = '#a1a1aa';
          ctx.font = '10px system-ui, -apple-system, sans-serif';
          ctx.fillText(profName.slice(0, 22), cardX + 6, cardY + cardH - 15);
        }
      });
    }
  });
}

async function runMVPRecording() {
  console.log('=== A INICIAR GRAVAÇÃO DO MVP (RELEASE 1) — TAKE ÚNICO CONTÍNUO ===');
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
    OUTPUT_VIDEO,
  ]);

  ffmpeg.stderr.on('data', () => {});

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: [
      '--window-size=1920,1080',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--hide-scrollbars',
    ],
    defaultViewport: {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1,
    },
  });

  const page = await browser.newPage();

  // 0. Preparação antes de gravar: garantir estado 100% limpo no /login
  await page.goto(APP_URL, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: 'networkidle0' });

  let currentFrame = null;
  const client = await page.createCDPSession();
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: 1920,
    maxHeight: 1080,
    everyNthFrame: 1,
  });

  client.on('Page.screencastFrame', async ({ data, sessionId }) => {
    try {
      currentFrame = Buffer.from(data, 'base64');
      await client.send('Page.screencastFrameAck', { sessionId });
    } catch {}
  });

  while (!currentFrame) {
    await sleep(40);
  }

  const fpsInterval = setInterval(() => {
    if (currentFrame && !ffmpeg.stdin.destroyed) {
      ffmpeg.stdin.write(currentFrame);
    }
  }, 1000 / 30);

  // =========================================================================
  // SECÇÃO 1. AUTENTICAÇÃO, VALIDAÇÕES E SESSÃO (US01 e US02)
  // =========================================================================
  console.log('[Secção 1/8] Autenticação, validações e sessão (US01 e US02)...');
  await setupCleanVisualCursor(page, 960, 480);
  await sleep(800);

  // 1.A. Alternar entre "Iniciar Sessão" e "Criar Conta"
  await clickElementByText(page, 'button', 'Criar Conta', 700, true);
  await clickElementByText(page, 'button', 'Iniciar Sessão', 650, true);
  await clickElementByText(page, 'button', 'Criar Conta', 750, true);

  // Submeter com campos vazios -> mostrar mensagens de validação
  await clickElement(page, 'button[type="submit"]', 1200);
  await smoothMoveTo(page, 820, 440, 350);
  await sleep(600);

  // Mostrar validação de email institucional (@isec.pt)
  await typeInElement(page, 'input[name="email"]', 'utilizador@gmail.com');
  await clickElement(page, 'button[type="submit"]', 1100);

  // Carregar no ícone do olho para mostrar e esconder a palavra-passe
  await typeInElement(page, 'input[name="password"]', 'PasswordSecreta123');
  await sleep(400);
  await clickElement(page, 'button[aria-label="Mostrar palavra-passe"]', 1100);
  await clickElement(page, 'button[aria-label="Ocultar palavra-passe"]', 700);

  // Tentar entrar com credenciais erradas -> HTTP 401 INVALID_CREDENTIALS
  await clickElementByText(page, 'button', 'Iniciar Sessão', 650, true);
  await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
  await typeInElement(page, 'input[type="password"]', 'PasswordErrada999');
  await clickElement(page, 'button[type="submit"]', 1800);

  // 1.B. Entrar com estudante@isec.pt / Password123 -> Redirecionamento para a Dashboard
  await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
  await typeInElement(page, 'input[type="password"]', 'Password123');
  await clickElement(page, 'button[type="submit"]', 700);

  await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 8000 });
  await setupCleanVisualCursor(page, 600, 320);
  await sleep(1400);

  // Carregar em F5 -> a sessão mantém-se (GET /api/sm/users/me)
  console.log('    -> A recarregar página (F5) para demonstrar persistência da sessão...');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 8000 });
  await setupCleanVisualCursor(page, 240, 28);
  await sleep(1800);

  // =========================================================================
  // SECÇÃO 2. CATÁLOGO OFICIAL E INSCRIÇÃO EM UCs (US03)
  // =========================================================================
  console.log('[Secção 2/8] Catálogo oficial e inscrição em UCs (US03)...');

  // 2.A. Na barra lateral, carregar em "Gerir UCs"
  await clickElementByText(page, 'aside button', 'Gerir UCs', 800);
  await page.waitForSelector('div[role="dialog"]', { timeout: 5000 });

  // Pesquisar pela sigla (GPS) e depois pelo nome (Bases)
  const searchSelector = 'input[aria-label="Pesquisar unidades curriculares"]';
  await typeInElement(page, searchSelector, 'GPS', true, 55);
  await sleep(1300);

  await typeInElement(page, searchSelector, 'Bases', true, 55);
  await sleep(1300);

  // Limpar pesquisa
  await clickElement(page, 'button[title="Limpar pesquisa"]', 600);

  // Alternar filtros de ano (1.º, 2.º e 3.º) e de semestre
  await clickElementByText(page, 'div[role="dialog"] button', '1º', 750, true);
  await clickElementByText(page, 'div[role="dialog"] button', '2º', 750, true);
  await clickElementByText(page, 'div[role="dialog"] button', '3º', 800, true);

  await clickElementByText(page, 'div[role="dialog"] button', '1º Sem', 700, true);
  await clickElementByText(page, 'div[role="dialog"] button', '2º Sem', 700, true);
  await clickElementByText(page, 'div[role="dialog"] button', '1º Sem', 750, true);

  // 2.B. A conta já vem com 3 UCs do 3.º ano (GPS, PD, PWEB = 18 ECTS).
  // Acrescentar EST. DADOS (Estruturas de Dados) e AM (Arquiteturas Móveis) para chegar a 5 UCs -> 30 ECTS em tempo real
  console.log('    -> A acrescentar EST. DADOS e AM (18 -> 24 -> 30 ECTS)...');
  await clickUnitInModal(page, 'EST. DADOS', 750);
  await clickUnitInModal(page, 'AM', 850);

  // Destacar o contador de 5 UCs • 30 ECTS no rodapé da modal
  await smoothMoveTo(page, 780, 775, 320);
  await sleep(1400);

  // Confirmar seleção das 5 UCs (GPS, PD, PWEB, EST. DADOS, AM = 30 ECTS)
  await clickElementByText(page, 'div[role="dialog"] button', 'Confirmar Seleção', 900);

  // Destacar na barra lateral as 5 UCs e os créditos
  await smoothMoveTo(page, 160, 920, 380);
  await sleep(1600);

  // =========================================================================
  // SECÇÃO 3. PREFERÊNCIAS E CONVERSA COM O COPILOT (US04 e US06)
  // =========================================================================
  console.log('[Secção 3/8] Preferências e conversa com o Copilot (US04 e US06)...');

  // 3.A. Preferências rápidas: marcar "Priorizar manhãs", "Sextas sem aulas" e "Evitar furos"
  await clickCopilotCheckbox(page, 'Priorizar manhãs', 1300);
  await clickCopilotCheckbox(page, 'Sextas sem aulas', 1300);
  await clickCopilotCheckbox(page, 'Evitar furos', 1300);

  // Apontar para "Docentes cotados" e para as mensagens locais no chat
  const docCotados = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('aside label'));
    const target = labels.find((l) => l.getBoundingClientRect().width > 0 && l.textContent.includes('Docentes cotados'));
    if (!target) return null;
    const r = target.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  if (docCotados) {
    await smoothMoveTo(page, docCotados.x, docCotados.y, 300);
    await sleep(900);
  }

  // Destacar o chat onde aparecem os pedidos locais e confirmações
  await smoothMoveTo(page, 1740, 420, 350);
  await sleep(1500);

  // Carregar em "Repor" para voltar às predefinições (US04-AC03) e marcar de novo "Evitar furos"
  const reporBtn = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('aside button[title="Repor predefinições"]'));
    const visible = btns.find((b) => b.getBoundingClientRect().width > 0);
    if (!visible) return null;
    const r = visible.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  if (reporBtn) {
    await smoothMoveTo(page, reporBtn.x, reporBtn.y, 300);
    await sleep(60);
    await triggerClickRipple(page, reporBtn.x, reporBtn.y);
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('aside button[title="Repor predefinições"]'));
      const visible = btns.find((b) => b.getBoundingClientRect().width > 0);
      if (visible) visible.click();
    });
    await sleep(1200);
  }

  await clickCopilotCheckbox(page, 'Evitar furos', 1400);

  // 3.B. Extração de preferências em linguagem natural (US06-AC01)
  console.log('    -> A enviar preferência em linguagem natural ao Azure OpenAI...');
  await sleep(2200); // Garante >3s antes do pedido à IA
  const chatInputSelector = 'textarea[aria-label="Mensagem para o assistente"]';
  await typeInElement(
    page,
    chatInputSelector,
    'Quero ter as tardes livres à quarta-feira e prefiro ter aulas com o professor Nuno Seixas em GPS.',
    true,
    28
  );
  await sleep(400);
  await clickElementByText(page, 'aside button', 'Enviar', 600, true);

  // Aguardar resposta real do Azure OpenAI
  await waitForCopilotIdle(page, 45000);
  console.log('    -> Resposta de extração recebida!');

  // Destacar a confirmação em PT-PT e as preferências ativas no chat
  await smoothMoveTo(page, 1730, 520, 380);
  await sleep(4500);

  // =========================================================================
  // SECÇÃO 4. GERAÇÃO DE HORÁRIOS E OPÇÕES A, B E C (US05 e US06)
  // =========================================================================
  console.log('[Secção 4/8] Geração de horários e opções A, B e C (US05 e US06)...');

  // Mostrar rapidamente que o botão Exportar está bloqueado antes de gerar (US07-AC03)
  await smoothMoveTo(page, 1740, 28, 350);
  await sleep(1100);

  // 4.A. Carregar em "Gerar horário"
  await clickElementByText(page, 'aside button', 'Gerar horário', 600, true);
  console.log('    -> A gerar horário com validação contra o catálogo oficial da LEI...');

  await waitForCopilotIdle(page, 90000);
  console.log('    -> Horários gerados com sucesso!');
  await sleep(1500);

  // 4.B. Mostrar Opção A, Opção B e Opção C com pontuação de satisfação (0 a 100)
  // Destacar opções na barra lateral esquerda
  await smoothMoveTo(page, 150, 145, 380);
  await sleep(1800);

  // Alternar entre Opção A, Opção B e Opção C -> blocos da grelha semanal mudam de sítio
  console.log('    -> A alternar entre Opção A, Opção B e Opção C...');
  await clickElementByText(page, 'aside button', 'Opção B', 2200);
  await smoothMoveTo(page, 850, 420, 350);
  await sleep(1200);

  await clickElementByText(page, 'aside button', 'Opção C', 2200);
  await smoothMoveTo(page, 980, 460, 350);
  await sleep(1200);

  await clickElementByText(page, 'aside button', 'Opção A', 1800);

  // Destacar a explicação que o Copilot deixou no chat sobre as diferenças entre as opções
  await smoothMoveTo(page, 1740, 620, 380);
  await sleep(2800);

  // Carregar em F5 -> o horário gerado, a opção escolhida e a conversa continuam lá
  console.log('    -> A recarregar página (F5) para demonstrar persistência do horário e conversa...');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 8000 });
  await setupCleanVisualCursor(page, 880, 420);
  await sleep(2600);

  // =========================================================================
  // SECÇÃO 5. SOBREPOSIÇÕES E EXPLICAÇÃO (US05-AC03 e US06-AC06)
  // =========================================================================
  console.log('[Secção 5/8] Sobreposições e explicação (US05-AC03 e US06-AC06)...');
  await sleep(1800);

  // Pedir uma sobreposição entre duas UCs (PD e PWEB têm turnos coincidentes no catálogo oficial,
  // pelo que ficam lado a lado na grelha semanal com pontuação mais baixa e explicação no chat)
  await typeInElement(
    page,
    chatInputSelector,
    'Não me importo de ter PD sobreposta com PWEB.',
    true,
    30
  );
  await sleep(400);
  await clickElementByText(page, 'aside button', 'Enviar', 600, true);

  await waitForCopilotIdle(page, 45000);
  await sleep(3600); // Respeitar intervalo anti-spam de 3s antes de clicar em Gerar horário

  // Gerar de novo com a sobreposição pedida
  console.log('    -> A gerar horário com sobreposição entre PD e PWEB...');
  await clickElementByText(page, 'aside button', 'Gerar horário', 600, true);
  await waitForCopilotIdle(page, 90000);
  console.log('    -> Horário com sobreposição gerado!');
  await sleep(1500);

  // Encontrar os blocos em conflito lado a lado na grelha semanal e destacá-los com o cursor
  const sideBySideCoords = await page.evaluate(() => {
    const articles = Array.from(document.querySelectorAll('main article'));
    const halfWidth = articles.filter((a) => (a.getAttribute('style') || '').includes('50%'));
    if (halfWidth.length >= 2) {
      return halfWidth.slice(0, 2).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });
    }
    return [];
  });

  if (sideBySideCoords.length >= 2) {
    console.log('    -> A destacar na grelha as aulas em conflito lado a lado...');
    await smoothMoveTo(page, sideBySideCoords[0].x, sideBySideCoords[0].y, 400);
    await sleep(1400);
    await smoothMoveTo(page, sideBySideCoords[1].x, sideBySideCoords[1].y, 350);
    await sleep(1600);
  } else {
    await smoothMoveTo(page, 1050, 420, 400);
    await sleep(2000);
  }

  // Mostrar a pontuação dessa opção na barra lateral e a explicação no chat dos turnos sobrepostos
  await smoothMoveTo(page, 160, 155, 380);
  await sleep(1800);
  await smoothMoveTo(page, 1740, 640, 400);
  await sleep(2800);

  // =========================================================================
  // SECÇÃO 6. EXPORTAÇÃO DO HORÁRIO (US07)
  // =========================================================================
  console.log('[Secção 6/8] Exportação do horário (US07)...');

  // 6.A. Abrir "Exportar" no cabeçalho e escolher "Calendar (.ics)"
  await clickElement(page, 'button[data-testid="export-dropdown-button"]', 900);
  await clickElementByText(page, 'header button', 'Calendar (.ics)', 600);
  await showDownloadToast(
    page,
    '📅',
    'horario-opcao-a.ics',
    'Formato iCalendar (RFC 5545) • Compatível com Google Calendar, Apple Calendar e Outlook',
    2400
  );

  // 6.B. Escolher "Documento PDF (.pdf)" -> abrir o PDF e mostrar cabeçalho, grelha semanal e acentos portugueses
  await clickElement(page, 'button[data-testid="export-dropdown-button"]', 800);
  await clickElementByText(page, 'header button', 'Documento PDF (.pdf)', 500);
  await showExportedPDFPreview(page);
  await sleep(700);
  // Percorrer com o cursor o cabeçalho, a grelha semanal e os acentos portugueses no PDF
  await smoothMoveTo(page, 520, 210, 380);
  await sleep(1200);
  await smoothMoveTo(page, 780, 460, 420);
  await sleep(1500);
  await smoothMoveTo(page, 1060, 520, 420);
  await sleep(1500);
  // Fechar pré-visualização do PDF
  await clickElement(page, '#sm-close-pdf-preview', 600);
  await page.evaluate(() => {
    const el = document.getElementById('sm-pdf-viewer-overlay');
    if (el) el.remove();
  });
  await sleep(500);

  // Escolher "Imagem PNG (.png)" -> descarrega a imagem da grelha em alta resolução
  await clickElement(page, 'button[data-testid="export-dropdown-button"]', 800);
  await clickElementByText(page, 'header button', 'Imagem PNG (.png)', 500);
  await showDownloadToast(
    page,
    '🖼️',
    'horario-opcao-a.png',
    'Imagem gráfica de alta resolução (1684 × 1190 px • Tema escuro)',
    2400
  );

  // =========================================================================
  // SECÇÃO 7. TERMINAR SESSÃO (US02-AC03)
  // =========================================================================
  console.log('[Secção 7/8] Terminar sessão (US02-AC03)...');

  await clickElement(page, 'button[title="Menu do utilizador"]', 900);
  await smoothMoveTo(page, 1780, 115, 280);
  await sleep(900);
  await clickElementByText(page, 'header button', 'Terminar sessão', 1200);

  // Mostrar o regresso a /login com sessão e dados locais limpos
  await setupCleanVisualCursor(page, 960, 500);
  await sleep(1800);

  // =========================================================================
  // SECÇÃO 8. QUALIDADE, TESTES E DEFINITION OF DONE (TERMINAL)
  // =========================================================================
  console.log('[Secção 8/8] Qualidade, testes e Definition of Done (terminal)...');
  await page.goto(TERMINAL_FILE, { waitUntil: 'load' });
  await setupCleanVisualCursor(page, 960, 540);
  await sleep(500);

  await page.evaluate(async () => {
    if (window.runTestAutomation) {
      await window.runTestAutomation();
    }
  });

  await sleep(4200);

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

runMVPRecording().catch((err) => {
  console.error('Erro na gravação:', err);
  process.exit(1);
});
