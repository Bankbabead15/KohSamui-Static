// ===== Google Sheets Configuration - KohSamui Incident Management =====

const GOOGLE_SHEETS_CONFIG = {
  SPREADSHEET_ID: '1fiib-BDy7nZu1LqpPZfgGm0F8Mig8NsHQHD7A0DUnuo',
  SHEET_NAME: 'incidents',
  WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwEwrEXtd-eujmVkKoA2jZvUfn2ACOyqqU1H-SVhWN5B4eAzzFDUVaJr9THpYz3Z8NI0A/exec'
};

// ดึงข้อมูลจากชีท incidents ผ่าน GAS
async function loadFromGoogleSheets() {
  try {
    // ใช้ JSONP ผ่าน GAS
    const data = await callGASJSONP(GOOGLE_SHEETS_CONFIG.WEB_APP_URL, { action: 'getIncidents' });
    if (!data || !data.success) throw new Error(data ? data.message : 'No response');

    const incidents = (data.incidents || []).map((row, index) => {
      return {
        id:           row.seq || (index + 1),
        date:         parseDateFromSheet(row.datetime),
        type:         mapIncidentType(row.incidentType),
        location:     row.village ? 'หมู่ ' + row.village : (row.community || 'ไม่ระบุ'),
        victimName:   row.name || '',
        houseNumber:  row.houseNo || '',
        victimPhone:  row.phone || '',
        victims:      1,
        status:       normalizeStatus(row.status),
        responseTime: 15,
        details:      row.detail || row.subTypes || '',
        waterTrucks:  0,
        waterVolume:  0,
        lat:          parseFloat(row.lat) || null,
        lng:          parseFloat(row.lng) || null,
        incidentType: row.incidentType || '',
        community:    row.community || '',
        source:       row.source || '',
      };
    });

    return incidents;

  } catch (error) {
    console.error('Error loading from GAS:', error);
    // fallback: ลอง CSV
    return await loadFromCSV();
  }
}

// fallback: ดึงจาก CSV โดยตรง
async function loadFromCSV() {
  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${GOOGLE_SHEETS_CONFIG.SHEET_NAME}`;
    const response = await fetch(csvUrl);
    if (!response.ok) throw new Error('CSV fetch failed');
    const csvText = await response.text();
    const rows = parseCSV(csvText);

    // columns: ลำดับ|วันที่|ประเภท|ชื่อ|เบอร์|หมู่|บ้านเลขที่|ชุมชน|Lat|Lng|Maps|รายละเอียด|แนวทาง|ประเภทย่อย|สถานะ|รูปภาพ|FolderID|ชื่อFolder|แหล่งที่มา|หมายเหตุ
    return rows.slice(1).map((row, index) => {
      if (!row[0] || row[0] === '') return null;
      return {
        id:           row[0] || (index + 1),
        date:         parseDateFromSheet(row[1]),
        type:         mapIncidentType(row[2]),
        location:     row[5] ? 'หมู่ ' + row[5] : (row[7] || 'ไม่ระบุ'),
        victimName:   row[3] || '',
        houseNumber:  row[6] || '',
        victimPhone:  row[4] || '',
        victims:      1,
        status:       normalizeStatus(row[14]),
        responseTime: 15,
        details:      row[11] || row[13] || '',
        waterTrucks:  0,
        waterVolume:  0,
        lat:          parseFloat(row[8]) || null,
        lng:          parseFloat(row[9]) || null,
        incidentType: row[2] || '',
        community:    row[7] || '',
      };
    }).filter(inc => inc !== null).sort((a, b) => b.date - a.date);

  } catch (error) {
    console.error('CSV fallback failed:', error);
    return [];
  }
}

// JSONP helper
function callGASJSONP(url, params) {
  return new Promise((resolve, reject) => {
    const cbName = 'dashCallback_' + Date.now() + '_' + Math.random().toString(36).substr(2, 7);
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      delete window[cbName];
      if (script.parentNode) document.head.removeChild(script);
      reject(new Error('timeout'));
    }, 20000);
    window[cbName] = (data) => {
      clearTimeout(timer);
      delete window[cbName];
      if (script.parentNode) document.head.removeChild(script);
      resolve(data);
    };
    const u = new URL(url);
    u.searchParams.append('callback', cbName);
    Object.keys(params).forEach(k => u.searchParams.append(k, params[k]));
    script.src = u.toString();
    script.onerror = () => { clearTimeout(timer); delete window[cbName]; reject(new Error('script error')); };
    document.head.appendChild(script);
  });
}

// map incidentType → disaster type code สำหรับแดชบอร์ด
function mapIncidentType(type) {
  if (!type) return 'public';
  const t = type.trim();
  if (t.includes('ดับเพลิง') || t.includes('ไฟ'))  return 'fire';
  if (t.includes('น้ำท่วม') || t.includes('อุทก'))  return 'flood';
  if (t.includes('พายุ') || t.includes('ลม') || t.includes('วาต')) return 'storm';
  if (t.includes('คำร้อง'))  return 'public';
  if (t.includes('โทรด่วน')) return 'accident';
  if (t.includes('ไฟฟ้า'))   return 'tree';
  if (t.includes('ยานพาหนะ') || t.includes('รถ')) return 'water';
  return 'public';
}

// แปลงสถานะ
function normalizeStatus(val) {
  if (!val) return 'critical';
  const v = val.trim();
  if (v === 'resolved' || v === 'เสร็จสิ้น' || v === 'แก้ไขแล้ว') return 'resolved';
  if (v === 'ongoing'  || v === 'กำลังดำเนินการ') return 'ongoing';
  return 'critical';
}

function parseDateFromSheet(str) {
  if (!str) return new Date(NaN);
  const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1]), m = parseInt(dmyMatch[2]) - 1, y = parseInt(dmyMatch[3]);
    const h = parseInt(dmyMatch[4] || '0'), min = parseInt(dmyMatch[5] || '0');
    return new Date(y, m, d, h, min);
  }
  return new Date(str);
}

function parseCSV(csvText) {
  const lines = csvText.split('\n');
  const result = [];
  for (let line of lines) {
    if (line.trim() === '') continue;
    const values = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { if (inQ && line[i+1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
      else if (c === ',' && !inQ) { values.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    values.push(cur.trim());
    result.push(values);
  }
  return result;
}

function isGoogleSheetsConfigured() {
  return !!GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID && !!GOOGLE_SHEETS_CONFIG.WEB_APP_URL;
}

// ฟังก์ชันสำหรับอ่านข้อมูลจาก Google Sheets (CSV Export)
async function loadFromGoogleSheets() {
  try {
    // สร้าง URL สำหรับ CSV export
    const csvUrl = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${GOOGLE_SHEETS_CONFIG.SHEET_NAME}`;
    
    const response = await fetch(csvUrl);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const csvText = await response.text();
    
    // แปลง CSV เป็น JSON
    const rows = parseCSV(csvText);
    
    // แปลงข้อมูลให้ตรงกับโครงสร้าง
    const incidents = rows.slice(1) // ข้าม header row
      .map((row, index) => {
        if (!row[0] || row[0] === '') return null; // ข้ามแถวว่าง
        
        return {
          id:           row[0] || `INC-${index}`,
          date:         parseDateFromSheet(row[1]),
          type:         row[2] || 'accident',
          location:     row[3] || 'หมู่ 1',
          victimName:   row[4] || '',
          houseNumber:  (row[5] || '').replace(/^'/, ''),
          victimPhone:  row[6] || '',
          victims:      parseInt(row[7]) || 1,
          status:       normalizeStatus(row[8]),
          responseTime: parseInt(row[9]) || 15,
          details:      row[10] || '',
          waterTrucks:  parseInt(row[11]) || 0,
          waterVolume:  parseInt(row[12]) || 0,
          lat:          parseFloat(row[13]) || null,
          lng:          parseFloat(row[14]) || null
        };
      })
      .filter(inc => inc !== null)
      .sort((a, b) => b.date - a.date);
    
    return incidents;
    
  } catch (error) {
    console.error('Error loading from Google Sheets:', error);
    showNotification('ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้');
    return [];
  }
}

