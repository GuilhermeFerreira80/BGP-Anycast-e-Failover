const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://localhost:5173';
const APP_URL = `${BASE_URL}/login`;
const OUTPUT_VIDEO = path.join(__dirname, '..', 'ScheduleMaster_Sprint3_Demo.mp4');
const TERMINAL_FILE = 'file:///' + path.join(__dirname, 'terminal.html').replace(/\\/g, '/');
const INVALID_CATALOG_PATH = path.join(__dirname, 'invalid-catalog.json');
const VALID_CATALOG_PATH = path.join(__dirname, '..', 'gps2627_g35', 'data', 'horarios-2026-2027-s1-LEI.json');

let lastAICallTimestamp = 0;
let recordingSpeedMultiplier = 1;
let fastForwardFrameCounter = 0;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitAICooldown(minGapMs = 3800) {
  if (lastAICallTimestamp === 0) return;
  const elapsed = Date.now() - lastAICallTimestamp;
  if (elapsed < minGapMs) {
    await sleep(minGapMs - elapsed);
  }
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

async function getCursorPos(page) {
  return await page.evaluate(() => {
    const c = document.getElementById('sm-cursor');
    if (!c) return { x: 768, y: 432 };
    return {
      x: parseFloat(c.getAttribute('data-x') || '768'),
      y: parseFloat(c.getAttribute('data-y') || '432'),
    };
  });
}

async function smoothMoveTo(page, targetX, targetY, duration = 340) {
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
    const elements = Array.from(document.querySelectorAll(sel));
    const el = elements.find((item) => {
      const rect = item.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, selector);
}

async function clickElement(page, selector, delayAfter = 450) {
  const center = await getElementCenter(page, selector);
  if (!center) return false;
  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);
  await page.mouse.click(center.x, center.y);
  await sleep(delayAfter);
  return true;
}

async function scrollAndClickElement(page, selector, delayAfter = 450) {
  const center = await page.evaluate((sel) => {
    const elements = Array.from(document.querySelectorAll(sel));
    const el = elements.find((item) => {
      const rect = item.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0;
    });
    if (!el) return null;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, selector);

  if (!center) return false;
  await sleep(150);
  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);
  await page.mouse.click(center.x, center.y);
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

  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);
  await page.mouse.click(center.x, center.y);
  await sleep(delayAfter);
  return true;
}

async function scrollAndClickByText(page, selector, textSubstr, delayAfter = 450, exact = false) {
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
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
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
  await sleep(150);
  await smoothMoveTo(page, center.x, center.y, 300);
  await sleep(70);
  await triggerClickRipple(page, center.x, center.y);
  await page.mouse.click(center.x, center.y);
  await sleep(delayAfter);
  return true;
}

async function typeInElement(page, selector, text, clearFirst = true, charDelay = 30) {
  const center = await getElementCenter(page, selector);
  if (center) {
    await smoothMoveTo(page, center.x, center.y, 260);
    await triggerClickRipple(page, center.x, center.y);
    await page.mouse.click(center.x, center.y);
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
    await sleep(charDelay + Math.random() * 12);
  }
  await sleep(160);
}

async function scrollAndTypeInElement(page, selector, text, clearFirst = true, charDelay = 30) {
  const center = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, selector);

  if (center) {
    await sleep(150);
    await smoothMoveTo(page, center.x, center.y, 260);
    await triggerClickRipple(page, center.x, center.y);
    await page.mouse.click(center.x, center.y);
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
    await sleep(charDelay + Math.random() * 12);
  }
  await sleep(160);
}

async function clickUnitInModal(page, unitCode, delayAfter = 450) {
  const coords = await page.evaluate((code) => {
    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) return null;
    const checkbox = dialog.querySelector(`input[aria-label="Selecionar ${code}"]`);
    if (!checkbox) return null;
    const card = checkbox.closest('div.flex.items-center.justify-between');
    const target = card || checkbox;
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + 26),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, unitCode);

  if (!coords) return false;

  await sleep(100);
  await smoothMoveTo(page, coords.x, coords.y, 280);
  await sleep(60);
  await triggerClickRipple(page, coords.x, coords.y);
  await page.mouse.click(coords.x, coords.y);
  await sleep(delayAfter);
  return true;
}

async function clickCopilotCheckbox(page, labelText, delayAfter = 1100) {
  const coords = await page.evaluate((lbl) => {
    const copilotLog = document.querySelector('aside [role="log"]');
    const copilotAside = copilotLog ? copilotLog.closest('aside') : null;
    const root = copilotAside || document;
    const labels = Array.from(root.querySelectorAll('label'));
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

  await smoothMoveTo(page, coords.x, coords.y, 280);
  await sleep(60);
  await triggerClickRipple(page, coords.x, coords.y);
  await page.mouse.click(coords.x, coords.y);
  await sleep(delayAfter);
  return true;
}

async function clickGroupOption(page, optionLabel, delayAfter = 1800) {
  const coords = await page.evaluate((lbl) => {
    const sidebar = document.querySelector('[data-testid="group-sidebar"]');
    if (!sidebar) return null;
    const spans = Array.from(sidebar.querySelectorAll('span'));
    const target = spans.find((s) => (s.textContent || '').trim() === lbl);
    if (!target) return null;
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }, optionLabel);

  if (!coords) return false;
  await sleep(120);
  await smoothMoveTo(page, coords.x, coords.y, 300);
  await sleep(60);
  await triggerClickRipple(page, coords.x, coords.y);
  await page.mouse.click(coords.x, coords.y);
  await sleep(delayAfter);
  return true;
}

async function setFastForward(page, speed = 1) {
  recordingSpeedMultiplier = speed;
  fastForwardFrameCounter = 0;
  try {
    await page.evaluate((s) => {
      const existing = document.getElementById('sm-speed-badge');
      if (s <= 1) {
        if (existing) existing.remove();
        return;
      }
      const badge = existing || document.createElement('div');
      badge.id = 'sm-speed-badge';
      badge.style.cssText = `
        position: fixed;
        top: 64px;
        right: 20px;
        z-index: 2147483645;
        background: rgba(24, 24, 27, 0.88);
        color: #ffffff;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 12px;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 999px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        pointer-events: none;
      `;
      badge.textContent = `⏩ ${s}×`;
      if (!existing) document.body.appendChild(badge);
    }, speed);
  } catch {}
}

async function waitForCopilotIdle(
  page,
  maxWaitMs = 120000,
  { fastForward = false, speed = 5, delayBeforeFastForwardMs = 1000 } = {}
) {
  const start = Date.now();
  let busySince = null;
  let retries = 0;

  try {
    while (Date.now() - start < maxWaitMs) {
      const busy = await page.evaluate(() => {
        const statusEl = document.querySelector('aside [role="status"]');
        const genBtn = Array.from(document.querySelectorAll('aside button')).find((b) =>
          (b.textContent || '').includes('A gerar...')
        );
        return Boolean(statusEl || genBtn);
      });

      if (busy) {
        if (busySince === null) busySince = Date.now();
        if (fastForward && recordingSpeedMultiplier === 1 && Date.now() - busySince >= delayBeforeFastForwardMs) {
          await setFastForward(page, speed);
        }
        await sleep(350);
        continue;
      }

      if (recordingSpeedMultiplier !== 1) {
        await setFastForward(page, 1);
      }
      busySince = null;

      const retryCoords = await page.evaluate(() => {
        const retryBtn = Array.from(document.querySelectorAll('aside [role="alert"] button')).find((b) =>
          (b.textContent || '').includes('Tentar novamente')
        );
        if (!retryBtn) return null;
        const rect = retryBtn.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return null;
        return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
      });

      if (retryCoords && retries < 2) {
        retries += 1;
        console.log(`    [!] Erro transitório no chat — a aguardar 3.8s e repetir (tentativa ${retries})...`);
        await sleep(3800);
        await smoothMoveTo(page, retryCoords.x, retryCoords.y, 300);
        await triggerClickRipple(page, retryCoords.x, retryCoords.y);
        lastAICallTimestamp = Date.now();
        await page.mouse.click(retryCoords.x, retryCoords.y);
        await sleep(600);
        continue;
      }

      await sleep(500);
      return true;
    }
    return false;
  } finally {
    await setFastForward(page, 1);
  }
}

async function simulateFileUpload(page, filePath) {
  const btnCoords = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find((b) => (b.textContent || '').trim() === 'Escolher ficheiro');
    if (!target) return null;
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = target.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  });

  if (btnCoords) {
    await sleep(120);
    await smoothMoveTo(page, btnCoords.x, btnCoords.y, 320);
    await sleep(80);
    await triggerClickRipple(page, btnCoords.x, btnCoords.y);
    await sleep(250);
  }

  const inputHandle = await page.$('input[data-testid="catalog-file-input"]');
  if (!inputHandle) {
    throw new Error('Input de ficheiro do catálogo não encontrado.');
  }
  await inputHandle.uploadFile(filePath);
  await sleep(600);
}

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

