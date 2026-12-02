/**
 * Google Apps Script Bridge — Biophoriast Space v21
 * Deploy sebagai Web App (Execute as: Me, Who has access: Anyone)
 * Lalu masukkan URL deployment ke APPS_SCRIPT_WEBHOOK_URL di .env
 */
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    var formType = body.form_type || 'GENERAL_LOG';
    var payload = body.payload || {};
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(formType);
    if (!sheet) {
      sheet = ss.insertSheet(formType);
      sheet.appendRow(['Timestamp', 'Form Type', 'Actor', 'Detail JSON']);
    }
    sheet.appendRow([
      new Date().toISOString(),
      formType,
      payload.actor_name || payload.sender_alias || 'Anonim',
      JSON.stringify(payload)
    ]);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, sheet: formType }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