// แปลงสถานะภาษาไทย → code
function normalizeStatus(val) {
  if (!val) return 'critical';
  const v = val.trim().toLowerCase();
  if (v === 'resolved' || v === 'เสร็จสิ้น' || v === 'แก้ไขแล้ว') return 'resolved';
  if (v === 'ongoing'  || v === 'กำลังดำเนินการ') return 'ongoing';
  if (v === 'critical' || v === 'มีการรับแจ้งเหตุ') return 'critical';
  return 'critical';
}
function parseDateFromSheet(str) {
  if (!str) return new Date(NaN);
  // รองรับทั้ง "dd/MM/yyyy HH:mm" และ ISO format
  const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1]);
    const m = parseInt(dmyMatch[2]) - 1;
    const y = parseInt(dmyMatch[3]);
    const h = parseInt(dmyMatch[4] || '0');
    const min = parseInt(dmyMatch[5] || '0');
    return new Date(y, m, d, h, min);
  }
  return new Date(str); // fallback ISO
}
function parseCSV(csvText) {
  const lines = csvText.split('\n');
  const result = [];

  for (let line of lines) {
    if (line.trim() === '') continue;

    const values = [];
    let currentValue = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        // handle escaped quotes ""
        if (inQuotes && line[i + 1] === '"') {
          currentValue += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(currentValue.trim());
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    values.push(currentValue.trim());
    result.push(values);
  }

  return result;
}

// ฟังก์ชันสำหรับบันทึกข้อมูลไป Google Sheets (Web App)
async function saveToGoogleSheets(incident) {
  try {
    const webAppUrl = GOOGLE_SHEETS_CONFIG.WEB_APP_URL;

    // แปลงวันที่เป็นรูปแบบอ่านง่าย dd/MM/yyyy HH:mm
    const d = incident.date;
    const dateStr = `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;

    const row = JSON.stringify([
      incident.id,
      dateStr,
      incident.type,
      incident.location,
      incident.victimName  || '',
      "'" + (incident.houseNumber || ''),  // apostrophe นำหน้าป้องกัน Sheets แปลงเป็น Date
      incident.victimPhone || '',
      incident.victims,
      incident.status,
      incident.responseTime,
      incident.details     || '',
      incident.waterTrucks || 0,
      incident.waterVolume || 0,
      incident.lat         || '',
      incident.lng         || ''
    ]);

    const url = `${webAppUrl}?action=append&data=${encodeURIComponent(row)}`;
    await fetch(url, { method: 'GET', mode: 'no-cors' });
    return true;

  } catch (error) {
    console.error('Error saving to Google Sheets:', error);
    showNotification('ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้');
    return false;
  }
}

// สำหรับการทดสอบ - ใช้ข้อมูลจำลองถ้ายังไม่ได้ตั้งค่า
function isGoogleSheetsConfigured() {
  return GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID !== 'YOUR_SPREADSHEET_ID_HERE' &&
         GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID !== '' &&
         typeof GOOGLE_SHEETS_CONFIG.WEB_APP_URL !== 'undefined' &&
         GOOGLE_SHEETS_CONFIG.WEB_APP_URL !== '' &&
         GOOGLE_SHEETS_CONFIG.WEB_APP_URL !== 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL';
}