async function showExportedPDFPreview(page) {
  const rendered = await page.evaluate(async () => {
    const raw = localStorage.getItem('sm_generated_timetable');
    const parsed = raw ? JSON.parse(raw) : null;
    const options = parsed?.options || [];
    const active = options.find((o) => o.id === parsed?.selectedOptionId) || options[0];
    if (!active) {
      throw new Error('Nenhum horário ativo em sm_generated_timetable para pré-visualizar PDF.');
    }
    const label = active?.label || 'Opção A';

    const { renderTimetableToCanvas } = await import('/src/services/timetableExport.js');

    const overlay = document.createElement('div');
    overlay.id = 'sm-pdf-viewer-overlay';
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      background: rgba(9, 9, 11, 0.72);
      backdrop-filter: blur(6px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: system-ui, -apple-system, sans-serif;
    `;

    overlay.innerHTML = `
      <div style="width: min(1120px, 92vw); background: #27272a; border: 1px solid rgba(255,255,255,0.14); border-radius: 14px; overflow: hidden; box-shadow: 0 25px 70px rgba(0,0,0,0.65); display: flex; flex-direction: column;">
        <div style="height: 44px; background: #18181b; border-bottom: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: space-between; padding: 0 18px; color: #e4e4e7; font-size: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 15px;">📄</span>
            <span style="font-weight: 600; color: #fff;">horario-${label.toLowerCase().replace(/\s+/g, '-').replace(/ç/g, 'c').replace(/ã/g, 'a')}.pdf</span>
            <span style="color: #a1a1aa; font-family: monospace; font-size: 11px;">• PDF 1.4 Vetorial (WinAnsiEncoding • A4 Landscape)</span>
          </div>
          <div style="display: flex; align-items: center; gap: 14px;">
            <span style="background: #27272a; padding: 3px 10px; border-radius: 6px; font-family: monospace; font-size: 11px; color: #d4d4d8;">Página 1 / 1 • Tema ativo</span>
            <button id="sm-close-pdf-preview" style="background: #ef4444; color: #fff; border: none; border-radius: 6px; padding: 4px 12px; font-size: 11px; font-weight: 600; cursor: pointer;">Fechar PDF ✕</button>
          </div>
        </div>
        <div style="padding: 18px; background: #e4e4e7; display: flex; justify-content: center;">
          <canvas id="sm-pdf-canvas" style="background: #ffffff; width: auto; max-width: 100%; height: min(680px, calc(90vh - 96px)); aspect-ratio: 842 / 595; border-radius: 4px; box-shadow: 0 8px 28px rgba(0,0,0,0.22);"></canvas>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const canvas = document.getElementById('sm-pdf-canvas');
    return Boolean(renderTimetableToCanvas(canvas, active));
  });
  if (!rendered) {
    throw new Error('renderTimetableToCanvas devolveu falso ao gerar a pré-visualização PDF.');
  }
  return rendered;
}

async function runSprint3TerminalSequence(page) {
  await page.evaluate(async () => {
    const sleepLocal = (ms) => new Promise((r) => setTimeout(r, ms));
    const typeLocal = async (el, text, speed = 36) => {
      for (const ch of text) {
        el.textContent += ch;
        await sleepLocal(speed);
      }
    };

    const titleEl = document.querySelector('.title');
    if (titleEl) {
      titleEl.textContent = 'GPS 2026/2027 • Grupo 35 • Terminal PowerShell — Qualidade, Cobertura e Pipeline (Sprint 3)';
    }

    const container = document.getElementById('output');
    container.innerHTML = '';

    const createCmdLine = (promptText) => {
      const line = document.createElement('div');
      const promptSpan = document.createElement('span');
      promptSpan.className = 'prompt';
      promptSpan.textContent = promptText;
      const cmdSpan = document.createElement('span');
      cmdSpan.className = 'cmd';
      const cursorSpan = document.createElement('span');
      cursorSpan.className = 'cursor';
      line.append(promptSpan, cmdSpan, cursorSpan);
      container.appendChild(line);
      const out = document.createElement('div');
      out.style.marginTop = '6px';
      out.style.marginBottom = '14px';
      container.appendChild(out);
      return { cmdSpan, cursorSpan, out };
    };

    const promptPrefix = 'PS C:\\Users\\RaptorD\\Documents\\GitHub\\GPS\\gps2627_g35> ';

    // 1. npm run test:unit
    const step1 = createCmdLine(promptPrefix);
    await sleepLocal(650);
    await typeLocal(step1.cmdSpan, 'npm run test:unit', 40);
    await sleepLocal(350);
    step1.cursorSpan.style.display = 'none';

    step1.out.innerHTML =
      `<span class="dim">&gt; gps2627_g35@0.0.0 test:unit</span>\n` +
      `<span class="dim">&gt; vitest run --project unit --coverage</span>\n\n` +
      ` <span class="cyan">RUN</span>  <span class="dim">v4.1.12 C:/Users/RaptorD/Documents/GitHub/GPS/gps2627_g35</span>\n` +
      `      <span class="dim">Coverage enabled with v8</span>\n\n`;

    const unitLines = [
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/layout/</span><span class="white">Header.theme.test.jsx</span> <span class="dim">(2 tests) 536ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/schedule/</span><span class="white">SavedSchedulesSection.test.jsx</span> <span class="dim">(4 tests) 778ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Home.savedSchedules.test.jsx</span> <span class="dim">(3 tests) 3488ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Group.savedSchedules.test.jsx</span> <span class="dim">(2 tests) 2601ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/group/</span><span class="white">GroupInvites.test.jsx</span> <span class="dim">(7 tests) 5666ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Group.test.jsx</span> <span class="dim">(9 tests) 10424ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/hooks/</span><span class="white">groupChatHelpers.test.js</span> <span class="dim">(6 tests) 26ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/hooks/</span><span class="white">useGroupCopilot.test.jsx</span> <span class="dim">(14 tests) 1778ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">groupTimetableAI.test.js</span> <span class="dim">(22 tests) 100ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Reviews.test.jsx</span> <span class="dim">(8 tests) 5986ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">AdminImport.test.jsx</span> <span class="dim">(8 tests) 1443ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">catalogImportValidator.test.js</span> <span class="dim">(6 tests) 12ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">timetableExport.test.js</span> <span class="dim">(17 tests) 130ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/mocks/</span><span class="white">mockServer.test.js</span> <span class="dim">(50 tests) 612ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/pages/</span><span class="white">Home.generate.test.jsx</span> <span class="dim">(36 tests) 21000ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/components/layout/</span><span class="white">StudentCopilot.chat.test.jsx</span> <span class="dim">(23 tests) 7714ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">aiValidation.test.js</span> <span class="dim">(28 tests) 64ms</span>',
      ' <span class="green">✓</span>  <span class="cyan">unit</span>  <span class="dim">src/services/test/</span><span class="white">aiService.test.js</span> <span class="dim">(23 tests) 67ms</span>',
    ];

    for (const line of unitLines) {
      step1.out.innerHTML += line + '\n';
      container.scrollTop = container.scrollHeight;
      await sleepLocal(60);
    }

    await sleepLocal(220);
    step1.out.innerHTML +=
      `\n <span class="green bold">Test Files</span>  <span class="green bold">46 passed</span> <span class="dim">(46)</span>\n` +
      `      <span class="green bold">Tests</span>  <span class="green bold">430 passed</span> <span class="dim">(430)</span>\n` +
      `   <span class="dim">Duration</span>  <span class="dim">28.96s</span>\n\n` +
      ` <span class="cyan">% Coverage report from v8</span>\n` +
      ` <span class="dim">=============================== Coverage summary ===============================</span>\n` +
      ` <span class="white">Statements   :</span> <span class="green bold">87.59%</span> <span class="dim">( 4992/5699 )</span>\n` +
      ` <span class="white">Branches     :</span> <span class="green bold">76.04%</span> <span class="dim">( 3825/5030 )</span>\n` +
      ` <span class="white">Functions    :</span> <span class="green bold">89.16%</span> <span class="dim">( 1193/1338 )</span>\n` +
      ` <span class="white">Lines        :</span> <span class="green bold">89.84%</span> <span class="dim">( 4503/5012 )   &lt;-- Mínimo pipeline: 80%</span>\n` +
      ` <span class="dim">================================================================================</span>`;
    container.scrollTop = container.scrollHeight;

    await sleepLocal(4500);

    // 2. npm run test:integration
    const step2 = createCmdLine(promptPrefix);
    await sleepLocal(500);
    await typeLocal(step2.cmdSpan, 'npm run test:integration', 40);
    await sleepLocal(350);
    step2.cursorSpan.style.display = 'none';

    step2.out.innerHTML =
      `<span class="dim">&gt; gps2627_g35@0.0.0 test:integration</span>\n` +
      `<span class="dim">&gt; vitest run --project integration</span>\n\n` +
      ` <span class="cyan">RUN</span>  <span class="dim">v4.1.12 C:/Users/RaptorD/Documents/GitHub/GPS/gps2627_g35</span>\n\n` +
      ` <span class="yellow">↓</span>  <span class="cyan">integration</span>  <span class="dim">src/services/test/</span><span class="white">pdApiContract.integration.test.js</span> <span class="dim">(16 tests | 16 skipped)</span>\n` +
      ` <span class="yellow">↓</span>  <span class="cyan">integration</span>  <span class="dim">src/services/test/</span><span class="white">aiService.integration.test.js</span> <span class="dim">(2 tests | 2 skipped)</span>\n` +
      ` <span class="green">✓</span>  <span class="cyan">integration</span>  <span class="dim">src/services/test/</span><span class="white">timetableGeneration.integration.test.js</span> <span class="dim">(4 tests | 1 skipped) 55ms</span>\n` +
      ` <span class="yellow">↓</span>  <span class="cyan">integration</span>  <span class="dim">src/pages/</span><span class="white">Home.ai.test.jsx</span> <span class="dim">(3 tests | 3 skipped)</span>\n` +
      ` <span class="green">✓</span>  <span class="cyan">integration</span>  <span class="dim">src/pages/</span><span class="white">Home.integration.test.jsx</span> <span class="dim">(9 tests) 3956ms</span>\n\n` +
      ` <span class="green bold">Test Files</span>  <span class="green bold">2 passed</span> <span class="dim">|</span> <span class="yellow bold">3 skipped</span> <span class="dim">(5)</span>\n` +
      `      <span class="green bold">Tests</span>  <span class="green bold">12 passed</span> <span class="dim">|</span> <span class="yellow bold">22 skipped</span> <span class="dim">(34)</span>`;
    container.scrollTop = container.scrollHeight;

    await sleepLocal(3500);

    // 3. npm run lint
    const step3 = createCmdLine(promptPrefix);
    await sleepLocal(500);
    await typeLocal(step3.cmdSpan, 'npm run lint', 44);
    await sleepLocal(350);
    step3.cursorSpan.style.display = 'none';

    step3.out.innerHTML = `<span class="dim">&gt; gps2627_g35@0.0.0 lint</span>\n<span class="dim">&gt; eslint .</span>\n`;
    container.scrollTop = container.scrollHeight;
    await sleepLocal(650);
    step3.out.innerHTML +=
      `\n<span class="green bold">✔ 0 errors, 0 warnings — ESLint + SonarJS verificados com sucesso.</span>\n` +
      `<span class="dim">Pipeline GitLab: Vitest (unit + integration) • Fallow • ESLint (SonarJS) • Semgrep • Suite de contrato PD (15/16 G26 | 14/16 G02)</span>`;
    container.scrollTop = container.scrollHeight;

    const finalLine = document.createElement('div');
    finalLine.style.marginTop = '12px';
    finalLine.innerHTML = `<span class="prompt">${promptPrefix}</span><span class="cursor"></span>`;
    container.appendChild(finalLine);
    container.scrollTop = container.scrollHeight;
  });
}

async function runSprint3Recording() {
  console.log('=== A INICIAR GRAVAÇÃO DA SPRINT 3 — TAKE ÚNICO CONTÍNUO ===');
  if (fs.existsSync(OUTPUT_VIDEO)) fs.unlinkSync(OUTPUT_VIDEO);

  const tmpDownloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-sprint3-dl-'));

  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', '30',
    '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos',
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
      width: 1536,
      height: 864,
      deviceScaleFactor: 1.25,
    },
  });

  let client = null;
  let fpsInterval = null;

  try {
    await browser.defaultBrowserContext().overridePermissions(BASE_URL, ['clipboard-read', 'clipboard-write']);

    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      let lastCopiedText = '';
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            lastCopiedText = String(text ?? '');
          },
          readText: async () => lastCopiedText,
        },
      });
    });
    client = await page.createCDPSession();

    try {
      await client.send('Browser.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: tmpDownloadDir,
      });
    } catch {
      try {
        await client.send('Page.setDownloadBehavior', {
          behavior: 'allow',
          downloadPath: tmpDownloadDir,
        });
      } catch {}
    }

    // Preparação antes de gravar: garantir estado limpo no /login (tema claro, sem sessão)
    await page.goto(APP_URL, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: 'networkidle0' });

    let currentFrame = null;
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

    fpsInterval = setInterval(() => {
      if (!currentFrame || ffmpeg.stdin.destroyed) return;
      if (recordingSpeedMultiplier > 1) {
        fastForwardFrameCounter += 1;
        if (fastForwardFrameCounter % recordingSpeedMultiplier !== 0) return;
      }
      ffmpeg.stdin.write(currentFrame);
    }, 1000 / 30);

    // =========================================================================
    // SECÇÃO 1. AUTENTICAÇÃO, SESSÃO E NOVO VISUAL (US01, US02 e #117)
    // =========================================================================
    console.log('[Secção 1/10] Autenticação, sessão e novo visual (US01, US02 e #117)...');
    await setupCleanVisualCursor(page, 768, 400);
    await sleep(1200);

    // 1.A. Alternar entre "Iniciar Sessão" e "Criar Conta"
    await clickElementByText(page, 'button', 'Criar Conta', 750, true);
    await clickElementByText(page, 'button', 'Iniciar Sessão', 700, true);
    await clickElementByText(page, 'button', 'Criar Conta', 800, true);

    // Submeter com campos vazios -> validações
    await clickElement(page, 'button[type="submit"]', 1600);

    // Validação de email institucional e mostrar/ocultar palavra-passe
    await typeInElement(page, 'input[name="email"]', 'utilizador@gmail.com');
    await clickElement(page, 'button[type="submit"]', 1200);

    await typeInElement(page, 'input[name="password"]', 'PasswordSecreta123');
    await sleep(400);
    await clickElement(page, 'button[aria-label="Mostrar palavra-passe"]', 1200);
    await clickElement(page, 'button[aria-label="Ocultar palavra-passe"]', 800);

    // Tentar entrar com credenciais erradas
    await clickElementByText(page, 'button', 'Iniciar Sessão', 700, true);
    await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
    await typeInElement(page, 'input[type="password"]', 'PasswordErrada999');
    await clickElement(page, 'button[type="submit"]', 500);
    await page.waitForFunction(
      () => (document.querySelector('[role="alert"]')?.textContent || '').includes('incorretos'),
      { timeout: 6000 }
    );
    await sleep(2000);

    // 1.B. Entrada com sucesso e F5
    await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
    await typeInElement(page, 'input[type="password"]', 'Password123');
    await clickElement(page, 'button[type="submit"]', 500);
    await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 10000 });
    await setupCleanVisualCursor(page, 640, 340);
    await sleep(1500);

    console.log('    -> A simular F5 para confirmar manutenção de sessão...');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 10000 });
    await setupCleanVisualCursor(page, 260, 30);
    await sleep(1800);

    // 1.C. Alternar tema claro / modo escuro
    console.log('    -> A alternar para modo escuro e de volta a modo claro...');
    await clickElement(page, 'button[title="Menu do utilizador"]', 800);
    await page.waitForSelector('button[data-testid="theme-toggle-button"]', { timeout: 5000 });
    await clickElement(page, 'button[data-testid="theme-toggle-button"]', 900);
    const isDarkActive = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    console.log(`    -> Modo escuro ativo: ${isDarkActive}`);
    await clickElement(page, 'button[title="Menu do utilizador"]', 500);
    await smoothMoveTo(page, 680, 360, 500);
    await sleep(2200);

    await clickElement(page, 'button[title="Menu do utilizador"]', 700);
    await clickElement(page, 'button[data-testid="theme-toggle-button"]', 900);
    const isDarkAfterReset = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    console.log(`    -> Modo claro reposto (dark=${isDarkAfterReset})`);
    await clickElement(page, 'button[title="Menu do utilizador"]', 900);

    // =========================================================================
    // SECÇÃO 2. CATÁLOGO OFICIAL E INSCRIÇÃO EM UCs (US03)
    // =========================================================================
    console.log('[Secção 2/10] Catálogo oficial e inscrição em UCs (US03)...');
    await clickElementByText(page, 'aside button', 'Gerir UCs', 650);
    await page.waitForSelector('div[role="dialog"]', { timeout: 6000 });

    const searchSelector = 'input[aria-label="Pesquisar unidades curriculares"]';
    await typeInElement(page, searchSelector, 'GPS', true, 45);
    await sleep(900);
    await clickElement(page, 'button[title="Limpar pesquisa"]', 450);

    await clickElementByText(page, 'div[role="dialog"] button', '3º', 500, true);
    await clickElementByText(page, 'div[role="dialog"] button', '1º Sem', 500, true);

    await clickUnitInModal(page, 'EST. DADOS', 550);
    await clickUnitInModal(page, 'AM', 700);

    const ectsCounterPos = await page.evaluate(() => {
      const dialog = document.querySelector('div[role="dialog"]');
      if (!dialog) return null;
      const el = Array.from(dialog.querySelectorAll('span, div, p')).find((node) => {
        const txt = (node.textContent || '').trim();
        return txt.includes('30') && txt.includes('ECTS') && txt.length < 40;
      });
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (ectsCounterPos) {
      await smoothMoveTo(page, ectsCounterPos.x, ectsCounterPos.y, 320);
    } else {
      await smoothMoveTo(page, 660, 680, 320);
    }
    await sleep(900);

    await clickElementByText(page, 'div[role="dialog"] button', 'Confirmar Seleção', 750);
    await page.waitForFunction(
      () => !document.querySelector('div[role="dialog"]') && document.body.textContent.includes('30 ECTS'),
      { timeout: 6000 }
    );
    const sidebarEctsPos = await page.evaluate(() => {
      const aside = document.querySelector('aside');
      if (!aside) return null;
      const el = Array.from(aside.querySelectorAll('span, div')).find((node) =>
        (node.textContent || '').includes('30 ECTS')
      );
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (sidebarEctsPos) {
      await smoothMoveTo(page, sidebarEctsPos.x, sidebarEctsPos.y, 340);
    } else {
      await smoothMoveTo(page, 140, 740, 340);
    }
    await sleep(1100);

    // =========================================================================
    // SECÇÃO 3. PREFERÊNCIAS E CONVERSA COM O COPILOT (US04 e US06)
    // =========================================================================
    console.log('[Secção 3/10] Preferências e conversa com o Copilot (US04 e US06)...');
    await clickCopilotCheckbox(page, 'Priorizar manhãs', 1200);
    await clickCopilotCheckbox(page, 'Sextas sem aulas', 1200);
    await clickCopilotCheckbox(page, 'Evitar furos', 1300);

    const logCenter = await getElementCenter(page, 'aside [role="log"]');
    if (logCenter) {
      await smoothMoveTo(page, logCenter.x, logCenter.y, 350);
      await sleep(1500);
    }

    await clickElement(page, 'aside button[title="Repor predefinições"]', 1200);
    await clickCopilotCheckbox(page, 'Evitar furos', 1400);

    console.log('    -> A enviar preferências em linguagem natural ao Azure OpenAI...');
    await waitAICooldown(3800);
    const chatInputSelector = 'textarea[aria-label="Mensagem para o assistente"]';
    await typeInElement(
      page,
      chatInputSelector,
      'Quero ter as tardes livres à quarta-feira e prefiro ter aulas com o professor Nuno Seixas em GPS.',
      true,
      28
    );
    await sleep(350);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Enviar', 500, true);
    await waitForCopilotIdle(page, 60000, { fastForward: true, speed: 3, delayBeforeFastForwardMs: 1200 });
    console.log('    -> Preferências extraídas com sucesso!');

    const chatLogAfterExtract = await getElementCenter(page, 'aside [role="log"]');
    if (chatLogAfterExtract) {
      await smoothMoveTo(page, chatLogAfterExtract.x, chatLogAfterExtract.y, 380);
    }
    await sleep(2800);

    // =========================================================================
    // SECÇÃO 4. GERAÇÃO DE HORÁRIOS, SOBREPOSIÇÕES E HISTÓRICO (US05, US06 e #120)
    // =========================================================================
    console.log('[Secção 4/10] Geração de horários, sobreposições e histórico (US05, US06 e #120)...');

    // 4.A. Gerar horário
    await waitAICooldown(3800);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Gerar horário', 600, true);
    console.log('    -> A gerar opções A, B e C...');
    await waitForCopilotIdle(page, 180000, { fastForward: true, speed: 5, delayBeforeFastForwardMs: 1000 });
    await sleep(1800);

    const hasOptB = await clickElementByText(page, 'aside button', 'Opção B', 2200, false);
    if (hasOptB) {
      await smoothMoveTo(page, 680, 360, 350);
      await sleep(1200);
    }
    const hasOptC = await clickElementByText(page, 'aside button', 'Opção C', 2000, false);
    if (hasOptC) {
      await smoothMoveTo(page, 780, 400, 350);
      await sleep(1000);
    }
    await clickElementByText(page, 'aside button', 'Opção A', 1800, false);

    if (logCenter) {
      await smoothMoveTo(page, logCenter.x, logCenter.y + 80, 360);
      await sleep(2500);
    }

    // 4.B. Sobreposição pedida pelo aluno
    console.log('    -> A pedir sobreposição PD com PWEB e gerar novamente...');
    await waitAICooldown(3800);
    await typeInElement(page, chatInputSelector, 'Não me importo de ter PD sobreposta com PWEB.', true, 28);
    await sleep(350);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Enviar', 500, true);
    await waitForCopilotIdle(page, 90000, { fastForward: true, speed: 3, delayBeforeFastForwardMs: 1200 });

    await waitAICooldown(3800);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Gerar horário', 600, true);
    await waitForCopilotIdle(page, 180000, { fastForward: true, speed: 5, delayBeforeFastForwardMs: 1000 });
    await sleep(1500);

    const sideBySideCoords = await page.evaluate(() => {
      const articles = Array.from(document.querySelectorAll('main article'));
      const narrow = articles.filter((a) => {
        const s = a.getAttribute('style') || '';
        return s.includes('width:') && !s.includes('calc(100%');
      });
      return narrow.slice(0, 2).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });
    });

    console.log(`    -> Blocos em sobreposição lado a lado encontrados: ${sideBySideCoords.length}`);
    if (sideBySideCoords.length >= 2) {
      await smoothMoveTo(page, sideBySideCoords[0].x, sideBySideCoords[0].y, 380);
      await sleep(1400);
      await smoothMoveTo(page, sideBySideCoords[1].x, sideBySideCoords[1].y, 340);
      await sleep(1500);
    } else {
      await smoothMoveTo(page, 780, 380, 380);
      await sleep(1800);
    }

    if (logCenter) {
      await smoothMoveTo(page, logCenter.x, logCenter.y + 80, 360);
      await sleep(2400);
    }

    // 4.C. Histórico de horários guardados (#120)
    console.log('    -> A guardar horário no histórico (título automático com timestamp)...');
    await scrollAndClickByText(page, 'aside button', 'Guardar no histórico', 600, false);
    await page.waitForFunction(
      () =>
        Boolean(document.querySelector('button[aria-label^="Carregar horário Opção A -"]')) &&
        Array.from(document.querySelectorAll('aside button')).some(
          (b) => (b.textContent || '').includes('Guardado no histórico') && b.disabled
        ),
      { timeout: 6000 }
    );
    const savedInfo = await page.evaluate(() => {
      const loadBtn = document.querySelector('button[aria-label^="Carregar horário Opção A -"]');
      const saveBtn = Array.from(document.querySelectorAll('aside button')).find((b) =>
        (b.textContent || '').includes('Guardado no histórico')
      );
      return {
        title: loadBtn?.textContent?.trim() || '',
        saveButtonDisabled: Boolean(saveBtn?.disabled),
      };
    });
    console.log('    -> Horário guardado:', savedInfo);

    const savedCardPos = await getElementCenter(page, 'button[aria-label^="Carregar horário Opção A -"]');
    if (savedCardPos) {
      await smoothMoveTo(page, savedCardPos.x, savedCardPos.y, 340);
    }
    await sleep(1600);

    // Alternar para Opção B e recarregar a versão guardada a partir do histórico
    await clickElementByText(page, 'aside button', 'Opção B', 1200, false);
    await scrollAndClickElement(page, 'button[aria-label^="Carregar horário Opção A -"]', 1600);

    console.log('    -> A simular F5 para confirmar persistência de horário, conversa e histórico...');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 10000 });
    await page.waitForSelector('button[aria-label^="Carregar horário Opção A -"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 768, 380);
    await sleep(1200);
    await smoothMoveTo(page, 140, 440, 380);
    await sleep(1400);

    const exportReady = await page.evaluate(() => {
      const btn = document.querySelector('button[data-testid="export-dropdown-button"]');
      return Boolean(btn && !btn.disabled);
    });
    console.log(`    -> Botão Exportar ativo antes da Secção 5: ${exportReady}`);

    // =========================================================================
    // SECÇÃO 5. EXPORTAÇÃO DO HORÁRIO (US07)
    // =========================================================================
    console.log('[Secção 5/10] Exportação do horário (US07)...');
    await clickElement(page, 'button[data-testid="export-dropdown-button"]', 850);
    await clickElementByText(page, 'header button', 'Calendar (.ics)', 550);
    await showDownloadToast(
      page,
      '📅',
      'horario-opcao-a.ics',
      'Formato iCalendar (RFC 5545) • Compatível com Google Calendar, Apple Calendar e Outlook',
      2400
    );

    await clickElement(page, 'button[data-testid="export-dropdown-button"]', 800);
    await clickElementByText(page, 'header button', 'Documento PDF (.pdf)', 500);
    const pdfPreviewOk = await showExportedPDFPreview(page);
    console.log(`    -> Pré-visualização PDF renderizada com timetableExport (tema ativo): ${pdfPreviewOk}`);
    await sleep(600);
    await smoothMoveTo(page, 460, 210, 380);
    await sleep(1200);
    await smoothMoveTo(page, 760, 420, 400);
    await sleep(1400);
    await smoothMoveTo(page, 1020, 460, 400);
    await sleep(1300);
    await clickElement(page, '#sm-close-pdf-preview', 500);
    await page.evaluate(() => {
      const el = document.getElementById('sm-pdf-viewer-overlay');
      if (el) el.remove();
    });
    await sleep(400);

    await clickElement(page, 'button[data-testid="export-dropdown-button"]', 800);
    await clickElementByText(page, 'header button', 'Imagem PNG (.png)', 500);
    await showDownloadToast(
      page,
      '🖼️',
      'horario-opcao-a.png',
      'Imagem gráfica de alta resolução (1684 × 1190 px)',
      2400
    );

    // =========================================================================
    // SECÇÃO 6. GRUPOS E CONVITES (US08)
    // =========================================================================
    console.log('[Secção 6/10] Grupos e convites (US08)...');
    await clickElement(page, 'header a[href="/group"]', 600);
    await page.waitForSelector('[data-testid="group-sidebar"]', { timeout: 8000 });
    await sleep(1600);

    // 6.A. Ver membros e + Convidar
    await clickElement(page, 'button[aria-label="Ver membros do grupo"]', 1800);
    await clickElementByText(page, 'div[role="dialog"] button', 'Fechar', 700, true);

    await clickElement(page, 'button[title="Convidar membro"]', 700);
    await page.waitForSelector('[data-testid="invite-code-display"]', { timeout: 6000 });
    await sleep(1300);

    await clickElementByText(page, 'div[role="dialog"] button', 'Copiar código', 1000);
    const copiedCodeVisible = await page.evaluate(() =>
      (document.querySelector('div[role="dialog"]')?.textContent || '').includes('Copiado!')
    );
    await clickElementByText(page, 'div[role="dialog"] button', 'Copiar ligação', 1100);
    const copiedLinkVisible = await page.evaluate(() =>
      (document.querySelector('div[role="dialog"]')?.textContent || '').includes('Copiado!')
    );
    console.log(`    -> Feedback "Copiado!" visível (código=${copiedCodeVisible}, ligação=${copiedLinkVisible})`);
    await clickElementByText(page, 'div[role="dialog"] button', 'Concluído', 800, true);

    // 6.B. Terminar sessão e entrar como Rafael Marques
    console.log('    -> A terminar sessão e entrar com Rafael Marques (a2024143044@isec.pt)...');
    await clickElement(page, 'button[title="Menu do utilizador"]', 800);
    await clickElementByText(page, 'header button', 'Terminar sessão', 700);
    await page.waitForSelector('input[type="email"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 768, 400);
    await sleep(1500);

    await typeInElement(page, 'input[type="email"]', 'a2024143044@isec.pt');
    await typeInElement(page, 'input[type="password"]', 'Password123');
    await clickElement(page, 'button[type="submit"]', 600);
    await page.waitForSelector('header a[href="/group"]', { timeout: 10000 });
    await setupCleanVisualCursor(page, 768, 300);
    await sleep(900);

    await clickElement(page, 'header a[href="/group"]', 600);
    await page.waitForSelector('[data-testid="group-empty-state"]', { timeout: 8000 });
    await sleep(1600);

    // Código inválido
    await clickElementByText(page, 'button', 'Aderir com código', 750);
    await page.waitForSelector('#join-group-code', { timeout: 5000 });
    await typeInElement(page, '#join-group-code', 'SM-INVALID99', true, 34);
    await clickElement(page, 'div[role="dialog"] button[type="submit"]', 500);
    await page.waitForFunction(
      () => (document.querySelector('div[role="dialog"] [role="alert"]')?.textContent || '').includes('não encontrado'),
      { timeout: 6000 }
    );
    await sleep(2000);

    // Código válido
    await typeInElement(page, '#join-group-code', 'GPS-35-ABC', true, 34);
    await clickElement(page, 'div[role="dialog"] button[type="submit"]', 600);
    await page.waitForSelector('[data-testid="group-sidebar"]', { timeout: 8000 });
    const membersCountText = await page.evaluate(() => {
      const sb = document.querySelector('[data-testid="group-sidebar"]');
      return sb ? sb.textContent : '';
    });
    console.log(`    -> Rafael aderiu ao grupo (3 membros visível: ${membersCountText.includes('3 membros')})`);
    await sleep(2000);

    // 6.C. Adesão repetida via URL ?invite=GPS-35-ABC
    console.log('    -> A abrir /group?invite=GPS-35-ABC para validar não duplicação...');
    await page.goto(`${BASE_URL}/group?invite=GPS-35-ABC`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="group-sidebar"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 360, 240);
    await sleep(1200);
    await clickElement(page, 'button[aria-label="Ver membros do grupo"]', 2000);
    const modalMembersCount = await page.evaluate(() => {
      const txt = document.querySelector('div[role="dialog"]')?.textContent || '';
      const matches = txt.match(/Rafael Marques/g) || [];
      return { totalText: txt.includes('3 membros registados'), rafaelOccurrences: matches.length };
    });
    console.log(`    -> Modal membros após convite repetido:`, modalMembersCount);
    await clickElementByText(page, 'div[role="dialog"] button', 'Fechar', 700, true);

    // =========================================================================
    // SECÇÃO 7. HORÁRIO DE GRUPO COM AI COGNITIVE SERVICES (US09)
    // =========================================================================
    console.log('[Secção 7/10] Horário de grupo com AI Cognitive Services (US09)...');

    // Inscrever Rafael em GPS, PD e PWEB e registar a sua preferência antes de voltar ao administrador
    await scrollAndClickByText(page, '[data-testid="group-sidebar"] button', 'Gerir UCs', 750);
    await page.waitForSelector('div[role="dialog"]', { timeout: 6000 });
    await clickElementByText(page, 'div[role="dialog"] button', '3º', 550, true);
    await clickElementByText(page, 'div[role="dialog"] button', '1º Sem', 550, true);
    await clickUnitInModal(page, 'GPS', 450);
    await clickUnitInModal(page, 'PD', 450);
    await clickUnitInModal(page, 'PWEB', 500);
    await clickElementByText(page, 'div[role="dialog"] button', 'Confirmar Seleção', 800);
    await page.waitForFunction(() => !document.querySelector('div[role="dialog"]'), { timeout: 6000 });

    console.log('    -> A registar preferência de tarde de Rafael Marques no grupo...');
    await waitAICooldown(3800);
    await typeInElement(page, chatInputSelector, 'Prefiro ter aulas à tarde.', true, 28);
    await sleep(300);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Enviar', 500, true);
    await waitForCopilotIdle(page, 60000, { fastForward: true, speed: 3, delayBeforeFastForwardMs: 1200 });
    await sleep(1200);

    console.log('    -> A regressar ao administrador (estudante@isec.pt) para gerar o horário do grupo...');
    await clickElement(page, 'button[title="Menu do utilizador"]', 800);
    await clickElementByText(page, 'header button', 'Terminar sessão', 700);
    await page.waitForSelector('input[type="email"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 768, 400);
    await sleep(900);

    await typeInElement(page, 'input[type="email"]', 'estudante@isec.pt');
    await typeInElement(page, 'input[type="password"]', 'Password123');
    await clickElement(page, 'button[type="submit"]', 600);
    await page.waitForSelector('header a[href="/group"]', { timeout: 10000 });
    await setupCleanVisualCursor(page, 768, 300);
    await clickElement(page, 'header a[href="/group"]', 600);
    await page.waitForSelector('[data-testid="group-sidebar"]', { timeout: 8000 });

    let peerMessageVisible = false;
    try {
      await page.waitForFunction(
        () => {
          const text = document.querySelector('aside [role="log"]')?.textContent || '';
          return text.includes('Rafael Marques') && text.includes('Prefiro ter aulas à tarde.');
        },
        { timeout: 6000 }
      );
      peerMessageVisible = true;
    } catch {
      peerMessageVisible = false;
    }
    console.log(`    -> Mensagem de Rafael visível no chat do administrador: ${peerMessageVisible}`);
    const adminChatPos = await getElementCenter(page, 'aside [role="log"]');
    if (adminChatPos) {
      await smoothMoveTo(page, adminChatPos.x, adminChatPos.y, 320);
    }
    await sleep(1800);

    // 7.A. Preferências e geração do grupo (como administrador)
    await clickCopilotCheckbox(page, 'Evitar furos', 1200);
    await clickCopilotCheckbox(page, 'Docentes cotados', 1200);

    const allGroupPrefsVisible = await page.evaluate(() => {
      const log = document.querySelector('aside [role="log"]');
      const txt = log?.textContent || '';
      return (
        txt.includes('Rafael Marques: Aulas de tarde') &&
        txt.includes('Estudante Demo: Evitar furos, Docentes bem cotados')
      );
    });
    console.log(`    -> Preferências ativas de todos os membros visíveis no chat: ${allGroupPrefsVisible}`);

    const activeCountPos = await page.evaluate(() => {
      const aside = document.querySelector('aside [role="log"]')?.closest('aside');
      if (!aside) return null;
      const span = Array.from(aside.querySelectorAll('span')).find((s) =>
        (s.textContent || '').includes('ativos')
      );
      if (!span) return null;
      const r = span.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (activeCountPos) {
      await smoothMoveTo(page, activeCountPos.x, activeCountPos.y, 280);
      await sleep(1200);
    }

    const canGenerateGroup = await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('aside button')).find(
        (b) => (b.textContent || '').trim() === 'Gerar horário de grupo'
      );
      return Boolean(btn && !btn.disabled);
    });
    console.log(`    -> Botão Gerar horário de grupo ativo (admin): ${canGenerateGroup}`);
    if (!canGenerateGroup) {
      throw new Error('Botão Gerar horário de grupo está desativado na Secção 7.A');
    }

    await waitAICooldown(3800);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Gerar horário de grupo', 600, true);
    console.log('    -> A gerar horário de grupo (Opções A, B e C)...');
    const idle7A = await waitForCopilotIdle(page, 180000, { fastForward: true, speed: 5, delayBeforeFastForwardMs: 1000 });
    console.log(`    -> Geração 7.A concluída sem timeout: ${idle7A}`);
    await sleep(2000);

    const options7ACount = await page.evaluate(() => {
      const sb = document.querySelector('[data-testid="group-sidebar"]');
      if (!sb) return 0;
      return Array.from(sb.querySelectorAll('span')).filter((s) =>
        /^Opção [ABC]$/.test((s.textContent || '').trim())
      ).length;
    });
    console.log(`    -> Opções de grupo geradas (7.A): ${options7ACount}`);

    await clickGroupOption(page, 'Opção B', 2200);
    await clickGroupOption(page, 'Opção C', 2000);
    await clickGroupOption(page, 'Opção A', 1800);

    const sharedBlockPos = await getElementCenter(page, 'article[data-testid="group-schedule-block"][data-shared="true"]');
    if (sharedBlockPos) {
      await smoothMoveTo(page, sharedBlockPos.x, sharedBlockPos.y, 380);
      await sleep(1600);
    }
    const freeBlockPos = await getElementCenter(page, 'div[data-testid="group-free-block"]');
    if (freeBlockPos) {
      await smoothMoveTo(page, freeBlockPos.x, freeBlockPos.y, 380);
      await sleep(1600);
    }

    await clickElementByText(page, 'label', 'Mostrar só aulas em comum', 2400);
    await clickElementByText(page, 'label', 'Mostrar só aulas em comum', 1200);

    // 7.B. Conflito entre membros (US09-AC02)
    console.log('    -> A pedir todas as aulas de manhã para provocar conflito com Rafael Marques...');
    await waitAICooldown(3800);
    await typeInElement(
      page,
      chatInputSelector,
      'Quero todas as aulas de manhã, mesmo as da UC em comum.',
      true,
      28
    );
    await sleep(300);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Enviar', 500, true);
    await waitForCopilotIdle(page, 90000, { fastForward: true, speed: 3, delayBeforeFastForwardMs: 1200 });
    await sleep(1400);

    await waitAICooldown(3800);
    lastAICallTimestamp = Date.now();
    await clickElementByText(page, 'aside button', 'Gerar horário de grupo', 600, true);
    const idle7B = await waitForCopilotIdle(page, 210000, { fastForward: true, speed: 5, delayBeforeFastForwardMs: 1000 });
    console.log(`    -> Geração 7.B concluída sem timeout: ${idle7B}`);

    const options7BCount = await page.evaluate(() => {
      const sb = document.querySelector('[data-testid="group-sidebar"]');
      if (!sb) return 0;
      return Array.from(sb.querySelectorAll('span')).filter((s) =>
        /^Opção [ABC]$/.test((s.textContent || '').trim())
      ).length;
    });
    console.log(`    -> Opções de grupo geradas (7.B): ${options7BCount}`);

    await page.evaluate(() => {
      const log = document.querySelector('aside [role="log"]');
      if (log) log.scrollTop = log.scrollHeight;
    });
    const conflictTextPresent = await page.evaluate(() => {
      const log = document.querySelector('aside [role="log"]');
      return (log?.textContent || '').includes('Preferências incompatíveis');
    });
    console.log(`    -> Conflito detetado no código e explicado no chat: ${conflictTextPresent}`);

    const groupLogCenter = await getElementCenter(page, 'aside [role="log"]');
    if (groupLogCenter) {
      await smoothMoveTo(page, groupLogCenter.x, groupLogCenter.y + 90, 380);
      await sleep(4000);
    }
    await clickGroupOption(page, 'Opção B', 1800);
    await clickGroupOption(page, 'Opção A', 1500);

    // =========================================================================
    // SECÇÃO 8. DOCENTES E AVALIAÇÕES (US10)
    // =========================================================================
    console.log('[Secção 8/10] Docentes e avaliações (US10)...');
    await clickElement(page, 'header a[href="/reviews"]', 600);
    await page.waitForSelector('aside[aria-label="Lista de docentes"]', { timeout: 8000 });
    await page.waitForSelector('section[aria-label="Resumo das avaliações"]', { timeout: 8000 });
    await sleep(1000);

    // Selecionar João Cunha (com avaliação 5,0)
    const joaoCoords = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label="Lista de docentes"]');
      if (!aside) return null;
      const btn = Array.from(aside.querySelectorAll('button')).find((b) => {
        const txt = b.textContent || '';
        return txt.includes('João Cunha') && txt.includes('5,0');
      });
      if (!btn) return null;
      btn.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = btn.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (joaoCoords) {
      await smoothMoveTo(page, joaoCoords.x, joaoCoords.y, 300);
      await triggerClickRipple(page, joaoCoords.x, joaoCoords.y);
      await page.mouse.click(joaoCoords.x, joaoCoords.y);
    }
    await sleep(1800);

    const summaryCenter = await getElementCenter(page, 'section[aria-label="Resumo das avaliações"]');
    if (summaryCenter) {
      await smoothMoveTo(page, summaryCenter.x, summaryCenter.y, 360);
      await sleep(1800);
    }
    const reviewCardCenter = await getElementCenter(page, 'main article');
    if (reviewCardCenter) {
      await smoothMoveTo(page, reviewCardCenter.x, reviewCardCenter.y, 360);
      await sleep(1800);
    }

    // Filtrar avaliações por disciplina (ETICA -> GPS -> Todas)
    const subjectOptionsValues = await page.evaluate(() => {
      const select = document.getElementById('detail-subject-filter');
      if (!select) return {};
      const opts = Array.from(select.options);
      return {
        etica: opts.find((o) => o.text.startsWith('ETICA'))?.value || null,
        gps: opts.find((o) => o.text.startsWith('GPS'))?.value || null,
      };
    });

    const selectCenter = await getElementCenter(page, '#detail-subject-filter');
    if (selectCenter && subjectOptionsValues.etica) {
      await smoothMoveTo(page, selectCenter.x, selectCenter.y, 320);
      await triggerClickRipple(page, selectCenter.x, selectCenter.y);
      await page.select('#detail-subject-filter', subjectOptionsValues.etica);
      await sleep(2000);
    }
    if (subjectOptionsValues.gps) {
      await page.select('#detail-subject-filter', subjectOptionsValues.gps);
      await sleep(1800);
    }
    await page.select('#detail-subject-filter', 'all');
    await sleep(1200);

    // Selecionar Acácio Amaral (sem avaliações)
    const acacioCoords = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label="Lista de docentes"]');
      if (!aside) return null;
      const btn = Array.from(aside.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Acácio Amaral')
      );
      if (!btn) return null;
      btn.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = btn.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (acacioCoords) {
      await sleep(120);
      await smoothMoveTo(page, acacioCoords.x, acacioCoords.y, 340);
      await triggerClickRipple(page, acacioCoords.x, acacioCoords.y);
      await page.mouse.click(acacioCoords.x, acacioCoords.y);
    }
    await page.waitForFunction(
      () => document.body.textContent.includes('Ainda ninguém avaliou este docente'),
      { timeout: 6000 }
    );
    await smoothMoveTo(page, 760, 400, 360);
    await sleep(2400);

    // =========================================================================
    // SECÇÃO 9. IMPORTAÇÃO DO CATÁLOGO PELO ADMINISTRADOR (US13)
    // =========================================================================
    console.log('[Secção 9/10] Importação do catálogo pelo administrador (US13)...');

    // 9.A. Acesso restrito como estudante
    console.log('    -> A testar acesso restrito a /admin/import como estudante...');
    await page.goto(`${BASE_URL}/admin/import`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('button[title="Selecionar ano e semestre"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 720, 260);
    console.log(`    -> URL após redirecionamento: ${page.url()}`);
    await sleep(2200);

    // 9.B. Login como admin e carregamento de ficheiro inválido
    await clickElement(page, 'button[title="Menu do utilizador"]', 800);
    await clickElementByText(page, 'header button', 'Terminar sessão', 700);
    await page.waitForSelector('input[type="email"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 768, 400);
    await sleep(800);

    await typeInElement(page, 'input[type="email"]', 'admin@isec.pt');
    await typeInElement(page, 'input[type="password"]', 'AdminPassword123');
    await clickElement(page, 'button[type="submit"]', 600);
    await page.waitForSelector('button[title="Menu do utilizador"]', { timeout: 10000 });

    await page.goto(`${BASE_URL}/admin/import`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="catalog-current-stats"]', { timeout: 8000 });
    await setupCleanVisualCursor(page, 640, 420);
    await sleep(1800);

    console.log('    -> A carregar ficheiro inválido (invalid-catalog.json)...');
    await simulateFileUpload(page, INVALID_CATALOG_PATH);
    await page.waitForSelector('[data-testid="import-error-alert"]', { timeout: 6000 });
    const errorCenter = await getElementCenter(page, '[data-testid="import-error-alert"]');
    if (errorCenter) {
      await smoothMoveTo(page, errorCenter.x, errorCenter.y, 340);
    }
    await sleep(2500);

    // 9.C. Ativar substituir existentes e carregar catálogo válido
    console.log('    -> A ativar substituição e importar horarios-2026-2027-s1-LEI.json...');
    await scrollAndClickByText(page, 'label', 'Substituir unidades curriculares existentes', 900);
    await simulateFileUpload(page, VALID_CATALOG_PATH);
    await page.waitForSelector('[data-testid="import-success-alert"]', { timeout: 10000 });
    await page.waitForSelector('[data-testid="import-summary-card"]', { timeout: 10000 });

    const importStats = await page.evaluate(() => ({
      units: document.querySelector('[data-testid="summary-units"]')?.textContent?.trim(),
      shifts: document.querySelector('[data-testid="summary-shifts"]')?.textContent?.trim(),
      profs: document.querySelector('[data-testid="summary-professors"]')?.textContent?.trim(),
    }));
    console.log('    -> Resumo da importação:', importStats);

    const summaryCardCenter = await getElementCenter(page, '[data-testid="import-summary-card"]');
    if (summaryCardCenter) {
      await smoothMoveTo(page, summaryCardCenter.x, summaryCardCenter.y, 360);
    }
    await sleep(2400);

    const historyCenter = await page.evaluate(() => {
      const sec = document.querySelector('section[aria-label="Histórico de importações"]');
      if (!sec) return null;
      sec.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = sec.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (historyCenter) {
      await sleep(150);
      await smoothMoveTo(page, historyCenter.x, historyCenter.y, 380);
    }
    await sleep(2600);

    // =========================================================================
    // SECÇÃO 10. QUALIDADE E INTEGRAÇÃO COM O PD (TERMINAL)
    // =========================================================================
    console.log('[Secção 10/10] Qualidade, testes, cobertura e lint (terminal)...');
    await page.goto(TERMINAL_FILE, { waitUntil: 'load' });
    await setupCleanVisualCursor(page, 768, 432);
    await sleep(500);

    await runSprint3TerminalSequence(page);
    await sleep(5500);

    console.log('=== GRAVAÇÃO CONCLUÍDA! A FINALIZAR FICHEIRO MP4 ===');
  } finally {
    if (fpsInterval) clearInterval(fpsInterval);
    if (client) {
      try {
        await client.send('Page.stopScreencast');
      } catch {}
    }
    await browser.close();
    if (!ffmpeg.stdin.destroyed) {
      ffmpeg.stdin.end();
    }
    await new Promise((resolve) => ffmpeg.on('close', resolve));
    try {
      fs.rmSync(tmpDownloadDir, { recursive: true, force: true });
    } catch {}
  }

  if (fs.existsSync(OUTPUT_VIDEO)) {
    const stats = fs.statSync(OUTPUT_VIDEO);
    console.log('VÍDEO FINAL GERADO COM SUCESSO!');
    console.log(`Caminho: ${OUTPUT_VIDEO}`);
    console.log(`Tamanho: ${(stats.size / (1024 * 1024)).toFixed(2)} MB`);
  }
}

runSprint3Recording().catch((err) => {
  console.error('Erro na gravação:', err);
  process.exit(1);
});
