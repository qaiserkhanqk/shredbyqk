// QK one-phone brief, Edition 2, §4A: makes the SYNTHETIC lab-report files the acceptance test uploads through the real
// upload control. No real patient, lab or doctor: every page is stamped "SYNTHETIC TEST REPORT".
//   node tests/onephone-fixtures-make.cjs      (needs Playwright; writes tests/fixtures/lab-pdf/ and prints what it made)
// For each report it writes:
//   <name>.pdf          a selectable-text PDF printed by Chromium (subset fonts, compressed streams: what a lab portal gives)
//   <name>.scan.pdf     the same page as one JPEG picture inside a PDF (what a scanner app gives): no text in it
//   <name>.photo.jpg    the same page as a phone photo would show it: tilted, uneven light, on a table
//   <name>.preview.png  the page as rendered, to look at
// and expected.json: the values each file must yield. The test compares what the app reads with that file, and the PDF's
// text (read by an independent tool, pdftotext, when installed) with it too.
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'fixtures', 'lab-pdf');

const A = 'TEST MEMBER ALPHA', BRAVO = 'TEST MEMBER BRAVO';
const css = `*{box-sizing:border-box} body{font-family:Helvetica,Arial,sans-serif;font-size:12.5px;color:#111;margin:0;padding:34px 40px;background:#fff}
 .stamp{border:2px solid #b00;color:#b00;font-weight:700;padding:5px 9px;display:inline-block;font-size:11px;letter-spacing:.5px}
 h1{font-size:19px;margin:10px 0 2px} .sub{color:#444;margin:0 0 12px} .meta{margin:3px 0;white-space:pre}
 .row{white-space:pre;font-family:Courier,monospace;font-size:12.5px;margin:0;padding:5px 0;border-bottom:1px solid #ddd}
 .head{font-weight:700;border-bottom:2px solid #111} .sec{font-weight:700;margin:14px 0 2px;font-size:13px}
 .foot{color:#555;font-size:10.5px;margin-top:16px} .page{page-break-after:always} .page:last-child{page-break-after:auto}`;
