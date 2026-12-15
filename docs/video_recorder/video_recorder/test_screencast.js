const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

async function testVideo() {
  const outputPath = path.join(__dirname, 'test_output.mp4');
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', '30',
    '-i', '-',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'fast',
    '-crf', '22',
    outputPath
  ]);

  ffmpeg.stderr.on('data', () => {}); // suprime logs

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: [
      '--window-size=1920,1080',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ],
    defaultViewport: {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1
    }
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });

  let currentFrame = null;
  const client = await page.createCDPSession();
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 85,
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

  // Aguarda primeiro frame
  while (!currentFrame) {
    await new Promise(r => setTimeout(r, 50));
  }

  // Ticker de 30 FPS para alimentar o FFmpeg
  const ticker = setInterval(() => {
    if (currentFrame && !ffmpeg.stdin.destroyed) {
      ffmpeg.stdin.write(currentFrame);
    }
  }, 1000 / 30);

  console.log('Gravando 3 segundos de teste...');
  await new Promise(r => setTimeout(r, 3000));

  clearInterval(ticker);
  await client.send('Page.stopScreencast');
  await browser.close();

  ffmpeg.stdin.end();
  await new Promise((resolve) => ffmpeg.on('close', resolve));

  console.log('Ficheiro de teste gerado com sucesso! Tamanho:', fs.statSync(outputPath).size, 'bytes');
}

testVideo().catch(err => {
  console.error('Erro:', err);
  process.exit(1);
});
