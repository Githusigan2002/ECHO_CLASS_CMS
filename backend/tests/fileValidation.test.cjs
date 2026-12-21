const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');

test('the development upload parser accepts valid PDFs and images in a child process', () => {
  const program = `
    import assert from 'node:assert/strict';
    import fs from 'node:fs/promises';
    import path from 'node:path';
    import { tmpdir } from 'node:os';
    import { PDFDocument } from 'pdf-lib';
    import sharp from 'sharp';
    import { inspectPrivateObject } from './src/services/fileValidation.ts';

    const directory = await fs.mkdtemp(path.join(tmpdir(), 'echo-parser-'));
    const file = path.join(directory, 'object');
    try {
      const pdf = await PDFDocument.create();
      pdf.addPage();
      await fs.writeFile(file, await pdf.save());
      assert.equal(await inspectPrivateObject('assignment.pdf', file), 'application/pdf');
      const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'white' } }).png().toBuffer();
      await fs.writeFile(file, image);
      assert.equal(await inspectPrivateObject('assignment.png', file), 'image/png');
      await assert.rejects(inspectPrivateObject('assignment.pdf', file), { status: 422 });
      await assert.rejects(inspectPrivateObject('assignment.pdf', file + '-missing'), { status: 503 });
    } finally {
      await fs.rm(file, { force: true });
      await fs.rmdir(directory);
    }
  `;
  execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', program], {
    cwd: path.resolve(__dirname, '..'),
    timeout: 60000,
    windowsHide: true,
  });
});
