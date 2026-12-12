    (() => {
      'use strict';
      const detectDeviceLang = () => {
        const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'ja';
        return String(nav).toLowerCase().startsWith('ja') ? 'ja' : 'en';
      };

      const I18N_EXACT = {
        // Main Menu & Mode Cards
        '羽毛高速（湾岸JCT・ウモウPA）・峠・自由走行': 'Shuto Expressway (Wangan JCT & PA), Touge & Free Run',
        'ニュルニュル・羽毛高速・峠・サーキット最速アタック': 'Nürburgring, Shuto, Touge & Circuit Time Attack',
        'ニュルニュル AIバトル / 観戦ウォッチ': 'Nürburgring AI Battle & Spectator Watch',
        '港湾コンテナ・サーキット・峠・ドラッグ': 'Container Yard, Circuit, Touge & Drag Strip',
        'オンライン対戦・フリーラン / レース': 'Online Multiplayer Free Run & Race',
        '設定': 'Settings',
        '車両設定': 'Car Setup',
        'クレジット': 'Credits',
        '全画面': 'Fullscreen',
        '← 戻る': '← Back',
        '閉じる': 'Close',
        '✕ 閉じる': '✕ Close',

        // Pause Menu & HUD
        '再開 (ESC)': 'RESUME (ESC)',
        'セッティング': 'Settings',
        'ギア比・足回り・操作': 'Gearing, Suspension & Controls',
        'リスタート': 'Restart',
        '開始位置に戻す (R)': 'Reset to Start (R)',
        'メインメニュー': 'Main Menu',
        'モード・ガレージへ': 'Return to Mode & Garage',
        '表示・操作切替': 'View & Controls',
        'タッチ操作': 'Touch Controls',
        'キーボード操作': 'Keyboard Controls',
        'コース移動': 'Switch Course',
        'ニュルニュル': 'Nürburgring',
        '羽毛高速 (20.2km)': 'Shuto Expwy (20.2km)',
        '逆走注意！': 'WRONG WAY!',
        'コース進行方向と逆向きです': 'You are driving the wrong way',

        // Touch Controls
        'ブレーキ': 'BRAKE',
        'アクセル': 'ACCEL',
        'ギア -': 'GEAR -',
        'ギア +': 'GEAR +',
        '◀▶ / ハンドル': '◀▶ / Wheel',
        'ドラッグ/タッチでステアリング操作': 'Drag or touch to steer',

        // Settings Panel
        'セッティング・詳細設定': 'Settings & Tuning',
        'ギア比・駆動系': 'Gearing & Drivetrain',
        '足回り・スタンス': 'Suspension & Stance',
        'タイヤ・アシスト': 'Tires & Assists',
        '操作・レイアウト': 'Controls & Layout',
        '表示・検証': 'Display & Diagnostics',
        'ギア比・各ギア最高速度グラフ': 'Gear Ratios & Top Speed Graph',
        '車種': 'Car Model',
        '駆動方式': 'Drivetrain',
        '4WD (ATTESA E-TS)': '4WD (ATTESA E-TS)',
        'タイヤコンパウンド': 'Tire Compound',
        'ステアアシスト': 'Steer Assist',
        '操作UI配置': 'Control Layout',
        '左ステア': 'Left Steer',
        '右ステア': 'Right Steer',
        '中央ステア': 'Center Steer',
        'タッチUI表示': 'Touch UI Visibility',
        'UI: 常時ON': 'UI: Always ON',
        'UI: スマホ専用': 'UI: Mobile Only',
        'UI: タッチ': 'UI: Touch Devices',
        'UI: OFF': 'UI: OFF',
        'スマホステア方式': 'Mobile Steer Mode',
        '◀ ▶ ボタン': '◀ ▶ Buttons',
        'ジョイスティック': 'Joystick',
        'バーチャルハンドル': 'Virtual Wheel',
        'MOBILE UI切替': 'Toggle Mobile UI',
        'タッチ操作・画面レイアウト': 'Touch & Screen Layout',
        'カメラ・レースAI': 'Camera & Race AI',
        'カメラ視野角 (FOV)': 'Camera FOV',
        'レース AIの強さ (リアルタイム反映)': 'Race AI Strength (Live)',
        '表示・診断': 'Display & Diagnostics',
        'タイヤ物理HUD切替': 'Toggle Tire Telemetry HUD',
        '物理検証・計測モード': 'Physics Verification Suite',
        '100% 内蔵プロシージャル3Dモデル稼働中': '100% Procedural 3D Models Active',
        'ゲームパッド / Bluetooth': 'Gamepad / Bluetooth',
        '詳細サスペンション・ECUパラメータを開く': 'Open Advanced Suspension & ECU Tuning',
        '通常モード（標準画質 / フルFPS）': 'Normal (Full Quality / Full FPS)',
        '節電モード（30fps上限 / 影OFF / 解像度80%）': 'Eco Mode (30fps Cap / Shadows OFF / 80% Res)',
        '超絶スーパー節電モード（20fps / 待機10fps / 超低解像度 / エフェクト最小）': 'Ultra Eco (20fps / Low Res / Minimal FX)',
        '標準の描画品質とフレームレートで動作します。': 'Runs at standard rendering quality and full frame rate.',
        '自動 (デバイス設定 / Auto)': 'Auto (Device Language)',
        'スポーツハッチ (2.0L FF)': 'Sport Hatch (2.0L FWD)',
        'ライトウェイトクーペ (2.0L FR)': 'Lightweight Coupe (2.0L RWD)',
        'クラウン風セダン (2.5L FR)': 'Executive Sedan (2.5L RWD)',
        '軽トラ': 'Kei Truck',

        // Car Setting Studio & Tuning Drawer
        '車両＆スタンス設定': 'Vehicle & Stance Studio',
        '自動回転': 'Auto Orbit',
        'フロント': 'Front',
        'リア': 'Rear',
        '足回り': 'Suspension',
        'ボディカラー': 'Body Color',
        'セッティングモード': 'Tuning Mode',
        '初期化': 'Reset',
        '挙動': 'Handling',
        '物理挙動プロファイル': 'Physics Profile',
        'リアル挙動 (グリップ・物理精密)': 'Real Physics (Grip & Weight Transfer)',
        'リアル挙動 (グリップ精密)': 'Real Physics (Precision Grip)',
        '既存挙動 (標準ドリフト)': 'Classic Physics (Standard Drift)',
        '[リアル挙動]': '[Real Physics]',
        '[既存挙動]': '[Classic Physics]',
        '車種・外観': 'Car & Visuals',
        'スタンス': 'Stance',
        '詳細調整': 'Fine Tune',
        '車高': 'Ride Height',
        'キャンバー': 'Camber',
        'ホイールオフセット': 'Wheel Offset',
        'シャコタン': 'Slammed',
        'キャンバー角': 'Camber Angle',
        '空ぶかし': 'Rev Engine',

        // Course Select & Pre-Drive Stage
        'コース選択': 'Course Select',
        '走行するステージを選んでください': 'Select a stage to drive',
        'マップとコースを選んでスタート': 'Select a map & course to start',
        'ニュルニュルブリンク北コース': 'Nürburgring Nordschleife',
        'ローリングスタート・3台': 'Rolling Start • 3 AI',
        'ローリングスタート・5台': 'Rolling Start • 5 AI',
        '普通車クラス (~190km/h)': 'Street Class (~190 km/h)',
        '普通車＋カスタム軽勢': 'Street + Tuned Kei Class',
        'AI観戦モード (WATCH) →': 'AI Watch Mode →',
        'AI WATCH MODE（観戦モード） →': 'AI Watch Mode →',
        '昼 (DAY)': 'Daylight',
        '夜 (NIGHT)': 'Night',
        'このコースを走る！ (DRIVE)': 'Start Driving! (DRIVE)',
        '羽毛高速 (湾岸JCT・ウモウPA / 20.18km)': 'Shuto Expwy (Wangan JCT & PA / 20.18km)',
        'ウモウ高速 (都心環状・湾岸バイパス統合)': 'Shuto Expwy (Loop & Bayshore)',
        '港湾コンテナヤード': 'Container Yard',
        'サーキット': 'Circuit',
        '峠 (TOUGE)': 'Touge Mountain Pass',
        'ドラッグストリップ': 'Drag Strip',
        'カスタムコース': 'Custom Course',
        'コース自作（3Dリアルタイムプレビュー）': 'Custom Course Builder (Live 3D)',
        'コース自作モード': 'Course Builder',
        'スタート (山頂)': 'Start (Summit)',
        'つづら折り進入': 'Hairpin Entry',
        'はし (渓谷ブリッジ)': 'Valley Bridge',
        'はし出口': 'Bridge Exit',
        'ウモウ PA': 'Umou PA',
        'ウモウPA': 'Umou PA',
        'ウモウPA 売店': 'Umou PA Shop',
        'ウモウPA区間': 'Umou PA Sector',
        'つばさベイブリッジ': 'Tsubasa Bay Bridge',
        'つばさ橋': 'Tsubasa Bridge',
        'お台場ベイカーブ': 'Odaiba Bay Curve',
        '大黒PA': 'Daikoku PA',

        // Multiplayer Lobby
        'ニックネーム': 'Nickname',
        '使用車種': 'Car',
        'シフト (AT/MT)': 'Transmission (AT/MT)',
        'MT (マニュアル)': 'MT (Manual)',
        'AT (オートマ)': 'AT (Automatic)',
        '挙動プロファイル': 'Physics Profile',
        'ルームを作成（ホスト設定）': 'Create Room (Host Settings)',
        'ルーム名 (任意)': 'Room Name (Optional)',
        '例: 深夜の湾岸ドライブ': 'e.g. Midnight Wangan Run',
        'コース': 'Course',
        'ルール': 'Mode',
        'フリーラン・ドリフト': 'Free Run & Drift',
        'オンラインレース': 'Online Race',
        '周回数': 'Laps',
        '車両接触': 'Collisions',
        'ゴースト (接触なし)': 'Ghost (No Contact)',
        'あり (クリーンバトル)': 'On (Clean Battle)',
        '車両接触: ゴースト (接触なし)': 'Collision: Ghost (Off)',
        '車両接触: あり (クリーンバトル)': 'Collision: On (Clean Battle)',
        '公開設定': 'Visibility',
        '限定公開 (コード招待)': 'Private (Invite Code)',
        'オープン (誰でも参加可)': 'Public (Anyone Can Join)',
        '限定公開': 'Private',
        'オープン': 'Public',
        '最大人数': 'Max Players',
        'ルームコード (例: K7M9P)': 'Room Code (e.g. K7M9P)',
        '参加 (GUEST)': 'Join (Guest)',
        '公開ルーム検索': 'Find Public Rooms',
        '検索中...': 'Scanning...',
        '「公開ルーム検索」でオープン中の部屋を探せます': 'Click "Find Public Rooms" to scan open lobbies',
        '公開ルームを検索中...': 'Scanning for public rooms...',
        '同一端末ルーム作成': 'Create Same-Device Room',
        '同一端末に参加': 'Join Same-Device Room',
        '接続をキャンセル': 'Cancel Connection',
        'コピー': 'Copy',
        '参加': 'Join',
        '全員で出走！ (START)': 'Start Session! (START)',
        '準備OK (READY)': 'Ready',
        '準備OK (解除)': 'Ready (Cancel)',
        'ルームを退出': 'Leave Room',
        '空き': 'Empty',
        'メッセージを入力...': 'Type a message...',
        '送信': 'Send',
        'よろしく！': 'Hello!',
        'よろしく': 'Hello!',
        'もう1本！': 'One more!',
        'もう1本': 'One more!',
        'ごめん！': 'Sorry!',
        'ごめん': 'Sorry!',
        'ナイス！': 'Nice!',
        'おつかれ！': 'GG!',
        '同一端末ルームに参加しました！': 'Joined same-device room!',
        'PeerJSライブラリの読み込みに失敗しました。通信環境をご確認ください。': 'Failed to load PeerJS. Please check your network.',

        '日本語': '日本語',
        '言語 / Language': 'Language',
        '🕊️ 自由飛行: OFF': '🕊️ Free Fly: OFF',
        '🕊️ 自由飛行: ON': '🕊️ Free Fly: ON',
        '📦 当たり判定: OFF': '📦 Colliders: OFF',
        '📦 当たり判定: ON': '📦 Colliders: ON',
        '🚗 車をカメラ位置へ': '🚗 Teleport Car Here',
        '🛣️ 羽毛高速へワープ': '🛣️ Warp to Shuto',
        '飛行速度': 'Fly Speed',
        '湾岸JCT': 'Wangan JCT',
        '都心CBD': 'Central CBD',
        '昼/夜切替': 'Day / Night',
        '初期化・シェーダー構築中...': 'Initializing & compiling shaders...',
        '5 (標準 4.10)': '5 (Std 4.10)',
        'LSDロック率': 'LSD Lock Rate',
        '三菱 i (660cc ターボ MR)': 'Mitsubishi i (660cc Turbo MR)',
        '三菱 i-CUP (150PS MR)': 'Mitsubishi i-CUP (150PS MR)',
        '超カスタム ワゴンR 旧型 (165PS)': 'Custom Wagon R (165PS)',
        '車高 (Ride Height)': 'Ride Height',
        'ホイール出面 (Spacer)': 'Wheel Spacer',
        'フロントキャンバー': 'Front Camber',
        'リアキャンバー': 'Rear Camber',
        '前後ブレーキバランス': 'Brake Bias (F/R)',
        'デッドゾーン': 'Deadzone',
        'ステア感度カーブ': 'Steer Linearity',
        'ステア最大角': 'Max Steer Angle',
        '省電力・描画モード': 'Power & Graphics Mode',
        '通常': 'Normal',
        'スタート': 'Start',
        'BAYLINE 湾岸線': 'BAYLINE Wangan',
        '逆走しています': 'Wrong Way',
        'ドラッグで3D回転 / ホイールで拡大縮小': 'Drag to orbit 3D / Scroll to zoom',
        '視点: 全体俯瞰': 'View: Overview',
        'タップ追加 / ドラッグ移動 / 右削除': 'Tap to add / Drag to move / Right-click delete',
        'オーバル': 'Oval',
        'テクニカル': 'Technical',
        '峠': 'Touge',
        '激坂!': 'Steep!',
        '周回コース': 'Closed Loop',
        '幅': 'Width',
        '標高 (Elevation / 激坂対応)': 'Elevation',
        'バンク角 (Bank)': 'Bank Angle',
        '1つ戻す': 'Undo',
        '選択削除': 'Delete Point',
        '全消去': 'Clear All',
        'JSONコピー': 'Copy JSON',
        'JSON読込': 'Import JSON',
        '軽く煽る': 'Blip Throttle',
        '全開吹かし': 'Full Rev',
        'アクセル:': 'Throttle:',
        '車種・カラー': 'Car & Paint',
        '駆動・足回り': 'Drive & Stance',
        '1. 車種': '1. Car',
        '3. コース': '3. Course',
        '4. 昼/夜': '4. Time',
        '決定 →': 'Confirm →',
        'シフト操作を選択': 'Select Transmission',
        'オートマ': 'Automatic (AT)',
        '自動変速で手軽に走行': 'Easy automatic shifting',
        'マニュアル': 'Manual (MT)',
        '自分でギアを上げて走る': 'Shift gears yourself',
        '時間帯を選択してスタート': 'Select Time of Day',
        '昼（DAY）': 'Daylight',
        '明るい路面・コースが見やすい': 'Bright asphalt & clear visibility',
        '夜（NIGHT）': 'Night',
        'ヘッドライト・ナイト雰囲気': 'Headlights & night highway mood',
        '全選択してコピー': 'Select All & Copy',
        '🔬 物理検証・パフォーマンス計測モード': '🔬 Physics Verification & Benchmark',
        '実物理エンジン定数・240Hz固定ステップによる定量的テスト＆リアルタイム計測': 'Quantitative 240Hz fixed-step physics & DSP verification',
        '全29テスト実行': 'Run All 29 Tests',
        '音源切り分け(v3.1):': 'Audio Channels (v3.1):',
        '排気:ON': 'Exhaust: ON',
        '吸気:ON': 'Intake: ON',
        '機械:ON': 'Mech: ON',
        'ギア:ON': 'Gear: ON',
        'ターボ:ON': 'Turbo: ON',
        '吸気相対ゲイン:': 'Intake Gain:',
        'リアルタイムテレメトリー待機中...': 'Waiting for live telemetry...',
        '「全29テスト実行」を押すと、通常プレイと同一の物理コア＋Digital Waveguide音響DSPで駆動系・エネルギー収支・AT・ターボ・後退・音響スペクトル・DSP負荷を検証します。': 'Click "Run All 29 Tests" to verify drivetrain, energy balance, AT, turbo, reverse, audio spectrum, and DSP load.',
        '順位': 'Pos',
        'ロビー': 'Lobby',
        '退出': 'Leave',
        'ナイス': 'Nice!',
        // Colors & Misc
        'ミッドナイトパープル': 'Midnight Purple',
        'アクティブレッド': 'Active Red',
        'ガングレー': 'Gunmetal Gray',
        'イエロー': 'Yellow',
        'ホワイト': 'White',
        'ブラック': 'Black',
        'ローチェイス': 'Low Chase',
        'フロント3/4': 'Front 3/4',
        'ヘリ俯瞰': 'Heli Cam',
        'ボンネット': 'Hood Cam',
        'リプレイ': 'Replay',
        'コース準備完了': 'Course Ready'
      };

      const I18N_PATTERNS = [
        [/^ポイント:\s*(\d+)\s*\|\s*(.+)$/, 'Points: $1 | $2'],
        [/^選択ポイント:\s*#(\d+)$/, 'Selected Point: #$1'],
        [/^視点:\s*(.+)$/, 'View: $1'],
        [/^この設定でルームを作成 \(最大(\d+)人\)$/, 'Create Room (Max $1 Players)'],
        [/^ルームを作成する \(HOST \/ 最大(\d+)人\)$/, 'Create Room (Host / Max $1)'],
        [/^最大\s*(\d+)\s*人$/, 'Max $1 Players'],
        [/^(\d+)\s*\/\s*(\d+)\s*人$/, '$1 / $2'],
        [/^(\d+)周$/, '$1 Lap(s)'],
        [/^#(\d+)\s*空き$/, '#$1 Empty'],
        [/^最高速:\s*(.+)$/, 'Top Speed: $1'],
        [/^ギア比プリセット\s*\(1〜10\)$/, 'Gear Ratio Preset (1-10)'],
        [/^ニュル レコードライン:\s*(ON|OFF)$/, 'Nürburgring Racing Line: $1'],
        [/^サイド時クラッチ自動断:\s*(ON|OFF)$/, 'Auto-Clutch on Handbrake: $1'],
        [/^右スティック:\s*(ON|OFF)$/, 'Right Stick: $1'],
        [/^デジタル補正:\s*(ON|OFF)$/, 'Digital Smoothing: $1'],
        [/^振動:\s*(ON|OFF)$/, 'Rumble: $1'],
        [/^感応:\s*(ON|OFF)$/, 'Speed Steer: $1'],
        [/^ミッション:\s*(MT|AT)$/, 'Transmission: $1'],
        [/^AI:\s*(\d+)台$/, 'AI: $1 Cars'],
        [/^オンラインレース\s*\((\d+)周\)\s*開始！$/, 'Online Race ($1 Laps) Started!'],
        [/^オンラインフリーラン開始！$/, 'Online Free Run Started!'],
        [/^未接続\s*—.*$/, 'Not connected — connect a Bluetooth/USB controller and press any button'],
        [/^(.+)のルーム$/, "$1's Room"],
        [/^コースJSONを貼り付けてください:$/, 'Paste Course JSON:'],
        [/^コースJSON（コピーして保存できます）:$/, 'Course JSON (Copy to save):']
      ];

      function translateToEn(raw) {
        if (!raw || typeof raw !== 'string') return raw;
        const trimmed = raw.trim();
        if (!trimmed) return raw;
        // Skip strings without Japanese characters
        if (!/[\u3040-\u30FF\u4E00-\u9FFF]/.test(trimmed)) return raw;

        let out = I18N_EXACT[trimmed];
        if (!out) {
          for (const [re, rep] of I18N_PATTERNS) {
            if (re.test(trimmed)) {
              out = trimmed.replace(re, rep);
              break;
            }
          }
        }
        if (!out) return raw;
        const lead = raw.match(/^\s*/)[0];
        const trail = raw.match(/\s*$/)[0];
        return lead + out + trail;
      }

      const origTextMap = new WeakMap();
      let isApplying = false;

      function applyToNode(node, lang) {
        if (!node) return;
        if (node.nodeType === 3) {
          const parentTag = node.parentElement?.tagName;
          if (parentTag === 'SCRIPT' || parentTag === 'STYLE') return;
          if (!origTextMap.has(node)) {
            origTextMap.set(node, node.nodeValue);
          } else if (lang === 'en') {
            // If dynamic JS updated the node with fresh Japanese text, refresh origTextMap
            if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(node.nodeValue || '')) {
              origTextMap.set(node, node.nodeValue);
            }
          }
          const orig = origTextMap.get(node);
          const next = lang === 'en' ? translateToEn(orig) : orig;
          if (node.nodeValue !== next) node.nodeValue = next;
          return;
        }
        if (node.nodeType === 1) {
          if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
          for (const attr of ['placeholder', 'title']) {
            if (node.hasAttribute(attr)) {
              const key = 'i18nOrig_' + attr;
              if (!node.dataset[key]) {
                node.dataset[key] = node.getAttribute(attr);
              } else if (lang === 'en' && /[\u3040-\u30FF\u4E00-\u9FFF]/.test(node.getAttribute(attr) || '')) {
                node.dataset[key] = node.getAttribute(attr);
              }
              const origA = node.dataset[key];
              const nextA = lang === 'en' ? translateToEn(origA) : origA;
              if (node.getAttribute(attr) !== nextA) node.setAttribute(attr, nextA);
            }
          }
          for (let c = node.firstChild; c; c = c.nextSibling) {
            applyToNode(c, lang);
          }
        }
      }

      let userLangPref = (typeof UmouSettings !== 'undefined' ? UmouSettings.get('lang', 'auto') : 'auto') || 'auto';
      let currentLang = userLangPref === 'auto' ? detectDeviceLang() : userLangPref;

      function applyAllI18n() {
        if (isApplying) return;
        isApplying = true;
        try {
          document.documentElement.lang = currentLang;
          applyToNode(document.body, currentLang);
        } finally {
          isApplying = false;
        }
      }

      const langSel = document.getElementById('select-ui-lang');
      if (langSel) {
        langSel.value = userLangPref;
        langSel.addEventListener('change', () => {
          userLangPref = langSel.value;
          if (typeof UmouSettings !== 'undefined') UmouSettings.set('lang', userLangPref);
          currentLang = userLangPref === 'auto' ? detectDeviceLang() : userLangPref;
          applyAllI18n();
        });
      }

      window.addEventListener('languagechange', () => {
        if (userLangPref === 'auto') {
          currentLang = detectDeviceLang();
          applyAllI18n();
        }
      });

      const obs = new MutationObserver((muts) => {
        if (isApplying || currentLang !== 'en') return;
        isApplying = true;
        try {
          for (const m of muts) {
            if (m.type === 'characterData') {
              applyToNode(m.target, 'en');
            } else if (m.addedNodes && m.addedNodes.length) {
              for (const n of m.addedNodes) applyToNode(n, 'en');
            }
          }
        } finally {
          isApplying = false;
        }
      });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      applyAllI18n();
    })();
