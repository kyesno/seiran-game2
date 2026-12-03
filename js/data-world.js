'use strict';
// 四大社團陣營 × 16 兵種完整資料庫 (共 64 單位，全員長髮設定)
      // =========================================================================
      
      // 【V2.8 新增】基地機庫內部與 2.5D 學園星耀戰鬥舞台 AI 場景美術圖 + 48 角色視覺比例正規化表
      const SCENE_BG_DATA = {
        baseHangar: 'assets/scenes/base_hangar_bg.jpg',
        battleStage: 'assets/scenes/battle_stage_bg.jpg'
      };
      SCENE_BG_DATA.battleCampusLoop = "assets/bg_campus_loop.webp";
      SCENE_BG_DATA.battleFloorLoop = "assets/bg_floor_loop.webp";
      const SCENE_IMGS = {
        battleCampusLoop: (() => { const i = new Image(); i.src = SCENE_BG_DATA.battleCampusLoop; return i; })(),
        battleFloorLoop: (() => { const i = new Image(); i.src = SCENE_BG_DATA.battleFloorLoop; return i; })(),
        baseHangar: new Image(),
        battleStage: new Image()
      };
      SCENE_IMGS.baseHangar.src = SCENE_BG_DATA.baseHangar;
      SCENE_IMGS.battleStage.src = SCENE_BG_DATA.battleStage;

      const SPRITE_VISUAL_SCALES = {"archery_artillery": 1.12, "baseball_artillery": 1.05, "baseball_slugger": 0.98, "broom_miko": 1.04, "cardboard_mecha": 1.08, "chem_rocket_artillery": 0.97, "choir_diva": 1.04, "coach_commander": 1.05, "combat_maid": 1.08, "council_secretary": 1.08, "discipline_chief": 1.08, "divine_archer": 1.18, "doujin_cannon_girl": 1.05, "drama_director": 1.04, "empress_brawler": 0.96, "fuma_shuriken": 0.98, "funnel_valkyrie": 1.08, "goth_lolita_cello": 1.06, "iaido_swordswoman": 1.05, "idol_cheerleader": 1.14, "judo_champion": 0.98, "junior_magigirl": 1.02, "kendo_princess": 1.08, "koto_onmyoji": 1.1, "kunoichi_ninja": 0.93, "legend_pitcher": 1.06, "light_music_drummer": 1.08, "magical_girl_ace": 1.06, "manga_runner": 1.02, "neko_maid": 1.03, "ninja_trainee": 1.04, "otaku_sniper": 1.05, "press_assassin": 0.94, "rock_guitarist": 1.08, "shrine_fox_ace": 1.18, "shrine_miko": 1.12, "skater_drone_girl": 1.04, "soccer_captain": 1.05, "soccer_libero_artillery": 1.05, "soccer_striker": 1.04, "sousaphone_artillery": 1.22, "student_council": 1.08, "student_president": 1.08, "symphony_conductor": 1.06, "takarazuka_fencer": 1.08, "talisman_miko": 1.14, "tea_master_cc": 1.06, "tennis_shooter": 0.94, "tesla_artillery": 1.06, "timpani_artillery": 1.03, "track_runner": 0.95, "volleyball_ace": 1.05, "volleyball_blocker": 0.95, "volleyball_libero": 0.9, "vtuber_director": 1.22, "white_fox_scout": 1.14};

      const FACTIONS = {
        sports: {
          name: '體育聯校・豪體會',
          shortName: '豪體會',
          desc: '豪體會【七大兵種純六圍平衡 × 運動衝擊 × 雙重裝鐵壁】（T2-1/T4-2純高防鐵壁坦、T3-2破甲刺客、T3-3/T4-3破甲重砲、載具高速運兵補給）',
          atkBonus: 0,
          defBonus: 0,
          healBonus: 0,
          artilleryHitBonus: 0,
          colors: { hair: '#fb7185', outfit: '#2563eb', accent: '#facc15' },
          roster: [
            { code: 'T1-1', tier: 1, name: '田徑長跑學妹', role: 'scout', uSkillStyle: 'rapid_ball', skillTrait: 'dash', kSkillName: '⚡起跑閃電滑鏟', buildTurns: 1, cost: 220, hp: 310, atk: 17, def: 8, move: 4, battleSpeed: 5.3, ultAmmo: 0, hair: '及腰長雙馬尾', desc: '極速斥候，擅長突襲遠攻砲兵與搶佔據點' },
            { code: 'T1-2', tier: 1, name: '棒球近戰學妹', role: 'melee', uSkillStyle: 'rapid_ball', skillTrait: 'charge', kSkillName: '🔥霸體蓄力強振', buildTurns: 1, cost: 250, hp: 365, atk: 18, def: 13, move: 3, battleSpeed: 4.3, ultAmmo: 0, hair: '波浪黑長髮披肩', desc: '攻防均衡的近戰前衛，蓄力重擊擊飛敵人' },
            { code: 'T1-3', tier: 1, name: '排球救球學妹', role: 'ranged', uSkillStyle: 'spread2', skillTrait: 'parabola_aoe', kSkillName: '🏐高吊拋物線扣殺彈', buildTurns: 1, cost: 240, hp: 285, atk: 17, def: 9, move: 3, battleSpeed: 4.1, ultAmmo: 0, hair: '側綁長麻花辮', desc: '中距離拋物線彈幕射手，專剋低防脆皮' },
            { code: 'T1-4', tier: 1, name: '足球邊鋒學妹', role: 'melee', uSkillStyle: 'rapid_ball', skillTrait: 'multi_slash', kSkillName: '⚽邊路閃電盤帶三連踢', buildTurns: 2, cost: 330, hp: 410, atk: 21, def: 15, move: 4, battleSpeed: 4.6, ultAmmo: 0, hair: '金色高長馬尾', desc: '高機動近戰邊鋒，閃電三連踢壓制前線' },
            { code: 'T2-1', tier: 2, name: '排球攔網鐵壁手', role: 'cc', uSkillStyle: 'rapid_ball', skillTrait: 'cc', kSkillName: '🛡️窄距鐵壁攔網震暈', buildTurns: 2, cost: 540, hp: 570, atk: 18, def: 28, move: 3, battleSpeed: 3.4, ultAmmo: 1, hair: '黑色及腰長馬尾', desc: '高防多血重坦，正面重盾震暈控場' },
            { code: 'T2-2', tier: 2, name: '網球特等截擊手', role: 'ranged', uSkillStyle: 'rapid_ball', skillTrait: 'homing_low', kSkillName: '🎾旋風三連導引截擊球', buildTurns: 1, cost: 460, hp: 365, atk: 21, def: 11, move: 3, battleSpeed: 4.2, ultAmmo: 1, hair: '金色大波浪長捲髮', desc: '速成中距射手，三連導引球精準追擊脆皮' },
            { code: 'T2-3', tier: 2, name: '足球皇牌自由人', role: 'scout', uSkillStyle: 'rapid_ball', skillTrait: 'fan_barrage', kSkillName: '🌀自由人後躍香蕉球連射', buildTurns: 2, cost: 530, hp: 430, atk: 26, def: 11, move: 5, battleSpeed: 5.2, ultAmmo: 1, hair: '冷峻黑長直披肩', desc: '5格超遠機動斥候，後躍扇形連射拉打' },
            { code: 'T2-4', tier: 2, name: '器材巡迴小皮卡', role: 'vehicle', uSkillStyle: 'rapid_ball', skillTrait: 'vehicle', kSkillName: '🚌高速渦輪衝撞', buildTurns: 2, cost: 1650, hp: 860, atk: 24, def: 9, move: 7, battleSpeed: 4.7, maxCargo: 2, ultAmmo: 3, artRange: [2, 2], hair: '高速載具(移動7格/載2人)', desc: '7格高速皮卡，可載2人並提供前線回血補給' },
            { code: 'T3-1', tier: 3, name: '排球部重扣主將', role: 'ace', uSkillStyle: 'rapid_ball', skillTrait: 'meteor_slam', kSkillName: '☄️金身跳躍流星重扣', buildTurns: 3, cost: 960, hp: 650, atk: 32, def: 25, move: 3, battleSpeed: 4.5, ultAmmo: 1, hair: '銀白包包頭長髮・紫瞳冷靜藍白T衫', desc: '高階萬能皇牌，金身跳躍流星重扣震地' },
            { code: 'T3-2', tier: 3, name: '足球部王牌隊長', role: 'assassin', uSkillStyle: 'rapid_ball', skillTrait: 'multi_slash', kSkillName: '⚡閃電盤帶・倒掛三連斬', buildTurns: 3, cost: 940, hp: 570, atk: 39, def: 9, move: 4, battleSpeed: 5.0, ultAmmo: 1, hair: '飄逸栗色長長髮', desc: '紙甲高破甲刺客，高速三連斬切穿重坦' },
            { code: 'T3-3', tier: 3, name: '甲子園皇牌第4棒', role: 'artillery', artKey1Mode: 'bat_counter', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離全壘打轟臉', buildTurns: 3, cost: 950, hp: 395, atk: 45, def: 11, move: 2, battleSpeed: 3.4, ultAmmo: 1, artRange: [2, 4], hair: '金色高長馬尾', desc: '2~4格破甲重砲，配球棒自衛，重創坦克與基地' },
            { code: 'T3-4', tier: 3, name: '武裝校隊大巴', role: 'vehicle', uSkillStyle: 'rapid_ball', skillTrait: 'vehicle', kSkillName: '🚌裝甲校巴全速衝鋒', buildTurns: 3, cost: 2800, hp: 1290, atk: 30, def: 12, move: 9, battleSpeed: 4.9, maxCargo: 4, ultAmmo: 3, artRange: [2, 3], hair: '超高速載具(移動9格/載4人)', desc: '9格極速校巴，可載4人與遠程砲擊支援' },
            { code: 'T4-1', tier: 4, name: '豪體會女帝總長', role: 'ace', uSkillStyle: 'rapid_ball', skillTrait: 'charge', kSkillName: '🔥霸王金身蓄力・天崩拳', buildTurns: 4, cost: 1560, hp: 850, atk: 41, def: 31, move: 4, battleSpeed: 4.6, ultAmmo: 2, hair: '赤紅及腰長髮', desc: '豪體會決戰統帥，霸體天崩拳正面粉碎戰線' },
            { code: 'T4-2', tier: 4, name: '魔鬼女教練', role: 'cc', uSkillStyle: 'rapid_ball', skillTrait: 'cc', kSkillName: '🛡️鐵壁護盾・地獄哨音震暈', buildTurns: 4, cost: 1480, hp: 1040, atk: 29, def: 44, move: 3, battleSpeed: 3.3, ultAmmo: 2, hair: '黑色大波浪長捲髮', desc: '極限高防重坦，廣域哨音震暈保護後排' },
            { code: 'T4-3', tier: 4, name: '時速170km傳說投手', role: 'artillery', artKey1Mode: 'rapid_volley', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離雷光速球糊臉', buildTurns: 4, cost: 1540, hp: 480, atk: 57, def: 14, move: 2, battleSpeed: 3.5, ultAmmo: 2, artRange: [2, 4], hair: '金色盤起長髮', desc: '2~4格超遠破甲重砲，高火力貫穿要塞重甲' },
            { code: 'T4-4', tier: 4, name: '移動體育館旗艦', role: 'vehicle', uSkillStyle: 'rapid_ball', skillTrait: 'vehicle', kSkillName: '🚌雙層旗艦碾壓衝鋒', buildTurns: 3, cost: 3600, hp: 2000, atk: 36, def: 22, move: 7, battleSpeed: 4.2, maxCargo: 6, ultAmmo: 3, artRange: [2, 4], hair: '決戰要塞載具(移動7格/載6人)', desc: '7格移動體育館旗艦，可載6人與重砲轟擊' },
            { code: 'T4-5', tier: 4, name: '無雙黑帶柔道大關', role: 'melee', uSkillStyle: 'rapid_ball', skillTrait: 'judo_slam', kSkillName: '🥋霸體鐵山靠・地震掌', buildTurns: 4, cost: 1580, hp: 940, atk: 48, def: 28, move: 2, battleSpeed: 3.1, ultAmmo: 2, hair: '粗長麻花辮馬尾', desc: '攻緩重擊霸體近戰：出招與移速偏慢，但單發威力極高且自帶短暫霸體與超遠擊飛，純暴力砸穿前排！' },
          ]
        },
        shrine: {
          name: '傳統和風・神樂組',
          shortName: '神樂組',
          desc: '神樂組【超視距破甲弓砲 × 紙甲高破甲暗殺忍軍 × 遠程特化】（T1~T4全世代破甲砲兵、T1-4/T3-1高破甲刺客、T4-2單重坦）',
          atkBonus: 0,
          defBonus: 0,
          healBonus: 0,
          artilleryHitBonus: 0.04,
          colors: { hair: '#38bdf8', outfit: '#dc2626', accent: '#fef08a' },
          roster: [
            { code: 'T1-1', tier: 1, name: '忍研長髮見習生', role: 'scout', uSkillStyle: 'shuriken_pierce', skillTrait: 'dash', kSkillName: '⚡瞬身苦無突刺', buildTurns: 1, cost: 230, hp: 305, atk: 18, def: 8, move: 4, battleSpeed: 5.4, ultAmmo: 0, hair: '及腰雙長馬尾', desc: '全遊戲最高跑速斥候，瞬身突刺擾亂後排' },
            { code: 'T1-2', tier: 1, name: '神社掃除長髮巫女', role: 'melee', uSkillStyle: 'shuriken_pierce', skillTrait: 'aoe', kSkillName: '🌪️竹掃帚落葉旋風', buildTurns: 1, cost: 250, hp: 360, atk: 18, def: 13, move: 3, battleSpeed: 4.2, ultAmmo: 0, hair: '及腰黑長直髮', desc: '攻守兼備近戰巫女，周身旋風震飛包圍網' },
            { code: 'T1-3', tier: 1, name: '基礎符咒巫女', role: 'artillery', artKey1Mode: 'talisman_fan', uSkillStyle: 'artillery_heavy', skillTrait: 'homing_low', kSkillName: '📿式神紙鶴三連追蹤符', buildTurns: 2, cost: 340, hp: 245, atk: 25, def: 6, move: 2, battleSpeed: 3.4, ultAmmo: 0, artRange: [2, 3], hair: '姬髮式黑長直髮', desc: 'T1早期破甲輕砲兵，2~3格曲射克制重甲' },
            { code: 'T1-4', tier: 1, name: '巡邏式神白狐使', role: 'assassin', uSkillStyle: 'shuriken_pierce', skillTrait: 'multi_slash', kSkillName: '🐾白狐靈步・三連爪斬', buildTurns: 2, cost: 350, hp: 345, atk: 23, def: 5, move: 4, battleSpeed: 5.0, ultAmmo: 0, hair: '金色長長捲髮', desc: 'T1早期破甲刺客，白狐三連爪斬單挑換血' },
            { code: 'T2-1', tier: 2, name: '劍道部竹刀先鋒', role: 'melee', uSkillStyle: 'shuriken_pierce', skillTrait: 'multi_slash', kSkillName: '🎋劍道連擊・疾風三連胴斬', buildTurns: 2, cost: 520, hp: 475, atk: 25, def: 18, move: 3, battleSpeed: 4.5, ultAmmo: 1, hair: '黑色高長馬尾', desc: '神樂主力近戰劍士，疾風三連斬穩定輸出' },
            { code: 'T2-2', tier: 2, name: '弓道部特等射手', role: 'ranged', uSkillStyle: 'shuriken_pierce', skillTrait: 'parabola_aoe', kSkillName: '🏹曲射破魔矢・地板爆裂陣', buildTurns: 1, cost: 460, hp: 340, atk: 22, def: 11, move: 3, battleSpeed: 4.2, ultAmmo: 1, hair: '暖栗琥珀長馬尾', desc: '速成機動弓手，拋物線爆裂箭壓制脆皮' },
            { code: 'T2-3', tier: 2, name: '弓道百步穿楊手', role: 'artillery', artKey1Mode: 'snipe_pierce', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離爆裂破魔矢', buildTurns: 2, cost: 620, hp: 310, atk: 34, def: 8, move: 2, battleSpeed: 3.4, ultAmmo: 1, artRange: [2, 3], hair: '飄逸黑長直髮', desc: '2~4格長程破甲狙擊弓，精準貫穿重裝目標' },
            { code: 'T2-4', tier: 2, name: '祭典神輿輕型車', role: 'vehicle', uSkillStyle: 'shuriken_pierce', skillTrait: 'vehicle', kSkillName: '🚌神輿結界疾馳', buildTurns: 2, cost: 1650, hp: 810, atk: 24, def: 9, move: 7, battleSpeed: 4.6, maxCargo: 2, ultAmmo: 3, artRange: [2, 2], hair: '高速載具(移動7格/載2人)', desc: '7格高速神輿車，可載2人並提供前線補給' },
            { code: 'T3-1', tier: 3, name: '暗部影踏上忍', role: 'assassin', uSkillStyle: 'shuriken_pierce', skillTrait: 'shadow_assault', kSkillName: '🥷縮地瞬步・背刺苦無連斬', buildTurns: 3, cost: 940, hp: 565, atk: 39, def: 9, move: 4, battleSpeed: 5.1, ultAmmo: 1, hair: '暗紫挑染黑長髮', desc: '高破甲暗殺上忍，縮地閃現敵側三連背刺' },
            { code: 'T3-2', tier: 3, name: '居合拔刀名家學姐', role: 'ace', uSkillStyle: 'shuriken_pierce', skillTrait: 'shockwave_line', kSkillName: '🗡️納刀居合・真空劍氣波', buildTurns: 3, cost: 960, hp: 640, atk: 32, def: 24, move: 3, battleSpeed: 4.4, ultAmmo: 1, hair: '及膝側束黑長直', desc: '高階居合皇牌，釋放250px直線貫穿劍氣波' },
            { code: 'T3-3', tier: 3, name: '爆破風魔手裏劍手', role: 'artillery', artKey1Mode: 'talisman_fan', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離起爆大風魔', buildTurns: 3, cost: 980, hp: 390, atk: 44, def: 11, move: 3, battleSpeed: 3.5, ultAmmo: 1, artRange: [2, 4], hair: '高束長雙馬尾', desc: '2~4格高機動破甲砲兵，散射符與起爆大風魔' },
            { code: 'T3-4', tier: 3, name: '祭典太鼓宮車', role: 'vehicle', uSkillStyle: 'shuriken_pierce', skillTrait: 'vehicle', kSkillName: '🚌太鼓轟鳴疾衝', buildTurns: 3, cost: 2850, hp: 1220, atk: 29, def: 12, move: 8, battleSpeed: 4.7, maxCargo: 4, ultAmmo: 3, artRange: [2, 3], hair: '超高速載具(移動8格/載4人)', desc: '8格太鼓宮車，可載4人並以遠程砲火支援' },
            { code: 'T4-1', tier: 4, name: '神樂九尾總長', role: 'ace', uSkillStyle: 'shuriken_pierce', skillTrait: 'fox_flare', kSkillName: '🦊九尾紅蓮・五連狐火結界', buildTurns: 4, cost: 1560, hp: 830, atk: 40, def: 30, move: 4, battleSpeed: 4.7, ultAmmo: 2, hair: '及腰銀白長直髮', desc: '神樂決戰統帥，紅蓮結界震退並齊射五連狐火' },
            { code: 'T4-2', tier: 4, name: '茶道部宗師學姐', role: 'cc', uSkillStyle: 'shuriken_pierce', skillTrait: 'cc', kSkillName: '🛡️茶道結界・沸水定身陣', buildTurns: 4, cost: 1480, hp: 990, atk: 28, def: 44, move: 3, battleSpeed: 3.3, ultAmmo: 2, hair: '銀紫華麗長髮・金釵紫金振袖', desc: '神樂唯一重裝鐵壁，沸水結界大範圍定身控場' },
            { code: 'T4-3', tier: 4, name: '神代大弓傳承者', role: 'artillery', artKey1Mode: 'snipe_pierce', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離神代破城箭', buildTurns: 4, cost: 1600, hp: 470, atk: 57, def: 14, move: 2, battleSpeed: 3.4, ultAmmo: 2, artRange: [2, 5], hair: '櫻花飛舞金長髮', desc: '2~5格全場最遠破甲神弓，超視距瓦解重坦' },
            { code: 'T4-4', tier: 4, name: '移動文化祭宮殿', role: 'vehicle', uSkillStyle: 'shuriken_pierce', skillTrait: 'vehicle', kSkillName: '🚌神殿巡遊鐵甲衝撞', buildTurns: 3, cost: 3700, hp: 1920, atk: 35, def: 22, move: 6, battleSpeed: 4.0, maxCargo: 6, ultAmmo: 3, artRange: [2, 4], hair: '決戰要塞載具(移動6格/載6人)', desc: '6格文化祭宮殿旗艦，可載6人與重砲壓制' },
            { code: 'T4-5', tier: 4, name: '雅樂鎮魂古箏陰陽師', role: 'ranged', uSkillStyle: 'sonic_note', skillTrait: 'koto_bind', kSkillName: '🪕鎮魂古箏結界陣', buildTurns: 4, cost: 1520, hp: 620, atk: 34, def: 15, move: 3, battleSpeed: 3.9, ultAmmo: 2, hair: '星夜靛藍長髮・金釵八卦陰陽師狩衣', desc: '控場型遠攻：3鍵遠距離張開鎮魂結界定身敵軍1.8秒，4鍵廣域百鬼封印大樂章，完美掩護神樂脆皮前排！' },
          ]
        },
        mech: {
          name: '極限 Cosplay 研',
          shortName: 'Cos研',
          desc: '極限Cos研【T1~T4四階重坦線 × 反差女僕刺客 × 高破甲重砲】（T1-2/T2-1/T3-2/T4-2純高防重坦、T3-1破甲刺客、T2-3/T3-3/T4-3破甲砲兵）',
          atkBonus: 0,
          defBonus: 0,
          healBonus: 0,
          artilleryHitBonus: 0.04,
          colors: { hair: '#e879f9', outfit: '#6d28d9', accent: '#f472b6' },
          roster: [
            { code: 'T1-1', tier: 1, name: '漫研趕稿跑腿妹', role: 'scout', uSkillStyle: 'beam_shot', skillTrait: 'dash', kSkillName: '⚡截稿極限衝刺', buildTurns: 1, cost: 220, hp: 295, atk: 18, def: 8, move: 4, battleSpeed: 5.2, ultAmmo: 0, hair: '胸前雙長麻花辮', desc: '高速跑腿斥候，極限衝刺搶佔早期據點' },
            { code: 'T1-2', tier: 1, name: '貓耳長髮小女僕', role: 'cc', uSkillStyle: 'beam_shot', skillTrait: 'cc', kSkillName: '🛡️銀盤格擋・點心砸暈擊', buildTurns: 2, cost: 340, hp: 430, atk: 14, def: 20, move: 3, battleSpeed: 3.4, ultAmmo: 0, hair: '及腰黑長直髮', desc: 'T1早期重裝女僕坦，銀盤格擋與震暈控場' },
            { code: 'T1-3', tier: 1, name: '初階魔法少女妹', role: 'ranged', uSkillStyle: 'beam_shot', skillTrait: 'homing_low', kSkillName: '💖星光愛心三連導引彈', buildTurns: 1, cost: 250, hp: 290, atk: 17, def: 9, move: 3, battleSpeed: 4.1, ultAmmo: 0, hair: '薄荷水藍波浪長髮・白貝雷帽', desc: '中距魔導連射少女，星光三連導引彈追擊' },
            { code: 'T1-4', tier: 1, name: '痛車滑板遙控娘', role: 'scout', uSkillStyle: 'spread2', skillTrait: 'fan_barrage', kSkillName: '🛹滑板後躍・無人機三連射', buildTurns: 1, cost: 310, hp: 325, atk: 20, def: 8, move: 5, battleSpeed: 5.2, ultAmmo: 0, hair: '波浪粉長髮', desc: '高攻滑板斥候，後躍無人機三連射靈活游擊' },
            { code: 'T2-1', tier: 2, name: '紙箱機甲長髮娘', role: 'cc', uSkillStyle: 'beam_shot', skillTrait: 'cc', kSkillName: '🛡️窄距紙箱套頭砸暈', buildTurns: 2, cost: 580, hp: 590, atk: 18, def: 29, move: 3, battleSpeed: 3.3, ultAmmo: 1, hair: '頭盔下及腰長髮', desc: 'T2高防紙箱機甲坦，前線頂傷與套頭震暈' },
            { code: 'T2-2', tier: 2, name: '射擊電競長髮宅女', role: 'ranged', uSkillStyle: 'spread2', skillTrait: 'parabola_aoe', kSkillName: '💣電競高爆手雷拋物線AOE', buildTurns: 1, cost: 460, hp: 375, atk: 23, def: 12, move: 3, battleSpeed: 4.1, ultAmmo: 1, hair: '及腰栗色長捲髮', desc: '雙軌散射電競射手，高拋手雷轟炸後排脆皮' },
            { code: 'T2-3', tier: 2, name: '化學曼陀珠火箭娘', role: 'artillery', artKey1Mode: 'beam_burst', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離可樂噴發糊臉', buildTurns: 2, cost: 590, hp: 315, atk: 35, def: 9, move: 2, battleSpeed: 3.4, ultAmmo: 1, artRange: [2, 3], hair: '黑色高長馬尾', desc: '2~3格破甲火箭娘，雙軌電磁脈衝重創重坦' },
            { code: 'T2-4', tier: 2, name: '漫研痛車露營車', role: 'vehicle', uSkillStyle: 'beam_shot', skillTrait: 'vehicle', kSkillName: '🚌痛車氮氣衝刺', buildTurns: 2, cost: 1750, hp: 920, atk: 25, def: 10, move: 7, battleSpeed: 4.5, maxCargo: 2, ultAmmo: 3, artRange: [2, 2], hair: '高速載具(移動7格/載2人)', desc: '7格痛車露營車，可載2人並支援前線補給' },
            { code: 'T3-1', tier: 3, name: '特等戰鬥女僕長', role: 'assassin', uSkillStyle: 'beam_shot', skillTrait: 'multi_slash', kSkillName: '⚡女僕瞬步・銀刀三連穿心', buildTurns: 3, cost: 960, hp: 575, atk: 39, def: 9, move: 4, battleSpeed: 5.0, ultAmmo: 1, hair: '及膝古典黑長直', desc: '高破甲戰鬥女僕長，瞬步銀刀三連斬切碎重甲' },
            { code: 'T3-2', tier: 3, name: '哥德大提琴重裝手', role: 'cc', uSkillStyle: 'beam_shot', skillTrait: 'gravity_well', kSkillName: '🎻大提琴深淵重力音波井', buildTurns: 3, cost: 1020, hp: 760, atk: 23, def: 36, move: 3, battleSpeed: 3.3, ultAmmo: 1, hair: '銀白螺旋雙長捲髮', desc: '高防哥德重坦，展開深淵引力井聚怪並震暈' },
            { code: 'T3-3', tier: 3, name: '同人誌壓縮加農姬', role: 'artillery', artKey1Mode: 'beam_burst', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離萬頁磚頭轟臉', buildTurns: 3, cost: 1000, hp: 400, atk: 46, def: 12, move: 2, battleSpeed: 3.3, ultAmmo: 1, artRange: [2, 4], hair: '金色長雙馬尾', desc: '2~4格破甲加農砲，高火力遠程粉碎裝甲防線' },
            { code: 'T3-4', tier: 3, name: '行動模型改造工房車', role: 'vehicle', uSkillStyle: 'beam_shot', skillTrait: 'vehicle', kSkillName: '🚌工房裝甲車疾馳', buildTurns: 3, cost: 3100, hp: 1400, atk: 31, def: 13, move: 8, battleSpeed: 4.6, maxCargo: 4, ultAmmo: 3, artRange: [2, 3], hair: '超高速載具(移動8格/載4人)', desc: '8格改造工房車，可載4人並提供遠程砲火' },
            { code: 'T4-1', tier: 4, name: '滅世魔法少女總長', role: 'ace', uSkillStyle: 'beam_shot', skillTrait: 'starlight_breaker', kSkillName: '☄️星杖霸體・滅世重粒子裂地砲', buildTurns: 4, cost: 1600, hp: 840, atk: 42, def: 31, move: 4, battleSpeed: 4.5, ultAmmo: 2, hair: '金色及膝螺旋雙捲髮', desc: 'Cos研決戰皇牌，發射320px超寬重粒子光束' },
            { code: 'T4-2', tier: 4, name: 'VTuber 道具企劃總監', role: 'cc', uSkillStyle: 'beam_shot', skillTrait: 'cc', kSkillName: '🛡️全景補光盾・強光閃暈陣', buildTurns: 4, cost: 1520, hp: 1030, atk: 28, def: 46, move: 3, battleSpeed: 3.2, ultAmmo: 2, hair: '銀紫波浪長長髮', desc: '全遊戲最高防神坦，全景強光護盾大範圍震暈' },
            { code: 'T4-3', tier: 4, name: '特斯拉人工雷暴娘', role: 'artillery', artKey1Mode: 'beam_burst', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離超載雷暴糊臉', buildTurns: 4, cost: 1580, hp: 490, atk: 58, def: 15, move: 2, battleSpeed: 3.3, ultAmmo: 2, artRange: [2, 4], hair: '銀藍電弧長直髮', desc: '2~4格最高攻破甲雷暴砲，毀滅性貫穿重甲' },
            { code: 'T4-4', tier: 4, name: '終極痛車機動要塞', role: 'vehicle', uSkillStyle: 'beam_shot', skillTrait: 'vehicle', kSkillName: '🚌痛車要塞全開衝撞', buildTurns: 3, cost: 3900, hp: 2220, atk: 38, def: 24, move: 6, battleSpeed: 3.8, maxCargo: 6, ultAmmo: 3, artRange: [2, 4], hair: '決戰要塞載具(移動6格/載6人)', desc: '6格終極痛車要塞，超高血量、載6人與重砲轟擊' },
            { code: 'T4-5', tier: 4, name: '全裝甲浮游砲機娘', role: 'ranged', uSkillStyle: 'beam_shot', skillTrait: 'funnel_shield', kSkillName: '🛸光盾浮游砲齊射', buildTurns: 4, cost: 1620, hp: 880, atk: 36, def: 34, move: 2, battleSpeed: 3.3, ultAmmo: 2, hair: '賽博紫超長雙馬尾', desc: '高防血重裝遠攻：擁有準坦克級880HP與34DEF，硬吃刺客突進不倒，3鍵光盾霸體＋4枚浮游砲齊射壓制！' },
          ]
        },
        prefect: {
          name: '學生會・星耀演藝聯盟',
          shortName: '學生會',
          desc: '學生會星耀祭【皇家菁英王權 × T2西洋劍刺客 × T3/T4雙鐵壁 × 交響破甲巨砲】（T2-1破甲刺客、T3-1/T4-2純高防雙坦、T2~T4三代破甲重砲）',
          atkBonus: 0,
          defBonus: 0,
          healBonus: 0,
          artilleryHitBonus: 0.04,
          colors: { hair: '#c084fc', outfit: '#1e1b4b', accent: '#f43f5e' },
          roster: [
            { code: 'T1-1', tier: 1, name: '學生會傳令書記生', role: 'scout', uSkillStyle: 'sonic_note', skillTrait: 'dash', kSkillName: '⚡公文急送突進擊', buildTurns: 1, cost: 230, hp: 315, atk: 17, def: 8, move: 4, battleSpeed: 5.2, ultAmmo: 0, hair: '金色長單馬尾', desc: '高速傳令斥候，公文突進擊壓制敵方後排' },
            { code: 'T1-2', tier: 1, name: '輕音部雙槌鼓手妹', role: 'melee', uSkillStyle: 'sonic_note', skillTrait: 'aoe', kSkillName: '🌪️小軍鼓雙槌旋風連打', buildTurns: 1, cost: 250, hp: 395, atk: 18, def: 15, move: 3, battleSpeed: 4.2, ultAmmo: 0, hair: '黑色飄逸長直髮', desc: '均衡近戰鼓手，周身雙槌音波旋風解圍' },
            { code: 'T1-3', tier: 1, name: '合唱團天籟部長', role: 'ranged', uSkillStyle: 'sonic_note', skillTrait: 'parabola_aoe', kSkillName: '🎵高音詠嘆調・拋物線共鳴陣', buildTurns: 1, cost: 250, hp: 295, atk: 17, def: 9, move: 3, battleSpeed: 4.1, ultAmmo: 0, hair: '金色大波浪長髮', desc: '速成音波遠攻手，高音拋物線共鳴陣打擊脆皮' },
            { code: 'T1-4', tier: 1, name: '偶像應援啦啦隊長', role: 'scout', uSkillStyle: 'sonic_note', skillTrait: 'fan_barrage', kSkillName: '🌟星光後躍・彩球三連星', buildTurns: 1, cost: 310, hp: 345, atk: 18, def: 10, move: 5, battleSpeed: 5.1, ultAmmo: 0, hair: '活力粉長雙馬尾', desc: '精銳啦啦隊斥候，後躍彩球三連星靈巧風箏' },
            { code: 'T2-1', tier: 2, name: '寶塚西洋劍首席', role: 'assassin', uSkillStyle: 'sonic_note', skillTrait: 'shadow_assault', kSkillName: '🤺薔薇華爾滋・瞬步三連刺', buildTurns: 2, cost: 560, hp: 455, atk: 29, def: 7, move: 4, battleSpeed: 4.9, ultAmmo: 1, hair: '瀟灑及腰黑長髮', desc: 'T2破甲西洋劍刺客，瞬步三連刺克制早期重坦' },
            { code: 'T2-2', tier: 2, name: '風紀執行委員射手', role: 'ranged', uSkillStyle: 'spread2', skillTrait: 'homing_low', kSkillName: '⚖️風紀懲戒三連追蹤彈', buildTurns: 1, cost: 460, hp: 380, atk: 23, def: 12, move: 3, battleSpeed: 4.2, ultAmmo: 1, hair: '黑色長大衣單馬尾', desc: '風紀散射射手，三連追蹤懲戒彈穩定削血' },
            { code: 'T2-3', tier: 2, name: '管樂巨大低音號手', role: 'artillery', artKey1Mode: 'drum_shock', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離重低音轟臉', buildTurns: 2, cost: 590, hp: 320, atk: 34, def: 9, move: 2, battleSpeed: 3.4, ultAmmo: 1, artRange: [2, 3], hair: '及腰栗色長捲髮', desc: '2~3格破甲低音號砲兵，重低音震波與遠程轟炸' },
            { code: 'T2-4', tier: 2, name: '巡迴演出道具箱車', role: 'vehicle', uSkillStyle: 'sonic_note', skillTrait: 'vehicle', kSkillName: '🚌道具車急行衝撞', buildTurns: 2, cost: 1700, hp: 860, atk: 24, def: 9, move: 7, battleSpeed: 4.6, maxCargo: 2, ultAmmo: 3, artRange: [2, 2], hair: '高速載具(移動7格/載2人)', desc: '7格道具箱車，可載2人與前線急救補給' },
            { code: 'T3-1', tier: 3, name: '風紀委員會紀律部長', role: 'cc', uSkillStyle: 'sonic_note', skillTrait: 'cc', kSkillName: '🛡️戒律鐵壁・斷罪劍鍔震暈', buildTurns: 3, cost: 980, hp: 750, atk: 23, def: 36, move: 3, battleSpeed: 3.4, ultAmmo: 1, hair: '冰藍銀白及腰長直髮・白金騎士披風', desc: '風紀鐵壁重坦，高防頂傷與斷罪劍鍔震暈' },
            { code: 'T3-2', tier: 3, name: '輕音部搖滾吉他手', role: 'ace', uSkillStyle: 'sonic_note', skillTrait: 'sonic_chord', kSkillName: '🎸失真搖滾・三方向爆音穿透波', buildTurns: 3, cost: 950, hp: 635, atk: 31, def: 24, move: 3, battleSpeed: 4.5, ultAmmo: 1, hair: '銀灰大波浪長長髮', desc: '搖滾高階皇牌，刷弦震退並發射三向穿透音刃' },
            { code: 'T3-3', tier: 3, name: '定音鼓雙槌加農姬', role: 'artillery', artKey1Mode: 'drum_shock', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離雙槌齊擂轟臉', buildTurns: 3, cost: 960, hp: 395, atk: 45, def: 11, move: 2, battleSpeed: 3.4, ultAmmo: 1, artRange: [2, 4], hair: '黑色高長馬尾', desc: '2~4格破甲定音鼓重砲，遠距粉碎敵方重甲' },
            { code: 'T3-4', tier: 3, name: '巡迴演唱會舞台車', role: 'vehicle', uSkillStyle: 'sonic_note', skillTrait: 'vehicle', kSkillName: '🚌舞台裝甲巴全速推進', buildTurns: 3, cost: 2950, hp: 1320, atk: 30, def: 12, move: 8, battleSpeed: 4.7, maxCargo: 4, ultAmmo: 3, artRange: [2, 3], hair: '超高速載具(移動8格/載4人)', desc: '8格演唱會舞台車，可載4人與遠程砲擊支援' },
            { code: 'T4-1', tier: 4, name: '首席學生會長', role: 'ace', uSkillStyle: 'sonic_note', skillTrait: 'royal_decree', kSkillName: '👑王權霸體・秩序斷罪十字裁決', buildTurns: 4, cost: 1580, hp: 855, atk: 41, def: 32, move: 4, battleSpeed: 4.6, ultAmmo: 2, hair: '黑絲及膝黑長直', desc: '學生會決戰統帥，突進斷罪斬結合十字雷光裁決' },
            { code: 'T4-2', tier: 4, name: '演劇部總導演', role: 'cc', uSkillStyle: 'sonic_note', skillTrait: 'cc', kSkillName: '🛡️舞台聚光盾・擴音筒喝止震暈', buildTurns: 4, cost: 1480, hp: 970, atk: 27, def: 46, move: 3, battleSpeed: 3.3, ultAmmo: 2, hair: '酒紅大波浪長捲髮', desc: '皇家前線重坦，聚光護盾與擴音喝止大範圍震暈' },
            { code: 'T4-3', tier: 4, name: '管樂團總譜指揮大師', role: 'artillery', artKey1Mode: 'symphony_wave', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離交響齊奏轟臉', buildTurns: 4, cost: 1560, hp: 480, atk: 56, def: 14, move: 2, battleSpeed: 3.4, ultAmmo: 2, artRange: [2, 4], hair: '深紫及腰長捲髮', desc: '2~4格交響破甲巨砲，三連穿甲音符瓦解要塞' },
            { code: 'T4-4', tier: 4, name: '皇家移動歌劇院', role: 'vehicle', uSkillStyle: 'sonic_note', skillTrait: 'vehicle', kSkillName: '🚌歌劇院要塞全速碾壓', buildTurns: 3, cost: 3800, hp: 2160, atk: 37, def: 23, move: 6, battleSpeed: 3.9, maxCargo: 6, ultAmmo: 3, artRange: [2, 4], hair: '決戰要塞載具(移動6格/載6人)', desc: '6格皇家移動歌劇院，超高血量、載6人與要塞砲' },
            { code: 'T4-5', tier: 4, name: '學園新聞部・閃光暗影特派員', role: 'assassin', uSkillStyle: 'spread2', skillTrait: 'flash_ambush', kSkillName: '📸極速瞬影・騰空三連斬', buildTurns: 4, cost: 1560, hp: 660, atk: 50, def: 11, move: 5, battleSpeed: 5.5, ultAmmo: 2, hair: '銀金飄逸長髮・夏季水手服安全褲', desc: '全遊戲唯一T4高機動破甲刺客(移動5格・50%破甲)：瞬步繞背三連飛踢處決，高速切殺後排砲兵與重裝目標！' },
          ]
        }
      };

      // =========================================================================
      // PART A: 六角戰略大地圖系統 (V3.0: 14×8 大型棋盤、點擊單位浮動指令選單、基地守城戰與強制待機卸載)
      // =========================================================================
      const hexCanvas = document.getElementById('hexMapCanvas');
      const hexCtx = hexCanvas.getContext('2d');
      const HEX_W = 1360;
      const HEX_H = 780;
      hexCanvas.width = HEX_W;
      hexCanvas.height = HEX_H;

      const HEX_RADIUS = 36;
      const WORLD_MAP_W = 1480;
      const WORLD_MAP_H = 860;

      // 【V2.4 擴建】24×12 巨型戰略棋盤縮放與無縫平移系統（全景 0.90x / 戰術 1.30x / 特寫 1.75x）
      const HexCamera = {
        zoomStage: 0, // 預設以全景視野俯瞰 24×12 巨型戰場，也可隨時放大至 1.3x / 1.75x 或拖曳平移
        zoomLevels: [0.90, 1.75, 2.50],
        customScale: null,
        camX: WORLD_MAP_W * 0.5,
        camY: WORLD_MAP_H * 0.5,
        edgeVx: 0,
        edgeVy: 0,
        isDragging: false,
        dragMoved: false,
        dragStartX: 0,
        dragStartY: 0,
        camStartX: 0,
        camStartY: 0,
        get scale() { return this.customScale !== null ? this.customScale : (this.zoomLevels[this.zoomStage] || 0.90); },
        set scale(v) {
          if (v === null || v === undefined || Number.isNaN(Number(v))) {
            this.customScale = null;
          } else {
            this.customScale = Math.max(0.85, Math.min(2.60, Number(v)));
          }
        },
        clamp() {
          const s = this.scale;
          const halfW = (HEX_W * 0.5) / s;
          const halfH = (HEX_H * 0.5) / s;
          const minX = Math.min(WORLD_MAP_W * 0.5, halfW - 60);
          const maxX = Math.max(WORLD_MAP_W * 0.5, WORLD_MAP_W - halfW + 60);
          const minY = Math.min(WORLD_MAP_H * 0.5, halfH - 50);
          const maxY = Math.max(WORLD_MAP_H * 0.5, WORLD_MAP_H - halfH + 50);
          this.camX = Math.max(minX, Math.min(maxX, this.camX));
          this.camY = Math.max(minY, Math.min(maxY, this.camY));
        },
        screenToWorld(canvasX, canvasY) {
          const s = this.scale;
          return {
            wx: (canvasX - HEX_W * 0.5) / s + this.camX,
            wy: (canvasY - HEX_H * 0.5) / s + this.camY
          };
        },
        worldToScreen(wx, wy) {
          const s = this.scale;
          return {
            cx: (wx - this.camX) * s + HEX_W * 0.5,
            cy: (wy - this.camY) * s + HEX_H * 0.5
          };
        },
        focusOnHex(col, row) {
          const pt = hexToPixel(col, row);
          this.camX = pt.x;
          this.camY = pt.y;
          this.clamp();
        }
      };
      const COLS = 24;
      const ROWS = 12;
      const ALLY_BASE_POS = { col: 1, row: 5 };
      const ENEMY_BASE_POS = { col: 22, row: 5 };

      function offsetToCube(col, row) {
        const x = col;
        const z = row - ((col - (col & 1)) >> 1);
        const y = -x - z;
        return { x, y, z };
      }

      function hexDistance(a, b) {
        const ca = offsetToCube(a.col, a.row);
        const cb = offsetToCube(b.col, b.row);
        return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
      }

      function hexToPixel(col, row) {
        const x = 66 + col * (HEX_RADIUS * 1.54);
        const y = 62 + row * (HEX_RADIUS * 1.72) + (col & 1 ? HEX_RADIUS * 0.86 : 0);
        return { x, y };
      }

      function getNeighbors(col, row) {
        const res = [];
        for (let c = 0; c < COLS; c++) {
          for (let r = 0; r < ROWS; r++) {
            if (hexDistance({ col, row }, { col: c, row: r }) === 1) {
              res.push({ col: c, row: r });
            }
          }
        }
        return res;
      }

      const TERRAIN_DEF_PCT = {
        ground: 0.00,
        sakura: 0.10,
        facility: 0.15,
        academy_bldg: 0.20,
        shrine_hill: 0.25,
        sub_base: 0.30,
        ally_base: 0.35,
        enemy_base: 0.35
      };

      function getTileTerrainDefPct(tile) {
        if (!tile) return 0;
        return TERRAIN_DEF_PCT[tile.type] || 0;
      }

      const HexWorld = {
        gameMode: 'story',     // 'free' | 'story'
        storyChapter: 1,
        turn: 1,
        faction: 'sports',
        enemyFaction: 'prefect',
        gold: 1500,
        enemyGold: 1500,
        techTier: 2,
        enemyTechTier: 2,
        maxPop: 30,
        maxHangar: 7,          // 基地機庫最大容量上限 7 員（本身+周圍6格）
        fastBuildMode: false,
        autoSaveEnabled: true,
        catalogFilterTier: 0,
        buildQueue: [],        // 生產佇列 (上限 3 隻)
        hangar: [],            // 我方主基地機庫待命/修理單位 (上限 7 隻，基地被攻時強制出擊！)
        enemyHangar: [],       // 敵方主基地機庫待命/修理單位 (敵基地被攻時強制出擊協防！)
        deployingUnitIdx: -1,  // 從基地機庫出陣的索引
        unloadingPassengerUid: null, // 【V2.4 新增】目前選擇要卸載的特定乘客 UID
        commandMode: null,     // null | 'menu' | 'move' | 'attack' | 'artillery' | 'unload'
        tiles: [],
        units: [],
        selectedCol: 3,
        selectedRow: 3,
        selectedUnit: null,
        pendingEngagement: null,
        artilleryShells: [],
        floatEffects: []
      };

      let nextHexUnitUid = 100;

      function getTotalAllyPop() {
        let count = HexWorld.buildQueue.length + HexWorld.hangar.length;
        HexWorld.units.forEach(u => {
          if (u.team === 'ally') {
            count += 1;
            if (u.cargo && u.cargo.length > 0) count += u.cargo.length;
          }
        });
        return count;
      }

      function addHexLog(msg, colorClass = 'text-slate-300') {
        const box = document.getElementById('hexBattleLog');
        if (!box) return;
        const div = document.createElement('div');
        div.className = colorClass;
        div.textContent = `[T${HexWorld.turn}] ${msg}`;
        box.prepend(div);
        while (box.children.length > 120) box.lastElementChild.remove();
      }

      function getUnitSpec(factionKey, code) {
        const fac = FACTIONS[factionKey] || FACTIONS.sports;
        return fac.roster.find(r => r.code === code) || fac.roster[0];
      }

      const INFANTRY_SURNAMES = [
        '櫻井', '白石', '九條', '星野', '天羽', '神崎', '月讀', '風間',
        '早乙女', '朝比奈', '霧島', '藤原', '西園寺', '五十嵐', '椎名', '二階堂',
        '黑川', '雪村', '南雲', '橘', '桐生', '久遠', '星宮', '天野',
        '白銀', '黑崎', '神宮寺', '四宮', '東雲', '鷹司', '一條', '六道',
        '七瀬', '八神', '十文字', '百地', '千歳', '萬里小路', '花園', '綾小路',
        '御坂', '白井', '佐天', '初春', '食蜂', '上條', '一方', '結城',
        '朝田', '桐谷', '紺野', '深雪', '司波', '千葉', '七草', '渡邊',
        '高坂', '南', '園田', '絢瀬', '東條', '星空', '西木野', '小泉',
        '矢澤', '高海', '櫻內', '松浦', '黑澤', '國木田', '津島', '小原',
        '湊', '冰川', '白金', '宇田川', '丸山', '弦卷', '瀨田', '北澤',
        '奧澤', '美竹', '青葉', '羽澤', '鳳', '大和', '若宮', '市谷',
        '山吹', '牛込', '戶山', '倉田', '珠手', '朝日', '神樂', '入間'
      ];
      const INFANTRY_GIVEN_NAMES = [
        '凜', '遙', '綾音', '美咲', '千夏', '詩織', '楓', '撫子',
        '奏', '愛麗絲', '琉璃', '花火', '琴音', '真白', '椿', '星奈',
        '結衣', '紗霧', '千鶴', '玲奈', '響', '澪', '夕梨', '咲夜',
        '雪乃', '由比濱', '一色', '輝夜', '千花', '早坂', '伊井野', '紫苑',
        '明日香', '零', '真理', '美里', '圓香', '焰', '沙耶香', '杏子',
        '渚', '奈葉', '菲特', '疾風', '昴', '蒂安娜', '薇薇歐', '艾茵哈特',
        '美琴', '黑子', '淚子', '飾利', '操祈', '亞絲娜', '詩乃', '莉法',
        '優紀', '緹娜', '洛琪希', '艾莉絲', '希露菲', '芙莉蓮', '費倫', '修塔爾克',
        '千束', '瀧奈', '胡桃', '瑞希', '波奇', '虹夏', '涼', '郁代',
        '祥子', '睦', '初華', '海鈴', '喵夢', '燈', '愛音', '樂奈',
        '爽世', '立希', '友希那', '紗夜', '莉莎', '亞子', '燐子', '香澄',
        '有咲', '里美', '多惠', '沙綾', '蘭', '摩卡', '緋瑪麗', '巴'
      ];
      let usedPersonalNames = new Set();

      function generateRandomStudentName() {
        for (let attempt = 0; attempt < 80; attempt++) {
          const s = INFANTRY_SURNAMES[Math.floor(Math.random() * INFANTRY_SURNAMES.length)];
          const g = INFANTRY_GIVEN_NAMES[Math.floor(Math.random() * INFANTRY_GIVEN_NAMES.length)];
          const full = `${s}${g}`;
          if (!usedPersonalNames.has(full)) {
            usedPersonalNames.add(full);
            return full;
          }
        }
        const s = INFANTRY_SURNAMES[Math.floor(Math.random() * INFANTRY_SURNAMES.length)];
        const g = INFANTRY_GIVEN_NAMES[Math.floor(Math.random() * INFANTRY_GIVEN_NAMES.length)];
        return `${s}${g}`;
      }

      function getFactionShortTag(factionKey) {
        const map = { sports: '豪體會', shrine: '神樂組', mech: 'Cos研', prefect: '學生會' };
        return map[factionKey] || (FACTIONS[factionKey] ? FACTIONS[factionKey].shortName || FACTIONS[factionKey].name : '學園');
      }

      function getTileOwnerFactionBadge(tile) {
        if (!tile) return { shortTag: '⚪中立', fullText: '⚪ 中立未佔領', badgeFill: 'rgba(30, 41, 59, 0.92)', badgeStroke: '#94a3b8', textColor: '#e2e8f0' };
        if (tile.owner === 'ally') {
          const sName = getFactionShortTag(HexWorld.faction);
          const fName = FACTIONS[HexWorld.faction] ? FACTIONS[HexWorld.faction].name : sName;
          return {
            shortTag: `🔵我方[${sName}]`,
            fullText: `🔵 我方【${fName}】控制`,
            badgeFill: 'rgba(12, 74, 110, 0.94)',
            badgeStroke: '#38bdf8',
            textColor: '#7dd3fc'
          };
        }
        if (tile.owner === 'enemy') {
          const sName = getFactionShortTag(HexWorld.enemyFaction);
          const fName = FACTIONS[HexWorld.enemyFaction] ? FACTIONS[HexWorld.enemyFaction].name : sName;
          return {
            shortTag: `🔴敵方[${sName}]`,
            fullText: `🔴 敵方【${fName}】控制`,
            badgeFill: 'rgba(127, 29, 29, 0.94)',
            badgeStroke: '#fb7185',
            textColor: '#fda4af'
          };
        }
        return {
          shortTag: '⚪中立未佔領',
          fullText: '⚪ 中立未佔領據點',
          badgeFill: 'rgba(30, 41, 59, 0.92)',
          badgeStroke: '#94a3b8',
          textColor: '#e2e8f0'
        };
      }


      // =====================================================================
      // 【V3.0 核心新增】四大陣營英雄故事模式 (4 Factions × 3 Stages + 4名1.2倍英雄跨關等級繼承)
      // =====================================================================
      const HERO_CAMPAIGN_ROUTES = {
        sports: {
          name: '體育聯校・豪體會',
          enemies: ['shrine', 'mech', 'prefect'],
          stageTitles: [
            '第一關：櫻花參道百人前哨戰（豪體會 40 員 vs 神樂組 60 員・固定編制禁生產）',
            '第二關：秋葉原重裝防線突破戰（豪體會 vs 極限Cos研・開放生產鎖T3）',
            '最終關：星耀音樂廳王座決戰（豪體會 vs 學生會四天王・全面解鎖T4）'
          ],
          heroes: [
            { heroId: 'sports_H1', heroName: '神代凜', title: '豪體會女帝總長', role: 'ace', baseCodeByStage: { 1: 'T2-1', 2: 'T3-1', 3: 'T4-1' }, spriteCode: 'T4-1', uSkillStyle: 'rapid_ball', skillTrait: 'charge', kSkillName: '🔥霸王金身蓄力・天崩拳', move: 4, battleSpeed: 4.7 },
            { heroId: 'sports_H2', heroName: '向日葵', title: '足球部王牌隊長', role: 'assassin', baseCodeByStage: { 1: 'T2-3', 2: 'T3-2', 3: 'T3-2' }, spriteCode: 'T3-2', uSkillStyle: 'rapid_ball', skillTrait: 'multi_slash', kSkillName: '⚡閃電盤帶・倒掛三連斬', move: 4, battleSpeed: 5.1 },
            { heroId: 'sports_H3', heroName: '黑鐵剛', title: '排球攔網鐵壁手', role: 'cc', baseCodeByStage: { 1: 'T2-1', 2: 'T2-1', 3: 'T4-2' }, spriteCode: 'T2-1', uSkillStyle: 'rapid_ball', skillTrait: 'cc', kSkillName: '🛡️窄距鐵壁攔網震暈', move: 3, battleSpeed: 3.5 },
            { heroId: 'sports_H4', heroName: '早乙女光', title: '傳說速球王牌', role: 'artillery', baseCodeByStage: { 1: 'T3-3', 2: 'T3-3', 3: 'T4-3' }, spriteCode: 'T4-3', artKey1Mode: 'rapid_volley', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離雷光速球糊臉', move: 2, battleSpeed: 3.6, artRangeByStage: { 1: [2, 3], 2: [2, 4], 3: [2, 4] } }
          ]
        },
        shrine: {
          name: '傳統和風・神樂組',
          enemies: ['sports', 'mech', 'prefect'],
          stageTitles: [
            '第一關：運動場百人前哨遭遇戰（神樂組 40 員 vs 豪體會 60 員・固定編制禁生產）',
            '第二關：魔導實驗工房攻防戰（神樂組 vs 極限Cos研・開放生產鎖T3）',
            '最終關：星耀大禮堂神代決戰（神樂組 vs 學生會四天王・全面解鎖T4）'
          ],
          heroes: [
            { heroId: 'shrine_H1', heroName: '白神玉藻', title: '神樂九尾總長', role: 'ace', baseCodeByStage: { 1: 'T2-1', 2: 'T3-2', 3: 'T4-1' }, spriteCode: 'T4-1', uSkillStyle: 'shuriken_pierce', skillTrait: 'fox_flare', kSkillName: '🦊九尾紅蓮・五連狐火結界', move: 4, battleSpeed: 4.7 },
            { heroId: 'shrine_H2', heroName: '不知火舞音', title: '暗部影踏上忍', role: 'assassin', baseCodeByStage: { 1: 'T1-4', 2: 'T3-1', 3: 'T3-1' }, spriteCode: 'T3-1', uSkillStyle: 'shuriken_pierce', skillTrait: 'shadow_assault', kSkillName: '🥷縮地瞬步・背刺苦無連斬', move: 4, battleSpeed: 5.2 },
            { heroId: 'shrine_H3', heroName: '柳生十兵衛子', title: '劍道部竹刀先鋒', role: 'cc', baseCodeByStage: { 1: 'T2-1', 2: 'T3-2', 3: 'T4-2' }, spriteCode: 'T2-1', uSkillStyle: 'shuriken_pierce', skillTrait: 'cc', kSkillName: '🛡️茶道結界・沸水定身陣', move: 3, battleSpeed: 3.6 },
            { heroId: 'shrine_H4', heroName: '那須與一華', title: '神代大弓傳承者', role: 'artillery', baseCodeByStage: { 1: 'T2-3', 2: 'T3-3', 3: 'T4-3' }, spriteCode: 'T4-3', artKey1Mode: 'snipe_pierce', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離神代破城箭', move: 2, battleSpeed: 3.5, artRangeByStage: { 1: [2, 3], 2: [2, 4], 3: [2, 5] } }
          ]
        },
        mech: {
          name: '極限 Cosplay 研',
          enemies: ['shrine', 'sports', 'prefect'],
          stageTitles: [
            '第一關：舊校舍百人遭遇戰（極限Cos研 40 員 vs 神樂組 60 員・固定編制禁生產）',
            '第二關：中央體育館裝甲突破戰（極限Cos研 vs 豪體會・開放生產鎖T3）',
            '最終關：星耀歌劇院魔導決戰（極限Cos研 vs 學生會四天王・全面解鎖T4）'
          ],
          heroes: [
            { heroId: 'mech_H1', heroName: '星野綺羅', title: '滅世魔法少女總長', role: 'ace', baseCodeByStage: { 1: 'T2-1', 2: 'T3-2', 3: 'T4-1' }, spriteCode: 'T4-1', uSkillStyle: 'beam_shot', skillTrait: 'starlight_breaker', kSkillName: '☄️星杖霸體・滅世重粒子裂地砲', move: 4, battleSpeed: 4.6 },
            { heroId: 'mech_H2', heroName: '十六夜銀', title: '特等戰鬥女僕長', role: 'assassin', baseCodeByStage: { 1: 'T1-4', 2: 'T3-1', 3: 'T3-1' }, spriteCode: 'T3-1', uSkillStyle: 'beam_shot', skillTrait: 'multi_slash', kSkillName: '⚡女僕瞬步・銀刀三連穿心', move: 4, battleSpeed: 5.1 },
            { heroId: 'mech_H3', heroName: '夜月愛麗絲', title: '哥德大提琴重裝手', role: 'cc', baseCodeByStage: { 1: 'T2-1', 2: 'T3-2', 3: 'T4-2' }, spriteCode: 'T3-2', uSkillStyle: 'beam_shot', skillTrait: 'gravity_well', kSkillName: '🎻大提琴深淵重力音波井', move: 3, battleSpeed: 3.4 },
            { heroId: 'mech_H4', heroName: '愛迪生美琴', title: '特斯拉人工雷暴娘', role: 'artillery', baseCodeByStage: { 1: 'T2-3', 2: 'T3-3', 3: 'T4-3' }, spriteCode: 'T4-3', artKey1Mode: 'beam_burst', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離超載雷暴糊臉', move: 2, battleSpeed: 3.4, artRangeByStage: { 1: [2, 3], 2: [2, 4], 3: [2, 4] } }
          ]
        },
        prefect: {
          name: '學生會・星耀演藝聯盟',
          enemies: ['sports', 'shrine', 'mech'],
          stageTitles: [
            '第一關：學園大道百人戒嚴戰（學生會 40 員 vs 豪體會 60 員・固定編制禁生產）',
            '第二關：櫻花神社破魔包圍網（學生會 vs 神樂組・開放生產鎖T3）',
            '最終關：魔導實驗區王權總決戰（學生會 vs 極限Cos研四天王・全面解鎖T4）'
          ],
          heroes: [
            { heroId: 'prefect_H1', heroName: '黑崎咲', title: '首席學生會長', role: 'ace', baseCodeByStage: { 1: 'T2-2', 2: 'T3-2', 3: 'T4-1' }, spriteCode: 'T4-1', uSkillStyle: 'sonic_note', skillTrait: 'royal_decree', kSkillName: '👑王權霸體・秩序斷罪十字裁決', move: 4, battleSpeed: 4.7 },
            { heroId: 'prefect_H2', heroName: '天海薔薇', title: '寶塚西洋劍首席', role: 'assassin', baseCodeByStage: { 1: 'T2-1', 2: 'T2-1', 3: 'T4-5' }, spriteCode: 'T2-1', uSkillStyle: 'sonic_note', skillTrait: 'shadow_assault', kSkillName: '🤺薔薇華爾滋・瞬步三連刺', move: 4, battleSpeed: 5.1 },
            { heroId: 'prefect_H3', heroName: '鬼龍院冷', title: '風紀委員會紀律部長', role: 'cc', baseCodeByStage: { 1: 'T3-1', 2: 'T3-1', 3: 'T4-2' }, spriteCode: 'T3-1', uSkillStyle: 'sonic_note', skillTrait: 'cc', kSkillName: '🛡️戒律鐵壁・斷罪劍鍔震暈', move: 3, battleSpeed: 3.5 },
            { heroId: 'prefect_H4', heroName: '貝多芬麗音', title: '管樂團總譜指揮大師', role: 'artillery', baseCodeByStage: { 1: 'T2-3', 2: 'T3-3', 3: 'T4-3' }, spriteCode: 'T4-3', artKey1Mode: 'symphony_wave', uSkillStyle: 'artillery_heavy', skillTrait: 'pointblank', kSkillName: '💥零距離交響齊奏轟臉', move: 2, battleSpeed: 3.5, artRangeByStage: { 1: [2, 3], 2: [2, 4], 3: [2, 4] } }
          ]
        }
      };

      // 依關卡階級計算英雄 1.2 倍能力基準 (Stage 1 = 1.2x T2, Stage 2 = 1.2x T3, Stage 3 = 1.2x T4)
      function getHeroBaseStatsForStage(role, stageNum, scaleMult = 1.2) {
        const tierBench = {
          1: {
            ace: { hp: 480, atk: 26, def: 19 },
            assassin: { hp: 410, atk: 29, def: 8 },
            cc: { hp: 580, atk: 19, def: 28 },
            artillery: { hp: 320, atk: 35, def: 9 }
          },
          2: {
            ace: { hp: 650, atk: 32, def: 25 },
            assassin: { hp: 520, atk: 39, def: 9 },
            cc: { hp: 760, atk: 23, def: 36 },
            artillery: { hp: 400, atk: 45, def: 11 }
          },
          3: {
            ace: { hp: 850, atk: 41, def: 31 },
            assassin: { hp: 640, atk: 47, def: 11 },
            cc: { hp: 1000, atk: 28, def: 45 },
            artillery: { hp: 485, atk: 57, def: 14 }
          }
        };
        const st = Math.max(1, Math.min(3, stageNum || 1));
        const b = (tierBench[st] && tierBench[st][role]) || tierBench[st].ace;
        return {
          hp: Math.round(b.hp * scaleMult),
          atk: Math.round(b.atk * scaleMult),
          def: Math.round(b.def * scaleMult)
        };
      }

      function createHeroHexUnit(factionKey, heroDef, stageNum, col, row, team = 'ally', savedState = null, scaleMult = 1.2) {
        const fac = FACTIONS[factionKey] || FACTIONS.sports;
        const baseStats = getHeroBaseStatsForStage(heroDef.role, stageNum, scaleMult);
        const lv = savedState ? (savedState.level || 1) : (team === 'enemy' ? 4 : 1);
        const exp = savedState ? (savedState.exp || 0) : 0;
        const bHp = savedState ? (savedState.bonusHp || 0) : (team === 'enemy' ? 60 : 0);
        const bAtk = savedState ? (savedState.bonusAtk || 0) : (team === 'enemy' ? 4 : 0);
        const bDef = savedState ? (savedState.bonusDef || 0) : (team === 'enemy' ? 4 : 0);
        const isArt = heroDef.role === 'artillery';
        const artR = (heroDef.artRangeByStage && heroDef.artRangeByStage[stageNum]) || (isArt ? [2, 3] : [0, 0]);
        const tierNum = stageNum === 1 ? 2 : (stageNum === 2 ? 3 : 4);
        const ultShots = 2;
        const spKey = getUnitSpriteKey({ factionKey, code: heroDef.spriteCode, role: heroDef.role });

        return {
          uid: nextHexUnitUid++,
          isHero: true,
          heroId: heroDef.heroId,
          factionKey,
          tier: tierNum,
          level: lv,
          exp,
          bonusHp: bHp,
          bonusAtk: bAtk,
          bonusDef: bDef,
          code: `★H${heroDef.heroId.slice(-1)}`,
          spriteKey: spKey,
          personalName: heroDef.heroName,
          name: `👑[英雄] ${heroDef.title}・${heroDef.heroName}`,
          rawName: `${heroDef.title}・${heroDef.heroName}`,
          className: heroDef.title,
          club: fac.name,
          role: heroDef.role,
          artKey1Mode: heroDef.artKey1Mode || null,
          uSkillStyle: heroDef.uSkillStyle || 'rapid_ball',
          skillTrait: heroDef.skillTrait || 'charge',
          kSkillName: heroDef.kSkillName || '英雄專屬戰技',
          hairDesc: '★社團傳奇英雄（能力1.2倍・等級跨關繼承）',
          skillDesc: `【社團英雄】同階 1.2 倍高能力統帥，等級與成長跨關卡永久繼承（陣亡時保留等級於下一關回歸）`,
          buildTurns: 2,
          team,
          col,
          row,
          hp: baseStats.hp + bHp,
          maxHp: baseStats.hp + bHp,
          atk: baseStats.atk + bAtk,
          def: baseStats.def + bDef,
          moveRange: heroDef.move || 4,
          battleSpeed: heroDef.battleSpeed || 4.6,
          moved: false,
          acted: false,
          spawnLock: false,
          isVehicle: false,
          maxCargo: 0,
          cargo: [],
          canArtillery: isArt,
          artilleryRange: artR,
          mapShells: isArt ? 10 : 0,
          maxMapShells: isArt ? 10 : 0,
          ammo: ultShots,
          maxAmmo: ultShots,
          cost: 900,
          hairColor: fac.colors.hair,
          outfitColor: fac.colors.outfit,
          accentColor: fac.colors.accent,
          weaponType: isArt ? 'talisman' : 'bat',
          isGiantTank: false
        };
      }

      function syncHeroProgressToCampaign(u) {
        if (!u || !u.isHero || !u.heroId || u.team !== 'ally') return;
        if (!HexWorld.heroCampaign) {
          HexWorld.heroCampaign = { routeFaction: HexWorld.faction, stage: 1, heroes: {} };
        }
        if (!HexWorld.heroCampaign.heroes) HexWorld.heroCampaign.heroes = {};
        HexWorld.heroCampaign.heroes[u.heroId] = {
          heroId: u.heroId,
          name: u.name,
          level: u.level || 1,
          exp: u.exp || 0,
          bonusHp: u.bonusHp || 0,
          bonusAtk: u.bonusAtk || 0,
          bonusDef: u.bonusDef || 0,
          survivedLastStage: u.hp > 0
        };
      }

      function createHexUnitFromSpec(factionKey, spec, col, row, team = 'ally') {
        const fac = FACTIONS[factionKey] || FACTIONS.sports;
        const isVeh = spec.role === 'vehicle';
        const isArt = spec.role === 'artillery' || (isVeh && spec.artRange);
        const ultShots = spec.ultAmmo !== undefined ? spec.ultAmmo : (spec.role === 'vehicle' ? 3 : (spec.tier >= 4 ? 2 : (spec.tier >= 2 ? 1 : 0)));
        const defaultCargoCap = isVeh ? (spec.tier === 2 ? 2 : (spec.tier === 3 ? 4 : 6)) : 0;
        const personalName = isVeh ? null : generateRandomStudentName();
        const displayName = isVeh
          ? `[${spec.code}] ${spec.name}`
          : `[${spec.code}] ${spec.name}・${personalName}`;

        return {
          uid: nextHexUnitUid++,
          factionKey,
          tier: spec.tier,
          level: 1,
          exp: 0,
          bonusHp: 0,
          bonusAtk: 0,
          bonusDef: 0,
          code: spec.code,
          personalName,
          name: displayName,
          rawName: personalName ? `${spec.name}・${personalName}` : spec.name,
          className: spec.name,
          club: fac.name,
          role: spec.role,
          artKey1Mode: spec.artKey1Mode || null,
          uSkillStyle: spec.uSkillStyle || 'single',
          skillTrait: spec.skillTrait || (isVeh ? 'vehicle' : (spec.role === 'artillery' ? 'pointblank' : (spec.role === 'cc' ? 'cc' : 'charge'))),
          kSkillName: spec.kSkillName || '強格鬥特技',
          hairDesc: spec.hair,
          skillDesc: spec.desc,
          buildTurns: spec.buildTurns || 1,
          team,
          col,
          row,
          hp: spec.hp,
          maxHp: spec.hp,
          atk: spec.atk,
          def: spec.def,
          moveRange: spec.move,
          battleSpeed: spec.battleSpeed || (spec.role === 'scout' ? 5.0 : (spec.role === 'cc' ? 3.4 : (spec.role === 'artillery' ? 3.6 : 4.2))),
          moved: false,
          acted: false,
          spawnLock: false,
          isVehicle: isVeh,
          maxCargo: Math.min(6, spec.maxCargo || defaultCargoCap),
          cargo: [],
          canArtillery: !!isArt,
          artilleryRange: spec.artRange || [0, 0],
          mapShells: isArt ? (spec.tier >= 4 ? 12 : (spec.tier === 3 ? 10 : 8)) : 0,
          maxMapShells: isArt ? (spec.tier >= 4 ? 12 : (spec.tier === 3 ? 10 : 8)) : 0,
          ammo: ultShots,
          maxAmmo: ultShots,
          cost: spec.cost,
          hairColor: fac.colors.hair,
          outfitColor: fac.colors.outfit,
          accentColor: fac.colors.accent,
          weaponType: spec.role === 'ranged' || spec.role === 'artillery' ? 'talisman' : 'bat',
          isGiantTank: isVeh
        };
      }

      function initHexWorld(customOpts = null) {
        GameState.isHexLinkedBattle = false;
        if (typeof syncTopBarBattleLock === 'function') syncTopBarBattleLock();
        const opts = customOpts || {
          mode: HexWorld.gameMode || 'story',
          chapter: HexWorld.storyChapter || 1,
          allyFaction: HexWorld.faction || 'sports',
          enemyFaction: HexWorld.enemyFaction || 'prefect',
          allyGold: 1600,
          enemyGold: 1800,
          allyTech: 2,
          enemyTech: 2
        };

        usedPersonalNames.clear();
        HexWorld.gameMode = opts.mode || 'story';
        HexWorld.activeTeam = 'ally';
        HexWorld.enemyBuildQueue = [];
        HexWorld.defeatShown = false;
        HexWorld.storyChapter = opts.chapter || 1;
        HexWorld.faction = opts.allyFaction || 'sports';
        HexWorld.enemyFaction = opts.enemyFaction || 'prefect';
        HexWorld.turn = 1;
        HexWorld.gold = opts.allyGold !== undefined ? opts.allyGold : 1600;
        HexWorld.enemyGold = opts.enemyGold !== undefined ? opts.enemyGold : 1800;
        HexWorld.techTier = opts.allyTech !== undefined ? opts.allyTech : 2;
        HexWorld.enemyTechTier = opts.enemyTech !== undefined ? opts.enemyTech : 2;
        HexWorld.buildQueue = [];
        HexWorld.hangar = [];
        HexWorld.enemyHangar = [];
        HexWorld.deployingUnitIdx = -1;
        HexWorld.unloadingPassengerUid = null;
        HexWorld.commandMode = null;
        HexWorld.tiles = [];
        HexWorld.units = [];
        HexWorld.pendingEngagement = null;
        HexWorld.artilleryShells = [];
        HexWorld.floatEffects = [];
        HexWorld.victoryAchieved = false;
        HexWorld.isEnemyTurnRunning = false;
        HexWorld.enemyTurnQueue = [];
        HexWorld.currentActingEnemyUid = null;
        if (typeof clearEnemyTurnTimers === 'function') clearEnemyTurnTimers();

        document.getElementById('engagementPreviewCard').classList.add('hidden');
        document.getElementById('deployModeBanner').classList.add('hidden');
        document.getElementById('inBoardBaseModal').classList.add('hidden');
        const vicModal = document.getElementById('victoryScreenModal');
        if (vicModal) vicModal.classList.add('hidden');
        hideHexCommandMenu();
        setHexActionMode(null);

        document.querySelectorAll('.faction-btn').forEach(b => {
          if (b.getAttribute('data-faction') === HexWorld.faction) {
            b.className = 'faction-btn px-2.5 py-0.5 rounded bg-pink-600 text-white font-bold';
          } else {
            b.className = 'faction-btn px-2.5 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold';
          }
        });
        const fBonusEl = document.getElementById('factionBonusText');
        if (fBonusEl && FACTIONS[HexWorld.faction]) {
          fBonusEl.textContent = `當前我方：${FACTIONS[HexWorld.faction].name} vs 敵方：${FACTIONS[HexWorld.enemyFaction].name}`;
        }

        // 【V2.4 擴建 24×12 巨型戰略棋盤】
        // 主基地距離長達 21 格（(1,5) vs (22,5)），步兵徒步跨越需 6~7 回合，7~9格高速運兵載具成為戰略命脈！
        // 收入已調控（主基地 +320G、副基地 +220G、據點 +130G），配合步兵x2、載具x2.5造價，每一分錢都需精打細算！
        const isFree = HexWorld.gameMode === 'free' || HexWorld.gameMode === 'local_pvp';
        const mapTemplate = opts.mapTemplate || HexWorld.mapTemplate || 'classic';
        HexWorld.mapTemplate = mapTemplate;
        let subBaseCoords = [
          { col: 7, row: 2, name: '🏯 北西中立副基地 (7,2)', owner: 'neutral' },
          { col: 11, row: 9, name: '🏯 中央南側副基地 (11,9)', owner: 'neutral' },
          { col: 16, row: 2, name: '🏯 東北中立副基地 (16,2)', owner: 'neutral' }
        ];
        let facilityCoords = [
          { col: 3, row: 2, name: '🏪 西側第一福利社', owner: isFree ? 'neutral' : 'ally' },
          { col: 3, row: 8, name: '🏢 社團活動大樓', owner: isFree ? 'neutral' : 'ally' },
          { col: 6, row: 6, name: '⛩️ 西區櫻花弓道場', owner: 'neutral' },
          { col: 9, row: 4, name: '⛲ 學園中央噴泉西廣場', owner: 'neutral' },
          { col: 11, row: 1, name: '📚 舊校舍北圖書塔', owner: 'neutral' },
          { col: 12, row: 5, name: '🏛️ 學園中央鐘樓樞紐', owner: 'neutral' },
          { col: 14, row: 8, name: '🧪 南側魔導實驗工房', owner: 'neutral' },
          { col: 15, row: 5, name: '🎻 音樂廳中庭據點', owner: 'neutral' },
          { col: 17, row: 9, name: '⛩️ 東南武道館據點', owner: 'neutral' },
          { col: 20, row: 2, name: '🎭 星耀大禮堂據點', owner: isFree ? 'neutral' : 'enemy' },
          { col: 20, row: 8, name: '🏟️ 東側第二體育館', owner: isFree ? 'neutral' : 'enemy' }
        ];
        if (mapTemplate === 'twin_bridges') {
          subBaseCoords = [
            { col: 11, row: 2, name: '🌉 北橋頭要塞副基地 (11,2)', owner: 'neutral' },
            { col: 12, row: 9, name: '🌉 南橋頭要塞副基地 (12,9)', owner: 'neutral' }
          ];
          facilityCoords = [
            { col: 4, row: 2, name: '🏫 西北橋哨所', owner: 'neutral' },
            { col: 4, row: 9, name: '🏫 西南橋哨所', owner: 'neutral' },
            { col: 8, row: 3, name: '🌸 北岸櫻花茶亭', owner: 'neutral' },
            { col: 8, row: 8, name: '🌸 南岸櫻花弓場', owner: 'neutral' },
            { col: 11, row: 5, name: '⛩️ 河谷中央高地聖堂', owner: 'neutral' },
            { col: 12, row: 6, name: '🏛️ 河谷瞭望鐘塔', owner: 'neutral' },
            { col: 15, row: 3, name: '🧪 東北魔導工房', owner: 'neutral' },
            { col: 15, row: 8, name: '🎻 東南演藝音樂廳', owner: 'neutral' },
            { col: 19, row: 2, name: '🎭 東北外圍禮堂', owner: 'neutral' },
            { col: 19, row: 9, name: '🏟️ 東南外圍體育館', owner: 'neutral' }
          ];
        } else if (mapTemplate === 'three_lanes') {
          subBaseCoords = [
            { col: 11, row: 1, name: '⛰️ 北山道制高副基地 (11,1)', owner: 'neutral' },
            { col: 11, row: 5, name: '🏯 中央王座副基地 (11,5)', owner: 'neutral' },
            { col: 12, row: 10, name: '⛰️ 南山道制高副基地 (12,10)', owner: 'neutral' }
          ];
          facilityCoords = [
            { col: 5, row: 1, name: '⛩️ 西北山道鳥居', owner: 'neutral' },
            { col: 5, row: 5, name: '🏪 西中補給站', owner: 'neutral' },
            { col: 5, row: 10, name: '🏢 西南社團山莊', owner: 'neutral' },
            { col: 9, row: 4, name: '⛲ 中央西側廣場', owner: 'neutral' },
            { col: 9, row: 7, name: '📚 中央南側書院', owner: 'neutral' },
            { col: 14, row: 4, name: '🧪 中央東側工房', owner: 'neutral' },
            { col: 14, row: 7, name: '🎻 中央東南藝廊', owner: 'neutral' },
            { col: 18, row: 1, name: '🎭 東北山頂禮堂', owner: 'neutral' },
            { col: 18, row: 5, name: '🏛️ 東中校舍樞紐', owner: 'neutral' },
            { col: 18, row: 10, name: '🏟️ 東南山谷球場', owner: 'neutral' }
          ];
        }

        for (let c = 0; c < COLS; c++) {
          for (let r = 0; r < ROWS; r++) {
            let type = 'ground';
            let name = '🌱 學園操場平地 (DEF+0%)';
            let owner = 'neutral';
            let income = 0;
            let hp = 0;
            let maxHp = 0;
            let def = 0;
            let atk = 0;

            const subMatch = subBaseCoords.find(s => s.col === c && s.row === r);
            const facMatch = facilityCoords.find(f => f.col === c && f.row === r);

            if (c === ALLY_BASE_POS.col && r === ALLY_BASE_POS.row) {
              type = 'ally_base';
              name = `🏫 我方${FACTIONS[HexWorld.faction].name}主基地 (${ALLY_BASE_POS.col},${ALLY_BASE_POS.row})`;
              owner = 'ally';
              income = 320;
              hp = 1200;
              maxHp = 1200;
              def = 18;
              atk = 21;
            } else if (c === ENEMY_BASE_POS.col && r === ENEMY_BASE_POS.row) {
              type = 'enemy_base';
              name = `🏰 敵方${FACTIONS[HexWorld.enemyFaction].name}主基地 (${ENEMY_BASE_POS.col},${ENEMY_BASE_POS.row})`;
              owner = 'enemy';
              income = 320;
              hp = 1200;
              maxHp = 1200;
              def = 18;
              atk = 21;
            } else if (subMatch) {
              type = 'sub_base';
              name = subMatch.name;
              owner = subMatch.owner;
              income = 220;
            } else if (facMatch) {
              type = 'facility';
              name = facMatch.name;
              owner = facMatch.owner;
              income = 130;
            } else if (mapTemplate === 'twin_bridges' && (c === 10 || c === 13) && (r <= 1 || (r >= 4 && r <= 7) || r >= 10)) {
              type = 'water';
              name = '🌊 櫻花護城河 (不可通行・砲擊可越過)';
            } else if (mapTemplate === 'three_lanes' && (r === 3 || r === 8) && c >= 6 && c <= 17 && c !== 9 && c !== 14) {
              type = 'cliff';
              name = '🪨 險峻斷崖岩壁 (不可通行・砲擊可越過)';
            } else if (mapTemplate === 'twin_bridges' && (c === 11 || c === 12) && r >= 4 && r <= 7) {
              type = 'shrine_hill';
              name = '⛩️ 河谷中央聖堂高地 (DEF+25%)';
            } else if (mapTemplate === 'three_lanes' && (r === 2 || r === 9) && c >= 6 && c <= 17 && c % 2 === 0) {
              type = 'shrine_hill';
              name = '⛰️ 三路山脊高地 (DEF+25%)';
            } else if (((c * 3 + r * 5) % 19 === 0) && c > 3 && c < COLS - 4) {
              type = 'shrine_hill';
              name = '⛩️ 學園聖堂高地 (DEF+25%)';
            } else if (((c * 2 + r * 3) % 9 === 0) && c > 1 && c < COLS - 2) {
              type = 'academy_bldg';
              name = '🏛️ 舊校舍教學樓掩體 (DEF+20%)';
            } else if (((c + r * 2) % 6 === 0) && c > 1 && c < COLS - 2) {
              type = 'sakura';
              name = '🌸 櫻花林掩體 (DEF+10%・砲擊減傷)';
            }

            const defBonusPct = TERRAIN_DEF_PCT[type] || 0;
            const impassable = (type === 'water' || type === 'cliff');
            HexWorld.tiles.push({ col: c, row: r, type, name, owner, income, hp, maxHp, def, atk, defBonusPct, impassable });
          }
        }

        if (isFree) {
          const isPvp = HexWorld.gameMode === 'local_pvp';
          HexWorld.noProductionMode = false;
          HexWorld.maxTechTierCap = 4;
          HexWorld.stageEnemyReinforcements = [];
          HexWorld.maxPop = 30;
          HexWorld.maxHangar = 7;
          if (!isPvp) {
            const eFac = HexWorld.enemyFaction;
            const s1 = getUnitSpec(eFac, 'T1-1');
            const s2 = getUnitSpec(eFac, 'T1-2');
            if (HexWorld.enemyGold >= s1.cost + s2.cost) {
              HexWorld.enemyGold -= (s1.cost + s2.cost);
              HexWorld.enemyHangar.push(
                createHexUnitFromSpec(eFac, s1, ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'),
                createHexUnitFromSpec(eFac, s2, ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy')
              );
            }
          }
          HexCamera.focusOnHex(ALLY_BASE_POS.col + 4, ALLY_BASE_POS.row);
          selectHex(ALLY_BASE_POS.col, ALLY_BASE_POS.row, false, true);
          updateHexUi();
          renderBaseModalContent();
          addHexLog(
            isPvp
              ? `👥 【24×12 雙人公平對戰開局】1P【${FACTIONS[HexWorld.faction].name} (${HexWorld.gold}G / T${HexWorld.techTier})】vs 2P【${FACTIONS[HexWorld.enemyFaction].name} (${HexWorld.enemyGold}G / T${HexWorld.enemyTechTier})】！雙方基地與中立據點完全對稱，1P 先攻！`
              : `🚀 【24×12 巨型戰場自由開局】我方【${FACTIONS[HexWorld.faction].name} (${HexWorld.gold}G)】vs 敵方【${FACTIONS[HexWorld.enemyFaction].name}】！地圖縱深長達 24 格，善用雙生產佇列（步兵4格+載具2格）與高速運兵載具搶佔中立副基地！`,
            'text-emerald-300 font-bold'
          );
          return;
        }

        HexWorld.noProductionMode = false;
        HexWorld.maxTechTierCap = 4;
        HexWorld.stageEnemyReinforcements = [];
        HexWorld.maxPop = 30;
        HexWorld.maxHangar = 7;

        // 【新增：🌟 四大陣營英雄故事模式 (各 3 關，含英雄跨關等級繼承)】
        if (HexWorld.gameMode === 'hero_story') {
          const routeKey = opts.allyFaction || HexWorld.faction || 'sports';
          const routeCfg = HERO_CAMPAIGN_ROUTES[routeKey] || HERO_CAMPAIGN_ROUTES.sports;
          const stNum = Math.max(1, Math.min(3, opts.chapter || 1));
          const eFac = routeCfg.enemies[stNum - 1] || 'prefect';
          HexWorld.faction = routeKey;
          HexWorld.enemyFaction = eFac;
          HexWorld.storyChapter = stNum;

          // 初始化或延續英雄跨關成長紀錄（重開第 2/3 關時強制讀回該關開戰前過關快照，避免重複開關刷等）
          if (!HexWorld.heroCampaign || HexWorld.heroCampaign.routeFaction !== routeKey || opts.resetHeroCampaign) {
            HexWorld.heroCampaign = {
              routeFaction: routeKey,
              stage: stNum,
              unlockedStage: 1,
              stageSnapshots: {},
              heroes: {}
            };
          } else {
            HexWorld.heroCampaign.stage = stNum;
            if (stNum > 1 && HexWorld.heroCampaign.stageSnapshots && HexWorld.heroCampaign.stageSnapshots[stNum]) {
              HexWorld.heroCampaign.heroes = JSON.parse(JSON.stringify(HexWorld.heroCampaign.stageSnapshots[stNum]));
            } else if (stNum > 1 && (!HexWorld.heroCampaign.stageSnapshots || !HexWorld.heroCampaign.stageSnapshots[stNum])) {
              // 若未從上一關通關而直接挑戰第2/3關，從 Lv.1 起步不帶入中途刷等紀錄
              HexWorld.heroCampaign.heroes = {};
            }
          }

          // 更新主基地名稱
          const allyBaseT = getTileAt(ALLY_BASE_POS.col, ALLY_BASE_POS.row);
          if (allyBaseT) allyBaseT.name = `🏫 我方${FACTIONS[routeKey].name}主基地 (${ALLY_BASE_POS.col},${ALLY_BASE_POS.row})`;
          const enemyBaseT = getTileAt(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row);
          if (enemyBaseT) enemyBaseT.name = `🏰 敵方${FACTIONS[eFac].name}主基地 (${ENEMY_BASE_POS.col},${ENEMY_BASE_POS.row})`;

          // 產生我方 4 名專屬英雄 (Stage 1: 1.2x T2, Stage 2: 1.2x T3, Stage 3: 1.2x T4，並繼承既有等級與屬性成長)
          const heroCoords = [
            { col: 7, row: 4 },
            { col: 7, row: 6 },
            { col: 6, row: 5 },
            { col: 5, row: 5 }
          ];
          routeCfg.heroes.forEach((hDef, hIdx) => {
            const savedH = HexWorld.heroCampaign.heroes[hDef.heroId] || null;
            const pos = heroCoords[hIdx] || { col: 5, row: 4 + hIdx };
            const heroUnit = createHeroHexUnit(routeKey, hDef, stNum, pos.col, pos.row, 'ally', savedH, 1.2);
            syncHeroProgressToCampaign(heroUnit);
            HexWorld.units.push(heroUnit);
          });

          if (stNum === 1) {
            // =================================================================
            // 第一關：40 vs 60 大規模固定編制遭遇戰 (敵我 2:3｜T1佔70%、T2佔30%｜禁止生產，僅可進基地/載具回血)
            // 我方 40 員 = 12 員 T2 (4名1.2倍T2英雄 + 4輛T2-4補給載具 + 4名T2精銳) + 28 員 T1 (8員在車內 + 14員在場上 + 6員在基地機庫)
            // 敵方 60 員 = 18 員 T2 (5輛T2-4載具 + 13名T2精銳) + 42 員 T1 (場上先發 30 員 + 敵基地機庫/增援池 30 員分批投入)
            // =================================================================
            HexWorld.noProductionMode = true;
            HexWorld.maxTechTierCap = 2;
            HexWorld.techTier = 2;
            HexWorld.enemyTechTier = 2;
            HexWorld.gold = 0;
            HexWorld.enemyGold = 0;
            HexWorld.maxPop = 60;
            HexWorld.maxHangar = 12;

            // 4 輛我方 T2-4 補給載具 (各載 2 名 T1 步兵 = 4 載具 + 8 乘客)
            const vehCoords = [
              { col: 4, row: 2, p1: 'T1-1', p2: 'T1-2' },
              { col: 4, row: 4, p1: 'T1-2', p2: 'T1-3' },
              { col: 4, row: 7, p1: 'T1-3', p2: 'T1-4' },
              { col: 4, row: 9, p1: 'T1-1', p2: 'T1-4' }
            ];
            vehCoords.forEach(vc => {
              const vUnit = createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T2-4'), vc.col, vc.row, 'ally');
              const pass1 = createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, vc.p1), vc.col, vc.row, 'ally');
              const pass2 = createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, vc.p2), vc.col, vc.row, 'ally');
              pass1.boardedTurn = 0;
              pass2.boardedTurn = 0;
              vUnit.cargo.push(pass1, pass2);
              HexWorld.units.push(vUnit);
            });

            // 4 名我方常規 T2 精銳
            const allyT2Coords = [
              { col: 6, row: 2, code: 'T2-1' },
              { col: 6, row: 3, code: 'T2-2' },
              { col: 6, row: 7, code: 'T2-3' },
              { col: 6, row: 8, code: 'T2-1' }
            ];
            allyT2Coords.forEach(ac => {
              HexWorld.units.push(createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, ac.code), ac.col, ac.row, 'ally'));
            });

            // 14 名我方場上 T1 步兵
            const allyT1Coords = [
              { col: 8, row: 1, code: 'T1-1' }, { col: 8, row: 2, code: 'T1-2' }, { col: 8, row: 3, code: 'T1-4' },
              { col: 8, row: 4, code: 'T1-2' }, { col: 8, row: 5, code: 'T1-4' }, { col: 8, row: 6, code: 'T1-2' },
              { col: 8, row: 7, code: 'T1-3' }, { col: 8, row: 8, code: 'T1-4' }, { col: 8, row: 9, code: 'T1-1' },
              { col: 7, row: 1, code: 'T1-3' }, { col: 7, row: 3, code: 'T1-3' }, { col: 7, row: 7, code: 'T1-3' },
              { col: 7, row: 9, code: 'T1-2' }, { col: 5, row: 6, code: 'T1-3' }
            ];
            allyT1Coords.forEach(ac => {
              HexWorld.units.push(createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, ac.code), ac.col, ac.row, 'ally'));
            });

            // 6 名我方基地機庫預備 T1 步兵 (合計 4+4+8+4+14+6 = 40 員！)
            ['T1-1', 'T1-2', 'T1-3', 'T1-4', 'T1-2', 'T1-3'].forEach(cCode => {
              HexWorld.hangar.push(createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, cCode), ALLY_BASE_POS.col, ALLY_BASE_POS.row, 'ally'));
            });

            // 敵軍 60 員「前期抗壓、後期反攻」配置 (32 T2 + 28 T1)：前線密集壓進 30 員，敵基地後備 30 員分批增援！
            const enemyMapList = [
              // 第一線 (col 11~12): 12 員密集前鋒
              { col: 11, row: 1, code: 'T1-4' }, { col: 11, row: 2, code: 'T2-1' }, { col: 11, row: 3, code: 'T2-1' },
              { col: 11, row: 4, code: 'T1-4' }, { col: 11, row: 5, code: 'T2-1' }, { col: 11, row: 6, code: 'T1-2' },
              { col: 11, row: 7, code: 'T2-2' }, { col: 11, row: 8, code: 'T2-1' }, { col: 11, row: 9, code: 'T1-4' },
              { col: 12, row: 2, code: 'T2-2' }, { col: 12, row: 5, code: 'T1-3' }, { col: 12, row: 8, code: 'T1-3' },
              // 第二線 (col 13~15): 12 員中陣火力與載具
              { col: 13, row: 2, code: 'T2-2' }, { col: 13, row: 4, code: 'T1-2' }, { col: 13, row: 6, code: 'T2-1' },
              { col: 13, row: 8, code: 'T1-4' }, { col: 14, row: 3, code: 'T2-3' }, { col: 14, row: 5, code: 'T2-3' },
              { col: 14, row: 7, code: 'T2-3' }, { col: 14, row: 9, code: 'T2-2' },
              { col: 15, row: 2, code: 'T2-4' }, { col: 15, row: 4, code: 'T1-3' }, { col: 15, row: 6, code: 'T1-3' },
              { col: 15, row: 8, code: 'T2-4' },
              // 第三線 (col 17~18): 6 員壓陣預備
              { col: 17, row: 2, code: 'T2-1' }, { col: 17, row: 4, code: 'T2-3' }, { col: 17, row: 5, code: 'T2-4' },
              { col: 17, row: 7, code: 'T2-2' }, { col: 17, row: 9, code: 'T2-1' }, { col: 18, row: 5, code: 'T1-2' }
            ];
            enemyMapList.forEach(ec => {
              HexWorld.units.push(createHexUnitFromSpec(eFac, getUnitSpec(eFac, ec.code), ec.col, ec.row, 'enemy'));
            });

            // 敵軍後備梯隊 30 員（從敵基地依波次湧出，抵擋完前期波次後即可反攻基地！）
            const reserveCodes = [
              'T2-1', 'T2-2', 'T1-3', 'T2-3', 'T1-4', 'T2-1',
              'T2-4', 'T1-2', 'T2-2', 'T2-3', 'T1-4', 'T1-1',
              'T2-1', 'T2-2', 'T1-3', 'T2-3', 'T1-4', 'T1-2',
              'T2-4', 'T1-1', 'T2-3', 'T2-2', 'T1-4', 'T1-2',
              'T2-1', 'T1-2', 'T1-3', 'T1-4', 'T1-2', 'T1-3'
            ];
            reserveCodes.forEach((rCode, idx) => {
              const uObj = createHexUnitFromSpec(eFac, getUnitSpec(eFac, rCode), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy');
              if (idx < 6) {
                HexWorld.enemyHangar.push(uObj);
              } else {
                HexWorld.stageEnemyReinforcements.push(uObj);
              }
            });

            HexCamera.focusOnHex(9, 5);
            selectHex(7, 4, false, true);
            updateHexUi();
            renderBaseModalContent();
            showHeroStoryIntroModal(1, routeKey, eFac);
            addHexLog(`🌟 【英雄故事模式・第一關】${routeCfg.stageTitles[0]} 開戰！我方總兵力 40 員（含 4 名 1.2 倍 T2 能力英雄與 4 輛載具）vs 敵軍 60 員！本關禁止基地建造，請善用載具與基地機庫回血補給！`, 'text-amber-300 font-bold');
            return;
          }

          if (stNum === 2) {
            // =================================================================
            // 第二關：三大副基地合圍網（英雄晉升 1.2x T3・開放生產鎖 T3・敵軍掌控雙副基地與波次增援）
            // =================================================================
            HexWorld.noProductionMode = false;
            HexWorld.maxTechTierCap = 3;
            HexWorld.techTier = 2;
            HexWorld.enemyTechTier = 3;
            HexWorld.gold = 2200;
            HexWorld.enemyGold = 4800;
            HexWorld.maxPop = 38;
            HexWorld.maxHangar = 8;

            // 敵軍開局已佔領中央南側副基地 (11,9) 與東北副基地 (16,2) 及多處據點
            HexWorld.tiles.forEach(t => {
              if ((t.col === 11 && t.row === 9) || (t.col === 16 && t.row === 2) || (t.type === 'facility' && t.col >= 12)) {
                t.owner = 'enemy';
              }
            });

            // 我方除 4 名 T3 英雄外，另配 1 輛 T3-4 大巴、1 輛 T2-4 皮卡與 4 名 T2 部隊
            HexWorld.units.push(
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T3-4'), 3, 5, 'ally'),
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T2-4'), 3, 7, 'ally'),
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T2-1'), 6, 3, 'ally'),
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T2-2'), 5, 3, 'ally'),
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T2-3'), 5, 7, 'ally'),
              createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T1-1'), 6, 7, 'ally')
            );

            // 敵方場上配置 18 支 T2~T3 精銳部隊
            const st2Enemies = [
              { col: 10, row: 4, code: 'T2-1' }, { col: 10, row: 6, code: 'T2-1' },
              { col: 11, row: 3, code: 'T2-2' }, { col: 11, row: 7, code: 'T2-3' },
              { col: 11, row: 8, code: 'T3-1' }, { col: 12, row: 9, code: 'T2-3' },
              { col: 13, row: 4, code: 'T3-2' }, { col: 13, row: 6, code: 'T3-3' },
              { col: 14, row: 3, code: 'T2-4' }, { col: 14, row: 7, code: 'T3-4' },
              { col: 15, row: 2, code: 'T3-1' }, { col: 16, row: 3, code: 'T3-3' },
              { col: 17, row: 4, code: 'T3-2' }, { col: 17, row: 6, code: 'T2-3' },
              { col: 18, row: 3, code: 'T3-1' }, { col: 18, row: 7, code: 'T3-3' },
              { col: 20, row: 4, code: 'T3-2' }, { col: 20, row: 6, code: 'T3-4' }
            ];
            st2Enemies.forEach(ec => {
              const eu = createHexUnitFromSpec(eFac, getUnitSpec(eFac, ec.code), ec.col, ec.row, 'enemy');
              gainUnitExp(eu, 150, true);
              HexWorld.units.push(eu);
            });
            ['T3-1', 'T3-2', 'T3-3', 'T2-1', 'T2-3'].forEach(cCode => {
              HexWorld.enemyHangar.push(createHexUnitFromSpec(eFac, getUnitSpec(eFac, cCode), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'));
            });

            HexCamera.focusOnHex(7, 5);
            selectHex(7, 4, false, true);
            updateHexUi();
            renderBaseModalContent();
            showHeroStoryIntroModal(2, routeKey, eFac);
            addHexLog(`🌟 【英雄故事模式・第二關】${routeCfg.stageTitles[1]}！我方 4 名英雄已晉升 1.2 倍 T3 能力並繼承等級！注意：敵方掌控雙副基地並享有高額領地收入，請優先奪取副基地切斷敵軍經濟來源！`, 'text-sky-300 font-bold');
            return;
          }

          // ===================================================================
          // 第三關：學園霸權王座總決戰（英雄晉升 1.2x T4・全面解鎖 T4・敵方四天王 1.35x T4 Boss 坐鎮）
          // ===================================================================
          HexWorld.noProductionMode = false;
          HexWorld.maxTechTierCap = 4;
          HexWorld.techTier = 3;
          HexWorld.enemyTechTier = 4;
          HexWorld.gold = 3800;
          HexWorld.enemyGold = 8800;
          HexWorld.maxPop = 45;
          HexWorld.maxHangar = 9;

          HexWorld.tiles.forEach(t => {
            if (t.type === 'sub_base' || (t.type === 'facility' && t.col >= 9)) {
              t.owner = 'enemy';
            }
          });

          // 我方除 4 名 T4 英雄外，另配 1 輛 T4-4 旗艦、1 輛 T3-4 大巴與 4 名 T3 精銳
          HexWorld.units.push(
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T4-4'), 3, 5, 'ally'),
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T3-4'), 3, 7, 'ally'),
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T3-1'), 6, 3, 'ally'),
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T3-2'), 6, 7, 'ally'),
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T3-3'), 5, 3, 'ally'),
            createHexUnitFromSpec(routeKey, getUnitSpec(routeKey, 'T4-5'), 5, 7, 'ally')
          );

          // 敵方四天王 Boss (1.35倍 T4 能力 + Lv.5 菁英成長)，配置於敵陣後方防線，前 3 回合原地鎮守待機（第 4 回合起或我軍逼近 col>=15 才出擊！）
          const enemyRouteCfg = HERO_CAMPAIGN_ROUTES[eFac] || HERO_CAMPAIGN_ROUTES.prefect;
          const bossCoords = [
            { col: 21, row: 5 },
            { col: 20, row: 3 },
            { col: 20, row: 7 },
            { col: 19, row: 5 }
          ];
          enemyRouteCfg.heroes.forEach((ehDef, bIdx) => {
            const bPos = bossCoords[bIdx] || { col: 20, row: 4 + bIdx };
            const bossUnit = createHeroHexUnit(eFac, ehDef, 3, bPos.col, bPos.row, 'enemy', { level: 5, exp: 0, bonusHp: 120, bonusAtk: 8, bonusDef: 7 }, 1.35);
            bossUnit.bossHoldUntilTurn = 4;
            HexWorld.units.push(bossUnit);
          });

          // 敵方 18 支 T3~T4 禁衛軍團
          const st3Enemies = [
            { col: 10, row: 3, code: 'T3-1' }, { col: 10, row: 7, code: 'T3-1' },
            { col: 11, row: 4, code: 'T3-2' }, { col: 11, row: 6, code: 'T3-2' },
            { col: 11, row: 8, code: 'T3-3' }, { col: 12, row: 3, code: 'T3-3' },
            { col: 13, row: 5, code: 'T4-2' }, { col: 14, row: 4, code: 'T3-4' },
            { col: 14, row: 7, code: 'T4-3' }, { col: 15, row: 2, code: 'T4-5' },
            { col: 15, row: 6, code: 'T4-2' }, { col: 16, row: 8, code: 'T4-5' },
            { col: 17, row: 4, code: 'T4-1' }, { col: 17, row: 7, code: 'T4-3' },
            { col: 18, row: 3, code: 'T4-4' }, { col: 19, row: 4, code: 'T4-2' },
            { col: 19, row: 7, code: 'T4-3' }, { col: 21, row: 4, code: 'T4-4' }
          ];
          st3Enemies.forEach(ec => {
            const eu = createHexUnitFromSpec(eFac, getUnitSpec(eFac, ec.code), ec.col, ec.row, 'enemy');
            gainUnitExp(eu, 260, true);
            HexWorld.units.push(eu);
          });
          ['T4-1', 'T4-2', 'T4-3', 'T4-4', 'T4-5', 'T3-3'].forEach(cCode => {
            HexWorld.enemyHangar.push(createHexUnitFromSpec(eFac, getUnitSpec(eFac, cCode), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'));
          });

          HexCamera.focusOnHex(7, 5);
          selectHex(7, 4, false, true);
          updateHexUi();
          renderBaseModalContent();
          showHeroStoryIntroModal(3, routeKey, eFac);
          addHexLog(`👑 【英雄故事模式・最終關】${routeCfg.stageTitles[2]}！我方 4 名英雄已覺醒為 1.2 倍 T4 能力，迎戰敵方四天王 Boss 與要塞大軍！`, 'text-rose-400 font-bold');
          return;
        }

        // 【經典挑戰模式（原3章劇情戰役）】：24×12 寬廣戰線配置
        const aFac = HexWorld.faction;
        const eFac = HexWorld.enemyFaction;

        HexWorld.hangar.push(
          createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T1-1'), ALLY_BASE_POS.col, ALLY_BASE_POS.row, 'ally'),
          createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T1-3'), ALLY_BASE_POS.col, ALLY_BASE_POS.row, 'ally')
        );

        HexWorld.enemyHangar.push(
          createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T2-1'), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'),
          createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T2-2'), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'),
          createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T3-2'), ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy')
        );

        const u1 = createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T3-1'), 5, 5, 'ally');
        const u2 = createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T2-1'), 3, 4, 'ally');
        gainUnitExp(u2, 120, true);
        const u3 = createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T2-3'), 4, 6, 'ally');
        const u4 = createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T2-4'), 2, 6, 'ally');
        u4.cargo.push(
          createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T1-2'), 2, 6, 'ally'),
          createHexUnitFromSpec(aFac, getUnitSpec(aFac, 'T1-4'), 2, 6, 'ally')
        );
        HexWorld.units.push(u1, u2, u3, u4);

        const e1 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T1-2'), 8, 5, 'enemy');
        const e2 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T2-3'), 10, 4, 'enemy');
        const e3 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T2-1'), 12, 6, 'enemy');
        const e4 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T3-2'), 15, 4, 'enemy');
        const e5 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T3-3'), 17, 7, 'enemy');
        const e6 = createHexUnitFromSpec(eFac, getUnitSpec(eFac, 'T4-1'), 20, 5, 'enemy');
        HexWorld.units.push(e1, e2, e3, e4, e5, e6);

        HexCamera.focusOnHex(6, 5);
        selectHex(5, 5, false, true);
        updateHexUi();
        renderBaseModalContent();
        addHexLog(`📖 【劇情戰役第 ${HexWorld.storyChapter} 章】${FACTIONS[aFac].name} vs ${FACTIONS[eFac].name} 於 24×12 巨型學園戰場開戰！`, 'text-amber-300 font-bold');
      }

      function getTileAt(col, row) {
        return HexWorld.tiles.find(t => t.col === col && t.row === row);
      }

      function getUnitAt(col, row) {
        return HexWorld.units.find(u => u.col === col && u.row === row);
      }

      function getUnitEffectiveMove(u) {
        if (!u || u.moved || u.acted) return 0;
        return u.spawnLock ? 1 : u.moveRange;
      }

      // 【V2.4 新增】檢查指定六角格是否被敵方單位或敵方未攻陷主基地阻擋（移動不可穿越敵軍！）
      function isHexBlockedByEnemy(col, row, moverTeam) {
        const tile = getTileAt(col, row);
        if (tile && tile.impassable) return true;
        const occ = getUnitAt(col, row);
        if (occ && occ.hp > 0 && occ.team !== moverTeam) return true;
        if (tile) {
          if (moverTeam === 'ally' && tile.type === 'enemy_base' && tile.owner === 'enemy' && tile.hp > 0) return true;
          if (moverTeam === 'enemy' && tile.type === 'ally_base' && tile.owner === 'ally' && tile.hp > 0) return true;
        }
        return false;
      }

      // 【V2.4 新增】BFS 計算單位實際可到達的六角格集合（嚴格禁止穿過敵方單位與敵方主基地，可穿過友軍）
      function getReachableHexes(u) {
        const reachable = new Map();
        if (!u) return reachable;
        const maxSteps = getUnitEffectiveMove(u);
        if (maxSteps <= 0) return reachable;

        const startKey = `${u.col},${u.row}`;
        const distMap = new Map([[startKey, 0]]);
        const prevMap = new Map();
        const queue = [{ col: u.col, row: u.row, dist: 0 }];

        while (queue.length > 0) {
          const cur = queue.shift();
          if (cur.dist >= maxSteps) continue;

          const nbs = getNeighbors(cur.col, cur.row);
          for (let i = 0; i < nbs.length; i++) {
            const nb = nbs[i];
            const key = `${nb.col},${nb.row}`;
            // 不可穿越敵軍單位或敵方主基地
            if (isHexBlockedByEnemy(nb.col, nb.row, u.team)) continue;

            const nextDist = cur.dist + 1;
            if (!distMap.has(key) || nextDist < distMap.get(key)) {
              distMap.set(key, nextDist);
              prevMap.set(key, { col: cur.col, row: cur.row });
              queue.push({ col: nb.col, row: nb.row, dist: nextDist });
              reachable.set(key, { col: nb.col, row: nb.row, dist: nextDist, prev: { col: cur.col, row: cur.row } });
            }
          }
        }
        return reachable;
      }

      // 【V11.2 升級】戰略 AI 單次完整 BFS 尋路：允許穿越友軍、嚴格繞開敵軍與敵方主基地、必停於空格，徹底杜絕左右晃動！
      function computeEnemyFullPath(unit, targetCol, targetRow, desiredDist = 1, maxSteps = 3, opts = {}) {
        if (!unit || maxSteps <= 0) return [];
        const startKey = `${unit.col},${unit.row}`;
        const visited = new Set([startKey]);
        const prevMap = new Map();
        const distMap = new Map([[startKey, 0]]);
        const queue = [{ col: unit.col, row: unit.row, dist: 0 }];
        const preferTerrain = opts.preferTerrain !== false;
        const avoidArtillery = !!opts.avoidArtillery;
        const comrades = Array.isArray(opts.comrades) ? opts.comrades : null;

        const isDangerArtilleryHex = (col, row) => {
          if (!avoidArtillery) return false;
          return HexWorld.units.some(a =>
            a.team === 'ally' && a.hp > 0 && a.canArtillery && a.artilleryRange &&
            (a.mapShells === undefined || a.mapShells > 0) &&
            (() => {
              const dd = hexDistance({ col, row }, a);
              return dd >= (a.artilleryRange[0] || 2) && dd <= (a.artilleryRange[1] || 3);
            })()
          );
        };

        // 1. 全圖 BFS（允許穿越友軍），同時記錄最優目標格
        let bestGoalNode = null;
        let bestGoalScore = Infinity;

        while (queue.length > 0) {
          const cur = queue.shift();
          if (cur.dist >= 24) continue;
          const nbs = getNeighbors(cur.col, cur.row);
          for (let i = 0; i < nbs.length; i++) {
            const nb = nbs[i];
            const key = `${nb.col},${nb.row}`;
            if (visited.has(key)) continue;
            if (isHexBlockedByEnemy(nb.col, nb.row, unit.team)) continue;

            const nextDist = cur.dist + 1;
            visited.add(key);
            distMap.set(key, nextDist);
            prevMap.set(key, { col: cur.col, row: cur.row });
            queue.push({ col: nb.col, row: nb.row, dist: nextDist });

            const occ = getUnitAt(nb.col, nb.row);
            // 若在移動範圍內且為空位（或允許停在目標上例如登車/回基地），評估此格
            const canStopHere = !occ || (opts.allowStopOnTarget && nb.col === targetCol && nb.row === targetRow);
            if (canStopHere) {
              const dToTarget = hexDistance(nb, { col: targetCol, row: targetRow });
              const distDiff = Math.abs(dToTarget - desiredDist);
              const tile = getTileAt(nb.col, nb.row);
              const terrainBonus = preferTerrain ? (getTileTerrainDefPct(tile) * 3.5) : 0;
              const artPenalty = isDangerArtilleryHex(nb.col, nb.row) ? 2.2 : 0;
              let comradeBonus = 0;
              if (comrades && comrades.length > 0 && nextDist <= maxSteps) {
                const nearMates = comrades.filter(m => hexDistance(nb, m) <= 2).length;
                comradeBonus = Math.min(2.5, nearMates * 0.9);
              }
              const score = distDiff * 100 + nextDist * 3.2 - terrainBonus - comradeBonus + artPenalty;
              if (score < bestGoalScore) {
                bestGoalScore = score;
                bestGoalNode = { col: nb.col, row: nb.row, dist: nextDist };
              }
            }
          }
        }

        if (!bestGoalNode) return [];

        // 2. 回溯完整最短路徑（不含起點）
        const fullPath = [];
        let cursor = { col: bestGoalNode.col, row: bestGoalNode.row };
        while (cursor && !(cursor.col === unit.col && cursor.row === unit.row)) {
          fullPath.unshift(cursor);
          cursor = prevMap.get(`${cursor.col},${cursor.row}`);
        }

        // 3. 截取本回合移動力 maxSteps 內的最遠合法落腳點（必為空格，除非 allowStopOnTarget）
        const maxIdx = Math.min(fullPath.length, maxSteps) - 1;
        for (let idx = maxIdx; idx >= 0; idx--) {
          const cand = fullPath[idx];
          const occ = getUnitAt(cand.col, cand.row);
          if (!occ || (opts.allowStopOnTarget && cand.col === targetCol && cand.row === targetRow)) {
            return fullPath.slice(0, idx + 1);
          }
        }

        // 4. 若路徑上 maxSteps 內全被友軍佔滿，從可到達集合中挑離目標最近且地形佳的空格
        const reachMap = getReachableHexes(unit);
        let fallbackNode = null;
        let fallbackScore = Infinity;
        reachMap.forEach((node) => {
          const occ = getUnitAt(node.col, node.row);
          if (occ && !(opts.allowStopOnTarget && node.col === targetCol && node.row === targetRow)) return;
          const dToTarget = hexDistance(node, { col: targetCol, row: targetRow });
          const curDistToTarget = hexDistance(unit, { col: targetCol, row: targetRow });
          if (Math.abs(dToTarget - desiredDist) > Math.abs(curDistToTarget - desiredDist) + 1) return;
          const tile = getTileAt(node.col, node.row);
          const terrainBonus = preferTerrain ? (getTileTerrainDefPct(tile) * 3.5) : 0;
          const sc = Math.abs(dToTarget - desiredDist) * 100 + node.dist * 2 - terrainBonus;
          if (sc < fallbackScore) {
            fallbackScore = sc;
            fallbackNode = node;
          }
        });
        if (!fallbackNode) return [];
        const fbPath = [];
        let fbCur = fallbackNode;
        while (fbCur && !(fbCur.col === unit.col && fbCur.row === unit.row)) {
          fbPath.unshift({ col: fbCur.col, row: fbCur.row });
          const prev = fbCur.prev;
          fbCur = prev ? (reachMap.get(`${prev.col},${prev.row}`) || { col: prev.col, row: prev.row, prev: null }) : null;
        }
        return fbPath;
      }

      // 向下相容舊介面：改由完整 BFS 回傳第一步
      function findNextStepAvoidingObstacles(unit, targetCol, targetRow, desiredDist = 1) {
        const path = computeEnemyFullPath(unit, targetCol, targetRow, desiredDist, unit ? (unit.moveRange || 3) : 3);
        return path.length > 0 ? path[0] : null;
      }

      const MAX_UNIT_LEVEL = 10;

      // 【V2.4 新增】階梯式升等所需經驗值（等級越高所需經驗越多：Lv1->2 需100, Lv2->3 需145, Lv3->4 需190...）
      function getExpRequiredForLevel(lv) {
        const curLv = Math.max(1, lv || 1);
        return 100 + (curLv - 1) * 45;
      }

      function gainUnitExp(u, amount, silent = false) {
        if (!u || u.level >= MAX_UNIT_LEVEL) return;
        u.level = u.level || 1;
        u.exp = (u.exp || 0) + Math.max(1, Math.round(amount));
        while (u.level < MAX_UNIT_LEVEL && u.exp >= getExpRequiredForLevel(u.level)) {
          u.exp -= getExpRequiredForLevel(u.level);
          u.level += 1;

          // 【V2.4 等級成長微調：配合階梯式經驗曲線，讓升等有感但不會過度崩壞】
          let rollHp, rollDef, rollAtk;
          if (u.role === 'cc') {
            rollHp = 34 + Math.floor(Math.random() * 6);
            rollDef = 2;
            rollAtk = 1;
          } else if (u.isVehicle || u.role === 'vehicle') {
            rollHp = 36 + Math.floor(Math.random() * 6);
            rollDef = (u.level % 3 === 0) ? 1 : 0;
            rollAtk = 1;
          } else if (u.role === 'assassin' || u.role === 'artillery') {
            rollHp = 22 + Math.floor(Math.random() * 5);
            rollDef = (u.level % 3 === 0) ? 1 : 0;
            rollAtk = 2;
          } else if (u.role === 'scout' || u.role === 'ranged') {
            rollHp = 24 + Math.floor(Math.random() * 5);
            rollDef = 1;
            rollAtk = (u.level % 2 === 0) ? 2 : 1;
          } else {
            rollHp = 28 + Math.floor(Math.random() * 6);
            rollDef = (u.level % 2 === 0) ? 2 : 1;
            rollAtk = 2;
          }

          u.bonusHp = (u.bonusHp || 0) + rollHp;
          u.bonusDef = (u.bonusDef || 0) + rollDef;
          u.bonusAtk = (u.bonusAtk || 0) + rollAtk;

          u.maxHp += rollHp;
          u.hp = Math.min(u.maxHp, u.hp + rollHp);
          u.def += rollDef;
          u.atk += rollAtk;

          if (u.isHero && u.team === 'ally') syncHeroProgressToCampaign(u);
          if (u.level >= MAX_UNIT_LEVEL) {
            u.exp = getExpRequiredForLevel(MAX_UNIT_LEVEL);
            if (!silent) {
              addHexLog(
                `🌟 ${u.name} 升至最高 Lv.${MAX_UNIT_LEVEL} (LV.MAX)！(本次 HP+${rollHp}, DEF+${rollDef}, ATK+${rollAtk}；總累積 HP+${u.bonusHp}, ATK+${u.bonusAtk}, DEF+${u.bonusDef})`,
                'text-amber-300 font-bold'
              );
            }
          } else if (!silent) {
            addHexLog(
              `⬆️ ${u.name} 升至 Lv.${u.level}/${MAX_UNIT_LEVEL}！(成長 HP+${rollHp}, DEF+${rollDef}, ATK+${rollAtk}；下一級需 ${getExpRequiredForLevel(u.level)} EXP)`,
              'text-emerald-300'
            );
          }
        }
        if (u.isHero && u.team === 'ally') syncHeroProgressToCampaign(u);
      }

      // =====================================================================
