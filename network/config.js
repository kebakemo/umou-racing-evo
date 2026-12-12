'use strict';
// ONLINE MULTIPLAYER ENGINE (MAX 6 PLAYERS, HOST-RELAY WEBRTC)
// ============================================================
const MP_MAX_PLAYERS = 16;
const MP_PREFIX = 'apexnight-mp-v1-';
const MP_PUB_PREFIX = 'apexnight-pub-v1-';
const MP_PUB_SLOTS = 8;
const MP_SLOT_COLORS = [
  '#f97316', '#38bdf8', '#10b981', '#f43f5e', '#a855f7', '#eab308', '#14b8a6', '#ec4899',
  '#6366f1', '#84cc16', '#fb923c', '#22d3ee', '#34d399', '#fb7185', '#c084fc', '#fde047'
];
const MP_COURSE_LIST = [
  { id: 'docks',   label: '埠頭コンテナヤード (800x800m)' },
  { id: 'circuit', label: '専用ドリフトコース (1.45km)' },
  { id: 'touge',   label: '峠ダウンヒル (3.40km)' },
  { id: 'nring',   label: 'ニュルニュル北コース (20.75km)' },
  { id: 'shuto',   label: '羽毛高速 (湾岸JCT・ウモウPA / 20.18km)' },
  { id: 'corkscrew', label: 'コークスクリュー GP (3.60km)' },
  { id: 'drag',    label: '港湾ドラッグコース (1000m)' }
];
const MP_PAINTS = [
  { name: 'パールホワイト', hex: 0xe2e8f0 },
  { name: 'ベイサイドブルー', hex: 0x1d4ed8 },
  { name: 'ミッドナイトパープル', hex: 0x2d183d },
  { name: 'ガングレー', hex: 0x475569 },
  { name: 'アクティブレッド', hex: 0xb91c1c },
  { name: 'イエロー', hex: 0xca8a04 }
];

