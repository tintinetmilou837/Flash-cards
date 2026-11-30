/**
 * Pont Google Drive → 漢字卡 Flashcards
 * Lit les fichiers Google Sheets (et éventuels .csv) du dossier Drive configuré
 * et les renvoie en JSON à l'application web.
 */
const FOLDER_ID = '1RrUlOL1aU2tE_R1hdb0tYwXS-aQJKhqz';

function doGet() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  const decks = [];
  const sheets = [];
  const csvs = [];

  const it = folder.getFiles();
  while (it.hasNext()) {
    let f = it.next();
    if (f.isTrashed()) continue;
    let mime = f.getMimeType();
    if (mime === MimeType.SHORTCUT) {
      try {
        f = DriveApp.getFileById(f.getTargetId());
        if (f.isTrashed()) continue;
        mime = f.getMimeType();
      } catch (e) {
        continue;
      }
    }
    const name = f.getName();
    if (mime === MimeType.GOOGLE_SHEETS) sheets.push(f);
    else if (mime === MimeType.CSV || /\.csv$/i.test(name)) csvs.push(f);
  }

  const singleSheetFile = sheets.length === 1 && csvs.length === 0;

  sheets.forEach(function (f) {
    const ss = SpreadsheetApp.openById(f.getId());
    const tabs = ss.getSheets().filter(function (sh) { return !sh.isSheetHidden(); });
    tabs.forEach(function (sh) {
      const rows = sh.getDataRange().getDisplayValues()
        .filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
      if (!rows.length) return;
      const deckName = tabs.length === 1
        ? f.getName()
        : (singleSheetFile ? sh.getName() : f.getName() + ' – ' + sh.getName());
      decks.push({ name: deckName, rows: rows });
    });
  });

  csvs.forEach(function (f) {
    const text = f.getBlob().getDataAsString('UTF-8');
    if (text.trim()) {
      decks.push({ name: f.getName().replace(/\.csv$/i, ''), csv: text });
    }
  });

  return ContentService
    .createTextOutput(JSON.stringify({ decks: decks }))
    .setMimeType(ContentService.MimeType.JSON);
}
