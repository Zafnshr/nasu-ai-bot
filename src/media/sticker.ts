import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { TMP_DIR } from '../config.js';

const execFileAsync = promisify(execFile);

export async function imageToWhatsAppSticker(inputBuffer: Buffer, ext = 'png'): Promise<Buffer> {
  const id = randomUUID();
  const inPath = path.join(TMP_DIR, `stk_in_${id}.${ext}`);
  const outPath = path.join(TMP_DIR, `stk_out_${id}.webp`);

  await fs.writeFile(inPath, inputBuffer);
  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      inPath,
      '-vf',
      'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
      '-vcodec',
      'libwebp',
      '-lossless',
      '0',
      '-q:v',
      '75',
      '-preset',
      'default',
      '-an',
      '-vsync',
      '0',
      outPath,
    ]);
    return await fs.readFile(outPath);
  } finally {
    await Promise.all([fs.unlink(inPath).catch(() => {}), fs.unlink(outPath).catch(() => {})]);
  }
}

export async function webpStickerToPng(webpBuffer: Buffer): Promise<Buffer> {
  const id = randomUUID();
  const inPath = path.join(TMP_DIR, `webp_in_${id}.webp`);
  const outPath = path.join(TMP_DIR, `png_out_${id}.png`);

  await fs.writeFile(inPath, webpBuffer);
  try {
    await execFileAsync('ffmpeg', ['-y', '-i', inPath, '-frames:v', '1', outPath]);
    return await fs.readFile(outPath);
  } finally {
    await Promise.all([fs.unlink(inPath).catch(() => {}), fs.unlink(outPath).catch(() => {})]);
  }
}
