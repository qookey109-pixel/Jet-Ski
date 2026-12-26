'use strict';

// Renders the game's songs to WAV files with the same code and samples the game uses, to listen to or
// measure them. usage: node scripts/audio/render-preview.js <out folder> [song[:seconds[:finalLapAt]] ...]
// Needs playwright (or playwright-core with CHROMIUM_PATH set to a Chromium binary).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');

function loadChromium() {
  for (const name of ['playwright', 'playwright-core']) { try { return require(name).chromium; } catch (_) {} }
  throw new Error('Install playwright first.');
}

function wav(channels, rate) {
  const frames = channels[0].length;
  const out = Buffer.alloc(44 + frames * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + frames * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 4, 28);
  out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) for (let c = 0; c < 2; c++) {
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(channels[c][i] * 32767))), 44 + i * 4 + c * 2);
  }
  return out;
}

async function main() {
  const [outDir, ...jobs] = process.argv.slice(2);
  if (!outDir) throw new Error('Name an output folder.');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await loadChromium().launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    for (const file of ['audio-bank.js', 'score-core.js', 'score-player.js']) await page.addScriptTag({ path: path.join(ROOT, 'src', 'audio', file) });
    const mp3 = fs.readFileSync(path.join(ROOT, 'assets', 'audio', 'music.mp3')).toString('base64');
    const names = jobs.length ? jobs : await page.evaluate(() => Object.keys(window.JETSKI_SCORE.SONGS));
    for (const job of names) {
      const [song, seconds, finalAt] = job.split(':');
      const result = await page.evaluate(async ({ song, seconds, finalAt, mp3 }) => {
        const Score = window.JETSKI_SCORE, rate = 44100;
        const piece = Score.compile(song);
        const length = seconds || piece.bars.length * 16 * Score.secondsPerStep(piece) + 1.2;
        const context = new OfflineAudioContext(2, Math.ceil(length * rate), rate);
        const bytes = Uint8Array.from(atob(mp3), c => c.charCodeAt(0));
        const buffer = await context.decodeAudioData(bytes.buffer);
        const data = buffer.getChannelData(0);
        let click = 0; while (Math.abs(data[click]) < 0.25) click += 1;
        const player = window.JETSKI_SCORE_PLAYER.createPlayer(context, { buffer, click: click / rate, sounds: window.JETSKI_AUDIO_BANK.music.sounds }, context.destination);
        player.start(song, 0.02);
        if (finalAt) { player.schedule(finalAt); player.setFinalLap(true); }
        player.schedule(length);
        const out = await context.startRendering();
        const pack = array => { let text = ''; const view = new Uint8Array(array.buffer); for (let i = 0; i < view.length; i += 32768) text += String.fromCharCode.apply(null, view.subarray(i, i + 32768)); return btoa(text); };
        return { click: click / rate, decoded: buffer.duration, length, notes: player.state.notes, l: pack(out.getChannelData(0)), r: pack(out.getChannelData(1)) };
      }, { song, seconds: Number(seconds) || 0, finalAt: Number(finalAt) || 0, mp3 });
      const floats = text => { const raw = Buffer.from(text, 'base64'); return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); };
      const file = path.join(outDir, song + '.wav');
      fs.writeFileSync(file, wav([floats(result.l), floats(result.r)], 44100));
      console.log(JSON.stringify({ song, file, seconds: Number(result.length.toFixed(2)), notes: result.notes, click: result.click, decoded: result.decoded }));
    }
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error && error.stack || error); process.exitCode = 1; });
