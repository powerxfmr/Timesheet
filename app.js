const DAY_COUNT = 31;
const STORAGE_KEY = "timesheet-web-v2";

const fields = {
  monthSelect: document.querySelector("#monthSelect"),
  profileName: document.querySelector("#profileName"),
  employeeId: document.querySelector("#employeeId"),
  position: document.querySelector("#position"),
  department: document.querySelector("#department"),
  costCenter: document.querySelector("#costCenter"),
  division: document.querySelector("#division"),
  dayList: document.querySelector("#dayList"),
  selectedDayTitle: document.querySelector("#selectedDayTitle"),
  savedStatus: document.querySelector("#savedStatus"),
  timeIn: document.querySelector("#timeIn"),
  timeOut: document.querySelector("#timeOut"),
  site: document.querySelector("#site"),
  remark: document.querySelector("#remark"),
  description: document.querySelector("#description"),
  customerName: document.querySelector("#customerName"),
  signaturePad: document.querySelector("#signaturePad"),
  clearSignature: document.querySelector("#clearSignature"),
  exportExcel: document.querySelector("#exportExcel"),
  exportPdf: document.querySelector("#exportPdf"),
  reportRows: document.querySelector("#reportRows")
};

let state = loadState();
let selectedDay = 1;
let drawing = false;
let activeStroke = [];

init();
registerServiceWorker();

function init() {
  buildMonthOptions();
  hydrateProfile();
  renderDayList();
  loadDay(selectedDay);
  bindEvents();
  drawSignature();
}

function defaultState() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return {
    profile: {
      name: "",
      employeeId: "",
      position: "",
      department: "",
      costCenter: "",
      division: ""
    },
    selectedMonth: monthKey,
    months: {}
  };
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  fields.savedStatus.textContent = "Saved";
}

function currentMonthEntries() {
  if (!state.months[state.selectedMonth]) {
    state.months[state.selectedMonth] = Array.from({ length: DAY_COUNT }, (_, index) => ({
      day: index + 1,
      timeIn: index === 0 ? "07:30" : "",
      timeOut: index === 0 ? "16:30" : "",
      site: "",
      description: "",
      employeeSign: "",
      customerName: "",
      signature: [],
      remark: ""
    }));
  }

  while (state.months[state.selectedMonth].length < DAY_COUNT) {
    const day = state.months[state.selectedMonth].length + 1;
    state.months[state.selectedMonth].push({
      day,
      timeIn: "",
      timeOut: "",
      site: "",
      description: "",
      employeeSign: "",
      customerName: "",
      signature: [],
      remark: ""
    });
  }

  return state.months[state.selectedMonth];
}

function currentEntry() {
  return currentMonthEntries()[selectedDay - 1];
}

function buildMonthOptions() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
  fields.monthSelect.innerHTML = "";

  for (let offset = -12; offset <= 12; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const option = document.createElement("option");
    option.value = key;
    option.textContent = formatter.format(date);
    fields.monthSelect.append(option);
  }

  fields.monthSelect.value = state.selectedMonth;
}

function hydrateProfile() {
  fields.profileName.value = state.profile.name;
  fields.employeeId.value = state.profile.employeeId;
  fields.position.value = state.profile.position;
  fields.department.value = state.profile.department;
  fields.costCenter.value = state.profile.costCenter;
  fields.division.value = state.profile.division;
}

function bindEvents() {
  fields.monthSelect.addEventListener("change", () => {
    saveDay();
    state.selectedMonth = fields.monthSelect.value;
    selectedDay = 1;
    renderDayList();
    loadDay(selectedDay);
    saveState();
  });

  [fields.profileName, fields.employeeId, fields.position, fields.department, fields.costCenter, fields.division].forEach((input) => {
    input.addEventListener("input", () => {
      state.profile = {
        name: fields.profileName.value,
        employeeId: fields.employeeId.value,
        position: fields.position.value,
        department: fields.department.value,
        costCenter: fields.costCenter.value,
        division: fields.division.value
      };
      saveState();
    });
  });

  [fields.timeIn, fields.timeOut, fields.site, fields.remark, fields.description, fields.customerName].forEach((input) => {
    input.addEventListener("input", () => {
      saveDay();
      renderDayList();
    });
  });

  fields.clearSignature.addEventListener("click", () => {
    currentEntry().signature = [];
    saveState();
    drawSignature();
    renderDayList();
  });

  fields.exportPdf.addEventListener("click", () => {
    saveDay();
    preparePrint();
    window.print();
  });

  fields.exportExcel.addEventListener("click", () => {
    saveDay();
    preparePrint();
    exportExcel();
  });

  fields.signaturePad.addEventListener("pointerdown", startStroke);
  fields.signaturePad.addEventListener("pointermove", continueStroke);
  fields.signaturePad.addEventListener("pointerup", endStroke);
  fields.signaturePad.addEventListener("pointercancel", endStroke);
  window.addEventListener("resize", drawSignature);
}

