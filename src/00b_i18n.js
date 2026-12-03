// ---------------------------------------------------------------- i18n: Chinese or English, picked from the browser (?lang=zh|en)
const I18N = (() => {
  const S = {
    zh: {
      title: '赤焰', titleSub: '最后一圈', tagline: '他们说你老了。用一圈证明他们错了。',
      start: '开始比赛', trial: '计时赛', settings: '设置', help: '操作', back: '返回', resume: '继续', restart: '重新开始', quit: '回到车库',
      track: '赛道', diff: '难度', laps: '圈数', paint: '涂装', car: '选车', go: '出发', ready: '准备',
      garageHint: '立体展厅', garageDrag: '拖拽环视 · 滚轮推拉',
      d0: '新秀', d1: '职业', d2: '传奇',
      t0: '红岩镇', t0s: '66号公路小镇 · 市政厅 · 水塔 · 落日红岩', t1: '雷霆竞速场', t1s: '高倾角椭圆赛道 · 夜场灯光', t2: '翡翠湾', t2s: '金色黄昏 · 碧海拱岩 · 雪山花甸', t3: '霓虹街区', t3s: '午夜封街 · 雨后的市中心',
      car0: '赤焰 · 7号', car0s: '金属红 · 碳纤维空力', car1: '银矢 · 24号', car1s: '银灰红饰 · 固定尾翼', car2: '橘影 · 51号', car2s: '木瓜橙 · 深侧进气', car3: '毒液 · 11号', car3s: '竞速黄 · 巨型尾翼', car4: '夜曲 · 9号', car4s: '暗夜黑 · 红色点缀',
      pos: '名次', lap: '圈', best: '最快圈', time: '用时', kmh: 'KM/H', gear: '挡',
      draft: '尾流 · 充能中', drift: '漂移 · 充能中', turbo: '氮气', final: '最后一圈！', wrong: '方向错误',
      finish: '冲线！', results: '比赛结果', you: '你', gap: '差距', retry: '再来一次', menu: '主菜单',
      won: '冠军回来了！', podium: '登上领奖台', fin: '完赛', newBest: '新纪录',
      quality: '画质', q0: '流畅', q1: '均衡', q2: '高', music: '音乐', sfx: '音效', lang: '语言', cam: '视角',
      c0: '追车', c1: '远景', c2: '车头',
      helpRows: [['油门 / 刹车', '↑ ↓ 或 W S'], ['转向', '← → 或 A D'], ['漂移', '空格（转弯时按住）'], ['氮气加速', 'Shift 或 N'], ['切换视角', 'C'], ['暂停', 'Esc 或 P'],
        ['充能', '贴在对手车尾（尾流）或漂移，氮气槽就会充满'], ['手机', '横屏：左侧方向，右侧刹车 / 漂移 / 氮气，自动油门']],
      loading: '正在铸造赛道…', tapStart: '点击任意位置开始', paused: '暂停',
      rivals: ['极夜·Vex', '霓虹·Kade', '零号·Arlo', '暗流·Ryn', '风暴·Zed', '银线·Nova', '寒锋·Jett', '燧石·Bram', '流光·Iris', '黑曜·Onyx', '电弧·Tesla'],
      me: '赤焰 · 7号', lines: ['老将还在！', '新一代？还嫩着呢。', '经验，才是最快的引擎。'],
    },
    en: {
      title: 'RED BLAZE', titleSub: 'FINAL LAP', tagline: 'They say you’re past it. Prove them wrong in one lap.',
      start: 'Race', trial: 'Time Trial', settings: 'Settings', help: 'Controls', back: 'Back', resume: 'Resume', restart: 'Restart', quit: 'Garage',
      track: 'Track', diff: 'Difficulty', laps: 'Laps', paint: 'Livery', car: 'Choose car', go: 'GO', ready: 'Ready',
      garageHint: 'Showroom', garageDrag: 'Drag to orbit · scroll to zoom',
      d0: 'Rookie', d1: 'Pro', d2: 'Legend',
      t0: 'Redrock Town', t0s: 'Route-66 town · courthouse · water tower · sunset mesas', t1: 'Thunder Speedway', t1s: 'High-banked oval · under the lights', t2: 'Emerald Bay', t2s: 'Golden hour · sea arches · alpine meadows', t3: 'Neon District', t3s: 'Midnight street race · downtown after rain',
      car0: 'Rosso #7', car0s: 'Metallic red · carbon aero', car1: 'Argento #24', car1s: 'Silver · rosso accents · wing', car2: 'Papaya #51', car2s: 'Papaya orange · deep intakes', car3: 'Venom #11', car3s: 'Racing yellow · big wing', car4: 'Nocturne #9', car4s: 'Night black · red accents',
      pos: 'POS', lap: 'LAP', best: 'BEST', time: 'TIME', kmh: 'KM/H', gear: 'GEAR',
      draft: 'DRAFTING · CHARGING', drift: 'DRIFT · CHARGING', turbo: 'NITRO', final: 'FINAL LAP!', wrong: 'WRONG WAY',
      finish: 'FINISH!', results: 'Results', you: 'YOU', gap: 'Gap', retry: 'Race again', menu: 'Main menu',
      won: 'The champ is back!', podium: 'On the podium', fin: 'Finished', newBest: 'New record',
      quality: 'Quality', q0: 'Smooth', q1: 'Balanced', q2: 'High', music: 'Music', sfx: 'Sound', lang: 'Language', cam: 'Camera',
      c0: 'Chase', c1: 'Far', c2: 'Hood',
      helpRows: [['Throttle / brake', '↑ ↓ or W S'], ['Steer', '← → or A D'], ['Drift', 'Space (hold in a turn)'], ['Nitro', 'Shift or N'], ['Camera', 'C'], ['Pause', 'Esc or P'],
        ['Charge', 'Tuck in behind a rival (draft) or drift to fill the nitro'], ['Phone', 'Landscape: steer left, brake / drift / nitro right, auto throttle']],
      loading: 'Laying down the asphalt…', tapStart: 'Tap anywhere to start', paused: 'Paused',
      rivals: ['Vex', 'Kade', 'Arlo', 'Ryn', 'Zed', 'Nova', 'Jett', 'Bram', 'Iris', 'Onyx', 'Tesla'],
      me: 'Red Blaze #7', lines: ['The veteran is still here!', 'Next-gen? Not yet.', 'Experience is the fastest engine.'],
    },
  };
  let lang = QS.get('lang') || (/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
  try { const l = localStorage.getItem('fl.lang'); if (l && !QS.get('lang')) lang = l; } catch (e) { }
  if (!S[lang]) lang = 'en';
  const t = k => (S[lang][k] !== undefined ? S[lang][k] : S.en[k] !== undefined ? S.en[k] : k);
  return { t, get lang() { return lang; }, set(l) { lang = S[l] ? l : 'en'; try { localStorage.setItem('fl.lang', lang); } catch (e) { } } };
})();
const T = I18N.t;
