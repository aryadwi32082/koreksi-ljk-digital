const SHEET_NAMES = {
  KUNCI: 'Kunci_Jawaban',
  FORMAT: 'Format_LJK',
  SISWA: 'Data_Siswa',
  REKAP: 'Rekap_Hasil'
};

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheetOrThrow(name) {
  const sheet = getSpreadsheet().getSheetByName(name);
  if (!sheet) {
    throw new Error('Tab "' + name + '" tidak ditemukan di spreadsheet. Jalankan setupSheets() terlebih dahulu.');
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Menangani request GET ke Web App.
 * - Tanpa parameter `action` (atau `action=app` / `action=ui`): merender halaman HTML `ljk-scanner`.
 * - Dengan parameter `action` (`init`, `kunci`, `format`, `siswa`, `rekap`, `setup`): mengembalikan JSON.
 */
function doGet(e) {
  try {
    const params = (e && e.parameter && typeof e.parameter === 'object') ? e.parameter : {};
    const action = String(params.action || '').trim().toLowerCase();

    if (!action || action === 'app' || action === 'ui') {
      return HtmlService.createHtmlOutputFromFile('ljk-scanner')
        .setTitle('Koreksi LJK Digital')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
    }

    if (action === 'setup') {
      return jsonResponse({ ok: true, message: setupSheets() });
    }

    if (action === 'init') {
      return jsonResponse({
        ok: true,
        kunci: readKunciJawaban(params),
        format: readFormatLjk(params),
        siswa: readDataSiswa(params),
        rekap: readRekapHasil(params)
      });
    }

    if (action === 'kunci') {
      return jsonResponse({ ok: true, data: readKunciJawaban(params) });
    }

    if (action === 'format') {
      return jsonResponse({ ok: true, data: readFormatLjk(params) });
    }

    if (action === 'siswa') {
      return jsonResponse({ ok: true, data: readDataSiswa(params) });
    }

    if (action === 'rekap') {
      return jsonResponse({ ok: true, data: readRekapHasil(params) });
    }

    return jsonResponse({ ok: false, error: 'Action tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err && err.message) ? err.message : String(err) });
  }
}

/**
 * Mengurai body POST secara aman baik dalam format JSON string maupun form parameter.
 */
function parsePostBody(e) {
  if (e && e.postData && typeof e.postData.contents === 'string' && e.postData.contents.trim()) {
    return JSON.parse(e.postData.contents);
  }
  if (e && e.parameter && e.parameter.payload) {
    return typeof e.parameter.payload === 'string'
      ? JSON.parse(e.parameter.payload)
      : e.parameter.payload;
  }
  if (e && e.parameter && e.parameter.action) {
    return e.parameter;
  }
  throw new Error('Payload POST kosong atau tidak valid.');
}

/**
 * Menangani request POST dari web app LJK dengan LockService agar penulisan aman saat bersamaan.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  const hasLock = lock.tryLock(10000);
  if (!hasLock) {
    return jsonResponse({ ok: false, error: 'Server sibuk memproses permintaan lain. Coba lagi.' });
  }

  try {
    const body = parsePostBody(e);
    const action = String(body.action || '').trim().toLowerCase();

    if (!action) {
      throw new Error('Field "action" wajib diisi pada payload POST.');
    }

    if (action === 'setup_sheets') {
      return jsonResponse({ ok: true, action: action, message: setupSheets() });
    }

    if (action === 'save_kunci') {
      const saved = upsertKunciJawaban(body.data || body);
      return jsonResponse({ ok: true, action: action, data: saved });
    }

    if (action === 'save_format') {
      const saved = upsertFormatLjk(body.data || body);
      return jsonResponse({ ok: true, action: action, data: saved });
    }

    if (action === 'save_rekap') {
      const saved = appendRekapHasil(body.data || body);
      return jsonResponse({ ok: true, action: action, data: saved });
    }

    if (action === 'batch_rekap') {
      const rows = Array.isArray(body.rows) ? body.rows : [];
      const savedRows = rows.map(function (item) {
        return appendRekapHasil(item);
      });
      return jsonResponse({ ok: true, action: action, count: savedRows.length, data: savedRows });
    }

    return jsonResponse({ ok: false, error: 'Action POST tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err && err.message) ? err.message : String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Membuat otomatis 4 tab utama beserta header, format plain text no_peserta, dan freeze header.
 * Pilih fungsi `setupSheets` di toolbar atas lalu klik Run.
 */
function setupSheets() {
  const ss = getSpreadsheet();
  const schemas = {
    [SHEET_NAMES.KUNCI]: [
      'id_kunci',
      'jenjang',
      'mapel',
      'tipe_soal',
      'jumlah_soal',
      'opsi',
      'bobot',
      'kunci_json',
      'updated_at'
    ],
    [SHEET_NAMES.FORMAT]: [
      'id_format',
      'nama_format',
      'digit_peserta',
      'jumlah_soal',
      'kolom_soal',
      'opsi',
      'zona_peserta_json',
      'zona_jawaban_json',
      'threshold',
      'updated_at'
    ],
    [SHEET_NAMES.SISWA]: [
      'no_peserta',
      'nama_siswa',
      'jenjang',
      'kelas',
      'tipe_soal_default'
    ],
    [SHEET_NAMES.REKAP]: [
      'timestamp',
      'no_peserta',
      'nama_siswa',
      'jenjang',
      'kelas',
      'mapel',
      'tipe_soal',
      'benar',
      'salah',
      'kosong',
      'perlu_cek',
      'nilai',
      'detail_jawaban_json',
      'status_koreksi'
    ]
  };

  Object.keys(schemas).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    const headers = schemas[sheetName];
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);

    const noPesertaColIdx = headers.indexOf('no_peserta') + 1;
    if (noPesertaColIdx > 0) {
      sheet.getRange(2, noPesertaColIdx, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
    }
  });

  const defaultNames = ['Sheet1', 'Lembar1'];
  if (ss.getSheets().length > 1) {
    defaultNames.forEach(function (defName) {
      const defSheet = ss.getSheetByName(defName);
      if (defSheet && defSheet.getLastRow() === 0) {
        ss.deleteSheet(defSheet);
      }
    });
  }

  return 'Setup selesai: 4 tab (Kunci_Jawaban, Format_LJK, Data_Siswa, Rekap_Hasil) siap digunakan.';
}

/* =========================
   FUNGSI BACA (READ)
   ========================= */

function sheetToObjects(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function (h) {
    return String(h).trim();
  });

  return values.slice(1)
    .filter(function (row) {
      return row.some(function (cell) {
        return cell !== '' && cell !== null && cell !== undefined;
      });
    })
    .map(function (row) {
      const obj = {};
      headers.forEach(function (header, idx) {
        obj[header] = row[idx];
      });
      return obj;
    });
}

function safeParseJson(val, fallback) {
  if (typeof val === 'object' && val !== null) return val;
  if (typeof val !== 'string' || !val.trim()) return fallback;
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}

function readKunciJawaban(params) {
  const p = params || {};
  const sheet = getSheetOrThrow(SHEET_NAMES.KUNCI);
  const rows = sheetToObjects(sheet).map(function (r) {
    return {
      id_kunci: String(r.id_kunci || ''),
      jenjang: String(r.jenjang || ''),
      mapel: String(r.mapel || ''),
      tipe_soal: String(r.tipe_soal || ''),
      jumlah_soal: Number(r.jumlah_soal || 0),
      opsi: String(r.opsi || 'A,B,C,D'),
      bobot: Number(r.bobot || 1),
      kunci_json: safeParseJson(r.kunci_json, []),
      updated_at: r.updated_at || ''
    };
  });

  return rows.filter(function (item) {
    if (p.jenjang && String(item.jenjang) !== String(p.jenjang)) return false;
    if (p.mapel && String(item.mapel).toLowerCase() !== String(p.mapel).toLowerCase()) return false;
    if (p.tipe_soal && String(item.tipe_soal).toLowerCase() !== String(p.tipe_soal).toLowerCase()) return false;
    return true;
  });
}

function readFormatLjk(params) {
  const p = params || {};
  const sheet = getSheetOrThrow(SHEET_NAMES.FORMAT);
  const rows = sheetToObjects(sheet).map(function (r) {
    return {
      id_format: String(r.id_format || ''),
      nama_format: String(r.nama_format || ''),
      digit_peserta: Number(r.digit_peserta || 0),
      jumlah_soal: Number(r.jumlah_soal || 0),
      kolom_soal: Number(r.kolom_soal || 1),
      opsi: String(r.opsi || 'A,B,C,D'),
      zona_peserta_json: safeParseJson(r.zona_peserta_json, {}),
      zona_jawaban_json: safeParseJson(r.zona_jawaban_json, {}),
      threshold: Number(r.threshold || 0.55),
      updated_at: r.updated_at || ''
    };
  });

  return rows.filter(function (item) {
    if (p.id_format && String(item.id_format) !== String(p.id_format)) return false;
    return true;
  });
}

function readDataSiswa(params) {
  const p = params || {};
  const sheet = getSheetOrThrow(SHEET_NAMES.SISWA);
  const rows = sheetToObjects(sheet).map(function (r) {
    return {
      no_peserta: String(r.no_peserta || '').trim(),
      nama_siswa: String(r.nama_siswa || ''),
      jenjang: String(r.jenjang || ''),
      kelas: String(r.kelas || ''),
      tipe_soal_default: String(r.tipe_soal_default || '')
    };
  });

  return rows.filter(function (item) {
    if (p.no_peserta && item.no_peserta !== String(p.no_peserta).trim()) return false;
    if (p.jenjang && item.jenjang !== String(p.jenjang)) return false;
    if (p.kelas && String(item.kelas).toLowerCase() !== String(p.kelas).toLowerCase()) return false;
    return true;
  });
}

function readRekapHasil(params) {
  const p = params || {};
  const sheet = getSheetOrThrow(SHEET_NAMES.REKAP);
  const rows = sheetToObjects(sheet).map(function (r) {
    return {
      timestamp: r.timestamp || '',
      no_peserta: String(r.no_peserta || '').trim(),
      nama_siswa: String(r.nama_siswa || ''),
      jenjang: String(r.jenjang || ''),
      kelas: String(r.kelas || ''),
      mapel: String(r.mapel || ''),
      tipe_soal: String(r.tipe_soal || ''),
      benar: Number(r.benar || 0),
      salah: Number(r.salah || 0),
      kosong: Number(r.kosong || 0),
      perlu_cek: Number(r.perlu_cek || 0),
      nilai: Number(r.nilai || 0),
      detail_jawaban_json: safeParseJson(r.detail_jawaban_json, []),
      status_koreksi: String(r.status_koreksi || 'Otomatis')
    };
  });

  return rows.filter(function (item) {
    if (p.jenjang && item.jenjang !== String(p.jenjang)) return false;
    if (p.kelas && String(item.kelas).toLowerCase() !== String(p.kelas).toLowerCase()) return false;
    if (p.mapel && String(item.mapel).toLowerCase() !== String(p.mapel).toLowerCase()) return false;
    if (p.tipe_soal && String(item.tipe_soal).toLowerCase() !== String(p.tipe_soal).toLowerCase()) return false;
    return true;
  });
}

/* =========================
   FUNGSI TULIS / UPDATE
   ========================= */

function upsertKunciJawaban(payload) {
  const dataPayload = payload || {};
  const jenjang = String(dataPayload.jenjang || '').trim();
  const mapel = String(dataPayload.mapel || '').trim();
  const tipeSoal = String(dataPayload.tipe_soal || '').trim();

  if (!['7', '8', '9'].includes(jenjang)) {
    throw new Error('Jenjang harus berupa 7, 8, atau 9.');
  }
  if (!mapel) {
    throw new Error('Mapel wajib diisi.');
  }
  if (!['Tipe A', 'Tipe B'].includes(tipeSoal)) {
    throw new Error('Tipe soal harus berupa "Tipe A" atau "Tipe B".');
  }

  const sheet = getSheetOrThrow(SHEET_NAMES.KUNCI);
  const nowIso = new Date().toISOString();
  const kunciArr = Array.isArray(dataPayload.kunci_json)
    ? dataPayload.kunci_json
    : safeParseJson(dataPayload.kunci_json, []);

  const idKunci = dataPayload.id_kunci ||
    ('KUNCI_' + jenjang + '_' + mapel.toUpperCase().replace(/\s+/g, '_') + '_' + tipeSoal.replace(/\s+/g, '_').toUpperCase());

  const record = {
    id_kunci: idKunci,
    jenjang: jenjang,
    mapel: mapel,
    tipe_soal: tipeSoal,
    jumlah_soal: Number(dataPayload.jumlah_soal || kunciArr.length || 0),
    opsi: String(dataPayload.opsi || 'A,B,C,D'),
    bobot: Number(dataPayload.bobot || 1),
    kunci_json: JSON.stringify(kunciArr),
    updated_at: nowIso
  };

  const values = sheet.getDataRange().getValues();
  let targetRowIndex = -1;

  for (let i = 1; i < values.length; i++) {
    const rowJenjang = String(values[i][1] || '').trim();
    const rowMapel = String(values[i][2] || '').trim().toLowerCase();
    const rowTipe = String(values[i][3] || '').trim().toLowerCase();
    if (rowJenjang === jenjang && rowMapel === mapel.toLowerCase() && rowTipe === tipeSoal.toLowerCase()) {
      targetRowIndex = i + 1;
      break;
    }
  }

  const rowValues = [
    record.id_kunci,
    record.jenjang,
    record.mapel,
    record.tipe_soal,
    record.jumlah_soal,
    record.opsi,
    record.bobot,
    record.kunci_json,
    record.updated_at
  ];

  if (targetRowIndex > 0) {
    sheet.getRange(targetRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }

  record.kunci_json = kunciArr;
  return record;
}

function upsertFormatLjk(payload) {
  const dataPayload = payload || {};
  const idFormat = String(dataPayload.id_format || '').trim();
  if (!idFormat) {
    throw new Error('id_format wajib diisi.');
  }

  const sheet = getSheetOrThrow(SHEET_NAMES.FORMAT);
  const nowIso = new Date().toISOString();
  const zonaPeserta = safeParseJson(dataPayload.zona_peserta_json, {});
  const zonaJawaban = safeParseJson(dataPayload.zona_jawaban_json, {});

  const record = {
    id_format: idFormat,
    nama_format: String(dataPayload.nama_format || idFormat),
    digit_peserta: Number(dataPayload.digit_peserta || 0),
    jumlah_soal: Number(dataPayload.jumlah_soal || 0),
    kolom_soal: Number(dataPayload.kolom_soal || 1),
    opsi: String(dataPayload.opsi || 'A,B,C,D'),
    zona_peserta_json: JSON.stringify(zonaPeserta),
    zona_jawaban_json: JSON.stringify(zonaJawaban),
    threshold: Number(dataPayload.threshold || 0.55),
    updated_at: nowIso
  };

  const values = sheet.getDataRange().getValues();
  let targetRowIndex = -1;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === idFormat) {
      targetRowIndex = i + 1;
      break;
    }
  }

  const rowValues = [
    record.id_format,
    record.nama_format,
    record.digit_peserta,
    record.jumlah_soal,
    record.kolom_soal,
    record.opsi,
    record.zona_peserta_json,
    record.zona_jawaban_json,
    record.threshold,
    record.updated_at
  ];

  if (targetRowIndex > 0) {
    sheet.getRange(targetRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }

  record.zona_peserta_json = zonaPeserta;
  record.zona_jawaban_json = zonaJawaban;
  return record;
}

function appendRekapHasil(payload) {
  const dataPayload = payload || {};
  const sheet = getSheetOrThrow(SHEET_NAMES.REKAP);
  const noPeserta = String(dataPayload.no_peserta || '').trim();

  let namaSiswa = String(dataPayload.nama_siswa || '').trim();
  let kelas = String(dataPayload.kelas || '').trim();
  let jenjang = String(dataPayload.jenjang || '').trim();

  if (noPeserta && (!namaSiswa || !kelas || !jenjang)) {
    const matchedSiswa = readDataSiswa({ no_peserta: noPeserta })[0];
    if (matchedSiswa) {
      if (!namaSiswa) namaSiswa = matchedSiswa.nama_siswa;
      if (!kelas) kelas = matchedSiswa.kelas;
      if (!jenjang) jenjang = matchedSiswa.jenjang;
    }
  }

  const detailArr = Array.isArray(dataPayload.detail_jawaban_json)
    ? dataPayload.detail_jawaban_json
    : safeParseJson(dataPayload.detail_jawaban_json, []);

  const record = {
    timestamp: dataPayload.timestamp || new Date().toISOString(),
    no_peserta: "'" + noPeserta,
    nama_siswa: namaSiswa,
    jenjang: jenjang,
    kelas: kelas,
    mapel: String(dataPayload.mapel || ''),
    tipe_soal: String(dataPayload.tipe_soal || ''),
    benar: Number(dataPayload.benar || 0),
    salah: Number(dataPayload.salah || 0),
    kosong: Number(dataPayload.kosong || 0),
    perlu_cek: Number(dataPayload.perlu_cek || 0),
    nilai: Number(dataPayload.nilai || 0),
    detail_jawaban_json: JSON.stringify(detailArr),
    status_koreksi: String(dataPayload.status_koreksi || 'Otomatis')
  };

  sheet.appendRow([
    record.timestamp,
    record.no_peserta,
    record.nama_siswa,
    record.jenjang,
    record.kelas,
    record.mapel,
    record.tipe_soal,
    record.benar,
    record.salah,
    record.kosong,
    record.perlu_cek,
    record.nilai,
    record.detail_jawaban_json,
    record.status_koreksi
  ]);

  record.no_peserta = noPeserta;
  record.detail_jawaban_json = detailArr;
  return record;
}