const pad = (s, n) => String(s).padEnd(n, ' ');
/** One printed page. rows: [name, result, unit, range] or, with cols, [name, a, b, unit, range]. */
function pageHTML({ lab, city, member, collected, reported, specimen, cols, rows, note = '', pageNo = '', corrected = false }) {
  const head = cols ? pad('Test', 26) + pad(cols[0], 11) + pad(cols[1], 11) + pad('Unit', 10) + 'Reference' : pad('Test', 26) + pad('Result', 11) + pad('Unit', 10) + 'Reference Range';
  const line = r => (cols ? pad(r[0], 26) + pad(r[1], 11) + pad(r[2], 11) + pad(r[3], 10) + r[4] : pad(r[0], 26) + pad(r[1], 11) + pad(r[2], 10) + r[3]);
  return `<div class="page"><span class="stamp">SYNTHETIC TEST REPORT · NOT A REAL PATIENT · FOR SOFTWARE TESTING ONLY</span>
  <h1>${lab}</h1><p class="sub">${city} · made-up laboratory</p>
  ${corrected ? '<p class="meta"><b>CORRECTED REPORT</b> (replaces the report issued earlier for this sample)</p>' : ''}
  <p class="meta">Patient Name: ${member}</p><p class="meta">Age / Sex: 41 Y / Female</p>
  <p class="meta">Sample collected on: ${collected}</p><p class="meta">Reported on: ${reported}</p><p class="meta">Specimen: ${specimen}</p>
  <p class="row head">${head}</p>${rows.map(r => `<p class="row">${line(r)}</p>`).join('')}
  ${note ? `<p class="foot">${note}</p>` : ''}<p class="foot">Synthetic data. Electronically generated for testing.${pageNo ? ' ' + pageNo : ''}</p></div>`;
}
const doc = pages => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages.join('')}</body></html>`;

// ---- the visits (appendix data: HbA1c 6.3 % on 10 Sep 2026, 5.7 % on 10 Dec 2026) ----
const SEP = { lab: 'Northgate Diagnostic Laboratory', city: 'Karachi', member: A, collected: '10-Sep-2026 08:10', reported: '10-Sep-2026 17:30', specimen: 'Whole blood EDTA / Serum',
  rows: [['HbA1c', '6.3', '%', '4.0 - 5.6'], ['Glucose Fasting', '112', 'mg/dL', '70 - 99'], ['Total Cholesterol', '212', 'mg/dL', '< 200'], ['LDL Cholesterol', '138', 'mg/dL', '< 100'],
    ['HDL Cholesterol', '44', 'mg/dL', '> 50'], ['Triglycerides', '168', 'mg/dL', '< 150'], ['Serum Ferritin', '24', 'ng/mL', '13 - 150'], ['Urine Ketones', 'Negative', '', '']] };
const DEC = { lab: 'Creekside Medical Laboratory', city: 'Dubai', member: A, collected: '10 Dec 2026 07:45', reported: '10 Dec 2026 15:05', specimen: 'Whole blood EDTA / Serum', cols: ['Current', 'Previous'],
  rows: [['HbA1c', '5.7', '6.3', '%', '4.0 - 5.6'], ['Fasting Glucose', '5.4', '6.2', 'mmol/L', '3.9 - 5.5'], ['Total Cholesterol', '4.9', '5.5', 'mmol/L', '< 5.2'], ['LDL Cholesterol', '3.1', '3.6', 'mmol/L', '< 2.6'],
    ['HDL Cholesterol', '1.3', '1.1', 'mmol/L', '> 1.3'], ['Triglycerides', '1.4', '1.9', 'mmol/L', '< 1.7'], ['Ferritin', '31', '24', 'ng/mL', '13 - 150']],
  note: 'Previous = result of the last visit on file at this laboratory. The date of the previous visit is not printed in this table.' };
const DEC_CORRECTED = { ...DEC, corrected: true, reported: '12 Dec 2026 10:20', rows: DEC.rows.map(r => (r[0] === 'HbA1c' ? ['HbA1c', '5.8', '6.3', '%', '4.0 - 5.6'] : r)) };
const BRAVO_PAGE = { lab: 'Creekside Medical Laboratory', city: 'Dubai', member: BRAVO, collected: '11 Dec 2026 09:20', reported: '11 Dec 2026 16:00', specimen: 'Serum',
  rows: [['HbA1c', '7.9', '%', '4.0 - 5.6'], ['Potassium', '7.2', 'mmol/L', '3.5 - 5.1']] };
const DEC_PLAIN = { ...DEC, cols: undefined, note: '', rows: DEC.rows.map(r => [r[0], r[1], r[3], r[4]]) };

const EXPECTED = {
  note: 'Synthetic. What each fixture must yield through the app. Values as printed.',
  'visit-2026-09-10': { member: A, date: '2026-09-10', time: '08:10', rows: { hba1c: ['6.3', '%'], glucose: ['112', 'mg/dL'], chol: ['212', 'mg/dL'], ldl: ['138', 'mg/dL'], hdl: ['44', 'mg/dL'], tg: ['168', 'mg/dL'], ferritin: ['24', 'ng/mL'] }, other: ['Urine Ketones'] },
  'visit-2026-12-10': { member: A, date: '2026-12-10', time: '07:45', rows: { hba1c: ['5.7', '%'], glucose: ['5.4', 'mmol/L'], chol: ['4.9', 'mmol/L'], ldl: ['3.1', 'mmol/L'], hdl: ['1.3', 'mmol/L'], tg: ['1.4', 'mmol/L'], ferritin: ['31', 'ng/mL'] },
    previousColumn: { hba1c: '6.3', glucose: '6.2', chol: '5.5', ldl: '3.6', hdl: '1.1', tg: '1.9', ferritin: '24' } },
  'visit-2026-12-10-corrected': { member: A, date: '2026-12-10', time: '07:45', corrected: true, rows: { hba1c: ['5.8', '%'] } },
  'two-members': { mine: { member: A, date: '2026-12-10', rows: { hba1c: ['5.7', '%'] } }, setAside: { member: BRAVO, page: 2, rows: { hba1c: ['7.9', '%'], k: ['7.2', 'mmol/L'] } } },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), made = [];
  try {
    const c = await b.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.5 });
    const p = await c.newPage();
    // A PDF whose pages are JPEG pictures only (DCTDecode), as a scanner app writes it.
    const scanPdf = jpgs => {
      const parts = [], offs = []; let n = 0; const add = buf => { offs.push(n); parts.push(buf); n += buf.length; };
      const kids = jpgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
      add(Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${jpgs.length} >>\nendobj\n`, 'latin1'));
      jpgs.forEach((j, i) => { const pg = 3 + i * 3, im = pg + 1, ct = pg + 2, content = `q 595 0 0 842 0 0 cm /Im${i} Do Q`;
        add(Buffer.from(`${pg} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${ct} 0 R >>\nendobj\n${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.buf.length} >>\nstream\n`, 'latin1'));
        add(j.buf); add(Buffer.from(`\nendstream\nendobj\n${ct} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`, 'latin1')); });
      add(Buffer.from('trailer\n<< /Root 1 0 R >>\n%%EOF\n', 'latin1'));
      return Buffer.concat(parts);
    };
    const make = async (name, pages, { scan = false, photo = false } = {}) => {
      await p.setContent(doc(pages.map((pg, i) => pageHTML({ ...pg, pageNo: pages.length > 1 ? `Page ${i + 1} of ${pages.length}` : '' }))));
      await p.emulateMedia({ media: 'print' });
      const pdf = await p.pdf({ format: 'A4', printBackground: true });
      fs.writeFileSync(path.join(OUT, name + '.pdf'), pdf); made.push(`${name}.pdf ${pdf.length} bytes, ${pages.length} page(s)`);
      await p.emulateMedia({ media: 'screen' });
      if (scan || photo) {
        const jpgs = [];
        for (let i = 0; i < pages.length; i++) {
          await p.setContent(doc([pageHTML({ ...pages[i], pageNo: pages.length > 1 ? `Page ${i + 1} of ${pages.length}` : '' })]));
          if (i === 0) await p.screenshot({ path: path.join(OUT, name + '.preview.png'), fullPage: false });
          jpgs.push({ buf: await p.screenshot({ type: 'jpeg', quality: 72, fullPage: false }), w: Math.round(794 * 1.5), h: Math.round(1123 * 1.5) });
        }
        if (scan) { const sp = scanPdf(jpgs); fs.writeFileSync(path.join(OUT, name + '.scan.pdf'), sp); made.push(`${name}.scan.pdf ${sp.length} bytes (picture only)`); }
        if (photo) { // the first page as a phone photo: on a wooden table, tilted, light falling off to one side
          const data = jpgs[0].buf.toString('base64');
          await p.setContent(`<!doctype html><html><body style="margin:0;background:#6b4f3a;width:794px;height:1123px;overflow:hidden;position:relative">
            <img src="data:image/jpeg;base64,${data}" style="position:absolute;left:52px;top:70px;width:690px;transform:perspective(1400px) rotateX(7deg) rotateZ(-2.4deg);box-shadow:0 14px 40px rgba(0,0,0,.55);filter:contrast(.93) brightness(.97) blur(.35px)">
            <div style="position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,240,200,.16),rgba(0,0,0,.34))"></div></body></html>`);
          const ph = await p.screenshot({ type: 'jpeg', quality: 70, fullPage: false });
          fs.writeFileSync(path.join(OUT, name + '.photo.jpg'), ph); made.push(`${name}.photo.jpg ${ph.length} bytes`);
        }
      }
    };
    await make('visit-2026-09-10', [SEP], { scan: true, photo: true });
    await make('visit-2026-12-10', [DEC], { scan: true, photo: true });
    await make('visit-2026-12-10-corrected', [DEC_CORRECTED]);
    await make('both-visits-combined', [SEP, DEC]);
    await make('both-visits-pages-reversed', [DEC, SEP]);
    await make('two-members', [DEC_PLAIN, BRAVO_PAGE]);
    await make('two-members-other-first', [BRAVO_PAGE, DEC_PLAIN]);
    fs.writeFileSync(path.join(OUT, 'expected.json'), JSON.stringify(EXPECTED, null, 1) + '\n');
    fs.writeFileSync(path.join(OUT, 'README.txt'), 'SYNTHETIC lab reports for software testing. No real patient, laboratory or doctor.\nMade by tests/onephone-fixtures-make.cjs. Expected values: expected.json.\n');
  } finally { await b.close(); }
  console.log(made.map(m => 'ok   ' + m).join('\n')); console.log(`fixtures: ${made.length} files written to tests/fixtures/lab-pdf`);
})().catch(e => { console.error(e); process.exit(1); });