function renderDayList() {
  fields.dayList.innerHTML = "";
  currentMonthEntries().forEach((entry) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `day-row${entry.day === selectedDay ? " active" : ""}`;
    button.innerHTML = `
      <span class="day-number">${entry.day}</span>
      <span>
        <span class="day-title">${escapeHTML(entry.description || "No work description")}</span>
        <span class="day-subtitle">${escapeHTML([entry.site, entry.timeIn && entry.timeOut ? `${entry.timeIn}-${entry.timeOut}` : ""].filter(Boolean).join(" · ") || "Tap to edit")}</span>
      </span>
      <span class="sign-dot">${entry.signature.length ? "Signed" : ""}</span>
    `;
    button.addEventListener("click", () => {
      saveDay();
      selectedDay = entry.day;
      renderDayList();
      loadDay(selectedDay);
    });
    fields.dayList.append(button);
  });
}

function loadDay(day) {
  const entry = currentMonthEntries()[day - 1];
  fields.selectedDayTitle.textContent = String(day);
  fields.timeIn.value = entry.timeIn;
  fields.timeOut.value = entry.timeOut;
  fields.site.value = entry.site;
  fields.remark.value = entry.remark;
  fields.description.value = entry.description;
  fields.customerName.value = entry.customerName;
  drawSignature();
}

function saveDay() {
  const entry = currentEntry();
  entry.timeIn = fields.timeIn.value;
  entry.timeOut = fields.timeOut.value;
  entry.site = fields.site.value;
  entry.remark = fields.remark.value;
  entry.description = fields.description.value;
  entry.customerName = fields.customerName.value;
  entry.employeeSign = state.profile.name;
  fields.savedStatus.textContent = "Saving...";
  saveState();
}

function canvasPoint(event) {
  const rect = fields.signaturePad.getBoundingClientRect();
  return {
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1)
  };
}

function startStroke(event) {
  fields.signaturePad.setPointerCapture(event.pointerId);
  drawing = true;
  activeStroke = [canvasPoint(event)];
  currentEntry().signature.push(activeStroke);
  drawSignature();
}

function continueStroke(event) {
  if (!drawing) return;
  activeStroke.push(canvasPoint(event));
  drawSignature();
}

function endStroke() {
  if (!drawing) return;
  drawing = false;
  activeStroke = [];
  saveDay();
  renderDayList();
}

