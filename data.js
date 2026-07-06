// ===== Data Configuration - KohSamui =====

const DISASTER_TYPES = {
  fire:     { label: 'รถดับเพลิง/เจ้าหน้าที่', icon: '🔥', color: '#ff7a45' },
  flood:    { label: 'น้ำท่วม',                 icon: '🌊', color: '#22b8cf' },
  storm:    { label: 'ลมพายุ',                  icon: '🌪️', color: '#4dabf7' },
  public:   { label: 'คำร้องทั่วไป',            icon: '📋', color: '#f59f00' },
  accident: { label: 'โทรด่วน',                 icon: '📞', color: '#ff4d4f' },
  tree:     { label: 'แจ้งซ่อมไฟฟ้า',          icon: '⚡', color: '#74b816' },
  water:    { label: 'สนับสนุนยานพาหนะ',        icon: '🚛', color: '#06d6a0' },
  cold:     { label: 'อื่นๆ',                   icon: '🤝', color: '#5f3dc4' },
};

// พิกัดศูนย์กลางเกาะสมุย
const LOCATION_COORDS = {
  'หมู่ 1':  [9.5280, 100.0613],
  'หมู่ 2':  [9.5350, 100.0700],
  'หมู่ 3':  [9.5200, 100.0550],
  'หมู่ 4':  [9.5150, 100.0650],
  'หมู่ 5':  [9.5100, 100.0480],
  'หมู่ 6':  [9.5320, 100.0520],
  'หมู่ 7':  [9.5400, 100.0600],
  'หมู่ 8':  [9.5230, 100.0750],
  'หมู่ 9':  [9.5050, 100.0580],
  'หมู่ 10': [9.5380, 100.0450],
};

const ALL_INCIDENTS = [];
