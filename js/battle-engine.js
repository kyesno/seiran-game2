'use strict';
// PART B: 2.5D 無限循環長卷軸戰鬥層
      // 實裝：
      // 1. 全員飄逸及腰長髮視覺渲染 (絕無短髮)
      // 2. 砲兵 K 鍵「長 CD (8秒) 零距離糊臉開砲」(單挑可一砲轟飛秒殺 T1 雜兵)
      // 3. 控場型 K 鍵「長 CD (8秒) 正面震暈 2.0 秒」
      // 4. 必殺技 (4 鍵 / R)：限 1~2 發 + 不扣血・每場限1次 + 落空 1.0 秒力竭硬直
      // =========================================================================
      const canvas = document.getElementById('battleCanvas');
      const ctx = canvas.getContext('2d');

      const WORLD = {
        width: 960,
        height: 540,
        loopWidth: 2400,
        groundTop: 245,
        groundBottom: 495,
        gravity: 0.68,
        zHitTolerance: 32
      };

      function resizeCanvas() {
        canvas.width = WORLD.width;
        canvas.height = WORLD.height;
      }
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);

      const GameState = {
        timeLeft: 60,
        timerAccum: 0,
        isTimeUp: false,
        wipeoutFrames: 0,
        wipeoutWinner: null,
        loopStageEnabled: true,
        noLightStun: true,
        cameraX: 280,
        enemyArmorMode: 'normal',
        enemyAiMode: 'aggro',
        allyAiEnabled: true,
        playerAutoAi: false,
        isPaused: false,
        isLocal2P: false,
        comboCount: 0,
        comboTimer: 0,
        otgChainCount: 0,
        otgBannerTimer: 0,
        screenShake: 0,
        isHexLinkedBattle: false,
        activeEngagementPlan: null,
        scheduledActions: [],
        battleSessionId: 0,
        entities: [],
        projectiles: [],
        floatingTexts: [],
        hitSparks: []
      };

      function clearBattleScheduledActions() {
        GameState.scheduledActions = [];
        GameState.battleSessionId = (GameState.battleSessionId || 0) + 1;
      }

      function scheduleBattleAction(delayMs, fn) {
        if (typeof fn !== 'function') return;
        const frames = Math.max(0, Math.round((Number(delayMs) || 0) / (1000 / 60)));
        if (frames === 0) {
          if (activeLayer === 'battle' && !GameState.isTimeUp && !GameState.isWaitingForStart && !GameState.isPaused) {
            fn();
          }
          return;
        }
        GameState.scheduledActions.push({
          frames,
          fn,
          sessionId: GameState.battleSessionId || 0
        });
      }

      function wrapX(x) {
        if (!GameState.loopStageEnabled) {
          return Math.max(48, Math.min(WORLD.width - 48, x));
        }
        const L = WORLD.loopWidth;
        return ((x % L) + L) % L;
      }

      function shortestDeltaX(fromX, toX) {
        if (!GameState.loopStageEnabled) {
          return toX - fromX;
        }
        const L = WORLD.loopWidth;
        let diff = (toX - fromX) % L;
        if (diff > L * 0.5) diff -= L;
        if (diff < -L * 0.5) diff += L;
        return diff;
      }

      function worldToScreenX(worldX) {
        if (!GameState.loopStageEnabled) {
          return worldX;
        }
        return WORLD.width * 0.5 + shortestDeltaX(GameState.cameraX, worldX);
      }

      function calculateDamage(baseAtk, movePower, targetDef, skillLabel, targetName, armorPen = 0) {
        const penRatio = Math.max(0, Math.min(0.60, armorPen || 0));
        const effDef = Math.round(targetDef * (1 - penRatio));
        const raw = Math.round(((baseAtk + movePower) - effDef) * 0.65);
        const finalDmg = Math.max(1, raw);
        const isScratch = raw <= 1;

        const logEl = document.getElementById('formulaLogText');
        if (logEl) {
          const penText = penRatio > 0 ? `[反裝甲破甲-${Math.round(penRatio * 100)}%DEF:${targetDef}→${effDef}] ` : `[標準減法DEF:${effDef}] `;
          logEl.textContent = `【${skillLabel}】→ ${targetName}: ${penText}max(1, ((${baseAtk}+${movePower})-${effDef})×0.65) = ${finalDmg}${isScratch ? ' [🛡️高防鐵壁抓癢1點!]' : ' 點傷害'}`;
          logEl.className = isScratch
            ? 'font-mono text-xs text-sky-300 mt-0.5 truncate font-bold'
            : 'font-mono text-xs text-amber-300 mt-0.5 truncate';
        }
        return { finalDmg, isScratch, effDef, penRatio };
      }

      let nextEntityId = 1;

      class Fighter {
        constructor(opts) {
          this.id = nextEntityId++;
          this.hexUid = opts.hexUid || null;
          this.factionKey = opts.factionKey || 'sports';
          this.name = opts.name;
          this.club = opts.club;
          this.role = opts.role || 'ace';
          this.tier = opts.tier || 3;
          this.team = opts.team;
          this.isPlayer = !!opts.isPlayer;

          this.x = opts.x || 240;
          this.y = opts.y || 360;
          this.z = 0;

          this.vx = 0;
          this.vy = 0;
          this.vz = 0;
          this.facing = opts.facing || 1;

          this.maxHp = opts.maxHp || 360;
          this.hp = opts.hp !== undefined ? opts.hp : this.maxHp;
          this.atk = opts.atk || 17;
          this.def = opts.def || 10;
          this.speed = opts.isBaseFortress ? 0 : (opts.speed || 3.8);

          this.maxAmmo = opts.maxAmmo !== undefined ? opts.maxAmmo : (this.tier >= 4 ? 2 : (this.tier >= 2 ? 1 : 0));
          this.ammo = opts.ammo !== undefined ? opts.ammo : this.maxAmmo;

          this.hairColor = opts.hairColor || '#f43f5e';
          this.outfitColor = opts.outfitColor || '#3b82f6';
          this.accentColor = opts.accentColor || '#fbbf24';
          this.weaponType = opts.weaponType || 'bat';
          this.isVehicle = !!opts.isVehicle || this.role === 'vehicle';
          this.isBaseFortress = !!opts.isBaseFortress;
          this.cargoCount = opts.cargoCount || 0;
          this.isGiantTank = !!opts.isGiantTank || this.isVehicle || this.isBaseFortress;
          this.spriteKey = opts.spriteKey || null;
          this.artKey1Mode = opts.artKey1Mode || null;
          this.uSkillStyle = opts.uSkillStyle || 'single';
          this.skillTrait = opts.skillTrait || (this.isVehicle ? 'vehicle' : (this.role === 'artillery' ? 'pointblank' : (this.role === 'cc' ? 'cc' : (this.role === 'ranged' ? 'parabola_aoe' : (this.role === 'scout' ? 'dash' : 'charge')))));
          this.kSkillName = opts.kSkillName || '專屬戰術特技';

          this.state = 'IDLE';
          this.stateTimer = 0;

          this.comboStep = 0;
          this.comboWindow = 0;
          this.attackCd = 0;       // V3.0 新增：普攻間隔冷卻，大幅放慢戰鬥節奏
          this.lightRangedCd = 0;
          this.skillKCd = 0;
          this.ultUsedInBattle = false;
          this.superArmorTimer = this.isBaseFortress ? 999999 : 0;
          this.hurtTimer = 0;
          this.stunTimer = 0;
          this.whiffTimer = 0;
          this.hitFlashTimer = 0;
          this.koBounceCount = 0;
          this.koTimer = 0;        // 倒地計時（用於 4v3 預備隊動態遞補）
          this.replacedByReserve = false;
          this.koAirAngle = 0;
          this.dizzyAngle = 0;
          this.squashX = 1;
          this.squashY = 1;
          this.aiThinkTimer = 60 + Math.floor(Math.random() * 50);
        }
      }

      function createFighterFromHexUnit(u, team, isPlayer, x, y, facing) {
        const tile = (u.col !== undefined && u.row !== undefined) ? getTileAt(u.col, u.row) : null;
        const terrainPct = getTileTerrainDefPct(tile);
        const effTerrainDef = Math.round((u.def || 10) * (1 + terrainPct));
        return new Fighter({
          hexUid: u.uid,
          factionKey: u.factionKey || (team === 'ally' ? HexWorld.faction : HexWorld.enemyFaction) || 'sports',
          name: u.name,
          club: u.club,
          role: u.role || (team === 'ally' ? 'ace' : 'melee'),
          tier: u.tier || 2,
          team,
          isPlayer,
          x,
          y,
          facing,
          hp: u.hp,
          maxHp: u.maxHp,
          atk: u.atk,
          def: effTerrainDef,
          terrainDefPct: Math.round(terrainPct * 100),
          speed: u.isBaseFortress ? 0 : (u.battleSpeed || (u.role === 'scout' ? 5.0 : (u.role === 'cc' ? 3.4 : (u.role === 'artillery' ? 3.6 : (u.role === 'ace' ? 4.6 : 4.2))))),
          ammo: u.ammo,
          maxAmmo: u.maxAmmo,
          hairColor: u.hairColor,
          outfitColor: u.outfitColor,
          accentColor: u.accentColor,
          weaponType: u.weaponType,
          isVehicle: u.isVehicle && !u.isBaseFortress,
          isBaseFortress: !!u.isBaseFortress,
          cargoCount: u.cargo ? u.cargo.length : 0,
          isGiantTank: u.isGiantTank || u.isVehicle || u.isBaseFortress,
          spriteKey: u.isBaseFortress ? null : getUnitSpriteKey(u),
          artKey1Mode: u.artKey1Mode || null,
          uSkillStyle: u.uSkillStyle || 'single',
          skillTrait: u.skillTrait || (u.isVehicle ? 'vehicle' : (u.role === 'artillery' ? 'pointblank' : (u.role === 'cc' ? 'cc' : (u.role === 'scout' ? 'dash' : (u.role === 'ranged' ? 'parabola_aoe' : 'charge'))))),
          kSkillName: u.kSkillName || '強格鬥特技' 
        });
      }

      // =====================================================================
      // 【V3.0 核心】啟動 2.5D 戰鬥：守城方 4 優先 vs 攻擊方 3 優先 + 預備隊動態遞補佇列
      // =====================================================================
      function startBattleFromHexEngagement(plan) {
        GameState.isHexLinkedBattle = true;
        GameState.activeEngagementPlan = plan;
        clearBattleScheduledActions();
        GameState.entities = [];
        GameState.retiredEntities = [];
        GameState.allyReserveQueue = [];
        GameState.enemyReserveQueue = [];
        GameState.projectiles = [];
        GameState.floatingTexts = [];
        GameState.hitSparks = [];
        GameState.timeLeft = 60;
        GameState.timerAccum = 0;
        GameState.isTimeUp = false;
        GameState.wipeoutFrames = 0;
        GameState.wipeoutWinner = null;
        GameState.comboCount = 0;
        GameState.otgChainCount = 0;
        setEnemyAiMode('aggro');

        document.getElementById('timeUpOverlay').classList.add('hidden');
        document.getElementById('wipeoutBanner').classList.add('hidden');
        document.getElementById('engagementPreviewCard').classList.add('hidden');

        // 【V11.2 方案B】野戰 4 vs 4；設施／副基地／主基地守城時為 守方 4 vs 攻方 3！
        const slotCaps = getEngagementSlotCaps(plan);
        const allyMaxSlots = slotCaps.allyCap;
        const enemyMaxSlots = slotCaps.enemyCap;

        // 若玩家在戰前預覽選擇了指定手操單位，確保該單位排在先發名單內
        if (plan.selectedPlayerUid) {
          const chosenIdx = plan.allies.findIndex(u => u.uid === plan.selectedPlayerUid && !u.isBaseFortress);
          if (chosenIdx >= allyMaxSlots) {
            const [chosenUnit] = plan.allies.splice(chosenIdx, 1);
            const insertPos = (plan.allies.length > 0 && plan.allies[0].isBaseFortress) ? 1 : 0;
            plan.allies.splice(insertPos, 0, chosenUnit);
          }
        }

        const initialAllies = plan.allies.slice(0, allyMaxSlots);
        GameState.allyReserveQueue = plan.allies.slice(allyMaxSlots);

        const initialEnemies = plan.enemies.slice(0, enemyMaxSlots);
        GameState.enemyReserveQueue = plan.enemies.slice(enemyMaxSlots);

        const targetPlayerUid = plan.selectedPlayerUid || (initialAllies.find(u => !u.isBaseFortress) || {}).uid;

        initialAllies.forEach((u, idx) => {
          const isBackline = !u.isBaseFortress && (u.role === 'ranged' || u.role === 'artillery');
          const spawnX = u.isBaseFortress ? 150 : (260 - idx * 55 - (isBackline ? 70 : 0));
          const spawnY = u.isBaseFortress ? 375 : (310 + idx * 42);
          const isChosenPlayer = !u.isBaseFortress && (u.uid === targetPlayerUid);
          const f = createFighterFromHexUnit(u, 'ally', isChosenPlayer, spawnX, spawnY, 1);
          GameState.entities.push(f);
          if (f.isPlayer) GameState.cameraX = f.x;
        });
        if (!GameState.entities.some(e => e.isPlayer) && GameState.entities.some(e => e.team === 'ally')) {
          const firstHumanAlly = GameState.entities.find(e => e.team === 'ally' && !e.isBaseFortress) || GameState.entities[0];
          firstHumanAlly.isPlayer = true;
          GameState.cameraX = firstHumanAlly.x;
        }

        initialEnemies.forEach((u, idx) => {
          const isBackline = !u.isBaseFortress && (u.role === 'ranged' || u.role === 'artillery');
          const spawnX = u.isBaseFortress ? 730 : (580 + idx * 55 + (isBackline ? 70 : 0));
          const spawnY = u.isBaseFortress ? 375 : (310 + idx * 42);
          const f = createFighterFromHexUnit(u, 'enemy', false, spawnX, spawnY, -1);
          GameState.entities.push(f);
        });
        if (GameState.isLocal2P || HexWorld.gameMode === 'local_pvp') {
          GameState.isLocal2P = true;
          const firstHumanEnemy = GameState.entities.find(e => e.team === 'enemy' && !e.isBaseFortress);
          if (firstHumanEnemy) firstHumanEnemy.isPlayer2 = true;
        }

        switchLayer('battle');
        Sfx.play('burst');
        showBattleReadyOverlay();
        if (plan.isBaseSiege) {
          addFloatingText(GameState.cameraX, 200, `🏰 基地守城戰開始！守城方4員 vs 攻方3員 (機庫守軍已強制出擊！)`, '#fbbf24', 16);
        }
        updateHud();
      }

      function settleBattleBackToHexMap() {
        clearBattleScheduledActions();
        if (GameState.isHexLinkedBattle && GameState.activeEngagementPlan) {
          const plan = GameState.activeEngagementPlan;
          const defenderCol = plan.defender.col;
          const defenderRow = plan.defender.row;

          const allFoughtEntities = [...GameState.entities, ...(GameState.retiredEntities || [])];

          allFoughtEntities.forEach(f => {
            // 1. 結算基地守城砲台 HP
            if (f.isBaseFortress && plan.baseTile) {
              plan.baseTile.hp = Math.max(0, f.hp);
              if (plan.baseTile.hp <= 0) {
                addHexLog(`💥 【要塞城防崩潰】${plan.baseTile.name} 在 2.5D 攻城戰中 HP 歸 0！現在可派步兵點選「🚩 佔領」奪取基地！`, 'text-amber-300 font-bold');
              } else {
                addHexLog(`🏰 【基地守城結算】${plan.baseTile.name} 剩餘城防 HP: ${plan.baseTile.hp}/${plan.baseTile.maxHp}。`, 'text-sky-300');
              }
              return;
            }

            if (!f.hexUid) return;
            const hexUnit =
              HexWorld.units.find(u => u.uid === f.hexUid) ||
              HexWorld.hangar.find(u => u.uid === f.hexUid) ||
              HexWorld.enemyHangar.find(u => u.uid === f.hexUid);
            if (!hexUnit) return;

            if (f.hp <= 0 || f.state === 'KO') {
              destroyHexUnitWithCargoCheck(hexUnit, '2.5D 戰鬥');
            } else {
              hexUnit.hp = f.hp;
              hexUnit.ammo = f.ammo;
              gainUnitExp(hexUnit, 60);
              if (hexUnit.uid === plan.attacker.uid) {
                hexUnit.acted = true;
                hexUnit.moved = true;
              }
              // 若是從基地機庫強制出擊且存活的單位，若基地周圍有空地則自動部署於基地旁待機
              if (hexUnit.isForcedSortieFromHangar) {
                const isAllyHangar = HexWorld.hangar.some(h => h.uid === hexUnit.uid);
                const isEnemyHangar = HexWorld.enemyHangar.some(h => h.uid === hexUnit.uid);
                if (isAllyHangar || isEnemyHangar) {
                  const basePos = isAllyHangar ? ALLY_BASE_POS : ENEMY_BASE_POS;
                  const emptyAdj = getNeighbors(basePos.col, basePos.row).find(h => !getUnitAt(h.col, h.row));
                  if (emptyAdj) {
                    if (isAllyHangar) HexWorld.hangar = HexWorld.hangar.filter(h => h.uid !== hexUnit.uid);
                    if (isEnemyHangar) HexWorld.enemyHangar = HexWorld.enemyHangar.filter(h => h.uid !== hexUnit.uid);
                    hexUnit.col = emptyAdj.col;
                    hexUnit.row = emptyAdj.row;
                    hexUnit.moved = true;
                    hexUnit.acted = true;
                    hexUnit.isForcedSortieFromHangar = false;
                    HexWorld.units.push(hexUnit);
                    addHexLog(`🛡️ 【守城強制出擊展開】${hexUnit.name} 於基地旁 (${emptyAdj.col},${emptyAdj.row}) 展開防線待機！`, 'text-cyan-300');
                  }
                }
              }
            }
          });

          if (!plan.isBaseSiege) {
            const attackerStillAlive = HexWorld.units.find(u => u.uid === plan.attacker.uid);
            const defenderStillThere = getUnitAt(defenderCol, defenderRow);
            if (attackerStillAlive && !defenderStillThere) {
              attackerStillAlive.col = defenderCol;
              attackerStillAlive.row = defenderRow;
              addHexLog(`⚔️ 【推進佔領】${attackerStillAlive.name} 擊潰目標格敵軍，推進至 (${defenderCol},${defenderRow})！`, 'text-emerald-300');
            }
          }

          GameState.isHexLinkedBattle = false;
          GameState.activeEngagementPlan = null;
          HexWorld.pendingEngagement = null;
          selectHex(defenderCol, defenderRow, false, true);
        }

        if (GameState.returnToEncyclopediaOnBack) {
          GameState.returnToEncyclopediaOnBack = false;
          GameState.isWaitingForStart = false;
          GameState.isPaused = false;
          document.getElementById('battleReadyStartOverlay')?.classList.add('hidden');
          document.getElementById('battlePauseOverlay')?.classList.add('hidden');
          document.getElementById('timeUpOverlay')?.classList.add('hidden');
          if (!HexWorld.hasActiveMatch) {
            // 尚未開始任何戰局：絕不誤進背景六角棋盤，直接保持主選單並在上方開啟圖鑑
            document.getElementById('startMenuModal')?.classList.remove('hidden');
            syncResumeCurrentGameBtn();
            renderEncyclopediaGrid();
            document.getElementById('modalEncyclopedia')?.classList.remove('hidden');
            return;
          }
          switchLayer('hex');
          updateHexUi();
          renderBaseModalContent();
          renderEncyclopediaGrid();
          document.getElementById('modalEncyclopedia')?.classList.remove('hidden');
          return;
        }

        if (!HexWorld.hasActiveMatch) {
          document.getElementById('startMenuModal')?.classList.remove('hidden');
          syncResumeCurrentGameBtn();
          return;
        }

        switchLayer('hex');
        updateHexUi();
        renderBaseModalContent();

        if (HexWorld.isEnemyTurnRunning && !HexWorld.victoryAchieved) {
          updateEnemyTurnBanner(`🔴 接戰結算完畢，繼續執行剩餘敵方部隊行動 (尚餘 ${HexWorld.enemyTurnQueue ? HexWorld.enemyTurnQueue.length : 0} 員)...`);
          scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 600);
        } else if (!HexWorld.victoryAchieved && HexWorld.hasActiveMatch && typeof saveTurnAutosave === 'function') {
          saveTurnAutosave(true, { reason: 'post_battle' });
        }
      }

      document.getElementById('btnReturnHexFromBattle').addEventListener('click', () => {
        settleBattleBackToHexMap();
      });
      document.getElementById('btnBackHexQuick').addEventListener('click', () => {
        if (GameState.isHexLinkedBattle && !GameState.returnToEncyclopediaOnBack && !GameState.isTimeUp) {
          GameState.playerAutoAi = true;
          if (typeof syncBattleAutoAiBtn === 'function') syncBattleAutoAiBtn();
          return;
        }
        settleBattleBackToHexMap();
      });

      function initEntities(customRolePreset = 'ace', options = {}) {
        GameState.isHexLinkedBattle = false;
        clearBattleScheduledActions();
        GameState.entities = [];
        GameState.retiredEntities = [];
        GameState.allyReserveQueue = [];
        GameState.enemyReserveQueue = [];
        GameState.projectiles = [];
        GameState.floatingTexts = [];
        GameState.hitSparks = [];
        GameState.timeLeft = 60;
        GameState.timerAccum = 0;
        GameState.isTimeUp = false;
        GameState.wipeoutFrames = 0;
        GameState.wipeoutWinner = null;
        GameState.comboCount = 0;
        GameState.otgChainCount = 0;

        document.getElementById('timeUpOverlay').classList.add('hidden');
        document.getElementById('wipeoutBanner').classList.add('hidden');

        let playerOpts = {
          name: '[T3-1] 排球部重扣主將',
          club: '體育聯校・豪體會',
          role: 'ace',
          tier: 3,
          team: 'ally',
          isPlayer: true,
          x: 280,
          y: 365,
          facing: 1,
          maxHp: 155,
          atk: 24,
          def: 13,
          speed: 4.5,
          maxAmmo: 1, // 方案 1：T3 幹部每場限 1 發必殺技！
          hairColor: '#f43f5e',
          outfitColor: '#1d4ed8',
          accentColor: '#facc15',
          weaponType: 'bat'
        };

        if (customRolePreset === 'artillery') {
          playerOpts = {
            ...playerOpts,
            name: '[T3-3] 甲子園皇牌4棒 (人形砲兵)',
            role: 'artillery',
            maxHp: 120,
            atk: 27,
            def: 10,
            speed: 3.6,
            maxAmmo: 2,
            hairColor: '#facc15',
            outfitColor: '#be123c'
          };
        } else if (customRolePreset === 'cc') {
          playerOpts = {
            ...playerOpts,
            name: '[T2-1] 紙箱機甲長髮娘 (高防控場)',
            club: '極限 Cosplay 研',
            role: 'cc',
            tier: 2,
            maxHp: 165,
            atk: 14,
            def: 16,
            speed: 3.8,
            maxAmmo: 1,
            hairColor: '#e879f9',
            outfitColor: '#b45309'
          };
        } else if (customRolePreset === 'maid') {
          playerOpts = { ...playerOpts, name: '[T3-1] 特等戰鬥女僕長 (反差殺手)', club: '極限 Cosplay 研', role: 'ace', tier: 3, maxHp: 150, atk: 27, def: 13, speed: 4.7, maxAmmo: 1 };
        } else if (customRolePreset === 'soccer') {
          playerOpts = { ...playerOpts, name: '[T2-3] 足球皇牌自由人 (抽射砲兵)', club: '體育聯校・豪體會', role: 'artillery', tier: 2, maxHp: 115, atk: 24, def: 9, speed: 4.2, maxAmmo: 1 };
        } else if (customRolePreset === 'cello') {
          playerOpts = { ...playerOpts, name: '[T3-2] 哥德黑蘿莉・大提琴琴魔', club: '極限 Cosplay 研', role: 'cc', tier: 3, maxHp: 175, atk: 24, def: 16, speed: 3.7, maxAmmo: 1 };
        } else if (customRolePreset === 'magigirl') {
          playerOpts = { ...playerOpts, name: '[T4-1] 滅世級・終極魔法少女', club: '極限 Cosplay 研', role: 'ace', tier: 4, maxHp: 205, atk: 33, def: 17, speed: 4.6, maxAmmo: 2 };
        } else if (customRolePreset === 'ninja') {
          playerOpts = { ...playerOpts, name: '[T3-1] 暗部影踏上忍', club: '傳統和風・神樂組', role: 'ace', tier: 3, maxHp: 145, atk: 26, def: 12, speed: 4.9, maxAmmo: 1 };
        } else if (customRolePreset === 'miko') {
          playerOpts = { ...playerOpts, name: '[T2-3] 弓道百步穿楊巫女', club: '傳統和風・神樂組', role: 'artillery', tier: 2, maxHp: 110, atk: 25, def: 9, speed: 3.8, maxAmmo: 1 };
        } else if (customRolePreset === 'tuba') {
          playerOpts = { ...playerOpts, name: '[T2-3] 管樂部巨大低音號手', club: '學生會・星耀演藝聯盟', role: 'artillery', tier: 2, maxHp: 120, atk: 25, def: 10, speed: 3.5, maxAmmo: 1 };
        } else if (customRolePreset === 'track') {
          playerOpts = { ...playerOpts, name: '[T1-1] 田徑長跑學妹 (跑步短褲)', club: '體育聯校・豪體會', role: 'scout', tier: 1, maxHp: 100, atk: 16, def: 9, speed: 5.2, maxAmmo: 1 };
        } else if (customRolePreset === 'chem') {
          playerOpts = { ...playerOpts, name: '[T2-3] 化學曼陀珠火箭娘 (砲兵)', club: '極限 Cosplay 研', role: 'artillery', tier: 2, maxHp: 115, atk: 26, def: 9, speed: 3.8, maxAmmo: 1 };
        } else if (customRolePreset === 'iaido') {
          playerOpts = { ...playerOpts, name: '[T3-2] 居合拔刀名家學姐', club: '傳統和風・神樂組', role: 'ace', tier: 3, maxHp: 160, atk: 27, def: 14, speed: 4.5, maxAmmo: 1 };
        } else if (customRolePreset === 'fox') {
          playerOpts = { ...playerOpts, name: '[T4-1] 神樂總長・九尾狐火巫女', club: '傳統和風・神樂組', role: 'ace', tier: 4, maxHp: 200, atk: 32, def: 17, speed: 4.6, maxAmmo: 2 };
        } else if (customRolePreset === 'president') {
          playerOpts = { ...playerOpts, name: '[T4-1] 首席學生會長', club: '學生會・星耀演藝聯盟', role: 'ace', tier: 4, maxHp: 210, atk: 32, def: 18, speed: 4.5, maxAmmo: 2 };
        } else if (customRolePreset === 'guitar') {
          playerOpts = { ...playerOpts, name: '[T3-2] 搖滾吉他主唱・爆音姬', club: '學生會・星耀演藝聯盟', role: 'ace', tier: 3, maxHp: 150, atk: 25, def: 13, speed: 4.3, maxAmmo: 1 };
        } else if (customRolePreset === 'bus') {
          playerOpts = { ...playerOpts, name: '[T3-4] 武裝校隊校巴 (魔導載具)', club: '體育聯校・豪體會', role: 'vehicle', isVehicle: true, tier: 3, maxHp: 230, atk: 22, def: 17, speed: 3.8, maxAmmo: 2 };
        }

                const ROLE_ALIAS_MAP = {
          ace: 'volleyball_ace',
          artillery: 'baseball_artillery',
          cc: 'cardboard_mecha',
          maid: 'combat_maid',
          soccer: 'soccer_libero_artillery',
          cello: 'goth_lolita_cello',
          magigirl: 'magical_girl_ace',
          ninja: 'kunoichi_ninja',
          miko: 'archery_artillery',
          tuba: 'sousaphone_artillery',
          track: 'track_runner',
          chem: 'chem_rocket_artillery',
          iaido: 'iaido_swordswoman',
          fox: 'shrine_fox_ace',
          president: 'student_president',
          guitar: 'rock_guitarist',
          bus: 'vehicle_sports_bus'
        };
        const resolvedKey = ROLE_ALIAS_MAP[customRolePreset] || customRolePreset || 'volleyball_ace';
        Object.entries(FACTIONS).forEach(([fKey, fac]) => {
          fac.roster.forEach(r => {
            const spKey = getUnitSpriteKey({ factionKey: fKey, ...r, isVehicle: r.role === 'vehicle' });
            if (spKey === resolvedKey) {
              const isVeh = r.role === 'vehicle';
              playerOpts = {
                ...playerOpts,
                name: `[${r.code}] ${r.name}`,
                rawName: r.name,
                club: fac.name,
                role: r.role,
                tier: r.tier,
                maxHp: r.hp,
                hp: r.hp,
                atk: r.atk + fac.atkBonus,
                def: r.def + fac.defBonus,
                speed: r.battleSpeed || (isVeh ? 4.2 : (r.role === 'scout' ? 5.0 : (r.role === 'ace' ? 4.5 : 4.0))),
                maxAmmo: r.ultAmmo !== undefined ? r.ultAmmo : (r.role === 'vehicle' ? 3 : (r.tier >= 4 ? 2 : (r.tier >= 2 ? 1 : 0))),
                ammo: r.ultAmmo !== undefined ? r.ultAmmo : (r.role === 'vehicle' ? 3 : (r.tier >= 4 ? 2 : (r.tier >= 2 ? 1 : 0))),
                hairColor: fac.colors.hair,
                outfitColor: fac.colors.outfit,
                accentColor: fac.colors.accent,
                isVehicle: isVeh,
                isGiantTank: isVeh,
                spriteKey: spKey,
                artKey1Mode: r.artKey1Mode || null,
                uSkillStyle: r.uSkillStyle || 'single',
                skillTrait: r.skillTrait,
                kSkillName: r.kSkillName
              };
            }
          });
        });
        const player = new Fighter(playerOpts);
        
        GameState.cameraX = player.x;

        GameState.codexPlayerKey = resolvedKey;
        GameState.codexEnemyKey = (options && options.enemySpriteKey) ? options.enemySpriteKey : 'random';
        GameState.entities.push(player);
        if (options && options.includeAlly === true) {
          const ally = new Fighter({
            name: '[T2-2] 弓道特等射手 (友軍AI)',
            club: '傳統和風・神樂組',
            role: 'ranged',
            skillTrait: 'parabola_aoe',
            kSkillName: '🏹曲射破魔矢・地板爆裂陣',
            tier: 2,
            team: 'ally',
            isPlayer: false,
            x: 160,
            y: 425,
            facing: 1,
            maxHp: 280,
            atk: 14,
            def: 9,
            speed: 3.6,
            maxAmmo: 1,
            hairColor: '#38bdf8',
            outfitColor: '#dc2626',
            accentColor: '#fef08a',
            weaponType: 'talisman'
          });
          GameState.entities.push(ally);
        }
        spawnCodexEnemyFighter(GameState.codexEnemyKey, 550, 365);
        updateHud();
        showBattleReadyOverlay();
      }

      // 綁定 2.5D 職階快速切換按鈕
      document.getElementById('btnRoleTestAce').addEventListener('click', () => {
        initEntities('ace');
        VerifyState.mark('v2_combo');
      });
      document.getElementById('btnRoleTestArtillery').addEventListener('click', () => {
        initEntities('artillery');
        VerifyState.mark('v2_combo');
      });
      document.getElementById('btnRoleTestCC').addEventListener('click', () => {
        initEntities('cc');
        VerifyState.mark('v2_combo');
      });
      document.getElementById('btnRoleTestMaid').addEventListener('click', () => {
        initEntities('maid');
        VerifyState.mark('v2_combo');
      });
      
      (function initSandboxVersusControls() {
        const pSel = document.getElementById('selSandboxSpriteCharacter');
        const eSel = document.getElementById('selSandboxEnemyCharacter');
        if (pSel && eSel) {
          eSel.innerHTML = pSel.innerHTML;
          eSel.value = 'student_president';
          eSel.addEventListener('change', (e) => {
            const targetKey = e.target.value;
            let matchedFac = 'prefect', matchedSpec = null;
            Object.entries(FACTIONS).forEach(([fKey, fac]) => {
              fac.roster.forEach(r => {
                const spKey = getUnitSpriteKey({ factionKey: fKey, ...r, isVehicle: r.role === 'vehicle' });
                if (spKey === targetKey) {
                  matchedFac = fKey;
                  matchedSpec = r;
                }
              });
            });
            if (!matchedSpec) return;
            const facObj = FACTIONS[matchedFac] || FACTIONS.prefect;
            const isVeh = matchedSpec.role === 'vehicle';
            const wasP2 = GameState.isLocal2P;
            GameState.entities = GameState.entities.filter(ent => ent.team !== 'enemy');
            const newEnemy = new Fighter({
              name: `[${matchedSpec.code}] ${matchedSpec.name}`,
              rawName: matchedSpec.name,
              club: facObj.name,
              role: matchedSpec.role,
              tier: matchedSpec.tier,
              team: 'enemy',
              isPlayer: false,
              x: 560,
              y: 365,
              facing: -1,
              maxHp: matchedSpec.hp,
              hp: matchedSpec.hp,
              atk: matchedSpec.atk + facObj.atkBonus,
              def: matchedSpec.def + facObj.defBonus,
              speed: matchedSpec.battleSpeed || (isVeh ? 4.2 : 4.2),
              maxAmmo: matchedSpec.ultAmmo !== undefined ? matchedSpec.ultAmmo : (isVeh ? 3 : (matchedSpec.tier >= 4 ? 2 : (matchedSpec.tier >= 2 ? 1 : 0))),
              ammo: matchedSpec.ultAmmo !== undefined ? matchedSpec.ultAmmo : (isVeh ? 3 : (matchedSpec.tier >= 4 ? 2 : (matchedSpec.tier >= 2 ? 1 : 0))),
              hairColor: facObj.colors.hair,
              outfitColor: facObj.colors.outfit,
              accentColor: facObj.colors.accent,
              isVehicle: isVeh,
              isGiantTank: isVeh,
              spriteKey: targetKey,
              artKey1Mode: matchedSpec.artKey1Mode || null,
              uSkillStyle: matchedSpec.uSkillStyle || 'single',
              skillTrait: matchedSpec.skillTrait,
              kSkillName: matchedSpec.kSkillName
            });
            if (wasP2) newEnemy.isPlayer2 = true;
            GameState.entities.push(newEnemy);
            addFloatingText(newEnemy.x, newEnemy.y - 80, `🎯 已切換敵方為：${newEnemy.name}`, '#fb7185', 15);
            updateHud();
            if (GameState.isWaitingForStart) showBattleReadyOverlay();
          });
        }

        document.getElementById('btnRemoveAllySandbox')?.addEventListener('click', () => {
          const before = GameState.entities.length;
          GameState.entities = GameState.entities.filter(e => !(e.team === 'ally' && !e.isPlayer));
          const removed = before - GameState.entities.length;
          const p = getPlayer();
          if (p) addFloatingText(p.x, p.y - 80, removed > 0 ? `➖ 已移除 ${removed} 名友軍 AI（1v1 對決）` : '目前場上已無額外友軍 AI', '#38bdf8', 14);
          updateHud();
          if (GameState.isWaitingForStart) showBattleReadyOverlay();
        });

        document.getElementById('btnAddAllySandbox')?.addEventListener('click', () => {
          if (GameState.entities.length >= 7) {
            const p = getPlayer();
            if (p) addFloatingText(p.x, p.y - 80, '⚠️ 同屏人數已達上限 7 人！', '#f43f5e', 14);
            return;
          }
          const ally = new Fighter({
            name: '[T2-2] 弓道特等射手 (友軍AI)',
            club: '傳統和風・神樂組',
            role: 'ranged',
            skillTrait: 'parabola_aoe',
            kSkillName: '🏹曲射破魔矢・地板爆裂陣',
            tier: 2,
            team: 'ally',
            isPlayer: false,
            spriteKey: 'shrine_miko',
            x: 160,
            y: 410,
            facing: 1,
            maxHp: 280,
            atk: 14,
            def: 9,
            speed: 3.6,
            maxAmmo: 1,
            ammo: 1,
            hairColor: '#38bdf8',
            outfitColor: '#dc2626',
            accentColor: '#fef08a',
            weaponType: 'talisman'
          });
          GameState.entities.push(ally);
          addFloatingText(ally.x, ally.y - 80, '➕ 已補回友軍 AI！', '#34d399', 14);
          updateHud();
          if (GameState.isWaitingForStart) showBattleReadyOverlay();
        });
      })();

      document.getElementById('selSandboxSpriteCharacter').addEventListener('change', (e) => {
        initEntities(e.target.value);
        VerifyState.mark('v2_combo');
      });

      function getAllCodexUnits() {
        const list = [];
        ['sports', 'shrine', 'mech', 'prefect'].forEach(fKey => {
          const fac = FACTIONS[fKey];
          if (!fac || !fac.roster) return;
          const facShort = fac.name.split('・')[1] || fac.name;
          fac.roster.forEach(r => {
            const spKey = getUnitSpriteKey({ factionKey: fKey, ...r, isVehicle: r.role === 'vehicle' });
            list.push({ fKey, fac, facShort, spec: r, spKey });
          });
        });
        return list;
      }

      function buildCodexEnemyOptionsHtml(selectedKey = 'random') {
        const facNames = { sports: '豪體會', shrine: '神樂組', mech: '極限Cos研', prefect: '學生會' };
        let out = `<option value="random"${(!selectedKey || selectedKey === 'random') ? ' selected' : ''}>🎲 隨機敵方單位（68單位隨機）</option>`;
        ['sports', 'shrine', 'mech', 'prefect'].forEach(fKey => {
          const fac = FACTIONS[fKey];
          if (!fac || !fac.roster) return;
          out += `<optgroup label="${facNames[fKey] || fac.name}">`;
          fac.roster.forEach(r => {
            const spKey = getUnitSpriteKey({ factionKey: fKey, ...r, isVehicle: r.role === 'vehicle' });
            const sel = selectedKey === spKey ? ' selected' : '';
            out += `<option value="${spKey}"${sel}>[${r.code}] ${r.name} (HP:${r.hp})</option>`;
          });
          out += `</optgroup>`;
        });
        return out;
      }

      function spawnCodexEnemyFighter(enemyKey = 'random', x = 550, y = 365) {
        const allUnits = getAllCodexUnits();
        let picked = null;
        if (enemyKey && enemyKey !== 'random') {
          picked = allUnits.find(u => u.spKey === enemyKey) || null;
        }
        if (!picked && allUnits.length > 0) {
          picked = allUnits[Math.floor(Math.random() * allUnits.length)];
        }
        if (!picked) {
          return spawnEnemyUnit(x, y, true);
        }
        const { fac, spec: r, spKey } = picked;
        const isVeh = r.role === 'vehicle';
        const enemy = new Fighter({
          name: `[${r.code}] ${r.name}`,
          rawName: r.name,
          club: fac.name,
          role: r.role,
          tier: r.tier,
          team: 'enemy',
          isPlayer: false,
          x,
          y,
          facing: -1,
          maxHp: r.hp,
          hp: r.hp,
          atk: r.atk + (fac.atkBonus || 0),
          def: r.def + (fac.defBonus || 0),
          speed: r.battleSpeed || (isVeh ? 4.2 : (r.role === 'scout' ? 5.0 : (r.role === 'ace' ? 4.5 : 4.0))),
          maxAmmo: r.ultAmmo !== undefined ? r.ultAmmo : (isVeh ? 3 : (r.tier >= 4 ? 2 : (r.tier >= 2 ? 1 : 0))),
          ammo: r.ultAmmo !== undefined ? r.ultAmmo : (isVeh ? 3 : (r.tier >= 4 ? 2 : (r.tier >= 2 ? 1 : 0))),
          hairColor: fac.colors.hair,
          outfitColor: fac.colors.outfit,
          accentColor: fac.colors.accent,
          isVehicle: isVeh,
          isGiantTank: isVeh,
          spriteKey: spKey,
          artKey1Mode: r.artKey1Mode || null,
          uSkillStyle: r.uSkillStyle || 'single',
          skillTrait: r.skillTrait,
          kSkillName: r.kSkillName
        });
        enemy.isPrimaryTarget = true;
        GameState.entities.push(enemy);
        GameState.wipeoutFrames = 0;
        GameState.wipeoutWinner = null;
        document.getElementById('wipeoutBanner')?.classList.add('hidden');
        return enemy;
      }

      function spawnEnemyUnit(x, y, isPrimary = false) {
        if (GameState.entities.length >= 7) {
          const p = getPlayer();
          addFloatingText(p ? p.x : GameState.cameraX, 210, '⚠️ 同屏人數已達上限 (7/7)！', '#fbbf24', 16);
          return null;
        }
        const armorMode = GameState.enemyArmorMode || 'normal';
        const isTank = armorMode === 'tank';
        const isHeavy = armorMode === 'heavy';
        const enemyCount = GameState.entities.filter(e => e.team === 'enemy').length + 1;
        const player = getPlayer();
        const baseX = player ? player.x : GameState.cameraX;
        const spawnX = x !== undefined ? x : wrapX(baseX + 240 + (Math.random() * 140 - 50));

        const enemy = new Fighter({
          name: isTank
            ? `[T4-2] 演劇部總導演 #${enemyCount}`
            : (isHeavy ? `[T3-1] 排球部重扣主將 #${enemyCount}` : `[T1-1] 學生會傳令書記生 #${enemyCount}`),
          club: '學生會・星耀演藝聯盟',
          role: isTank ? 'cc' : (isHeavy ? 'ace' : 'scout'),
          tier: isTank ? 4 : (isHeavy ? 3 : 1),
          team: 'enemy',
          isPlayer: false,
          x: spawnX,
          y: y !== undefined ? y : 290 + Math.random() * 170,
          facing: -1,
          maxHp: isTank ? 1000 : (isHeavy ? 650 : 285),
          atk: isTank ? 28 : (isHeavy ? 32 : 17),
          def: isTank ? 45 : (isHeavy ? 25 : 8),
          speed: isTank ? 3.3 : (isHeavy ? 4.5 : 5.2),
          hairColor: isTank ? '#c084fc' : '#a855f7',
          outfitColor: isTank ? '#881337' : '#334155',
          accentColor: '#f43f5e',
          weaponType: 'baton',
          isVehicle: false,
          isGiantTank: false,
          spriteKey: isTank ? 'drama_director' : (isHeavy ? 'volleyball_ace' : 'council_secretary')
        });
        enemy.isPrimaryTarget = isPrimary;
        GameState.entities.push(enemy);

        GameState.wipeoutFrames = 0;
        GameState.wipeoutWinner = null;
        document.getElementById('wipeoutBanner').classList.add('hidden');

        updateHud();
        return enemy;
      }

      function addFloatingText(worldX, y, text, color = '#ffffff', size = 16) {
        GameState.floatingTexts.push({
          x: wrapX(worldX),
          y,
          vy: -1.7,
          text,
          color,
          size,
          alpha: 1.0,
          life: 48
        });
      }

      function inferVfxKeyFromColorAndRadius(color, radius, isBurst, customKey = null) {
        if (customKey && VFX_SPRITE_IMGS[customKey]) return customKey;
        const c = (color || '').toLowerCase();
        if (c === '#34d399' || c === '#10b981') return radius >= 80 ? 'vfx_shield_dome' : 'vfx_hit_starburst';
        if (c === '#f59e0b' || c === '#fbbf24') return isBurst ? 'vfx_explosion_heavy' : 'vfx_hit_starburst';
        if (c === '#a855f7') return 'vfx_gravity_vortex';
        if (c === '#e879f9') return isBurst ? 'vfx_magic_star' : 'vfx_slash_sakura';
        if (c === '#c084fc') return isBurst ? 'vfx_sonic_symphony' : 'vfx_slash_royal';
        if (c === '#38bdf8' || c === '#22d3ee') return isBurst ? 'vfx_lightning_cross' : 'vfx_slash_sakura';
        if (c === '#2dd4bf') return 'vfx_explosion_heavy';
        if (c === '#f43f5e' || c === '#fb7185' || c === '#ef4444') return isBurst ? 'vfx_slash_crimson' : 'vfx_hit_starburst';
        return isBurst ? 'vfx_explosion_heavy' : 'vfx_hit_starburst';
      }

      function addHitSpark(worldX, y, color = '#facc15', radius = 28, isBurst = false, vfxKey = null) {
        const chosenVfx = inferVfxKeyFromColorAndRadius(color, radius, isBurst, vfxKey);
        GameState.hitSparks.push({
          x: wrapX(worldX),
          y,
          color,
          radius,
          maxRadius: isBurst ? Math.max(96, radius) : Math.max(42, radius * 1.45),
          life: isBurst ? 22 : 13,
          maxLife: isBurst ? 22 : 13,
          isBurst,
          vfxKey: chosenVfx,
          rot: (Math.random() - 0.5) * 0.65
        });
      }

      function getPlayer() {
        return GameState.entities.find(e => e.isPlayer);
      }

      function isUnitDisabled(unit) {
        return !unit || unit.state === 'KO' || unit.state === 'AIRBORNE' || unit.state === 'HURT' || unit.state === 'STUNNED' || unit.state === 'WHIFF';
      }

      // =====================================================================
      // [J 鍵] 弱攻擊：
      // - 砲兵 (artillery)：笨拙推擋（低傷抓癢、慢速）
      // - 控場型 (cc)：低傷道具敲擊
      // - 一般近戰/王牌：流暢 3 段連擊
      // =====================================================================
      function triggerLightAttack(unit) {
        if (isUnitDisabled(unit) || unit.state === 'ATTACK' || unit.isBaseFortress) return;
        // 砲兵 1 鍵副武裝：近身應急推擋(低傷0%破甲) 或 遠程穿甲副武裝(45%破甲，但近身95px內受死角減傷)
        if (unit.role === 'artillery') {
          const mode1 = unit.artKey1Mode || (unit.tier >= 3 ? 'rapid_volley' : null);
          if (!mode1) {
            if (unit.isPlayer) {
              addFloatingText(unit.x, unit.y - 72, '🔒 此砲兵無 1 鍵副武裝！請保持距離使用 [2鍵穿甲重砲]（注意被近身單兵極度吃虧）！', '#94a3b8', 14);
              Sfx.play('clink');
            }
            return;
          }
          if (unit.attackCd > 0) return;
          const rangedTierBonus = Math.round((unit.tier || 2) * 1.5);
          const tierScale = (unit.tier || 2) * 2;
          const sharedGroup = new Map();

          if (mode1 === 'bat_counter' || mode1 === 'drum_shock') {
            unit.state = 'ATTACK';
            unit.stateTimer = 18;
            unit.attackCd = 48;
            unit.squashX = 1.16;
            unit.squashY = 0.86;
            Sfx.play('punch1');
            const hitX = wrapX(unit.x + unit.facing * 48);
            addHitSpark(hitX, unit.y - 34, '#fb7185', 44, false);
            addFloatingText(unit.x, unit.y - 74, mode1 === 'bat_counter' ? '⚔️ 1鍵：球棒近身應急推擋(低傷)！' : '⚔️ 1鍵：定音鼓應急推擋(低傷)！', '#fb7185', 14);
            performMeleeHitCheck(unit, {
              hitX,
              hitRangeX: 68,
              movePower: 4 + tierScale,
              armorPen: 0,
              skillLabel: mode1 === 'bat_counter' ? '球棒應急推擋(0%破甲)' : '定音鼓應急推擋(0%破甲)',
              isHeavyControl: false,
              isFinisher: true,
              knockbackX: unit.facing * 4.2,
              launchZ: 0
            });
            return;
          }

          // 砲兵遠攻副模式 (rapid_volley / talisman_fan / snipe_pierce / beam_burst / symphony_wave) -> 享有 45% 破甲，但近身 95px 內受死角減傷
          unit.state = 'ATTACK';
          unit.stateTimer = 16;
          unit.attackCd = 44;
          Sfx.play('shoot_light');

          if (mode1 === 'talisman_fan' || mode1 === 'symphony_wave') {
            addFloatingText(unit.x, unit.y - 74, mode1 === 'talisman_fan' ? '🏹 1鍵：三連破魔符(破甲45%)！' : '🏹 1鍵：交響穿甲音符(破甲45%)！', '#38bdf8', 14);
            [-1.3, 0, 1.3].forEach(vyOff => {
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 34),
                y: unit.y,
                z: 32,
                vx: unit.facing * 9.6,
                vy: vyOff,
                radius: 9,
                movePower: 4 + rangedTierBonus,
                armorPen: 0.45,
                artilleryDeadzone: true,
                burstGroup: sharedGroup,
                multiHitDecay: 0.40,
                skillLabel: mode1 === 'talisman_fan' ? '散射破魔符(破甲45%)' : '交響穿甲音符(破甲45%)',
                color: '#38bdf8',
                pierce: false,
                isHoming: false,
                isHeavyControl: false,
                hitIds: new Set(),
                life: 88
              });
            });
            return;
          }

          if (mode1 === 'snipe_pierce') {
            addFloatingText(unit.x, unit.y - 74, '🏹 1鍵：高速貫穿狙擊矢(破甲45%)！', '#22d3ee', 14);
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 38),
              y: unit.y,
              z: 32,
              vx: unit.facing * 12.4,
              vy: 0,
              radius: 10,
              movePower: 8 + rangedTierBonus,
              armorPen: 0.45,
              artilleryDeadzone: true,
              burstGroup: sharedGroup,
              multiHitDecay: 0.50,
              skillLabel: '貫穿狙擊矢(破甲45%)',
              color: '#22d3ee',
              pierce: true,
              isHoming: false,
              isHeavyControl: false,
              hitIds: new Set(),
              life: 85
            });
            return;
          }

          if (mode1 === 'beam_burst') {
            addFloatingText(unit.x, unit.y - 74, '🏹 1鍵：雙軌電磁脈衝(破甲45%)！', '#e879f9', 14);
            [-0.9, 0.9].forEach(vyOff => {
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 36),
                y: unit.y,
                z: 32,
                vx: unit.facing * 9.8,
                vy: vyOff,
                radius: 10,
                movePower: 6 + rangedTierBonus,
                armorPen: 0.45,
                artilleryDeadzone: true,
                burstGroup: sharedGroup,
                multiHitDecay: 0.45,
                skillLabel: '雙軌電磁脈衝(破甲45%)',
                color: '#e879f9',
                pierce: false,
                isHoming: false,
                isHeavyControl: false,
                hitIds: new Set(),
                life: 90
              });
            });
            return;
          }

          addFloatingText(unit.x, unit.y - 74, '🏹 1鍵：高速穿甲壓制球(破甲45%)！', '#38bdf8', 14);
          [0, 1].forEach(idx => {
            scheduleBattleAction(idx * 75, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 36),
                y: unit.y,
                z: 32,
                vx: unit.facing * 10.6,
                vy: 0,
                radius: 9,
                movePower: 5 + rangedTierBonus,
                armorPen: 0.45,
                artilleryDeadzone: true,
                burstGroup: sharedGroup,
                multiHitDecay: 0.45,
                skillLabel: `穿甲壓制球(${idx + 1})`,
                color: '#38bdf8',
                pierce: false,
                isHoming: false,
                isHeavyControl: false,
                hitIds: new Set(),
                life: 90
              });
            });
          });
          return;
        }
        if (unit.attackCd > 0) return;

        if (unit.comboWindow > 0 && unit.comboStep < 3) {
          unit.comboStep += 1;
        } else {
          unit.comboStep = 1;
        }

        const isFinisher = unit.comboStep === 3;
        const isCcTank = unit.role === 'cc';
        const isAss = unit.role === 'assassin';
        const isRanged = unit.role === 'ranged';
        const isScout = unit.role === 'scout';
        const isVeh = unit.isVehicle || unit.role === 'vehicle';

        unit.state = 'ATTACK';
        unit.stateTimer = isFinisher ? (isCcTank ? 20 : 16) : (isCcTank ? 15 : 12);
        unit.comboWindow = 56;
        // 【v2.6 核心修正】
        // 1. 徹底廢除坦克 (cc) 的「防禦轉攻擊」隱藏公式與載具額外噸位加成，改以純基礎 ATK 計算！
        // 2. 收回氾濫破甲：僅刺客 (assassin) 近戰擁有 50% 破甲；坦克、近戰、皇牌、斥候、遠攻、載具近戰一律 0% 破甲！
        unit.attackCd = isCcTank
          ? (isFinisher ? 32 : 18)
          : (isRanged ? (isFinisher ? 34 : 20) : (isAss ? (isFinisher ? 24 : 12) : (isFinisher ? 27 : 14)));

        const tierScale = (unit.tier || 1) * 2;
        let movePower = isFinisher ? 16 + tierScale : 8 + tierScale;
        if (isCcTank) {
          movePower = isFinisher ? 9 + tierScale : 4 + tierScale;
        } else if (isAss) {
          movePower = isFinisher ? 20 + tierScale : 10 + tierScale;
        } else if (isScout) {
          movePower = isFinisher ? 12 + tierScale : 6 + tierScale;
        } else if (isRanged) {
          movePower = isFinisher ? 5 + tierScale : 2 + tierScale;
        } else if (isVeh) {
          movePower = isFinisher ? 12 + tierScale : 6 + tierScale;
        }

        const armorPen = isAss ? 0.50 : 0;
        const skillLabel = isCcTank
          ? `重盾基礎揮擊第${unit.comboStep}段(0%破甲)`
          : (isAss
              ? `刺客破甲斬第${unit.comboStep}段(50%破甲)`
              : (isVeh ? `補給車體衝撞第${unit.comboStep}段(0%破甲)` : `近身格鬥第${unit.comboStep}段(0%破甲)`));

        Sfx.play(isFinisher ? 'punch3' : 'punch1');

        unit.x = wrapX(unit.x + unit.facing * (isFinisher ? 14 : 7));
        unit.squashX = 1.16;
        unit.squashY = 0.88;

        const hitX = wrapX(unit.x + unit.facing * 56);
        const hitRangeX = isFinisher ? 74 : 60;

        addHitSpark(hitX, unit.y - unit.z - 36, isAss ? '#c084fc' : (isFinisher ? '#fbbf24' : '#38bdf8'), isFinisher ? 40 : 24, false);

        performMeleeHitCheck(unit, {
          hitX,
          hitRangeX,
          movePower,
          armorPen,
          skillLabel,
          isHeavyControl: false,
          isFinisher,
          knockbackX: unit.facing * (isFinisher ? 4.5 : 1.4),
          launchZ: 0
        });
      }

      // =====================================================================
      // [3 鍵 / K 鍵] v2.6 純六圍與七大兵種平衡版：
      // - 廢除坦克防轉攻，改為純基礎 ATK 控場震暈
      // - 僅「砲兵 (artillery)」與「刺客 (assassin)」擁有 55% 高破甲，其餘兵種一律 0% 破甲！
      // =====================================================================
      function triggerHeavyBurst(unit) {
        if (!unit || unit.state === 'KO' || unit.state === 'WHIFF' || unit.isBaseFortress) return;

        const trait = unit.skillTrait || (unit.isVehicle ? 'vehicle' : (unit.role === 'artillery' ? 'pointblank' : (unit.role === 'cc' ? 'cc' : 'charge')));
        const kName = unit.kSkillName || '專屬特色戰技';
        const tierScale = (unit.tier || 2) * 2;
        const rangedTierScale = Math.round((unit.tier || 2) * 1.5);
        const rolePen = unit.role === 'assassin' ? 0.50 : (unit.role === 'artillery' ? 0.35 : 0);
        const penLabel = unit.role === 'assassin' ? '破甲50%' : (unit.role === 'artillery' ? '破甲35%' : '0%破甲');

        if (unit.skillKCd > 0) {
          if (unit.isPlayer) {
            const sec = (unit.skillKCd / 60).toFixed(1);
            addFloatingText(unit.x, unit.y - 75, `⏳ ${kName} 戰術冷卻中 (${sec}s)！`, '#fbbf24', 14);
            Sfx.play('clink');
          }
          return;
        }

        // 特性 1：砲兵 3 鍵依四大社團差異化 (統一 8.5秒 = 510幀長CD・破甲35%・維持近戰走位反制空間)
        if (trait === 'pointblank' || (unit.role === 'artillery' && !['homing_low', 'parabola_aoe', 'fan_barrage'].includes(trait))) {
          const aFac = unit.factionKey || 'sports';
          unit.skillKCd = 510;
          unit.state = 'ATTACK';
          unit.stateTimer = 28;
          unit.squashX = 0.84;
          unit.squashY = 1.20;
          Sfx.play('artillery');
          GameState.screenShake = 7;
          VerifyState.mark('v2_combo');

          if (aFac === 'shrine') {
            // 神樂組：後躍 65px 並在原地埋設 0.6s 延遲起爆符（近戰停步可閃、追臉踩雷）
            unit.attackCd = 42;
            const mineX = unit.x;
            const mineY = unit.y;
            unit.x = wrapX(unit.x - unit.facing * 65);
            addFloatingText(unit.x, unit.y - 84, `🧨 ${kName}！(後躍埋設0.6s延遲起爆符)`, '#fb7185', 15);
            addHitSpark(mineX, mineY - 24, '#f43f5e', 48, false);
            scheduleBattleAction(600, () => {
              if (GameState.isTimeUp || activeLayer !== 'battle') return;
              Sfx.play('artillery');
              addHitSpark(mineX, mineY - 32, '#f97316', 96, true);
              GameState.entities.forEach(target => {
                if (target.team === unit.team || target.state === 'KO') return;
                if (Math.abs(shortestDeltaX(mineX, target.x)) <= 95 && Math.abs(target.y - mineY) <= WORLD.zHitTolerance + 22) {
                  applyHitToTarget(unit, target, {
                    movePower: 26 + tierScale, armorPen: 0.35, skillLabel: `${kName}(延遲起爆)`,
                    isHeavyControl: true, knockbackX: (shortestDeltaX(mineX, target.x) >= 0 ? 1 : -1) * 8.0, launchZ: 5.5
                  });
                }
              });
            });
          } else if (aFac === 'mech') {
            // 極限Cos研：短中距 175px 過載噴發，施放後有 0.65s 過熱硬直給近戰抓破綻
            unit.attackCd = 64;
            const blastX = wrapX(unit.x + unit.facing * 95);
            addFloatingText(unit.x, unit.y - 84, `⚡ ${kName}！(175px過載噴發・過熱硬直)`, '#38bdf8', 15);
            addHitSpark(blastX, unit.y - 34, '#38bdf8', 92, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(unit.x, target.x) * unit.facing;
              const dy = Math.abs(target.y - unit.y);
              if (dx >= 10 && dx <= 175 && dy <= WORLD.zHitTolerance + 14) {
                const isCloseTarget = dx < 85 && (target.role === 'scout' || target.role === 'assassin' || target.role === 'melee' || target.role === 'ace');
                applyHitToTarget(unit, target, {
                  movePower: 27 + tierScale, armorPen: 0.35, damageScale: isCloseTarget ? 0.62 : 1.0,
                  skillLabel: kName, isHeavyControl: true, knockbackX: unit.facing * 7.5, launchZ: 4.5
                });
              }
            });
          } else if (aFac === 'prefect') {
            // 學生會：前方 115px 扇形重低音震退波（傷害略低、附帶 0.8s 短震懾防貼臉）
            unit.attackCd = 44;
            const blastX = wrapX(unit.x + unit.facing * 60);
            addFloatingText(unit.x, unit.y - 84, `🎺 ${kName}！(扇形重低音震退・0.8s震懾)`, '#c084fc', 15);
            addHitSpark(blastX, unit.y - 34, '#c084fc', 96, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(unit.x, target.x) * unit.facing;
              const dy = Math.abs(target.y - unit.y);
              if (dx >= -10 && dx <= 118 && dy <= WORLD.zHitTolerance + 30) {
                applyHitToTarget(unit, target, {
                  movePower: 22 + tierScale, armorPen: 0.35, skillLabel: kName,
                  isStunCC: true, stunFrames: 48, knockbackX: unit.facing * 8.5, launchZ: 0
                });
              }
            });
          } else {
            // 豪體會：極窄 90px 全壘打超強擊飛重砲（轟飛半個螢幕，但空揮硬直長）
            unit.attackCd = 52;
            const blastX = wrapX(unit.x + unit.facing * 48);
            addFloatingText(unit.x, unit.y - 84, `⚾ ${kName}！(窄距全壘打超遠轟飛)`, '#fbbf24', 15);
            addHitSpark(blastX, unit.y - 34, '#f59e0b', 88, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = Math.abs(shortestDeltaX(blastX, target.x));
              const dy = Math.abs(target.y - unit.y);
              if (dx <= 68 && dy <= WORLD.zHitTolerance + 16) {
                const isCloseTarget = Math.abs(shortestDeltaX(unit.x, target.x)) < 85 && (target.role === 'scout' || target.role === 'assassin' || target.role === 'melee' || target.role === 'ace');
                applyHitToTarget(unit, target, {
                  movePower: 28 + tierScale, armorPen: 0.35, damageScale: isCloseTarget ? 0.65 : 1.0,
                  skillLabel: kName, isHeavyControl: true, knockbackX: unit.facing * 13.5, launchZ: 6.5
                });
              }
            });
          }
          updateHud();
          return;
        }

        // 特性 2：重裝坦克 3 鍵依四大社團分流 (統一 7.2秒 CD・0%破甲，各具控場特色)
        if (trait === 'cc' || (unit.role === 'cc' && trait !== 'gravity_well')) {
          const cFac = unit.factionKey || 'sports';
          unit.skillKCd = 432;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          unit.superArmorTimer = cFac === 'mech' ? 120 : 64;
          unit.squashX = 1.22;
          unit.squashY = 0.82;
          Sfx.play('burst');
          GameState.screenShake = 6;
          VerifyState.mark('v2_combo');

          if (cFac === 'sports') {
            // 豪體會：鐵壁短衝頂飛（前衝 55px 頂開敵陣＋震暈 1.4s）
            unit.x = wrapX(unit.x + unit.facing * 55);
            const ccX = wrapX(unit.x + unit.facing * 42);
            addFloatingText(unit.x, unit.y - 82, `🛡️ ${kName}！(鐵壁衝鋒頂飛・暈1.4s)`, '#34d399', 15);
            addHitSpark(ccX, unit.y - 32, '#34d399', 90, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              if (Math.abs(shortestDeltaX(ccX, target.x)) <= 84 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 18) {
                applyHitToTarget(unit, target, {
                  movePower: 13 + tierScale, armorPen: 0, skillLabel: kName,
                  isStunCC: true, stunFrames: 84, knockbackX: unit.facing * 6.5, launchZ: 0
                });
              }
            });
          } else if (cFac === 'shrine') {
            // 神樂組：茶道結界圓環定身（周身 110px 360° 防繞背震暈 1.6s）
            addFloatingText(unit.x, unit.y - 82, `🍵 ${kName}！(周身360°結界定身・暈1.6s)`, '#f472b6', 15);
            addHitSpark(unit.x, unit.y - 30, '#f472b6', 112, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(unit.x, target.x);
              if (Math.abs(dx) <= 110 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 24) {
                applyHitToTarget(unit, target, {
                  movePower: 12 + tierScale, armorPen: 0, skillLabel: kName,
                  isStunCC: true, stunFrames: 96, knockbackX: (dx >= 0 ? 1 : -1) * 3.0, launchZ: 0
                });
              }
            });
          } else if (cFac === 'prefect') {
            // 學生會：擴音喝止長距扇形震懾（正面遠達 108px，免貼臉即可斷招）
            const ccX = wrapX(unit.x + unit.facing * 68);
            addFloatingText(unit.x, unit.y - 82, `📣 ${kName}！(長距扇形喝止・暈1.5s)`, '#c084fc', 15);
            addHitSpark(ccX, unit.y - 32, '#c084fc', 96, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dxFwd = shortestDeltaX(unit.x, target.x) * unit.facing;
              if (dxFwd >= -5 && dxFwd <= 112 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 26) {
                applyHitToTarget(unit, target, {
                  movePower: 11 + tierScale, armorPen: 0, skillLabel: kName,
                  isStunCC: true, stunFrames: 90, knockbackX: unit.facing * 4.0, launchZ: 0
                });
              }
            });
          } else {
            // 極限Cos研：高壓反制護盾（2.0s 超長霸體扛線＋正面 82px 震暈 1.5s）
            const ccX = wrapX(unit.x + unit.facing * 44);
            addFloatingText(unit.x, unit.y - 82, `🛡️ ${kName}！(2.0s高壓霸體盾・暈1.5s)`, '#38bdf8', 15);
            addHitSpark(ccX, unit.y - 32, '#38bdf8', 86, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              if (Math.abs(shortestDeltaX(ccX, target.x)) <= 82 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 18) {
                applyHitToTarget(unit, target, {
                  movePower: 12 + tierScale, armorPen: 0, skillLabel: kName,
                  isStunCC: true, stunFrames: 90, knockbackX: unit.facing * 2.5, launchZ: 0
                });
              }
            });
          }
          updateHud();
          return;
        }

        // 特性 3：斥候突進型「⚡ 閃電突進斬」(CD: 4.5秒 = 270幀，向前高速衝刺 148px，0%破甲)
        // 【v11.2 新增】豪體會 T4-5 無雙黑帶柔道大關「🥋 霸體鐵山靠・地震掌」（攻緩高爆發＋1.8s霸體＋超遠擊飛）
        if (trait === 'judo_slam') {
          unit.skillKCd = 432;
          unit.attackCd = 48;
          unit.state = 'ATTACK';
          unit.stateTimer = 30;
          unit.superArmorTimer = 108;
          unit.x = wrapX(unit.x + unit.facing * 72);
          Sfx.play('burst');
          GameState.screenShake = 9;
          addFloatingText(unit.x, unit.y - 88, `🥋 ${kName}！(1.8s霸體・超重擊飛!)`, '#f59e0b', 16);
          addHitSpark(wrapX(unit.x + unit.facing * 44), unit.y - 34, '#f59e0b', 112, true, 'vfx_hit_starburst');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(wrapX(unit.x + unit.facing * 42), target.x)) <= 102 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 22) {
              applyHitToTarget(unit, target, {
                movePower: 44 + tierScale, armorPen: 0, skillLabel: kName,
                isHeavyControl: true, knockbackX: unit.facing * 13.5, launchZ: 8.0
              });
            }
          });
          updateHud();
          return;
        }

        // 【v11.2 調整】神樂組 T4-5 雅樂鎮魂古箏陰陽師「🪕 八卦鎮魂定身爆破」（遠控小範圍92px爆破＋定身1.4s・CD 8.0s）
        if (trait === 'koto_bind') {
          unit.skillKCd = 480;
          unit.attackCd = 34;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          let tgt = foes[0] || null;
          let minD = Infinity;
          foes.forEach(e => { const d = Math.abs(shortestDeltaX(unit.x, e.x)); if (d < minD) { minD = d; tgt = e; } });
          const bindX = tgt ? tgt.x : wrapX(unit.x + unit.facing * 210);
          const bindY = tgt ? tgt.y : unit.y;
          Sfx.play('burst');
          GameState.screenShake = 6;
          addFloatingText(unit.x, unit.y - 86, `🪕 ${kName}！(遠距小範圍爆破・定身1.4s)`, '#38bdf8', 15);
          addHitSpark(bindX, bindY - 28, '#38bdf8', 96, true, 'vfx_magic_star');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(bindX, target.x)) <= 92 && Math.abs(target.y - bindY) <= WORLD.zHitTolerance + 24) {
              applyHitToTarget(unit, target, {
                movePower: 30 + rangedTierScale, armorPen: 0, skillLabel: kName,
                isStunCC: true, stunFrames: 84, knockbackX: 0, launchZ: 0
              });
            }
          });
          updateHud();
          return;
        }

        // 【v11.2 調整】極限Cos研 T4-5 全裝甲浮游砲機娘「🛸 光盾浮游砲齊射」（僅0.6s施法霸體，可被控場單位穩定暈眩）
        if (trait === 'funnel_shield') {
          unit.skillKCd = 408;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          unit.superArmorTimer = 36;
          Sfx.play('laser');
          addFloatingText(unit.x, unit.y - 86, `🛸 ${kName}！(0.6s施法光盾＋4枚浮游雷射)`, '#38bdf8', 15);
          addHitSpark(unit.x, unit.y - 34, '#38bdf8', 100, true, 'vfx_shield_dome');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = shortestDeltaX(unit.x, target.x);
            if (Math.abs(dx) <= 95 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 22) {
              applyHitToTarget(unit, target, {
                movePower: 16 + tierScale, armorPen: 0, skillLabel: `${kName}(光盾震退)`,
                isHeavyControl: true, knockbackX: (dx >= 0 ? 1 : -1) * 8.5, launchZ: 3.5
              });
            }
          });
          const sharedFunnel = new Map();
          [-1.2, -0.4, 0.4, 1.2].forEach((vyOff, idx) => {
            scheduleBattleAction(idx * 55, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              GameState.projectiles.push({
                owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 36), y: unit.y + vyOff * 12, z: 34,
                vx: unit.facing * 14.2, vy: vyOff * 0.65, radius: 10, movePower: 22 + rangedTierScale, armorPen: 0,
                burstGroup: sharedFunnel, multiHitDecay: 0.45, skillLabel: `${kName}(浮游束)`,
                color: '#38bdf8', pierce: true, isHoming: false, isHeavyControl: false, hitIds: new Set(), life: 68
              });
            });
          });
          updateHud();
          return;
        }

        // 【v11.2 強化】學生會 T4-5 學園新聞部・閃光暗影特派員「📸 極速瞬影・騰空三連斬」（移除多餘短致盲，改為高速3段50%破甲連斬＋加速，CD 7.2s）
        if (trait === 'flash_ambush') {
          unit.skillKCd = 540;
          unit.attackCd = 30;
          unit.state = 'ATTACK';
          unit.stateTimer = 30;
          unit.superArmorTimer = 54;
          unit.speedBoostTimer = Math.max(unit.speedBoostTimer || 0, 90);
          const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          let tgt = foes[0] || null;
          let minD = Infinity;
          foes.forEach(e => { const d = Math.abs(shortestDeltaX(unit.x, e.x)); if (d < minD) { minD = d; tgt = e; } });
          if (tgt) {
            unit.x = wrapX(tgt.x - unit.facing * 38);
            unit.y = tgt.y;
            const faceDx = shortestDeltaX(unit.x, tgt.x);
            if (Math.abs(faceDx) > 1) unit.facing = faceDx >= 0 ? 1 : -1;
          } else {
            unit.x = wrapX(unit.x + unit.facing * 150);
          }
          Sfx.play('burst');
          addFloatingText(unit.x, unit.y - 88, `📸 ${kName}！(破甲50%騰空三連斬＋疾走!)`, '#fde047', 16);
          addHitSpark(unit.x, unit.y - 34, '#fde047', 110, true, 'vfx_hit_starburst');
          [24, 28, 36].forEach((basePow, sIdx) => {
            scheduleBattleAction(sIdx * 95, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play(sIdx === 2 ? 'punch3' : 'sword_wave');
              addHitSpark(wrapX(unit.x + unit.facing * 34), unit.y - 30, sIdx === 2 ? '#fde047' : '#38bdf8', 84, true);
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 104 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 26) {
                  applyHitToTarget(unit, target, {
                    movePower: basePow + tierScale, armorPen: 0.50,
                    skillLabel: `${kName}第${sIdx + 1}擊`,
                    isHeavyControl: sIdx === 2,
                    knockbackX: unit.facing * (sIdx === 2 ? 8.5 : 1.0),
                    launchZ: sIdx === 2 ? 6.8 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        if (trait === 'dash') {
          unit.skillKCd = 330;
          unit.speedBoostTimer = 90;
          unit.attackCd = 26;
          unit.state = 'ATTACK';
          unit.stateTimer = 20;
          unit.superArmorTimer = 34;
          unit.squashX = 1.32;
          unit.squashY = 0.78;

          const startX = unit.x;
          const dashDist = 148;
          const midX = wrapX(startX + unit.facing * (dashDist * 0.5));
          unit.x = wrapX(startX + unit.facing * dashDist);

          Sfx.play('punch3');
          GameState.screenShake = 5;
          VerifyState.mark('v2_combo');

          addFloatingText(unit.x, unit.y - 80, `⚔️ ${kName}！(突進148px・${penLabel})`, '#fb7185', 15);
          addHitSpark(midX, unit.y - 30, '#fb7185', 56, false);
          addHitSpark(unit.x, unit.y - 30, '#f43f5e', 70, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dxMid = Math.abs(shortestDeltaX(midX, target.x));
            const dy = Math.abs(target.y - unit.y);
            if (dxMid <= 94 && dy <= WORLD.zHitTolerance + 16) {
              applyHitToTarget(unit, target, {
                movePower: (unit.role === 'scout' ? 35 : 27) + tierScale,
                armorPen: rolePen,
                skillLabel: kName,
                isHeavyControl: true,
                knockbackX: unit.facing * 7.2,
                launchZ: 6.0
              });
            }
          });
          updateHud();
          return;
        }

        // 特性 4：瞬影多段連斬「⚡ multi_slash」(刺客享有 55% 破甲且 CD 時間為 2 倍 576 幀=9.6s，普通近戰為 0% 破甲 288 幀=4.8s)
        if (trait === 'multi_slash') {
          unit.skillKCd = (unit.role === 'assassin') ? 450 : 348;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 28;
          unit.superArmorTimer = 42;
          unit.squashX = 1.28;
          unit.squashY = 0.78;

          Sfx.play('punch3');
          GameState.screenShake = 6;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 82, `⚔️ ${kName}！(瞬影三連斬・${penLabel})`, '#f472b6', 15);

          [0, 1, 2].forEach(stepIdx => {
            scheduleBattleAction(stepIdx * 105, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              unit.x = wrapX(unit.x + unit.facing * 12);
              const slashX = wrapX(unit.x + unit.facing * 24);
              Sfx.play(stepIdx === 2 ? 'burst' : 'punch1');
              addHitSpark(slashX, unit.y - 32, stepIdx === 2 ? '#f43f5e' : '#fb7185', stepIdx === 2 ? 82 : 52, stepIdx === 2);
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                const dx = Math.abs(shortestDeltaX(slashX, target.x));
                const dy = Math.abs(target.y - unit.y);
                if (dx <= 88 && dy <= WORLD.zHitTolerance + 18) {
                  applyHitToTarget(unit, target, {
                    movePower: 20 + tierScale + (stepIdx === 2 ? (unit.role === 'assassin' ? 8 : 6) : 0),
                    armorPen: rolePen,
                    skillLabel: `${kName}(第${stepIdx + 1}斬)`,
                    isHeavyControl: stepIdx === 2,
                    knockbackX: unit.facing * (stepIdx === 2 ? 7.5 : 2.2),
                    launchZ: stepIdx === 2 ? 6.8 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        // 特性 5：直線裂地劍氣波「☄️ shockwave_line」(0%破甲)
        if (trait === 'shockwave_line') {
          unit.skillKCd = 378;
          unit.attackCd = 36;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          unit.superArmorTimer = 42;
          unit.squashX = 1.26;
          unit.squashY = 0.78;

          Sfx.play('burst');
          GameState.screenShake = 7;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 82, `🏹 ${kName}！(貫穿劍氣波・${penLabel})`, '#38bdf8', 15);
          addHitSpark(wrapX(unit.x + unit.facing * 48), unit.y - 28, '#38bdf8', 70, true);

          GameState.projectiles.push({
            owner: unit,
            team: unit.team,
            x: wrapX(unit.x + unit.facing * 42),
            y: unit.y,
            z: 24,
            vx: unit.facing * 12.0,
            vy: 0,
            radius: 22,
            movePower: 34 + tierScale,
            armorPen: rolePen,
            skillLabel: kName,
            color: '#38bdf8',
            pierce: true,
            isHoming: false,
            isHeavyControl: true,
            hitIds: new Set(),
            life: 25
          });
          updateHud();
          return;
        }

        // 特性 6：後躍扇形三連射「⚽ fan_barrage」(0%破甲)
        if (trait === 'fan_barrage') {
          unit.skillKCd = 342;
          unit.attackCd = 30;
          unit.state = 'ATTACK';
          unit.stateTimer = 20;
          unit.x = wrapX(unit.x - unit.facing * 32);
          unit.squashX = 0.88;
          unit.squashY = 1.15;

          Sfx.play('shoot_light');
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 80, `🏹 ${kName}！(後躍扇形三連射・${penLabel})`, '#22d3ee', 15);
          addHitSpark(unit.x, unit.y - 20, '#38bdf8', 42, false);

          const sharedBurstGroup = new Map();
          [-1.6, 0, 1.6].forEach(vySpread => {
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 32),
              y: unit.y,
              z: 32,
              vx: unit.facing * 9.6,
              vy: vySpread,
              radius: 12,
              movePower: (unit.role === 'scout' ? 27 : (unit.role === 'ranged' ? 26 : 22)) + rangedTierScale,
              armorPen: rolePen,
              burstGroup: sharedBurstGroup,
              multiHitDecay: 0.55,
              skillLabel: kName,
              color: '#22d3ee',
              pierce: false,
              isHoming: unit.factionKey === 'shrine',
              isHeavyControl: true,
              hitIds: new Set(),
              life: 58
            });
          });
          updateHud();
          return;
        }

        // 特性 7：遠攻型「🏐 拋物線曲射・地板爆裂 AOE」(0%破甲)
        if (trait === 'parabola_aoe') {
          unit.skillKCd = 372;
          unit.attackCd = 30;
          unit.state = 'ATTACK';
          unit.stateTimer = 22;
          unit.squashX = 0.88;
          unit.squashY = 1.16;

          Sfx.play('artillery');
          VerifyState.mark('v2_combo');

          let targetDistX = 220;
          let targetY = unit.y;
          const enemies = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          if (enemies.length > 0) {
            let bestE = null;
            let minD = Infinity;
            enemies.forEach(e => {
              const dx = shortestDeltaX(unit.x, e.x);
              if (dx * unit.facing > 20 && Math.abs(dx) < minD) {
                minD = Math.abs(dx);
                bestE = e;
              }
            });
            if (bestE) {
              targetDistX = Math.max(135, Math.min(320, Math.abs(shortestDeltaX(unit.x, bestE.x))));
              targetY = Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, unit.y + (bestE.y - unit.y) * 0.7));
            }
          }

          const flightFrames = 36;
          const vx = (unit.facing * targetDistX) / flightFrames;
          const vy = (targetY - unit.y) / flightFrames;
          const gravityLob = 0.52;
          const vz = (0.5 * gravityLob * flightFrames * flightFrames - 34) / flightFrames;

          addFloatingText(unit.x, unit.y - 80, `🏹 ${kName}！(拋物線地板AOE・${penLabel})`, '#22d3ee', 15);

          GameState.projectiles.push({
            owner: unit,
            team: unit.team,
            x: wrapX(unit.x + unit.facing * 28),
            y: unit.y,
            z: 34,
            vx,
            vy,
            vz,
            gravityLob,
            isParabolaAoe: true,
            aoeRadius: 92,
            targetGroundX: wrapX(unit.x + unit.facing * targetDistX),
            targetGroundY: targetY,
            radius: 14,
            movePower: (unit.role === 'ranged' ? 34 : 28) + rangedTierScale,
            armorPen: rolePen,
            skillLabel: kName,
            color: '#22d3ee',
            pierce: false,
            isHoming: false,
            isHeavyControl: true,
            hitIds: new Set(),
            life: flightFrames + 8
          });
          updateHud();
          return;
        }

        // 特性 8：三連自動導引追蹤彈 (普通遠攻為0%破甲，T1-3輕砲兵則為55%破甲)
        if (trait === 'homing_low') {
          unit.skillKCd = 348;
          unit.attackCd = 30;
          unit.state = 'ATTACK';
          unit.stateTimer = 20;
          unit.squashX = 0.9;
          unit.squashY = 1.12;

          Sfx.play('shoot_light');
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 80, `🏹 ${kName}！(三連導引追蹤・${penLabel})`, '#38bdf8', 15);

          const sharedBurstGroup = new Map();
          [-1.6, 0, 1.6].forEach((vyOffset, idx) => {
            scheduleBattleAction(idx * 90, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play('shoot_light');
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 32),
                y: Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, unit.y + vyOffset * 6)),
                z: 32,
                vx: unit.facing * 6.8,
                vy: vyOffset,
                speed: 6.8,
                radius: 10,
                movePower: (unit.role === 'ranged' ? 24 : 20) + rangedTierScale,
                armorPen: rolePen,
                artilleryDeadzone: unit.role === 'artillery',
                burstGroup: sharedBurstGroup,
                multiHitDecay: 0.60,
                skillLabel: kName,
                color: '#38bdf8',
                pierce: false,
                isHoming: true,
                isHeavyControl: false,
                hitIds: new Set(),
                life: 115
              });
            });
          });
          updateHud();
          return;
        }

        // 特性 9：補給載具依階級區分自保解圍技（T2短距衝撞 / T3原地震退波 / T4環形驅離彈幕，維持0%破甲保命定位）
        if (trait === 'vehicle' || unit.isVehicle) {
          const vTier = unit.tier || 2;
          unit.skillKCd = 570;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          unit.superArmorTimer = 54;
          Sfx.play('artillery');
          GameState.screenShake = 7;
          if (vTier >= 4) {
            addFloatingText(unit.x, unit.y - 92, `🛡️ ${kName}！(旗艦360°環形驅離彈幕)`, '#2dd4bf', 15);
            addHitSpark(unit.x, unit.y - 34, '#2dd4bf', 120, true);
            [0, 1, 2, 3, 4, 5, 6, 7].forEach(angIdx => {
              const ang = (angIdx / 8) * Math.PI * 2;
              GameState.projectiles.push({
                owner: unit, team: unit.team, x: unit.x, y: unit.y, z: 32,
                vx: Math.cos(ang) * 8.2, vy: Math.sin(ang) * 3.8, radius: 11,
                movePower: 18 + tierScale, armorPen: 0, skillLabel: `${kName}(驅離彈)`,
                color: '#2dd4bf', pierce: false, isHoming: false, isHeavyControl: true, hitIds: new Set(), life: 34
              });
            });
          } else if (vTier === 3) {
            addFloatingText(unit.x, unit.y - 92, `💨 ${kName}！(原地震退煙霧波・防貼臉)`, '#2dd4bf', 15);
            addHitSpark(unit.x, unit.y - 34, '#38bdf8', 115, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dxRaw = shortestDeltaX(unit.x, target.x);
              const dy = Math.abs(target.y - unit.y);
              if (Math.abs(dxRaw) <= 135 && dy <= WORLD.zHitTolerance + 30) {
                const pushDir = dxRaw >= 0 ? 1 : -1;
                applyHitToTarget(unit, target, {
                  movePower: 18 + tierScale, armorPen: 0, skillLabel: kName,
                  isHeavyControl: true, knockbackX: pushDir * 10.5, launchZ: 5.5
                });
              }
            });
          } else {
            const midX = wrapX(unit.x + unit.facing * 60);
            unit.x = wrapX(unit.x + unit.facing * 115);
            addFloatingText(unit.x, unit.y - 90, `🚌 ${kName}！(輕車短距突圍・0%破甲)`, '#2dd4bf', 15);
            addHitSpark(unit.x, unit.y - 36, '#2dd4bf', 88, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = Math.abs(shortestDeltaX(midX, target.x));
              const dy = Math.abs(target.y - unit.y);
              if (dx <= 105 && dy <= WORLD.zHitTolerance + 24) {
                applyHitToTarget(unit, target, {
                  movePower: 18 + tierScale, armorPen: 0, skillLabel: kName,
                  isHeavyControl: true, knockbackX: unit.facing * 9.0, launchZ: 6.0
                });
              }
            });
          }
          updateHud();
          return;
        }

        // 特性 10：周身範圍技「🌪️ 戰術旋風震波 AoE」(0%破甲)
        if (trait === 'aoe') {
          unit.skillKCd = 360;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 22;
          unit.superArmorTimer = 46;
          unit.squashX = 1.24;
          unit.squashY = 0.8;

          Sfx.play('burst');
          GameState.screenShake = 6;
          VerifyState.mark('v2_combo');

          addFloatingText(unit.x, unit.y - 78, `⚔️ ${kName}！(周身102px旋風・0%破甲)`, '#f43f5e', 15);
          addHitSpark(unit.x, unit.y - 32, '#f43f5e', 102, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = shortestDeltaX(unit.x, target.x);
            const dy = target.y - unit.y;
            if (Math.abs(dx) <= 102 && Math.abs(dy) <= WORLD.zHitTolerance + 18) {
              const pushDir = dx >= 0 ? 1 : -1;
              applyHitToTarget(unit, target, {
                movePower: 32 + tierScale,
                armorPen: 0,
                skillLabel: kName,
                isHeavyControl: true,
                knockbackX: pushDir * 8.5,
                launchZ: 6.5
              });
            }
          });
          updateHud();
          return;
        }

        // 特性 11 (豪體會皇牌)：跳躍流星重扣「☄️ meteor_slam」(0%破甲)
        if (trait === 'meteor_slam') {
          unit.skillKCd = 366;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 26;
          unit.superArmorTimer = 46;
          unit.z = 36;
          unit.vz = -2.5;
          unit.x = wrapX(unit.x + unit.facing * 95);
          unit.squashX = 1.30;
          unit.squashY = 0.74;

          Sfx.play('burst');
          GameState.screenShake = 8;
          VerifyState.mark('v2_combo');

          const slamX = wrapX(unit.x + unit.facing * 24);
          addFloatingText(unit.x, unit.y - 88, `⚔️ ${kName}！(跳躍流星重扣・0%破甲)`, '#fb7185', 15);
          addHitSpark(slamX, unit.y - 24, '#f43f5e', 104, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = Math.abs(shortestDeltaX(slamX, target.x));
            const dy = Math.abs(target.y - unit.y);
            if (dx <= 104 && dy <= WORLD.zHitTolerance + 22) {
              applyHitToTarget(unit, target, {
                movePower: 38 + tierScale,
                armorPen: 0,
                skillLabel: kName,
                isHeavyControl: true,
                knockbackX: unit.facing * 9.5,
                launchZ: 8.0
              });
            }
          });
          updateHud();
          return;
        }

        // 特性 12 (刺客專屬)：縮地瞬步背刺連斬「🥷 shadow_assault」(刺客專屬55%高破甲，CD改為2倍 576幀=9.6s！)
        if (trait === 'shadow_assault') {
          unit.skillKCd = 576;
          unit.attackCd = 30;
          unit.state = 'ATTACK';
          unit.stateTimer = 26;
          unit.superArmorTimer = 44;

          const enemies = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          if (enemies.length > 0) {
            let nearest = enemies[0];
            let minD = Infinity;
            enemies.forEach(e => {
              const d = Math.abs(shortestDeltaX(unit.x, e.x));
              if (d < minD) { minD = d; nearest = e; }
            });
            if (minD <= 260) {
              unit.x = wrapX(nearest.x - unit.facing * 32);
              unit.y = nearest.y;
              const faceDx = shortestDeltaX(unit.x, nearest.x);
              if (Math.abs(faceDx) > 1) unit.facing = faceDx >= 0 ? 1 : -1;
            } else {
              unit.x = wrapX(unit.x + unit.facing * 150);
            }
          } else {
            unit.x = wrapX(unit.x + unit.facing * 150);
          }

          Sfx.play('punch3');
          GameState.screenShake = 6;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 84, `⚔️ ${kName}！(刺客縮地閃現・${penLabel}三連斬)`, '#c084fc', 15);

          [0, 1, 2].forEach(stepIdx => {
            scheduleBattleAction(stepIdx * 95, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              const slashX = wrapX(unit.x + unit.facing * 36);
              Sfx.play(stepIdx === 2 ? 'burst' : 'punch1');
              addHitSpark(slashX, unit.y - 32, '#e879f9', stepIdx === 2 ? 82 : 52, stepIdx === 2);
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                if (Math.abs(shortestDeltaX(slashX, target.x)) <= 84 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 18) {
                  applyHitToTarget(unit, target, {
                    movePower: 16 + tierScale + (stepIdx === 2 ? 4 : 0),
                    armorPen: rolePen,
                    skillLabel: `${kName}(第${stepIdx + 1}閃)`,
                    isHeavyControl: stepIdx === 2,
                    knockbackX: unit.facing * (stepIdx === 2 ? 8.0 : 1.5),
                    launchZ: stepIdx === 2 ? 7.0 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        // 特性 13 (神樂組九尾皇牌)：九尾紅蓮五連狐火結界「🦊 fox_flare」(0%破甲)
        if (trait === 'fox_flare') {
          unit.skillKCd = 396;
          unit.attackCd = 34;
          unit.state = 'ATTACK';
          unit.stateTimer = 26;
          unit.superArmorTimer = 46;

          Sfx.play('burst');
          GameState.screenShake = 7;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 84, `🏹 ${kName}！(紅蓮結界+五連狐火・0%破甲)`, '#38bdf8', 15);
          addHitSpark(unit.x, unit.y - 32, '#f43f5e', 90, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 88 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 16) {
              applyHitToTarget(unit, target, {
                movePower: 30 + tierScale,
                armorPen: 0,
                skillLabel: `${kName}(結界震波)`,
                isHeavyControl: true,
                knockbackX: unit.facing * 7.5,
                launchZ: 6.0
              });
            }
          });

          const sharedFoxGroup = new Map();
          [-2.2, -1.1, 0, 1.1, 2.2].forEach((vyOff, idx) => {
            scheduleBattleAction(idx * 65, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 34),
                y: Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, unit.y + vyOff * 5)),
                z: 34,
                vx: unit.facing * 7.2,
                vy: vyOff,
                speed: 7.4,
                radius: 10,
                movePower: 10 + rangedTierScale,
                armorPen: 0,
                burstGroup: sharedFoxGroup,
                multiHitDecay: 0.40,
                skillLabel: `${kName}(狐火)`,
                color: '#fb7185',
                pierce: false,
                isHoming: true,
                isHeavyControl: false,
                hitIds: new Set(),
                life: 115
              });
            });
          });
          updateHud();
          return;
        }

        // 特性 14 (極限Cos研黑蘿莉重坦)：深淵大提琴重力音波井「🎻 gravity_well」(無防轉攻・0%破甲・聚怪震暈1.4s)
        if (trait === 'gravity_well') {
          unit.skillKCd = 390;
          unit.attackCd = 34;
          unit.state = 'ATTACK';
          unit.stateTimer = 26;
          unit.superArmorTimer = 54;

          const wellX = wrapX(unit.x + unit.facing * 135);
          const wellY = unit.y;
          Sfx.play('burst');
          GameState.screenShake = 7;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 84, `🛡️ ${kName}！(深淵引力聚怪・0%破甲・震暈1.4s)`, '#c084fc', 15);
          addHitSpark(wellX, wellY - 24, '#a855f7', 110, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = shortestDeltaX(target.x, wellX);
            const dy = wellY - target.y;
            if (Math.abs(dx) <= 135 && Math.abs(dy) <= WORLD.zHitTolerance + 32) {
              target.x = wrapX(target.x + dx * 0.55);
              target.y = Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, target.y + dy * 0.55));
              applyHitToTarget(unit, target, {
                movePower: 12 + tierScale,
                armorPen: 0,
                skillLabel: kName,
                isStunCC: true,
                stunFrames: 84,
                knockbackX: 0,
                launchZ: 0
              });
            }
          });
          updateHud();
          return;
        }

        // 特性 15 (極限Cos研滅世皇牌)：重粒子裂地魔導砲「☄️ starlight_breaker」(0%破甲)
        if (trait === 'starlight_breaker') {
          unit.skillKCd = 420;
          unit.attackCd = 36;
          unit.state = 'ATTACK';
          unit.stateTimer = 28;
          unit.superArmorTimer = 48;

          Sfx.play('shoot_heavy');
          GameState.screenShake = 9;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 86, `🏹 ${kName}！(重粒子魔砲・0%破甲)`, '#e879f9', 15);
          addHitSpark(wrapX(unit.x + unit.facing * 52), unit.y - 32, '#e879f9', 88, true);

          GameState.projectiles.push({
            owner: unit,
            team: unit.team,
            x: wrapX(unit.x + unit.facing * 46),
            y: unit.y,
            z: 30,
            vx: unit.facing * 13.5,
            vy: 0,
            radius: 30,
            movePower: 40 + tierScale,
            armorPen: 0,
            skillLabel: kName,
            color: '#e879f9',
            pierce: true,
            isHoming: false,
            isHeavyControl: true,
            hitIds: new Set(),
            life: 28
          });
          updateHud();
          return;
        }

        // 特性 16 (學生會搖滾吉他皇牌)：三方向失真穿透音刃「🎸 sonic_chord」(0%破甲)
        if (trait === 'sonic_chord') {
          unit.skillKCd = 360;
          unit.attackCd = 32;
          unit.state = 'ATTACK';
          unit.stateTimer = 24;
          unit.superArmorTimer = 38;

          Sfx.play('burst');
          GameState.screenShake = 6;
          VerifyState.mark('v2_combo');
          addFloatingText(unit.x, unit.y - 82, `🏹 ${kName}！(三方向穿透音刃・0%破甲)`, '#38bdf8', 15);
          addHitSpark(unit.x, unit.y - 28, '#f43f5e', 68, true);

          const sharedChordGroup = new Map();
          [-1.6, 0, 1.6].forEach(vyAngle => {
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 36),
              y: unit.y,
              z: 28,
              vx: unit.facing * 10.8,
              vy: vyAngle,
              radius: 18,
              movePower: 29 + rangedTierScale,
              armorPen: 0,
              burstGroup: sharedChordGroup,
              multiHitDecay: 0.45,
              skillLabel: kName,
              color: '#f43f5e',
              pierce: true,
              isHoming: false,
              isHeavyControl: true,
              hitIds: new Set(),
              life: 28
            });
          });
          updateHud();
          return;
        }

        // 特性 17 (學生首席學生會長皇牌)：王權斷罪十字裁決「👑 royal_decree」(0%破甲)
        if (trait === 'royal_decree') {
          unit.skillKCd = 390;
          unit.attackCd = 36;
          unit.state = 'ATTACK';
          unit.stateTimer = 28;
          unit.superArmorTimer = 54;
          unit.x = wrapX(unit.x + unit.facing * 52);

          Sfx.play('burst');
          GameState.screenShake = 9;
          VerifyState.mark('v2_combo');

          const strikeX = wrapX(unit.x + unit.facing * 54);
          addFloatingText(unit.x, unit.y - 86, `⚔️ ${kName}！(王權斷罪斬+十字裁決・0%破甲)`, '#f43f5e', 15);
          addHitSpark(strikeX, unit.y - 32, '#f43f5e', 92, true);

          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(strikeX, target.x)) <= 92 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 18) {
              applyHitToTarget(unit, target, {
                movePower: 33 + tierScale,
                armorPen: 0,
                skillLabel: `${kName}(斷罪斬)`,
                isHeavyControl: true,
                knockbackX: unit.facing * 6.5,
                launchZ: 5.5
              });
            }
          });

          scheduleBattleAction(180, () => {
            if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
            const crossX = wrapX(unit.x + unit.facing * 88);
            Sfx.play('artillery');
            addHitSpark(crossX, unit.y - 28, '#c084fc', 96, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              if (Math.abs(shortestDeltaX(crossX, target.x)) <= 96 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 22) {
                applyHitToTarget(unit, target, {
                  movePower: 14 + tierScale,
                  armorPen: 0,
                  skillLabel: `${kName}(十字裁決雷光)`,
                  isStunCC: true,
                  stunFrames: 64,
                  knockbackX: unit.facing * 4.0,
                  launchZ: 0
                });
              }
            });
          });

          updateHud();
          return;
        }

        // 預設特性：近戰/皇牌蓄力重擊「🔥 霸體蓄力重擊 Charge」(0%破甲・高單發爆發＋微長CD)
        unit.skillKCd = 348;
        unit.attackCd = 32;
        unit.state = 'ATTACK';
        unit.stateTimer = 24;
        unit.hurtTimer = 0;
        unit.stunTimer = 0;
        unit.superArmorTimer = 54;
        unit.x = wrapX(unit.x + unit.facing * 28);
        unit.squashX = 1.28;
        unit.squashY = 0.76;

        Sfx.play('burst');
        GameState.screenShake = 8;
        VerifyState.mark('v2_combo');

        const chargeHitX = wrapX(unit.x + unit.facing * 50);
        addFloatingText(unit.x, unit.y - unit.z - 78, `⚔️ ${kName}！(霸體蓄力重擊・0%破甲)`, '#fbbf24', 15);
        addHitSpark(chargeHitX, unit.y - unit.z - 32, '#f59e0b', 88, true);

        GameState.entities.forEach(target => {
          if (target.team === unit.team) return;
          const dx = shortestDeltaX(chargeHitX, target.x);
          const dy = target.y - unit.y;
          if (Math.abs(dx) <= 88 && Math.abs(dy) <= WORLD.zHitTolerance + 16) {
            applyHitToTarget(unit, target, {
              movePower: 34 + tierScale,
              armorPen: 0,
              skillLabel: kName,
              isHeavyControl: true,
              knockbackX: unit.facing * 9.8,
              launchZ: 7.5
            });
          }
        });

        updateHud();
      }

      // =====================================================================
      // [2 鍵 / U 鍵] 普通遠攻中距離三連多段彈幕(0%破甲) / 砲兵55%高破甲重砲 / 一般牽制射擊
      // =====================================================================
      function triggerLightRanged(unit, isStrayShot = false) {
        if (isUnitDisabled(unit)) return;
        if (unit.lightRangedCd > 0 || unit.attackCd > 0) return;

        const uStyle = unit.uSkillStyle || 'single';
        const isSpread2 = uStyle === 'spread2';
        const isPureRanged = unit.role === 'ranged';
        const isArt = unit.role === 'artillery';
        const isAss = unit.role === 'assassin';
        unit.lightRangedCd = isArt ? 75 : (isPureRanged ? 36 : 52);
        unit.attackCd = 18;
        unit.state = 'ATTACK';
        unit.stateTimer = 14;

        Sfx.play('shoot_light');
        let aimVy = 0;
        if (!unit.isPlayer && !isStrayShot) {
          const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          if (foes.length > 0) {
            let nearest = foes[0];
            let minD = Infinity;
            foes.forEach(f => {
              const d = Math.hypot(shortestDeltaX(unit.x, f.x), f.y - unit.y);
              if (d < minD) { minD = d; nearest = f; }
            });
            const dyAim = nearest.y - unit.y;
            aimVy = Math.max(-1.65, Math.min(1.65, dyAim * 0.022));
          }
        }
        const strayVy = (isStrayShot ? (Math.random() - 0.5) * 2.0 : 0) + aimVy;
        const rangedTierBonus = Math.round((unit.tier || 1) * 1.5);
        const sharedBurstGroup = new Map();

        // 1. 砲兵 (artillery)：專屬 55% 高破甲重砲（大克制坦克與基地，但近身95px內受死角減傷）
        if (isArt || uStyle === 'artillery_heavy') {
          GameState.projectiles.push({
            owner: unit,
            team: unit.team,
            x: wrapX(unit.x + unit.facing * 38),
            y: unit.y,
            z: 32,
            vx: unit.facing * 9.5,
            vy: strayVy,
            radius: 13,
            movePower: 22 + (unit.tier || 2) * 4,
            armorPen: 0.55,
            artilleryDeadzone: true,
            skillLabel: isStrayShot ? '重砲流彈(破甲55%)' : '反裝甲穿甲重砲(破甲55%)',
            color: unit.team === 'ally' ? '#f59e0b' : '#fb7185',
            pierce: false,
            isHoming: false,
            isHeavyControl: false,
            hitIds: new Set(),
            life: 110
          });
          return;
        }

        // 2. 普通遠攻 (ranged)：0% 破甲中距離三連多段彈幕＋依社團 uSkillStyle 區分彈道手感
        if (isPureRanged) {
          const isBeam = uStyle === 'beam_shot';
          const isNote = uStyle === 'sonic_note';
          const isShuriken = uStyle === 'shuriken_pierce';
          if (isBeam) unit.lightRangedCd += 8;
          const barrageWaves = isStrayShot ? [0] : [0, 1, 2];
          barrageWaves.forEach(wIdx => {
            scheduleBattleAction(wIdx * 70, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              if (wIdx > 0) Sfx.play('shoot_light');
              const vyOff = isSpread2 ? (wIdx === 0 ? -0.9 : (wIdx === 1 ? 0.9 : 0)) : (wIdx - 1) * 0.35;
              const spd = isBeam ? 13.4 : (isNote ? 7.6 : (isShuriken ? 11.2 : 9.8));
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 35),
                y: unit.y,
                z: 32,
                vx: unit.facing * spd,
                vy: vyOff + strayVy * 0.6,
                waveAmp: isNote ? 1.55 : 0,
                radius: isBeam ? 7 : (uStyle === 'rapid_ball' ? 10 : 9),
                movePower: Math.max(2, 4 + rangedTierBonus - (isShuriken ? 1 : 0)),
                armorPen: 0,
                rangedClosePenalty: true,
                burstGroup: sharedBurstGroup,
                multiHitDecay: 0.65,
                skillLabel: `多段彈幕第${wIdx + 1}發(0%破甲)`,
                color: unit.team === 'ally' ? '#22d3ee' : '#fb7185',
                pierce: isShuriken && wIdx === 0,
                isHoming: false,
                isHeavyControl: false,
                hitIds: new Set(),
                life: isBeam ? 96 : (isNote ? 84 : 92)
              });
            });
          });
          return;
        }

        // 3. 其他兵種：依 5 種 uSkillStyle 做出等價彈道手感差異（神樂穿透降傷、漫研快束略長CD、學生會S型慢波、滑板V型雙岔）
        if (uStyle === 'beam_shot') unit.lightRangedCd += 10;
        const shots = isStrayShot ? [0] : [0, 1];
        shots.forEach(sIdx => {
          scheduleBattleAction(sIdx * (uStyle === 'spread2' ? 20 : 85), () => {
            if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
            if (sIdx > 0) Sfx.play('shoot_light');
            const isBeam = uStyle === 'beam_shot';
            const isNote = uStyle === 'sonic_note';
            const isShuriken = uStyle === 'shuriken_pierce';
            const speedVx = isBeam ? 13.8 : (isNote ? 7.4 : (isShuriken ? 11.2 : 9.6));
            const spreadOffsetVy = isSpread2 ? (sIdx === 0 ? -1.0 : 1.0) : 0;
            const styleLabel = isAss
              ? `破甲苦無(${sIdx + 1})`
              : (isBeam ? `高速光束(${sIdx + 1})` : (isNote ? `波浪音符(${sIdx + 1})` : (isShuriken ? `貫穿飛鏢(${sIdx + 1})` : (isSpread2 ? `雙岔散射(${sIdx + 1})` : `牽制射擊(${sIdx + 1})`))));
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 36),
              y: unit.y,
              z: 32,
              vx: unit.facing * speedVx,
              vy: strayVy + spreadOffsetVy,
              waveAmp: isNote ? 1.85 : 0,
              radius: isBeam ? 7 : (uStyle === 'rapid_ball' ? 10 : 9),
              movePower: Math.max(1, (isAss ? 3 : 2) + rangedTierBonus - (isShuriken ? 1 : 0)),
              armorPen: isAss ? 0.40 : 0,
              vehicleDeadzone: !!(unit.isVehicle || unit.role === 'vehicle'),
              burstGroup: sharedBurstGroup,
              multiHitDecay: isShuriken ? 0.40 : 0.35,
              skillLabel: styleLabel,
              color: unit.team === 'ally' ? '#38bdf8' : '#fb7185',
              pierce: isShuriken && sIdx === 0,
              isHoming: false,
              isHeavyControl: false,
              hitIds: new Set(),
              life: isBeam ? 95 : (isNote ? 82 : 90)
            });
          });
        });
      }

      // 基地守城專屬：只發射追蹤砲（無近戰攻擊）
      function triggerBaseHomingCannon(baseUnit, target) {
        if (!baseUnit || baseUnit.state === 'KO') return;
        baseUnit.state = 'ATTACK';
        baseUnit.stateTimer = 24;
        baseUnit.lightRangedCd = 115;
        Sfx.play('artillery');

        const dx = shortestDeltaX(baseUnit.x, target.x);
        const dy = target.y - baseUnit.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const speed = 6.2;

        addFloatingText(baseUnit.x, baseUnit.y - 92, `🎯 守城追蹤砲發射！`, '#facc15', 14);
        GameState.projectiles.push({
          owner: baseUnit,
          team: baseUnit.team,
          x: wrapX(baseUnit.x + baseUnit.facing * 48),
          y: baseUnit.y,
          z: 42,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed * 0.65,
          speed,
          radius: 15,
          movePower: 18,
          armorPen: 0,
          skillLabel: '基地守城追蹤砲',
          color: '#facc15',
          pierce: false,
          isHoming: true,
          isHeavyControl: true,
          hitIds: new Set(),
          life: 145
        });
      }

      function triggerHeavyRanged(unit) {
        if (isUnitDisabled(unit) || unit.isBaseFortress) return;
        if ((unit.maxAmmo || 0) <= 0) return;

        if (unit.ultUsedInBattle) {
          if (unit.isPlayer) {
            addFloatingText(unit.x, unit.y - 78, `⚠️ 本場戰鬥已施放過必殺技 (每場限1次)！剩餘 ${unit.ammo}/${unit.maxAmmo} 發保留至下一場戰鬥！`, '#fbbf24', 15);
            Sfx.play('clink');
          }
          return;
        }

        if (unit.ammo <= 0) {
          if (unit.isPlayer) {
            addFloatingText(unit.x, unit.y - 75, `⚠️ 必殺技備彈已耗盡 (0/${unit.maxAmmo})！請回基地或載具補給！`, '#f43f5e', 15);
            Sfx.play('clink');
          }
          return;
        }

        unit.ammo -= 1;
        unit.ultUsedInBattle = true;
        // 4鍵必殺發動瞬間：生成黃金覺醒鬥氣光柱貼圖！
        addHitSpark(unit.x, unit.y - 45, '#fde047', 135, true, 'vfx_boost_aura');
        unit.state = 'ATTACK';
        unit.stateTimer = 30;
        unit.attackCd = 42;
        unit.superArmorTimer = 65;
        unit.squashX = 0.85;
        unit.squashY = 1.22;

        Sfx.play('burst');
        GameState.screenShake = 11;
        VerifyState.mark('v3_burst');

        const role = unit.isVehicle ? 'vehicle' : (unit.role || 'ace');
        const tier = unit.tier || 2;
        const applySingleBattleBuff = (atkPct, defPct) => {
          if (atkPct > 0) {
            unit.atk += Math.max(2, Math.round(unit.atk * atkPct));
          }
          if (defPct > 0) {
            unit.def += Math.max(2, Math.round(unit.def * defPct));
          }
        };

        // =====================================================================
        // 【V3.6 四大社團 T4-1 總長專屬客製化必殺奧義】
        // =====================================================================
        // A. 極限Cos研總長・滅世魔法少女 (magical_girl_ace)：遠攻直接 5 連彈，命中任一發後傷害遞減！
        // 【v11.2 T4-5 特化單位專屬必殺奧義】
        if (unit.spriteKey === 'judo_champion') {
          applySingleBattleBuff(0.25, 0);
          unit.superArmorTimer = 120;
          unit.x = wrapX(unit.x + unit.facing * 120);
          addFloatingText(unit.x, unit.y - 94, `🥋 必殺・天崩過肩震地摔！(2.0s霸體・大震地暈1.8s | 餘${unit.ammo}/${unit.maxAmmo})`, '#f59e0b', 16);
          addHitSpark(unit.x, unit.y - 30, '#f59e0b', 200, true, 'vfx_explosion_heavy');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 190 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 44) {
              applyHitToTarget(unit, target, {
                movePower: 52 + tier * 6, armorPen: 0.38, isUltimate: true,
                skillLabel: '必殺・天崩過肩震地摔', isStunCC: true, stunFrames: 108,
                knockbackX: unit.facing * 12.0, launchZ: 0
              });
            }
          });
          updateHud();
          return;
        }
        if (unit.spriteKey === 'koto_onmyoji') {
          applySingleBattleBuff(0.20, 0);
          const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          const cx = foes.length > 0 ? foes[0].x : wrapX(unit.x + unit.facing * 220);
          const cy = foes.length > 0 ? foes[0].y : unit.y;
          addFloatingText(unit.x, unit.y - 94, `🪕 必殺・百鬼封印鎮魂大樂章！(220px定身2.4s＋5靈符 | 餘${unit.ammo}/${unit.maxAmmo})`, '#f472b6', 16);
          addHitSpark(cx, cy - 28, '#f472b6', 220, true, 'vfx_sonic_symphony');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(cx, target.x)) <= 220 && Math.abs(target.y - cy) <= WORLD.zHitTolerance + 50) {
              applyHitToTarget(unit, target, {
                movePower: 26 + tier * 4, armorPen: 0.28, isUltimate: true,
                skillLabel: '必殺・鎮魂大樂章定身', isStunCC: true, stunFrames: 144, knockbackX: 0, launchZ: 0
              });
            }
          });
          [-1.8, -0.9, 0, 0.9, 1.8].forEach(vyOff => {
            GameState.projectiles.push({
              owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 36), y: unit.y, z: 32,
              vx: unit.facing * 10.5, vy: vyOff, radius: 14, movePower: 20 + tier * 3, armorPen: 0.28,
              isUltimate: true, skillLabel: '鎮魂靈符', color: '#f472b6', pierce: false, isHoming: true,
              isHeavyControl: false, hitIds: new Set(), life: 60
            });
          });
          updateHud();
          return;
        }
        if (unit.spriteKey === 'funnel_valkyrie') {
          applySingleBattleBuff(0.20, 0.20);
          unit.superArmorTimer = 55;
          addFloatingText(unit.x, unit.y - 94, `🛸 必殺・全武裝浮游自律砲陣！(DEF/ATK+20%・6道浮游束 | 餘${unit.ammo}/${unit.maxAmmo})`, '#38bdf8', 16);
          addHitSpark(unit.x, unit.y - 34, '#38bdf8', 150, true, 'vfx_shield_dome');
          const sharedUltF = new Map();
          [-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].forEach((vyOff, idx) => {
            scheduleBattleAction(idx * 55, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play('laser');
              GameState.projectiles.push({
                owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 40), y: unit.y + vyOff * 14, z: 34,
                vx: unit.facing * 15.0, vy: vyOff * 0.55, radius: 15, movePower: 28 + tier * 4, armorPen: 0.32,
                isUltimate: true, burstGroup: sharedUltF, multiHitDecay: 0.50, skillLabel: '全武裝浮游砲束',
                color: '#38bdf8', pierce: true, isHoming: false, isHeavyControl: true, hitIds: new Set(), life: 56
              });
            });
          });
          updateHud();
          return;
        }
        if (unit.spriteKey === 'press_assassin') {
          applySingleBattleBuff(0.25, 0);
          unit.superArmorTimer = 70;
          const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          if (foes.length > 0) {
            let nearest = foes[0], minD = Infinity;
            foes.forEach(e => { const d = Math.abs(shortestDeltaX(unit.x, e.x)); if (d < minD) { minD = d; nearest = e; } });
            unit.x = wrapX(nearest.x - unit.facing * 36);
            unit.y = nearest.y;
          }
          addFloatingText(unit.x, unit.y - 94, `📸 必殺・頭條獨家極速快門四連處決！(破甲60%・ATK+25% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fde047', 16);
          [0, 1, 2, 3].forEach(sIdx => {
            scheduleBattleAction(sIdx * 85, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play(sIdx === 3 ? 'burst' : 'sword_wave');
              addHitSpark(wrapX(unit.x + unit.facing * 38), unit.y - 32, sIdx % 2 === 0 ? '#fde047' : '#38bdf8', 98, true);
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 108 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 28) {
                  applyHitToTarget(unit, target, {
                    movePower: 26 + tier * 4, armorPen: 0.60, isUltimate: true,
                    skillLabel: `獨家快門處決第${sIdx + 1}拍`, isHeavyControl: sIdx === 3,
                    knockbackX: unit.facing * (sIdx === 3 ? 10.0 : 1.0), launchZ: sIdx === 3 ? 8.5 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        if (unit.spriteKey === 'magical_girl_ace') {
          applySingleBattleBuff(0.20, 0);
          addFloatingText(unit.x, unit.y - 94, `✨ 必殺・星塵五連魔導星彈！(遠攻5連發・命中遞減 | 餘${unit.ammo}/${unit.maxAmmo})`, '#e879f9', 16);
          const sharedStarBurst = new Map();
          [-1.5, -0.75, 0, 0.75, 1.5].forEach((vySpread, idx) => {
            scheduleBattleAction(idx * 85, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play('shoot_heavy');
              addHitSpark(wrapX(unit.x + unit.facing * 42), unit.y - 34, '#e879f9', 64, true, 'vfx_magic_star');
              GameState.projectiles.push({
                owner: unit,
                team: unit.team,
                x: wrapX(unit.x + unit.facing * 36),
                y: unit.y,
                z: 34,
                vx: unit.facing * 12.2,
                vy: vySpread,
                radius: 15,
                movePower: 36 + tier * 4,
                armorPen: 0.35,
                isUltimate: true,
                burstGroup: sharedStarBurst,
                multiHitDecay: 0.42,
                vfxKey: 'proj_heart',
                skillLabel: `星塵五連魔導彈第${idx + 1}發`,
                color: '#e879f9',
                pierce: false,
                isHoming: false,
                isHeavyControl: true,
                hitIds: new Set(),
                life: 58
              });
            });
          });
          updateHud();
          return;
        }

        // B. 豪體會女帝總長 (empress_brawler)：蓄力 1 秒 (1000ms 霸體黃金蓄力) 再釋放天崩重拳，附帶 2 秒暈眩 (120幀)！
        if (unit.spriteKey === 'empress_brawler') {
          applySingleBattleBuff(0.25, 0);
          unit.stateTimer = 75;
          unit.attackCd = 75;
          unit.superArmorTimer = 95;
          addFloatingText(unit.x, unit.y - 96, `🔥 必殺・霸王蓄力中 (1.0秒後天崩重擊＋2秒暈眩！)`, '#f43f5e', 16);
          addHitSpark(unit.x, unit.y - 32, '#f59e0b', 95, true, 'vfx_boost_aura');
          scheduleBattleAction(1000, () => {
            if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
            Sfx.play('artillery');
            GameState.screenShake = 13;
            const impactX = wrapX(unit.x + unit.facing * 92);
            unit.x = wrapX(unit.x + unit.facing * 56);
            addFloatingText(unit.x, unit.y - 94, `💥 天崩奧義解放！(暈眩 2.0 秒 | 餘${unit.ammo}/${unit.maxAmmo})`, '#fbbf24', 17);
            addHitSpark(impactX, unit.y - 32, '#ef4444', 185, true, 'vfx_explosion_heavy');
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(impactX, target.x);
              const dy = target.y - unit.y;
              if (Math.abs(dx) <= 175 && Math.abs(dy) <= WORLD.zHitTolerance + 42) {
                applyHitToTarget(unit, target, {
                  movePower: 48 + tier * 6,
                  armorPen: 0.40,
                  isUltimate: true,
                  skillLabel: '必殺・女帝蓄力天崩拳(暈2s)',
                  isStunCC: true,
                  stunFrames: 120,
                  knockbackX: (dx >= 0 ? 1 : -1) * 7.5,
                  launchZ: 0
                });
              }
            });
          });
          updateHud();
          return;
        }

        // C. 神樂九尾總長 (shrine_fox_ace)：釋放九尾紅蓮爆破與狐火彈幕後，大幅向後閃退 (220px) 拉開遠攻距離！
        if (unit.spriteKey === 'shrine_fox_ace') {
          applySingleBattleBuff(0.25, 0);
          Sfx.play('burst');
          addFloatingText(unit.x, unit.y - 94, `🦊 必殺・九尾紅蓮後閃！(全彈齊射＋大幅後閃 220px | 餘${unit.ammo}/${unit.maxAmmo})`, '#fb7185', 16);
          addHitSpark(unit.x, unit.y - 34, '#f43f5e', 140, true, 'vfx_fox_fire');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = Math.abs(shortestDeltaX(unit.x, target.x));
            const dy = Math.abs(target.y - unit.y);
            if (dx <= 140 && dy <= WORLD.zHitTolerance + 36) {
              applyHitToTarget(unit, target, {
                movePower: 30 + tier * 4,
                armorPen: 0.35,
                isUltimate: true,
                skillLabel: '九尾紅蓮護身震爆',
                isHeavyControl: true,
                knockbackX: unit.facing * 9.5,
                launchZ: 7.0
              });
            }
          });
          const sharedUltFox = new Map();
          [-1.8, -0.9, 0, 0.9, 1.8].forEach(vyOff => {
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 24),
              y: unit.y,
              z: 34,
              vx: unit.facing * 9.6,
              vy: vyOff,
              speed: 9.6,
              radius: 13,
              movePower: 22 + tier * 3,
              armorPen: 0.35,
              isUltimate: true,
              burstGroup: sharedUltFox,
              multiHitDecay: 0.45,
              vfxKey: 'vfx_fox_fire',
              skillLabel: '必殺・九尾紅蓮狐火',
              color: '#f43f5e',
              pierce: false,
              isHoming: true,
              isHeavyControl: false,
              hitIds: new Set(),
              life: 105
            });
          });
          // 大幅向後閃退拉開距離！
          unit.x = wrapX(unit.x - unit.facing * 220);
          addHitSpark(unit.x, unit.y - 30, '#f472b6', 75, false, 'vfx_slash_sakura');
          updateHud();
          return;
        }

        // D. 首席學生會長 (student_president)：2 連大範圍圓斬（單段威力略降，總傷與覆蓋率極佳）！
        if (unit.spriteKey === 'student_president') {
          applySingleBattleBuff(0.20, 0);
          addFloatingText(unit.x, unit.y - 94, `👑 必殺・王權雙重圓舞斬！(2連大範圍圓斬 | 餘${unit.ammo}/${unit.maxAmmo})`, '#fde047', 16);
          [0, 1].forEach(hitIdx => {
            scheduleBattleAction(hitIdx * 240, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play('burst');
              GameState.screenShake = 8;
              addHitSpark(unit.x, unit.y - 34, hitIdx === 0 ? '#fde047' : '#f43f5e', 195, true, 'vfx_slash_royal');
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                const dx = shortestDeltaX(unit.x, target.x);
                const dy = target.y - unit.y;
                if (Math.abs(dx) <= 195 && Math.abs(dy) <= WORLD.zHitTolerance + 44) {
                  applyHitToTarget(unit, target, {
                    movePower: 26 + tier * 4,
                    armorPen: 0.35,
                    isUltimate: true,
                    skillLabel: `必殺・王權圓斬第${hitIdx + 1}擊`,
                    isHeavyControl: hitIdx === 1,
                    knockbackX: (dx >= 0 ? 1 : -1) * (hitIdx === 1 ? 9.0 : 2.5),
                    launchZ: hitIdx === 1 ? 7.5 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        // 1. 坦克 (cc) 4 鍵必殺：依四大社團分流（皆本戰 DEF+35%・長控場）
        if (role === 'cc') {
          applySingleBattleBuff(0, 0.35);
          const cFac = unit.factionKey || 'sports';
          if (cFac === 'sports') {
            unit.x = wrapX(unit.x + unit.facing * 130);
            addFloatingText(unit.x, unit.y - 90, `🛡️ 必殺・鐵壁霸體衝陣！(DEF+35%・衝撞震暈2.4s | 餘${unit.ammo}/${unit.maxAmmo})`, '#34d399', 16);
            addHitSpark(unit.x, unit.y - 28, '#34d399', 175, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 165 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 38) {
                applyHitToTarget(unit, target, {
                  movePower: 24 + tier * 4, armorPen: 0.15, isUltimate: true,
                  skillLabel: '必殺・鐵壁霸體衝陣(2.4s)', isStunCC: true, stunFrames: 144,
                  knockbackX: unit.facing * 8.0, launchZ: 0
                });
              }
            });
          } else if (cFac === 'mech') {
            addFloatingText(unit.x, unit.y - 90, `🌀 必殺・重力力場裝甲展開！(DEF+35%・吸拉震暈2.4s | 餘${unit.ammo}/${unit.maxAmmo})`, '#38bdf8', 16);
            addHitSpark(unit.x, unit.y - 28, '#38bdf8', 195, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(unit.x, target.x);
              if (Math.abs(dx) <= 195 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 44) {
                target.x = wrapX(unit.x + (dx >= 0 ? 1 : -1) * Math.min(Math.abs(dx), 68));
                applyHitToTarget(unit, target, {
                  movePower: 22 + tier * 4, armorPen: 0.15, isUltimate: true,
                  skillLabel: '必殺・重力力場吸拉(2.4s)', isStunCC: true, stunFrames: 144,
                  knockbackX: 0, launchZ: 0
                });
              }
            });
          } else if (cFac === 'prefect') {
            addFloatingText(unit.x, unit.y - 90, `📣 必殺・全場肅靜威壓領域！(DEF+35%・前向長距震暈2.6s | 餘${unit.ammo}/${unit.maxAmmo})`, '#c084fc', 16);
            addHitSpark(wrapX(unit.x + unit.facing * 105), unit.y - 28, '#c084fc', 195, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dxFwd = shortestDeltaX(unit.x, target.x) * unit.facing;
              if (dxFwd >= -20 && dxFwd <= 240 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 46) {
                applyHitToTarget(unit, target, {
                  movePower: 21 + tier * 4, armorPen: 0.15, isUltimate: true,
                  skillLabel: '必殺・全場肅靜威壓(2.6s)', isStunCC: true, stunFrames: 156,
                  knockbackX: unit.facing * 4.5, launchZ: 0
                });
              }
            });
          } else {
            addFloatingText(unit.x, unit.y - 90, `🌸 必殺・神域結界大定身！(DEF+35%・210px結界2.6s | 餘${unit.ammo}/${unit.maxAmmo})`, '#f472b6', 16);
            addHitSpark(unit.x, unit.y - 28, '#f472b6', 210, true);
            GameState.entities.forEach(target => {
              if (target.team === unit.team) return;
              const dx = shortestDeltaX(unit.x, target.x);
              if (Math.abs(dx) <= 210 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 46) {
                applyHitToTarget(unit, target, {
                  movePower: 22 + tier * 4, armorPen: 0.15, isUltimate: true,
                  skillLabel: '必殺・神域結界大定身(2.6s)', isStunCC: true, stunFrames: 156,
                  knockbackX: (dx >= 0 ? 1 : -1) * 3.5, launchZ: 0
                });
              }
            });
          }
          updateHud();
          return;
        }

        // 2. 載具 (vehicle)：【旗艦全武裝展開 + 本戰ATK+25%/DEF+25%】200px 碾壓砲擊 + 震暈 1.5s
        if (role === 'vehicle') {
          applySingleBattleBuff(0.25, 0.25);
          GameState.entities.forEach(ally => {
            if (ally.team === unit.team && ally !== unit && ally.state !== 'KO' && !ally.isBaseFortress) {
              if (Math.abs(shortestDeltaX(unit.x, ally.x)) <= 260) {
                ally.superArmorTimer = Math.max(ally.superArmorTimer || 0, 150);
                ally.speedBoostTimer = Math.max(ally.speedBoostTimer || 0, 150);
                addFloatingText(ally.x, ally.y - 72, '🛡️ 補給霸體+疾走(2.5s)', '#2dd4bf', 13);
              }
            }
          });
          unit.x = wrapX(unit.x + unit.facing * 110);
          addFloatingText(unit.x, unit.y - 94, `🚌 必殺・旗艦全武裝展開！(本戰ATK/DEF+25%・破甲38% | 餘${unit.ammo}/${unit.maxAmmo}留用下場)`, '#2dd4bf', 16);
          addHitSpark(unit.x, unit.y - 34, '#2dd4bf', 195, true);
          Sfx.play('artillery');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = shortestDeltaX(unit.x, target.x);
            const dy = target.y - unit.y;
            if (Math.abs(dx) <= 200 && Math.abs(dy) <= WORLD.zHitTolerance + 44) {
              applyHitToTarget(unit, target, {
                movePower: 42 + tier * 7,
                armorPen: 0.38,
                isUltimate: true,
                skillLabel: '必殺・旗艦全武裝轟擊(破甲38%)',
                isStunCC: true,
                stunFrames: 90,
                knockbackX: unit.facing * 9.5,
                launchZ: 0
              });
            }
          });
          updateHud();
          return;
        }

        // 3. 砲兵 (artillery) 4 鍵必殺：依四大社團分流（總傷等價・破甲60%・本戰ATK+20%）
        if (role === 'artillery') {
          applySingleBattleBuff(0.20, 0);
          const aFac = unit.factionKey || 'prefect';
          if (aFac === 'sports') {
            Sfx.play('burst');
            addFloatingText(unit.x, unit.y - 90, `⚾ 必殺・流星魔球全壘打！(超高速貫穿巨球・破甲60% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fbbf24', 16);
            GameState.projectiles.push({
              owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 42), y: unit.y, z: 34,
              vx: unit.facing * 16.5, vy: 0, radius: 22, movePower: 52 + tier * 7, armorPen: 0.60,
              isUltimate: true, skillLabel: '必殺・流星魔球全壘打(破甲60%)', color: '#fbbf24',
              pierce: true, isHoming: false, isHeavyControl: true, hitIds: new Set(), life: 52
            });
          } else if (aFac === 'shrine') {
            addFloatingText(unit.x, unit.y - 90, `🏹 必殺・百鬼破魔箭雨！(4道延遲落點破魔柱・破甲60% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fb7185', 16);
            const foes = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
            [0, 1, 2, 3].forEach(idx => {
              const locked = foes.length > 0 ? foes[idx % foes.length] : null;
              const dropX = locked ? wrapX(locked.x + (idx - 1.5) * 28) : wrapX(unit.x + unit.facing * (150 + idx * 70));
              const dropY = locked ? locked.y : unit.y;
              addHitSpark(dropX, dropY - 12, '#fb7185', 38, false);
              scheduleBattleAction(340 + idx * 140, () => {
                if (!unit || GameState.isTimeUp || activeLayer !== 'battle') return;
                Sfx.play('artillery');
                addHitSpark(dropX, dropY - 36, '#f43f5e', 95, true);
                GameState.entities.forEach(target => {
                  if (target.team === unit.team || target.state === 'KO') return;
                  if (Math.abs(shortestDeltaX(dropX, target.x)) <= 86 && Math.abs(target.y - dropY) <= WORLD.zHitTolerance + 24) {
                    applyHitToTarget(unit, target, {
                      movePower: 30 + tier * 5, armorPen: 0.60, isUltimate: true,
                      skillLabel: `破魔箭雨第${idx + 1}矢(破甲60%)`, isHeavyControl: true,
                      knockbackX: unit.facing * 6.0, launchZ: 5.5
                    });
                  }
                });
              });
            });
          } else if (aFac === 'mech') {
            // 極限Cos研：X軸狹窄軌道砲（僅限施放者當前 Y 軸 ±32px，上下走位可躲）
            Sfx.play('burst');
            addFloatingText(unit.x, unit.y - 90, `⚡ 必殺・超載雷暴軌道砲！(X軸狹窄貫穿・破甲60% | 餘${unit.ammo}/${unit.maxAmmo})`, '#38bdf8', 16);
            [80, 180, 280, 380, 480].forEach(ox => addHitSpark(wrapX(unit.x + unit.facing * ox), unit.y - 34, '#38bdf8', 64, true));
            GameState.entities.forEach(target => {
              if (target.team === unit.team || target.state === 'KO') return;
              const dxFwd = shortestDeltaX(unit.x, target.x) * unit.facing;
              const dy = Math.abs(target.y - unit.y);
              if (dxFwd >= 0 && dxFwd <= 540 && dy <= 32) {
                applyHitToTarget(unit, target, {
                  movePower: 50 + tier * 7, armorPen: 0.60, isUltimate: true,
                  skillLabel: '必殺・超載雷暴軌道砲(破甲60%)', isHeavyControl: true,
                  knockbackX: unit.facing * 10.5, launchZ: 5.0
                });
              }
            });
          } else {
            // 【V11.2 強化】學生會交響三連重砲陣改為鎖敵精準彈道（玩家與 NPC 皆能穩定命中移動目標）
            addFloatingText(unit.x, unit.y - 90, `🎺 必殺・交響鎖敵三連重砲！(3連鎖敵重砲・破甲60%・ATK+20% | 餘${unit.ammo}/${unit.maxAmmo})`, '#f59e0b', 16);
            [0, 1, 2].forEach((idx) => {
              scheduleBattleAction(idx * 120, () => {
                if (!unit || unit.state === 'KO' || GameState.isTimeUp || activeLayer !== 'battle') return;
                Sfx.play('artillery');
                const liveFoes = GameState.entities
                  .filter(e => e.team !== unit.team && e.state !== 'KO')
                  .sort((a, b) => Math.abs(shortestDeltaX(unit.x, a.x)) - Math.abs(shortestDeltaX(unit.x, b.x)));
                const lockTarget = liveFoes.length > 0 ? liveFoes[idx % liveFoes.length] : null;
                const flightFrames = 18 + idx * 2;
                let signedDx = unit.facing * (160 + idx * 70);
                let targetY = unit.y;
                if (lockTarget) {
                  // 自動鎖定敵方當前位置與微幅前置預判，確保近中遠距離皆能精準覆蓋
                  const leadX = (lockTarget.vx || 0) * (flightFrames * 0.35);
                  signedDx = shortestDeltaX(unit.x, wrapX(lockTarget.x + leadX));
                  targetY = Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, lockTarget.y));
                  if (Math.abs(signedDx) > 10) unit.facing = signedDx >= 0 ? 1 : -1;
                }
                const gravityLob = 0.72;
                const vz = (0.5 * gravityLob * flightFrames * flightFrames - 36) / flightFrames;
                const groundX = wrapX(unit.x + signedDx);
                GameState.projectiles.push({
                  owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 24), y: unit.y, z: 36,
                  vx: (signedDx - unit.facing * 24) / flightFrames, vy: (targetY - unit.y) / flightFrames, vz, gravityLob,
                  isParabolaAoe: true, aoeRadius: 155, targetGroundX: groundX, targetGroundY: targetY,
                  radius: 20, movePower: 40 + tier * 6, armorPen: 0.60, isUltimate: true,
                  skillLabel: `交響鎖敵重砲第${idx + 1}彈(破甲60%)`, color: '#f59e0b',
                  pierce: false, isHoming: false, isHeavyControl: true, hitIds: new Set(), life: flightFrames + 8
                });
              });
            });
          }
          updateHud();
          return;
        }

        // 4. 刺客 (assassin)：【高破甲處決 + 本戰ATK+20%】瞬身鎖敵 3連極限 60% 破甲斬
        if (role === 'assassin') {
          applySingleBattleBuff(0.20, 0);
          const enemies = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
          if (enemies.length > 0) {
            let nearest = enemies[0];
            let minD = Infinity;
            enemies.forEach(e => {
              const d = Math.abs(shortestDeltaX(unit.x, e.x));
              if (d < minD) { minD = d; nearest = e; }
            });
            unit.x = wrapX(nearest.x - unit.facing * 32);
            unit.y = nearest.y;
          } else {
            unit.x = wrapX(unit.x + unit.facing * 160);
          }
          addFloatingText(unit.x, unit.y - 90, `🗡️ 必殺・絕命破甲處決！(3段破甲60%・ATK+20% | 餘${unit.ammo}/${unit.maxAmmo}留用下場)`, '#e879f9', 16);
          [0, 1, 2].forEach(sIdx => {
            scheduleBattleAction(sIdx * 105, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play(sIdx === 2 ? 'burst' : 'punch3');
              const slashX = wrapX(unit.x + unit.facing * 42);
              addHitSpark(slashX, unit.y - 32, '#e879f9', 92, true);
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                if (Math.abs(shortestDeltaX(slashX, target.x)) <= 96 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 24) {
                  applyHitToTarget(unit, target, {
                    movePower: 22 + tier * 3,
                    armorPen: 0.60,
                    isUltimate: true,
                    skillLabel: `絕命處決第${sIdx + 1}斬(破甲60%)`,
                    isHeavyControl: sIdx === 2,
                    knockbackX: unit.facing * (sIdx === 2 ? 9.5 : 1.5),
                    launchZ: sIdx === 2 ? 8.2 : 0
                  });
                }
              });
            });
          });
          updateHud();
          return;
        }

        // 5. 普通遠攻 (ranged)：【五連貫穿全屏彈幕 + 本戰ATK+20%】
        if (role === 'ranged') {
          applySingleBattleBuff(0.20, 0);
          Sfx.play('shoot_heavy');
          addFloatingText(unit.x, unit.y - 90, `🏹 必殺・漫天星雨五連彈幕！(破甲28%・ATK+20% | 餘${unit.ammo}/${unit.maxAmmo}留用下場)`, '#22d3ee', 16);
          const sharedUltGroup = new Map();
          [-2.0, -1.0, 0, 1.0, 2.0].forEach(vyAngle => {
            GameState.projectiles.push({
              owner: unit,
              team: unit.team,
              x: wrapX(unit.x + unit.facing * 40),
              y: unit.y,
              z: 32,
              vx: unit.facing * 12.8,
              vy: vyAngle,
              radius: 16,
              movePower: 22 + tier * 4,
              armorPen: 0.28,
              isUltimate: true,
              burstGroup: sharedUltGroup,
              multiHitDecay: 0.55,
              skillLabel: '漫天星雨五連彈幕(破甲28%)',
              color: '#22d3ee',
              pierce: true,
              isHoming: false,
              isHeavyControl: true,
              hitIds: new Set(),
              life: 44
            });
          });
          updateHud();
          return;
        }

        // 6. 斥候 (scout)：【長距貫穿閃電突襲 + 震暈1.2s + 本戰ATK+20%】
        if (role === 'scout') {
          applySingleBattleBuff(0.20, 0);
          Sfx.play('burst');
          const startX = unit.x;
          const midX = wrapX(startX + unit.facing * 110);
          unit.x = wrapX(startX + unit.facing * 220);
          addFloatingText(unit.x, unit.y - 90, `⚡ 必殺・極限疾風全場突襲！(220px・破甲28%・ATK+20% | 餘${unit.ammo}/${unit.maxAmmo}留用下場)`, '#38bdf8', 16);
          addHitSpark(midX, unit.y - 30, '#38bdf8', 90, true);
          addHitSpark(unit.x, unit.y - 30, '#facc15', 110, true);
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(midX, target.x)) <= 135 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 30) {
              applyHitToTarget(unit, target, {
                movePower: 34 + tier * 5,
                armorPen: 0.28,
                isUltimate: true,
                skillLabel: '極限疾風全場突襲(破甲28%)',
                isStunCC: true,
                stunFrames: 72,
                knockbackX: unit.facing * 8.0,
                launchZ: 0
              });
            }
          });
          updateHud();
          return;
        }

        // 7. 普通近戰 / 皇牌 (melee / ace) 4 鍵必殺：依四大社團分流（總傷等價・本戰ATK+20~25%）
        const isAce = role === 'ace';
        const mFac = unit.factionKey || 'sports';
        applySingleBattleBuff(isAce ? 0.25 : 0.20, 0);
        const slashRadius = isAce ? 195 : 175;
        const slashPen = isAce ? 0.38 : 0.32;
        const slashPower = (isAce ? 44 : 40) + tier * 6;
        Sfx.play('burst');

        if (mFac === 'shrine') {
          // 神樂組：櫻吹雪居合三連閃（高速直線三連斬）
          addFloatingText(unit.x, unit.y - 90, `🌸 必殺・櫻吹雪居合三連閃！(破甲${Math.round(slashPen*100)}% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fb7185', 16);
          [0, 1, 2].forEach(sIdx => {
            scheduleBattleAction(sIdx * 110, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              unit.x = wrapX(unit.x + unit.facing * 52);
              Sfx.play(sIdx === 2 ? 'burst' : 'punch3');
              addHitSpark(wrapX(unit.x + unit.facing * 32), unit.y - 30, '#f472b6', 110, true, 'vfx_slash_sakura');
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                if (Math.abs(shortestDeltaX(unit.x, target.x)) <= 125 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 30) {
                  applyHitToTarget(unit, target, {
                    movePower: Math.round(slashPower * 0.45), armorPen: slashPen, isUltimate: true,
                    skillLabel: `居合三連閃第${sIdx + 1}斬`, isHeavyControl: sIdx === 2,
                    knockbackX: unit.facing * (sIdx === 2 ? 9.5 : 2.0), launchZ: sIdx === 2 ? 7.5 : 0
                  });
                }
              });
            });
          });
        } else if (mFac === 'mech') {
          // 極限Cos研：近身魔導重斬＋追加中距貫穿能量波
          unit.x = wrapX(unit.x + unit.facing * 55);
          addFloatingText(unit.x, unit.y - 90, `⚡ 必殺・過載魔導雙重斬擊波！(破甲${Math.round(slashPen*100)}% | 餘${unit.ammo}/${unit.maxAmmo})`, '#38bdf8', 16);
          addHitSpark(wrapX(unit.x + unit.facing * 45), unit.y - 30, '#38bdf8', 155, true, 'vfx_magic_star');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            if (Math.abs(shortestDeltaX(wrapX(unit.x + unit.facing * 45), target.x)) <= 140 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 36) {
              applyHitToTarget(unit, target, {
                movePower: Math.round(slashPower * 0.72), armorPen: slashPen, isUltimate: true,
                skillLabel: '魔導重斬(近段)', isHeavyControl: true, knockbackX: unit.facing * 7.5, launchZ: 5.5
              });
            }
          });
          GameState.projectiles.push({
            owner: unit, team: unit.team, x: wrapX(unit.x + unit.facing * 44), y: unit.y, z: 32,
            vx: unit.facing * 12.5, vy: 0, radius: 18, movePower: Math.round(slashPower * 0.55),
            armorPen: slashPen, isUltimate: true, skillLabel: '魔導斬擊波(遠段)', color: '#38bdf8',
            pierce: true, isHoming: false, isHeavyControl: true, hitIds: new Set(), life: 36
          });
        } else if (mFac === 'prefect') {
          // 學生會：星耀圓舞雙段旋風斬（周身360°防圍毆）
          addFloatingText(unit.x, unit.y - 90, `✨ 必殺・星耀圓舞雙段旋風斬！(破甲${Math.round(slashPen*100)}% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fde047', 16);
          [0, 1].forEach(hIdx => {
            scheduleBattleAction(hIdx * 130, () => {
              if (!unit || unit.state === 'KO' || GameState.isTimeUp) return;
              Sfx.play('burst');
              addHitSpark(unit.x, unit.y - 30, hIdx === 0 ? '#fde047' : '#c084fc', 165, true, 'vfx_slash_royal');
              GameState.entities.forEach(target => {
                if (target.team === unit.team) return;
                const dx = shortestDeltaX(unit.x, target.x);
                if (Math.abs(dx) <= 170 && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 40) {
                  applyHitToTarget(unit, target, {
                    movePower: Math.round(slashPower * 0.58), armorPen: slashPen, isUltimate: true,
                    skillLabel: `星耀圓舞斬第${hIdx + 1}段`, isHeavyControl: hIdx === 1,
                    knockbackX: (dx >= 0 ? 1 : -1) * (hIdx === 1 ? 9.0 : 2.5), launchZ: hIdx === 1 ? 7.0 : 0
                  });
                }
              });
            });
          });
        } else {
          // 豪體會：超新星流星裂地重扣（飛躍砸地大震飛）
          unit.x = wrapX(unit.x + unit.facing * 85);
          addFloatingText(unit.x, unit.y - 90, `🔥 必殺・超新星流星裂地重扣！(半徑${slashRadius}px・破甲${Math.round(slashPen*100)}% | 餘${unit.ammo}/${unit.maxAmmo})`, '#fb7185', 16);
          addHitSpark(wrapX(unit.x + unit.facing * 45), unit.y - 30, '#f43f5e', slashRadius, true, 'vfx_hit_starburst');
          GameState.entities.forEach(target => {
            if (target.team === unit.team) return;
            const dx = shortestDeltaX(wrapX(unit.x + unit.facing * 40), target.x);
            if (Math.abs(dx) <= slashRadius && Math.abs(target.y - unit.y) <= WORLD.zHitTolerance + 42) {
              applyHitToTarget(unit, target, {
                movePower: slashPower, armorPen: slashPen, isUltimate: true,
                skillLabel: `奧義・超新星裂地重扣(破甲${Math.round(slashPen*100)}%)`,
                isHeavyControl: true, knockbackX: unit.facing * 11.5, launchZ: 8.5
              });
            }
          });
        }
        updateHud();
      }

      function performMeleeHitCheck(attacker, opts) {
        GameState.entities.forEach(target => {
          if (target.team === attacker.team) return;
          const distX = Math.abs(shortestDeltaX(opts.hitX, target.x));
          const distY = Math.abs(target.y - attacker.y);
          const hitBoxBonus = target.isGiantTank ? 28 : 0;

          if (distX <= opts.hitRangeX + hitBoxBonus && distY <= WORLD.zHitTolerance + hitBoxBonus) {
            applyHitToTarget(attacker, target, opts);
          }
        });
      }

      function applyHitToTarget(attacker, target, opts) {
        if (!target) return;
        const aFac = attacker ? (attacker.factionKey || 'sports') : 'sports';
        const hitVfxByFac = { sports: 'vfx_hit_starburst', shrine: 'vfx_slash_sakura', mech: 'vfx_magic_star', prefect: 'vfx_slash_royal' };
        addHitSpark(target.x, target.y - 34, opts.isUltimate ? '#fde047' : '#f43f5e', opts.isUltimate ? 78 : 42, !!opts.isUltimate, hitVfxByFac[aFac]);
        if (aFac === 'sports' && opts.knockbackX) {
          opts = { ...opts, knockbackX: opts.knockbackX * 1.15 };
        }
        if (aFac === 'prefect' && attacker && attacker.skillKCd > 20 && !opts.isUltimate) {
          attacker.skillKCd = Math.max(15, attacker.skillKCd - 4);
        }
        // 【v2.8 破甲法則】1~3鍵維持 v2.6 純六圍（僅砲兵與刺客有破甲，其餘0%破甲）；4鍵必殺技(單場限1次)依招式享有破甲！
        const allowPen = (attacker && (attacker.role === 'artillery' || attacker.role === 'assassin')) || !!opts.isUltimate;
        const effectiveArmorPen = allowPen ? (opts.armorPen || 0) : 0;

        const calcRes = calculateDamage(
          attacker.atk,
          opts.movePower,
          target.def,
          opts.skillLabel,
          target.name,
          effectiveArmorPen
        );
        const dmgScale = opts.damageScale !== undefined ? opts.damageScale : 1.0;
        const finalDmg = Math.max(1, Math.round(calcRes.finalDmg * dmgScale));
        const isScratch = calcRes.isScratch || finalDmg <= 1;

        target.squashX = 1.22;
        target.squashY = 0.8;
        target.hitFlashTimer = 7;

        if (target.state === 'KO') {
          if (target.isBaseFortress) return;
          if (target.z > 0 || (target.koHitCd && target.koHitCd > 0)) return;
          target.koHitCd = 24;
          target.koBounceCount += 1;
          GameState.otgChainCount += 1;
          GameState.otgBannerTimer = 90;

          const pushDir = opts.knockbackX >= 0 ? 1 : -1;
          target.vx = pushDir * 2.2;
          target.vz = 2.8;
          target.z = 1;
          target.koAirAngle = 0;
          target.squashX = 1.14;
          target.squashY = 0.86;

          Sfx.play('bounce');
          VerifyState.mark('v5_otg');

          addFloatingText(target.x, target.y - 56, `💫 小彈追擊 x${target.koBounceCount}`, '#f472b6', 14);
          addHitSpark(target.x, target.y - 18, '#f472b6', 24, false);

          const banner = document.getElementById('otgBanner');
          const countText = document.getElementById('otgCountText');
          if (banner && countText) {
            banner.classList.remove('hidden');
            countText.textContent = `倒地追擊 ${GameState.otgChainCount} 次`;
          }
          return;
        }

        target.hp = Math.max(0, target.hp - finalDmg);

        if (attacker.team === 'ally') {
          GameState.comboCount += 1;
          GameState.comboTimer = 95;
        }

        const sideOffset = (target.facing >= 0 ? -36 : 36) + ((GameState.comboCount % 3) - 1) * 14;
        const headClearY = target.y - target.z - (target.isGiantTank ? 142 : 124);
        if (opts.isStunCC) {
          addFloatingText(target.x + sideOffset, headClearY - 6, `⚡ 控場震暈 (-${finalDmg})`, '#22d3ee', 15);
        } else if (isScratch) {
          Sfx.play('clink');
          addFloatingText(target.x + sideOffset, headClearY, `🛡️ -${finalDmg} (高防刮痧!)`, '#38bdf8', 14);
        } else if (effectiveArmorPen >= 0.20) {
          addFloatingText(target.x + sideOffset, headClearY - 4, `💥 -${finalDmg} (破甲!)`, '#f97316', 17);
        } else if (dmgScale < 0.95) {
          addFloatingText(target.x + sideOffset, headClearY, `-${finalDmg} (連段/近身減傷)`, '#34d399', 14);
        } else {
          addFloatingText(target.x + sideOffset, headClearY, `-${finalDmg}`, '#fbbf24', 17);
        }
        addHitSpark(target.x, target.y - target.z - 32, opts.isStunCC ? '#22d3ee' : (isScratch ? '#38bdf8' : '#facc15'), 26, false);

        if (target.hp <= 0) {
          target.hp = 0;
          target.state = 'KO';
          target.koTimer = 0;
          if (target.isBaseFortress) {
            target.vx = 0;
            target.vz = 0;
            target.z = 0;
            Sfx.play('artillery');
            addFloatingText(target.x, target.y - 95, '💥 守城基地HP歸0！結束後可發動佔領！', '#facc15', 16);
          } else {
            target.vx = Math.max(-4.5, Math.min(4.5, (opts.knockbackX || 2) * 0.55));
            target.vz = 4.2;
            target.z = 2;
            target.koAirAngle = -0.18;
            target.koBounceCount = 0;
            target.koHitCd = 28;
            Sfx.play('bounce');
            if (target.isVehicle && target.cargoCount > 0) {
              addFloatingText(target.x, target.y - 88, `💥 載具擊破！車內 ${target.cargoCount} 人殉爆！`, '#f43f5e', 16);
            } else {
              addFloatingText(target.x, target.y - 82, '💫_💫 擊倒躺平！', '#e879f9', 15);
            }
          }
        } else if (!target.isBaseFortress && target.superArmorTimer <= 0) {
          if (opts.isStunCC) {
            target.state = 'STUNNED';
            target.stunTimer = opts.stunFrames || 96;
            target.vx = opts.knockbackX;
          } else if (opts.isHeavyControl) {
            target.state = 'AIRBORNE';
            target.airborneFrames = 0;
            target.vx = Number.isFinite(opts.knockbackX) ? opts.knockbackX : (attacker && attacker.facing ? attacker.facing * 4 : 4);
            target.vz = Math.max(7.8, Number.isFinite(opts.launchZ) ? opts.launchZ : 7.8);
            target.z = 3;
          }
        }

        updateHud();
      }

      const DEFAULT_CONTROL_CONFIG = {
        p1: {
          up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
          s1: 'KeyF', s2: 'KeyG', s3: 'KeyH', s4: 'KeyR',
          gpIndex: 0,
          gpButtons: { s1: 2, s2: 0, s3: 1, s4: 3, pause: 9 }
        },
        p2: {
          up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
          s1: 'Numpad1', s2: 'Numpad2', s3: 'Numpad3', s4: 'Numpad4',
          gpIndex: 1,
          gpButtons: { s1: 2, s2: 0, s3: 1, s4: 3, pause: 9 }
        }
      };

      function loadControlConfig() {
        try {
          const raw = localStorage.getItem('magic_hex_controls_v39');
          if (!raw) return JSON.parse(JSON.stringify(DEFAULT_CONTROL_CONFIG));
          const parsed = JSON.parse(raw);
          return {
            p1: { ...DEFAULT_CONTROL_CONFIG.p1, ...(parsed.p1 || {}), gpButtons: { ...DEFAULT_CONTROL_CONFIG.p1.gpButtons, ...((parsed.p1 && parsed.p1.gpButtons) || {}) } },
            p2: { ...DEFAULT_CONTROL_CONFIG.p2, ...(parsed.p2 || {}), gpButtons: { ...DEFAULT_CONTROL_CONFIG.p2.gpButtons, ...((parsed.p2 && parsed.p2.gpButtons) || {}) } }
          };
        } catch (_) {
          return JSON.parse(JSON.stringify(DEFAULT_CONTROL_CONFIG));
        }
      }

      let ControlConfig = loadControlConfig();
      function saveControlConfig() {
        try { localStorage.setItem('magic_hex_controls_v39', JSON.stringify(ControlConfig)); } catch (_) {}
      }

      function formatKeyCodeLabel(code) {
        if (!code) return '未設定';
        if (code.startsWith('Key')) return code.slice(3);
        if (code.startsWith('Digit')) return code.slice(5);
        if (code.startsWith('Numpad')) return '小鍵盤 ' + code.slice(6);
        const map = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift' };
        return map[code] || code;
      }

      const Keys = { up: false, down: false, left: false, right: false };
      const KeysP2 = { up: false, down: false, left: false, right: false };
      const GpPrevState = { p1: {}, p2: {} };
      let activeRebindTarget = null;

      function switchControlledAllyInBattle(targetFighterOrCycle = null) {
        // 開戰後禁止中途切換手操單位，僅允許開戰前準備階段選定
        if (!GameState.isWaitingForStart) return;
        const controllableAllies = GameState.entities.filter(e => e.team === 'ally' && !e.isBaseFortress && e.state !== 'KO' && e.hp > 0);
        if (controllableAllies.length === 0) return;
        const currentPlayer = getPlayer();
        let nextPlayer = null;
        if (targetFighterOrCycle && typeof targetFighterOrCycle === 'object') {
          nextPlayer = targetFighterOrCycle;
        } else {
          const curIdx = controllableAllies.findIndex(e => e === currentPlayer);
          nextPlayer = controllableAllies[(curIdx + 1) % controllableAllies.length];
        }
        if (!nextPlayer) return;
        GameState.entities.forEach(e => {
          if (e.team === 'ally') e.isPlayer = (e === nextPlayer);
        });
        if (GameState.activeEngagementPlan && nextPlayer.hexUid) {
          GameState.activeEngagementPlan.selectedPlayerUid = nextPlayer.hexUid;
        }
        GameState.cameraX = nextPlayer.x;
        Sfx.play('shoot_light');
        addFloatingText(nextPlayer.x, nextPlayer.y - 80, `🎮 切換手操主控：${nextPlayer.name}`, '#38bdf8', 15);
        updateHud();
        if (GameState.isWaitingForStart) {
          showBattleReadyOverlay();
        }
      }


      const UNIT_PREBATTLE_LINES = {
        scout: [
          '「論機動力我可是全校第一，跟得上我的腳步嗎？」',
          '「先手搶位！在你們反應過來前就已經分出勝負了！」',
          '「這點距離一瞬間就能拉開，別想輕易碰到我！」',
          '「偵查完畢，敵陣的破綻我看得一清二楚！」'
        ],
        melee: [
          '「廢話少說，正面接下我這一擊試試看！」',
          '「社團的榮耀由我的雙拳守護，放馬過來吧！」',
          '「只要進入近身距離，勝率就是百分之百！」',
          '「熱身完畢！接下來是全力以赴的正面對決！」'
        ],
        ranged: [
          '「鎖定彈道與風向——我的射程內沒有死角！」',
          '「別想靠近一步，密集的彈幕會教你們什麼叫火力壓制！」',
          '「保持距離穩紮穩打，這就是遠程射手的鐵則。」',
          '「瞄準完成！準備迎接精準的連射洗禮吧！」'
        ],
        cc: [
          '「有我在前線頂著，誰都別想越雷池一步！」',
          '「儘管攻過來吧，這面鐵壁可不是裝飾品！」',
          '「防線穩固如山，任何突擊都會在這裡粉碎！」',
          '「做好覺悟了嗎？接下來可是會震得你動彈不得喔！」'
        ],
        artillery: [
          '「裝填高爆破甲彈！連重裝甲也一併轟穿！」',
          '「炮口校準完畢，準備享受震撼全場的轟鳴吧！」',
          '「不管是防線還是要塞，一發炮擊就能徹底瓦解！」',
          '「小心零距離的反擊炮火，靠近我可是很危險的！」'
        ],
        assassin: [
          '「影之步伐已鎖定目標……在察覺前就結束了。」',
          '「再厚的裝甲，在精準的破甲連斬面前也像紙一樣薄。」',
          '「別露出破綻喔，我可不會手下留情。」',
          '「一閃即逝的勝負，這就是暗部的戰鬥美學！」'
        ],
        vehicle: [
          '「引擎全開、武裝就緒！連同支援砲火一起碾過去！」',
          '「移動補給站出動！前線的後勤與火力全交給我！」',
          '「車廂狀況完美，全速突進敵方防線！」',
          '「重型載具碾壓開始，沒人能擋住這台移動堡壘！」'
        ],
        ace: [
          '「身為社團主力幹部，這一戰絕不允許敗北！」',
          '「看好了，這就是高階皇牌真正的實力差距！」',
          '「無論近戰還是突圍，我都會親手開闢勝利之路！」',
          '「全力應戰吧，我可不會輕易倒下！」'
        ],
        hero_sports: [
          '「豪體會女帝在此！用熱血與天崩拳讓全校見識體育魂！」',
          '「站在球場與戰場頂點的我，可沒有輸給任何人的打算！」',
          '「喝啊——！這份鍛鍊到極致的鬥氣，接招吧！」',
          '「豪體會全軍聽令，跟著我正面突破這道防線！」'
        ],
        hero_shrine: [
          '「神樂九尾之火在此顯現——無禮之徒，退散吧！」',
          '「千年古社的傳承與狐火結界，豈是輕易能撼動的！」',
          '「弓與刀與狐火，將為神樂組迎來優雅而徹底的勝利。」',
          '「看清楚這抹銀白狐影，下一秒就是勝負分曉之時！」'
        ],
        hero_mech: [
          '「滅世魔法少女參上！這根魔杖可是搭載重粒子規格的喔☆」',
          '「為了同人本與秋葉原的浪漫，星光五連彈全力發射！」',
          '「把現實改寫成滿分奇蹟吧！Magic Starlight Break！」',
          '「哼哼，敢小看 Cos 研的科技與魔力，可是會吃大苦頭的！」'
        ],
        hero_prefect: [
          '「首席學生會長在此宣告：違反學園秩序者，就地裁決！」',
          '「以星耀學生會之名，用絕對的王權與紀律統御全場！」',
          '「二連圓斬之下無一例外——展現你們的覺悟吧！」',
          '「學園的未來由學生會引領，這場對決的勝者早已註定！」'
        ]
      };

      function pickUnitDialogueLine(u) {
        if (!u) return '「準備迎戰！」';
        const sk = u.spriteKey || '';
        const club = u.club || '';
        let poolKey = u.role || 'melee';
        if (u.isHero || sk === 'empress_brawler' || sk === 'shrine_fox_ace' || sk === 'magical_girl_ace' || sk === 'student_president') {
          if (sk === 'empress_brawler' || club.includes('豪體會')) poolKey = 'hero_sports';
          else if (sk === 'shrine_fox_ace' || club.includes('神樂')) poolKey = 'hero_shrine';
          else if (sk === 'magical_girl_ace' || club.includes('Cosplay')) poolKey = 'hero_mech';
          else if (sk === 'student_president' || club.includes('學生會')) poolKey = 'hero_prefect';
        }
        const arr = UNIT_PREBATTLE_LINES[poolKey] || UNIT_PREBATTLE_LINES.melee;
        return arr[Math.floor(Math.random() * arr.length)];
      }

      function renderPreBattleDialogue() {
        const box = document.getElementById('readyOverlayPreBattleDialogue');
        if (!box) return;
        const p1 = getPlayer();
        const p2 = getPlayer2() || GameState.entities.find(e => e.team === 'enemy' && !e.isBaseFortress && e.hp > 0) || GameState.entities.find(e => e.team === 'enemy');
        if (!p1 || !p2) { box.innerHTML = ''; return; }
        const p1Sp = (p1.spriteKey && SPRITE_DATA[p1.spriteKey] && SPRITE_DATA[p1.spriteKey].idle) || '';
        const p2Sp = (p2.spriteKey && SPRITE_DATA[p2.spriteKey] && SPRITE_DATA[p2.spriteKey].idle) || '';
        const p1Line = pickUnitDialogueLine(p1);
        const p2Line = pickUnitDialogueLine(p2);
        box.innerHTML = `
          <div class="p-2 rounded-xl bg-sky-950/55 border border-sky-400/50 flex items-center gap-2">
            ${p1Sp ? `<img src="${p1Sp}" alt="${p1.name}" style="width:48px; height:48px; object-fit:contain; flex-shrink:0;" class="rounded-lg bg-slate-900 border border-sky-400/40" />` : ''}
            <div class="min-w-0">
              <div class="text-[10px] font-black text-sky-300 truncate">🔵 ${p1.name}</div>
              <div class="text-[11px] text-slate-100 leading-snug mt-0.5">${p1Line}</div>
            </div>
          </div>
          <div class="p-2 rounded-xl bg-rose-950/55 border border-rose-400/50 flex items-center gap-2">
            ${p2Sp ? `<img src="${p2Sp}" alt="${p2.name}" style="width:48px; height:48px; object-fit:contain; flex-shrink:0;" class="rounded-lg bg-slate-900 border border-rose-400/40" />` : ''}
            <div class="min-w-0">
              <div class="text-[10px] font-black text-rose-300 truncate">🔴 ${p2.name}</div>
              <div class="text-[11px] text-slate-100 leading-snug mt-0.5">${p2Line}</div>
            </div>
          </div>
        `;
      }

      function showDefeatScreenModal(reasonText = '我方主基地失守或全軍覆沒！') {
        if (HexWorld.victoryAchieved || HexWorld.defeatShown) return;
        HexWorld.defeatShown = true;
        clearEnemyTurnTimers();
        HexWorld.isEnemyTurnRunning = false;
        const modal = document.getElementById('defeatScreenModal');
        if (!modal) return;
        const descEl = document.getElementById('defeatModalDesc');
        if (descEl) descEl.textContent = reasonText;
        const statsEl = document.getElementById('defeatModalStats');
        if (statsEl) {
          const remE = HexWorld.units.filter(u => u.team === 'enemy' && u.hp > 0).length;
          statsEl.innerHTML = `
            <div><span class="text-slate-400">堅持回合：</span><strong class="text-amber-300">TURN ${HexWorld.turn}</strong></div>
            <div><span class="text-slate-400">敵軍剩餘：</span><strong class="text-rose-300">${remE} 員</strong></div>
          `;
        }
        modal.classList.remove('hidden');
      }

      document.getElementById('btnDefeatRetryStage')?.addEventListener('click', () => {
        document.getElementById('defeatScreenModal')?.classList.add('hidden');
        HexWorld.defeatShown = false;
        initHexWorld({
          mode: HexWorld.gameMode || 'hero_story',
          chapter: HexWorld.storyChapter || 1,
          allyFaction: HexWorld.faction || 'sports',
          enemyFaction: HexWorld.enemyFaction || 'prefect',
          resetHeroCampaign: false
        });
        if (typeof saveTurnAutosave === 'function') saveTurnAutosave(false, { reason: 'turn_start' });
      });
      document.getElementById('btnDefeatOpenSave')?.addEventListener('click', () => {
        document.getElementById('defeatScreenModal')?.classList.add('hidden');
        HexWorld.defeatShown = false;
        renderSaveManagerModal();
        document.getElementById('modalSaveManager')?.classList.remove('hidden');
      });
      document.getElementById('btnDefeatBackMenu')?.addEventListener('click', () => {
        document.getElementById('defeatScreenModal')?.classList.add('hidden');
        HexWorld.defeatShown = false;
        document.getElementById('startMenuModal')?.classList.remove('hidden');
      });

      function showHeroStoryIntroModal(stageNum, allyFacKey, enemyFacKey) {
        const modal = document.getElementById('storyIntroModal');
        if (!modal) return;
        const aFac = FACTIONS[allyFacKey] || FACTIONS.sports;
        const eFac = FACTIONS[enemyFacKey] || FACTIONS.prefect;
        const aLeader = aFac.roster.find(r => r.code === 'T4-1') || aFac.roster[0];
        const eLeader = eFac.roster.find(r => r.code === 'T4-1') || eFac.roster[0];
        const aSp = getUnitSpriteKey({ factionKey: allyFacKey, ...aLeader });
        const eSp = getUnitSpriteKey({ factionKey: enemyFacKey, ...eLeader });
        const aUri = (SPRITE_DATA[aSp] && SPRITE_DATA[aSp].idle) || '';
        const eUri = (SPRITE_DATA[eSp] && SPRITE_DATA[eSp].idle) || '';
        const factionStageLines = {
          sports: {
            1: [
              `「熱身完畢！對面人再多，一記全壘打跟攔網照樣把他們陣線敲出缺口！」`,
              `「體育社的肌肉腦又衝過來了，全隊拉開射程，讓她們連邊都摸不到！」`
            ],
            2: [
              `「全員升上 T3 賽季主力！先搶下對面的副基地，把她們的補給線直接抄掉！」`,
              `「哼，靠蠻力打到中盤算你們厲害，但副基地的交叉火網可沒那麼好突破！」`
            ],
            3: [
              `「總決賽最後一局！不管對面坐鎮的是哪路四天王，今天操場的霸權歸豪體會！」`,
              `「既然敢踩進主基地防線，就用最強陣容讓你們見識什麼叫真正的學園王座！」`
            ]
          },
          shrine: {
            1: [
              `「結界已張，紙符與弓箭就位。先穩住社殿前線，靜待敵軍露餡再反打！」`,
              `「神樂組的巫女與忍者最麻煩了，前鋒壓緊距離，別給她們拉開佈陣的空間！」`
            ],
            2: [
              `「狐火漸盛，精銳已晉升 T3！優先奪取敵方副基地，斷其靈脈與後援！」`,
              `「想憑奇襲吃下副基地？我們的重裝防線早就等著你們自投羅網！」`
            ],
            3: [
              `「終局神樂奏響！以千年神社之名，今日便請對面交出學園的最高席位！」`,
              `「古老傳統也該退場了——這座主基地，就是神樂組止步的終點！」`
            ]
          },
          mech: {
            1: [
              `「魔導機甲出力 120%！就算只是紙箱裝甲跟同人砲，火力輸出也絕不輸任何人！」`,
              `「極限 Cos 研又把奇怪的改裝兵器開上戰場了！先壓制她們的前排別讓砲台架起來！」`
            ],
            2: [
              `「T3 實裝測試啟動！全體鎖定敵方副基地，把她們的工業產線改建成我們的攝影棚！」`,
              `「別小看正規軍的編制！副基地與精銳梯隊會把你們的二次元裝備拆成零件！」`
            ],
            3: [
              `「最終企劃『學園制霸』開拍！對面四天王都給我當這次壓軸大片的配角吧！」`,
              `「鬧劇到此為止！想搶下主基地，先問過我們壓箱底的四天王答不答應！」`
            ]
          },
          prefect: {
            1: [
              `「秩序不容挑釁。全員依戰術手冊展開防線，讓這群違規社團見識學生會的紀律！」`,
              `「學生會又擺出高高在上的架子了！今天就把她們的風紀條例撕個粉碎！」`
            ],
            2: [
              `「T3 交響重砲與演藝精銳到位。優先接管敵方副基地，切斷她們一切預算與增援！」`,
              `「想靠權力壓垮我們？副基地寸步不讓，讓學生會也嚐嚐苦頭！」`
            ],
            3: [
              `「最終樂章響起。征服這座主基地後，整個學園的星耀秩序將由學生會重新譜寫！」`,
              `「這就是最後防線了！無論學生會有多豪華的陣容，我們絕不會把社團自由拱手讓人！」`
            ]
          }
        };
        const facBook = factionStageLines[allyFacKey] || factionStageLines.sports;
        const pair = facBook[stageNum] || facBook[1];
        document.getElementById('storyIntroBadge').textContent = `HERO STORY · STAGE 0${stageNum}`;
        document.getElementById('storyIntroTitle').textContent = `${aFac.name} vs ${eFac.name}`;
        document.getElementById('storyIntroDialogues').innerHTML = `
          <div class="p-3 rounded-2xl bg-sky-950/60 border border-sky-400/50 flex items-center gap-3">
            ${aUri ? `<img src="${aUri}" class="w-16 h-16 object-contain rounded-xl bg-slate-900 border border-sky-400/40 shrink-0" />` : ''}
            <div>
              <div class="text-xs font-black text-sky-300">👑 ${aLeader.name} (${aFac.name})</div>
              <div class="text-xs sm:text-sm text-white mt-1">${pair[0]}</div>
            </div>
          </div>
          <div class="p-3 rounded-2xl bg-rose-950/60 border border-rose-400/50 flex items-center gap-3">
            ${eUri ? `<img src="${eUri}" class="w-16 h-16 object-contain rounded-xl bg-slate-900 border border-rose-400/40 shrink-0" />` : ''}
            <div>
              <div class="text-xs font-black text-rose-300">⚔️ ${eLeader.name} (${eFac.name})</div>
              <div class="text-xs sm:text-sm text-white mt-1">${pair[1]}</div>
            </div>
          </div>
        `;
        modal.classList.remove('hidden');
      }
      document.getElementById('btnCloseStoryIntro')?.addEventListener('click', () => {
        document.getElementById('storyIntroModal')?.classList.add('hidden');
      });

      let sidePanelCollapsed = false;
      document.getElementById('btnToggleSidePanel')?.addEventListener('click', (e) => {
        const hexAsideMobile = document.querySelector('#hexMapView > aside');
        if ((window.innerWidth <= 1023 || window.innerHeight <= 560) && hexAsideMobile && typeof window.__setMobileInfoDrawer === 'function') {
          const isOpen = hexAsideMobile.classList.contains('mobile-drawer-open');
          window.__setMobileInfoDrawer(!isOpen);
          e.currentTarget.textContent = !isOpen ? '✕ 收起資訊' : '◫ 展開側欄';
          return;
        }
        sidePanelCollapsed = !sidePanelCollapsed;
        const btn = e.currentTarget;
        btn.textContent = sidePanelCollapsed ? '◫ 展開側欄' : '◫ 收合側欄';
        const hexAside = document.querySelector('#hexMapView > aside');
        const hexSec = document.getElementById('hexMapSection');
        const batAside = document.querySelector('#battleSandboxView > aside');
        const batSec = document.getElementById('battleStageSection');
        [hexAside, batAside].forEach(el => {
          if (!el) return;
          if (sidePanelCollapsed) el.classList.add('hidden');
          else el.classList.remove('hidden');
        });
        [hexSec, batSec].forEach(el => {
          if (!el) return;
          el.style.gridColumn = sidePanelCollapsed ? '1 / -1' : '';
        });
        if (typeof renderHexMap === 'function') renderHexMap();
        if (typeof resizeCanvas === 'function') resizeCanvas();
      });

      function showBattleReadyOverlay() {
        const wasAlreadyWaiting = !!GameState.isWaitingForStart;
        GameState.isPaused = false;
        if (!wasAlreadyWaiting) {
          GameState.playerAutoAi = false;
          const chkAi = document.getElementById('chkReadyBattleAutoAi');
          if (chkAi) chkAi.checked = false;
        }
        if (HexWorld.gameMode === 'local_pvp') { GameState.isLocal2P = true; }
        syncBattleAutoAiBtn();
        if (typeof syncLocal2PButton === 'function') syncLocal2PButton();
        document.getElementById('battlePauseOverlay')?.classList.add('hidden');
        GameState.isWaitingForStart = true;
        const overlay = document.getElementById('battleReadyStartOverlay');
        if (!overlay) return;
        const player = getPlayer();
        const pickerEl = document.getElementById('readyOverlayUnitPicker');
        if (pickerEl) {
          const controllableAllies = GameState.entities.filter(e => e.team === 'ally' && !e.isBaseFortress && e.hp > 0);
          if (controllableAllies.length <= 1) {
            if (!GameState.isHexLinkedBattle) {
              const curEnemy = GameState.entities.find(e => e.team === 'enemy' && e.hp > 0);
              pickerEl.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="text-sky-300 font-bold">🎮 試玩我方：${player ? player.name : '守城要塞'}（無友軍・單挑）</span>
                  <div class="flex items-center gap-1.5">
                    <span class="text-rose-300 font-bold">🎯 敵方：</span>
                    <select id="selReadyCodexEnemy" class="bg-slate-900 border border-rose-500/60 rounded px-2 py-0.5 text-[11px] text-rose-200 font-bold max-w-[200px]">
                      ${buildCodexEnemyOptionsHtml(GameState.codexEnemyKey || 'random')}
                    </select>
                  </div>
                </div>
                <div class="text-[11px] text-rose-200/90 mt-1">目前對手：<strong class="text-white">${curEnemy ? curEnemy.name : '隨機'}</strong></div>
              `;
              const selReadyEn = pickerEl.querySelector('#selReadyCodexEnemy');
              if (selReadyEn) {
                selReadyEn.addEventListener('change', () => {
                  const chosen = selReadyEn.value || 'random';
                  EncFilter.tryoutEnemyKey = chosen;
                  const topSel = document.getElementById('selEncTryoutEnemy');
                  if (topSel) topSel.value = chosen;
                  initEntities(GameState.codexPlayerKey || 'volleyball_ace', { includeAlly: false, enemySpriteKey: chosen });
                });
              }
            } else {
              pickerEl.innerHTML = `<div class="text-xs text-sky-300 font-bold">🎮 本場我方參戰單位：${player ? player.name : '守城要塞'}（單騎出陣）</div>`;
            }
          } else {
            const allyReserves = (GameState.allyReserveQueue || []).filter(u => u && !u.isBaseFortress && u.hp > 0);
            const capTag = GameState.activeEngagementPlan ? getEngagementSlotCaps(GameState.activeEngagementPlan).label : '實戰編組';
            pickerEl.innerHTML = `
              <div class="text-xs font-black text-sky-300 flex items-center justify-between gap-2">
                <span>🎮 先發上場 (${controllableAllies.length} 員・點選切換手操隊長)</span>
                <span class="text-[10px] font-mono text-amber-300 shrink-0">${capTag}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                ${controllableAllies.map(allyF => {
                  const isCur = allyF.isPlayer;
                  return `<button type="button" data-ready-ally-id="${allyF.id}" class="btn-ready-pick-ally px-2.5 py-1.5 rounded-lg border text-left text-xs transition-all flex items-center justify-between ${
                    isCur
                      ? 'bg-sky-600/40 border-amber-300 text-white font-black shadow'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 font-bold'
                  }">
                    <span class="truncate">${isCur ? '👑 ' : '⚔️ '}${allyF.name}</span>
                    <span class="font-mono text-[10px] ${isCur ? 'text-amber-300' : 'text-emerald-300'} shrink-0">HP:${allyF.hp}/${allyF.maxHp}</span>
                  </button>`;
                }).join('')}
              </div>
              ${allyReserves.length > 0 ? `
                <div class="mt-2 pt-2 border-t border-slate-700/80">
                  <div class="text-[11px] font-bold text-amber-300 mb-1">⏳ 預備隊 (${allyReserves.length} 員・點擊與目前手操隊長互換先發)：</div>
                  <div class="flex flex-wrap gap-1.5">
                    ${allyReserves.map(ru => `<button type="button" data-ready-swap-uid="${ru.uid}" class="btn-ready-swap-reserve px-2 py-1 rounded-lg border border-amber-400/40 bg-slate-900/90 hover:bg-amber-900/40 text-[11px] font-bold text-amber-200 transition-all">🔄 ${ru.name} (HP:${ru.hp}/${ru.maxHp})</button>`).join('')}
                  </div>
                </div>
              ` : ''}
            `;
            pickerEl.querySelectorAll('.btn-ready-pick-ally').forEach(btn => {
              btn.addEventListener('click', () => {
                const fid = Number(btn.getAttribute('data-ready-ally-id'));
                const targetF = controllableAllies.find(x => x.id === fid);
                if (targetF) switchControlledAllyInBattle(targetF);
              });
            });
            pickerEl.querySelectorAll('.btn-ready-swap-reserve').forEach(btn => {
              btn.addEventListener('click', () => {
                const swapUid = Number(btn.getAttribute('data-ready-swap-uid'));
                const resIdx = (GameState.allyReserveQueue || []).findIndex(u => u && u.uid === swapUid);
                const curP = getPlayer() || controllableAllies[0];
                if (resIdx < 0 || !curP || curP.isBaseFortress) return;
                const [inUnit] = GameState.allyReserveQueue.splice(resIdx, 1);
                const outHexUnit = (GameState.activeEngagementPlan && GameState.activeEngagementPlan.allies)
                  ? GameState.activeEngagementPlan.allies.find(u => u.uid === curP.hexUid)
                  : null;
                const spawnX = curP.x;
                const spawnY = curP.y;
                const eIdx = GameState.entities.indexOf(curP);
                if (eIdx >= 0) GameState.entities.splice(eIdx, 1);
                if (outHexUnit) GameState.allyReserveQueue.push(outHexUnit);
                const newF = createFighterFromHexUnit(inUnit, 'ally', true, spawnX, spawnY, 1);
                GameState.entities.push(newF);
                GameState.cameraX = newF.x;
                Sfx.play('shoot_light');
                updateHud();
                showBattleReadyOverlay();
              });
            });
          }
        }
        if (player) {
          const mv = getUnitMovesetInfo(player);
          const titleEl = document.getElementById('readyOverlayUnitTitle');
          if (titleEl) titleEl.textContent = `手操隊長：${player.name} (${player.club || ''})`;
          const p2PickerEl = document.getElementById('readyOverlayP2Picker');
        if (p2PickerEl) {
          if (GameState.isLocal2P) {
            const controllableEnemies = GameState.entities.filter(e => e.team === 'enemy' && !e.isBaseFortress && e.hp > 0);
            const p2 = GameState.entities.find(e => e.isPlayer2 && e.state !== 'KO') || controllableEnemies[0];
            if (p2) {
              GameState.entities.forEach(e => { if (e.team === 'enemy') e.isPlayer2 = (e === p2); });
            }
            p2PickerEl.classList.remove('hidden');
            p2PickerEl.innerHTML = `<div class="text-xs font-black text-rose-300">🔴 2P 紅方主控單位（方向鍵 + 小鍵盤 1~4）：</div>` +
              `<div class="flex flex-wrap gap-1.5">` +
              controllableEnemies.map(en => `<button type="button" data-ready-p2-id="${en.id}" class="btn-ready-pick-p2 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all ${
                en.isPlayer2 ? 'bg-rose-500 text-white border-white font-black shadow' : 'bg-slate-900 hover:bg-slate-800 text-rose-200 border-rose-500/40'
              }">${en.isPlayer2 ? '👑 ' : ''}${en.name.replace(/^\[[^\]]+\]\s*/, '')} (HP:${en.hp})</button>`).join('') +
              `</div>`;
            p2PickerEl.querySelectorAll('.btn-ready-pick-p2').forEach(btn => {
              btn.addEventListener('click', () => {
                const eid = Number(btn.getAttribute('data-ready-p2-id'));
                const targetE = controllableEnemies.find(x => x.id === eid);
                if (targetE) {
                  GameState.entities.forEach(e => { if (e.team === 'enemy') e.isPlayer2 = (e === targetE); });
                  showBattleReadyOverlay();
                }
              });
            });
          } else {
            p2PickerEl.classList.add('hidden');
            GameState.entities.forEach(e => { e.isPlayer2 = false; });
          }
        }

        renderPreBattleDialogue();
        const gridEl = document.getElementById('readyOverlayMovesGrid');
          if (gridEl) {
            const st1 = getSkillRangeStyle(mv.s1.rangeType, mv.s1.available);
            const st2 = getSkillRangeStyle(mv.s2.rangeType, mv.s2.available);
            const st3 = getSkillRangeStyle(mv.s3.rangeType, mv.s3.available);
            const st4 = getSkillRangeStyle(mv.s4.rangeType, mv.s4.available);
            const readyCards = [
              `<div class="px-2 py-1 rounded border ${st1.cardCls} flex items-center justify-between gap-1"><span class="font-black ${st1.titleCls} truncate">[F/1] ${mv.s1.name}</span><span class="px-1 rounded text-[9px] font-black border ${st1.badgeCls} shrink-0">${st1.tag}</span></div>`,
              `<div class="px-2 py-1 rounded border ${st2.cardCls} flex items-center justify-between gap-1"><span class="font-black ${st2.titleCls} truncate">[G/2] ${mv.s2.name}</span><span class="px-1 rounded text-[9px] font-black border ${st2.badgeCls} shrink-0">${st2.tag}</span></div>`,
              `<div class="px-2 py-1 rounded border ${st3.cardCls} flex items-center justify-between gap-1"><span class="font-black ${st3.titleCls} truncate">[H/3] ${mv.s3.name}</span><span class="px-1 rounded text-[9px] font-black border ${st3.badgeCls} shrink-0">${st3.tag}</span></div>`,
              `<div class="px-2 py-1 rounded border ${st4.cardCls} flex items-center justify-between gap-1"><span class="font-black ${st4.titleCls} truncate">[R/4] ${mv.s4.name}</span><span class="px-1 rounded text-[9px] font-black border ${st4.badgeCls} shrink-0">${st4.ultTag}</span></div>`
            ];
            gridEl.innerHTML = readyCards.join('');
          }
        }
        overlay.classList.remove('hidden');
      }

      function dismissBattleReadyOverlay() {
        if (!GameState.isWaitingForStart) return;
        GameState.isWaitingForStart = false;
        const overlay = document.getElementById('battleReadyStartOverlay');
        if (overlay) overlay.classList.add('hidden');
        Sfx.play('shoot_light');
      }

      const chkReadyAutoAi = document.getElementById('chkReadyBattleAutoAi');
      if (chkReadyAutoAi) {
        chkReadyAutoAi.addEventListener('change', () => {
          GameState.playerAutoAi = !!chkReadyAutoAi.checked;
          if (typeof syncBattleAutoAiBtn === 'function') syncBattleAutoAiBtn();
        });
      }
      const btnStartReady = document.getElementById('btnStartBattleReady');
      if (btnStartReady) {
        btnStartReady.addEventListener('click', () => {
          const chk = document.getElementById('chkReadyBattleAutoAi');
          if (chk) {
            GameState.playerAutoAi = !!chk.checked;
            if (typeof syncBattleAutoAiBtn === 'function') syncBattleAutoAiBtn();
          }
          dismissBattleReadyOverlay();
        });
      }

      function getPlayer2() {
        if (!GameState.isLocal2P) return null;
        return GameState.entities.find(e => e.isPlayer2 && e.state !== 'KO') || null;
      }

      window.addEventListener('keydown', (e) => {
        if (activeRebindTarget) {
          e.preventDefault();
          if (e.code !== 'Escape') {
            if (activeRebindTarget.type === 'key') {
              ControlConfig[activeRebindTarget.player][activeRebindTarget.action] = e.code;
              saveControlConfig();
            }
          }
          activeRebindTarget = null;
          document.getElementById('rebindPromptBanner')?.classList.add('hidden');
          if (typeof renderControlSettingsModal === 'function') renderControlSettingsModal();
          return;
        }

        if (activeLayer !== 'battle' || GameState.isTimeUp) return;
        const code = e.code || '';
        const c1 = ControlConfig.p1;
        const c2 = ControlConfig.p2;

        if (GameState.isWaitingForStart) {
          if (e.key === ' ' || e.key === 'Enter' || [c1.s1, c1.s2, c1.s3, c1.s4, 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) {
            e.preventDefault();
            dismissBattleReadyOverlay();
            return;
          }
        }
        if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
          e.preventDefault();
          toggleBattlePause();
          return;
        }
        if (GameState.isPaused) return;
        if (e.key === 'Tab') {
          e.preventDefault();
          if (GameState.isWaitingForStart) switchControlledAllyInBattle(null);
          return;
        }

        // 1P 移動鍵 (單人模式時，1P 與 2P 的移動鍵皆可操作 1P)
        if (code === c1.up || (!GameState.isLocal2P && code === c2.up)) { Keys.up = true; e.preventDefault(); }
        if (code === c1.down || (!GameState.isLocal2P && code === c2.down)) { Keys.down = true; e.preventDefault(); }
        if (code === c1.left || (!GameState.isLocal2P && code === c2.left)) { Keys.left = true; e.preventDefault(); }
        if (code === c1.right || (!GameState.isLocal2P && code === c2.right)) { Keys.right = true; e.preventDefault(); }

        // 2P 移動鍵 (雙打模式時獨立操作 2P)
        if (GameState.isLocal2P) {
          if (code === c2.up) { KeysP2.up = true; e.preventDefault(); }
          if (code === c2.down) { KeysP2.down = true; e.preventDefault(); }
          if (code === c2.left) { KeysP2.left = true; e.preventDefault(); }
          if (code === c2.right) { KeysP2.right = true; e.preventDefault(); }
        }

        const player = getPlayer();
        if (player && !GameState.playerAutoAi) {
          // 1P 攻擊鍵 (預設 F=1, G=2, H=3, R=4；單人模式同時兼容 2P 按鍵 Keypad 1~4 與頂部數字鍵 1~4)
          if (code === c1.s1 || (!GameState.isLocal2P && (code === c2.s1 || code === 'Digit1'))) { e.preventDefault(); triggerLightAttack(player); }
          if (code === c1.s2 || (!GameState.isLocal2P && (code === c2.s2 || code === 'Digit2'))) { e.preventDefault(); triggerLightRanged(player); }
          if (code === c1.s3 || (!GameState.isLocal2P && (code === c2.s3 || code === 'Digit3'))) { e.preventDefault(); triggerHeavyBurst(player); }
          if (code === c1.s4 || (!GameState.isLocal2P && (code === c2.s4 || code === 'Digit4'))) { e.preventDefault(); triggerHeavyRanged(player); }
        }

        const player2 = getPlayer2();
        if (player2) {
          // 2P 攻擊鍵 (預設 Keypad / Numpad 1234)
          if (code === c2.s1) { e.preventDefault(); triggerLightAttack(player2); }
          if (code === c2.s2) { e.preventDefault(); triggerLightRanged(player2); }
          if (code === c2.s3) { e.preventDefault(); triggerHeavyBurst(player2); }
          if (code === c2.s4) { e.preventDefault(); triggerHeavyRanged(player2); }
        }
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code || '';
        const c1 = ControlConfig.p1;
        const c2 = ControlConfig.p2;
        if (code === c1.up || (!GameState.isLocal2P && code === c2.up)) Keys.up = false;
        if (code === c1.down || (!GameState.isLocal2P && code === c2.down)) Keys.down = false;
        if (code === c1.left || (!GameState.isLocal2P && code === c2.left)) Keys.left = false;
        if (code === c1.right || (!GameState.isLocal2P && code === c2.right)) Keys.right = false;

        if (code === c2.up) KeysP2.up = false;
        if (code === c2.down) KeysP2.down = false;
        if (code === c2.left) KeysP2.left = false;
        if (code === c2.right) KeysP2.right = false;
      });

      function clearAllHeldKeys() {
        Keys.up = Keys.down = Keys.left = Keys.right = false;
        KeysP2.up = KeysP2.down = KeysP2.left = KeysP2.right = false;
        _lastFrameTs = 0;
        _frameAccum = 0;
      }
      window.addEventListener('blur', clearAllHeldKeys);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) clearAllHeldKeys();
      });

      document.querySelectorAll('.dpad-btn').forEach(btn => {
        const dir = btn.getAttribute('data-dir');
        const startMove = (e) => { e.preventDefault(); Keys[dir] = true; };
        const endMove = (e) => { e.preventDefault(); Keys[dir] = false; };
        btn.addEventListener('mousedown', startMove);
        btn.addEventListener('mouseup', endMove);
        btn.addEventListener('mouseleave', endMove);
        btn.addEventListener('touchstart', startMove, { passive: false });
        btn.addEventListener('touchend', endMove, { passive: false });
      });

      document.getElementById('btnSkillJ').addEventListener('click', () => triggerLightAttack(getPlayer()));
      document.getElementById('btnSkillK').addEventListener('click', () => triggerHeavyBurst(getPlayer()));
      document.getElementById('btnSkillU').addEventListener('click', () => triggerLightRanged(getPlayer()));
      document.getElementById('btnSkillI').addEventListener('click', () => triggerHeavyRanged(getPlayer()));

      function updateUnitAI(unit) {
        if ((unit.isPlayer && !GameState.playerAutoAi) || unit.isPlayer2 || isUnitDisabled(unit)) return;

        if (unit.team === 'ally' && !GameState.allyAiEnabled) {
          unit.state = 'IDLE';
          return;
        }

        if (unit.team === 'enemy' && GameState.enemyAiMode === 'dummy') {
          unit.state = 'IDLE';
          return;
        }

        unit.aiThinkTimer--;
        if (unit.state === 'ATTACK') return;

        const potentialTargets = GameState.entities.filter(e => e.team !== unit.team && e.state !== 'KO');
        // HP 30% 以下時準許 AI 自行發動 4 鍵必殺技反撲（每場限 1 次）！
        if (!unit.isBaseFortress && unit.hp <= unit.maxHp * 0.30 && !unit.ultUsedInBattle && (unit.ammo || 0) > 0 && (unit.maxAmmo || 0) > 0 && unit.attackCd <= 0 && potentialTargets.length > 0) {
          const hasTargetInUltRange = potentialTargets.some(t => {
            const dxAbs = Math.abs(shortestDeltaX(unit.x, t.x));
            const dyAbs = Math.abs(t.y - unit.y);
            return dxAbs <= 360 && dyAbs <= 80;
          });
          if (hasTargetInUltRange) {
            unit.aiThinkTimer = 60;
            triggerHeavyRanged(unit);
            return;
          }
        }
        if (potentialTargets.length === 0) {
          unit.state = 'IDLE';
          return;
        }

        // 1. 【基地守城砲台專屬 AI】：不移動、無近戰，每 ~1.9 秒發射自動導引追蹤砲！
        if (unit.isBaseFortress) {
          unit.state = 'IDLE';
          let nearest = potentialTargets[0];
          let minD = Infinity;
          potentialTargets.forEach(t => {
            const d = Math.hypot(shortestDeltaX(unit.x, t.x), t.y - unit.y);
            if (d < minD) { minD = d; nearest = t; }
          });
          unit.facing = shortestDeltaX(unit.x, nearest.x) >= 0 ? 1 : -1;
          if (unit.lightRangedCd <= 0 && unit.aiThinkTimer <= 0) {
            unit.aiThinkTimer = 115; // 約 1.9 秒發射一發追蹤砲
            triggerBaseHomingCannon(unit, nearest);
          }
          return;
        }

        const isScoutUnit = unit.role === 'scout';
        const isAssassinUnit = unit.role === 'assassin';
        const backlineFoes = (isScoutUnit || isAssassinUnit) ? potentialTargets.filter(t => t.role === 'ranged' || t.role === 'artillery') : [];
        const scoutKiteMode = isScoutUnit && backlineFoes.length === 0;
        const isPureRanged = (unit.role === 'ranged' || unit.role === 'artillery' || unit.isVehicle || unit.role === 'vehicle' || scoutKiteMode) || (unit.team === 'enemy' && GameState.enemyAiMode === 'ranged');

        const searchPool = ((isScoutUnit || isAssassinUnit) && backlineFoes.length > 0) ? backlineFoes : potentialTargets;
        let target = null;
        let minDist = Infinity;
        searchPool.forEach(t => {
          const slotsFull = !isPureRanged && (t.meleeChasers || 0) >= 2;
          if (!slotsFull) {
            const dx = shortestDeltaX(unit.x, t.x);
            const dy = t.y - unit.y;
            const d = Math.hypot(dx, dy);
            if (d < minDist) {
              minDist = d;
              target = t;
            }
          }
        });

        let forcedFlankRanged = false;
        if (!target) {
          target = searchPool[0] || potentialTargets[0];
          forcedFlankRanged = true;
        } else if (!isPureRanged) {
          target.meleeChasers = (target.meleeChasers || 0) + 1;
        }

        const dx = shortestDeltaX(unit.x, target.x);
        const dy = target.y - unit.y;
        unit.facing = dx >= 0 ? 1 : -1;

        const preferRanged = isPureRanged || forcedFlankRanged;

        if (preferRanged) {
          // 【V2.4 遠攻 NPC 蛇形機動走位 (Serpentine S-Curve Movement)】
          // 讓遠攻與砲兵 NPC 持續以正弦/餘弦 S 型蛇形曲線上下游走與前後拉扯，既靈活閃避玩家直線彈幕，又會在交錯瞬間預判射擊！
          unit.aiWavePhase = (unit.aiWavePhase || ((unit.id || 1) * 1.85)) + 0.095;
          const serpY = Math.sin(unit.aiWavePhase) * 0.96;
          const serpX = Math.cos(unit.aiWavePhase * 0.65) * 0.52;
          const absDx = Math.abs(dx);

          let moveX = 0;
          let moveY = 0;
          if (absDx < 175) {
            // 被近身時邊後撤邊大角度蛇形擺動拉開距離
            moveX = -unit.facing * 0.92 + serpX * 0.35;
            moveY = serpY * 1.12 + (dy > 0 ? 0.25 : -0.25);
          } else if (absDx > 335) {
            // 距離過遠時以蛇形S步伐向前推進並微調對齊目標Y軸
            moveX = unit.facing * 0.85 + serpX * 0.35;
            moveY = serpY * 0.88 + (Math.abs(dy) > 26 ? (dy > 0 ? 0.45 : -0.45) : 0);
          } else {
            // 處於最佳射程 (175~335px) 時持續進行 S 型蛇形游擊走位！
            moveX = serpX * 0.82;
            moveY = serpY * 0.96 + (Math.abs(dy) > 50 ? (dy > 0 ? 0.58 : -0.58) : 0);
          }

          if (Math.abs(moveX) > 0.05 || Math.abs(moveY) > 0.05) {
            unit.x = wrapX(unit.x + moveX * unit.speed * 0.76);
            unit.y += moveY * unit.speed * 0.68;
            unit.state = 'MOVE';
          } else {
            unit.state = 'IDLE';
          }

          const isCloseDefenseK = (unit.role === 'artillery' && unit.skillTrait !== 'homing_low') || unit.isVehicle || unit.role === 'vehicle';
          const isRangedStyleK = unit.role === 'ranged' || unit.skillTrait === 'homing_low' || (unit.role === 'scout' && unit.skillTrait === 'fan_barrage');
          if (isCloseDefenseK && absDx <= 95 && Math.abs(dy) <= 42 && unit.skillKCd <= 0 && unit.aiThinkTimer <= 0) {
            unit.aiThinkTimer = 65;
            triggerHeavyBurst(unit);
          } else if (isRangedStyleK && absDx <= 420 && unit.skillKCd <= 0 && unit.aiThinkTimer <= 0 && Math.random() < 0.62) {
            unit.aiThinkTimer = 65;
            triggerHeavyBurst(unit);
          } else if (unit.role === 'scout' && unit.skillTrait === 'dash' && absDx >= 70 && absDx <= 230 && Math.abs(dy) <= 44 && unit.skillKCd <= 0 && unit.aiThinkTimer <= 0 && Math.random() < 0.45) {
            unit.aiThinkTimer = 65;
            triggerHeavyBurst(unit);
          } else if (Math.abs(dy) <= 56 && absDx <= 465 && unit.lightRangedCd <= 0 && unit.aiThinkTimer <= 0) {
            unit.aiThinkTimer = 38 + Math.floor(Math.random() * 22);
            triggerLightRanged(unit, false);
          } else if (unit.role === 'artillery' && absDx >= 105 && Math.abs(dy) <= 52 && unit.attackCd <= 0 && unit.aiThinkTimer <= 0 && unit.artKey1Mode && unit.artKey1Mode !== 'bat_counter' && unit.artKey1Mode !== 'drum_shock') {
            unit.aiThinkTimer = 36;
            triggerLightAttack(unit);
          } else if (unit.lightRangedCd <= 0 && unit.attackCd <= 0 && Math.random() < 0.026) {
            triggerLightRanged(unit, true);
          }
        } else {
          // 近戰 / 突進 / 控場 / 王牌 / 載具 AI：
          if (Math.abs(dx) > 58 || Math.abs(dy) > 20) {
            const angle = Math.atan2(dy, dx);
            unit.x = wrapX(unit.x + Math.cos(angle) * unit.speed * 0.76);
            unit.y += Math.sin(angle) * unit.speed * 0.64;
            unit.state = 'MOVE';

            // 若特色技是突進/多段斬/裂地波/衝鋒且已冷卻完畢，在中距離直接發動突進切入！
            const canGapCloseK = ['dash', 'multi_slash', 'shockwave_line', 'vehicle', 'fan_barrage', 'meteor_slam', 'shadow_assault', 'fox_flare', 'gravity_well', 'starlight_breaker', 'sonic_chord', 'royal_decree'].includes(unit.skillTrait);
            if (canGapCloseK && Math.abs(dx) >= 85 && Math.abs(dx) <= 195 && Math.abs(dy) <= 26 && unit.skillKCd <= 0 && unit.aiThinkTimer <= 0 && Math.random() < 0.45) {
              unit.aiThinkTimer = 65;
              triggerHeavyBurst(unit);
            } else if (target.role === 'scout' && Math.abs(dx) > 105 && Math.abs(dx) <= 420 && Math.abs(dy) <= 48 && unit.lightRangedCd <= 0 && unit.attackCd <= 0 && unit.aiThinkTimer <= 0 && Math.random() < 0.35) {
              // 【V12.1 新增】慢速近戰/重坦追不上風箏斥候時，積極以 2 鍵精準對射反制（僅限斥候，不影響遠攻與砲兵）
              unit.aiThinkTimer = 34;
              triggerLightRanged(unit, false);
            } else if (Math.abs(dx) > 105 && unit.lightRangedCd <= 0 && unit.attackCd <= 0 && Math.random() < 0.012) {
              // 【V2.4 新增】近戰單位在趕路或外圍沒事做時，也會隨手亂丟遠攻流彈，製造熱鬧的戰場流彈！
              triggerLightRanged(unit, true);
            }
          } else {
            unit.state = 'IDLE';
            // 貼身時：若 3 鍵特色技冷卻好了則施放特色技；否則積極使用 1 鍵三連普攻輸出！
            const ccTargetValid = unit.role !== 'cc' || (target.state !== 'DOWN' && (target.z || 0) <= 2);
            if (ccTargetValid && unit.skillKCd <= 0 && unit.aiThinkTimer <= 0 && Math.random() < 0.5) {
              unit.aiThinkTimer = 65;
              triggerHeavyBurst(unit);
            } else if (unit.aiThinkTimer <= 0 && unit.attackCd <= 0) {
              // 讓 AI 能打出流暢的普攻連段（連段第1、2段快速接招，第3段收招後稍作停頓）
              unit.aiThinkTimer = unit.comboStep < 2 ? 22 : (55 + Math.floor(Math.random() * 25));
              triggerLightAttack(unit);
            }
          }
        }
      }

      function updateFrame() {
        if (activeLayer !== 'battle' || GameState.isTimeUp || GameState.isWaitingForStart || GameState.isPaused) return;

        if (GameState.scheduledActions && GameState.scheduledActions.length > 0) {
          const due = [];
          const pending = [];
          for (let i = 0; i < GameState.scheduledActions.length; i++) {
            const act = GameState.scheduledActions[i];
            act.frames -= 1;
            if (act.frames <= 0) due.push(act);
            else pending.push(act);
          }
          GameState.scheduledActions = pending;
          for (let i = 0; i < due.length; i++) {
            const act = due[i];
            if (activeLayer !== 'battle' || GameState.isTimeUp || GameState.isPaused) break;
            if (act.sessionId !== GameState.battleSessionId) continue;
            try { act.fn(); } catch (e) {}
          }
        }

        // =====================================================================
        // 【V3.0 核心】4 vs 3 預備隊動態遞補上場機制
        // 當場上單位 KO 滿 90 幀 (1.5秒) 且該陣營預備隊尚有單位時，自動退休倒地單位並遞補新單位上場！
        // =====================================================================
        for (let idx = GameState.entities.length - 1; idx >= 0; idx--) {
          const u = GameState.entities[idx];
          if (u.state === 'KO' && !u.isBaseFortress) {
            u.koTimer = (u.koTimer || 0) + 1;
            const reserveQ = u.team === 'ally' ? GameState.allyReserveQueue : GameState.enemyReserveQueue;
            if (u.koTimer >= 90 && reserveQ && reserveQ.length > 0 && !u.replacedByReserve) {
              u.replacedByReserve = true;
              const nextHexUnit = reserveQ.shift();
              GameState.retiredEntities = GameState.retiredEntities || [];
              GameState.retiredEntities.push(u);
              GameState.entities.splice(idx, 1);

              const spawnX = u.team === 'ally' ? wrapX(GameState.cameraX - 280) : wrapX(GameState.cameraX + 280);
              const spawnY = 320 + Math.random() * 110;
              const needPlayer = u.isPlayer && !GameState.entities.some(e => e.isPlayer && e.state !== 'KO');
              const needPlayer2 = GameState.isLocal2P && u.isPlayer2 && !GameState.entities.some(e => e.isPlayer2 && e.state !== 'KO');
              const reinf = createFighterFromHexUnit(nextHexUnit, u.team, needPlayer, spawnX, spawnY, u.team === 'ally' ? 1 : -1);
              if (needPlayer2 && !reinf.isBaseFortress) reinf.isPlayer2 = true;
              GameState.entities.push(reinf);
              Sfx.play('burst');
              addFloatingText(
                reinf.x,
                reinf.y - 80,
                `🚨 【預備隊遞補上陣】${reinf.name} 投入戰場！(剩餘預備:${reserveQ.length})`,
                u.team === 'ally' ? '#38bdf8' : '#fb7185',
                15
              );
              updateHud();
            }
          }
        }

        const allies = GameState.entities.filter(e => e.team === 'ally');
        const enemies = GameState.entities.filter(e => e.team === 'enemy');
        const allyResEmpty = !GameState.allyReserveQueue || GameState.allyReserveQueue.length === 0;
        const enemyResEmpty = !GameState.enemyReserveQueue || GameState.enemyReserveQueue.length === 0;
        const allAlliesKO = allies.length > 0 && allies.every(e => e.state === 'KO') && allyResEmpty;
        const allEnemiesKO = enemies.length > 0 && enemies.every(e => e.state === 'KO') && enemyResEmpty;

        const wipeBanner = document.getElementById('wipeoutBanner');
        const wipeTitle = document.getElementById('wipeoutTitle');
        const wipeTimerText = document.getElementById('wipeoutTimerText');

        if (allAlliesKO || allEnemiesKO) {
          if (GameState.wipeoutFrames === 0) {
            GameState.wipeoutFrames = 300;
            GameState.wipeoutWinner = allEnemiesKO ? 'ally' : 'enemy';
            if (wipeBanner) wipeBanner.classList.remove('hidden');
            if (wipeTitle) {
              wipeTitle.textContent = allEnemiesKO
                ? '🏆 敵方全數躺平且無預備隊！把握最後 5 秒鞭屍彈跳時間！'
                : '💥 我方全員昏倒且無預備隊！5 秒後結束戰鬥撤退...';
            }
          } else {
            GameState.wipeoutFrames--;
            const secLeft = (GameState.wipeoutFrames / 60).toFixed(1);
            if (wipeTimerText) {
              wipeTimerText.textContent = `距離戰鬥結束：${secLeft} 秒`;
            }
            if (GameState.wipeoutFrames <= 0) {
              if (wipeBanner) wipeBanner.classList.add('hidden');
              triggerTimeUpSettlement(GameState.wipeoutWinner === 'ally' ? 'ally_win' : 'enemy_win');
              return;
            }
          }
        } else {
          GameState.wipeoutFrames = 0;
          GameState.wipeoutWinner = null;
          if (wipeBanner) wipeBanner.classList.add('hidden');
        }

        GameState.timerAccum++;
        if (GameState.timerAccum >= 60) {
          GameState.timerAccum = 0;
          GameState.timeLeft = Math.max(0, GameState.timeLeft - 1);
          const timerEl = document.getElementById('hudTimer');
          if (timerEl) timerEl.textContent = String(GameState.timeLeft);
          if (GameState.timeLeft <= 0) {
            triggerTimeUpSettlement('timeout');
            return;
          }
        }

        if (GameState.comboTimer > 0) {
          GameState.comboTimer--;
          if (GameState.comboTimer === 0) {
            GameState.comboCount = 0;
            updateHud();
          }
        }
        if (GameState.otgBannerTimer > 0) {
          GameState.otgBannerTimer--;
          if (GameState.otgBannerTimer === 0) {
            const banner = document.getElementById('otgBanner');
            if (banner) banner.classList.add('hidden');
          }
        }
        if (GameState.screenShake > 0) {
          GameState.screenShake *= 0.82;
          if (GameState.screenShake < 0.4) GameState.screenShake = 0;
        }

        GameState.entities.forEach(u => { u.meleeChasers = 0; });

        GameState.entities.forEach(unit => {
          unit.squashX += (1 - unit.squashX) * 0.22;
          unit.squashY += (1 - unit.squashY) * 0.22;

          if (unit.comboWindow > 0) unit.comboWindow--;
          if (unit.attackCd > 0) unit.attackCd--;
          if (unit.lightRangedCd > 0) unit.lightRangedCd--;
          if (unit.skillKCd > 0) {
            unit.skillKCd--;
            if (unit.isPlayer && (unit.skillKCd % 6 === 0 || unit.skillKCd === 0)) {
              const el3 = document.getElementById('topSkill3Cd');
              if (el3) el3.textContent = unit.skillKCd > 0 ? `${(unit.skillKCd / 60).toFixed(1)}s` : 'READY';
            }
          }
          if (unit.isPlayer && (unit.lightRangedCd % 6 === 0 || unit.lightRangedCd === 1)) {
            const el2 = document.getElementById('topSkill2Cd');
            if (el2) el2.textContent = unit.lightRangedCd > 0 ? `${(unit.lightRangedCd / 60).toFixed(1)}s` : 'READY';
          }
          if (unit.superArmorTimer > 0 && !unit.isBaseFortress) unit.superArmorTimer--;
          if (unit.hitFlashTimer > 0) unit.hitFlashTimer--;
          if (unit.koHitCd > 0) unit.koHitCd--;
          unit.dizzyAngle += 0.14;

          const gpPads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() : [];
          const pollPlayerGpMove = (pKey) => {
            const cfg = ControlConfig[pKey];
            const pad = gpPads && gpPads[cfg.gpIndex];
            let gx = 0, gy = 0;
            if (pad && pad.connected) {
              const ax = pad.axes[0] || 0;
              const ay = pad.axes[1] || 0;
              if (Math.abs(ax) > 0.28) gx += Math.sign(ax);
              if (Math.abs(ay) > 0.28) gy += Math.sign(ay);
              if (pad.buttons[14]?.pressed) gx -= 1;
              if (pad.buttons[15]?.pressed) gx += 1;
              if (pad.buttons[12]?.pressed) gy -= 1;
              if (pad.buttons[13]?.pressed) gy += 1;
            }
            return { gx, gy, pad };
          };

          if (unit.isPlayer && !GameState.playerAutoAi && (unit.state === 'IDLE' || unit.state === 'MOVE')) {
            let dx = 0, dy = 0;
            if (Keys.left) dx -= 1;
            if (Keys.right) dx += 1;
            if (Keys.up) dy -= 1;
            if (Keys.down) dy += 1;
            const gp1 = pollPlayerGpMove('p1');
            dx += gp1.gx; dy += gp1.gy;
            if (!GameState.isLocal2P) { const gp2 = pollPlayerGpMove('p2'); dx += gp2.gx; dy += gp2.gy; }

            if (dx !== 0 || dy !== 0) {
              const len = Math.hypot(dx, dy);
              unit.x = wrapX(unit.x + (dx / len) * unit.speed);
              unit.y += (dy / len) * (unit.speed * 0.78);
              if (dx !== 0) unit.facing = dx > 0 ? 1 : -1;
              unit.state = 'MOVE';
            } else {
              unit.state = 'IDLE';
            }
          } else if (unit.isPlayer2 && (unit.state === 'IDLE' || unit.state === 'MOVE')) {
            let dx = 0, dy = 0;
            if (KeysP2.left) dx -= 1;
            if (KeysP2.right) dx += 1;
            if (KeysP2.up) dy -= 1;
            if (KeysP2.down) dy += 1;
            const gp2 = pollPlayerGpMove('p2');
            dx += gp2.gx; dy += gp2.gy;

            if (dx !== 0 || dy !== 0) {
              const len = Math.hypot(dx, dy);
              unit.x = wrapX(unit.x + (dx / len) * unit.speed);
              unit.y += (dy / len) * (unit.speed * 0.78);
              if (dx !== 0) unit.facing = dx > 0 ? 1 : -1;
              unit.state = 'MOVE';
            } else {
              unit.state = 'IDLE';
            }
          } else {
            updateUnitAI(unit);
          }

          if (unit.state === 'ATTACK') {
            unit.stateTimer--;
            if (unit.stateTimer <= 0) unit.state = (unit.z > 0 ? 'AIRBORNE' : 'IDLE');
          } else if (unit.state === 'HURT') {
            unit.x = wrapX(unit.x + unit.vx);
            unit.vx *= 0.8;
            unit.hurtTimer--;
            if (unit.hurtTimer <= 0) unit.state = (unit.z > 0 ? 'AIRBORNE' : 'IDLE');
          } else if (unit.state === 'STUNNED') {
            unit.x = wrapX(unit.x + unit.vx);
            unit.vx *= 0.75;
            unit.stunTimer--;
            if (unit.stunTimer <= 0) unit.state = (unit.z > 0 ? 'AIRBORNE' : 'IDLE');
          } else if (unit.state === 'WHIFF') {
            unit.whiffTimer--;
            if (unit.whiffTimer <= 0) unit.state = (unit.z > 0 ? 'AIRBORNE' : 'IDLE');
          } else if (unit.state === 'AIRBORNE' || unit.state === 'KO') {
            if (!unit.isBaseFortress) {
              unit.x = wrapX(unit.x + unit.vx);
              unit.vx *= 0.93;
              if (unit.z <= 0 && unit.vz === 0) {
                unit.vx *= 0.7;
                if (Math.abs(unit.vx) < 0.1) unit.vx = 0;
                if (unit.state === 'AIRBORNE') unit.state = 'IDLE';
              }
            }
          }

          // 【V3.4 徹底根治擊飛浮空卡死 Bug】NaN 防護 + 連續浮空超時強制落地安全網
          if (!unit.isBaseFortress) {
            if (!Number.isFinite(unit.z)) unit.z = 0;
            if (!Number.isFinite(unit.vz)) unit.vz = 0;
            if (!Number.isFinite(unit.vx)) unit.vx = 0;

            if (unit.z > 0 || unit.vz !== 0 || unit.state === 'AIRBORNE') {
              unit.airborneFrames = (unit.airborneFrames || 0) + 1;
              unit.z += unit.vz;
              unit.vz -= WORLD.gravity;
              if (unit.state === 'AIRBORNE' || unit.state === 'KO') {
                unit.koAirAngle -= 0.18;
              }
              if (unit.z <= 0) {
                unit.z = 0;
                if (unit.state !== 'KO' && Math.abs(unit.vz) > 3.6 && unit.airborneFrames < 75) {
                  unit.vz = -unit.vz * 0.30;
                  unit.vx *= 0.65;
                  unit.squashX = 1.18;
                  unit.squashY = 0.84;
                } else {
                  unit.vz = 0;
                  unit.vx *= 0.4;
                  unit.koAirAngle = 0;
                  unit.airborneFrames = 0;
                  if (unit.state === 'AIRBORNE') unit.state = 'IDLE';
                }
              } else if (unit.state !== 'KO' && unit.airborneFrames > 140) {
                // 浮空超過 ~2.3 秒強制安全落地，絕不卡在半空！
                unit.z = 0;
                unit.vz = 0;
                unit.vx = 0;
                unit.koAirAngle = 0;
                unit.airborneFrames = 0;
                if (unit.state === 'AIRBORNE') unit.state = 'IDLE';
              }
            } else {
              unit.z = 0;
              unit.vz = 0;
              unit.airborneFrames = 0;
              if (unit.state !== 'KO') unit.koAirAngle = 0;
            }
          }

          unit.y = Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, unit.y));
        });

        const player = getPlayer();
        // 手掣 (Gamepad) 攻擊鍵邊緣觸發偵測 (1P / 2P)
        const activePads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() : [];
        const pollGpActions = (pKey, fighter) => {
          if (!fighter || !activePads) return;
          const cfg = ControlConfig[pKey];
          const pad = activePads[cfg.gpIndex];
          if (!pad || !pad.connected) return;
          const prev = GpPrevState[pKey];
          const checkBtn = (idx, fn) => {
            const pressed = Boolean(pad.buttons[idx]?.pressed);
            if (pressed && !prev[idx]) fn();
            prev[idx] = pressed;
          };
          checkBtn(cfg.gpButtons.s1, () => triggerLightAttack(fighter));
          checkBtn(cfg.gpButtons.s2, () => triggerLightRanged(fighter));
          checkBtn(cfg.gpButtons.s3, () => triggerHeavyBurst(fighter));
          checkBtn(cfg.gpButtons.s4, () => triggerHeavyRanged(fighter));
          checkBtn(cfg.gpButtons.pause, () => toggleBattlePause());
        };
        if (!GameState.playerAutoAi) { pollGpActions('p1', player); if (!GameState.isLocal2P) pollGpActions('p2', player); }
        const player2 = getPlayer2();
        if (player2) pollGpActions('p2', player2);

        if (player && player2 && GameState.loopStageEnabled) {
          // 雙打同屏中點攝影機 + 限制兩人最大水平距離不超出螢幕
          const diff = shortestDeltaX(player.x, player2.x);
          const maxSpan = WORLD.width - 140;
          if (Math.abs(diff) > maxSpan) {
            const excess = (Math.abs(diff) - maxSpan) * 0.5 * Math.sign(diff);
            player.x = wrapX(player.x + excess);
            player2.x = wrapX(player2.x - excess);
          }
          const midX = wrapX(player.x + shortestDeltaX(player.x, player2.x) * 0.5);
          const camDelta = shortestDeltaX(GameState.cameraX, midX);
          GameState.cameraX = wrapX(GameState.cameraX + camDelta * 0.20);
        } else if (player && GameState.loopStageEnabled) {
          const camDelta = shortestDeltaX(GameState.cameraX, player.x);
          GameState.cameraX = wrapX(GameState.cameraX + camDelta * 0.18);
        } else {
          GameState.cameraX = WORLD.width * 0.5;
        }

        // 更新投射物（含基地守城追蹤砲的自動導引轉向）
        for (let i = GameState.projectiles.length - 1; i >= 0; i--) {
          const p = GameState.projectiles[i];

          if (p.isHoming) {
            const liveTargets = GameState.entities.filter(e => e.team !== p.team && e.state !== 'KO');
            if (liveTargets.length > 0) {
              let bestT = liveTargets[0];
              let minD = Infinity;
              liveTargets.forEach(t => {
                const d = Math.hypot(shortestDeltaX(p.x, t.x), t.y - p.y);
                if (d < minD) { minD = d; bestT = t; }
              });
              const dx = shortestDeltaX(p.x, bestT.x);
              const dy = bestT.y - p.y;
              const dist = Math.max(1, Math.hypot(dx, dy));
              const spd = p.speed || 6.2;
              p.vx = p.vx * 0.92 + (dx / dist) * spd * 0.08;
              p.vy = (p.vy || 0) * 0.92 + (dy / dist) * (spd * 0.65) * 0.08;
            }
          }

          p.x = wrapX(p.x + p.vx);
          const stepVy = (p.vy || 0) + (p.waveAmp ? Math.sin(p.life * 0.24) * p.waveAmp : 0);
          if (stepVy) p.y = Math.max(WORLD.groundTop, Math.min(WORLD.groundBottom, p.y + stepVy));
          if (p.isParabolaAoe) {
            p.z += p.vz;
            p.vz -= (p.gravityLob || 0.52);
          }
          p.life--;

          let shouldRemove = p.life <= 0;
          if (!GameState.loopStageEnabled && (p.x <= 48 || p.x >= WORLD.width - 48)) {
            shouldRemove = true;
          }

          if (p.isParabolaAoe) {
            // 拋物線曲射彈：落地 (z <= 0) 或時間到時，在地板炸開小範圍 AOE (72px)！
            if (p.z <= 0 || shouldRemove) {
              p.z = 0;
              shouldRemove = true;
              const aoeR = p.aoeRadius || 72;
              Sfx.play('burst');
              GameState.screenShake = 5;
              addHitSpark(p.x, p.y - 8, '#34d399', aoeR, true);
              addFloatingText(p.x, p.y - 42, `💥 地板小範圍AOE！`, '#34d399', 14);
              GameState.entities.forEach(target => {
                if (target.team === p.team) return;
                const distX = Math.abs(shortestDeltaX(p.x, target.x));
                const distY = Math.abs(target.y - p.y);
                const hitBonus = target.isGiantTank ? 24 : 0;
                if (distX <= aoeR + hitBonus && distY <= WORLD.zHitTolerance + 14 + hitBonus) {
                  const pushDir = shortestDeltaX(p.x, target.x) >= 0 ? 1 : -1;
                  applyHitToTarget(p.owner, target, {
                    movePower: p.movePower,
                    armorPen: p.armorPen || 0,
                    isUltimate: !!p.isUltimate,
                    skillLabel: p.skillLabel,
                    isHeavyControl: true,
                    knockbackX: pushDir * 6.2,
                    launchZ: 6.4
                  });
                }
              });
            }
          } else {
            for (let j = 0; j < GameState.entities.length; j++) {
              const target = GameState.entities[j];
              if (target.team === p.team || p.hitIds.has(target.id)) continue;

              const distX = Math.abs(shortestDeltaX(p.x, target.x));
              const distY = Math.abs(target.y - p.y);
              const hitBonus = target.isGiantTank ? 28 : 0;

              if (distX <= p.radius + 24 + hitBonus && distY <= WORLD.zHitTolerance + hitBonus) {
                p.hitIds.add(target.id);
                const dir = p.vx >= 0 ? 1 : -1;
                // 【V2.5 散射防貼臉秒殺機制】若同一次散射/連射 (burstGroup) 已經命中過同一目標，後續彈頭自動降為擦傷倍率 (25%~45%) 且不重複造成擊飛硬直！
                let prevHits = 0;
                if (p.burstGroup) {
                  prevHits = p.burstGroup.get(target.id) || 0;
                  p.burstGroup.set(target.id, prevHits + 1);
                }
                let dmgScale = prevHits === 0 ? 1.0 : (p.multiHitDecay || 0.35);
                if (p.owner && p.artilleryDeadzone) {
                  const shooterDist = Math.abs(shortestDeltaX(p.owner.x, target.x));
                  if (shooterDist < 95 && (target.role === 'scout' || target.role === 'assassin' || target.role === 'melee' || target.role === 'ace')) {
                    dmgScale *= 0.38;
                  }
                } else if (p.owner && p.vehicleDeadzone) {
                  const shooterDist = Math.abs(shortestDeltaX(p.owner.x, target.x));
                  if (shooterDist < 85 && (target.role === 'scout' || target.role === 'assassin' || target.role === 'melee' || target.role === 'ace')) {
                    dmgScale *= 0.65;
                  }
                } else if (p.owner && p.rangedClosePenalty) {
                  const shooterDist = Math.abs(shortestDeltaX(p.owner.x, target.x));
                  if (shooterDist < 75 && (target.role === 'scout' || target.role === 'assassin' || target.role === 'melee' || target.role === 'ace')) {
                    dmgScale *= 0.58;
                  }
                }
                applyHitToTarget(p.owner, target, {
                  movePower: p.movePower,
                  armorPen: p.armorPen || 0,
                  isUltimate: !!p.isUltimate,
                  damageScale: dmgScale,
                  skillLabel: p.skillLabel,
                  isHeavyControl: prevHits === 0 ? p.isHeavyControl : false,
                  knockbackX: dir * (p.pierce ? 9.5 : (prevHits === 0 ? 3.0 : 0.8)),
                  launchZ: p.pierce ? 9.2 : (prevHits === 0 && p.isHeavyControl ? 6.5 : 0)
                });
                if (!p.pierce) {
                  shouldRemove = true;
                  break;
                }
              }
            }
          }

          if (shouldRemove) {
            if (p.isUltimateScheme1 && p.hitIds.size === 0 && p.owner && p.owner.state !== 'KO') {
              p.owner.state = 'WHIFF';
              p.owner.whiffTimer = 60;
              Sfx.play('clink');
              addFloatingText(p.owner.x, p.owner.y - 80, '💦 必殺落空！力竭破綻 1.0 秒！', '#38bdf8', 16);
            }
            GameState.projectiles.splice(i, 1);
          }
        }

        for (let i = GameState.hitSparks.length - 1; i >= 0; i--) {
          const s = GameState.hitSparks[i];
          s.life--;
          if (s.life <= 0) GameState.hitSparks.splice(i, 1);
        }
        for (let i = GameState.floatingTexts.length - 1; i >= 0; i--) {
          const ft = GameState.floatingTexts[i];
          ft.y += ft.vy;
          ft.life--;
          ft.alpha = Math.min(1, ft.life / 20);
          if (ft.life <= 0) GameState.floatingTexts.splice(i, 1);
        }
      }

      function renderScene() {
        if (activeLayer !== 'battle') return;
        ctx.save();
        if (GameState.screenShake > 0) {
          const sx = (Math.random() - 0.5) * GameState.screenShake * 2;
          const sy = (Math.random() - 0.5) * GameState.screenShake * 2;
          ctx.translate(sx, sy);
        }

        // 【問題2修正】移除違和感強烈的單張全畫面靜態插畫貼圖！
        // 專為 2.5D 橫向卷軸打造的「三層空間分區舞台」：
        // 1. 上方不可行走背景區 (Y: 0 ~ WORLD.groundTop-18)：遠景夜空、學園社團場館剪影與櫻花樹列（0.35x / 0.65x 視差循環）
        // 2. 物理邊界隔離帶 (Y: WORLD.groundTop-18 ~ WORLD.groundTop)：學園防護欄杆、路緣石與「不可跨越邊界線」
        // 3. 下方可行走戰鬥地面區 (Y: WORLD.groundTop ~ WORLD.groundBottom)：等角透視鋪面、Z軸戰術深度跑道線与200m循環里程標
        if (!window.__battleSkyGrad) {
          const g = ctx.createLinearGradient(0, 0, 0, WORLD.groundTop);
          g.addColorStop(0, '#0f172a');
          g.addColorStop(0.55, '#1e1b4b');
          g.addColorStop(1, '#312e81');
          window.__battleSkyGrad = g;
        }
        ctx.fillStyle = window.__battleSkyGrad;
        ctx.fillRect(0, 0, WORLD.width, WORLD.groundTop);

        drawLoopingBackground();

        // 可行走區域地面 (Y: WORLD.groundTop ~ WORLD.groundBottom)：鋪設無痕循環石板戰場地板貼圖！
        const floorImg = SCENE_IMGS.battleFloorLoop;
        if (floorImg && floorImg.complete && floorImg.naturalWidth > 0) {
          const floorH = WORLD.groundBottom - WORLD.groundTop;
          // 嚴格取 WORLD.loopWidth (2400) 的整除因數 480，確保 cameraX 跨越 2400m 邊界回繞時完全無縫不跳動！
          const tileW = 480;
          const wrappedCam = wrapX(GameState.cameraX);
          const fOffset = GameState.loopStageEnabled ? (-(wrappedCam % tileW) + tileW) % tileW : 0;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, WORLD.groundTop, WORLD.width, floorH);
          ctx.clip();
          for (let fx = fOffset - tileW; fx < WORLD.width + tileW; fx += tileW) {
            ctx.drawImage(floorImg, fx, WORLD.groundTop, tileW, floorH);
          }
          // 微暗壓色遮罩確保角色與特效高對比清晰
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.fillRect(0, WORLD.groundTop, WORLD.width, floorH);
          ctx.restore();
        } else {
          if (!window.__battleGroundGrad) {
            const g = ctx.createLinearGradient(0, WORLD.groundTop, 0, WORLD.groundBottom);
            g.addColorStop(0, '#334155');
            g.addColorStop(0.5, '#1e293b');
            g.addColorStop(1, '#0f172a');
            window.__battleGroundGrad = g;
          }
          ctx.fillStyle = window.__battleGroundGrad;
          ctx.fillRect(0, WORLD.groundTop, WORLD.width, WORLD.groundBottom - WORLD.groundTop);
        }

        // 底部前景不可行走路肩暗帶 (Y: WORLD.groundBottom ~ WORLD.height)
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, WORLD.groundBottom, WORLD.width, WORLD.height - WORLD.groundBottom);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, WORLD.groundBottom + 2);
        ctx.lineTo(WORLD.width, WORLD.groundBottom + 2);
        ctx.stroke();

        // 可行走區 Z 軸深度分道線與橫向跑道紋理
        for (let y = WORLD.groundTop + 38; y < WORLD.groundBottom; y += 46) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(WORLD.width, y);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        const trackStep = 200;
        ctx.save();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.18)';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.font = '700 11px monospace';
        ctx.textAlign = 'center';
        const totalTrack = GameState.loopStageEnabled ? WORLD.loopWidth : WORLD.width;
        for (let wx = 0; wx < totalTrack; wx += trackStep) {
          const sx = worldToScreenX(wx);
          if (sx >= -120 && sx <= WORLD.width + 120) {
            ctx.beginPath();
            ctx.moveTo(sx + 25, WORLD.groundTop);
            ctx.lineTo(sx - 25, WORLD.height);
            ctx.stroke();
            ctx.fillText(`${wx}m`, sx, WORLD.groundTop + 18);
          }
        }
        ctx.restore();

        const player = getPlayer();
        if (player) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
          ctx.fillRect(0, player.y - WORLD.zHitTolerance, WORLD.width, WORLD.zHitTolerance * 2);
        }

        const renderList = [];
        GameState.entities.forEach(u => renderList.push({ type: 'unit', y: u.y, obj: u }));
        GameState.projectiles.forEach(p => renderList.push({ type: 'proj', y: p.y, obj: p }));
        renderList.sort((a, b) => a.y - b.y);

        renderList.forEach(item => {
          if (item.type === 'unit') drawFighter(item.obj);
          else drawProjectile(item.obj);
        });

        GameState.hitSparks.forEach(s => {
          const sx = worldToScreenX(s.x);
          if (sx < -180 || sx > WORLD.width + 180) return;
          ctx.save();
          const progress = 1 - s.life / s.maxLife;
          const alpha = Math.max(0, s.life / s.maxLife);
          const r = s.isBurst ? s.maxRadius * (0.35 + progress * 0.75) : s.radius * (0.55 + progress * 0.65);
          ctx.globalAlpha = alpha;

          const vImg = s.vfxKey && VFX_SPRITE_IMGS[s.vfxKey];
          if (vImg && vImg.complete && vImg.naturalWidth > 0) {
            ctx.save();
            ctx.translate(sx, s.y);
            ctx.rotate((s.rot || 0) + progress * (s.isBurst ? 0.35 : 0.15));
            const drawSz = r * 2.15;
            ctx.drawImage(vImg, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
            ctx.restore();
          }

          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.isBurst ? 4 : 2.5;
          ctx.beginPath();
          ctx.arc(sx, s.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        GameState.floatingTexts.forEach(ft => {
          const sx = worldToScreenX(ft.x);
          if (sx < -150 || sx > WORLD.width + 150) return;
          ctx.save();
          ctx.font = `900 ${ft.size}px "Noto Sans TC", sans-serif`;
          ctx.textAlign = 'center';
          ctx.globalAlpha = ft.alpha;
          ctx.fillStyle = '#000000';
          ctx.fillText(ft.text, sx + 2, ft.y + 2);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, sx, ft.y);
          ctx.restore();
        });

        drawMiniRadar();
        ctx.restore();
      }

      function drawLoopingBackground() {
        // 不可移動背景區 (Y: 0 ~ WORLD.groundTop)：鋪設無痕循環魔導學園建築全景貼圖 (0.45x 視差卷軸)！
        const campusImg = SCENE_IMGS.battleCampusLoop;
        if (campusImg && campusImg.complete && campusImg.naturalWidth > 0) {
          const bgH = WORLD.groundTop - 16;
          // 嚴格取 (WORLD.loopWidth * 0.45 = 1080) 的整除寬度 1080，確保 2400m 回繞邊界時相位完全連續不跳畫面！
          const tileW = 1080;
          const wrappedCam = wrapX(GameState.cameraX);
          const bgOffset = GameState.loopStageEnabled ? (-((wrappedCam * 0.45) % tileW) + tileW) % tileW : 0;
          ctx.save();
          for (let bx = bgOffset - tileW; bx < WORLD.width + tileW; bx += tileW) {
            ctx.drawImage(campusImg, bx, 0, tileW, bgH);
          }
          // 柔和漸層融合邊界
          if (!window.__battleFadeGrad || window.__battleFadeGradH !== bgH) {
            const g = ctx.createLinearGradient(0, bgH - 40, 0, bgH);
            g.addColorStop(0, 'rgba(15, 23, 42, 0)');
            g.addColorStop(1, 'rgba(15, 23, 42, 0.55)');
            window.__battleFadeGrad = g;
            window.__battleFadeGradH = bgH;
          }
          ctx.fillStyle = window.__battleFadeGrad;
          ctx.fillRect(0, bgH - 40, WORLD.width, 40);
          ctx.restore();
        }

        // 已移除舊版幾何建築布景，完整呈現新版魔導學園全景循環背景圖

        // 【不可移動背景區 vs 可移動戰鬥地面區】明確的學園防護欄杆與路緣石邊界 (Y = WORLD.groundTop)
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, WORLD.groundTop - 20, WORLD.width, 20);
        // 橫向金屬護欄橫桿
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, WORLD.groundTop - 26, WORLD.width, 4);
        ctx.fillRect(0, WORLD.groundTop - 14, WORLD.width, 4);

        const fenceStep = 48;
        const offset = GameState.loopStageEnabled ? (-(GameState.cameraX % fenceStep) + fenceStep) % fenceStep : 0;
        for (let x = offset - fenceStep; x < WORLD.width + fenceStep; x += fenceStep) {
          // 護欄立柱與黃黑警示路緣石
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x, WORLD.groundTop - 30, 6, 26);
          ctx.fillStyle = (Math.floor((x - offset) / fenceStep) % 2 === 0) ? '#38bdf8' : '#1e293b';
          ctx.fillRect(x, WORLD.groundTop - 5, fenceStep * 0.5, 5);
        }
        // 可移動區域上緣高亮邊界線
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, WORLD.groundTop);
        ctx.lineTo(WORLD.width, WORLD.groundTop);
        ctx.stroke();
      }

      function drawMiniRadar() {
        if (!GameState.loopStageEnabled) return;
        const barW = 280;
        const barH = 18;
        const bx = (WORLD.width - barW) * 0.5;
        const by = WORLD.height - 26;

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, 9);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 9px monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'left';
        ctx.fillText('LOOP 2400m', bx + 8, by + 12);

        GameState.entities.forEach(u => {
          const ratio = wrapX(u.x) / WORLD.loopWidth;
          const px = bx + 76 + ratio * (barW - 86);
          const py = by + barH * 0.5;
          ctx.fillStyle = u.state === 'KO'
            ? '#64748b'
            : (u.isPlayer ? '#f472b6' : (u.team === 'ally' ? '#38bdf8' : '#f43f5e'));
          ctx.beginPath();
          ctx.arc(px, py, u.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      function drawFighter(u) {
        const sx = worldToScreenX(u.x);
        if (sx < -140 || sx > WORLD.width + 140) return;

        ctx.save();
        const scale = u.isGiantTank ? 1.28 : 1.0;

        const isLyingFlat = (u.state === 'KO' && u.z <= 0.5);
        const shadowScale = Math.max(0.45, 1 - u.z / 180) * scale;
        ctx.fillStyle = u.isPlayer ? 'rgba(56, 189, 248, 0.35)' : 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(
          sx,
          u.y,
          (u.isVehicle ? 46 : (isLyingFlat ? 38 : 26)) * shadowScale,
          (isLyingFlat ? 8 : 11) * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        if (u.isPlayer || u.isPlayer2) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        const drawY = u.y - u.z;
        ctx.translate(sx, drawY);
        ctx.scale(u.facing * u.squashX * scale, u.squashY * scale);

        const spKey = getUnitSpriteKey(u);
        const spSet = SPRITE_IMGS[spKey];
        let poseKey = 'idle';
        if (u.state === 'KO') {
          poseKey = u.z <= 16 ? 'ko' : 'hurt';
        } else if (u.state === 'ATTACK') {
          poseKey = 'attack';
        } else if (u.state === 'HURT' || u.state === 'AIRBORNE' || u.state === 'STUNNED' || u.state === 'WHIFF') {
          poseKey = 'hurt';
        }
        const spImg = spSet && (spSet[poseKey] || spSet.idle);
        const hasRealSprite = spImg && spImg.complete && spImg.naturalWidth > 0;

        if (!hasRealSprite && u.state === 'KO') {
          if (u.z <= 0.5) {
            ctx.translate(-26, -12);
            ctx.rotate(-Math.PI / 2);
          } else {
            ctx.translate(0, -24);
            ctx.rotate(u.koAirAngle);
          }
        } else if (hasRealSprite && u.state === 'KO' && u.z > 16) {
          // 躺平後再次被打飛在空中彈跳時，使用 hurt 貼圖配合空中旋轉翻滾！
          ctx.translate(0, -38);
          ctx.rotate(u.koAirAngle);
          ctx.translate(0, 38);
        }

        if (u.superArmorTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.roundRect(-38, -86, 76, 84, 18);
          ctx.stroke();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-38, -86, 76, 84, 18);
          ctx.stroke();
          ctx.restore();
        }

        const isHitFlashing = u.hitFlashTimer > 0 && (u.hitFlashTimer % 2 === 1);

        if (u.isBaseFortress) {
          ctx.save();
          ctx.fillStyle = isHitFlashing ? '#ffffff' : (u.team === 'ally' ? '#1e3a8a' : '#7f1d1d');
          ctx.strokeStyle = u.team === 'ally' ? '#38bdf8' : '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-52, -96, 104, 92, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-38, -76, 76, 28);
          ctx.fillStyle = '#facc15';
          ctx.font = '900 12px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(u.state === 'KO' ? '💥 城防崩潰' : '🎯 守城追蹤砲台', 0, -58);

          // 繪製追蹤砲管
          ctx.fillStyle = '#475569';
          ctx.fillRect(10, -42, 52, 14);
          ctx.strokeStyle = '#fde047';
          ctx.strokeRect(10, -42, 52, 14);
          ctx.restore();
        } else if (hasRealSprite) {
          ctx.save();
          const walkBob = (u.state === 'MOVE' && u.z <= 0) ? Math.abs(Math.sin(Date.now() * 0.018)) * 5 : 0;
          if (isHitFlashing) {
            ctx.globalAlpha = 0.72;
            ctx.scale(1.04, 1.04);
          }
          if (u.isVehicle) {
            // Note: drawFighter already applies ctx.scale(1.28, 1.28) for isGiantTank/isVehicle!
            // Setting vh = 114..128 gives an effective screen height of ~146px..164px (imposing & crisp without aspect distortion)
            const vh = u.tier >= 4 ? 128 : (u.tier === 3 ? 120 : 114);
            const vw = Math.round(vh * (spImg.naturalWidth / Math.max(1, spImg.naturalHeight)));
            const lungeX = u.state === 'ATTACK' ? 12 : 0;
            ctx.drawImage(spImg, -vw * 0.5 + lungeX, -vh + 8 - walkBob, vw, vh);
          } else if (poseKey === 'ko' && u.z <= 16) {
            const normScale = SPRITE_VISUAL_SCALES[spKey] || 1.04;
            const kw = Math.round(134 * Math.min(1.12, normScale));
            const kh = int_or_ratio(spImg, kw);
            ctx.drawImage(spImg, -kw * 0.5, -kh + 8, kw, kh);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2.5;
            ctx.save();
            ctx.translate(28, -kh * 0.65);
            ctx.rotate(u.dizzyAngle);
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 1.65);
            ctx.stroke();
            ctx.restore();
          } else {
            const normScale = SPRITE_VISUAL_SCALES[spKey] || 1.04;
            const baseH = poseKey === 'attack' ? 124 : 118;
            const targetH = Math.round(baseH * normScale);
            const targetW = Math.round(targetH * (spImg.naturalWidth / Math.max(1, spImg.naturalHeight)));
            ctx.drawImage(spImg, -targetW * 0.5, -targetH + 6 - walkBob, targetW, targetH);
          }
          ctx.restore();
        } else if (u.isVehicle) {
          ctx.fillStyle = isHitFlashing ? '#ffffff' : u.outfitColor;
          ctx.beginPath();
          ctx.roundRect(-38, -52, 76, 42, 8);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(-26, -44, 22, 14);
          ctx.fillRect(4, -44, 24, 14);

          ctx.fillStyle = '#334155';
          ctx.fillRect(-12, -64, 24, 12);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(10, -61, 26, 6);

          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-22, -8, 10, 0, Math.PI * 2);
          ctx.arc(22, -8, 10, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const walkSwing = u.state === 'MOVE' ? Math.sin(Date.now() * 0.018) * 6 : 0;
          const hairSway = Math.sin(Date.now() * 0.008 + u.id) * 4;

          // =================================================================
          // 【V2.0 長髮美學】繪製及腰飄逸後長髮與長雙馬尾/高長馬尾 (絕無短髮！)
          // =================================================================
          ctx.fillStyle = isHitFlashing ? '#f8fafc' : u.hairColor;
          ctx.beginPath();
          ctx.moveTo(-14, -56);
          ctx.quadraticCurveTo(-28 - hairSway, -34, -22 - hairSway * 1.4, -10);
          ctx.lineTo(-6, -14);
          ctx.closePath();
          ctx.fill();

          // 學園制服身體
          ctx.fillStyle = isHitFlashing ? '#ffffff' : u.outfitColor;
          ctx.beginPath();
          ctx.roundRect(-16, -42, 32, 34, 8);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = isHitFlashing ? '#fef08a' : u.accentColor;
          ctx.beginPath();
          ctx.moveTo(-12, -38);
          ctx.lineTo(12, -38);
          ctx.lineTo(4, -26);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fde68a';
          ctx.fillRect(-10 + walkSwing, -10, 7, 10);
          ctx.fillRect(4 - walkSwing, -10, 7, 10);

          // 頭部
          ctx.fillStyle = isHitFlashing ? '#ffffff' : '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -54, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 前瀏海、長鬢角(姬髮式)與飄逸高長馬尾
          ctx.fillStyle = isHitFlashing ? '#f8fafc' : u.hairColor;
          ctx.beginPath();
          ctx.arc(0, -57, 17.5, Math.PI * 0.95, Math.PI * 2.05);
          ctx.fill();
          // 兩側及胸長鬢角
          ctx.fillRect(-16, -54, 5, 24);
          ctx.fillRect(12, -54, 4, 22);
          // 飄逸及腰長馬尾
          ctx.beginPath();
          ctx.ellipse(-22 - hairSway * 0.6, -42, 12, 6, -0.55, 0, Math.PI * 2);
          ctx.fill();

          if (u.state === 'KO') {
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2;
            [-5, 7].forEach(ex => {
              ctx.save();
              ctx.translate(ex, -52);
              ctx.rotate(u.dizzyAngle);
              ctx.beginPath();
              ctx.arc(0, 0, 4.5, 0, Math.PI * 1.6);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(1, 0, 2, 0, Math.PI * 1.4);
              ctx.stroke();
              ctx.restore();
            });
          } else if (u.state === 'HURT' || u.state === 'AIRBORNE' || u.state === 'STUNNED' || u.state === 'WHIFF' || u.hitFlashTimer > 0) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(2, -55); ctx.lineTo(7, -52); ctx.lineTo(2, -49);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(3, -55, 4, 6);
            ctx.fillRect(11, -55, 4, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(4, -54, 1.5, 2);
            ctx.fillRect(12, -54, 1.5, 2);
          }

          ctx.save();
          const atkAngle = u.state === 'ATTACK' ? 0.95 : -0.35;
          ctx.translate(10, -30);
          ctx.rotate(atkAngle);
          if (u.weaponType === 'bat') {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(0, -4, 30, 7);
            ctx.strokeStyle = '#78350f';
            ctx.strokeRect(0, -4, 30, 7);
          } else if (u.weaponType === 'talisman') {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(2, -6, 16, 11);
            ctx.strokeStyle = '#dc2626';
            ctx.strokeRect(2, -6, 16, 11);
          } else {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(0, -3, 24, 6);
          }
          ctx.restore();
        }

        ctx.restore();

        ctx.save();
        const topY = isLyingFlat ? (drawY - 56) : (drawY - (u.isGiantTank ? 132 : 116));

        if (u.state === 'KO') {
          ctx.font = '900 13px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f472b6';
          const stateText = isLyingFlat
            ? `💫_💫 昏倒躺平 (平穩倒地・追擊:${u.koBounceCount})`
            : `💫 浮空鞭屍彈跳中! (x${u.koBounceCount})`;
          ctx.fillText(stateText, sx, topY - 4);
        } else {
          // 若處於被控場暈眩 (STUNNED) 或 必殺落空力竭 (WHIFF)，在頭頂顯示醒目狀態提示！
          if (u.state === 'STUNNED') {
            ctx.font = '900 13px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#22d3ee';
            ctx.fillText(`⚡ 控場暈眩中! (${(u.stunTimer / 60).toFixed(1)}s)`, sx, topY - 20);
          } else if (u.state === 'WHIFF') {
            ctx.font = '900 13px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fbbf24';
            ctx.fillText(`💦 必殺落空力竭! (${(u.whiffTimer / 60).toFixed(1)}s)`, sx, topY - 20);
          }

          const barW = 58;
          const barH = 5;
          const hpRatio = Math.max(0, u.hp / u.maxHp);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(sx - barW / 2 - 1, topY - 1, barW + 2, barH + 2);
          ctx.fillStyle = u.team === 'ally' ? '#10b981' : '#f43f5e';
          ctx.fillRect(sx - barW / 2, topY, barW * hpRatio, barH);

          ctx.font = '700 11px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = u.isPlayer ? '#f472b6' : (u.team === 'ally' ? '#38bdf8' : '#fda4af');
          const cargoTag = (u.isVehicle && u.cargoCount > 0) ? ` [車內載${u.cargoCount}人]` : '';
          ctx.fillText(`${u.name}${cargoTag}`, sx, topY - 5);
          // 【V11.2 視覺強化】2.5D 頭頂即時狀態小標籤（暈眩／霸體／疾走）
          const badges = [];
          if (u.state !== 'STUNNED' && (u.stunTimer || 0) > 0) u.stunTimer = 0;
          if (u.state === 'STUNNED' && (u.stunTimer || 0) > 0) badges.push({ txt: '💫暈眩', bg: 'rgba(234,179,8,0.92)', fg: '#0f172a' });
          if ((u.superArmorTimer || 0) > 0) badges.push({ txt: '🛡️霸體', bg: 'rgba(56,189,248,0.92)', fg: '#0f172a' });
          if ((u.speedBoostTimer || 0) > 0) badges.push({ txt: '⚡疾走', bg: 'rgba(52,211,153,0.92)', fg: '#0f172a' });
          if (badges.length > 0) {
            ctx.font = '900 10px "Noto Sans TC", sans-serif';
            const totalW = badges.length * 46 - 4;
            let bx = sx - totalW * 0.5;
            const by = topY - 29;
            badges.forEach(bd => {
              ctx.fillStyle = bd.bg;
              ctx.beginPath();
              ctx.roundRect(bx, by, 42, 14, 4);
              ctx.fill();
              ctx.fillStyle = bd.fg;
              ctx.textAlign = 'center';
              ctx.fillText(bd.txt, bx + 21, by + 10.5);
              bx += 46;
            });
          }
        }
        ctx.restore();
      }

      function drawProjectile(p) {
        const sx = worldToScreenX(p.x);
        if (sx < -120 || sx > WORLD.width + 120) return;

        ctx.save();
        if (p.isParabolaAoe && p.targetGroundX !== undefined) {
          const tx = worldToScreenX(p.targetGroundX);
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
          ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(tx, p.targetGroundY, p.aoeRadius || 72, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(sx, p.y, p.radius * 0.9, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const py = p.y - p.z;
        const ownerFac = (p.owner && p.owner.factionKey) || 'sports';
        const spKey = (p.owner && p.owner.spriteKey) || '';
        const spriteToProjMap = {
          // 體育聯校・豪體會 (16 單位)
          track_runner: 'proj_tennis',
          baseball_slugger: 'proj_baseball',
          baseball_artillery: 'proj_baseball',
          legend_pitcher: 'proj_baseball',
          volleyball_libero: 'proj_volleyball',
          volleyball_blocker: 'proj_volleyball',
          volleyball_ace: 'proj_volleyball',
          tennis_shooter: 'proj_tennis',
          soccer_striker: 'proj_soccer',
          soccer_libero_artillery: 'proj_soccer',
          soccer_captain: 'proj_soccer',
          empress_brawler: 'vfx_fist_crimson',
          judo_champion: 'vfx_fist_crimson',
          koto_onmyoji: 'proj_note',
          funnel_valkyrie: 'proj_plasma',
          press_assassin: 'proj_sword_wave',
          coach_commander: 'proj_volleyball',
          vehicle_sports_pickup: 'proj_volleyball',
          vehicle_sports_bus: 'proj_soccer',
          vehicle_sports_stadium: 'proj_rocket',
          // 傳統和風・神樂組 (16 單位)
          shrine_miko: 'proj_arrow',
          archery_artillery: 'proj_arrow',
          divine_archer: 'proj_arrow',
          ninja_trainee: 'proj_shuriken',
          kunoichi_ninja: 'proj_shuriken',
          fuma_shuriken: 'proj_shuriken',
          talisman_miko: 'proj_talisman',
          broom_miko: 'proj_talisman',
          kendo_princess: 'proj_sword_wave',
          iaido_swordswoman: 'proj_sword_wave',
          tea_master_cc: 'proj_talisman',
          white_fox_scout: 'vfx_fox_fire',
          shrine_fox_ace: 'vfx_fox_fire',
          vehicle_shrine_palanquin: 'proj_talisman',
          vehicle_shrine_mikoshi: 'vfx_fox_fire',
          vehicle_shrine_palace: 'proj_arrow',
          // 極限 Cosplay 研 (16 單位)
          junior_magigirl: 'proj_heart',
          magical_girl_ace: 'proj_heart',
          neko_maid: 'proj_heart',
          combat_maid: 'proj_heart',
          chem_rocket_artillery: 'proj_rocket',
          doujin_cannon_girl: 'proj_book',
          manga_runner: 'proj_book',
          cardboard_mecha: 'proj_plasma',
          tesla_artillery: 'proj_plasma',
          skater_drone_girl: 'proj_plasma',
          otaku_sniper: 'proj_plasma',
          vtuber_director: 'proj_plasma',
          goth_lolita_cello: 'proj_note',
          vehicle_mech_itasha: 'proj_rocket',
          vehicle_mech_workshop: 'proj_plasma',
          vehicle_mech_fortress: 'proj_plasma',
          // 學生會・星耀演藝聯盟 (16 單位)
          council_secretary: 'proj_book',
          light_music_drummer: 'proj_note',
          choir_diva: 'proj_note',
          idol_cheerleader: 'proj_heart',
          rock_guitarist: 'proj_note',
          sousaphone_artillery: 'proj_note',
          timpani_artillery: 'proj_note',
          symphony_conductor: 'proj_note',
          drama_director: 'proj_rose',
          student_president: 'proj_rose',
          takarazuka_fencer: 'proj_rose',
          discipline_chief: 'proj_rose',
          student_council: 'proj_sword_wave',
          vehicle_prefect_prop: 'proj_note',
          vehicle_prefect_stage: 'proj_note',
          vehicle_prefect_opera: 'proj_rose'
        };
        let projVfxKey = p.vfxKey || spriteToProjMap[spKey] || null;
        if (!projVfxKey) {
          if (p.isParabolaAoe || p.radius >= 16) projVfxKey = 'vfx_explosion_heavy';
          else if (ownerFac === 'shrine') projVfxKey = 'proj_talisman';
          else if (ownerFac === 'mech') projVfxKey = 'proj_heart';
          else if (ownerFac === 'prefect') projVfxKey = 'proj_note';
          else projVfxKey = 'proj_baseball';
        }
        const pImg = VFX_SPRITE_IMGS[projVfxKey];
        if (pImg && pImg.complete && pImg.naturalWidth > 0) {
          ctx.save();
          ctx.translate(sx, py);
          const isSpinning = ['proj_baseball', 'proj_volleyball', 'proj_tennis', 'proj_soccer', 'proj_shuriken', 'proj_book'].includes(projVfxKey);
          const ang = isSpinning
            ? ((Date.now() * 0.015) * (p.vx >= 0 ? 1 : -1))
            : Math.atan2(p.vy || 0, p.vx || 1);
          ctx.rotate(ang);
          const largeProjKeys = ['proj_volleyball', 'proj_soccer', 'proj_rocket', 'proj_book', 'proj_plasma', 'proj_arrow', 'proj_sword_wave'];
          const pSize = largeProjKeys.includes(projVfxKey)
            ? Math.max(46, p.radius * 3.85)
            : Math.max(32, p.radius * 2.9);
          ctx.drawImage(pImg, -pSize * 0.5, -pSize * 0.5, pSize, pSize);
          ctx.restore();
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.3;
          ctx.beginPath();
          ctx.arc(sx, py, p.radius + (p.pierce ? 7 : 4), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(sx, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, py, p.radius * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function updateHud() {
        const player = getPlayer();
        if (player) {
          document.getElementById('hudPlayerName').textContent = player.name;
          document.getElementById('hudPlayerHpText').textContent = `${player.hp} / ${player.maxHp}`;
          document.getElementById('hudPlayerHpBar').style.width = `${(player.hp / player.maxHp) * 100}%`;
          const dots = '●'.repeat(player.ammo) + '○'.repeat(Math.max(0, player.maxAmmo - player.ammo));
          document.getElementById('hudAmmoDots').textContent = `${dots} (${player.ammo}/${player.maxAmmo})`;
          document.getElementById('hudPlayerStats').textContent = `ATK:${player.atk} DEF:${player.def}`;
          const switchBar = document.getElementById('hudAllySwitchBar');
          if (switchBar) {
            const liveAlliesInBattle = GameState.entities.filter(e => e.team === 'ally' && !e.isBaseFortress && e.state !== 'KO' && e.hp > 0);
            if (GameState.isWaitingForStart && liveAlliesInBattle.length > 1) {
              switchBar.innerHTML = `<span class="text-[10px] font-mono text-sky-300 font-bold">🎮手操切換(Tab):</span>` +
                liveAlliesInBattle.map(a => `<button type="button" data-hud-ally-id="${a.id}" class="btn-hud-switch-ally px-1.5 py-0.5 rounded border text-[10px] font-bold transition-all ${
                  a.isPlayer
                    ? 'bg-amber-400 text-slate-950 border-white font-black shadow'
                    : 'bg-slate-800 hover:bg-slate-700 text-sky-200 border-sky-500/40'
                }">${a.isPlayer ? '👑' : ''}${a.name.replace(/^\[[^\]]+\]\s*/, '')}(${a.hp})</button>`).join('');
              switchBar.querySelectorAll('.btn-hud-switch-ally').forEach(btn => {
                btn.addEventListener('click', () => {
                  const fid = Number(btn.getAttribute('data-hud-ally-id'));
                  const targetF = liveAlliesInBattle.find(x => x.id === fid);
                  if (targetF) switchControlledAllyInBattle(targetF);
                });
              });
            } else {
              switchBar.innerHTML = '';
            }
          }

          const mv = getUnitMovesetInfo(player);
          const roleBadge = document.getElementById('hudRoleBadge');
          if (roleBadge) {
            const activeParts = [];
            if (mv.s1.available) activeParts.push(`[1${mv.s1.rangeType === 'melee' ? '近攻' : '遠攻'}] ${mv.s1.name}`);
            if (mv.s2.available) activeParts.push(`[2遠攻] ${mv.s2.name}`);
            if (mv.s3.available) activeParts.push(`[3${mv.s3.rangeType === 'melee' ? '近特' : '遠特'}] ${mv.s3.name}`);
            if (mv.s4.available) activeParts.push(`[4${mv.s4.rangeType === 'melee' ? '近戰必殺' : '遠攻必殺'}] 剩餘 ${player.ammo}/${player.maxAmmo}`);
            roleBadge.textContent = activeParts.join(' | ');
          }

          // 【問題3修正】固定常駐顯示 1、2、3、4 共 4 個技能格！不能用的招式直接反灰黑掉（絕不隱藏導致欄位錯位或缺失 1 技）
          const topCard1 = document.getElementById('topSkill1Card');
          const topCard2 = document.getElementById('topSkill2Card');
          const topCard3 = document.getElementById('topSkill3Card');
          const topCard4 = document.getElementById('topSkill4Card');
          const btn1 = document.getElementById('btnSkillJ');
          const btn2 = document.getElementById('btnSkillU');
          const btn3 = document.getElementById('btnSkillK');
          const btn4 = document.getElementById('btnSkillI');

          const setSlotVisualState = (cardEl, btnEl, isUsable, activeCardCls, activeBtnCls) => {
            if (cardEl) {
              const nextCls = isUsable
                ? activeCardCls
                : 'px-1.5 py-1 rounded bg-slate-950/85 border border-slate-800/80 opacity-45 grayscale flex flex-col min-w-0 overflow-hidden select-none';
              if (cardEl.className !== nextCls) cardEl.className = nextCls;
            }
            if (btnEl) {
              btnEl.classList.remove('hidden');
              btnEl.disabled = !isUsable;
              btnEl.className = isUsable
                ? activeBtnCls
                : 'flex flex-col items-center justify-center p-2.5 rounded-xl bg-slate-950/90 border-2 border-slate-800 text-slate-600 opacity-45 grayscale cursor-not-allowed select-none';
            }
          };

          const s4Usable = mv.s4.available && (player.ammo > 0) && !player.ultUsedInBattle;
          const st1 = getSkillRangeStyle(mv.s1.rangeType, mv.s1.available);
          const st2 = getSkillRangeStyle(mv.s2.rangeType, mv.s2.available);
          const st3 = getSkillRangeStyle(mv.s3.rangeType, mv.s3.available);
          const st4 = getSkillRangeStyle(mv.s4.rangeType, s4Usable);
          const applyRangeCardColor = (cardEl, rangeType, isUsable) => {
            if (!cardEl) return;
            const isMelee = rangeType === 'melee';
            const nextBg = !isUsable
              ? 'rgba(15, 23, 42, 0.78)'
              : (isMelee ? 'rgba(136, 19, 55, 0.72)' : 'rgba(12, 74, 110, 0.72)');
            const nextBorder = !isUsable
              ? '1px solid rgba(51, 65, 85, 0.65)'
              : (isMelee ? '1px solid rgba(244, 63, 94, 0.80)' : '1px solid rgba(56, 189, 248, 0.80)');
            const nextOp = isUsable ? '1' : '0.45';
            if (cardEl.style.background !== nextBg) cardEl.style.background = nextBg;
            if (cardEl.style.border !== nextBorder) cardEl.style.border = nextBorder;
            if (cardEl.style.opacity !== nextOp) cardEl.style.opacity = nextOp;
          };
          setSlotVisualState(topCard1, btn1, mv.s1.available, 'px-1.5 py-1 rounded flex flex-col min-w-0 overflow-hidden', st1.btnCls);
          setSlotVisualState(topCard2, btn2, mv.s2.available, 'px-1.5 py-1 rounded flex flex-col min-w-0 overflow-hidden', st2.btnCls);
          setSlotVisualState(topCard3, btn3, mv.s3.available, 'px-1.5 py-1 rounded flex flex-col min-w-0 overflow-hidden', st3.btnCls);
          setSlotVisualState(topCard4, btn4, s4Usable, 'px-1.5 py-1 rounded flex flex-col min-w-0 overflow-hidden', st4.btnCls);
          applyRangeCardColor(topCard1, mv.s1.rangeType, mv.s1.available);
          applyRangeCardColor(topCard2, mv.s2.rangeType, mv.s2.available);
          applyRangeCardColor(topCard3, mv.s3.rangeType, mv.s3.available);
          applyRangeCardColor(topCard4, mv.s4.rangeType, s4Usable);

          const topBar = document.getElementById('battleTopSkillBar');
          const botGrid = document.getElementById('bottomSkillButtonsGrid');
          // battleTopSkillBar layout stays locked
          if (botGrid) botGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2 w-full sm:w-auto flex-1 max-w-2xl';

          // 同步更新戰鬥介面上方 1/2/3/4 技能表與下方按鈕文字
          const elS1Name = document.getElementById('topSkill1Name');
          const elS1Cd = document.getElementById('topSkill1Cd');
          const s1NextName = mv.s1.available ? `1.${mv.s1.name}` : `🔒 1.${mv.s1.name}`;
          const s1NextCd = mv.s1.available ? 'READY' : '無';
          if (elS1Name) { if (elS1Name.textContent !== s1NextName) elS1Name.textContent = s1NextName; elS1Name.style.color = mv.s1.rangeType === 'melee' ? '#fecdd3' : '#bae6fd'; }
          if (elS1Cd && elS1Cd.textContent !== s1NextCd) elS1Cd.textContent = s1NextCd;

          const elS2Name = document.getElementById('topSkill2Name');
          const elS2Cd = document.getElementById('topSkill2Cd');
          const s2NextName = `2.${mv.s2.name}`;
          const s2NextCd = player.lightRangedCd > 0 ? `${(player.lightRangedCd / 60).toFixed(1)}s` : 'READY';
          if (elS2Name) { if (elS2Name.textContent !== s2NextName) elS2Name.textContent = s2NextName; elS2Name.style.color = mv.s2.rangeType === 'melee' ? '#fecdd3' : '#bae6fd'; }
          if (elS2Cd && elS2Cd.textContent !== s2NextCd) elS2Cd.textContent = s2NextCd;

          const elS3Name = document.getElementById('topSkill3Name');
          const elS3Cd = document.getElementById('topSkill3Cd');
          const s3NextName = `3.${mv.s3.name}`;
          const s3NextCd = player.skillKCd > 0 ? `${(player.skillKCd / 60).toFixed(1)}s` : 'READY';
          if (elS3Name) { if (elS3Name.textContent !== s3NextName) elS3Name.textContent = s3NextName; elS3Name.style.color = mv.s3.rangeType === 'melee' ? '#fecdd3' : '#bae6fd'; }
          if (elS3Cd && elS3Cd.textContent !== s3NextCd) elS3Cd.textContent = s3NextCd;

          const elS4Name = document.getElementById('topSkill4Name');
          const elS4Cd = document.getElementById('topSkill4Cd');
          const s4NextName = mv.s4.available ? `4.${mv.s4.name}` : `🔒 4.無必殺`;
          const s4NextCd = mv.s4.available ? (player.ultUsedInBattle ? `已用(餘${player.ammo})` : `彈:${player.ammo}/${player.maxAmmo}`) : 'T1無';
          if (elS4Name) { if (elS4Name.textContent !== s4NextName) elS4Name.textContent = s4NextName; elS4Name.style.color = mv.s4.rangeType === 'melee' ? '#fecdd3' : '#bae6fd'; }
          if (elS4Cd && elS4Cd.textContent !== s4NextCd) elS4Cd.textContent = s4NextCd;

          const b1L = document.getElementById('btnSkill1Label');
          const b1S = document.getElementById('btnSkill1Sub');
          if (b1L) b1L.textContent = mv.s1.available ? mv.s1.name : '近戰不可用';
          if (b1S) b1S.textContent = mv.s1.available ? mv.s1.power : '🔒 砲兵專精遠攻/特技';

          const b2L = document.getElementById('btnSkill2Label');
          const b2S = document.getElementById('btnSkill2Sub');
          if (b2L) b2L.textContent = mv.s2.name;
          if (b2S) b2S.textContent = `${mv.s2.power} (${mv.s2.cd})`;

          const b3L = document.getElementById('btnSkill3Label');
          const b3D = document.getElementById('btnSkill3Desc');
          const b3S = document.getElementById('btnSkillKSub');
          if (b3L) b3L.textContent = mv.s3.name;
          if (b3D) b3D.textContent = mv.s3.power;
          if (b3S) b3S.textContent = `${mv.s3.cd} (鍵盤 3 / K)`;

          const b4L = document.getElementById('btnSkill4Label');
          const b4Ammo = document.getElementById('btnSkillIAmmo');
          if (b4L) b4L.textContent = mv.s4.available ? (player.ultUsedInBattle ? '本場已施放' : (player.ammo > 0 ? '必殺奧義(限1次)' : '必殺已耗盡')) : '無必殺技 (T1)';
          if (b4Ammo) b4Ammo.textContent = mv.s4.available ? (player.ultUsedInBattle ? `餘 ${player.ammo}/${player.maxAmmo} 留至下場` : `備彈: ${player.ammo}/${player.maxAmmo} (每場限1次)`) : '🔒 T2以上解鎖 (鍵盤 4)';
        }

        const enemies = GameState.entities.filter(e => e.team === 'enemy');
        const primaryEnemy = getPlayer2() || enemies.find(e => e.state !== 'KO') || enemies[0];
        if (primaryEnemy) {
          document.getElementById('hudEnemyName').textContent = primaryEnemy.name;
          document.getElementById('hudEnemyHpText').textContent = `${primaryEnemy.hp} / ${primaryEnemy.maxHp}`;
          document.getElementById('hudEnemyHpBar').style.width = `${(primaryEnemy.hp / primaryEnemy.maxHp) * 100}%`;
          const defBadge = document.getElementById('hudEnemyDefBadge');
          if (primaryEnemy.def >= 28) {
            defBadge.textContent = `DEF:${primaryEnemy.def} (重甲)`;
            defBadge.className = 'px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 font-mono text-[10px] border border-amber-500/40';
          } else if (primaryEnemy.def >= 19) {
            defBadge.textContent = `DEF:${primaryEnemy.def} (中甲)`;
            defBadge.className = 'px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px] border border-cyan-500/40';
          } else {
            defBadge.textContent = `DEF:${primaryEnemy.def}`;
            defBadge.className = 'px-1.5 py-0.2 rounded bg-slate-800 text-rose-300 font-mono text-[10px] border border-rose-500/30';
          }
        }

        if (primaryEnemy) {
          const emv = getUnitMovesetInfo(primaryEnemy);
          const ePairs = [
            [1, emv.s1, primaryEnemy.state === 'KO' ? 'KO' : (emv.s1.available ? 'READY' : '無')],
            [2, emv.s2, primaryEnemy.lightRangedCd > 0 ? `${(primaryEnemy.lightRangedCd / 60).toFixed(1)}s` : 'READY'],
            [3, emv.s3, primaryEnemy.skillKCd > 0 ? `${(primaryEnemy.skillKCd / 60).toFixed(1)}s` : 'READY'],
            [4, emv.s4, emv.s4.available ? (primaryEnemy.ultUsedInBattle ? `已用(餘${primaryEnemy.ammo || 0})` : `彈:${primaryEnemy.ammo || 0}/${primaryEnemy.maxAmmo || 0}`) : 'T1無']
          ];
          ePairs.forEach(([idx, sk, cdTxt]) => {
            const cEl = document.getElementById(`enemySkill${idx}Card`);
            const nEl = document.getElementById(`enemySkill${idx}Name`);
            const dEl = document.getElementById(`enemySkill${idx}Cd`);
            const isUsable = sk.available && !(idx === 4 && (primaryEnemy.ultUsedInBattle || (primaryEnemy.ammo || 0) <= 0));
            if (cEl) {
              const isMelee = sk.rangeType === 'melee';
              cEl.style.background = !isUsable
                ? 'rgba(15, 23, 42, 0.78)'
                : (isMelee ? 'rgba(136, 19, 55, 0.72)' : 'rgba(12, 74, 110, 0.72)');
              cEl.style.border = !isUsable
                ? '1px solid rgba(51, 65, 85, 0.65)'
                : (isMelee ? '1px solid rgba(244, 63, 94, 0.80)' : '1px solid rgba(56, 189, 248, 0.80)');
              cEl.style.opacity = isUsable ? '1' : '0.45';
            }
            if (nEl) {
              nEl.textContent = `${idx}.${sk.name}`;
              nEl.style.color = sk.rangeType === 'melee' ? '#fecdd3' : '#bae6fd';
            }
            if (dEl) dEl.textContent = cdTxt;
          });
        }

        const aRes = (GameState.allyReserveQueue || []).length;
        const eRes = (GameState.enemyReserveQueue || []).length;
        document.getElementById('hudFieldCount').textContent = `同屏:${GameState.entities.length}/7 (備:${aRes}/${eRes})`;

        const comboBadge = document.getElementById('hudComboBadge');
        if (comboBadge) comboBadge.classList.add('hidden');
      }

      function triggerTimeUpSettlement(reason) {
        GameState.isTimeUp = true;
        clearBattleScheduledActions();
        const overlay = document.getElementById('timeUpOverlay');
        const titleEl = document.getElementById('settlementTitle');
        const descEl = document.getElementById('settlementDesc');
        const listEl = document.getElementById('settlementList');
        if (!overlay || !listEl) return;

        if (titleEl && descEl) {
          if (reason === 'ally_win') {
            titleEl.textContent = '🏆 敵軍全滅！(5秒倒數完畢)';
            descEl.textContent = '敵方單位全數躺平昏迷滿 5 秒！點擊「結算回寫並返回六角地圖」即可推進佔領並獲得防禦偏重亂數成長 EXP。';
          } else if (reason === 'enemy_win') {
            titleEl.textContent = '💥 我方全滅！(5秒倒數完畢)';
            descEl.textContent = '我方出戰單位全數昏迷滿 5 秒，陣亡單位（含被擊破載具內的乘客）將於六角地圖除名。';
          } else {
            titleEl.textContent = '⏱️ 60秒限時生存結算';
            descEl.textContent = '根據規格書「非決死生存結算」法則，存活單位保留殘餘 HP 與 EXP 退回原所屬六角格。';
          }
        }

        listEl.innerHTML = '';
        GameState.entities.forEach(u => {
          const row = document.createElement('div');
          const survived = u.hp > 0 && u.state !== 'KO';
          row.className = 'flex items-center justify-between py-1 border-b border-slate-800/80 last:border-0';
          const cargoExplosionNote = (!survived && u.isVehicle && u.cargoCount > 0) ? ` [💥車內${u.cargoCount}人殉爆]` : '';
          row.innerHTML = `
            <span class="${u.team === 'ally' ? 'text-sky-300' : 'text-rose-300'} font-bold">${u.name}</span>
            <span class="${survived ? 'text-emerald-400' : 'text-fuchsia-400'}">
              ${survived ? `✅ 存活 +60 EXP (HP: ${u.hp}/${u.maxHp})` : `💫 躺平除名 (彈跳 ${u.koBounceCount} 次)${cargoExplosionNote}`}
            </span>
          `;
          listEl.appendChild(row);
        });
        overlay.classList.remove('hidden');
      }

      document.getElementById('btnToggleLoopStage').addEventListener('click', (e) => {
        GameState.loopStageEnabled = !GameState.loopStageEnabled;
        const btn = e.currentTarget;
        const sub = document.getElementById('loopStageSub');
        if (GameState.loopStageEnabled) {
          btn.className = 'p-2 rounded-lg text-left bg-indigo-600/25 border border-indigo-400/70 text-xs';
          btn.querySelector('div').textContent = '🔄 循環長卷軸: 開';
          if (sub) sub.textContent = '2400m 無邊界防卡牆';
        } else {
          btn.className = 'p-2 rounded-lg text-left bg-slate-800 border border-slate-700 text-xs';
          btn.querySelector('div').textContent = '🧱 固定單屏邊界';
          if (sub) sub.textContent = '傳統有左右牆壁模式';
          GameState.entities.forEach(u => {
            u.x = Math.max(60, Math.min(WORLD.width - 60, u.x % WORLD.width));
          });
        }
      });

      document.getElementById('btnToggleLightStun').addEventListener('click', () => {
        GameState.noLightStun = true;
        const p = getPlayer();
        addFloatingText(p ? p.x : GameState.cameraX, 220, '🛡️ 普攻控場已全面移除：1/2 普攻純削血不打斷強單位，控場與擊飛統一由 3/4 鍵 (H/R) 負責！', '#34d399', 15);
      });

      function setArmorMode(mode) {
        GameState.enemyArmorMode = mode;
        const btnNormal = document.getElementById('btnArmorNormal');
        const btnHeavy = document.getElementById('btnArmorHeavy');
        const btnTank = document.getElementById('btnArmorTank');
        const baseCls = 'px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700';
        if (btnNormal) btnNormal.className = mode === 'normal' ? 'px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all bg-indigo-600/30 border-indigo-400 text-white' : baseCls;
        if (btnHeavy) btnHeavy.className = mode === 'heavy' ? 'px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all bg-cyan-600/30 border-cyan-400 text-white' : baseCls;
        if (btnTank) btnTank.className = mode === 'tank' ? 'px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all bg-amber-600/30 border-amber-400 text-white' : baseCls;

        GameState.entities.forEach(u => {
          if (u.team === 'enemy') {
            u.def = mode === 'tank' ? 45 : (mode === 'heavy' ? 25 : 8);
            u.maxHp = mode === 'tank' ? 1000 : (mode === 'heavy' ? 650 : 285);
            u.hp = u.maxHp;
            u.atk = mode === 'tank' ? 28 : (mode === 'heavy' ? 32 : 17);
            u.tier = mode === 'tank' ? 4 : (mode === 'heavy' ? 3 : 1);
            u.role = mode === 'tank' ? 'cc' : (mode === 'heavy' ? 'ace' : 'scout');
            u.isVehicle = false;
            u.isGiantTank = false;
            u.spriteKey = mode === 'tank' ? 'drama_director' : (mode === 'heavy' ? 'volleyball_ace' : 'council_secretary');
            u.name = mode === 'tank' ? '[T4-2] 演劇部總導演 (重坦HP1000/DEF45)' : (mode === 'heavy' ? '[T3-1] 排球部重扣主將 (皇牌HP650/DEF25)' : '[T1-1] 學生會傳令書記生 (脆皮HP285/DEF8)');
          }
        });
        updateHud();
      }

      document.getElementById('btnArmorNormal').addEventListener('click', () => setArmorMode('normal'));
      const btnArmorHeavyEl = document.getElementById('btnArmorHeavy');
      if (btnArmorHeavyEl) btnArmorHeavyEl.addEventListener('click', () => setArmorMode('heavy'));
      document.getElementById('btnArmorTank').addEventListener('click', () => setArmorMode('tank'));

      function setEnemyAiMode(mode) {
        GameState.enemyAiMode = mode;
        const ids = { dummy: 'btnAiDummy', aggro: 'btnAiAggro', ranged: 'btnAiRanged' };
        Object.entries(ids).forEach(([k, id]) => {
          const el = document.getElementById(id);
          if (k === mode) {
            el.className = 'px-2 py-1.5 rounded-lg text-xs font-bold border bg-emerald-600/30 border-emerald-400 text-white';
          } else {
            el.className = 'px-2 py-1.5 rounded-lg text-xs font-bold border bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700';
          }
        });
      }

      document.getElementById('btnAiDummy').addEventListener('click', () => setEnemyAiMode('dummy'));
      document.getElementById('btnAiAggro').addEventListener('click', () => setEnemyAiMode('aggro'));
      document.getElementById('btnAiRanged').addEventListener('click', () => setEnemyAiMode('ranged'));

      
      function toggleBattlePause(forceState = null) {
        if (activeLayer !== 'battle' || GameState.isTimeUp || GameState.isWaitingForStart) return;
        GameState.isPaused = forceState !== null ? Boolean(forceState) : !GameState.isPaused;
        const overlay = document.getElementById('battlePauseOverlay');
        if (overlay) {
          if (GameState.isPaused) overlay.classList.remove('hidden');
          else overlay.classList.add('hidden');
        }
        const btn = document.getElementById('btnBattlePause');
        if (btn) {
          btn.textContent = GameState.isPaused ? '▶ 繼續(P)' : '⏸ 暫停(P)';
        }
      }

      function syncBattleAutoAiBtn() {
        const btn = document.getElementById('btnToggleBattleAutoAi');
        if (!btn) return;
        if (GameState.playerAutoAi) {
          btn.textContent = '🤖 委任: 開';
          btn.className = 'px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-[10px] font-black text-white transition-all shadow';
        } else {
          btn.textContent = '🤖 委任: 關';
          btn.className = 'px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-emerald-500/50 text-[10px] font-black text-emerald-300 transition-all';
        }
      }

      document.getElementById('btnToggleBattleAutoAi')?.addEventListener('click', () => {
        GameState.playerAutoAi = !GameState.playerAutoAi;
        syncBattleAutoAiBtn();
        const p = getPlayer();
        if (p) {
          addFloatingText(p.x, p.y - 80, GameState.playerAutoAi ? '🤖 已開啟 AI 委任自動戰鬥！' : '🎮 已切換回手動操控！', '#34d399', 15);
        }
      });

      
      function syncLocal2PButton() {
        const btn = document.getElementById('btnToggleLocal2P');
        if (!btn) return;
        if (GameState.isLocal2P) {
          btn.textContent = '👥 2P雙打: 開';
          btn.className = 'px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 border border-rose-300 text-[10px] font-black text-white transition-all shadow';
        } else {
          btn.textContent = '👥 2P雙打: 關';
          btn.className = 'px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-rose-400/50 text-[10px] font-black text-rose-200 transition-all';
        }
      }

      document.getElementById('btnToggleLocal2P')?.addEventListener('click', () => {
        GameState.isLocal2P = !GameState.isLocal2P;
        if (GameState.isLocal2P) {
          const enemies = GameState.entities.filter(e => e.team === 'enemy' && !e.isBaseFortress && e.state !== 'KO');
          if (enemies.length > 0 && !enemies.some(e => e.isPlayer2)) enemies[0].isPlayer2 = true;
          addFloatingText(GameState.cameraX, 220, '👥 已開啟本機 2P 雙打！(方向鍵 + 小鍵盤 1~4 / 手掣2)', '#fb7185', 15);
        } else {
          GameState.entities.forEach(e => { e.isPlayer2 = false; });
          addFloatingText(GameState.cameraX, 220, '🤖 已切回單人模式 (2P 由 AI 接管)', '#94a3b8', 15);
        }
        syncLocal2PButton();
      });

      function renderControlSettingsModal() {
        const keyActions = [
          { key: 'up', label: '上移' },
          { key: 'down', label: '下移' },
          { key: 'left', label: '左移' },
          { key: 'right', label: '右移' },
          { key: 's1', label: '1技 近攻' },
          { key: 's2', label: '2技 遠攻' },
          { key: 's3', label: '3技 戰技' },
          { key: 's4', label: '4技 必殺' }
        ];
        const gpActions = [
          { key: 's1', label: '1技 近攻' },
          { key: 's2', label: '2技 遠攻' },
          { key: 's3', label: '3技 戰技' },
          { key: 's4', label: '4技 必殺' }
        ];

        ['p1', 'p2'].forEach(pKey => {
          const kGrid = document.getElementById(`${pKey}KeybindGrid`);
          if (kGrid) {
            kGrid.innerHTML = keyActions.map(act => {
              const curCode = ControlConfig[pKey][act.key];
              return `<button type="button" data-rebind-player="${pKey}" data-rebind-action="${act.key}" class="btn-rebind-key px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">${act.label}</span>
                <span class="font-black text-amber-300">${formatKeyCodeLabel(curCode)}</span>
              </button>`;
            }).join('');
            kGrid.querySelectorAll('.btn-rebind-key').forEach(btn => {
              btn.addEventListener('click', () => {
                activeRebindTarget = {
                  type: 'key',
                  player: btn.getAttribute('data-rebind-player'),
                  action: btn.getAttribute('data-rebind-action')
                };
                document.getElementById('rebindPromptBanner')?.classList.remove('hidden');
              });
            });
          }

          const gGrid = document.getElementById(`${pKey}GamepadGrid`);
          if (gGrid) {
            gGrid.innerHTML = gpActions.map(act => {
              const curBtn = ControlConfig[pKey].gpButtons[act.key];
              return `<button type="button" data-gp-player="${pKey}" data-gp-action="${act.key}" class="btn-cycle-gp px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">${act.label}</span>
                <span class="font-black text-emerald-300">Btn ${curBtn}</span>
              </button>`;
            }).join('') +
            `<button type="button" data-gp-idx-player="${pKey}" class="btn-cycle-gp-idx col-span-2 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-violet-500/40 text-violet-200 font-bold text-[11px]">
              🕹️ 綁定手掣編號：Gamepad #${ControlConfig[pKey].gpIndex + 1} (點擊切換 1~4)
            </button>`;

            gGrid.querySelectorAll('.btn-cycle-gp').forEach(btn => {
              btn.addEventListener('click', () => {
                const pl = btn.getAttribute('data-gp-player');
                const ac = btn.getAttribute('data-gp-action');
                ControlConfig[pl].gpButtons[ac] = (ControlConfig[pl].gpButtons[ac] + 1) % 12;
                saveControlConfig();
                renderControlSettingsModal();
              });
            });
            gGrid.querySelectorAll('.btn-cycle-gp-idx').forEach(btn => {
              btn.addEventListener('click', () => {
                const pl = btn.getAttribute('data-gp-idx-player');
                ControlConfig[pl].gpIndex = (ControlConfig[pl].gpIndex + 1) % 4;
                saveControlConfig();
                renderControlSettingsModal();
              });
            });
          }
        });

        const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
        const statusEl = document.getElementById('gamepadStatusText');
        if (statusEl) {
          statusEl.textContent = pads.length > 0
            ? pads.map(p => `#${p.index + 1} ${p.id.slice(0, 26)}`).join(' ｜ ')
            : '尚未偵測到手掣（插上手掣並按任意鍵即可自動識別）';
        }
      }

      function openControlSettingsModal() {
        renderControlSettingsModal();
        document.getElementById('modalControlSettings')?.classList.remove('hidden');
      }

      document.getElementById('btnOpenControlsTop')?.addEventListener('click', openControlSettingsModal);
      document.getElementById('btnOpenControlsFromTitle')?.addEventListener('click', openControlSettingsModal);
      document.getElementById('btnOpenControlsFromPause')?.addEventListener('click', openControlSettingsModal);
      document.getElementById('btnCloseControlSettings')?.addEventListener('click', () => {
        activeRebindTarget = null;
        document.getElementById('rebindPromptBanner')?.classList.add('hidden');
        document.getElementById('modalControlSettings')?.classList.add('hidden');
      });
      document.getElementById('btnResetDefaultControls')?.addEventListener('click', () => {
        ControlConfig = JSON.parse(JSON.stringify(DEFAULT_CONTROL_CONFIG));
        saveControlConfig();
        renderControlSettingsModal();
      });

      document.getElementById('btnBattlePause')?.addEventListener('click', () => toggleBattlePause());
      document.getElementById('btnResumeBattlePause')?.addEventListener('click', () => toggleBattlePause(false));

      document.getElementById('btnToggleAllyAi').addEventListener('click', (e) => {
        GameState.allyAiEnabled = !GameState.allyAiEnabled;
        const btn = e.currentTarget;
        if (GameState.allyAiEnabled) {
          btn.textContent = 'AI 協同: 開啟';
          btn.className = 'px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-black';
        } else {
          btn.textContent = 'AI 協同: 暫停';
          btn.className = 'px-2.5 py-1 rounded-md bg-slate-700 text-slate-300 text-xs font-black';
        }
      });

      document.getElementById('btnRefillPlayer').addEventListener('click', () => {
        const p = getPlayer();
        if (p) {
          p.hp = p.maxHp;
          p.ammo = p.maxAmmo;
          p.ultUsedInBattle = false;
          p.skillKCd = 0;
          p.state = 'IDLE';
          addFloatingText(p.x, p.y - 75, '💊 HP、3技冷卻與必殺彈藥已補滿！', '#34d399', 15);
          updateHud();
        }
      });

      document.getElementById('btnInstantKoEnemy').addEventListener('click', () => {
        GameState.entities.forEach(u => {
          if (u.team === 'enemy') {
            u.hp = 1;
            u.state = 'IDLE';
            u.z = 0;
            addFloatingText(u.x, u.y - 70, '⚡ HP 設為 1 (打一下即擊倒躺平！)', '#e879f9', 14);
          }
        });
        updateHud();
      });

      document.getElementById('btnSpawnEnemy').addEventListener('click', () => {
        spawnEnemyUnit();
      });

      document.getElementById('btnResetSandbox').addEventListener('click', () => {
        initEntities();
      });



      document.getElementById('btnToggleAudio').addEventListener('click', () => {
        Sfx.enabled = !Sfx.enabled;
        syncAllAudioBgmButtons();
      });

      const modalVerify = document.getElementById('modalVerify');
      const modalPrompts = document.getElementById('modalPrompts');
      document.getElementById('btnOpenVerify').addEventListener('click', () => modalVerify.classList.remove('hidden'));
      document.getElementById('btnCloseVerify').addEventListener('click', () => modalVerify.classList.add('hidden'));
      document.getElementById('btnOpenPrompts').addEventListener('click', () => modalPrompts.classList.remove('hidden'));
      document.getElementById('btnClosePrompts').addEventListener('click', () => modalPrompts.classList.add('hidden'));

      document.querySelectorAll('.copy-prompt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetId = btn.getAttribute('data-copy');
          const pre = document.getElementById(targetId);
          if (!pre) return;
          const text = pre.textContent;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
          } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          const orig = btn.textContent;
          btn.textContent = '✅ 已複製！';
          setTimeout(() => { btn.textContent = orig; }, 1400);
        });
      });

      // =====================================================================
