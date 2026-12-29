// Our places: this script turns the Google Sheet into the site's database.
// Paste it into Extensions > Apps Script of the sheet, set the passcode below (12 characters
// or more: anyone can reach the script's address, so a long passcode is what keeps your data private),
// then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).

const PASSCODE = 'change-this-word'

const COLUMNS = {
  places: ['id', 'name', 'category', 'status', 'area', 'phone', 'menuUrl', 'mapsUrl', 'priceLevel', 'tags',
    'orderNote', 'neverAgain', 'ratings', 'wishSource', 'addedBy', 'createdAt'],
  visits: ['id', 'placeId', 'date', 'withWho', 'note', 'createdBy'],
  config: ['id', 'value'],
}

function doPost(e) {
  let body
  try {
    body = JSON.parse(e.postData.contents)
  } catch (err) {
    return reply({ error: 'bad request' })
  }
  if (PASSCODE === 'change-this-word' || PASSCODE.length < 12) {
    return reply({ error: 'The script needs a passcode of your own, at least 12 characters long. Change PASSCODE in the script and deploy a new version.' })
  }
  if (body.key !== PASSCODE) return reply({ error: 'wrong passcode' })

  if (body.action === 'load') {
    return reply({ places: readAll('places'), visits: readAll('visits'), config: readAll('config') })
  }

  // two phones can save at the same moment, so take turns
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    (body.ops || []).forEach(applyOp)
  } finally {
    lock.releaseLock()
  }
  return reply({ ok: true })
}

function doGet() {
  return reply({ ok: true, hint: 'Our places is running. The site talks to this address with POST.' })
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}

function getSheet(name) {
  const book = SpreadsheetApp.getActiveSpreadsheet()
  let sheet = book.getSheetByName(name)
  if (!sheet) {
    const cols = COLUMNS[name]
    sheet = book.insertSheet(name)
    sheet.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold')
    sheet.setFrozenRows(1)
  }
  return sheet
}

function readAll(name) {
  const sheet = getSheet(name)
  const cols = COLUMNS[name]
  const last = sheet.getLastRow()
  if (last < 2) return []
  return sheet.getRange(2, 1, last - 1, cols.length).getDisplayValues()
    .filter(function (row) { return row[0] !== '' })
    .map(function (row) {
      const item = {}
      cols.forEach(function (col, i) { item[col] = row[i] })
      return item
    })
}

function findRow(sheet, id) {
  const last = sheet.getLastRow()
  if (last < 2) return -1
  const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues()
  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === id) return i + 2
  }
  return -1
}

// everything is stored as plain text. otherwise Sheets turns 2026-12-06 into a date and +961 into a number
function toCell(value) {
  const text = value == null ? '' : String(value)
  return text.charAt(0) === '=' ? "'" + text : text
}

function writeRows(sheet, startRow, rows) {
  const missing = startRow + rows.length - 1 - sheet.getMaxRows()
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing)
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows)
}

function applyOp(op) {
  const cols = COLUMNS[op.sheet]
  if (!cols) return
  const sheet = getSheet(op.sheet)
  const asRow = function (item) { return cols.map(function (col) { return toCell(item[col]) }) }

  if (op.type === 'append') {
    if (op.rows.length) writeRows(sheet, sheet.getLastRow() + 1, op.rows.map(asRow))
    return
  }

  const at = findRow(sheet, op.id)

  if (op.type === 'put') {
    writeRows(sheet, at > 0 ? at : sheet.getLastRow() + 1, [asRow(op.row)])
  } else if (op.type === 'delete') {
    if (at > 0) sheet.deleteRow(at)
  } else if (op.type === 'patch' && at > 0) {
    // only touch the cells that changed, so two people editing one place don't undo each other
    Object.keys(op.row).forEach(function (col) {
      const c = cols.indexOf(col)
      if (c > 0) sheet.getRange(at, c + 1).setNumberFormat('@').setValue(toCell(op.row[col]))
    })
  } else if (op.type === 'rate' && at > 0) {
    const cell = sheet.getRange(at, cols.indexOf('ratings') + 1)
    let ratings = {}
    try { ratings = JSON.parse(cell.getDisplayValue() || '{}') } catch (err) { ratings = {} }
    ratings[op.who] = op.rating
    cell.setNumberFormat('@').setValue(JSON.stringify(ratings))
  }
}