function drawSignature() {
  const canvas = fields.signaturePad;
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * scale));
  canvas.height = Math.max(1, Math.floor(rect.height * scale));
  const context = canvas.getContext("2d");
  context.scale(scale, scale);
  context.clearRect(0, 0, rect.width, rect.height);
  context.lineWidth = 2;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#111";

  currentEntry().signature.forEach((stroke) => {
    if (!stroke.length) return;
    context.beginPath();
    stroke.forEach((point, index) => {
      const x = point.x * rect.width;
      const y = point.y * rect.height;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  });
}

function signatureDataUrl(signature) {
  if (!signature.length) return "";
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 90;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineWidth = 3;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#111";

  signature.forEach((stroke) => {
    if (!stroke.length) return;
    context.beginPath();
    stroke.forEach((point, index) => {
      const x = 12 + point.x * 336;
      const y = 8 + point.y * 74;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  });

  return canvas.toDataURL("image/png");
}

function preparePrint() {
  const monthText = fields.monthSelect.options[fields.monthSelect.selectedIndex].textContent;
  document.querySelector('[data-print="month"]').textContent = monthText;
  document.querySelector('[data-print="name"]').textContent = state.profile.name;
  document.querySelector('[data-print="employeeId"]').textContent = state.profile.employeeId;
  document.querySelector('[data-print="position"]').textContent = state.profile.position;
  document.querySelector('[data-print="department"]').textContent = state.profile.department;
  document.querySelector('[data-print="costCenter"]').textContent = state.profile.costCenter;
  document.querySelector('[data-print="division"]').textContent = state.profile.division;

  fields.reportRows.innerHTML = "";
  currentMonthEntries().forEach((entry) => {
    const tr = document.createElement("tr");
    const signature = signatureDataUrl(entry.signature);
    tr.innerHTML = `
      <td>${entry.day}</td>
      <td>${escapeHTML(entry.timeIn)}</td>
      <td>${escapeHTML(entry.timeOut)}</td>
      <td>${escapeHTML(entry.site)}</td>
      <td>${escapeHTML(entry.description)}</td>
      <td>${escapeHTML(state.profile.name)}</td>
      <td>${signature ? `<img alt="signature" src="${signature}">` : escapeHTML(entry.customerName)}</td>
      <td>${escapeHTML(entry.remark)}</td>
    `;
    fields.reportRows.append(tr);
  });
}

function exportExcel() {
  const files = makeWorkbookFiles();
  const blob = new Blob([zipStore(files)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Timesheet-${state.selectedMonth}.xlsx`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

function makeWorkbookFiles() {
  return {
    "[Content_Types].xml": textBytes(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    "_rels/.rels": textBytes(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": textBytes(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Monthly Timesheet" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    "xl/_rels/workbook.xml.rels": textBytes(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": textBytes(stylesXML()),
    "xl/worksheets/sheet1.xml": textBytes(worksheetXML())
  };
}

function worksheetXML() {
  const monthText = fields.monthSelect.options[fields.monthSelect.selectedIndex].textContent;
  const rows = [];
  rows.push(excelRow(1, [cell("A1", "Monthly Time Sheet (รายงานการปฎิบัติงานประจำเดือน)", 1), blank("B1"), blank("C1"), blank("D1"), blank("E1"), blank("F1"), blank("G1"), blank("H1")]));
  rows.push(excelRow(3, [blank("A3"), blank("B3"), blank("C3"), blank("D3"), blank("E3"), blank("F3"), cell("G3", "เดือน(Month)", 2), cell("H3", monthText, 2)]));
  rows.push(excelRow(5, [cell("A5", `ชื่อ-นามสกุล ${state.profile.name}`, 2), blank("B5"), blank("C5"), cell("D5", `รหัสพนักงาน ${state.profile.employeeId}`, 2), blank("E5"), cell("F5", `ตำแหน่ง ${state.profile.position}`, 2), blank("G5"), blank("H5")]));
  rows.push(excelRow(6, [cell("A6", "(Name)", 2), blank("B6"), blank("C6"), cell("D6", "(Employee ID. No.)", 2), blank("E6"), cell("F6", "(Position)", 2), blank("G6"), blank("H6")]));
  rows.push(excelRow(8, [cell("A8", `Department ${state.profile.department}`, 2), blank("B8"), blank("C8"), cell("D8", `Cost Center ${state.profile.costCenter}`, 2), blank("E8"), cell("F8", `Division ${state.profile.division}`, 2), blank("G8"), blank("H8")]));
  rows.push(excelRow(10, [
    cell("A10", "วันที่\n(Date)", 3),
    cell("B10", "เข้า\n(In)", 3),
    cell("C10", "ออก\nOut", 3),
    cell("D10", "Site งาน", 3),
    cell("E10", "รายละเอียดงานที่ทำ\n(Wok Description)", 3),
    cell("F10", "ลายเซ็นต์พนักงาน\n(Employee's sign)", 3),
    cell("G10", "ลายเซ็นต์ลูกค้าหรือหัวหน้างาน\n(Attest sign)", 3),
    cell("H10", "หมายเหตุ", 3)
  ]));

  currentMonthEntries().forEach((entry) => {
    const rowNumber = entry.day + 10;
    const attestSign = entry.signature.length ? (entry.customerName ? `Signed - ${entry.customerName}` : "Signed") : entry.customerName;
    rows.push(excelRow(rowNumber, [
      cell(`A${rowNumber}`, String(entry.day), 4),
      cell(`B${rowNumber}`, entry.timeIn, 4),
      cell(`C${rowNumber}`, entry.timeOut, 4),
      cell(`D${rowNumber}`, entry.site, 4),
      cell(`E${rowNumber}`, entry.description, 4),
      cell(`F${rowNumber}`, state.profile.name, 4),
      cell(`G${rowNumber}`, attestSign, 4),
      cell(`H${rowNumber}`, entry.remark, 4)
    ]));
  });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:H41"/>
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>
    <col min="1" max="1" width="7" customWidth="1"/>
    <col min="2" max="3" width="11" customWidth="1"/>
    <col min="4" max="4" width="18" customWidth="1"/>
    <col min="5" max="5" width="36" customWidth="1"/>
    <col min="6" max="7" width="22" customWidth="1"/>
    <col min="8" max="8" width="18" customWidth="1"/>
  </cols>
  <sheetData>${rows.join("")}</sheetData>
  <mergeCells count="1"><mergeCell ref="A1:H1"/></mergeCells>
  <pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
  <pageSetup orientation="portrait" paperSize="9" fitToWidth="1" fitToHeight="1"/>
</worksheet>`;
}

function stylesXML() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="10"/><name val="Arial"/></font>
    <font><b/><sz val="16"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><name val="Arial"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>`;
}

function excelRow(number, cells) {
  return `<row r="${number}">${cells.join("")}</row>`;
}

function cell(reference, value, style) {
  return `<c r="${reference}" t="inlineStr" s="${style}"><is><t>${xmlEscape(value)}</t></is></c>`;
}

function blank(reference) {
  return `<c r="${reference}"/>`;
}

function xmlEscape(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function textBytes(text) {
  return new TextEncoder().encode(text);
}

function zipStore(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const entries = Object.entries(files);

  entries.forEach(([name, data]) => {
    const nameBytes = textBytes(name);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + data.length;
  });

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  return concatBytes([...localParts, ...centralParts, end]);
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let cursor = 0;
  parts.forEach((part) => {
    output.set(part, cursor);
    cursor += part.length;
  });
  return output;
}

function crc32(data) {
  let crc = -1;
  for (let index = 0; index < data.length; index += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[index]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function escapeHTML(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // The app still works without offline caching, for example when opened as a local file.
  });
}
