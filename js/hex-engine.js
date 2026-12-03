'use strict';
// 【V3.0 核心 UX】點擊單位彈出式「戰術指令選單」與目標模式控制
      // =====================================================================
      function hideHexCommandMenu() {
        const menu = document.getElementById('hexCommandMenuOverlay');
        if (menu) menu.classList.add('hidden');
      }

      function setHexActionMode(mode, promptText = '') {
        HexWorld.commandMode = mode;
        const banner = document.getElementById('hexActionModeBanner');
        const textEl = document.getElementById('hexActionModeText');
        if (!banner || !textEl) return;
        if (!mode || mode === 'menu') {
          banner.classList.add('hidden');
        } else {
          hideHexCommandMenu();
          banner.classList.remove('hidden');
          textEl.textContent = promptText || '請點擊高亮目標六角格';
        }
      }

      
      (function initDraggableHexMenu() {
        const menu = document.getElementById('hexCommandMenuOverlay');
        const handle = document.getElementById('hexCmdMenuTitle');
        if (!menu || !handle) return;
        handle.style.cursor = 'move';
        handle.title = '按住可拖曳移動選單位置';
        let dragging = false, startX = 0, startY = 0, origL = 0, origT = 0;
        handle.addEventListener('mousedown', (e) => {
          dragging = true;
          startX = e.clientX;
          startY = e.clientY;
          origL = parseFloat(menu.style.left) || 0;
          origT = parseFloat(menu.style.top) || 0;
          e.stopPropagation();
          e.preventDefault();
        });
        window.addEventListener('mousemove', (e) => {
          if (!dragging) return;
          const parent = menu.parentElement;
          const maxW = parent ? parent.clientWidth - menu.offsetWidth - 8 : 800;
          const maxH = parent ? parent.clientHeight - menu.offsetHeight - 8 : 500;
          menu.style.left = `${Math.max(8, Math.min(maxW, origL + (e.clientX - startX)))}px`;
          menu.style.top = `${Math.max(8, Math.min(maxH, origT + (e.clientY - startY)))}px`;
        });
        window.addEventListener('mouseup', () => { dragging = false; });
      })();

      document.getElementById('btnCloseHexCmdMenu').addEventListener('click', () => {
        const actingUnit = getUnfinishedActingAllyUnit();
        if (actingUnit) {
          Sfx.play('clink');
          addHexLog(`⚠️ 【請先待機或悔棋】${actingUnit.name} 尚未完成待機確認，無法直接關閉指令選單切換單位！`, 'text-amber-300 font-bold');
          return;
        }
        hideHexCommandMenu();
        HexWorld.commandMode = null;
      });
      document.getElementById('btnCancelHexActionMode').addEventListener('click', () => {
        if (HexWorld.isEnemyTurnRunning) return;
        setHexActionMode(null);
        if (HexWorld.selectedUnit || getTileAt(HexWorld.selectedCol, HexWorld.selectedRow)) {
          openHexCommandMenu(HexWorld.selectedCol, HexWorld.selectedRow);
        }
      });

      function canUnitCaptureTile(u, tile) {
        const activeTeam = getActivePlayerTeam();
        if (!u || u.team !== activeTeam || u.isVehicle || u.acted || !tile) return false;
        // 1. 站在中立或敵方據點上
        if ((tile.type === 'facility' || tile.type === 'sub_base') && tile.owner !== activeTeam && u.col === tile.col && u.row === tile.row) {
          return true;
        }
        // 2. 站在或相鄰於「HP 已經歸 0」的敵方主基地！
        const oppBasePos = isLocalPvp2PTurn() ? ALLY_BASE_POS : ENEMY_BASE_POS;
        const oppBase = getTileAt(oppBasePos.col, oppBasePos.row);
        if (oppBase && oppBase.owner !== activeTeam && oppBase.hp <= 0 && hexDistance(u, oppBase) <= 1) {
          return true;
        }
        return false;
      }

      function getAdjacentAttackTargets(u) {
        const activeTeam = getActivePlayerTeam();
        const oppTeam = getActiveOpponentTeam();
        const oppBaseType = isLocalPvp2PTurn() ? 'ally_base' : 'enemy_base';
        if (!u || u.team !== activeTeam || u.acted) return [];
        const targets = [];
        getNeighbors(u.col, u.row).forEach(h => {
          const occ = getUnitAt(h.col, h.row);
          const t = getTileAt(h.col, h.row);
          if (occ && occ.team === oppTeam) {
            targets.push({ type: 'unit', col: h.col, row: h.row, unit: occ, tile: t });
          } else if (!occ && t && t.type === oppBaseType && t.owner === oppTeam && t.hp > 0) {
            targets.push({ type: 'base', col: h.col, row: h.row, unit: null, tile: t });
          }
        });
        return targets;
      }

      function getArtilleryTargets(u) {
        const activeTeam = getActivePlayerTeam();
        const oppTeam = getActiveOpponentTeam();
        const oppBaseType = isLocalPvp2PTurn() ? 'ally_base' : 'enemy_base';
        if (!u || u.team !== activeTeam || !u.canArtillery || u.moved || u.acted) return [];
        const targets = [];
        HexWorld.tiles.forEach(t => {
          const d = hexDistance(u, t);
          if (d >= u.artilleryRange[0] && d <= u.artilleryRange[1]) {
            const occ = getUnitAt(t.col, t.row);
            if (occ && occ.team === oppTeam) {
              targets.push({ type: 'unit', col: t.col, row: t.row, unit: occ, tile: t });
            } else if (!occ && t.type === oppBaseType && t.owner === oppTeam && t.hp > 0) {
              targets.push({ type: 'base', col: t.col, row: t.row, unit: null, tile: t });
            }
          }
        });
        return targets;
      }

      function getSelectedUnloadPassenger(veh) {
        if (!veh || !veh.isVehicle || !veh.cargo || veh.cargo.length === 0) return null;
        const eligible = veh.cargo.filter(p => p.boardedTurn !== HexWorld.turn);
        if (eligible.length === 0) return null;
        if (HexWorld.unloadingPassengerUid !== null) {
          const found = eligible.find(p => p.uid === HexWorld.unloadingPassengerUid);
          if (found) return found;
        }
        return eligible[0];
      }

      function getUnloadTargets(veh) {
        if (!veh || !veh.isVehicle || !veh.cargo || veh.cargo.length === 0) return [];
        const activeTeam = getActivePlayerTeam();
        const activeBase = getActiveBasePos();
        const activeHangar = getActiveTeamHangar();
        const targets = [];
        getNeighbors(veh.col, veh.row).forEach(h => {
          const tCheck = getTileAt(h.col, h.row);
          if (tCheck && tCheck.impassable) return;
          const occ = getUnitAt(h.col, h.row);
          const isOwnBaseHex = (h.col === activeBase.col && h.row === activeBase.row);
          if (isOwnBaseHex && (!occ || activeHangar.length < HexWorld.maxHangar)) {
            targets.push({ type: 'ally_base', col: h.col, row: h.row, hasOcc: !!occ });
          } else if (!occ) {
            targets.push({ type: 'empty', col: h.col, row: h.row });
          } else if (occ.team === activeTeam && occ.isVehicle && occ.uid !== veh.uid && occ.cargo.length < occ.maxCargo) {
            targets.push({ type: 'vehicle', col: h.col, row: h.row, vehicle: occ });
          }
        });
        return targets;
      }

      function getSkillRangeStyle(rangeType, available = true) {
        if (!available) {
          return {
            tag: '🔒 不可用',
            ultTag: '🔒 未解鎖',
            cardCls: 'bg-slate-950/90 border-slate-800 opacity-50 grayscale',
            titleCls: 'text-slate-500',
            badgeCls: 'bg-slate-800 text-slate-500 border-slate-700',
            btnCls: 'flex flex-col items-center justify-center p-2.5 rounded-xl bg-slate-950/90 border-2 border-slate-800 text-slate-600 opacity-45 grayscale cursor-not-allowed select-none'
          };
        }
        if (rangeType === 'melee') {
          return {
            tag: '⚔️ 近攻',
            ultTag: '⚔️ 近攻必殺',
            cardCls: 'bg-rose-950/45 border-rose-500/60',
            titleCls: 'text-rose-300',
            badgeCls: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
            btnCls: 'btn-arcade flex flex-col items-center justify-center p-2.5 rounded-xl bg-rose-600/25 hover:bg-rose-600/35 border-2 border-rose-500/70 text-rose-100'
          };
        }
        return {
          tag: '🏹 遠攻',
          ultTag: '🏹 遠攻必殺',
          cardCls: 'bg-cyan-950/45 border-cyan-400/60',
          titleCls: 'text-cyan-300',
          badgeCls: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60',
          btnCls: 'btn-arcade flex flex-col items-center justify-center p-2.5 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/35 border-2 border-cyan-400/70 text-cyan-100'
        };
      }

      function getUnitMovesetInfo(u) {
        const role = u.role || 'melee';
        const trait = u.skillTrait || (u.isVehicle ? 'vehicle' : (role === 'artillery' ? 'pointblank' : (role === 'cc' ? 'cc' : (role === 'ranged' ? 'parabola_aoe' : 'charge'))));
        const uStyle = u.uSkillStyle || 'single';
        const kName = u.kSkillName || '專屬特色戰技';
        const tier = u.tier || 2;
        const maxAmmo = u.maxAmmo !== undefined ? u.maxAmmo : (u.ultAmmo !== undefined ? u.ultAmmo : (u.role === 'vehicle' || u.isVehicle ? 3 : (tier >= 4 ? 2 : (tier >= 2 ? 1 : 0))));
        const tierScale = tier * 2;
        const rangedTierScale = Math.round(tier * 1.5);
        const isBase = !!u.isBaseFortress;
        const isArt = role === 'artillery';
        const isAss = role === 'assassin';
        const hasPen = isArt || isAss;
        const penTagK = isArt ? '砲兵55%破甲' : (isAss ? '刺客50%破甲' : '0%破甲');

        // 1鍵 (J): 主力近身三連擊 或 砲兵副武裝
        const artKey1Mode = u.artKey1Mode || (isArt && tier >= 3 ? 'rapid_volley' : null);
        let s1 = {
          key: '1',
          rangeType: 'melee',
          available: !isArt && !isBase,
          name: isArt ? '副武裝 (基礎砲兵未配備)' : (isAss ? '刺客破甲疾風三連斬' : (role === 'ranged' ? '近身自衛推擊 (弱)' : '主力近身三連擊')),
          cd: isArt ? '🔒 T3/T4砲兵解鎖1鍵副武裝' : (isAss ? '無CD (刺客專屬50%高破甲)' : '無CD (0%破甲・純基礎ATK)'),
          power: isArt
            ? '不可用'
            : (isAss
                ? `+${10 + tierScale} / +${10 + tierScale} / +${20 + tierScale} ATK [破甲50%]`
                : (role === 'ranged'
                    ? `+${2 + tierScale} / +${5 + tierScale} ATK [0%破甲・近戰弱勢]`
                    : `+${8 + tierScale} / +${8 + tierScale} / +${16 + tierScale} ATK [0%破甲]`)),
          desc: isArt
            ? '基礎砲兵無1鍵副武裝，請保持距離以2鍵重砲輸出。'
            : (isAss
                ? '高速三段連斬（無視50%防禦），單挑重創包含重坦在內的所有目標。'
                : (role === 'ranged'
                    ? '近身自衛推擊威力偏弱，應拉開距離以2鍵彈幕輸出。'
                    : '標準近身三段連擊，穩定壓制中低防目標。'))
        };
        if (isArt && !isBase && artKey1Mode) {
          const artModeMeta = {
            bat_counter: {
              rangeType: 'melee',
              name: '球棒近身自衛推擋',
              cd: 'CD: 0.80秒 (自衛緩退・0%破甲)',
              power: `+${4 + tierScale} ATK [微幅推開・近戰弱勢]`,
              desc: '揮棒微幅推開貼身敵人，爭取後撤空間。'
            },
            drum_shock: {
              rangeType: 'melee',
              name: '定音鼓近身應急震波',
              cd: 'CD: 0.80秒 (自衛緩退・0%破甲)',
              power: `+${4 + tierScale} ATK [微幅推開・近戰弱勢]`,
              desc: '音波微幅震退貼身敵人，掩護自身後撤。'
            },
            rapid_volley: {
              rangeType: 'ranged',
              name: '速射穿甲壓制連彈 (副遠攻)',
              cd: 'CD: 0.72秒 (砲兵45%破甲・近身減傷)',
              power: `+${5 + rangedTierScale} ATK × 2發 [破甲45%]`,
              desc: '中遠距高速二連穿甲球（無視45%防禦，近身威力減半）。'
            },
            talisman_fan: {
              rangeType: 'ranged',
              name: '三連散射破魔符 (副遠攻)',
              cd: 'CD: 0.75秒 (砲兵45%破甲・近身減傷)',
              power: `+${4 + rangedTierScale} ATK × 3軌 [破甲45%]`,
              desc: '中遠距扇形三連破魔符（無視45%防禦，近身威力減半）。'
            },
            snipe_pierce: {
              rangeType: 'ranged',
              name: '高速貫穿狙擊矢 (副遠攻)',
              cd: 'CD: 0.75秒 (砲兵45%破甲・直線貫穿)',
              power: `+${8 + rangedTierScale} ATK [直線貫穿・破甲45%]`,
              desc: '遠距直線貫穿穿甲箭（無視45%防禦）。'
            },
            beam_burst: {
              rangeType: 'ranged',
              name: '廣角電磁散射脈衝 (副遠攻)',
              cd: 'CD: 0.75秒 (砲兵45%破甲・雙軌)',
              power: `+${6 + rangedTierScale} ATK × 2軌 [破甲45%]`,
              desc: '中遠距雙軌穿甲電磁脈衝（無視45%防禦，近身威力減半）。'
            },
            symphony_wave: {
              rangeType: 'ranged',
              name: '交響三連穿甲音符 (副遠攻)',
              cd: 'CD: 0.75秒 (砲兵45%破甲・三連彈)',
              power: `+${4 + rangedTierScale} ATK × 3音符 [破甲45%]`,
              desc: '遠距三連發穿甲音符彈（無視45%防禦）。'
            }
          };
          const mInfo = artModeMeta[artKey1Mode] || artModeMeta.rapid_volley;
          s1 = {
            key: '1',
            rangeType: mInfo.rangeType,
            available: true,
            name: mInfo.name,
            cd: mInfo.cd,
            power: mInfo.power,
            desc: mInfo.desc
          };
        }
        if (role === 'cc') {
          s1 = {
            key: '1',
            rangeType: 'melee',
            available: !isBase,
            name: '重盾基礎揮擊',
            cd: '重盾連擊 (純基礎ATK・無防轉攻・0%破甲)',
            power: `+${4 + tierScale} / +${9 + tierScale} ATK [0%破甲・純基礎攻擊]`,
            desc: '揮動重盾連擊，可壓制低防脆皮但難以擊穿重甲。'
          };
        } else if (u.isVehicle || role === 'vehicle') {
          s1 = {
            key: '1',
            rangeType: 'melee',
            available: !isBase,
            name: '補給車體自衛推撞',
            cd: '車體揮撞 (0%破甲・防禦已下修勿當肉盾)',
            power: `+${6 + tierScale} / +${12 + tierScale} ATK [0%破甲]`,
            desc: '車體近身自衛推撞，載具宜保持距離以2鍵砲擊支援。'
          };
        }

        // 2鍵 (U): 普通遠攻多段彈幕 / 砲兵55%破甲重砲 / 其他兵種輕牽制
        let s2 = {
          key: '2',
          rangeType: 'ranged',
          available: true,
          name: role === 'ranged' ? '中距離三連多段彈幕' : (isAss ? '暗器破甲投擲' : '遠程牽制射擊'),
          cd: role === 'ranged' ? 'CD: 0.72秒 (三連多段彈幕・0%破甲)' : (isAss ? 'CD: 0.85秒 (刺客40%破甲)' : 'CD: 0.88秒 (遠程牽制・0%破甲)'),
          power: role === 'ranged'
            ? `+${4 + rangedTierScale} ATK × 3連發 [0%破甲・打脆皮痛/打坦刮痧]`
            : (isAss ? `+${3 + rangedTierScale} ATK [破甲40%]` : `+${2 + rangedTierScale} ATK × 2發 [0%破甲]`),
          desc: role === 'ranged'
            ? '中距離三連發彈幕，重創低防脆皮，對重坦效果有限。'
            : (isAss ? '投擲破甲暗器（無視40%防禦）進行中距離削血。' : '中距離二連發輕型牽制射擊。')
        };
        if (isArt || uStyle === 'artillery_heavy') {
          s2 = {
            key: '2',
            rangeType: 'ranged',
            available: true,
            name: '反裝甲高破甲重砲',
            cd: 'CD: 1.25秒 (砲兵專屬55%高破甲)',
            power: `+${22 + tier * 4} ATK [反裝甲破甲55%・近身死角減傷]`,
            desc: '大口徑穿甲重砲（無視55%防禦），克制重坦與基地，貼身威力大減。'
          };
        } else if (role === 'ranged' && uStyle === 'spread2') {
          s2 = {
            key: '2',
            rangeType: 'ranged',
            available: true,
            name: '雙軌四連多段彈幕',
            cd: 'CD: 0.75秒 (雙波多段彈幕・0%破甲)',
            power: `+${4 + rangedTierScale} ATK × 雙軌連射 [0%破甲・打坦刮痧]`,
            desc: '雙軌多段連射彈幕，對低防脆皮造成高傷。'
          };
        }

        // 3鍵 (K): 差異化特色戰技（僅砲兵與刺客擁有高破甲，其餘全數 0% 破甲，坦克無防轉攻！）
        const uFac = u.factionKey || '';
        const vehDesc = tier >= 4 ? '展開 360° 環形防禦彈幕驅離貼臉敵人。' : (tier === 3 ? '原地釋放震退煙霧波彈開貼臉敵人。' : '輕型車體短距突圍撞開前方敵人。');
        const art3Desc = uFac === 'shrine' ? '後躍 65px 並埋設 0.6s 延遲起爆符。' : (uFac === 'mech' ? '175px 短中距過載噴發（放完短暫過熱硬直）。' : (uFac === 'prefect' ? '前方扇形重低音震退並短暫震懾 0.8s。' : '極窄判定全壘打重砲，超遠擊飛貼臉敵人。'));
        const art3Pow = uFac === 'prefect' ? (22 + tierScale) : (uFac === 'shrine' ? (26 + tierScale) : (uFac === 'mech' ? (27 + tierScale) : (28 + tierScale)));
        const cc3Desc = uFac === 'sports' ? '短衝 55px 鐵壁頂飛並震暈 1.4s。' : (uFac === 'shrine' ? '周身 110px 360° 茶道結界定身 1.6s。' : (uFac === 'prefect' ? '前方 112px 扇形擴音喝止震暈 1.5s。' : '開啟 2.0s 霸體護盾並震暈正面 1.5s。'));

        const traitMeta = {
          judo_slam: { rangeType: 'melee', cd: 'CD: 7.2秒 (1.8s霸體・0%破甲)', power: `+${44 + tierScale} ATK [超重擊飛・0%破甲]`, desc: '開啟 1.8 秒霸體前衝施放鐵山靠重掌，以純暴力砸穿前排並超遠擊飛。' },
          koto_bind: { rangeType: 'ranged', cd: 'CD: 8.0秒 (遠控爆破・0%破甲)', power: `+${30 + rangedTierScale} ATK [遠距92px爆破・定身1.4s]`, desc: '鎖定遠距敵軍引爆 92px 八卦結界並定身 1.4 秒。' },
          funnel_shield: { rangeType: 'ranged', cd: 'CD: 6.8秒 (0.6s施法光盾・0%破甲)', power: `+${22 + rangedTierScale} ATK × 4浮游束 [光盾震退]`, desc: '施法瞬間展開 0.6 秒光盾震退貼臉敵人並齊射 4 道浮游雷射（施法後可被控場暈眩）。' },
          flash_ambush: { rangeType: 'melee', cd: 'CD: 9.0秒 (刺客50%破甲・疾走)', power: `+${24 + tierScale}/+${28 + tierScale}/+${36 + tierScale} [破甲50%]`, desc: '瞬步繞背發動高速 3 段 50% 破甲騰空飛踢連斬，落地附帶 1.5 秒移速加速。' },
          dash: { rangeType: 'melee', cd: `CD: 5.5秒 (突進+1.5s加速・${penTagK})`, power: `+${(u.role === 'scout' ? 35 : 27) + tierScale} ATK [突進148px・${penTagK}]`, desc: '高速向前突進 148px 擊飛目標，並獲得 1.5 秒移速加速。' },
          multi_slash: { rangeType: 'melee', cd: isAss ? `CD: 7.5秒 (刺客50%破甲)` : `CD: 5.8秒 (三連斬・${penTagK})`, power: isAss ? `+${20 + tierScale}/+${20 + tierScale}/+${28 + tierScale} [破甲50%]` : `+${20 + tierScale}/+${20 + tierScale}/+${26 + tierScale} [${penTagK}]`, desc: isAss ? '瞬步連續 3 段 50% 破甲斬擊，正面切穿重坦裝甲。' : '霸體突進連續 3 段瞬影連斬並擊飛目標。' },
          shockwave_line: { rangeType: 'ranged', cd: `CD: 6.3秒 (直線劍氣・${penTagK})`, power: `+${34 + tierScale} ATK [250px貫穿波・${penTagK}]`, desc: '釋放 250px 直線貫穿劍氣波擊飛路徑敵群。' },
          fan_barrage: { rangeType: 'ranged', cd: `CD: 5.7秒 (後躍三連射・${penTagK})`, power: `+${(u.role === 'scout' ? 27 : (u.role === 'ranged' ? 26 : 22)) + rangedTierScale} ATK × 3扇形 [靈巧後躍・${penTagK}]`, desc: '向後輕躍拉開距離，同時射出 3 發扇形彈幕。' },
          parabola_aoe: { rangeType: 'ranged', cd: `CD: 6.2秒 (曲射地板AOE・${penTagK})`, power: `+${(u.role === 'ranged' ? 34 : 28) + rangedTierScale} ATK [地板92px爆破・${penTagK}]`, desc: '發射拋物線曲射彈，落地引發 92px 範圍爆破。' },
          homing_low: { rangeType: 'ranged', cd: `CD: 5.8秒 (三連導引彈・${penTagK})`, power: `+${(u.role === 'ranged' ? 24 : 20) + rangedTierScale} ATK × 3導引彈 [必中追蹤・${penTagK}]`, desc: isArt ? '發射 3 枚必中導引穿甲符（2.5D無視35%防禦）。' : '發射 3 枚自動導引追蹤彈精準追擊敵人。' },
          charge: { rangeType: 'melee', cd: `CD: 5.8秒 (霸體蓄力重擊・${penTagK})`, power: `+${34 + tierScale} ATK [金身霸體・${penTagK}]`, desc: '霸體踏步蓄力重擊，強力擊飛前方敵人。' },
          aoe: { rangeType: 'melee', cd: `CD: 6.0秒 (周身旋風震波・${penTagK})`, power: `+${32 + tierScale} ATK [周身102px旋風・${penTagK}]`, desc: '釋放周身 102px 旋風震波震飛包圍之敵。' },
          pointblank: { rangeType: 'melee', cd: 'CD: 8.5秒 (砲兵貼臉35%破甲)', power: `+${art3Pow} ATK [破甲35%]`, desc: art3Desc },
          cc: { rangeType: 'melee', cd: 'CD: 7.2秒 (純控場・0%破甲)', power: `+${12 + tierScale} ATK [0%破甲・控場震暈]`, desc: cc3Desc },
          vehicle: { rangeType: 'melee', cd: 'CD: 9.5秒 (載具防身解圍・0%破甲)', power: `+${18 + tierScale} ATK [0%破甲・自保解圍]`, desc: vehDesc },
          meteor_slam: { rangeType: 'melee', cd: `CD: 6.1秒 (跳躍重扣・${penTagK})`, power: `+${38 + tierScale} ATK [躍進130px重扣・${penTagK}]`, desc: '躍進 130px 重扣地面，引發 95px 震波擊飛敵群。' },
          shadow_assault: { rangeType: 'melee', cd: 'CD: 9.6秒 (刺客50%破甲)', power: `+${16 + tierScale}/+${16 + tierScale}/+${20 + tierScale} [破甲50%]`, desc: '瞬身閃現敵側，連續發動 3 段 50% 破甲背刺斬。' },
          fox_flare: { rangeType: 'ranged', cd: `CD: 6.6秒 (九尾狐火・${penTagK})`, power: `+${30 + tierScale}周身 + 5連狐火 [${penTagK}]`, desc: '紅蓮結界震退周身敵人，同時齊射 5 枚導引狐火。' },
          gravity_well: { rangeType: 'ranged', cd: 'CD: 6.5秒 (重力聚怪控場・0%破甲)', power: `+${12 + tierScale} ATK [0%破甲・聚怪震暈1.4s]`, desc: '前方展開深淵重力場聚怪並震暈 1.4 秒。' },
          starlight_breaker: { rangeType: 'ranged', cd: `CD: 7.0秒 (滅世重粒子砲・${penTagK})`, power: `+${40 + tierScale} ATK [320px超寬光束・${penTagK}]`, desc: '發射 320px 超寬幅貫穿重粒子光束橫掃全場。' },
          sonic_chord: { rangeType: 'ranged', cd: `CD: 6.0秒 (三方向穿透音刃・${penTagK})`, power: `+${29 + rangedTierScale} ATK × 3方向音刃 [${penTagK}]`, desc: '刷弦震退周身並向前方 3 角度發射穿透音刃波。' },
          royal_decree: { rangeType: 'melee', cd: `CD: 6.5秒 (王權斷罪・${penTagK})`, power: `+${33 + tierScale}斬擊 + ${14 + tierScale}雷光 [暈1.1s]`, desc: '霸體突進斷罪重斬，並降下十字雷光震暈敵軍 1.1 秒。' }
        };
        const tm = traitMeta[trait] || traitMeta.charge;
        const s3 = { key: '3', rangeType: tm.rangeType, available: !isBase, name: kName, cd: tm.cd, power: tm.power, desc: tm.desc };

        // 4鍵 (I): 七大兵種專屬必殺奧義（每場 2.5D 戰鬥限施放 1 次，總彈數 2~3 發可跨場保留使用！）
        const artUltByFac = {
          sports: { name: '流星魔球全壘打', power: `+${52 + tier * 7} ATK [超高速貫穿巨球・破甲60%・ATK+20%]`, desc: '轟出超高速巨型貫穿魔球(破甲60%)，本戰 ATK+20%。' },
          shrine: { name: '百鬼破魔箭雨', power: `+${30 + tier * 5} ATK × 4道 [延遲落點破魔柱・破甲60%・ATK+20%]`, desc: '鎖定敵陣降下 4 道延遲破魔光柱(破甲60%)，本戰 ATK+20%。' },
          mech: { name: '超載雷暴軌道砲', power: `+${50 + tier * 7} ATK [X軸狹窄貫穿±32px・破甲60%・ATK+20%]`, desc: '沿 X 軸發射狹窄高能軌道砲(破甲60%，上下可閃)，本戰 ATK+20%。' },
          prefect: { name: '交響三連重砲陣', power: `+${38 + tier * 6} ATK × 3發 [145px飽和砲擊・破甲60%・ATK+20%]`, desc: '連射 3 發 145px 交響飽和重砲(破甲60%)，本戰 ATK+20%。' }
        }[uFac] || { name: '交響三連重砲陣', power: `+${38 + tier * 6} ATK × 3發 [145px飽和砲擊・破甲60%・ATK+20%]`, desc: '連射 3 發 145px 大範圍砲擊(破甲60%)，本戰 ATK+20%。' };

        const ccUltByFac = {
          sports: { name: '鐵壁霸體衝陣', power: `+${24 + tier * 4} ATK [衝撞130px・暈2.4s・本戰DEF+35%]`, desc: '霸體前衝 130px 撞飛並震暈 2.4 秒，本戰 DEF+35%。' },
          mech: { name: '重力力場裝甲展開', power: `+${22 + tier * 4} ATK [195px吸拉震暈2.4s・本戰DEF+35%]`, desc: '吸拉周圍 195px 敵軍並震暈 2.4 秒，本戰 DEF+35%。' },
          prefect: { name: '全場肅靜威壓領域', power: `+${21 + tier * 4} ATK [前方240px長距暈2.6s・本戰DEF+35%]`, desc: '前方長距 240px 威壓震暈 2.6 秒，本戰 DEF+35%。' },
          shrine: { name: '神域結界大定身', power: `+${22 + tier * 4} ATK [210px結界定身2.6s・本戰DEF+35%]`, desc: '周身 210px 櫻花結界定身 2.6 秒，本戰 DEF+35%。' }
        }[uFac] || { name: '鐵壁要塞覺醒', power: `+${22 + tier * 4} ATK [大範圍控場・本戰DEF+35%]`, desc: '大範圍震暈控場，且本戰 DEF+35%。' };

        const isAceRole = role === 'ace';
        const mUltPen = isAceRole ? 38 : 32;
        const mUltAtk = isAceRole ? 25 : 20;
        const mUltBase = (isAceRole ? 44 : 40) + tier * 6;
        const meleeUltByFac = {
          shrine: { name: '櫻吹雪居合三連閃', power: `+${Math.round(mUltBase * 0.45)} ATK × 3連斬 [破甲${mUltPen}%・ATK+${mUltAtk}%]`, desc: `高速突進三連拔刀斬(破甲${mUltPen}%)，本戰 ATK+${mUltAtk}%。` },
          mech: { name: '過載魔導雙重斬擊波', power: `+${Math.round(mUltBase * 0.72)}近斬 + ${Math.round(mUltBase * 0.55)}光波 [破甲${mUltPen}%・ATK+${mUltAtk}%]`, desc: `近身魔導重斬並追加貫穿能量波(破甲${mUltPen}%)，本戰 ATK+${mUltAtk}%。` },
          prefect: { name: '星耀圓舞雙段旋風斬', power: `+${Math.round(mUltBase * 0.58)} ATK × 2段 [周身170px・破甲${mUltPen}%・ATK+${mUltAtk}%]`, desc: `周身 360° 雙段圓舞旋風斬(破甲${mUltPen}%)，本戰 ATK+${mUltAtk}%。` },
          sports: { name: '超新星流星裂地重扣', power: `+${mUltBase} ATK [大範圍震飛・破甲${mUltPen}%・ATK+${mUltAtk}%]`, desc: `飛躍重扣大範圍震飛敵群(破甲${mUltPen}%)，本戰 ATK+${mUltAtk}%。` }
        }[uFac] || { name: '奧義・裂地大範圍斬擊', power: `+${mUltBase} ATK [破甲${mUltPen}%・ATK+${mUltAtk}%]`, desc: `大範圍破甲斬擊(破甲${mUltPen}%)，本戰 ATK+${mUltAtk}%。` };

        const ultMetaByRole = {
          cc: { rangeType: 'melee', ...ccUltByFac },
          artillery: { rangeType: 'ranged', ...artUltByFac },
          assassin: {
            rangeType: 'melee',
            name: '絕命影襲・破甲三連處決',
            power: `+${22 + tier * 3} ATK × 3段 [閃現處決・破甲60%・本戰ATK+20%]`,
            desc: '閃現鎖定敵將發動 3 段 60% 破甲處決斬，本戰 ATK+20%。'
          },
          ace: { rangeType: 'melee', ...meleeUltByFac },
          melee: { rangeType: 'melee', ...meleeUltByFac },
          ranged: {
            rangeType: 'ranged',
            name: uFac === 'shrine' ? '漫天靈符・五連追蹤彈幕' : '漫天星雨・五連貫穿飽和彈幕',
            power: `+${22 + tier * 4} ATK × 5軌 [${uFac === 'shrine' ? '追蹤彈幕' : '全屏貫穿'}・破甲28%・ATK+20%]`,
            desc: `5 角度${uFac === 'shrine' ? '自動追蹤靈符' : '貫穿飽和'}彈幕(破甲28%)，本戰 ATK+20%。`
          },
          scout: {
            rangeType: 'melee',
            name: '極限疾風・全場貫穿閃電突襲',
            power: `+${34 + tier * 5} ATK [突進220px・破甲28%・暈1.2s・本戰ATK+20%]`,
            desc: '貫穿突進 220px 震暈路徑敵軍(破甲28%)，本戰 ATK+20%。'
          },
          vehicle: {
            rangeType: 'melee',
            name: '旗艦全武裝展開・補給霸體轟擊',
            power: `+${42 + tier * 7} ATK [200px轟擊・破甲38%・友軍2.5s霸體加速]`,
            desc: '200px 轟擊震暈 1.5s，同時賦予周圍友軍 2.5s 補給霸體與加速，本戰 ATK/DEF+25%。'
          }
        };
        const spKeyForUlt = u.spriteKey || getUnitSpriteKey(u);
        const leaderUltMap = {
          magical_girl_ace: {
            rangeType: 'ranged',
            name: '星塵五連魔導星彈',
            power: `+${36 + tier * 4} ATK × 5連彈 [命中遞減・破甲35%・本戰ATK+20%]`,
            desc: '遠攻直發 5 枚星光魔導彈（命中任一發後後續傷害遞減），本戰 ATK+20%。'
          },
          judo_champion: {
            rangeType: 'melee',
            name: '無雙奧義・天崩過肩震地摔',
            power: `+${52 + tier * 6} ATK [2.0s霸體・大震地暈眩1.8s・破甲38%・ATK+25%]`,
            desc: '開啟 2.0 秒霸體衝鋒後施放天崩震地摔，大範圍擊飛並暈眩 1.8 秒，本戰 ATK+25%。'
          },
          koto_onmyoji: {
            rangeType: 'ranged',
            name: '百鬼封印・鎮魂大樂章',
            power: `+${26 + tier * 4}×5靈符 [遠距220px定身2.4s・破甲28%・ATK+20%]`,
            desc: '在敵陣中心張開 220px 鎮魂封印大結界定身 2.4 秒，並齊射 5 枚追蹤靈符。'
          },
          funnel_valkyrie: {
            rangeType: 'ranged',
            name: '全武裝浮游自律砲陣',
            power: `+${28 + tier * 4}×6光束 [本戰DEF+20%/ATK+20%・破甲32%]`,
            desc: '展開高能護盾提升 DEF/ATK+20%，6 枚浮游砲同時發射交錯貫穿雷射。'
          },
          press_assassin: {
            rangeType: 'melee',
            name: '頭條獨家・極速快門四連處決',
            power: `+${20 + tier * 3}×4連斬 [閃光瞬步・破甲60%・ATK+25%]`,
            desc: '瞬間閃現至敵軍身後引爆超強閃光，發動 4 段 60% 破甲高速騰空處決斬。'
          },
          empress_brawler: {
            rangeType: 'melee',
            name: '霸王蓄力天崩拳',
            power: `+${48 + tier * 6} ATK [蓄力1s・暈眩2.0s・破甲40%・本戰ATK+25%]`,
            desc: '霸體蓄力 1 秒後釋放天崩重拳，暈眩前方敵軍 2.0 秒，本戰 ATK+25%。'
          },
          shrine_fox_ace: {
            rangeType: 'ranged',
            name: '九尾紅蓮後閃狐火',
            power: `+${22 + tier * 3}×5狐火 [大後閃220px・破甲35%・本戰ATK+25%]`,
            desc: '護身震退並齊射 5 枚狐火後大幅向後閃退 220px，本戰 ATK+25%。'
          },
          student_president: {
            rangeType: 'melee',
            name: '王權雙重圓舞斬',
            power: `+${26 + tier * 4} ATK × 2連圓斬 [195px・破甲35%・本戰ATK+20%]`,
            desc: '連續揮出 2 段周身 195px 大範圍圓斬，本戰 ATK+20%。'
          }
        };
        const uMeta = (!u.isVehicle && leaderUltMap[spKeyForUlt]) || ultMetaByRole[u.isVehicle ? 'vehicle' : role] || ultMetaByRole.ace;
        const s4 = maxAmmo > 0
          ? {
              key: '4',
              rangeType: uMeta.rangeType,
              available: true,
              name: uMeta.name,
              cd: `每場限用 1 次 (總備彈 ${maxAmmo} 發・跨場保留)`,
              power: uMeta.power,
              desc: uMeta.desc
            }
          : {
              key: '4',
              rangeType: 'ranged',
              available: false,
              name: '必殺奧義 (T1基礎單位無必殺)',
              cd: '🔒 升階轉職 T2~T4 解鎖',
              power: '不可用 (0/0)',
              desc: 'T1 基礎單位無必殺技，轉職 T2 以上解鎖。'
            };

        return { s1, s2, s3, s4 };
      }

      function openUnitDetailModal(u, tile) {
        const modal = document.getElementById('unitDetailModal');
        const titleEl = document.getElementById('detailModalUnitName');
        const bodyEl = document.getElementById('unitDetailModalBody');
        if (!modal || !titleEl || !bodyEl) return;

        if (u) {
          const spKey = getUnitSpriteKey(u);
          const poses = SPRITE_DATA[spKey] || {};
          const nextPromo = getNextTierPromotionSpec(u);
          titleEl.textContent = `${u.name} (${u.club})`;

          const poseImgs = ['idle', 'attack', 'hurt', 'ko']
            .filter(k => poses[k])
            .map(k => `
              <div class="flex flex-col items-center bg-slate-900 border border-slate-800 rounded-lg p-1.5">
                <img src="${poses[k]}" alt="${k}" class="h-28 sm:h-32 object-contain drop-shadow-md" />
                <span class="text-[10px] font-mono text-slate-400 mt-1">${k.toUpperCase()}</span>
              </div>
            `).join('');

          const cargoSection = u.isVehicle
            ? `<div class="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/50 space-y-2">
                 <div class="flex items-center justify-between">
                   <span class="font-black text-cyan-300 text-xs sm:text-sm">🚌 車廂搭載成員詳細資訊 (${(u.cargo || []).length} / ${u.maxCargo} 員)</span>
                   <span class="text-[11px] font-mono text-emerald-300">💚 車廂後勤：每回合恢復 50% HP 並補滿彈藥</span>
                 </div>
                 ${(!u.cargo || u.cargo.length === 0)
                   ? '<div class="text-slate-400 text-xs py-2 text-center bg-slate-900/80 rounded-lg border border-slate-800">目前車廂空置，可讓步兵移動點擊此載具上車。</div>'
                   : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                       ${u.cargo.map((p, idx) => {
                         const pSpKey = getUnitSpriteKey(p);
                         const pThumb = (SPRITE_DATA[pSpKey] && SPRITE_DATA[pSpKey].idle) || '';
                         const hpPct = Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp)) * 100)));
                         const barCls = hpPct > 60 ? 'from-emerald-400 to-teal-500' : (hpPct > 30 ? 'from-amber-400 to-orange-500' : 'from-rose-500 to-red-600');
                         const locked = p.boardedTurn === HexWorld.turn;
                         return `<div class="p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/40 flex items-center gap-2.5">
                           ${pThumb ? `<img src="${pThumb}" alt="${p.name}" class="w-14 h-14 object-contain rounded-lg bg-slate-950 border border-slate-800 p-1 shrink-0" />` : ''}
                           <div class="flex-1 min-w-0 space-y-1">
                             <div class="flex items-center justify-between gap-1">
                               <span class="font-black text-xs text-white truncate">#${idx + 1} ${p.name}</span>
                               <span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold shrink-0">Lv.${p.level || 1}</span>
                             </div>
                             <div class="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-700 p-0.5">
                               <div class="h-full bg-gradient-to-r ${barCls} rounded-full" style="width:${hpPct}%"></div>
                             </div>
                             <div class="flex items-center justify-between text-[10px] font-mono">
                               <span class="text-emerald-300 font-bold">❤️ HP: ${p.hp}/${p.maxHp} (${hpPct}%)</span>
                               <span class="text-slate-300">ATK:${p.atk} DEF:${p.def}(+${p.bonusDef || 0})</span>
                             </div>
                             <div class="flex items-center justify-between text-[10px] font-mono text-cyan-200">
                               <span>👟移動:${p.moveRange}格｜必殺彈:${p.ammo || 0}/${p.maxAmmo || 0}${p.canArtillery ? `｜砲彈:${p.mapShells}/${p.maxMapShells}` : ''}</span>
                               <span class="${locked ? 'text-rose-400' : 'text-emerald-400'} font-bold">${locked ? '🔒本回剛上車' : '✅可卸載'}</span>
                             </div>
                             <div class="text-[10px] text-fuchsia-300 truncate">✨ 3技：${p.kSkillName || '專屬特技'}</div>
                           </div>
                         </div>`;
                       }).join('')}
                     </div>`
                 }
               </div>`
            : '';

          bodyEl.innerHTML = `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${poseImgs}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-900 p-2.5 rounded-xl border border-slate-800 font-mono">
              <div>❤️ 生命 HP: <strong class="text-emerald-300">${u.hp} / ${u.maxHp}</strong> <span class="text-slate-400">(+${u.bonusHp || 0})</span></div>
              <div>⚔️ 攻擊 ATK: <strong class="text-amber-300">${u.atk}</strong> <span class="text-slate-400">(+${u.bonusAtk || 0})</span></div>
              <div>🛡️ 防禦 DEF: <strong class="text-sky-300">${u.def}</strong> <span class="text-slate-400">(+${u.bonusDef || 0})</span></div>
              <div>👟 地圖移動: <strong class="text-white">${getUnitEffectiveMove(u)} / ${u.moveRange} 格</strong></div>
              <div>🏃 戰鬥跑速: <strong class="text-cyan-300">${u.battleSpeed || 4.2}</strong></div>
              <div>⭐ 等級經驗: <strong class="text-yellow-300">${u.level >= MAX_UNIT_LEVEL ? 'LV.MAX (滿級)' : `Lv.${u.level} (${u.exp}/${getExpRequiredForLevel(u.level)})`}</strong></div>
              <div>🎯 長程砲擊: <strong class="text-amber-200">${u.canArtillery ? `${u.artilleryRange[0]}~${u.artilleryRange[1]}格 (${u.mapShells}/${u.maxMapShells}發)` : '無'}</strong></div>
              <div>🏷️ 單位種類: <strong class="text-fuchsia-300">${({ scout: '斥候', melee: '近戰', ranged: '遠攻', cc: '控場坦', vehicle: '載具', ace: '王牌', assassin: '刺客', artillery: '砲兵' }[u.role] || u.role)}</strong></div>
            </div>
            <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="text-amber-300 font-black">📜 2.5D 戰鬥招式表 <span class="text-[10px] font-mono text-slate-400 font-normal ml-1">傷害=(ATK+威力-有效防)×0.65</span></span>
                <span class="font-mono text-[11px] flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/60 text-rose-200 font-bold">⚔️ 紅框＝近攻招式</span>
                  <span class="px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 text-cyan-200 font-bold">🏹 藍框＝遠攻招式</span>
                </span>
              </div>
              ${(() => {
                const mv = getUnitMovesetInfo(u);
                const st1 = getSkillRangeStyle(mv.s1.rangeType, mv.s1.available);
                const st2 = getSkillRangeStyle(mv.s2.rangeType, mv.s2.available);
                const st3 = getSkillRangeStyle(mv.s3.rangeType, mv.s3.available);
                const st4 = getSkillRangeStyle(mv.s4.rangeType, mv.s4.available);
                const cards = [
                  `<div class="p-2 rounded-lg border ${st1.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st1.titleCls} text-xs">[1鍵] ${mv.s1.name}</span><span class="px-1.5 py-0.2 rounded text-[10px] font-black border ${st1.badgeCls}">${st1.tag}</span></div><div class="text-[11px] text-amber-200 font-mono mt-0.5">${mv.s1.power}｜${mv.s1.cd}</div><div class="text-[11px] text-slate-200 mt-0.5">${mv.s1.desc}</div></div>`,
                  `<div class="p-2 rounded-lg border ${st2.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st2.titleCls} text-xs">[2鍵] ${mv.s2.name}</span><span class="px-1.5 py-0.2 rounded text-[10px] font-black border ${st2.badgeCls}">${st2.tag}</span></div><div class="text-[11px] text-amber-200 font-mono mt-0.5">${mv.s2.power}｜${mv.s2.cd}</div><div class="text-[11px] text-slate-200 mt-0.5">${mv.s2.desc}</div></div>`,
                  `<div class="p-2 rounded-lg border ${st3.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st3.titleCls} text-xs">[3鍵 特技] ${mv.s3.name}</span><span class="px-1.5 py-0.2 rounded text-[10px] font-black border ${st3.badgeCls}">${st3.tag}</span></div><div class="text-[11px] text-amber-200 font-mono mt-0.5">${mv.s3.power}｜${mv.s3.cd}</div><div class="text-[11px] text-slate-200 mt-0.5">${mv.s3.desc}</div></div>`,
                  `<div class="p-2 rounded-lg border ${st4.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st4.titleCls} text-xs">[4鍵 必殺] ${mv.s4.name}</span><span class="px-1.5 py-0.2 rounded text-[10px] font-black border ${st4.badgeCls}">${st4.ultTag}</span></div><div class="text-[11px] text-amber-200 font-mono mt-0.5">${mv.s4.power}｜${mv.s4.cd}</div><div class="text-[11px] text-slate-200 mt-0.5">${mv.s4.desc}</div></div>`
                ];
                return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">${cards.join('')}</div>`;
              })()}
            </div>
            ${cargoSection}
          `;
        } else if (tile) {
          titleEl.textContent = tile.name;
          const isBase = tile.type === 'ally_base' || tile.type === 'enemy_base';
          const hangarArr = tile.type === 'ally_base' ? HexWorld.hangar : HexWorld.enemyHangar;
          bodyEl.innerHTML = `
            <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div class="text-sm font-bold text-indigo-300">📍 座標：Hex (${tile.col}, ${tile.row}) | 所屬勢力：${getTileOwnerFactionBadge(tile).fullText}</div>
              <div class="text-emerald-300 font-mono">💰 每回合產出資金：+${tile.income} G</div>
              ${isBase ? `
                <div class="text-amber-300 font-mono">🏰 要塞城防生命值：HP ${tile.hp} / ${tile.maxHp} | 裝甲 DEF: ${tile.def} | 守城追蹤砲 ATK: ${tile.atk}</div>
                <div class="text-cyan-300 font-mono">🚀 基地營舍機庫待命/修理中守軍 (${hangarArr.length} / 7 員)：${hangarArr.map(h => h.name).join('、') || '無'}</div>
                <div class="text-slate-300 text-[11px] leading-relaxed">
                  💡 <strong>基地守城戰規則：</strong>當基地格上「沒有駐軍單位」時，敵軍可對基地發動攻城戰；接戰時基地本身僅發射<strong>追蹤砲</strong>（無近戰攻擊），且機庫內的待命/修理單位會<strong>強制出擊協防</strong>（守方優先上場 4 員 vs 攻方 3 員，擊倒後動態遞補）！基地 HP 歸 0 後方可由步兵發動「🚩 佔領」！
                </div>
              ` : ''}
            </div>
          `;
        }
        modal.classList.remove('hidden');
      }

      document.getElementById('btnCloseUnitDetailModal').addEventListener('click', () => {
        document.getElementById('unitDetailModal').classList.add('hidden');
      });

      function openHexCommandMenu(col, row) {
        const menu = document.getElementById('hexCommandMenuOverlay');
        const titleEl = document.getElementById('hexCmdMenuTitle');
        const subEl = document.getElementById('hexCmdMenuSub');
        const btnsEl = document.getElementById('hexCommandMenuButtons');
        if (!menu || !titleEl || !subEl || !btnsEl) return;

        const u = getUnitAt(col, row);
        const tile = getTileAt(col, row);
        if (!u && !tile) {
          hideHexCommandMenu();
          return;
        }

        HexWorld.commandMode = 'menu';
        btnsEl.innerHTML = '';

        const addMenuBtn = (label, cls, onClick, disabled = false) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `px-2 py-1.5 rounded-lg font-bold text-left truncate border transition-all ${
            disabled
              ? 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed'
              : cls
          }`;
          b.textContent = label;
          if (!disabled) b.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
          btnsEl.appendChild(b);
        };

        if (u && u.team === getActivePlayerTeam()) {
          titleEl.textContent = `${getUnitRoleMeta(u).icon} ${u.name}`;
          const eligibleCargoCount = (u.isVehicle && u.cargo) ? u.cargo.filter(p => p.boardedTurn !== HexWorld.turn).length : 0;
          subEl.textContent = `HP:${u.hp}/${u.maxHp} | ${u.justDeployed ? '剛出陣(可待機或悔棋回機庫)' : (eligibleCargoCount > 0 ? `可隨時點「📤卸載(${eligibleCargoCount}員)」(移動前/移動後/砲擊後皆可)` : (u.acted ? '已結束行動' : (u.moved ? '已移動(可攻擊/待機/悔棋)' : `可移動 ${getUnitEffectiveMove(u)}格`)))}`;

          const canMove = !u.moved && !u.acted;
          const canUndoMove = (!u.acted && u.moved && u.prevCol !== undefined && u.prevRow !== undefined) || !!u.justDeployed;
          const adjTargets = getAdjacentAttackTargets(u);
          const artTargets = getArtilleryTargets(u);
          const unloadTargets = getUnloadTargets(u);
          const canCapture = canUnitCaptureTile(u, tile);
          const activeBasePos = getActiveBasePos();
          const isExactlyOnAllyBase = (u.col === activeBasePos.col && u.row === activeBasePos.row);
          const isOnOrNearAllyBase = hexDistance(u, activeBasePos) <= 1;

          // 1. 移動
          addMenuBtn('👟 移動', 'bg-emerald-600/30 hover:bg-emerald-600/50 border-emerald-400 text-emerald-200', () => {
            setHexActionMode('move', `👟 【移動模式】請點擊綠色空地移動，或點青色載具上車(上車即結束行動)`);
          }, !canMove);

          // 2. 待機 (站在基地上時明確標示「待機(留基地外)」；剛出擊未待機的單位也可直接點待機確認落子！)
          const standbyLabel = isExactlyOnAllyBase ? '⏸️ 待機(留外面)' : '⏸️ 待機';
          addMenuBtn(standbyLabel, 'bg-slate-800 hover:bg-slate-700 border-slate-500 text-slate-200', () => {
            u.moved = true;
            u.acted = true;
            u.justDeployed = false;
          u.boardedThisTurn = false;
            u.prevCol = undefined;
            u.prevRow = undefined;
            hideHexCommandMenu();
            HexWorld.commandMode = null;
            Sfx.play('clink');
            addHexLog(`⏸️ ${u.name} 於 (${u.col},${u.row}) ${isExactlyOnAllyBase ? '留在基地外駐守待機' : '確認進入待機狀態'} (行動結束)。`, 'text-slate-300');
            updateHexUi();
          }, u.acted);

          // 2B. 若單位正站在我方主基地上：提供「🏠 進入基地」按鈕（若為載具載著單位，檢查總空間並於進入後自動分開收納！）
          if (isExactlyOnAllyBase) {
            const cargoLen = (u.isVehicle && u.cargo) ? u.cargo.length : 0;
            const totalEnterNeed = 1 + cargoLen;
            const hangarFullForGroup = (HexWorld.hangar.length + totalEnterNeed > HexWorld.maxHangar);
            const enterLabel = cargoLen > 0
              ? `🏠 進入基地並拆解乘客(需${totalEnterNeed}格)`
              : '🏠 進入基地';
            addMenuBtn(enterLabel, 'col-span-2 bg-teal-600/45 hover:bg-teal-500/60 border-teal-300 text-white', () => {
              executeEnterAllyBase(u);
            }, u.acted || hangarFullForGroup);
          }

          // 3. 攻擊 (鄰接敵軍或無駐軍敵方基地)
          addMenuBtn(`⚔️ 攻擊(${adjTargets.length})`, 'bg-rose-600/30 hover:bg-rose-600/50 border-rose-400 text-rose-200', () => {
            setHexActionMode('attack', `⚔️ 【攻擊模式】請點擊紅色高亮的相鄰敵軍或無駐軍敵方主基地進入 2.5D 戰鬥！`);
          }, u.acted || adjTargets.length === 0);

          // 4. 砲擊 (如有：嚴格規定移動後不可發動長程砲擊！)
          if (u.canArtillery) {
            const artBtnLabel = u.moved ? `🎯 砲擊(移動後禁射)` : `🎯 砲擊(${u.mapShells}/${u.maxMapShells})`;
            addMenuBtn(artBtnLabel, 'bg-amber-600/30 hover:bg-amber-600/50 border-amber-400 text-amber-200', () => {
              if (u.moved) {
                addHexLog(`⚠️ 【移動後禁止砲擊】${u.name} 本回合已經移動過，無法架設長程火砲！（若想改為原地砲擊，請先點「↩️ 悔棋退回原位」）`, 'text-rose-400 font-bold');
                Sfx.play('clink');
                return;
              }
              if (u.mapShells <= 0) {
                addHexLog(`⚠️ ${u.name} 砲彈已耗盡 (0/${u.maxMapShells})！請在基地/載具旁補給。`, 'text-rose-400');
                return;
              }
              setHexActionMode('artillery', `🎯 【原地長程砲擊模式】請點擊黃色高亮目標 (${u.artilleryRange[0]}~${u.artilleryRange[1]}格) 啟動機戰風雙視窗砲擊！`);
            }, u.moved || u.acted || artTargets.length === 0 || u.mapShells <= 0);

            if (u.mapShells < u.maxMapShells && canUnitResupplyShells(u)) {
              addMenuBtn('📦 補給砲彈', 'bg-teal-600/30 hover:bg-teal-600/50 border-teal-400 text-teal-200', () => {
                document.getElementById('btnResupplyShells').click();
                hideHexCommandMenu();
              }, u.acted);
            }
          }

          // 5. 卸載與車廂成員血條一覽 (可看清楚車內每位成員 HP 血條與攻防，並直接點選卸載)
          if (u.isVehicle && u.cargo && u.cargo.length > 0) {
            const cargoHeader = document.createElement('div');
            cargoHeader.className = 'col-span-2 p-1.5 rounded-lg bg-slate-950/95 border border-cyan-500/50 space-y-1';
            cargoHeader.innerHTML = `<div class="text-[10px] font-black text-cyan-300 flex items-center justify-between"><span>🚌 乘客 (${u.cargo.length}/${u.maxCargo})</span><span class="text-[9px] text-slate-400">可拖曳此視窗</span></div>` +
              `<div class="grid grid-cols-2 gap-1">` +
              u.cargo.map((p, pIdx) => {
                const isLocked = (p.boardedTurn === HexWorld.turn);
                return `<div class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[9px] flex items-center justify-between gap-1">
                  <span class="font-bold text-white truncate">#${pIdx + 1} ${p.name.replace(/^\[[^\]]+\]\s*/, '')}</span>
                  <span class="font-mono ${isLocked ? 'text-rose-400' : 'text-emerald-300'} shrink-0">${isLocked ? '🔒' : `${p.hp}`}</span>
                </div>`;
              }).join('') + `</div>`;
            btnsEl.appendChild(cargoHeader);

            u.cargo.forEach((p, pIdx) => {
              const isLocked = (p.boardedTurn === HexWorld.turn);
              const canThisUnload = !isLocked && unloadTargets.length > 0;
              const shortPName = p.personalName ? `[${p.code}]${p.personalName}` : p.name;
              const btnText = isLocked
                ? `🔒 剛上車:${shortPName}`
                : `📤 卸載#${pIdx + 1}:${shortPName}`;
              addMenuBtn(btnText, 'bg-cyan-600/35 hover:bg-cyan-500/55 border-cyan-400 text-cyan-100', () => {
                HexWorld.unloadingPassengerUid = p.uid;
                setHexActionMode('unload', `📤 【指定卸載：${p.name}】請點擊周圍青色目標格卸載（點主基地可選進機庫或留外面；卸載後載具仍可繼續移動/行動）！`);
              }, !canThisUnload);
            });
          }

          // 6. 佔領 (如有：據點或 HP 歸 0 的敵方主基地)
          if (canCapture) {
            addMenuBtn('🚩 佔領', 'bg-emerald-500/40 hover:bg-emerald-500/60 border-emerald-300 text-white', () => {
              executeUnitCapture(u);
              hideHexCommandMenu();
            }, false);
          }

          // 7. 撤退
          addMenuBtn('💸 撤退', 'bg-rose-950/60 hover:bg-rose-900/70 border-rose-500/50 text-rose-300', () => {
            document.getElementById('btnDismissUnit').click();
            hideHexCommandMenu();
          }, false);

          // 8. 詳細
          addMenuBtn('🔍 詳細', 'bg-fuchsia-600/30 hover:bg-fuchsia-600/50 border-fuchsia-400 text-fuchsia-200', () => {
            hideHexCommandMenu();
            openUnitDetailModal(u, tile);
          }, false);

          // 9. 基地指揮所 (如有：位於或相鄰我方主基地)
          if (isOnOrNearAllyBase) {
            addMenuBtn('🏫 指揮所', 'bg-indigo-600/40 hover:bg-indigo-600/60 border-indigo-400 text-indigo-200', () => {
              hideHexCommandMenu();
              openInBoardBaseModal();
            }, false);
          }

          // 10. 【問題9＆問題6修正】悔棋鍵永遠放在選單最後一個位置！支援一般移動悔棋與基地出擊悔棋回機庫！
          if (canUndoMove) {
            const undoLabel = u.justDeployed ? '↩️ 悔棋回機庫' : '↩️ 悔棋退回原位';
            addMenuBtn(undoLabel, 'col-span-2 bg-amber-600/45 hover:bg-amber-500/65 border-amber-300 text-amber-100 font-black', () => {
              undoUnitMove(u);
            }, false);
          }
        } else if (u && u.team !== getActivePlayerTeam()) {
          titleEl.textContent = `👾 ${u.name}`;
          subEl.textContent = `敵軍 HP:${u.hp}/${u.maxHp} | ATK:${u.atk} DEF:${u.def}`;
          addMenuBtn('🔍 詳細檔案', 'col-span-2 bg-fuchsia-600/30 hover:bg-fuchsia-600/50 border-fuchsia-400 text-fuchsia-200', () => {
            hideHexCommandMenu();
            openUnitDetailModal(u, tile);
          }, false);
        } else if (tile) {
          titleEl.textContent = tile.name;
          subEl.textContent = tile.hp > 0 ? `城防 HP:${tile.hp}/${tile.maxHp} | DEF:${tile.def}` : `座標 (${tile.col},${tile.row}) | 產出 +${tile.income}G`;
          if (tile.type === (isLocalPvp2PTurn() ? 'enemy_base' : 'ally_base')) {
            addMenuBtn('🏫 基地指揮所', 'col-span-2 bg-indigo-600 hover:bg-indigo-500 border-indigo-300 text-white', () => {
              hideHexCommandMenu();
              openInBoardBaseModal();
            }, false);
          }
          addMenuBtn('🔍 地形詳細', 'col-span-2 bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200', () => {
            hideHexCommandMenu();
            openUnitDetailModal(null, tile);
          }, false);
        }

        // 計算浮動選單座標（支援 3 階段縮放與平移後的螢幕位置，確保不超出畫布邊界）
        const pt = hexToPixel(col, row);
        const scr = HexCamera.worldToScreen(pt.x, pt.y);
        const rect = hexCanvas.getBoundingClientRect();
        const cssX = (scr.cx / HEX_W) * rect.width;
        const cssY = (scr.cy / HEX_H) * rect.height;
        const leftPx = Math.max(10, Math.min(rect.width - 275, cssX + 28 * HexCamera.scale));
        const topPx = Math.max(10, Math.min(rect.height - 260, cssY - 45));
        menu.style.left = `${leftPx}px`;
        menu.style.top = `${topPx}px`;
        menu.classList.remove('hidden');
      }

      // 【V2.4 新增】當載具將乘客卸載至我方主基地 (1,5) 時，彈出選單讓玩家選擇「直接進入基地機庫」或「留在基地外格上」
      function openUnloadBaseChoiceMenu(veh, passenger, baseCol, baseRow) {
        const menu = document.getElementById('hexCommandMenuOverlay');
        const titleEl = document.getElementById('hexCmdMenuTitle');
        const subEl = document.getElementById('hexCmdMenuSub');
        const btnsEl = document.getElementById('hexCommandMenuButtons');
        if (!menu || !titleEl || !subEl || !btnsEl) return;

        const occOnBase = getUnitAt(baseCol, baseRow);
        const activeHangarUnload = getActiveTeamHangar();
        const canEnterHangar = activeHangarUnload.length < HexWorld.maxHangar;
        const canStayOutside = !occOnBase;

        HexWorld.commandMode = 'menu';
        titleEl.textContent = `📤 卸載【${passenger.name}】至主基地`;
        subEl.textContent = `請選擇卸載至主基地 (${baseCol},${baseRow}) 後的安置方式（載具不會結束行動）：`;
        btnsEl.innerHTML = '';

        const addChoiceBtn = (label, cls, onClick, disabled = false) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `col-span-2 px-3 py-2 rounded-lg font-bold text-left border transition-all ${
            disabled ? 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed' : cls
          }`;
          b.textContent = label;
          if (!disabled) b.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
          btnsEl.appendChild(b);
        };

        addChoiceBtn(
          `🏠 直接進入基地機庫 (${activeHangarUnload.length}/${HexWorld.maxHangar}，每回+50%HP並回滿彈藥)`,
          'bg-teal-600/45 hover:bg-teal-500/65 border-teal-300 text-white',
          () => {
            const cIdx = veh.cargo.findIndex(p => p.uid === passenger.uid);
            if (cIdx >= 0) veh.cargo.splice(cIdx, 1);
            passenger.col = baseCol;
            passenger.row = baseRow;
            passenger.moved = true;
            passenger.acted = true;
            passenger.enteredBaseTurn = HexWorld.turn;
            passenger.boardedTurn = undefined;
            if (passenger.canArtillery && passenger.maxMapShells) passenger.mapShells = passenger.maxMapShells;
            if (passenger.maxAmmo) passenger.ammo = passenger.maxAmmo;
            activeHangarUnload.push(passenger);
            if (veh.moved) { veh.prevCol = undefined; veh.prevRow = undefined; }
            HexWorld.unloadingPassengerUid = null;
            hideHexCommandMenu();
            setHexActionMode(null);
            Sfx.play('shoot_light');
            addHexLog(`🏠📤 【卸載進基地機庫】${veh.name} 將 ${passenger.name} 直接卸載進入主基地機庫 (${activeHangarUnload.length}/${HexWorld.maxHangar})！載具本身仍可繼續行動！`, 'text-teal-300 font-bold');
            updateHexUi();
            renderBaseModalContent();
            openHexCommandMenu(veh.col, veh.row);
          },
          !canEnterHangar
        );

        addChoiceBtn(
          canStayOutside ? `⛳ 卸載於主基地格上 (${baseCol},${baseRow}) 駐守待機` : `🔒 主基地格上已有駐軍 (${occOnBase ? occOnBase.name : ''}) 無法留外`,
          'bg-cyan-600/35 hover:bg-cyan-500/55 border-cyan-300 text-cyan-100',
          () => {
            const cIdx = veh.cargo.findIndex(p => p.uid === passenger.uid);
            if (cIdx >= 0) veh.cargo.splice(cIdx, 1);
            passenger.col = baseCol;
            passenger.row = baseRow;
            passenger.moved = true;
            passenger.acted = true;
            passenger.boardedTurn = undefined;
            HexWorld.units.push(passenger);
            if (veh.moved) { veh.prevCol = undefined; veh.prevRow = undefined; }
            HexWorld.unloadingPassengerUid = null;
            hideHexCommandMenu();
            setHexActionMode(null);
            Sfx.play('clink');
            addHexLog(`📤 【卸載於主基地外】${veh.name} 將 ${passenger.name} 卸載至主基地格 (${baseCol},${baseRow}) 駐守待機！載具本身仍可繼續行動！`, 'text-cyan-300 font-bold');
            updateHexUi();
            openHexCommandMenu(veh.col, veh.row);
          },
          !canStayOutside
        );

        addChoiceBtn(
          '↩️ 取消卸載返回載具選單',
          'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300',
          () => {
            HexWorld.unloadingPassengerUid = null;
            hideHexCommandMenu();
            setHexActionMode(null);
            openHexCommandMenu(veh.col, veh.row);
          },
          false
        );

        const pt = hexToPixel(baseCol, baseRow);
        const scr = HexCamera.worldToScreen(pt.x, pt.y);
        const rect = hexCanvas.getBoundingClientRect();
        const cssX = (scr.cx / HEX_W) * rect.width;
        const cssY = (scr.cy / HEX_H) * rect.height;
        menu.classList.remove('hidden');
        const menuW = menu.offsetWidth || 280;
        const menuH = menu.offsetHeight || 260;
        const leftPx = Math.max(8, Math.min(Math.max(8, rect.width - menuW - 8), cssX + 28 * HexCamera.scale));
        const topPx = Math.max(8, Math.min(Math.max(8, rect.height - menuH - 8), cssY - 45));
        menu.style.left = `${leftPx}px`;
        menu.style.top = `${topPx}px`;
      }


      function isLocalPvp2PTurn() {
        return HexWorld.gameMode === 'local_pvp' && HexWorld.activeTeam === 'enemy';
      }
      function getActivePlayerTeam() {
        return isLocalPvp2PTurn() ? 'enemy' : 'ally';
      }
      function getActiveBasePos() {
        return isLocalPvp2PTurn() ? ENEMY_BASE_POS : ALLY_BASE_POS;
      }
      function getActiveOpponentTeam() {
        return isLocalPvp2PTurn() ? 'ally' : 'enemy';
      }
      function getActiveTeamGold() {
        return isLocalPvp2PTurn() ? (HexWorld.enemyGold || 0) : HexWorld.gold;
      }
      function addActiveTeamGold(delta) {
        if (isLocalPvp2PTurn()) HexWorld.enemyGold = (HexWorld.enemyGold || 0) + delta;
        else HexWorld.gold += delta;
      }
      function getActiveTeamTech() {
        return isLocalPvp2PTurn() ? (HexWorld.enemyTechTier || 1) : HexWorld.techTier;
      }
      function setActiveTeamTech(v) {
        if (isLocalPvp2PTurn()) HexWorld.enemyTechTier = v;
        else HexWorld.techTier = v;
      }
      function getActiveTeamFaction() {
        return isLocalPvp2PTurn() ? HexWorld.enemyFaction : HexWorld.faction;
      }
      function getActiveTeamHangar() {
        if (isLocalPvp2PTurn()) {
          HexWorld.enemyHangar = HexWorld.enemyHangar || [];
          return HexWorld.enemyHangar;
        }
        return HexWorld.hangar;
      }
      function getActiveTeamBuildQueue() {
        if (isLocalPvp2PTurn()) {
          HexWorld.enemyBuildQueue = HexWorld.enemyBuildQueue || [];
          return HexWorld.enemyBuildQueue;
        }
        return HexWorld.buildQueue;
      }
      function getTotalActivePop() {
        const t = getActivePlayerTeam();
        const mapCount = HexWorld.units.filter(u => u.team === t).length;
        const hCount = getActiveTeamHangar().length;
        const qCount = getActiveTeamBuildQueue().length;
        let cargoCount = 0;
        HexWorld.units.forEach(u => {
          if (u.team === t && u.isVehicle && u.cargo) cargoCount += u.cargo.length;
        });
        return mapCount + hCount + qCount + cargoCount;
      }

      function getUnfinishedActingAllyUnit() {
        return HexWorld.units.find(u => u.team === getActivePlayerTeam() && !u.acted && (u.moved || u.justDeployed)) || null;
      }

      function isMandatoryEnemyEngagementActive() {
        return !!(HexWorld.pendingEngagement && HexWorld.pendingEngagement.initiatorTeam === 'enemy');
      }

      function selectHex(col, row, showMenu = true, forceAllow = false) {
        // 規則1：若正處於敵軍主動接戰突襲中，嚴禁點擊其他格子跳過或洗掉接戰狀態！
        if (!forceAllow && isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('🚨 【敵軍突襲強制接戰】敵方已發起近距離接戰，請先點擊下方「🛡️ 立即迎擊進入 2.5D 防衛戰」，不可無視或跳過！', 'text-rose-400 font-bold');
          renderEngagementPreview(HexWorld.pendingEngagement, true);
          return;
        }

        // 規則2：若場上有我方單位「已移動/剛出陣但尚未待機或完成行動」，在確認待機(或攻擊/佔領/悔棋)前不得切換點擊其他單位或格子！
        const actingUnit = getUnfinishedActingAllyUnit();
        if (!forceAllow && actingUnit && (col !== actingUnit.col || row !== actingUnit.row)) {
          Sfx.play('clink');
          addHexLog(`⚠️ 【行動未完成鎖定】${actingUnit.name} 已移動但尚未結束行動！請先完成「⏸️ 待機 / ⚔️ 攻擊 / 🚩 佔領」或「↩️ 悔棋退回原位」，待機前不可點擊其他單位！`, 'text-amber-300 font-bold');
          HexWorld.selectedCol = actingUnit.col;
          HexWorld.selectedRow = actingUnit.row;
          HexWorld.selectedUnit = actingUnit;
          setHexActionMode(null);
          updateHexUi();
          openHexCommandMenu(actingUnit.col, actingUnit.row);
          return;
        }

        HexWorld.selectedCol = col;
        HexWorld.selectedRow = row;
        const unit = getUnitAt(col, row);
        HexWorld.selectedUnit = unit || null;
        if (!isMandatoryEnemyEngagementActive()) {
          HexWorld.pendingEngagement = null;
          const previewCard = document.getElementById('engagementPreviewCard');
          if (previewCard) previewCard.classList.add('hidden');
        }
        setHexActionMode(null);
        updateHexUi();
        if (showMenu) {
          const tile = getTileAt(col, row);
          if (unit || (tile && (tile.type === 'ally_base' || tile.type === 'enemy_base' || tile.type === 'sub_base' || tile.type === 'facility'))) {
            openHexCommandMenu(col, row);
          } else {
            hideHexCommandMenu();
          }
        } else {
          hideHexCommandMenu();
        }
      }

      // =====================================================================
      // 【V11.2 核心】鄰接 7 格混戰捲入 vs 據點/基地守城戰（野戰 4v4；設施/副基地/主基地守城 守4攻3；智慧先發排序）
      // =====================================================================
      function getEngagementSlotCaps(plan) {
        if (!plan) return { allyCap: 4, enemyCap: 4, isFortified: false, label: '野戰 4 vs 4' };
        const defTile = plan.baseTile || (plan.defender ? getTileAt(plan.defender.col, plan.defender.row) : null);
        const isFortified = !!(
          plan.isBaseSiege ||
          (defTile && (defTile.type === 'facility' || defTile.type === 'sub_base' || defTile.type === 'ally_base' || defTile.type === 'enemy_base'))
        );
        if (!isFortified) {
          return { allyCap: 4, enemyCap: 4, isFortified: false, label: '野戰 4 vs 4' };
        }
        const isAllyDefender = plan.initiatorTeam === 'enemy';
        return {
          allyCap: isAllyDefender ? 4 : 3,
          enemyCap: isAllyDefender ? 3 : 4,
          isFortified: true,
          label: plan.isBaseSiege ? '主基地守城 守4 vs 攻3' : '據點防衛 守4 vs 攻3'
        };
      }

      function sortEngagementRoster(list, primaryUid) {
        return list.sort((a, b) => {
          if (a.isBaseFortress && !b.isBaseFortress) return -1;
          if (!a.isBaseFortress && b.isBaseFortress) return 1;
          if (primaryUid != null) {
            if (a.uid === primaryUid && b.uid !== primaryUid) return -1;
            if (b.uid === primaryUid && a.uid !== primaryUid) return 1;
          }
          // 脆皮運兵載具排後方（讓戰鬥單位優先上場，載具進預備隊保命）
          const aVeh = a.isVehicle ? 1 : 0;
          const bVeh = b.isVehicle ? 1 : 0;
          if (aVeh !== bVeh) return aVeh - bVeh;
          // 重傷殘血單位（<=35% HP）排在健康戰力之後
          const aLow = (a.hp / Math.max(1, a.maxHp)) <= 0.35 ? 1 : 0;
          const bLow = (b.hp / Math.max(1, b.maxHp)) <= 0.35 ? 1 : 0;
          if (aLow !== bLow) return aLow - bLow;
          // 高階、高等、高血量優先
          const tierDiff = (b.tier || 1) - (a.tier || 1);
          if (tierDiff !== 0) return tierDiff;
          const lvDiff = (b.level || 1) - (a.level || 1);
          if (lvDiff !== 0) return lvDiff;
          return (b.hp || 0) - (a.hp || 0);
        });
      }

      function buildSevenHexEngagement(attacker, defender, virtualAttackerPos = null) {
        const center = { col: defender.col, row: defender.row };
        const zoneHexes = [center, ...getNeighbors(center.col, center.row)];

        const inZone = (u) => {
          const uCol = (virtualAttackerPos && u.uid === attacker.uid) ? virtualAttackerPos.col : u.col;
          const uRow = (virtualAttackerPos && u.uid === attacker.uid) ? virtualAttackerPos.row : u.row;
          return zoneHexes.some(h => h.col === uCol && h.row === uRow);
        };
        const allies = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0 && inZone(u));
        const enemies = HexWorld.units.filter(u => u.team === 'enemy' && u.hp > 0 && inZone(u));

        const allyPrimaryUid = attacker.team === 'ally' ? attacker.uid : defender.uid;
        const enemyPrimaryUid = attacker.team === 'enemy' ? attacker.uid : defender.uid;
        sortEngagementRoster(allies, allyPrimaryUid);
        sortEngagementRoster(enemies, enemyPrimaryUid);

        // 注意：基地絕不捲入一般單位戰鬥！
        return {
          isBaseSiege: false,
          initiatorTeam: attacker.team,
          attacker,
          defender,
          baseTile: null,
          zoneHexes,
          allies,
          enemies
        };
      }

      function buildBaseSiegeEngagement(attacker, baseTile) {
        const center = { col: baseTile.col, row: baseTile.row };
        const zoneHexes = [center, ...getNeighbors(center.col, center.row)];
        const inZone = (u) => zoneHexes.some(h => h.col === u.col && h.row === u.row);

        const isEnemyBase = baseTile.type === 'enemy_base';
        const enemyFacKey = HexWorld.enemyFaction || 'prefect';
        const enemyFacName = (FACTIONS[enemyFacKey] && FACTIONS[enemyFacKey].name) ? FACTIONS[enemyFacKey].name : '敵方學園聯盟';
        const allyFacName = (FACTIONS[HexWorld.faction] && FACTIONS[HexWorld.faction].name) ? FACTIONS[HexWorld.faction].name : '我方學園聯盟';
        const baseFortressUnit = {
          uid: isEnemyBase ? -902 : -901,
          isBaseFortress: true,
          baseTileRef: baseTile,
          factionKey: isEnemyBase ? enemyFacKey : HexWorld.faction,
          tier: 4,
          code: 'BASE',
          name: isEnemyBase ? `🏰 ${enemyFacName}主基地 (追蹤砲守城)` : `🏫 ${allyFacName}主基地 (追蹤砲守城)`,
          club: isEnemyBase ? enemyFacName : allyFacName,
          role: 'artillery',
          team: isEnemyBase ? 'enemy' : 'ally',
          col: baseTile.col,
          row: baseTile.row,
          hp: baseTile.hp,
          maxHp: baseTile.maxHp,
          atk: baseTile.atk,
          def: baseTile.def,
          ammo: 0,
          maxAmmo: 0,
          isVehicle: true,
          isGiantTank: true
        };

        // 基地內所有已生成/修理待命中的機庫單位「強制出擊」協防！
        const hangarList = isEnemyBase ? HexWorld.enemyHangar : HexWorld.hangar;
        const forcedSortieUnits = hangarList.map(hu => {
          hu.isForcedSortieFromHangar = true;
          return hu;
        });

        let allies = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0 && inZone(u));
        let enemies = HexWorld.units.filter(u => u.team === 'enemy' && u.hp > 0 && inZone(u));

        if (isEnemyBase) {
          sortEngagementRoster(allies, attacker.uid);
          const defPool = [...forcedSortieUnits, ...enemies];
          sortEngagementRoster(defPool, null);
          enemies = [baseFortressUnit, ...defPool];
        } else {
          sortEngagementRoster(enemies, attacker.uid);
          const defPool = [...forcedSortieUnits, ...allies];
          sortEngagementRoster(defPool, null);
          allies = [baseFortressUnit, ...defPool];
        }

        return {
          isBaseSiege: true,
          initiatorTeam: attacker.team,
          attacker,
          defender: baseFortressUnit,
          baseTile,
          forcedSortieCount: forcedSortieUnits.length,
          zoneHexes,
          allies,
          enemies
        };
      }

      function destroyHexUnitWithCargoCheck(victim, sourceLabel) {
        if (victim && victim.isHero && victim.team === 'ally') {
          syncHeroProgressToCampaign(victim);
          if (HexWorld.heroCampaign && HexWorld.heroCampaign.heroes && HexWorld.heroCampaign.heroes[victim.heroId]) {
            HexWorld.heroCampaign.heroes[victim.heroId].survivedLastStage = false;
          }
          addHexLog(`👑💫 【英雄負傷退場・等級保留】${victim.name} 於本關力竭退場！其當前等級 (Lv.${victim.level}) 與累積成長 (HP+${victim.bonusHp || 0}/ATK+${victim.bonusAtk || 0}/DEF+${victim.bonusDef || 0}) 已完整保留，將於下一關滿血重返戰線！`, 'text-amber-300 font-bold');
        }
        HexWorld.units = HexWorld.units.filter(u => u.uid !== victim.uid);
        HexWorld.hangar = HexWorld.hangar.filter(u => u.uid !== victim.uid);
        HexWorld.enemyHangar = HexWorld.enemyHangar.filter(u => u.uid !== victim.uid);
        if (victim.isVehicle && victim.cargo && victim.cargo.length > 0) {
          const passengerNames = victim.cargo.map(p => p.name).join('、');
          addHexLog(
            `💥 【載具致命殉爆】${victim.name} 被 ${sourceLabel} 擊毀爆炸！車內搭載的 ${victim.cargo.length} 名部員（${passengerNames}）全數陪葬除名！`,
            'text-rose-400 font-bold'
          );
          victim.cargo = [];
        } else if (!victim.isBaseFortress) {
          addHexLog(`💫 ${victim.name} 被 ${sourceLabel} 擊破除名！`, 'text-fuchsia-400');
        }
        // 若在故事/戰役中將場上與後備敵軍全數殲滅，亦直接判定獲勝！
        if (victim.team === 'enemy' && !HexWorld.victoryAchieved) {
          const remEnemies = HexWorld.units.filter(u => u.team === 'enemy' && u.hp > 0).length;
          const remHangar = (HexWorld.enemyHangar || []).length + ((HexWorld.stageEnemyReinforcements || []).length);
          if (remEnemies === 0 && remHangar === 0) {
            HexWorld.victoryAchieved = true;
            const heroMvp = HexWorld.units.find(u => u.team === 'ally' && u.isHero) || HexWorld.units.find(u => u.team === 'ally') || { name: '1P 藍方主力部隊', level: 5 };
            const enemyBase = getTileAt(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row) || { name: '敵軍全軍覆沒' };
            addHexLog(`🏆 【敵軍全數殲滅】敵方全軍覆沒，1P 藍方贏得本關戰役勝利！`, 'text-amber-300 font-bold');
            setTimeout(() => showVictoryScreenModal(heroMvp, enemyBase), 300);
          }
        } else if (victim.team === 'ally' && !HexWorld.victoryAchieved) {
          const remAllies = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0).length;
          const remAllyHangar = (HexWorld.hangar || []).length;
          if (remAllies === 0 && remAllyHangar === 0) {
            if (HexWorld.gameMode === 'local_pvp') {
              HexWorld.victoryAchieved = true;
              const p2Mvp = HexWorld.units.find(u => u.team === 'enemy') || { name: '2P 紅方主力部隊', level: 5 };
              const allyBase = getTileAt(ALLY_BASE_POS.col, ALLY_BASE_POS.row) || { type: 'ally_base', name: '1P 藍方全軍覆沒' };
              addHexLog(`🏆 【藍方全數殲滅】1P 藍方全軍覆沒，2P 紅方贏得戰役勝利！`, 'text-rose-300 font-bold');
              setTimeout(() => showVictoryScreenModal(p2Mvp, allyBase), 300);
            } else {
              setTimeout(() => showDefeatScreenModal('我方出戰部隊與基地機庫守軍已全數陣亡！'), 350);
            }
          }
        }
      }

      // =====================================================================
      // 【V2.3 新增】取消移動回原位 (Undo Move) 與 進入基地機庫收納 (Enter Base)
      // =====================================================================
      function undoUnitMove(u) {
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          addHexLog('⚔️ 【2.5D 戰鬥進行中】已鎖定悔棋，請先完成戰鬥結算！', 'text-amber-300 font-bold');
          return;
        }
        if (!u || (u.acted && !u.justDeployed)) return;
        // 情況 A：剛從基地機庫出擊 (justDeployed) → 悔棋直接退回基地機庫待命！
        if (u.justDeployed) {
          if (u.isVehicle && Array.isArray(u.cargo) && u.cargo.length > 0) {
            Sfx.play('clink');
            addHexLog(`⚠️ 【載具已有乘客】${u.name} 車內載有 ${u.cargo.length} 名單位，不可悔棋退回機庫！`, 'text-rose-400 font-bold');
            return;
          }
          const activeHangar = getActiveTeamHangar();
          if (activeHangar.length >= HexWorld.maxHangar) {
            addHexLog(`⚠️ 基地機庫已滿 (${activeHangar.length}/${HexWorld.maxHangar})，無法悔棋退回機庫！`, 'text-rose-400');
            return;
          }
          HexWorld.units = HexWorld.units.filter(item => item.uid !== u.uid);
          u.moved = false;
          u.acted = false;
          u.justDeployed = false;
          u.boardedThisTurn = false;
          u.prevCol = undefined;
          u.prevRow = undefined;
          activeHangar.push(u);
          hideHexCommandMenu();
          setHexActionMode(null);
          HexWorld.selectedUnit = null;
          Sfx.play('clink');
          addHexLog(`↩️ 【出擊悔棋】${u.name} 已撤銷出擊，退回主基地機庫 (${activeHangar.length}/${HexWorld.maxHangar}) 待命！`, 'text-amber-300 font-bold');
          updateHexUi();
          renderBaseModalContent();
          return;
        }
        // 情況 B：一般棋盤移動悔棋 → 退回原座標 (prevCol, prevRow)
        if (!u.moved || u.prevCol === undefined || u.prevRow === undefined) return;
        const occupied = getUnitAt(u.prevCol, u.prevRow);
        if (occupied && occupied.uid !== u.uid) {
          addHexLog(`⚠️ 原座標 (${u.prevCol},${u.prevRow}) 已被其他單位佔用，無法取消移動！`, 'text-rose-400');
          return;
        }
        const fromCol = u.col, fromRow = u.row;
        u.col = u.prevCol;
        u.row = u.prevRow;
        u.moved = false;
        u.prevCol = undefined;
        u.prevRow = undefined;
        setHexActionMode(null);
        Sfx.play('clink');
        addHexLog(`↩️ 【悔棋退回原位】${u.name} 已從 (${fromCol},${fromRow}) 退回原座標 (${u.col},${u.row})，恢復未移動狀態！`, 'text-amber-300 font-bold');
        selectHex(u.col, u.row, true);
      }

      document.getElementById('btnUndoMoveTop').addEventListener('click', () => {
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          addHexLog('⚔️ 【2.5D 戰鬥進行中】已鎖定悔棋，請先完成戰鬥結算！', 'text-amber-300 font-bold');
          return;
        }
        if (HexWorld.selectedUnit) undoUnitMove(HexWorld.selectedUnit);
      });

      function executeEnterAllyBase(u) {
        const activeTeam = getActivePlayerTeam();
        const activeBase = getActiveBasePos();
        const activeHangar = getActiveTeamHangar();
        if (!u || u.team !== activeTeam || u.col !== activeBase.col || u.row !== activeBase.row) return;
        if (u.acted) {
          addHexLog(`⚠️ ${u.name} 本回合已結束行動，無法進入基地！`, 'text-rose-400');
          return;
        }
        const cargoList = (u.isVehicle && Array.isArray(u.cargo)) ? u.cargo : [];
        const totalUnitsEntering = 1 + cargoList.length;
        if (activeHangar.length + totalUnitsEntering > HexWorld.maxHangar) {
          if (cargoList.length > 0) {
            addHexLog(`⚠️ 【機庫容量不足】載具 ${u.name} 載有 ${cargoList.length} 名乘客，進入基地拆解共需 ${totalUnitsEntering} 格機庫空間（目前機庫 ${activeHangar.length}/${HexWorld.maxHangar}），超過上限無法進入！`, 'text-rose-400 font-bold');
          } else {
            addHexLog(`⚠️ 基地機庫已滿 (${activeHangar.length}/${HexWorld.maxHangar})，請先派駐機庫單位出擊或點擊「⏸️ 待機(留外面)」留在基地外！`, 'text-rose-400 font-bold');
          }
          Sfx.play('clink');
          return;
        }
        HexWorld.units = HexWorld.units.filter(item => item.uid !== u.uid);
        u.moved = true;
        u.acted = true;
        u.enteredBaseTurn = HexWorld.turn;
        u.justDeployed = false;
        u.prevCol = undefined;
        u.prevRow = undefined;
        if (u.canArtillery && u.maxMapShells) {
          u.mapShells = u.maxMapShells;
        }
        if (u.maxAmmo) {
          u.ammo = u.maxAmmo;
        }

        let separatedNames = [];
        if (cargoList.length > 0) {
          cargoList.forEach(p => {
            p.col = activeBase.col;
            p.row = activeBase.row;
            p.moved = true;
            p.acted = true;
            p.enteredBaseTurn = HexWorld.turn;
            p.boardedTurn = undefined;
            if (p.canArtillery && p.maxMapShells) p.mapShells = p.maxMapShells;
            if (p.maxAmmo) p.ammo = p.maxAmmo;
            separatedNames.push(p.name);
            activeHangar.push(p);
          });
          u.cargo = [];
        }

        activeHangar.push(u);
        hideHexCommandMenu();
        setHexActionMode(null);
        HexWorld.selectedUnit = null;
        Sfx.play('shoot_light');
        if (separatedNames.length > 0) {
          addHexLog(`🏠🚌 【載具進基地自動拆解】${u.name} 與車內乘客（${separatedNames.join('、')}）已於主基地機庫內分開收納 (${activeHangar.length}/${HexWorld.maxHangar})！每回合將恢復 50% HP 並回滿彈藥！`, 'text-teal-300 font-bold');
        } else {
          addHexLog(`🏠 【進入基地機庫】${u.name} 已進入主基地機庫 (${activeHangar.length}/${HexWorld.maxHangar}) 收納整備（每回合回 50% HP 與全滿彈藥）！`, 'text-teal-300 font-bold');
        }
        updateHexUi();
        renderBaseModalContent();
      }

      document.getElementById('btnEnterBase').addEventListener('click', () => {
        if (HexWorld.selectedUnit) executeEnterAllyBase(HexWorld.selectedUnit);
      });

      // ESC 鍵快捷取消當前移動/出擊/卸載/砲擊目標模式
      window.addEventListener('keydown', (e) => {
        if (activeLayer === 'hex') {
          const step = 42 / HexCamera.scale;
          if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { HexCamera.camX -= step; HexCamera.clamp(); }
          if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { HexCamera.camX += step; HexCamera.clamp(); }
          if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') { HexCamera.camY -= step; HexCamera.clamp(); }
          if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') { HexCamera.camY += step; HexCamera.clamp(); }
        }
        if (e.key === 'Escape') {
          const drawer = document.getElementById('topSystemDrawer');
          if (drawer && !drawer.classList.contains('hidden')) {
            drawer.classList.add('hidden');
            return;
          }
          const closableModals = [
            ['encDetailModal', () => document.getElementById('encDetailModal')?.classList.add('hidden')],
            ['unitDetailModal', () => document.getElementById('unitDetailModal')?.classList.add('hidden')],
            ['modalControlSettings', () => document.getElementById('modalControlSettings')?.classList.add('hidden')],
            ['modalSaveManager', () => document.getElementById('modalSaveManager')?.classList.add('hidden')],
            ['modalEncyclopedia', () => document.getElementById('btnCloseEncyclopedia')?.click()],
            ['inBoardBaseModal', () => typeof closeInBoardBaseModal === 'function' && closeInBoardBaseModal()],
            ['storyIntroModal', () => document.getElementById('btnCloseStoryIntro')?.click()]
          ];
          for (const [mid, closeFn] of closableModals) {
            const m = document.getElementById(mid);
            if (m && !m.classList.contains('hidden')) {
              closeFn();
              return;
            }
          }
        }
        if (e.key === 'Escape' && activeLayer === 'hex') {
          const blockingModals = ['defeatScreenModal', 'victoryScreenModal', 'startMenuModal'];
          if (blockingModals.some(mid => { const m = document.getElementById(mid); return m && !m.classList.contains('hidden'); })) return;
          if (HexWorld.deployingUnitIdx >= 0) {
            document.getElementById('btnCancelDeploy').click();
          } else if (HexWorld.commandMode && HexWorld.commandMode !== 'menu') {
            document.getElementById('btnCancelHexActionMode').click();
          } else if (HexWorld.selectedUnit && HexWorld.selectedUnit.moved && !HexWorld.selectedUnit.acted && HexWorld.selectedUnit.prevCol !== undefined) {
            undoUnitMove(HexWorld.selectedUnit);
          } else {
            hideHexCommandMenu();
          }
        }
      });

      // =====================================================================
      // 【V2.3 核心】機戰風 (Super Robot Wars Style) 雙視窗長程砲擊命中率公式與獨立動畫演出
      // - 命中率差異化：
      //   * 要塞主基地 (Base Fortress)：零迴避 (基礎 98% 命中)
      //   * 魔導載具 (Vehicle)：體型龐大低迴避 (+22% 命中補正，基礎約 94%~96% 命中)
      //   * 控場重裝 (CC)：中低迴避 (+6% 命中補正)
      //   * 機動斥候 (Scout)：高速高迴避 (-12% 命中補正)
      //   * 櫻花林/據點掩體：-20% 命中補正 (但對大型載具/基地僅 -10%)
      // =====================================================================
      function computeArtilleryHitInfo(attacker, defenderUnit, targetTile) {
        const factionHitBonus = attacker.team === 'ally' ? (FACTIONS[HexWorld.faction].artilleryHitBonus || 0) : 0.04;
        if (!defenderUnit && targetTile && (targetTile.type === 'enemy_base' || targetTile.type === 'ally_base')) {
          return {
            hitChance: 0.98,
            evadeLabel: '🏰 要塞建築 (極低迴避 +26%)',
            inCover: false,
            coverDmgMult: 1.0,
            formulaText: '基礎72% + 要塞建築補正26% = 98%'
          };
        }
        const defTile = getTileAt(defenderUnit.col, defenderUnit.row);
        const terrainPct = getTileTerrainDefPct(defTile);
        const inCover = terrainPct > 0;
        let targetEvadeMod = 0;
        let evadeLabel = '👧 標準步兵迴避 (+0%)';
        if (defenderUnit.isBaseFortress) {
          targetEvadeMod = 0.26;
          evadeLabel = '🏰 要塞主基地 (零迴避 +26%)';
        } else if (defenderUnit.isVehicle || defenderUnit.role === 'vehicle') {
          targetEvadeMod = 0.22;
          evadeLabel = '🚌 大型載具 (低迴避 +22%)';
        } else if (defenderUnit.role === 'cc') {
          targetEvadeMod = 0.08;
          evadeLabel = '🛡️ 重裝坦克 (低迴避 +8%)';
        } else if (defenderUnit.role === 'assassin') {
          targetEvadeMod = -0.32;
          evadeLabel = '🗡️ 破甲刺客 (超絕迴避 -32%)';
        } else if (defenderUnit.role === 'scout') {
          targetEvadeMod = -0.36;
          evadeLabel = '⚡ 極速斥候 (超絕迴避 -36%)';
        } else if ((defenderUnit.battleSpeed || 4.2) >= 4.8) {
          targetEvadeMod = -0.08;
          evadeLabel = '💨 高機動身法 (迴避 -8%)';
        }

        const coverPenalty = inCover ? ((defenderUnit.isVehicle || defenderUnit.isBaseFortress) ? 0.08 : 0.20) : 0;
        const coverDmgMult = inCover ? 0.75 : 1.0;
        const rawChance = 0.64 + factionHitBonus + targetEvadeMod - coverPenalty;
        const hitChance = Math.max(0.12, Math.min(0.98, rawChance));
        const pct = Math.round(hitChance * 100);
        const fPct = Math.round((0.64 + factionHitBonus) * 100);
        const modSign = targetEvadeMod >= 0 ? `+${Math.round(targetEvadeMod * 100)}%` : `${Math.round(targetEvadeMod * 100)}%`;
        const covStr = inCover ? ` - 掩體${Math.round(coverPenalty * 100)}%` : '';
        return {
          hitChance,
          evadeLabel,
          inCover,
          coverDmgMult,
          formulaText: `基準${fPct}% ${modSign}(目標體型)${covStr} = 命中率 ${pct}%`
        };
      }

      let srwDuelTimers = [];
      let srwActiveOnComplete = null;
      let srwAutoClose = false; // 預設演出完畢後停留檢視戰果，不瞬間消失！
      function clearSrwDuelTimers() {
        srwDuelTimers.forEach(t => clearTimeout(t));
        srwDuelTimers = [];
        if (srwActiveOnComplete) {
          const cb = srwActiveOnComplete;
          srwActiveOnComplete = null;
          cb();
        }
      }

      const btnToggleSrwAuto = document.getElementById('btnToggleSrwAutoClose');
      if (btnToggleSrwAuto) {
        btnToggleSrwAuto.addEventListener('click', () => {
          srwAutoClose = !srwAutoClose;
          btnToggleSrwAuto.textContent = srwAutoClose ? '⏱️ 演出完畢: 自動關閉(4.5秒)' : '⏸️ 演出完畢: 停留檢視戰果';
          btnToggleSrwAuto.className = srwAutoClose
            ? 'px-2.5 py-1 rounded-lg bg-amber-600/35 hover:bg-amber-600/55 text-xs font-bold text-amber-200 border border-amber-400'
            : 'px-2.5 py-1 rounded-lg bg-indigo-600/35 hover:bg-indigo-600/55 text-xs font-bold text-indigo-200 border border-indigo-400';
        });
      }

      document.getElementById('btnSkipSrwArtillery').addEventListener('click', () => {
        clearSrwDuelTimers();
        document.getElementById('srwArtilleryOverlay').classList.add('hidden');
        updateHexUi();
      });

      function playSrwArtilleryDuel(opts) {
        clearSrwDuelTimers();
        const overlay = document.getElementById('srwArtilleryOverlay');
        if (!overlay) {
          if (opts.onComplete) opts.onComplete();
          return;
        }

        const {
          attacker,
          defenderUnit,
          targetTile,
          hitInfo,
          isHit,
          dmg,
          hpBefore,
          hpAfter,
          maxHp,
          counterInfo,
          onComplete
        } = opts;

        const atkKey = getUnitSpriteKey(attacker);
        const atkSprites = SPRITE_DATA[atkKey] || {};
        const atkIdleUri = atkSprites.idle || '';
        const atkFireUri = atkSprites.attack || atkSprites.idle || '';

        const isBaseTarget = !defenderUnit && targetTile;
        const defName = isBaseTarget ? targetTile.name : defenderUnit.name;
        const defDef = isBaseTarget ? targetTile.def : defenderUnit.def;
        const defKey = isBaseTarget ? null : getUnitSpriteKey(defenderUnit);
        const defSprites = (defKey && SPRITE_DATA[defKey]) ? SPRITE_DATA[defKey] : {};
        const defIdleUri = defSprites.idle || '';
        const defHurtUri = (hpAfter <= 0 ? defSprites.ko : defSprites.hurt) || defSprites.idle || '';

        document.getElementById('srwDuelTitle').textContent = `${attacker.name} ➔ ${defName}`;
        document.getElementById('srwHitRateFormulaBadge').textContent = `🎯 ${hitInfo.formulaText}`;
        document.getElementById('srwAttackerTeamTag').textContent = attacker.team === 'ally' ? '🔵 ALLY ARTILLERY' : '🔴 ENEMY ARTILLERY';
        document.getElementById('srwAttackerName').textContent = attacker.name;
        document.getElementById('srwAttackerHitPct').textContent = `${Math.round(hitInfo.hitChance * 100)}%`;

        const atkImgEl = document.getElementById('srwAttackerImg');
        atkImgEl.src = atkIdleUri;
        atkImgEl.style.transform = 'scale(1) translateX(0)';
        document.getElementById('srwMuzzleBeam').classList.add('hidden');
        document.getElementById('srwAttackerFlash').className = 'absolute inset-0 bg-amber-400/0 transition-all duration-150 pointer-events-none rounded-lg';

        document.getElementById('srwAttackerHpText').textContent = `${attacker.hp} / ${attacker.maxHp}`;
        document.getElementById('srwAttackerWeaponTag').textContent = `ATK: ${attacker.atk} | 剩餘砲彈: ${attacker.mapShells !== undefined ? `${attacker.mapShells}/${attacker.maxMapShells}` : '∞'}`;
        document.getElementById('srwAttackerHpBar').style.width = `${Math.max(0, Math.min(100, (attacker.hp / attacker.maxHp) * 100))}%`;

        document.getElementById('srwDefenderTeamTag').textContent = (isBaseTarget ? targetTile.owner : defenderUnit.team) === 'ally' ? '🔵 ALLY TARGET' : '🔴 ENEMY TARGET';
        document.getElementById('srwDefenderName').textContent = defName;
        document.getElementById('srwDefenderEvadeTag').textContent = hitInfo.evadeLabel;

        const defImgEl = document.getElementById('srwDefenderImg');
        const defBaseIcon = document.getElementById('srwDefenderBaseIcon');
        if (isBaseTarget) {
          defImgEl.classList.add('hidden');
          defBaseIcon.classList.remove('hidden');
          defBaseIcon.textContent = targetTile.type === 'ally_base' ? '🏫' : '🏰';
        } else {
          defBaseIcon.classList.add('hidden');
          defImgEl.classList.remove('hidden');
          defImgEl.src = defIdleUri;
          defImgEl.style.transform = 'scaleX(-1) translateX(0)';
        }

        document.getElementById('srwDefenderFlash').className = 'absolute inset-0 bg-rose-500/0 transition-all duration-150 pointer-events-none rounded-lg';
        document.getElementById('srwImpactBurst').classList.add('hidden');
        const cBurst = document.getElementById('srwCounterBurst');
        if (cBurst) cBurst.classList.add('hidden');
        document.getElementById('srwDefenderHpText').textContent = `${hpBefore} / ${maxHp}`;
        const tPct = isBaseTarget ? 40 : Math.round(getTileTerrainDefPct(getTileAt(defenderUnit.col, defenderUnit.row)) * 100);
        document.getElementById('srwDefenderArmorTag').textContent = `DEF: ${defDef}${tPct > 0 ? ` (+地形${tPct}%➔${Math.round(defDef*(1+tPct/100))})` : ' (平地+0%)'}`;
        document.getElementById('srwDefenderHpBar').style.width = `${Math.max(0, Math.min(100, (hpBefore / maxHp) * 100))}%`;

        const diagEl = document.getElementById('srwBattleDialogue');
        diagEl.textContent = `🎙️ 【${attacker.name}】：「目標 ${defName} 鎖定！命中率 ${Math.round(hitInfo.hitChance * 100)}%，全彈發射！！」`;

        overlay.classList.remove('hidden');

        // Step 1 (750ms): 左視窗切換為 Attack 射擊姿勢 + 砲口閃光 (放慢節奏讓玩家看清楚瞄準與開火)
        srwDuelTimers.push(setTimeout(() => {
          Sfx.play('artillery');
          if (atkFireUri) atkImgEl.src = atkFireUri;
          atkImgEl.style.transform = 'scale(1.08) translateX(10px)';
          document.getElementById('srwMuzzleBeam').classList.remove('hidden');
          document.getElementById('srwAttackerFlash').className = 'absolute inset-0 bg-amber-400/25 transition-all duration-300 pointer-events-none rounded-lg';
          diagEl.textContent = `🚀 【${attacker.name}】魔導重砲發射！砲彈正飛向【${defName}】...`;
        }, 750));

        // Step 2 (1900ms): 右視窗中彈扣血或閃避演出
        srwDuelTimers.push(setTimeout(() => {
          document.getElementById('srwMuzzleBeam').classList.add('hidden');
          document.getElementById('srwAttackerFlash').className = 'absolute inset-0 bg-amber-400/0 transition-all duration-300 pointer-events-none rounded-lg';
          const burstEl = document.getElementById('srwImpactBurst');
          const floatEl = document.getElementById('srwDamageFloatText');
          burstEl.classList.remove('hidden');

          if (isHit) {
            Sfx.play('burst');
            if (!isBaseTarget && defHurtUri) {
              defImgEl.src = defHurtUri;
              defImgEl.style.transform = 'scaleX(-1) translateX(-14px) rotate(-6deg)';
            }
            document.getElementById('srwDefenderFlash').className = 'absolute inset-0 bg-rose-500/40 transition-all duration-300 pointer-events-none rounded-lg';
            floatEl.textContent = `💥 -${dmg} HP!${hpAfter <= 0 ? ' (擊破!)' : ''}`;
            floatEl.className = 'px-3 py-1.5 rounded-xl bg-slate-950/95 border-2 border-amber-300 text-xl sm:text-2xl font-black text-amber-300 arcade-shadow animate-bounce';
            document.getElementById('srwDefenderHpText').textContent = `${hpAfter} / ${maxHp}`;
            document.getElementById('srwDefenderHpBar').style.width = `${Math.max(0, Math.min(100, (hpAfter / maxHp) * 100))}%`;
            diagEl.textContent = hpAfter <= 0
              ? `💥 直擊命中！造成 ${dmg} 點重創，【${defName}】被徹底擊破！！（請點右上角「確認戰果 ✓」繼續）`
              : `💥 砲擊直擊！【${defName}】受到 ${dmg} 點傷害 (剩餘 HP: ${hpAfter}/${maxHp})！（${counterInfo ? '準備迎接反擊...' : '請點右上角「確認戰果 ✓」繼續'}）`;
          } else {
            Sfx.play('clink');
            if (!isBaseTarget) {
              defImgEl.style.transform = 'scaleX(-1) translateX(22px)';
            }
            floatEl.textContent = `💨 MISS! 迴避成功!`;
            floatEl.className = 'px-3 py-1.5 rounded-xl bg-slate-950/95 border-2 border-cyan-300 text-lg sm:text-xl font-black text-cyan-300 arcade-shadow';
            diagEl.textContent = `💨 【${defName}】驚險閃過了長程砲擊！(未造成傷害) ${counterInfo ? '準備迎接反擊...' : '（請點右上角「確認戰果 ✓」繼續）'}`;
          }
        }, 1900));

        // Step 3 (3300ms): 若有反擊砲火，演出反擊扣血
        const totalDuration = counterInfo ? 5000 : 3800;
        if (counterInfo) {
          srwDuelTimers.push(setTimeout(() => {
            Sfx.play('artillery');
            if (defSprites.attack && !isBaseTarget) {
              defImgEl.src = defSprites.attack;
              defImgEl.style.transform = 'scaleX(-1) translateX(-10px) scale(1.06)';
            }
            const cBurstEl = document.getElementById('srwCounterBurst');
            const cTextEl = document.getElementById('srwCounterFloatText');
            const cHit = counterInfo.isHit !== false && counterInfo.dmg > 0;
            const cPctStr = counterInfo.hitPct !== undefined ? ` (${counterInfo.hitPct}%)` : '';
            if (cBurstEl && cTextEl) {
              cBurstEl.classList.remove('hidden');
              cTextEl.textContent = cHit
                ? `🔥 反擊 -${counterInfo.dmg} HP!${counterInfo.atkHpAfter <= 0 ? ' (擊破!)' : ''}`
                : `💨 反擊 MISS!`;
            }
            if (cHit) {
              diagEl.textContent = `🔥 【${counterInfo.label}${cPctStr}】${defName} 開火反擊命中！對 ${attacker.name} 造成 -${counterInfo.dmg} HP (剩餘 ${counterInfo.atkHpAfter}/${attacker.maxHp})！`;
              document.getElementById('srwAttackerFlash').className = 'absolute inset-0 bg-rose-500/40 transition-all duration-300 pointer-events-none rounded-lg';
              if (atkSprites.hurt) {
                atkImgEl.src = atkSprites.hurt;
                atkImgEl.style.transform = 'translateX(-12px) rotate(-5deg)';
              }
            } else {
              Sfx.play('clink');
              diagEl.textContent = `💨 【${counterInfo.label}落空${cPctStr}】${attacker.name} 驚險閃過了 ${defName} 的反擊砲火！`;
              atkImgEl.style.transform = 'translateX(-18px)';
            }
            document.getElementById('srwAttackerHpText').textContent = `${counterInfo.atkHpAfter} / ${attacker.maxHp}`;
            document.getElementById('srwAttackerHpBar').style.width = `${Math.max(0, Math.min(100, (counterInfo.atkHpAfter / attacker.maxHp) * 100))}%`;
          }, 3100));
        }

        srwActiveOnComplete = onComplete || null;
        // Step 4: 若開啟自動關閉才自動收起，否則保留在畫面上讓玩家從容看清楚傷害與公式！
        srwDuelTimers.push(setTimeout(() => {
          if (srwAutoClose) {
            overlay.classList.add('hidden');
            if (srwActiveOnComplete) {
              const cb = srwActiveOnComplete;
              srwActiveOnComplete = null;
              cb();
            }
          }
          updateHexUi();
        }, totalDuration));
      }

      function executeMapArtillery(attacker, defenderUnit, targetTile, afterDuelCallback = null) {
        if (attacker.team === getActivePlayerTeam() && attacker.mapShells !== undefined && attacker.mapShells <= 0) {
          addHexLog(`⚠️ 【地圖砲彈耗盡】${attacker.name} 的長程砲彈已打空 (0/${attacker.maxMapShells})！請移至主基地或載具相鄰格補給！`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        if (attacker.mapShells !== undefined && attacker.mapShells > 0) {
          attacker.mapShells -= 1;
        }
        attacker.acted = true;
        attacker.moved = true;
        attacker.prevCol = undefined;
        attacker.prevRow = undefined;
        setHexActionMode(null);
        hideHexCommandMenu();

        const targetCol = defenderUnit ? defenderUnit.col : targetTile.col;
        const targetRow = defenderUnit ? defenderUnit.row : targetTile.row;
        const p1 = hexToPixel(attacker.col, attacker.row);
        const p2 = hexToPixel(targetCol, targetRow);
        HexWorld.artilleryShells.push({
          x1: p1.x, y1: p1.y,
          x2: p2.x, y2: p2.y,
          progress: 0,
          color: '#fbbf24'
        });

        const hitInfo = computeArtilleryHitInfo(attacker, defenderUnit, targetTile);
        const isHit = Math.random() <= hitInfo.hitChance;
        // 【V2.4 微調】調降長程砲擊獲得的經驗值（命中 +18 EXP，未命中 +6 EXP），避免砲兵遠距刷經驗過快
        gainUnitExp(attacker, isHit ? 18 : 6);
        const shellInfo = attacker.mapShells !== undefined ? `[剩餘砲彈:${attacker.mapShells}/${attacker.maxMapShells}]` : '';

        // 情況 A：轟擊敵方或我方要塞主基地（砲兵專屬55%高破甲與攻城加成，大克制基地！）
        if (!defenderUnit && targetTile && (targetTile.type === 'enemy_base' || targetTile.type === 'ally_base')) {
          const hpBefore = targetTile.hp;
          const isPureArt = attacker.role === 'artillery';
          const effBaseDef = isPureArt ? Math.round(targetTile.def * 0.45) : targetTile.def;
          const siegePower = isPureArt ? Math.round(attacker.atk * 2.2 + 28) : Math.round(attacker.atk * 1.75 + 16);
          const dmg = isHit ? Math.max(12, siegePower - effBaseDef) : 0;
          targetTile.hp = Math.max(0, targetTile.hp - dmg);
          const hpAfter = targetTile.hp;
          addHexLog(`💥 攻城砲擊！【${targetTile.name}】(${hitInfo.formulaText}) 受到 ${dmg} 點結構傷害 (基地HP: ${hpAfter}/${targetTile.maxHp})`, 'text-amber-300');
          HexWorld.floatEffects.push({ x: p2.x, y: p2.y - 20, text: `🏰 -${dmg}`, color: '#fbbf24', life: 110 });

          if (targetTile.hp <= 0) {
            addHexLog(`🔥 【${targetTile.name}】城防 HP 歸 0！現在可派步兵上前點擊「🚩 佔領」奪取基地！`, 'text-emerald-300 font-bold');
          }

          let counterInfo = null;
          const dist = hexDistance(attacker, targetTile);
          if (targetTile.hp > 0 && dist <= 2) {
            const cHitInfo = computeArtilleryHitInfo({ team: targetTile.owner || 'enemy' }, attacker, null);
            const cHitChance = Math.max(0.12, Math.min(0.95, cHitInfo.hitChance - 0.06));
            const cIsHit = Math.random() <= cHitChance;
            const cPct = Math.round(cHitChance * 100);
            const baseCounterDmg = cIsHit ? Math.max(8, Math.round((targetTile.atk + 10 - attacker.def) * (cHitInfo.coverDmgMult || 1.0))) : 0;
            attacker.hp = Math.max(0, attacker.hp - baseCounterDmg);
            VerifyState.mark('v5_otg');
            counterInfo = { label: '基地追蹤砲反擊', isHit: cIsHit, hitPct: cPct, dmg: baseCounterDmg, atkHpAfter: attacker.hp };
            if (cIsHit) {
              HexWorld.floatEffects.push({ x: p1.x, y: p1.y - 36, text: `🔥反擊 -${baseCounterDmg}`, color: '#fb7185', life: 130 });
              addHexLog(`🔥 【基地追蹤砲反擊命中 (${cPct}%)】${targetTile.name} 自動開火轟擊 ${attacker.name} (-${baseCounterDmg} HP)！`, 'text-rose-400 font-bold');
            } else {
              HexWorld.floatEffects.push({ x: p1.x, y: p1.y - 36, text: `💨反擊MISS!`, color: '#94a3b8', life: 120 });
              addHexLog(`💨 【基地追蹤砲反擊落空 (${cPct}%)】${attacker.name} 靈巧閃過了 ${targetTile.name} 的反擊砲火！`, 'text-slate-400');
            }
          }

          playSrwArtilleryDuel({
            attacker,
            defenderUnit: null,
            targetTile,
            hitInfo,
            isHit,
            dmg,
            hpBefore,
            hpAfter,
            maxHp: targetTile.maxHp,
            counterInfo,
            onComplete: () => {
              if (attacker.hp <= 0) {
                destroyHexUnitWithCargoCheck(attacker, '主基地追蹤砲');
              } else if (attacker.team === getActivePlayerTeam() && attacker.isVehicle && attacker.cargo && attacker.cargo.some(p => p.boardedTurn !== HexWorld.turn)) {
                addHexLog(`💡 【砲擊後可繼續卸載】${attacker.name} 砲擊完畢！車內載有可卸載步兵，可直接點擊「📤 卸載」投送兵力！`, 'text-cyan-300 font-bold');
                selectHex(attacker.col, attacker.row, true);
              }
              updateHexUi();
              if (typeof afterDuelCallback === 'function') afterDuelCallback();
            }
          });
          updateHexUi();
          return;
        }

        if (!defenderUnit) return;

        // 情況 B：轟擊一般敵軍或載具單位（僅砲兵擁有55%專屬高破甲，載具砲擊為0%破甲！）
        const hpBefore = defenderUnit.hp;
        let dmg = 0;
        const defTile = getTileAt(defenderUnit.col, defenderUnit.row);
        const defTerrainPct = getTileTerrainDefPct(defTile);
        const boostedDef = Math.round(defenderUnit.def * (1 + defTerrainPct));
        const isPureArt = attacker.role === 'artillery';
        const effDef = isPureArt ? Math.round(boostedDef * 0.45) : boostedDef;
        if (isHit) {
          const artPower = isPureArt ? Math.round(attacker.atk * 2.3 + 24) : Math.round(attacker.atk * 1.85 + 18);
          const rawDmg = Math.max(isPureArt ? 22 : 12, artPower - effDef);
          dmg = Math.max(isPureArt ? 18 : 10, Math.round(rawDmg * (1 - defTerrainPct * 0.25)));
          defenderUnit.hp = Math.max(0, defenderUnit.hp - dmg);
          const coverNote = hitInfo.inCover ? ` (🌸掩體減傷25%)` : '';
          addHexLog(`💥 長程砲擊命中 (${Math.round(hitInfo.hitChance * 100)}%)！${attacker.name}${shellInfo} 轟擊 ${defenderUnit.name} 造成 ${dmg} 傷害${coverNote} (剩餘HP: ${defenderUnit.hp})`, 'text-amber-300');
          HexWorld.floatEffects.push({ x: p2.x, y: p2.y - 20, text: `💥 -${dmg}${hitInfo.inCover ? '(掩體)' : ''}`, color: '#fbbf24', life: 110 });
          if (defenderUnit.hp <= 0) {
            gainUnitExp(attacker, 65);
            addHexLog(`🎯⭐ 【砲擊擊破獎勵】${attacker.name} 遠程擊破 ${defenderUnit.name}，額外獲得 +65 EXP！`, 'text-emerald-300 font-bold');
          }
        } else {
          const coverMissNote = hitInfo.inCover ? ' (🌸受地形掩體干擾)' : '';
          addHexLog(`💨 長程砲擊落空 (命中率 ${Math.round(hitInfo.hitChance * 100)}%)！${attacker.name}${shellInfo} 對 ${defenderUnit.name} 的轟擊被閃避${coverMissNote}！`, 'text-slate-400');
          HexWorld.floatEffects.push({ x: p2.x, y: p2.y - 20, text: `💨 MISS!`, color: '#94a3b8', life: 110 });
        }
        const hpAfter = defenderUnit.hp;

        let counterInfo = null;
        if (hpAfter > 0) {
          const dist = hexDistance(attacker, defenderUnit);
          const onBaseTile = getTileAt(defenderUnit.col, defenderUnit.row);
          const baseCanAssist = onBaseTile && ((onBaseTile.type === 'enemy_base' && defenderUnit.team === 'enemy') || (onBaseTile.type === 'ally_base' && defenderUnit.team === 'ally')) && dist <= 2;

          if (
            (defenderUnit.canArtillery && dist >= defenderUnit.artilleryRange[0] && dist <= defenderUnit.artilleryRange[1]) ||
            baseCanAssist
          ) {
            const cHitInfo = computeArtilleryHitInfo(defenderUnit, attacker, null);
            const cHitChance = Math.max(0.12, Math.min(0.95, cHitInfo.hitChance - 0.08));
            const cIsHit = Math.random() <= cHitChance;
            const cPct = Math.round(cHitChance * 100);
            const counterAtk = baseCanAssist ? Math.max(defenderUnit.atk, onBaseTile.atk) : defenderUnit.atk;
            const rawCounterDmg = Math.max(6, (counterAtk + 14) - attacker.def);
            const counterDmg = cIsHit ? Math.max(5, Math.round(rawCounterDmg * (cHitInfo.coverDmgMult || 1.0))) : 0;
            attacker.hp = Math.max(0, attacker.hp - counterDmg);
            if (baseCanAssist) VerifyState.mark('v5_otg');
            counterInfo = {
              label: baseCanAssist ? '要塞基地協防反擊' : '砲兵反擊',
              isHit: cIsHit,
              hitPct: cPct,
              dmg: counterDmg,
              atkHpAfter: attacker.hp
            };
            if (cIsHit) {
              HexWorld.floatEffects.push({ x: p1.x, y: p1.y - 36, text: `🔥反擊 -${counterDmg}`, color: '#fb7185', life: 130 });
              addHexLog(
                `🔥 【${counterInfo.label}命中 (${cPct}%)】${defenderUnit.name} 回敬一砲！對 ${attacker.name} 造成 ${counterDmg} 傷害！`,
                'text-rose-400 font-bold'
              );
            } else {
              HexWorld.floatEffects.push({ x: p1.x, y: p1.y - 36, text: `💨反擊MISS!`, color: '#94a3b8', life: 120 });
              addHexLog(
                `💨 【${counterInfo.label}落空 (${cPct}%)】${attacker.name} 閃避了 ${defenderUnit.name} 的反擊砲火！`,
                'text-slate-400'
              );
            }
          }
        }

        playSrwArtilleryDuel({
          attacker,
          defenderUnit,
          targetTile: null,
          hitInfo,
          isHit,
          dmg,
          hpBefore,
          hpAfter,
          maxHp: defenderUnit.maxHp,
          counterInfo,
          onComplete: () => {
            if (defenderUnit.hp <= 0) {
              destroyHexUnitWithCargoCheck(defenderUnit, attacker.name);
            }
            if (attacker.hp <= 0) {
              destroyHexUnitWithCargoCheck(attacker, `${defenderUnit.name}反擊砲火`);
            } else if (attacker.team === getActivePlayerTeam() && attacker.isVehicle && attacker.cargo && attacker.cargo.some(p => p.boardedTurn !== HexWorld.turn)) {
              addHexLog(`💡 【砲擊後可繼續卸載】${attacker.name} 砲擊完畢！車內載有可卸載步兵，可直接點擊「📤 卸載」投送兵力！`, 'text-cyan-300 font-bold');
              selectHex(attacker.col, attacker.row, true);
            }
            updateHexUi();
            if (typeof afterDuelCallback === 'function') afterDuelCallback();
          }
        });

        updateHexUi();
      }

      // =====================================================================
      // 棋盤內「🏫 基地指揮所、生產佇列(上限3)與機庫(上限7)出陣」邏輯
      // =====================================================================
      function openInBoardBaseModal() {
        const actingInBase = typeof getUnfinishedActingAllyUnit === 'function' ? getUnfinishedActingAllyUnit() : null;
        if (actingInBase) {
          Sfx.play('clink');
          addHexLog(`⚠️ 【行動未完成鎖定】${actingInBase.name} 尚未按下「⏸️ 待機」！請先完成待機或悔棋，再開啟基地指揮所！`, 'text-amber-300 font-bold');
          selectHex(actingInBase.col, actingInBase.row, true, true);
          return;
        }
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          addHexLog('⚔️ 【2.5D 戰鬥進行中】已鎖定基地指揮所，請先完成戰鬥結算！', 'text-amber-300 font-bold');
          return;
        }
        if (HexWorld.isEnemyTurnRunning && !isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('⏳ 【敵方回合進行中】請等待敵方行動完畢後再開啟基地指揮所！', 'text-amber-300 font-bold');
          return;
        }
        if (isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('🚨 【敵軍突襲強制接戰】請先迎擊敵方突襲部隊，不可開啟基地視窗跳過戰鬥！', 'text-rose-400 font-bold');
          return;
        }
        const actingUnit = getUnfinishedActingAllyUnit();
        if (actingUnit) {
          Sfx.play('clink');
          const msg = `⚠️ 【行動未完成鎖定】請先讓 ${actingUnit.name} 完成「⏸️ 待機」或「↩️ 悔棋」，再開啟基地指揮所！`;
          addHexLog(msg, 'text-amber-300 font-bold');
          const banner = document.getElementById('hexActionModeBanner');
          const bTxt = document.getElementById('hexActionModeText');
          if (banner && bTxt) { bTxt.textContent = msg; banner.classList.remove('hidden'); }
          selectHex(actingUnit.col, actingUnit.row, true, true);
          return;
        }
        const modal = document.getElementById('inBoardBaseModal');
        if (!modal) return;
        hideHexCommandMenu();
        setHexActionMode(null);
        modal.classList.remove('hidden');
        VerifyState.mark('v1_move');
        renderBaseModalContent();
      }

      function closeInBoardBaseModal() {
        const modal = document.getElementById('inBoardBaseModal');
        if (modal) modal.classList.add('hidden');
      }

      document.getElementById('btnOpenBaseModalTop').addEventListener('click', () => {
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          addHexLog('⚔️ 【2.5D 戰鬥進行中】已鎖定基地指揮所，請先完成戰鬥結算！', 'text-amber-300 font-bold');
          return;
        }
        switchLayer('hex');
        openInBoardBaseModal();
      });
      document.getElementById('btnOpenBaseModalSide').addEventListener('click', () => {
        openInBoardBaseModal();
      });
      document.getElementById('btnCloseBaseModal').addEventListener('click', () => {
        closeInBoardBaseModal();
      });

      document.getElementById('btnToggleFastBuild').addEventListener('click', (e) => {
        HexWorld.fastBuildMode = !HexWorld.fastBuildMode;
        const btn = e.currentTarget;
        if (HexWorld.fastBuildMode) {
          btn.textContent = '⚡ 建造模式: 沙盒秒完工進機庫';
          btn.className = 'px-2.5 py-1 rounded-lg bg-amber-500/30 border border-amber-400 text-amber-200 text-[11px] font-black';
        } else {
          btn.textContent = '⏳ 建造模式: 標準週期(1~3回)';
          btn.className = 'px-2.5 py-1 rounded-lg bg-emerald-600/25 border border-emerald-400/60 text-emerald-300 text-[11px] font-bold';
        }
        renderBaseModalContent();
      });

      document.querySelectorAll('.tier-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          HexWorld.catalogFilterTier = parseInt(btn.getAttribute('data-tier'), 10) || 0;
          document.querySelectorAll('.tier-tab-btn').forEach(b => {
            if (parseInt(b.getAttribute('data-tier'), 10) === HexWorld.catalogFilterTier) {
              b.className = 'tier-tab-btn px-2 py-1 rounded bg-indigo-600 text-white text-[11px] font-black';
            } else {
              b.className = 'tier-tab-btn px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px] font-bold';
            }
          });
          renderBaseModalContent();
        });
      });

      function enqueueUnitBuild(spec) {
        if (HexWorld.noProductionMode) {
          addHexLog(`🔒 【第一關・固定編制前哨戰】本關卡禁止建造新單位！請善用場上 40 員部隊、4 名英雄與載具／基地機庫回血補給擊破敵軍！`, 'text-amber-300 font-bold');
          Sfx.play('clink');
          return;
        }
        const activeTeam = getActivePlayerTeam();
        const activeFac = getActiveTeamFaction();
        const activeBase = getActiveBasePos();
        const activeHangar = getActiveTeamHangar();
        const activeQueue = getActiveTeamBuildQueue();
        const activeTech = getActiveTeamTech();
        const activeGold = getActiveTeamGold();

        if (activeTech < spec.tier) {
          addHexLog(`⚠️ 基地科技不足！生產 [${spec.code}] ${spec.name} 需要基地達 Tier ${spec.tier}！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        const isVehSpec = spec.role === 'vehicle';
        const infInQueue = activeQueue.filter(item => item.spec.role !== 'vehicle').length;
        const vehInQueue = activeQueue.filter(item => item.spec.role === 'vehicle').length;

        if (HexWorld.fastBuildMode && activeHangar.length >= HexWorld.maxHangar) {
          addHexLog(`⚠️ 基地機庫已滿 (${activeHangar.length}/${HexWorld.maxHangar})！請先將機庫待命單位派駐出陣！`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        if (!isVehSpec && infInQueue >= 4) {
          addHexLog(`⚠️ 步兵訓練佇列已滿 (${infInQueue}/4)！每位時間可同時訓練 4 名步兵與組裝 2 輛載具。`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        if (isVehSpec && vehInQueue >= 2) {
          addHexLog(`⚠️ 載具組裝佇列已滿 (${vehInQueue}/2)！每位時間可同時組裝 2 輛魔導載具與訓練 4 名步兵。`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        if (getTotalActivePop() >= HexWorld.maxPop) {
          addHexLog(`⚠️ 已達陣營總人口上限 (30/30)！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        if (activeGold < spec.cost) {
          addHexLog(`⚠️ 學園資金不足 (需 ${spec.cost}G)，無法排入生產佇列！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }

        addActiveTeamGold(-spec.cost);

        if (HexWorld.fastBuildMode) {
          const built = createHexUnitFromSpec(activeFac, spec, activeBase.col, activeBase.row, activeTeam);
          activeHangar.push(built);
          Sfx.play('burst');
          addHexLog(`🚀 【機庫完工】${built.name} 已進入基地機庫 (${activeHangar.length}/${HexWorld.maxHangar})！點擊「🚀 出陣」即可派駐上場！`, 'text-cyan-300 font-bold');
        } else {
          activeQueue.push({
            factionKey: activeFac,
            spec,
            turnsLeft: spec.buildTurns || 1
          });
          Sfx.play('shoot_light');
          const qTypeLabel = isVehSpec ? `載具佇列 ${vehInQueue + 1}/2` : `步兵佇列 ${infInQueue + 1}/4`;
          addHexLog(
            `⚙️ 【排入${qTypeLabel}】[${spec.code}] ${spec.name} 已排入建造佇列 (需 ${spec.buildTurns} 回合完工)！`,
            'text-indigo-300'
          );
        }

        VerifyState.mark('v1_move');
        updateHexUi();
        renderBaseModalContent();
      }

      function renderBaseModalContent() {
        const activeFacKey = getActiveTeamFaction();
        const activeBase = getActiveBasePos();
        const activeTech = getActiveTeamTech();
        const activeGold = getActiveTeamGold();
        const activeHangar = getActiveTeamHangar();
        const activeQueue = getActiveTeamBuildQueue();
        const fac = FACTIONS[activeFacKey] || FACTIONS.sports;
        const baseTile = getTileAt(activeBase.col, activeBase.row);

        const titleEl = document.getElementById('baseModalFactionTitle');
        if (titleEl) {
          const pTag = isLocalPvp2PTurn() ? '🔴 2P 紅方' : '🔵 1P 藍方';
          titleEl.textContent = `🏫 ${HexWorld.gameMode === 'local_pvp' ? pTag + '・' : ''}${fac.name}・主基地指揮所 (${activeBase.col},${activeBase.row}) [科技 Tier ${activeTech} | 資金 ${activeGold}G]`;
        }
        const defEl = document.getElementById('baseDefenseStatsText');
        if (defEl && baseTile) {
          defEl.textContent = `🛡️ 守城屬性：HP ${baseTile.hp}/${baseTile.maxHp} | DEF ${baseTile.def} | 守城追蹤砲 ATK ${baseTile.atk} | 機庫容量上限 ${activeHangar.length}/${HexWorld.maxHangar} (被攻時強制出擊)`;
        }

        const infQCount = activeQueue.filter(item => item.spec.role !== 'vehicle').length;
        const vehQCount = activeQueue.filter(item => item.spec.role === 'vehicle').length;
        document.getElementById('baseQueueCountBadge').textContent = `👧步兵:${infQCount}/4`;
        const vehBadgeEl = document.getElementById('baseVehQueueCountBadge');
        if (vehBadgeEl) vehBadgeEl.textContent = `🚌載具:${vehQCount}/2`;
        const qList = document.getElementById('baseQueueList');
        qList.innerHTML = '';
        if (activeQueue.length === 0) {
          qList.innerHTML = '<div class="text-slate-500 text-[11px] py-2 text-center">目前無建造中單位，可同時排入 4 名步兵 ＋ 2 輛載具。</div>';
        } else {
          activeQueue.forEach((item, idx) => {
            const row = document.createElement('div');
            const isReclass = !!item.reclassFromUnit;
            const isVehItem = item.spec.role === 'vehicle';
            row.className = `p-2 rounded-lg bg-slate-950 border ${isReclass ? 'border-fuchsia-500/60' : (isVehItem ? 'border-teal-500/50' : 'border-indigo-500/40')} flex items-center justify-between gap-2`;
            row.innerHTML = `
              <div class="min-w-0">
                <div class="font-bold ${isReclass ? 'text-fuchsia-200' : (isVehItem ? 'text-teal-200' : 'text-indigo-200')} truncate">
                  ${isReclass ? `👑 [轉職改裝] ${item.reclassFromUnit.rawName || item.reclassFromUnit.name} ➔ [${item.spec.code}] ${item.spec.name}` : `${isVehItem ? '🚌 [載具線]' : '👧 [步兵線]'} [${item.spec.code}] ${item.spec.name}`}
                </div>
                <div class="text-[10px] text-amber-300 font-mono">⏳ 剩餘時間：${item.turnsLeft} 回合 ${isReclass ? `(已付差價 ${item.paidCost || 0}G)` : `(造價 ${item.spec.cost}G)`}</div>
              </div>
              <button type="button" class="px-2 py-1 rounded bg-rose-900/40 hover:bg-rose-800/60 text-rose-200 text-[10px] font-bold shrink-0">${isReclass ? '取消返還機庫' : '取消退費'}</button>
            `;
            row.querySelector('button').addEventListener('click', () => {
              if (item.reclassFromUnit) {
                addActiveTeamGold(item.paidCost || 0);
                activeHangar.push(item.reclassFromUnit);
                addHexLog(`↩️ 已取消轉職訓練，${item.reclassFromUnit.name} 返回機庫並退還差價 ${item.paidCost || 0}G。`, 'text-amber-300');
              } else {
                addActiveTeamGold(item.spec.cost);
              }
              activeQueue.splice(idx, 1);
              Sfx.play('clink');
              updateHexUi();
              renderBaseModalContent();
            });
            qList.appendChild(row);
          });
        }

        document.getElementById('baseHangarCountBadge').textContent = `${activeHangar.length} / ${HexWorld.maxHangar} 待命`;
        document.getElementById('topHangarBadge').textContent = `機庫:${activeHangar.length}/${HexWorld.maxHangar}`;
        const hList = document.getElementById('baseHangarList');
        hList.innerHTML = '';
        if (activeHangar.length === 0) {
          hList.innerHTML = '<div class="text-slate-500 text-[11px] py-3 text-center">機庫內暫無完工單位（機庫上限 7 員；基地遭攻擊時機庫單位會強制出擊協防）。</div>';
        } else {
          activeHangar.forEach((u, idx) => {
            const spKey = getUnitSpriteKey(u);
            const thumbUri = (SPRITE_DATA[spKey] && SPRITE_DATA[spKey].idle) || '';
            const isEnteredStandby = (u.enteredBaseTurn === HexWorld.turn) || !!u.acted;
            const row = document.createElement('div');
            row.className = `p-2 rounded-lg ${isEnteredStandby ? 'bg-slate-900/80 border border-slate-700' : 'bg-cyan-950/40 border border-cyan-500/50'} flex items-center justify-between gap-2`;
            row.innerHTML = `
              <div class="flex items-center gap-2 min-w-0">
                ${thumbUri ? `<img src="${thumbUri}" alt="${u.name}" class="w-16 h-16 object-contain rounded-lg bg-slate-900 border border-slate-700 p-1 shrink-0 drop-shadow" />` : ''}
                <div class="min-w-0">
                  <div class="font-black text-cyan-200 truncate">${u.name} <span class="text-[10px] text-amber-300 font-mono">Lv.${u.level || 1}</span></div>
                  <div class="text-[10px] text-slate-300 font-mono">HP:${u.hp}/${u.maxHp} ATK:${u.atk} DEF:${u.def} (成長+${u.bonusDef || 0})</div>
                  <div class="text-[10px] ${isEnteredStandby ? 'text-amber-300 font-bold' : 'text-fuchsia-300'} font-mono truncate">
                    ${isEnteredStandby ? '⏸️ 本回合剛進駐基地整備（強制待機，下回合可出擊）' : `✨ ${u.kSkillName || '專屬特技'}`}
                  </div>
                </div>
              </div>
              <div class="flex flex-col gap-1 shrink-0">
                <button type="button" class="btn-deploy-hangar px-2.5 py-1 rounded-lg ${
                  isEnteredStandby
                    ? 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed font-bold'
                    : 'bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black shadow'
                } text-xs whitespace-nowrap">
                  ${isEnteredStandby ? '⏸️ 進駐待機(下回出陣)' : '🚀 點擊出陣'}
                </button>
                ${(!u.isVehicle && !u.isHero && !HexWorld.noProductionMode) ? `
                <button type="button" class="btn-reclass-hangar px-2.5 py-1 rounded-lg bg-fuchsia-600/40 hover:bg-fuchsia-500/60 border border-fuchsia-400 text-fuchsia-100 font-black text-[11px] whitespace-nowrap">
                  👑 自由轉職(免滿級)
                </button>` : ''}
              </div>
            `;
            row.querySelector('.btn-deploy-hangar').addEventListener('click', () => {
              if (isEnteredStandby) {
                Sfx.play('clink');
                addHexLog(`⏸️ 【基地進駐強制待機】${u.name} 為本回合剛進入基地的單位，已強制設為待機，請待下一回合再派駐出擊！`, 'text-amber-300 font-bold');
                return;
              }
              HexWorld.deployingUnitIdx = idx;
              closeInBoardBaseModal();
              const banner = document.getElementById('deployModeBanner');
              const textEl = document.getElementById('deployModeText');
              if (banner && textEl) {
                banner.classList.remove('hidden');
                textEl.textContent = `🚀 準備出陣【${u.name}】：請點擊主基地 (${activeBase.col},${activeBase.row}) 本格或周圍 6 格空位部署（出陣後強制待機，或點相鄰載具直接上車）！`;
              }
              Sfx.play('shoot_light');
            });
            const reclassBtn = row.querySelector('.btn-reclass-hangar');
            if (reclassBtn) {
              reclassBtn.addEventListener('click', () => {
                openHangarReclassModal(idx);
              });
            }
            hList.appendChild(row);
          });
        }

        const grid = document.getElementById('baseCatalogGrid');
        grid.innerHTML = '';
        const roleF = HexWorld.catalogFilterRole || 'all';
        const list = fac.roster.filter(r => {
          if (HexWorld.catalogFilterTier !== 0 && r.tier !== HexWorld.catalogFilterTier) return false;
          if (roleF === 'all') return true;
          if (roleF === 'melee') return r.role === 'melee' || r.role === 'ace';
          if (roleF === 'fast') return r.role === 'scout' || r.role === 'assassin';
          if (roleF === 'vehicle') return r.role === 'vehicle' || !!r.isVehicle;
          return r.role === roleF;
        });
        const tabHangarBadge = document.getElementById('baseTabHangarCount');
        if (tabHangarBadge) tabHangarBadge.textContent = String((HexWorld.hangar || []).length);

        const roleBadgeMap = {
          scout: { label: '⚡ 極速斥候(0%破)', cls: 'bg-sky-900/60 text-sky-200 border-sky-500/40' },
          melee: { label: '⚔️ 普通近戰(0%破)', cls: 'bg-rose-900/60 text-rose-200 border-rose-500/40' },
          ranged: { label: '🏹 普通遠攻(0%破)', cls: 'bg-cyan-900/60 text-cyan-200 border-cyan-500/40' },
          cc: { label: '🛡️ 重裝坦克(0%破)', cls: 'bg-emerald-900/60 text-emerald-200 border-emerald-400/50' },
          artillery: { label: '🎯 破甲砲兵(55%破)', cls: 'bg-amber-900/60 text-amber-200 border-amber-400/50' },
          assassin: { label: '🗡️ 破甲刺客(紙甲)', cls: 'bg-purple-900/60 text-purple-200 border-purple-400/50' },
          vehicle: { label: '🚌 補給載具(薄甲)', cls: 'bg-teal-900/60 text-teal-200 border-teal-400/50' },
          ace: { label: '👑 高階皇牌(0%破)', cls: 'bg-fuchsia-900/60 text-fuchsia-200 border-fuchsia-400/50' }
        };

        list.forEach(spec => {
          const locked = activeTech < spec.tier;
          const rb = roleBadgeMap[spec.role] || roleBadgeMap.melee;
          const mv = getUnitMovesetInfo({ ...spec, isVehicle: spec.role === 'vehicle' });
          const st1 = getSkillRangeStyle(mv.s1.rangeType, mv.s1.available);
          const st2 = getSkillRangeStyle(mv.s2.rangeType, mv.s2.available);
          const st3 = getSkillRangeStyle(mv.s3.rangeType, mv.s3.available);
          const st4 = getSkillRangeStyle(mv.s4.rangeType, mv.s4.available);
          const card = document.createElement('div');
          card.className = `p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 transition-all ${
            locked
              ? 'bg-slate-950/60 border-slate-800 opacity-65'
              : 'bg-slate-950 border-slate-700/80 hover:border-indigo-400 cursor-pointer'
          }`;
          const catSpKey = getUnitSpriteKey({ factionKey: HexWorld.faction, ...spec, isVehicle: spec.role === 'vehicle' });
          const catThumbUri = (SPRITE_DATA[catSpKey] && SPRITE_DATA[catSpKey].idle) || '';
          card.innerHTML = `
            <div>
              <div class="flex items-center gap-2">
                ${catThumbUri ? `<img src="${catThumbUri}" alt="${spec.name}" class="w-16 h-16 object-contain rounded-xl bg-slate-900/95 border border-slate-700 p-1 shrink-0 drop-shadow-md" />` : ''}
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-black text-xs text-white truncate">[${spec.code}] ${spec.name}</span>
                    <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 shrink-0">💰${spec.cost}G</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-1 mt-1">
                    <span class="px-1.5 py-0.2 rounded border text-[9px] font-bold ${rb.cls}">${rb.label}</span>
                    <span class="text-[10px] font-mono text-slate-300">👟${spec.move}格｜🏃跑速:${spec.battleSpeed || 4.2}${spec.artRange ? `｜🎯砲${spec.artRange[0]}~${spec.artRange[1]}格` : ''}${spec.maxCargo ? `｜載${spec.maxCargo}人` : ''}</span>
                  </div>
                  <div class="text-[10px] font-mono text-emerald-300 mt-0.5">HP:${spec.hp} · ATK:${spec.atk} · DEF:${spec.def} · ⏳${spec.buildTurns}回</div>
                </div>
              </div>
              <div class="mt-1.5 p-1.5 rounded-lg bg-slate-900/95 border border-slate-800 space-y-1 text-[10px]">
                <div class="flex items-center justify-between gap-1">
                  <span class="truncate font-bold ${st1.titleCls}">1.${mv.s1.name} <span class="font-mono text-[9px] text-slate-400">(${mv.s1.power})</span></span>
                  <span class="px-1 py-0.1 rounded border text-[9px] font-black shrink-0 ${st1.badgeCls}">${st1.tag}</span>
                </div>
                <div class="flex items-center justify-between gap-1">
                  <span class="truncate font-bold ${st2.titleCls}">2.${mv.s2.name} <span class="font-mono text-[9px] text-slate-400">(${mv.s2.power})</span></span>
                  <span class="px-1 py-0.1 rounded border text-[9px] font-black shrink-0 ${st2.badgeCls}">${st2.tag}</span>
                </div>
                <div class="flex items-center justify-between gap-1">
                  <span class="truncate font-black ${st3.titleCls}">3.${mv.s3.name} <span class="font-mono text-[9px] text-amber-200">(${mv.s3.power})</span></span>
                  <span class="px-1 py-0.1 rounded border text-[9px] font-black shrink-0 ${st3.badgeCls}">${st3.tag}</span>
                </div>
                <div class="text-[9px] text-slate-300 leading-tight pl-1 border-l-2 ${mv.s3.rangeType === 'melee' ? 'border-rose-500/70' : 'border-cyan-400/70'}">${mv.s3.desc}</div>
                <div class="flex items-center justify-between gap-1 pt-0.5 border-t border-slate-800/70">
                  <span class="truncate font-bold ${st4.titleCls}">4.${mv.s4.available ? `必殺奧義 (${mv.s4.power})` : '無必殺技 (T2解鎖)'}</span>
                  <span class="px-1 py-0.1 rounded border text-[9px] font-black shrink-0 ${st4.badgeCls}">${st4.ultTag}</span>
                </div>
              </div>
            </div>
            <div class="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono">
              <span class="text-slate-400 truncate">${spec.desc}</span>
              <span class="${locked ? 'text-rose-400 font-bold shrink-0' : 'text-indigo-300 font-bold shrink-0'}">
                ${locked ? `🔒 需T${spec.tier}` : `➕ 招募(${spec.buildTurns}回)`}
              </span>
            </div>
          `;
          card.addEventListener('click', () => enqueueUnitBuild(spec));
          grid.appendChild(card);
        });
      }

      document.getElementById('btnCancelDeploy').addEventListener('click', () => {
        HexWorld.deployingUnitIdx = -1;
        document.getElementById('deployModeBanner').classList.add('hidden');
        Sfx.play('clink');
        addHexLog(`↩️ 已取消基地出擊部署，單位保留於基地機庫內。`, 'text-amber-300');
        openInBoardBaseModal();
      });

      // =====================================================================
      // 【V3.0 六角地圖滑鼠點擊互動】支援選單模式 (move / attack / artillery / unload / deploy)
      // =====================================================================
      function setHexZoomStage(stageIdx) {
        HexCamera.customScale = null;
        HexCamera.zoomStage = Math.max(0, Math.min(2, stageIdx));
        HexCamera.clamp();
        document.querySelectorAll('.hex-zoom-btn').forEach(btn => {
          const st = parseInt(btn.getAttribute('data-zoom-stage'), 10);
          if (st === HexCamera.zoomStage) {
            btn.className = 'hex-zoom-btn px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-black border border-indigo-300 shadow';
          } else {
            btn.className = 'hex-zoom-btn px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700';
          }
        });
        if (!document.getElementById('hexCommandMenuOverlay').classList.contains('hidden')) {
          openHexCommandMenu(HexWorld.selectedCol, HexWorld.selectedRow);
        }
      }

      document.querySelectorAll('.hex-zoom-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          setHexZoomStage(parseInt(btn.getAttribute('data-zoom-stage'), 10) || 0);
        });
      });

      const btnResetCam = document.getElementById('btnResetHexCamera');
      if (btnResetCam) {
        btnResetCam.addEventListener('click', () => {
          if (HexWorld.selectedUnit) {
            HexCamera.focusOnHex(HexWorld.selectedUnit.col, HexWorld.selectedUnit.row);
          } else {
            HexCamera.focusOnHex(ALLY_BASE_POS.col + 2, ALLY_BASE_POS.row);
          }
        });
      }

      // 滑鼠滾輪切換 3 階段縮放
      hexCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.deltaY < 0 && HexCamera.zoomStage < 2) {
          setHexZoomStage(HexCamera.zoomStage + 1);
        } else if (e.deltaY > 0 && HexCamera.zoomStage > 0) {
          setHexZoomStage(HexCamera.zoomStage - 1);
        }
      }, { passive: false });

      // 滑鼠移至棋盤四邊緣自動平滑捲動 + 按住滑鼠拖曳平移棋盤
      hexCanvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        HexCamera.isDragging = true;
        HexCamera.dragMoved = false;
        HexCamera.dragStartX = e.clientX;
        HexCamera.dragStartY = e.clientY;
        HexCamera.camStartX = HexCamera.camX;
        HexCamera.camStartY = HexCamera.camY;
      });

      hexCanvas.addEventListener('mousemove', (e) => {
        const rect = hexCanvas.getBoundingClientRect();
        const rx = e.clientX - rect.left;
        const ry = e.clientY - rect.top;

        if (HexCamera.isDragging) {
          const dx = e.clientX - HexCamera.dragStartX;
          const dy = e.clientY - HexCamera.dragStartY;
          if (Math.hypot(dx, dy) > 6) {
            HexCamera.dragMoved = true;
            const scaleX = HEX_W / rect.width;
            const scaleY = HEX_H / rect.height;
            HexCamera.camX = HexCamera.camStartX - (dx * scaleX) / HexCamera.scale;
            HexCamera.camY = HexCamera.camStartY - (dy * scaleY) / HexCamera.scale;
            HexCamera.clamp();
          }
          HexCamera.edgeVx = 0;
          HexCamera.edgeVy = 0;
          return;
        }

        // 當處於放大模式 (階段2或階段3) 且沒有開啟彈窗時，滑鼠靠近邊緣 52px 內自動捲動視野！
        const baseModalOpen = !document.getElementById('inBoardBaseModal').classList.contains('hidden');
        const dossierOpen = !document.getElementById('unitDetailModal').classList.contains('hidden');
        if (HexCamera.zoomStage > 0 && !baseModalOpen && !dossierOpen) {
          const edgeMargin = 52;
          const maxSpd = 8.5 / HexCamera.scale;
          HexCamera.edgeVx = rx < edgeMargin ? -maxSpd * (1 - rx / edgeMargin) : (rx > rect.width - edgeMargin ? maxSpd * (1 - (rect.width - rx) / edgeMargin) : 0);
          HexCamera.edgeVy = ry < edgeMargin ? -maxSpd * (1 - ry / edgeMargin) : (ry > rect.height - edgeMargin ? maxSpd * (1 - (rect.height - ry) / edgeMargin) : 0);
        } else {
          HexCamera.edgeVx = 0;
          HexCamera.edgeVy = 0;
        }
      });

      window.addEventListener('mouseup', () => {
        HexCamera.isDragging = false;
      });
      hexCanvas.addEventListener('mouseleave', () => {
        HexCamera.edgeVx = 0;
        HexCamera.edgeVy = 0;
      });

      // 【V11.2 雙端觸控手勢】單指拖曳平移棋盤 ＋ 雙指縮放 (Pinch-to-Zoom) ＋ 輕點精準選格
      (() => {
        let touchMode = 'none';
        let pinchStartDist = 0;
        let pinchStartScale = 1.0;
        let lastTouchX = 0, lastTouchY = 0;
        hexCanvas.addEventListener('touchstart', (e) => {
          if (e.touches.length === 1) {
            const t = e.touches[0];
            touchMode = 'pan';
            HexCamera.isDragging = true;
            HexCamera.dragMoved = false;
            HexCamera.dragStartX = t.clientX;
            HexCamera.dragStartY = t.clientY;
            HexCamera.camStartX = HexCamera.camX;
            HexCamera.camStartY = HexCamera.camY;
            lastTouchX = t.clientX;
            lastTouchY = t.clientY;
          } else if (e.touches.length >= 2) {
            e.preventDefault();
            touchMode = 'pinch';
            HexCamera.isDragging = false;
            HexCamera.dragMoved = true;
            const t0 = e.touches[0], t1 = e.touches[1];
            pinchStartDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
            pinchStartScale = HexCamera.scale || 1.0;
          }
        }, { passive: false });

        hexCanvas.addEventListener('touchmove', (e) => {
          const rect = hexCanvas.getBoundingClientRect();
          if (touchMode === 'pan' && e.touches.length === 1) {
            const t = e.touches[0];
            const dx = t.clientX - HexCamera.dragStartX;
            const dy = t.clientY - HexCamera.dragStartY;
            lastTouchX = t.clientX;
            lastTouchY = t.clientY;
            if (Math.hypot(dx, dy) > 10) {
              e.preventDefault();
              HexCamera.dragMoved = true;
              const scaleX = HEX_W / Math.max(1, rect.width);
              const scaleY = HEX_H / Math.max(1, rect.height);
              HexCamera.camX = HexCamera.camStartX - (dx * scaleX) / HexCamera.scale;
              HexCamera.camY = HexCamera.camStartY - (dy * scaleY) / HexCamera.scale;
              HexCamera.clamp();
            }
          } else if (touchMode === 'pinch' && e.touches.length >= 2) {
            e.preventDefault();
            const t0 = e.touches[0], t1 = e.touches[1];
            const curDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
            const nextScale = Math.max(0.85, Math.min(2.60, pinchStartScale * (curDist / pinchStartDist)));
            HexCamera.scale = nextScale;
            HexCamera.zoomStage = nextScale >= 2.05 ? 2 : (nextScale >= 1.25 ? 1 : 0);
            HexCamera.clamp();
          }
        }, { passive: false });

        hexCanvas.addEventListener('touchend', (e) => {
          if (e.touches.length === 1 && touchMode === 'pinch') {
            // Smoothly transition from pinch back to 1-finger pan without jumping
            const t = e.touches[0];
            touchMode = 'pan';
            HexCamera.isDragging = true;
            HexCamera.dragStartX = t.clientX;
            HexCamera.dragStartY = t.clientY;
            HexCamera.camStartX = HexCamera.camX;
            HexCamera.camStartY = HexCamera.camY;
            return;
          }
          if (e.touches.length === 0) {
            HexCamera.isDragging = false;
            touchMode = 'none';
            setTimeout(() => { HexCamera.dragMoved = false; }, 60);
          }
        });
        hexCanvas.addEventListener('touchcancel', () => {
          HexCamera.isDragging = false;
          touchMode = 'none';
          HexCamera.dragMoved = false;
        });
      })();

      hexCanvas.addEventListener('click', (e) => {
        if (HexCamera.dragMoved) {
          HexCamera.dragMoved = false;
          return;
        }
        const rect = hexCanvas.getBoundingClientRect();
        const scaleX = HEX_W / rect.width;
        const scaleY = HEX_H / rect.height;
        const canvasX = (e.clientX - rect.left) * scaleX;
        const canvasY = (e.clientY - rect.top) * scaleY;
        const { wx: mx, wy: my } = HexCamera.screenToWorld(canvasX, canvasY);

        let clickedTile = null;
        let minDist = Infinity;
        HexWorld.tiles.forEach(t => {
          const p = hexToPixel(t.col, t.row);
          const d = Math.hypot(mx - p.x, my - p.y);
          if (d < HEX_RADIUS * 0.96 && d < minDist) {
            minDist = d;
            clickedTile = t;
          }
        });

        if (isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('🚨 【敵軍突襲強制接戰】敵方已發起接戰，請點擊下方迎擊按鈕進入 2.5D 戰鬥，不可跳過！', 'text-rose-400 font-bold');
          renderEngagementPreview(HexWorld.pendingEngagement, true);
          return;
        }
        if (HexWorld.isEnemyTurnRunning) {
          Sfx.play('clink');
          addHexLog('⏳ 【敵方回合進行中】請等待敵方部隊逐一完成移動、砲擊或接戰！', 'text-amber-300 font-bold');
          return;
        }
        if (!clickedTile) {
          const actingUnit = getUnfinishedActingAllyUnit();
          if (actingUnit) {
            Sfx.play('clink');
            addHexLog(`⚠️ ${actingUnit.name} 尚未待機！請先點選「⏸️ 待機」或「↩️ 悔棋退回原位」。`, 'text-amber-300 font-bold');
            selectHex(actingUnit.col, actingUnit.row, true, true);
            return;
          }
          hideHexCommandMenu();
          setHexActionMode(null);
          return;
        }

        const targetUnit = getUnitAt(clickedTile.col, clickedTile.row);

        // 1. 檢查是否正處於「🚀 基地機庫點擊相鄰格出陣」模式 (機庫上限 7 員：基地本格 + 周圍 6 格)
        const activeHangarClick = getActiveTeamHangar();
        const activeBaseClick = getActiveBasePos();
        const activeTeamClick = getActivePlayerTeam();
        if (HexWorld.deployingUnitIdx >= 0 && HexWorld.deployingUnitIdx < activeHangarClick.length) {
          const distToBase = hexDistance(activeBaseClick, clickedTile);
          if (distToBase <= 1) {
            // 情況 A：點到相鄰未滿載的我方載具 → 直接從基地機庫上車！
            if (targetUnit && targetUnit.team === activeTeamClick && targetUnit.isVehicle && targetUnit.cargo.length < targetUnit.maxCargo) {
              const deployed = activeHangarClick.splice(HexWorld.deployingUnitIdx, 1)[0];
              HexWorld.deployingUnitIdx = -1;
              document.getElementById('deployModeBanner').classList.add('hidden');
              deployed.moved = true;
              deployed.acted = true;
              deployed.boardedTurn = HexWorld.turn;
              targetUnit.boardedThisTurn = true;
              targetUnit.cargo.push(deployed);
              Sfx.play('shoot_light');
              addHexLog(`🚌 【機庫直接登車】${deployed.name} 登上 ${targetUnit.name} (${targetUnit.cargo.length}/${targetUnit.maxCargo})！本回合剛搭載乘客之載具需待下一回合才可卸載，嚴防當回合跳板瞬移！`, 'text-cyan-300 font-bold');
              selectHex(targetUnit.col, targetUnit.row, true);
              renderBaseModalContent();
              return;
            }
            // 情況 B：點到主基地本格或周圍 6 格空地 → 部署上場並彈出選單（可直接點「⏸️ 待機」確認落子，或點最後一項「↩️ 悔棋回機庫」取消出擊）！
            if (!targetUnit) {
              const deployed = activeHangarClick.splice(HexWorld.deployingUnitIdx, 1)[0];
              HexWorld.deployingUnitIdx = -1;
              document.getElementById('deployModeBanner').classList.add('hidden');
              deployed.col = clickedTile.col;
              deployed.row = clickedTile.row;
              deployed.moved = true;
              deployed.acted = false;
              deployed.justDeployed = true;
              deployed.prevCol = undefined;
              deployed.prevRow = undefined;
              HexWorld.units.push(deployed);
              Sfx.play('burst');
              VerifyState.mark('v1_move');
              addHexLog(`🚀 【機庫出陣】${deployed.name} 已出擊至 (${clickedTile.col},${clickedTile.row})！請點擊「⏸️ 待機」確認落子，或點「↩️ 悔棋回機庫」撤回（待機前不可操作其他單位）。`, 'text-cyan-300 font-bold');
              selectHex(clickedTile.col, clickedTile.row, true);
              renderBaseModalContent();
              return;
            }
          }
          addHexLog(`⚠️ 出陣位置受阻：請點擊主基地 (${activeBaseClick.col},${activeBaseClick.row}) 本格、周圍 6 格空位、或相鄰未滿載具！`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }

        const sel = HexWorld.selectedUnit;
        const mode = HexWorld.commandMode;

        // 2. 選單模式 A：【👟 移動模式】(【V2.4 修正】採用 BFS 阻擋尋路，嚴格禁止穿過敵方單位與敵方主基地！)
        if (sel && sel.team === getActivePlayerTeam() && mode === 'move' && !sel.moved && !sel.acted) {
          const reachableMap = getReachableHexes(sel);
          const reachInfo = reachableMap.get(`${clickedTile.col},${clickedTile.row}`);
          // 點擊有效尋路範圍內的我方未滿載具 → 直接上車 (上車即結束行動)
          if (!sel.isVehicle && targetUnit && targetUnit.team === getActivePlayerTeam() && targetUnit.isVehicle && reachInfo) {
            if (targetUnit.cargo.length >= targetUnit.maxCargo) {
              addHexLog(`⚠️ ${targetUnit.name} 車廂已滿 (${targetUnit.cargo.length}/${targetUnit.maxCargo})！`, 'text-rose-400');
              Sfx.play('clink');
              return;
            }
            HexWorld.units = HexWorld.units.filter(u => u.uid !== sel.uid);
            sel.moved = true;
            sel.acted = true;
            sel.boardedTurn = HexWorld.turn;
            sel.prevCol = undefined;
            sel.prevRow = undefined;
            targetUnit.boardedThisTurn = true;
            targetUnit.cargo.push(sel);
            setHexActionMode(null);
            Sfx.play('shoot_light');
            addHexLog(`🚌 【搭載上車結束行動】${sel.name} 登上 ${targetUnit.name} 車廂 (${targetUnit.cargo.length}/${targetUnit.maxCargo})！本回合新搭載之步兵須至下一回合才可卸載！`, 'text-cyan-300 font-bold');
            selectHex(targetUnit.col, targetUnit.row, false);
            return;
          }
          // 點擊有效尋路範圍內的空地 → 記錄原位置 prevCol/prevRow (支援取消移動)，並彈出後續行動選單
          if (!targetUnit && reachInfo) {
            sel.prevCol = sel.col;
            sel.prevRow = sel.row;
            sel.col = clickedTile.col;
            sel.row = clickedTile.row;
            sel.moved = true;
            sel.spawnLock = false;
            setHexActionMode(null);
            Sfx.play('punch1');
            const activeBaseMv = getActiveBasePos();
            const onBaseMsg = (clickedTile.col === activeBaseMv.col && clickedTile.row === activeBaseMv.row)
              ? '（已抵達主基地：點「🏠 進入基地」可收納回機庫，點「⏸️ 待機(留外面)」則留在基地外）'
              : `（路徑消耗 ${reachInfo.dist} 步；可點「↩️ 取消移動」退回原位）`;
            addHexLog(`👟 ${sel.name} 移動至 (${clickedTile.col}, ${clickedTile.row})${onBaseMsg}。`, 'text-sky-300');
            selectHex(clickedTile.col, clickedTile.row, true, true);
            return;
          }
          const rawDist = hexDistance(sel, clickedTile);
          if (rawDist >= 1 && rawDist <= getUnitEffectiveMove(sel) && !reachInfo) {
            addHexLog(`🚫 【敵軍戰線阻擋】該格雖在直線距離內，但被敵方單位或要塞阻擋，無法穿敵越過！`, 'text-rose-400 font-bold');
          } else {
            addHexLog(`⚠️ 請點擊綠色高亮的可到達空地，或相鄰未滿載具！`, 'text-amber-300');
          }
          Sfx.play('clink');
          return;
        }

        // 3. 選單模式 B：【⚔️ 攻擊模式】(相鄰敵軍 或 無駐軍的敵方主基地)
        if (sel && sel.team === getActivePlayerTeam() && mode === 'attack' && !sel.acted) {
          const dist = hexDistance(sel, clickedTile);
          if (dist === 1) {
            if (targetUnit && targetUnit.team === getActiveOpponentTeam()) {
              setHexActionMode(null);
              const plan = buildSevenHexEngagement(sel, targetUnit);
              HexWorld.pendingEngagement = plan;
              startBattleFromHexEngagement(plan);
              return;
            }
            const oppBaseType = isLocalPvp2PTurn() ? 'ally_base' : 'enemy_base';
            if (!targetUnit && clickedTile.type === oppBaseType && clickedTile.owner === getActiveOpponentTeam() && clickedTile.hp > 0) {
              setHexActionMode(null);
              const plan = buildBaseSiegeEngagement(sel, clickedTile);
              HexWorld.pendingEngagement = plan;
              startBattleFromHexEngagement(plan);
              return;
            }
          }
          addHexLog(`⚠️ 請點擊紅色高亮的相鄰敵軍，或無單位駐守的敵方主基地！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }

        // 4. 選單模式 C：【🎯 長程砲擊模式】
        if (sel && sel.team === getActivePlayerTeam() && mode === 'artillery' && sel.canArtillery && !sel.moved && !sel.acted) {
          const dist = hexDistance(sel, clickedTile);
          const oppBaseTypeArt = isLocalPvp2PTurn() ? 'ally_base' : 'enemy_base';
          if (
            dist >= sel.artilleryRange[0] &&
            dist <= sel.artilleryRange[1] &&
            ((targetUnit && targetUnit.team === getActiveOpponentTeam()) || (!targetUnit && clickedTile.type === oppBaseTypeArt && clickedTile.hp > 0))
          ) {
            executeMapArtillery(sel, targetUnit, clickedTile);
            return;
          }
          addHexLog(`⚠️ 請點擊黃色射程內 (${sel.artilleryRange[0]}~${sel.artilleryRange[1]}格) 的敵軍或敵方基地！`, 'text-amber-300');
          Sfx.play('clink');
          return;
        }

        // 5. 選單模式 D：【📤 載具指定乘客卸載模式】(【V2.4 修正】不強制結束載具行動！若卸載點是主基地可選進入基地機庫或留在外面)
        if (sel && sel.team === getActivePlayerTeam() && mode === 'unload' && sel.isVehicle && sel.cargo && sel.cargo.length > 0) {
          const dist = hexDistance(sel, clickedTile);
          const chosenPassenger = getSelectedUnloadPassenger(sel);
          if (!chosenPassenger) {
            addHexLog(`⚠️ 本回合剛上車的步兵需等下一回合才可卸載！`, 'text-rose-400');
            setHexActionMode(null);
            return;
          }
          if (dist === 1) {
            const activeBaseUnl = getActiveBasePos();
            const activeHangarUnl = getActiveTeamHangar();
            const isAllyBaseHex = (clickedTile.col === activeBaseUnl.col && clickedTile.row === activeBaseUnl.row);
            if (isAllyBaseHex && (!targetUnit || activeHangarUnl.length < HexWorld.maxHangar)) {
              setHexActionMode(null);
              openUnloadBaseChoiceMenu(sel, chosenPassenger, clickedTile.col, clickedTile.row);
              return;
            }
            const unloadIdx = sel.cargo.findIndex(p => p.uid === chosenPassenger.uid);
            if (!targetUnit && unloadIdx >= 0) {
              const passenger = sel.cargo.splice(unloadIdx, 1)[0];
              passenger.col = clickedTile.col;
              passenger.row = clickedTile.row;
              passenger.moved = true;
              passenger.acted = true;
              passenger.justDeployed = false;
              passenger.prevCol = undefined;
              passenger.prevRow = undefined;
              // 【V2.4 修正】卸載不會強制結束載具行動！若載具已移動則鎖定起點防瞬移悔棋，但載具仍可繼續移動/攻擊/砲擊/再卸載其他乘客！
              if (sel.moved) {
                sel.prevCol = undefined;
                sel.prevRow = undefined;
              }
              HexWorld.unloadingPassengerUid = null;
              HexWorld.units.push(passenger);
              setHexActionMode(null);
              Sfx.play('punch1');
              addHexLog(
                `📤 【指定乘客卸載完畢】${passenger.name} 已從 ${sel.name} 卸載至 (${clickedTile.col},${clickedTile.row}) 待機！載具本身仍可繼續移動或行動（車內尚餘 ${sel.cargo.length} 員）！`,
                'text-cyan-300 font-bold'
              );
              selectHex(sel.col, sel.row, true);
              return;
            } else if (targetUnit && targetUnit.team === getActivePlayerTeam() && targetUnit.isVehicle && targetUnit.uid !== sel.uid && targetUnit.cargo.length < targetUnit.maxCargo && unloadIdx >= 0) {
              const passenger = sel.cargo.splice(unloadIdx, 1)[0];
              passenger.moved = true;
              passenger.acted = true;
              passenger.justDeployed = false;
              passenger.boardedTurn = HexWorld.turn;
              targetUnit.boardedThisTurn = true;
              targetUnit.cargo.push(passenger);
              if (sel.moved) {
                sel.prevCol = undefined;
                sel.prevRow = undefined;
              }
              HexWorld.unloadingPassengerUid = null;
              setHexActionMode(null);
              Sfx.play('shoot_light');
              addHexLog(
                `🚌 【載具換乘完畢】${passenger.name} 換乘登上 ${targetUnit.name} (${targetUnit.cargo.length}/${targetUnit.maxCargo})！原載具仍可繼續行動！`,
                'text-cyan-300 font-bold'
              );
              selectHex(sel.col, sel.row, true);
              return;
            }
          }
          addHexLog(`⚠️ 卸載受阻：請點擊載具周圍 6 格內的青色空位、主基地或未滿載具（或點右上角「✕ 取消行動」）！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }

        // 6. 一般點擊：選取該六角格並彈出「戰術指令選單」！
        selectHex(clickedTile.col, clickedTile.row, true);
      });

      function renderEngagementPreview(plan, isEnemyInitiated = false) {
        const card = document.getElementById('engagementPreviewCard');
        const list = document.getElementById('engagementUnitsList');
        if (!card || !list) return;
        const cancelBtn = document.getElementById('btnCancelEngagement');
        const confirmBtn = document.getElementById('btnConfirmEngagement');
        if (cancelBtn) {
          if (isEnemyInitiated) {
            cancelBtn.classList.add('hidden');
          } else {
            cancelBtn.classList.remove('hidden');
            cancelBtn.textContent = '取消 ✕';
          }
        }
        const slotCaps = getEngagementSlotCaps(plan);
        const allyCap = slotCaps.allyCap;
        const enemyCap = slotCaps.enemyCap;

        if (confirmBtn) {
          confirmBtn.textContent = isEnemyInitiated
            ? `🛡️ 敵軍強制接戰！點擊立即迎擊進入 2.5D 戰場 (${slotCaps.label})`
            : `⚔️ 確認拉入 2.5D 戰場開打！(${slotCaps.label})`;
        }

        let cargoWarning = '';
        plan.allies.forEach(u => {
          if (u.isVehicle && u.cargo && u.cargo.length > 0) {
            cargoWarning = `<div class="text-cyan-300 text-[11px]">🚌 注意：${u.name} 車內的 ${u.cargo.length} 名步兵不參戰，但若載具被擊毀將全員殉爆！</div>`;
          }
        });
        const allyReserve = Math.max(0, plan.allies.length - allyCap);
        const enemyReserve = Math.max(0, plan.enemies.length - enemyCap);

        const siegeNote = plan.isBaseSiege
          ? `<div class="text-amber-300 font-bold text-[11px]">🏰 【基地守城戰觸發】基地本身以「守城追蹤砲台（無近攻）」參戰，且機庫內 ${plan.forcedSortieCount} 名待命/修理單位已強制出擊協防！</div>`
          : '';

        const controllableAllies = plan.allies.filter(u => !u.isBaseFortress);
        if (!plan.selectedPlayerUid || !controllableAllies.some(u => u.uid === plan.selectedPlayerUid)) {
          plan.selectedPlayerUid = controllableAllies.length > 0 ? controllableAllies[0].uid : null;
        }

        const allyNames = plan.allies.map((u, idx) => `${idx < allyCap ? '🛡️' : '⏳[預備]'} ${u.name}(HP:${u.hp})`).join('、');
        const enemyNames = plan.enemies.map((u, idx) => `${idx < enemyCap ? '👾' : '⏳[預備]'} ${u.name}(HP:${u.hp})`).join('、');

        list.innerHTML = `
          ${siegeNote}
          <div class="p-2 rounded-xl bg-rose-950/35 border border-rose-500/40 space-y-1 text-[11px]">
            <div class="font-black text-rose-300">🚨 敵軍發起近距離突襲！進入 2.5D 戰場備戰畫面後可自由選定 1P / 2P 手操單位。</div>
            <div class="text-sky-300"><strong>我方參戰 (${plan.allies.length} 員 | 先發上限 ${allyCap}，預備 ${allyReserve})：</strong>${allyNames}</div>
            <div class="text-rose-300"><strong>敵方參戰 (${plan.enemies.length} 員 | 先發上限 ${enemyCap}，預備 ${enemyReserve})：</strong>${enemyNames}</div>
          </div>
          ${cargoWarning}
        `;

        card.classList.remove('hidden');
        if (typeof syncTopBarBattleLock === 'function') syncTopBarBattleLock();
      }

      document.getElementById('btnCancelEngagement').addEventListener('click', () => {
        if (isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('🚨 【敵軍突襲不可跳過】敵方主動發起的接戰無法取消或跳過！請點擊迎擊按鈕進入戰鬥！', 'text-rose-400 font-bold');
          return;
        }
        HexWorld.pendingEngagement = null;
        document.getElementById('engagementPreviewCard').classList.add('hidden');
        if (HexWorld.selectedUnit) {
          openHexCommandMenu(HexWorld.selectedUnit.col, HexWorld.selectedUnit.row);
        }
      });

      document.getElementById('btnConfirmEngagement').addEventListener('click', () => {
        if (!HexWorld.pendingEngagement) return;
        startBattleFromHexEngagement(HexWorld.pendingEngagement);
      });

      function canUnitResupplyShells(u) {
        if (!u || !u.canArtillery) return false;
        const ownBase = u.team === 'enemy' ? ENEMY_BASE_POS : ALLY_BASE_POS;
        if (hexDistance(u, ownBase) <= 1) return true;
        return HexWorld.units.some(ally => ally.team === u.team && ally.isVehicle && ally.uid !== u.uid && hexDistance(u, ally) <= 1);
      }

      document.getElementById('btnResupplyShells').addEventListener('click', () => {
        const u = HexWorld.selectedUnit;
        if (!u || !u.canArtillery) return;
        if (u.mapShells >= u.maxMapShells) {
          addHexLog(`✨ ${u.name} 的大地圖砲彈已是滿載 (${u.mapShells}/${u.maxMapShells})！`, 'text-amber-300');
          return;
        }
        const ownBase = u.team === 'enemy' ? ENEMY_BASE_POS : ALLY_BASE_POS;
        if (!canUnitResupplyShells(u)) {
          addHexLog(`⚠️ 補給限制：請先將 ${u.name} 移動至【主基地 (${ownBase.col},${ownBase.row})】或【同陣營魔導載具】相鄰 1 格內再補給砲彈！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        u.mapShells = u.maxMapShells;
        u.acted = true;
        Sfx.play('shoot_light');
        addHexLog(`📦 【後勤砲彈補給】${u.name} 已從基地/載具補滿大地圖砲彈 (${u.mapShells}/${u.maxMapShells})！`, 'text-emerald-300 font-bold');
        updateHexUi();
      });

      document.getElementById('btnUnloadCargo').addEventListener('click', () => {
        const veh = HexWorld.selectedUnit;
        if (!veh || !veh.isVehicle || !veh.cargo || !veh.cargo.length) return;
        const eligible = veh.cargo.filter(p => p.boardedTurn !== HexWorld.turn);
        if (eligible.length === 0) {
          addHexLog(`⚠️ 【防當回合跳板瞬移限制】車內目前僅有本回合剛上車的乘客，須待下一回合才可卸載！`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        const targets = getUnloadTargets(veh);
        if (targets.length === 0) {
          addHexLog(`⚠️ ${veh.name} 周圍 6 格已滿且無可換乘的相鄰載具，無法卸載！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        const chosen = getSelectedUnloadPassenger(veh) || eligible[0];
        HexWorld.unloadingPassengerUid = chosen.uid;
        setHexActionMode('unload', `📤 【指定卸載：${chosen.name}】請點擊周圍青色空地或主基地卸載（卸載不強制結束載具行動），或點相鄰載具換乘！`);
      });

      document.getElementById('btnGrantMaxExp').addEventListener('click', () => {
        const u = HexWorld.selectedUnit;
        if (!u || u.team !== getActivePlayerTeam()) return;
        gainUnitExp(u, 5000);
        Sfx.play('burst');
        VerifyState.mark('v4_ranged');
        updateHexUi();
      });

      function getNextTierPromotionSpec(u) {
        if (!u || u.tier >= 4) return null;
        const fac = FACTIONS[u.factionKey || getActiveTeamFaction()] || FACTIONS.sports;
        const nextTier = u.tier + 1;
        return (
          fac.roster.find(r => r.tier === nextTier && r.role === u.role) ||
          fac.roster.find(r => r.tier === nextTier && (r.role === 'ace' || r.role === 'melee')) ||
          fac.roster.find(r => r.tier === nextTier)
        );
      }

      function applyReclassSpecToUnit(u, targetSpec) {
        const inheritedHp = u.bonusHp || 0;
        const inheritedAtk = u.bonusAtk || 0;
        const inheritedDef = u.bonusDef || 0;
        const isVeh = targetSpec.role === 'vehicle';
        const isArt = targetSpec.role === 'artillery' || (isVeh && targetSpec.artRange);

        u.tier = targetSpec.tier;
        u.code = targetSpec.code;
        u.className = targetSpec.name;
        u.artKey1Mode = targetSpec.artKey1Mode || null;
        u.buildTurns = targetSpec.buildTurns || 1;
        const pName = u.personalName || (!isVeh ? generateRandomStudentName() : null);
        u.personalName = pName;
        u.rawName = pName ? `${targetSpec.name}・${pName}` : targetSpec.name;
        u.name = `[${targetSpec.code}] ${u.rawName}${inheritedDef > 0 ? '★' : ''}`;
        u.role = targetSpec.role;
        u.uSkillStyle = targetSpec.uSkillStyle || 'single';
        u.skillTrait = targetSpec.skillTrait || 'charge';
        u.kSkillName = targetSpec.kSkillName || '強格鬥特技';
        u.hairDesc = targetSpec.hair;
        u.skillDesc = targetSpec.desc;
        u.isVehicle = isVeh;
        u.isGiantTank = isVeh;

        u.maxHp = targetSpec.hp + inheritedHp;
        u.hp = u.maxHp;
        u.atk = targetSpec.atk + inheritedAtk;
        u.def = targetSpec.def + inheritedDef;
        u.moveRange = targetSpec.move;
        u.battleSpeed = targetSpec.battleSpeed || (targetSpec.role === 'scout' ? 5.0 : (targetSpec.role === 'cc' ? 3.4 : (targetSpec.role === 'artillery' ? 3.6 : 4.2)));
        u.cost = targetSpec.cost;

        u.canArtillery = !!isArt;
        u.artilleryRange = targetSpec.artRange || [0, 0];
        const artShellCap = isArt ? (targetSpec.tier >= 4 ? 12 : (targetSpec.tier === 3 ? 10 : 8)) : 0;
        u.maxMapShells = artShellCap;
        u.mapShells = artShellCap;

        const ultShots = targetSpec.ultAmmo !== undefined ? targetSpec.ultAmmo : (targetSpec.role === 'vehicle' ? 3 : (targetSpec.tier >= 4 ? 2 : (targetSpec.tier >= 2 ? 1 : 0)));
        u.maxAmmo = ultShots;
        u.ammo = ultShots;
      }

      function openHangarReclassModal(hangarIdx) {
        const activeHangarRc = getActiveTeamHangar();
        const activeTechRc = getActiveTeamTech();
        const activeFacRc = getActiveTeamFaction();
        const activeQueueRc = getActiveTeamBuildQueue();
        const u = activeHangarRc[hangarIdx];
        if (!u) return;
        const modal = document.getElementById('modalHangarReclass');
        const infoEl = document.getElementById('reclassCurrentUnitInfo');
        const gridEl = document.getElementById('reclassTargetGrid');
        if (!modal || !infoEl || !gridEl) return;

        const fac = FACTIONS[u.factionKey || activeFacRc] || FACTIONS.sports;
        infoEl.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="text-fuchsia-300 font-black">當前機庫待命單位：${u.name}</span>
              <span class="ml-2 text-amber-300">Lv.${u.level || 1} (EXP:${u.exp || 0}/100) | 原造價 ${u.cost || 150}G</span>
            </div>
            <div class="text-emerald-300">
              累積成長繼承：HP +${u.bonusHp || 0} | ATK +${u.bonusAtk || 0} | DEF +${u.bonusDef || 0}
            </div>
          </div>
        `;

        gridEl.innerHTML = '';
        fac.roster.filter(spec => spec.role !== 'vehicle' && spec.code !== u.code).forEach(spec => {
          const locked = activeTechRc < spec.tier;
          const diffCost = Math.max(0, spec.cost - (u.cost || 150));
          const reclassTurns = HexWorld.fastBuildMode ? 0 : Math.max(1, spec.buildTurns || 1);
          const spKey = getUnitSpriteKey({ factionKey: u.factionKey || activeFacRc, ...spec });
          const thumbUri = (SPRITE_DATA[spKey] && SPRITE_DATA[spKey].idle) || '';

          const card = document.createElement('div');
          card.className = `p-3 rounded-xl border flex flex-col justify-between gap-2 transition-all ${
            locked
              ? 'bg-slate-950/50 border-slate-800 opacity-60'
              : 'bg-slate-950 border-slate-700 hover:border-fuchsia-400 cursor-pointer'
          }`;
          card.innerHTML = `
            <div class="flex items-center gap-2.5">
              ${thumbUri ? `<img src="${thumbUri}" alt="${spec.name}" class="w-16 h-16 object-contain rounded-lg bg-slate-900 border border-slate-700 p-1 shrink-0" />` : ''}
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-black text-xs text-white truncate">[${spec.code}] ${spec.name}</span>
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${diffCost > 0 ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}">
                    ${diffCost > 0 ? `補差價 ${diffCost}G` : '0G (不退費)'}
                  </span>
                </div>
                <div class="text-[10px] text-fuchsia-300 font-bold mt-0.5">${spec.kSkillName || ''} | 👟${spec.move}格 | 🏃跑速:${spec.battleSpeed || 4.2}</div>
                <div class="text-[10px] text-slate-300 font-mono mt-0.5">
                  轉職後數值：HP ${spec.hp + (u.bonusHp || 0)} | ATK ${spec.atk + (u.bonusAtk || 0)} | DEF ${spec.def + (u.bonusDef || 0)}
                </div>
              </div>
            </div>
            ${(() => {
              const mvR = getUnitMovesetInfo({ ...spec, isVehicle: false });
              const st3R = getSkillRangeStyle(mvR.s3.rangeType, true);
              const st2R = getSkillRangeStyle(mvR.s2.rangeType, true);
              return `<div class="p-1.5 rounded bg-slate-900 border border-slate-800 text-[10px] space-y-0.5">
                <div class="flex items-center justify-between"><span class="font-bold ${st2R.titleCls}">2.${mvR.s2.name} (${mvR.s2.power})</span><span class="px-1 rounded border text-[9px] ${st2R.badgeCls}">${st2R.tag}</span></div>
                <div class="flex items-center justify-between"><span class="font-black ${st3R.titleCls}">3.${mvR.s3.name} (${mvR.s3.power})</span><span class="px-1 rounded border text-[9px] ${st3R.badgeCls}">${st3R.tag}</span></div>
                <div class="text-slate-400 text-[9px]">${mvR.s3.desc}</div>
              </div>`;
            })()}
            <button type="button" class="w-full py-1.5 rounded-lg font-black text-xs ${
              locked
                ? 'bg-slate-800 text-rose-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white shadow'
            }">
              ${locked ? `🔒 需基地科技 Tier ${spec.tier}` : (reclassTurns === 0 ? `⚡ 立即完成轉職 (${diffCost}G)` : `👑 確認轉職 (補 ${diffCost}G・需訓練 ${reclassTurns} 回合)`)}
            </button>
          `;

          if (!locked) {
            card.querySelector('button').addEventListener('click', () => {
              const infInQ = activeQueueRc.filter(it => it.spec.role !== 'vehicle').length;
              if (infInQ >= 4 && !HexWorld.fastBuildMode) {
                addHexLog(`⚠️ 基地步兵訓練佇列已滿 (${infInQ}/4)！請先結束回合或取消佇列項目。`, 'text-rose-400');
                Sfx.play('clink');
                return;
              }
              if (getActiveTeamGold() < diffCost) {
                addHexLog(`⚠️ 資金不足！轉職為 [${spec.code}] ${spec.name} 需補差價 ${diffCost}G！`, 'text-rose-400');
                Sfx.play('clink');
                return;
              }
              addActiveTeamGold(-diffCost);
              const targetUnit = activeHangarRc.splice(hangarIdx, 1)[0];
              const oldName = targetUnit.name;

              if (HexWorld.fastBuildMode) {
                applyReclassSpecToUnit(targetUnit, spec);
                activeHangarRc.push(targetUnit);
                Sfx.play('burst');
                addHexLog(`👑 【沙盒秒轉職完成】${oldName} 補差價 ${diffCost}G 轉職為 ${targetUnit.name}，已返回基地機庫待命！`, 'text-fuchsia-300 font-bold');
              } else {
                activeQueueRc.push({
                  factionKey: targetUnit.factionKey || activeFacRc,
                  spec,
                  turnsLeft: reclassTurns,
                  reclassFromUnit: targetUnit,
                  paidCost: diffCost
                });
                Sfx.play('shoot_light');
                addHexLog(
                  `👑 【機庫轉職排入佇列】${oldName} 支付差價 ${diffCost}G (不退費)，排入基地訓練佇列 (${reclassTurns} 回合後以 [${spec.code}] ${spec.name} 進入機庫)！`,
                  'text-fuchsia-300 font-bold'
                );
              }
              VerifyState.mark('v4_ranged');
              modal.classList.add('hidden');
              updateHexUi();
              renderBaseModalContent();
            });
          }
          gridEl.appendChild(card);
        });

        modal.classList.remove('hidden');
      }

      document.getElementById('btnCloseReclassModal').addEventListener('click', () => {
        document.getElementById('modalHangarReclass').classList.add('hidden');
      });

      document.getElementById('btnPromoteUnit').addEventListener('click', () => {
        const u = HexWorld.selectedUnit;
        if (!u || u.team !== getActivePlayerTeam()) return;
        if (u.isVehicle || u.isHero) {
          addHexLog(`⚠️ 專屬英雄與魔導載具不可轉職（英雄會隨故事關卡推進自動晉升階級並繼承等級）！`, 'text-amber-300 font-bold');
          return;
        }
        const activeBaseProm = getActiveBasePos();
        const activeHangarProm = getActiveTeamHangar();
        const distToBase = hexDistance(u, activeBaseProm);
        if (distToBase > 1) {
          addHexLog(`⚠️ 基地機庫轉職限制：請先將 ${u.name} 移至主基地 (${activeBaseProm.col},${activeBaseProm.row}) 或其相鄰格內，即可進入機庫任意轉職（免滿級、補差價、排回合）！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        if (activeHangarProm.length >= HexWorld.maxHangar) {
          addHexLog(`⚠️ 基地機庫已滿 (${activeHangarProm.length}/${HexWorld.maxHangar})，請先派駐機庫單位出陣！`, 'text-rose-400');
          return;
        }
        // 自動將該單位收納入基地機庫並開啟自由轉職視窗！
        HexWorld.units = HexWorld.units.filter(item => item.uid !== u.uid);
        u.moved = true;
        u.acted = true;
        u.enteredBaseTurn = HexWorld.turn;
        activeHangarProm.push(u);
        HexWorld.selectedUnit = null;
        hideHexCommandMenu();
        updateHexUi();
        openInBoardBaseModal();
        openHangarReclassModal(activeHangarProm.length - 1);
      });

      function showVictoryScreenModal(heroUnit, capturedBase) {
        const modal = document.getElementById('victoryScreenModal');
        if (!modal) return;
        // 先同步場上與機庫與車廂內所有存活英雄的最新等級與成長，並鎖定為「過關快照 (stageSnapshots)」供下一關繼承或重開使用
        HexWorld.units.forEach(u => {
          if (u.team === 'ally' && u.isHero) syncHeroProgressToCampaign(u);
          if (u.team === 'ally' && u.isVehicle && u.cargo) {
            u.cargo.forEach(p => { if (p.isHero) syncHeroProgressToCampaign(p); });
          }
        });
        HexWorld.hangar.forEach(u => {
          if (u.isHero) syncHeroProgressToCampaign(u);
        });
        if (HexWorld.gameMode === 'hero_story' && HexWorld.heroCampaign) {
          if (!HexWorld.heroCampaign.stageSnapshots) HexWorld.heroCampaign.stageSnapshots = {};
          const nextSt = (HexWorld.storyChapter || 1) + 1;
          HexWorld.heroCampaign.stageSnapshots[nextSt] = JSON.parse(JSON.stringify(HexWorld.heroCampaign.heroes || {}));
          HexWorld.heroCampaign.unlockedStage = Math.max(HexWorld.heroCampaign.unlockedStage || 1, nextSt);
        }

        const isP2Win = (HexWorld.gameMode === 'local_pvp' && capturedBase && capturedBase.type === 'ally_base');
        const winFacKey = isP2Win ? HexWorld.enemyFaction : HexWorld.faction;
        const facName = FACTIONS[winFacKey] ? FACTIONS[winFacKey].name : '勝方社團';
        const enemyFacName = FACTIONS[HexWorld.enemyFaction] ? FACTIONS[HexWorld.enemyFaction].name : '敵方社團';
        const titleEl = document.getElementById('victoryModalTitle');
        const heroEl = document.getElementById('victoryModalHeroText');
        const statsEl = document.getElementById('victoryModalStatsGrid');
        if (titleEl) {
          titleEl.textContent = `🏆 【${facName}】稱霸學園獲勝！`;
        }
        if (heroEl) {
          heroEl.textContent = `🎖️ 佔領功臣【${heroUnit.name} (Lv.${heroUnit.level})】於第 ${HexWorld.turn} 回合成功奪取【${capturedBase.name}】，徹底瓦解了${enemyFacName}的防線！`;
        }
        if (statsEl) {
          const allyUnits = HexWorld.units.filter(x => x.team === 'ally');
          const ownedTiles = HexWorld.tiles.filter(t => t.owner === 'ally' && t.income > 0).length;
          statsEl.innerHTML = `
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-slate-400 text-[10px]">決戰總回合數</div>
              <div class="text-amber-300 text-base font-black mt-0.5">TURN ${HexWorld.turn}</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-slate-400 text-[10px]">場上存活部隊</div>
              <div class="text-sky-300 text-base font-black mt-0.5">${allyUnits.length + HexWorld.hangar.length} 員</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-slate-400 text-[10px]">控制據點與基地</div>
              <div class="text-emerald-300 text-base font-black mt-0.5">${ownedTiles} 處</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-slate-400 text-[10px]">剩餘學園資金</div>
              <div class="text-fuchsia-300 text-base font-black mt-0.5">${HexWorld.gold} G</div>
            </div>
          `;
        }
        const heroBox = document.getElementById('victoryHeroInheritanceBox');
        const btnNextStage = document.getElementById('btnVictoryNextHeroStage');
        if (heroBox && btnNextStage) {
          if (HexWorld.gameMode === 'hero_story' && HexWorld.heroCampaign) {
            const routeCfg = HERO_CAMPAIGN_ROUTES[HexWorld.faction] || HERO_CAMPAIGN_ROUTES.sports;
            const curStage = HexWorld.storyChapter || 1;
            const hRecords = HexWorld.heroCampaign.heroes || {};
            heroBox.classList.remove('hidden');
            heroBox.innerHTML = `
              <div class="font-black text-amber-300 text-xs sm:text-sm flex items-center justify-between">
                <span>👑 社團四英雄跨關成長紀錄（100% 繼承至下一關）：</span>
                <span class="text-[10px] font-mono text-emerald-300">陣亡英雄將保留等級並於下關滿血回歸</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                ${routeCfg.heroes.map(hDef => {
                  const rec = hRecords[hDef.heroId] || { level: 1, exp: 0, bonusHp: 0, bonusAtk: 0, bonusDef: 0, survivedLastStage: true };
                  return `<div class="p-2 rounded-lg bg-slate-900 border border-amber-500/40 flex items-center justify-between text-[11px] font-mono">
                    <span class="font-bold text-white truncate">👑 ${hDef.title}・${hDef.heroName}</span>
                    <span class="text-amber-300 shrink-0">Lv.${rec.level} (HP+${rec.bonusHp} ATK+${rec.bonusAtk} DEF+${rec.bonusDef})</span>
                  </div>`;
                }).join('')}
              </div>
            `;
            if (curStage < 3) {
              btnNextStage.classList.remove('hidden');
              btnNextStage.textContent = `🚀 攜帶英雄繼承等級，前進第 ${curStage + 1} 關！`;
            } else {
              btnNextStage.classList.add('hidden');
              const HERO_EPILOGUES = {
                sports: '🏅 【豪體會稱霸結局】哨聲響徹全校！豪體會以壓倒性的熱血與球技統一各大社團，宣布每週三改為「全校自由對抗賽日」，操場從此燈火通明！',
                shrine: '⛩️ 【神樂組稱霸結局】櫻吹雪灑落學園鐘樓。神樂組在全校布下守護結界，古箏與太鼓之聲取代了喧囂，迎來既莊嚴又熱鬧的神社祭典紀元！',
                mech: '✨ 【極限 Cos 研稱霸結局】學園正式升格為「全年無休同人祭特區」！紙箱機甲與魔法少女巡遊校舍，四天王的決戰錄影創下校史最高播放紀錄！',
                prefect: '👑 【學生會稱霸結局】交響凱旋曲響徹禮堂！學生會以無懈可擊的秩序與星耀舞台統整學園，各大社團雖嘴上不服，卻也不得不承認這份王者實力！'
              };
              let allCleared = false;
              try {
                const badges = JSON.parse(localStorage.getItem('magic_hex_clear_badges_v32') || '{}');
                badges[HexWorld.faction] = true;
                localStorage.setItem('magic_hex_clear_badges_v32', JSON.stringify(badges));
                allCleared = ['sports', 'shrine', 'mech', 'prefect'].every(k => !!badges[k]);
                refreshTitleSaveSummary();
              } catch (e) {}
              const epiText = HERO_EPILOGUES[HexWorld.faction] || '';
              if (epiText) {
                heroBox.innerHTML += `<div class="mt-2 p-2.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-fuchsia-500/15 to-indigo-500/20 border border-amber-300/70 text-amber-100 text-xs leading-relaxed">${epiText}${allCleared ? '<div class="mt-1.5 font-black text-emerald-300">🌟 【全四社團制霸達成】你已打通全部 4 條英雄硬核路線，是名副其實的學園大戰略傳奇！</div>' : ''}</div>`;
              }
            }
          } else if (HexWorld.gameMode === 'story') {
            heroBox.classList.add('hidden');
            const curChapter = HexWorld.storyChapter || 1;
            if (curChapter < 3) {
              btnNextStage.classList.remove('hidden');
              btnNextStage.textContent = `🚀 前進經典戰役第 ${curChapter + 1} 章！`;
            } else {
              btnNextStage.classList.add('hidden');
            }
          } else {
            heroBox.classList.add('hidden');
            btnNextStage.classList.add('hidden');
          }
        }
        modal.classList.remove('hidden');
      }

      document.getElementById('btnVictoryNextHeroStage')?.addEventListener('click', () => {
        document.getElementById('victoryScreenModal').classList.add('hidden');
        const nextStage = Math.min(3, (HexWorld.storyChapter || 1) + 1);
        if (HexWorld.gameMode === 'story') {
          const presets = {
            1: { mode: 'story', chapter: 1, allyFaction: 'sports', enemyFaction: 'shrine', allyGold: 1600, enemyGold: 2000, allyTech: 2, enemyTech: 2 },
            2: { mode: 'story', chapter: 2, allyFaction: 'shrine', enemyFaction: 'mech', allyGold: 2600, enemyGold: 3600, allyTech: 2, enemyTech: 3 },
            3: { mode: 'story', chapter: 3, allyFaction: 'sports', enemyFaction: 'prefect', allyGold: 3600, enemyGold: 5200, allyTech: 2, enemyTech: 3 }
          };
          initHexWorld(presets[nextStage] || presets[3]);
        } else {
          initHexWorld({
            mode: 'hero_story',
            chapter: nextStage,
            allyFaction: HexWorld.faction,
            resetHeroCampaign: false
          });
        }
        HexWorld.hasActiveMatch = true;
        if (typeof syncResumeCurrentGameBtn === 'function') syncResumeCurrentGameBtn();
        saveTurnAutosave(false, { reason: 'turn_start' });
        Sfx.play('burst');
      });

      document.getElementById('btnVictoryContinuePlay').addEventListener('click', () => {
        document.getElementById('victoryScreenModal').classList.add('hidden');
      });
      document.getElementById('btnVictoryOpenStartMenu').addEventListener('click', () => {
        document.getElementById('victoryScreenModal').classList.add('hidden');
        document.getElementById('startMenuModal').classList.remove('hidden');
      });

      function executeUnitCapture(u) {
        if (!u || u.team !== getActivePlayerTeam() || u.acted) return;
        if (u.isVehicle) {
          addHexLog(`⚠️ 魔導載具 (${u.name}) 無法佔領據點，請派步兵執行！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        const activeTeam = getActivePlayerTeam();
        const activeFac = getActiveTeamFaction();
        const tile = getTileAt(u.col, u.row);
        const oppBasePos = isLocalPvp2PTurn() ? ALLY_BASE_POS : ENEMY_BASE_POS;
        const enemyBase = getTileAt(oppBasePos.col, oppBasePos.row);

        if (enemyBase && enemyBase.owner !== activeTeam && enemyBase.hp <= 0 && hexDistance(u, enemyBase) <= 1) {
          enemyBase.owner = activeTeam;
          enemyBase.hp = 600;
          u.col = enemyBase.col;
          u.row = enemyBase.row;
          u.acted = true;
          u.moved = true;
          HexWorld.victoryAchieved = true;
          gainUnitExp(u, 200);
          Sfx.play('burst');
          addHexLog(`🏆 【攻克敵方主基地】${u.name} 成功佔領已崩潰的【${enemyBase.name}】！${FACTIONS[activeFac].name}稱霸學園獲勝！`, 'text-amber-300 font-bold');
          updateHexUi();
          showVictoryScreenModal(u, enemyBase);
          return;
        }

        if (!tile || (tile.type !== 'facility' && tile.type !== 'sub_base')) {
          addHexLog(`⚠️ 必須站在中立/敵方據點上，或站在/相鄰於「HP 已歸 0 的敵方主基地」才能發動佔領！`, 'text-rose-400');
          return;
        }

        tile.owner = activeTeam;
        u.acted = true;
        u.moved = true;
        gainUnitExp(u, 50);
        Sfx.play('burst');
        addHexLog(`🚩 ${u.name} 成功將【${tile.name}】納入【${FACTIONS[activeFac].name}】勢力版圖！每回合產出 +${tile.income}G！`, 'text-emerald-400 font-bold');
        updateHexUi();
      }

      document.getElementById('btnCaptureHex').addEventListener('click', () => {
        executeUnitCapture(HexWorld.selectedUnit);
      });

      document.getElementById('btnDismissUnit').addEventListener('click', () => {
        const u = HexWorld.selectedUnit;
        if (!u || u.team !== getActivePlayerTeam()) return;
        if (u.isVehicle && u.cargo && u.cargo.length > 0) {
          addHexLog(`⚠️ 請先卸載車內的 ${u.cargo.length} 名步兵，再撤退載具！`, 'text-rose-400');
          Sfx.play('clink');
          return;
        }
        const hpRatio = u.hp / u.maxHp;
        const refund = Math.max(10, Math.round((u.cost || 200) * 0.35 * hpRatio));
        HexWorld.gold += refund;
        HexWorld.units = HexWorld.units.filter(item => item.uid !== u.uid);
        HexWorld.selectedUnit = null;
        hideHexCommandMenu();
        Sfx.play('shoot_light');
        addHexLog(`💸 執行戰術撤退：${u.name} 撤回並返還 ${refund}G 經費。`, 'text-amber-300');
        updateHexUi();
      });

      document.querySelectorAll('.faction-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const fKey = btn.getAttribute('data-faction');
          if (!FACTIONS[fKey]) return;
          HexWorld.faction = fKey;
          document.querySelectorAll('.faction-btn').forEach(b => {
            if (b.getAttribute('data-faction') === fKey) {
              b.className = 'faction-btn px-2 py-0.5 rounded bg-pink-600 text-white font-bold';
            } else {
              b.className = 'faction-btn px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold';
            }
          });
          document.getElementById('factionBonusText').textContent = `當前社團：${FACTIONS[fKey].desc}`;
          addHexLog(`🏳️ 切換我方社團陣營為【${FACTIONS[fKey].name}】！`, 'text-pink-300 font-bold');
          updateHexUi();
          renderBaseModalContent();
        });
      });

      function getTechUpgradeCost(currentTier) {
        if (currentTier <= 1) return 1800;
        if (currentTier === 2) return 3200;
        return 5400;
      }

      const handleUpgradeTech = () => {
        if (HexWorld.noProductionMode) {
          addHexLog(`🔒 【第一關・固定編制前哨戰】本關為固定編制戰術關卡，無需亦不可升級基地科技！`, 'text-amber-300 font-bold');
          Sfx.play('clink');
          return;
        }
        const maxCap = HexWorld.maxTechTierCap || 4;
        const curTech = getActiveTeamTech();
        if (curTech >= maxCap) {
          addHexLog(`✨ 本關卡基地科技上限為 Tier ${maxCap}（已達上限）！`, 'text-amber-300 font-bold');
          Sfx.play('clink');
          return;
        }
        if (curTech >= 4) {
          addHexLog('✨ 學園基地科技已達最高階 Tier 4！', 'text-amber-300');
          return;
        }
        const upgradeCost = getTechUpgradeCost(curTech);
        if (getActiveTeamGold() < upgradeCost) {
          addHexLog(`⚠️ 學園資金不足 (升級至 Tier ${curTech + 1} 需 ${upgradeCost}G)！請先佔領生錢據點與中立副基地累積資金！`, 'text-rose-400 font-bold');
          Sfx.play('clink');
          return;
        }
        addActiveTeamGold(-upgradeCost);
        setActiveTeamTech(curTech + 1);
        Sfx.play('burst');
        addHexLog(`🔬 【重大科技突破】耗資 ${upgradeCost}G 將基地科技升至 Tier ${curTech + 1}！已解鎖 T${curTech + 1} 世代王牌與重型載具！`, 'text-fuchsia-300 font-bold');
        updateHexUi();
        renderBaseModalContent();
      };
      document.getElementById('btnUpgradeTech').addEventListener('click', handleUpgradeTech);
      const btnUpBaseEl = document.getElementById('btnUpgradeTechInBase');
      if (btnUpBaseEl) btnUpBaseEl.addEventListener('click', handleUpgradeTech);

      function quickRecruitByCode(code) {
        const spec = getUnitSpec(getActiveTeamFaction(), code);
        enqueueUnitBuild(spec);
      }

      document.getElementById('btnRecruitT1Melee').addEventListener('click', () => quickRecruitByCode('T1-2'));
      document.getElementById('btnRecruitT2Assault').addEventListener('click', () => quickRecruitByCode('T2-1'));
      document.getElementById('btnRecruitT2Artillery').addEventListener('click', () => quickRecruitByCode('T2-3'));
      document.getElementById('btnRecruitT2Vehicle').addEventListener('click', () => quickRecruitByCode('T2-4'));
      document.getElementById('btnRecruitT3Bus').addEventListener('click', () => quickRecruitByCode('T3-4'));
      document.getElementById('btnRecruitT4Ace').addEventListener('click', () => quickRecruitByCode('T4-1'));
      document.getElementById('btnRecruitT4Railgun').addEventListener('click', () => quickRecruitByCode('T4-3'));
      document.getElementById('btnRecruitT4Fortress').addEventListener('click', () => quickRecruitByCode('T4-4'));

      // =====================================================================
      // 結束回合：經濟結算 + 基地生產佇列推進入機庫(上限7) + 基地修復 + 車廂急救 + 敵方AI
      // =====================================================================
      let enemyTurnTimers = [];
      function clearEnemyTurnTimers() {
        enemyTurnTimers.forEach(t => clearTimeout(t));
        enemyTurnTimers = [];
      }
      function scheduleEnemyTurnStep(fn, delayMs) {
        const enemyCount = (HexWorld && HexWorld.units) ? HexWorld.units.filter(u => u.team === 'enemy').length : 6;
        const speedMult = enemyCount >= 18 ? 0.25 : (enemyCount >= 10 ? 0.5 : 1.0);
        const effDelay = Math.max(45, Math.round(delayMs * speedMult));
        const tid = setTimeout(() => {
          enemyTurnTimers = enemyTurnTimers.filter(x => x !== tid);
          fn();
        }, effDelay);
        enemyTurnTimers.push(tid);
        return tid;
      }

      document.getElementById('btnEndTurn').addEventListener('click', () => {
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          addHexLog('⚔️ 【2.5D 戰鬥進行中】已鎖定結束回合，請先完成戰鬥結算！', 'text-amber-300 font-bold');
          return;
        }
        if (isMandatoryEnemyEngagementActive()) {
          Sfx.play('clink');
          addHexLog('🚨 【敵軍突襲強制接戰】請先完成當前的敵軍突襲迎擊戰，不可結束回合跳過！', 'text-rose-400 font-bold');
          renderEngagementPreview(HexWorld.pendingEngagement, true);
          return;
        }
        if (HexWorld.isEnemyTurnRunning) {
          Sfx.play('clink');
          addHexLog('⏳ 【敵方回合進行中】敵方部隊正在依序行動，請稍候！', 'text-amber-300 font-bold');
          return;
        }
        const actingUnit = getUnfinishedActingAllyUnit();
        if (actingUnit) {
          Sfx.play('clink');
          addHexLog(`⚠️ 【尚有行動中單位未待機】${actingUnit.name} 已移動但尚未按下「⏸️ 待機」！請先完成待機或悔棋再結束回合！`, 'text-amber-300 font-bold');
          selectHex(actingUnit.col, actingUnit.row, true, true);
          return;
        }
        hideHexCommandMenu();
        setHexActionMode(null);

        function settleBuildQueueForTeam(team) {
          const isEnemy = team === 'enemy';
          const queue = isEnemy ? (HexWorld.enemyBuildQueue = HexWorld.enemyBuildQueue || []) : HexWorld.buildQueue;
          const hangar = isEnemy ? HexWorld.enemyHangar : HexWorld.hangar;
          const basePos = isEnemy ? ENEMY_BASE_POS : ALLY_BASE_POS;
          for (let i = queue.length - 1; i >= 0; i--) {
            const item = queue[i];
            item.turnsLeft -= 1;
            if (item.turnsLeft <= 0 && hangar.length < HexWorld.maxHangar) {
              if (item.reclassFromUnit) {
                const vet = item.reclassFromUnit;
                const oldName = vet.name;
                applyReclassSpecToUnit(vet, item.spec);
                hangar.push(vet);
                queue.splice(i, 1);
                addHexLog(isEnemy
                  ? `🔴 【2P 紅方轉職完成進駐機庫】${oldName} 已轉職為 ${vet.name} (完整繼承成長 DEF+${vet.bonusDef || 0})，進入紅方機庫！`
                  : `👑 【轉職改裝完成進駐機庫】${oldName} 已完成訓練轉職為 ${vet.name} (完整繼承成長 DEF+${vet.bonusDef || 0})，進入基地機庫待命！`,
                  isEnemy ? 'text-rose-300 font-bold' : 'text-fuchsia-300 font-bold');
              } else {
                const built = createHexUnitFromSpec(item.factionKey, item.spec, basePos.col, basePos.row, team);
                hangar.push(built);
                queue.splice(i, 1);
                addHexLog(isEnemy
                  ? `🔴 【2P 紅方生產完成進駐機庫】${built.name} 已進入紅方基地機庫 (${hangar.length}/${HexWorld.maxHangar})！`
                  : `🚀 【生產完成進駐機庫】${built.name} 已進入主基地機庫 (${hangar.length}/${HexWorld.maxHangar})！`,
                  isEnemy ? 'text-rose-300 font-bold' : 'text-cyan-300 font-bold');
              }
            }
          }
        }

        function healHangarAndCargoForTeam(team) {
          const isEnemy = team === 'enemy';
          const hList = isEnemy ? HexWorld.enemyHangar : HexWorld.hangar;
          let healedHangarCount = 0;
          let resuppliedHangarCount = 0;
          (hList || []).forEach(hUnit => {
            const healAmt = Math.round(hUnit.maxHp * 0.50);
            if (hUnit.hp < hUnit.maxHp) {
              hUnit.hp = Math.min(hUnit.maxHp, hUnit.hp + healAmt);
              healedHangarCount++;
            }
            if (hUnit.maxAmmo && hUnit.ammo < hUnit.maxAmmo) {
              hUnit.ammo = hUnit.maxAmmo;
              resuppliedHangarCount++;
            }
            if (hUnit.canArtillery && hUnit.maxMapShells && hUnit.mapShells < hUnit.maxMapShells) {
              hUnit.mapShells = hUnit.maxMapShells;
              resuppliedHangarCount++;
            }
          });
          if (!isEnemy && (healedHangarCount > 0 || resuppliedHangarCount > 0)) {
            addHexLog(`🏫💚 【基地機庫後勤整備】機庫內待命單位已恢復 50% HP 並回滿必殺技與火砲彈藥！`, 'text-teal-300 font-bold');
          } else if (isEnemy && HexWorld.gameMode === 'local_pvp' && (healedHangarCount > 0 || resuppliedHangarCount > 0)) {
            addHexLog(`🏫🔴 【2P 紅方機庫後勤整備】紅方機庫待命單位已恢復 50% HP 並回滿必殺技與火砲彈藥！`, 'text-rose-300 font-bold');
          }

          let healedCount = 0;
          let resuppliedCargoCount = 0;
          HexWorld.units.forEach(u => {
            if (u.team === team && u.isVehicle && u.cargo && u.cargo.length > 0) {
              u.cargo.forEach(passenger => {
                const healAmt = Math.round(passenger.maxHp * 0.50);
                if (passenger.hp < passenger.maxHp) {
                  passenger.hp = Math.min(passenger.maxHp, passenger.hp + healAmt);
                  healedCount++;
                }
                if (passenger.maxAmmo && passenger.ammo < passenger.maxAmmo) {
                  passenger.ammo = passenger.maxAmmo;
                  resuppliedCargoCount++;
                }
                if (passenger.canArtillery && passenger.maxMapShells && passenger.mapShells < passenger.maxMapShells) {
                  passenger.mapShells = passenger.maxMapShells;
                  resuppliedCargoCount++;
                }
              });
            }
          });
          if (!isEnemy && (healedCount > 0 || resuppliedCargoCount > 0)) {
            addHexLog(`🏥🚌 【魔導載具車廂後勤】車內搭乘單位已恢復 50% HP 並回滿必殺技與火砲彈藥！`, 'text-cyan-300 font-bold');
          } else if (isEnemy && HexWorld.gameMode === 'local_pvp' && (healedCount > 0 || resuppliedCargoCount > 0)) {
            addHexLog(`🏥🔴 【2P 紅方載具車廂後勤】紅方車內搭乘單位已恢復 50% HP 並回滿必殺技與火砲彈藥！`, 'text-rose-300 font-bold');
          }
        }

        // 本地雙人 PvP 對稱結算：每方只結算自己的佇列/機庫/車廂與回合領地收入/砲兵補給/基地回血
        if (HexWorld.gameMode === 'local_pvp') {
          const finishingTeam = HexWorld.activeTeam === 'enemy' ? 'enemy' : 'ally';
          settleBuildQueueForTeam(finishingTeam);
          healHangarAndCargoForTeam(finishingTeam);

          if (finishingTeam === 'ally') {
            HexWorld.activeTeam = 'enemy';
            let p2Inc = 0;
            HexWorld.tiles.forEach(t => {
              if (t.owner === 'enemy') p2Inc += (t.income || 0);
              if (t.type === 'enemy_base' && t.hp > 0 && t.hp < t.maxHp) {
                t.hp = Math.min(t.maxHp, t.hp + 60);
              }
            });
            HexWorld.enemyGold = (HexWorld.enemyGold || 0) + p2Inc;
            HexWorld.enemyHangar.forEach(hu => {
              hu.moved = false;
              hu.acted = false;
              hu.enteredBaseTurn = undefined;
              hu.justDeployed = false;
            });
            HexWorld.units.forEach(u => {
              if (u.team === 'enemy') {
                u.moved = false;
                u.acted = false;
                u.justDeployed = false;
                u.spawnLock = false;
                u.boardedThisTurn = false;
                u.waitingToEngageUid = null;
                u.engagedIn25DThisTurn = false;
                u.prevCol = undefined;
                u.prevRow = undefined;
                if (u.canArtillery && u.mapShells < u.maxMapShells && canUnitResupplyShells(u)) {
                  u.mapShells = u.maxMapShells;
                  addHexLog(`📦 【2P 紅方後勤補給】${u.name} 位於基地/載具旁，自動補滿長程作戰砲彈 (${u.mapShells}/${u.maxMapShells})！`, 'text-rose-300');
                }
              }
            });
            addHexLog(`🔴 【輪到 2P 紅方回合】紅方獲得領地收入 +${p2Inc}G！請 2P 操作紅方部隊！`, 'text-rose-300 font-black');
            Sfx.play('burst');
            updateHexUi();
            renderBaseModalContent();
            renderHexMap();
            saveTurnAutosave(false, { reason: 'turn_start' });
          } else {
            HexWorld.activeTeam = 'ally';
            HexWorld.turn += 1;
            let p1Inc = 0;
            HexWorld.tiles.forEach(t => {
              if (t.owner === 'ally') p1Inc += (t.income || 0);
              if (t.type === 'ally_base' && t.hp > 0 && t.hp < t.maxHp) {
                t.hp = Math.min(t.maxHp, t.hp + 60);
              }
            });
            HexWorld.gold = (HexWorld.gold || 0) + p1Inc;
            HexWorld.hangar.forEach(hu => {
              hu.moved = false;
              hu.acted = false;
              hu.enteredBaseTurn = undefined;
              hu.justDeployed = false;
            });
            HexWorld.units.forEach(u => {
              if (u.team === 'ally') {
                u.moved = false;
                u.acted = false;
                u.justDeployed = false;
                u.spawnLock = false;
                u.boardedThisTurn = false;
                u.waitingToEngageUid = null;
                u.engagedIn25DThisTurn = false;
                u.prevCol = undefined;
                u.prevRow = undefined;
                if (u.canArtillery && u.mapShells < u.maxMapShells && canUnitResupplyShells(u)) {
                  u.mapShells = u.maxMapShells;
                  addHexLog(`📦 【1P 藍方後勤補給】${u.name} 位於基地/載具旁，自動補滿長程作戰砲彈 (${u.mapShells}/${u.maxMapShells})！`, 'text-emerald-300');
                }
              }
            });
            addHexLog(`🔵 【TURN ${HexWorld.turn}・輪到 1P 藍方回合】藍方獲得領地收入 +${p1Inc}G！`, 'text-sky-300 font-black');
            Sfx.play('burst');
            updateHexUi();
            renderBaseModalContent();
            renderHexMap();
            saveTurnAutosave(false, { reason: 'turn_start' });
          }
          return;
        }

        // 單人模式：先結算我方基地生產佇列倒數與雙方機庫/車廂後勤（讓剛完工的單位可立即進駐機庫參與守城協防）
        settleBuildQueueForTeam('ally');
        healHangarAndCargoForTeam('ally');
        healHangarAndCargoForTeam('enemy');
        runEnemyStrategicTurnAI();
      });

      function finishEnemyTurnAndStartPlayerTurn() {
        clearEnemyTurnTimers();
        HexWorld.isEnemyTurnRunning = false;
        HexWorld.currentActingEnemyUid = null;
        HexWorld.enemyTurnQueue = [];
        const banner = document.getElementById('hexActionModeBanner');
        if (banner) banner.classList.add('hidden');
        const btnEnd = document.getElementById('btnEndTurn');
        if (btnEnd) {
          btnEnd.disabled = false;
          btnEnd.classList.remove('opacity-50', 'cursor-not-allowed');
        }

        HexWorld.turn += 1;
        let turnIncome = 0;
        HexWorld.tiles.forEach(t => {
          if (t.owner === 'ally') turnIncome += t.income;
          if ((t.type === 'ally_base' || t.type === 'enemy_base') && t.hp > 0 && t.hp < t.maxHp) {
            t.hp = Math.min(t.maxHp, t.hp + 60);
            VerifyState.mark('v5_otg');
          }
        });
        HexWorld.gold += turnIncome;

        HexWorld.hangar.forEach(hu => {
          hu.moved = false;
          hu.acted = false;
          hu.enteredBaseTurn = undefined;
          hu.justDeployed = false;
        });
        HexWorld.enemyHangar.forEach(hu => {
          hu.moved = false;
          hu.acted = false;
          hu.enteredBaseTurn = undefined;
          hu.justDeployed = false;
        });
        HexWorld.units.forEach(u => {
          u.moved = false;
          u.acted = false;
          u.spawnLock = false;
          u.justDeployed = false;
          u.boardedThisTurn = false;
          u.waitingToEngageUid = null;
          u.engagedIn25DThisTurn = false;
          u.prevCol = undefined;
          u.prevRow = undefined;
          if (u.team === 'ally' && u.canArtillery && u.mapShells < u.maxMapShells && canUnitResupplyShells(u)) {
            u.mapShells = u.maxMapShells;
            addHexLog(`📦 【回合後勤補給】${u.name} 位於基地/載具旁，自動補滿長程作戰砲彈 (${u.mapShells}/${u.maxMapShells})！`, 'text-emerald-300');
          }
        });

        Sfx.play('shoot_light');
        addHexLog(`🌙 敵方行動結束，進入第 ${HexWorld.turn} 回合（我方行動）！據點產出 +${turnIncome}G，基地機庫待命：${HexWorld.hangar.length}/${HexWorld.maxHangar} 名！`, 'text-emerald-300 font-bold');
        updateHexUi();
        renderBaseModalContent();
        saveTurnAutosave(false, { reason: 'turn_start' });
      }

      function updateEnemyTurnBanner(text) {
        // 【V11.7 修正】敵方回合不再彈出附帶「取消行動」的 #hexActionModeBanner，避免遮擋接戰預覽框與地圖
        const banner = document.getElementById('hexActionModeBanner');
        if (banner) banner.classList.add('hidden');
        const statusEl = document.getElementById('hexStatusBanner');
        if (statusEl && text) statusEl.textContent = text;
      }

      // 【V11.2 新增】單位實戰戰力評估（造價/階級 × 血量權重 × 等級加成 × 載具折減）
      function evaluateV91UnitPower(u) {
        if (!u || u.hp <= 0) return 0;
        const baseVal = u.cost || ((u.tier || 1) * 180);
        const hpRatio = Math.max(0.1, u.hp / Math.max(1, u.maxHp));
        const hpFactor = 0.40 + 0.60 * hpRatio;
        const lvFactor = 1 + ((u.level || 1) - 1) * 0.12;
        const vehFactor = u.isVehicle ? 0.45 : 1.0;
        return baseVal * hpFactor * lvFactor * vehFactor;
      }

      // 【V11.2 修正】評估敵軍對指定我方目標發動 7 格會戰的「攻守先發戰力比」與積極進攻／防送頭門檻
      function evaluateEnemyEngagementDecision(attacker, targetAlly, attackHex = null, includeConverging = false) {
        // 關鍵修正：若單位尚未貼鄰目標，自動模擬其推進至目標鄰格後的 7 格戰力，避免原本遠處誤算成 attPower=0 導致全員龜縮！
        let virtPos = attackHex;
        if (!virtPos && hexDistance(attacker, targetAlly) > 1) {
          const adjList = getNeighbors(targetAlly.col, targetAlly.row);
          const bestAdj = adjList
            .filter(h => !getUnitAt(h.col, h.row) && !isHexBlockedByEnemy(h.col, h.row, 'enemy'))
            .sort((a, b) => hexDistance(attacker, a) - hexDistance(attacker, b))[0] || adjList[0];
          virtPos = bestAdj ? { col: bestAdj.col, row: bestAdj.row } : { col: targetAlly.col, row: targetAlly.row };
        }

        const simPlan = buildSevenHexEngagement(attacker, targetAlly, virtPos);
        const caps = getEngagementSlotCaps(simPlan);

        // 若為移動前評估（includeConverging=true），將本回合佇列中「一步可趕來合圍」的友軍戰力一併納入推演，避免先動隊友不敢貼臉！
        let enemyPool = [...simPlan.enemies];
        if (includeConverging && Array.isArray(HexWorld.enemyTurnQueue) && HexWorld.enemyTurnQueue.length > 0) {
          const existingUids = new Set(enemyPool.map(u => u.uid));
          HexWorld.enemyTurnQueue.forEach(uid => {
            if (existingUids.has(uid)) return;
            const mate = HexWorld.units.find(u => u.uid === uid && u.team === 'enemy' && u.hp > 0 && !u.acted && !u.justDeployed && !isUnitArtilleryPreferred(u));
            if (mate && hexDistance(mate, targetAlly) <= (mate.moveRange || 3) + 1) {
              enemyPool.push(mate);
              existingUids.add(uid);
            }
          });
          sortEngagementRoster(enemyPool, attacker.uid);
        }

        const attStarters = enemyPool.slice(0, caps.enemyCap);
        const defStarters = simPlan.allies.slice(0, caps.allyCap);
        const attPower = attStarters.reduce((s, u) => s + evaluateV91UnitPower(u), 0);
        const defPower = Math.max(1, defStarters.reduce((s, u) => s + evaluateV91UnitPower(u), 0));
        const ratio = attPower / defPower;

        // 基礎開戰門檻下調至 0.72（勢均力敵或略遜都能果斷開戰，僅擋掉明顯 1 打 3/4 送頭）
        let threshold = 0.72;
        let reason = 'normal';

        // 防龜縮 1：目標為殘血收頭、脆皮載具或砲兵 → 降門檻至 0.48
        if ((targetAlly.hp / Math.max(1, targetAlly.maxHp)) <= 0.40 || targetAlly.isVehicle || targetAlly.role === 'artillery') {
          threshold = Math.min(threshold, 0.48);
          reason = 'soft_target';
        }
        // 防龜縮 2：主基地保衛戰（距離敵方主基地 <= 5 格）→ 降門檻至 0.45 死守反擊
        if (hexDistance(targetAlly, ENEMY_BASE_POS) <= 5) {
          threshold = Math.min(threshold, 0.45);
          reason = 'base_defense';
        }
        // 防龜縮 3：剛被打掉血還沒反擊、上回合已經集結卡位過、或處於玩家砲兵射程危險區 → 拒絕連續龜縮，降門檻至 0.50
        const wasPoked = (attacker.lastTurnHp !== undefined && attacker.hp < attacker.lastTurnHp);
        const inAllyArtilleryDanger = HexWorld.units.some(a =>
          a.team === 'ally' && a.hp > 0 && a.canArtillery && a.artilleryRange &&
          (a.mapShells === undefined || a.mapShells > 0) &&
          (() => {
            const d = hexDistance(attacker, a);
            return d >= (a.artilleryRange[0] || 2) && d <= (a.artilleryRange[1] || 3);
          })()
        );
        if (wasPoked || inAllyArtilleryDanger || attacker.stagedLastTurn) {
          threshold = Math.min(threshold, 0.50);
          reason = 'anti_poke';
        }
        // 防龜縮 4：周圍 4 格內已無其他友軍可來集結 → 降門檻至 0.55 直接換血
        const nearbyReinforcements = HexWorld.units.filter(o =>
          o.team === 'enemy' && o.uid !== attacker.uid && o.hp > 0 && !o.isVehicle && hexDistance(o, attacker) <= 4
        ).length;
        if (nearbyReinforcements === 0 && (attacker.hp / Math.max(1, attacker.maxHp)) > 0.40) {
          threshold = Math.min(threshold, 0.55);
          reason = 'no_reinforce';
        }

        return {
          shouldAttack: ratio >= threshold,
          ratio,
          threshold,
          reason,
          attPower,
          defPower,
          nearbyReinforcements
        };
      }

      // 【V11.2 新增】敵方載具卸載已回滿血（>= 80% HP）且非當回合上車的乘客
      function tryEnemyVehicleUnloadHealedCargo(veh) {
        if (!veh || !veh.isVehicle || !Array.isArray(veh.cargo) || veh.cargo.length === 0) return 0;
        let unloaded = 0;
        for (let i = veh.cargo.length - 1; i >= 0; i--) {
          const p = veh.cargo[i];
          if (!p || p.boardedTurn === HexWorld.turn) continue;
          if ((p.hp / Math.max(1, p.maxHp)) < 0.80) continue;
          const emptyAdj = getNeighbors(veh.col, veh.row)
            .filter(h => getTileAt(h.col, h.row) && !getUnitAt(h.col, h.row) && !isHexBlockedByEnemy(h.col, h.row, 'enemy'))
            .sort((a, b) => hexDistance(a, ALLY_BASE_POS) - hexDistance(b, ALLY_BASE_POS));
          if (emptyAdj.length === 0) break;
          const spot = emptyAdj[0];
          veh.cargo.splice(i, 1);
          p.col = spot.col;
          p.row = spot.row;
          p.moved = true;
          p.acted = true;
          p.justDeployed = false;
          p.boardedTurn = undefined;
          HexWorld.units.push(p);
          unloaded++;
          addHexLog(`📤🚌 【敵方載具醫護卸載】${p.name} 已於 ${veh.name} 車內恢復至 HP ${p.hp}/${p.maxHp}，於 (${spot.col},${spot.row}) 重返前線！`, 'text-rose-300');
        }
        return unloaded;
      }

      function runEnemyStrategicTurnAI() {
        clearEnemyTurnTimers();
        HexWorld.isEnemyTurnRunning = true;
        HexWorld.currentActingEnemyUid = null;
        const btnEnd = document.getElementById('btnEndTurn');
        if (btnEnd) {
          btnEnd.disabled = true;
          btnEnd.classList.add('opacity-50', 'cursor-not-allowed');
        }

        const eFac = HexWorld.enemyFaction || 'prefect';

        // 【V11.2 智慧行動佇列順序】：1.砲兵先轟炸軟化 → 2.有滿血乘客的載具先卸載支援 → 3.主力近戰/遠攻/刺客圍毆 → 4.偵察兵搶點與收尾
        const getAiQueuePriority = (u) => {
          if (isUnitArtilleryPreferred(u)) return 0;
          if (u.isVehicle && u.cargo && u.cargo.some(p => p.boardedTurn !== HexWorld.turn && p.hp >= p.maxHp * 0.80)) return 1;
          if (u.hp / Math.max(1, u.maxHp) <= 0.35 && !u.isVehicle) return 2; // 殘血先撤，騰出前線格子不擋隊友
          if (u.role === 'scout') return 4;
          if (u.isVehicle) return 5;
          return 3;
        };

        const activeEnemies = HexWorld.units
          .filter(u => u.team === 'enemy' && u.hp > 0)
          .sort((a, b) => {
            const pDiff = getAiQueuePriority(a) - getAiQueuePriority(b);
            if (pDiff !== 0) return pDiff;
            return hexDistance(a, ALLY_BASE_POS) - hexDistance(b, ALLY_BASE_POS);
          });
        activeEnemies.forEach(e => {
          e.moved = false;
          e.acted = false;
          e.justDeployed = false;
          e.waitingToEngageUid = null;
          e.engagedIn25DThisTurn = false;
        });
        HexWorld.enemyTurnQueue = activeEnemies.map(e => e.uid);

        if (HexWorld.noProductionMode) {
          while (HexWorld.enemyHangar.length < 7 && HexWorld.stageEnemyReinforcements && HexWorld.stageEnemyReinforcements.length > 0) {
            HexWorld.enemyHangar.push(HexWorld.stageEnemyReinforcements.shift());
          }
          const findEnemySpawnSpot = () => {
            const ring1 = [ENEMY_BASE_POS, ...getNeighbors(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row)]
              .filter(h => getTileAt(h.col, h.row) && !getUnitAt(h.col, h.row))
              .sort((a, b) => hexDistance(a, ALLY_BASE_POS) - hexDistance(b, ALLY_BASE_POS));
            if (ring1.length > 0) return ring1[0];
            const ring2 = HexWorld.tiles
              .filter(t => hexDistance(t, ENEMY_BASE_POS) === 2 && !(t.col === ALLY_BASE_POS.col && t.row === ALLY_BASE_POS.row) && !getUnitAt(t.col, t.row))
              .sort((a, b) => hexDistance(a, ALLY_BASE_POS) - hexDistance(b, ALLY_BASE_POS));
            return ring2.length > 0 ? { col: ring2[0].col, row: ring2[0].row } : null;
          };
          let deployedThisTurn = 0;
          while (HexWorld.enemyHangar.length > 0 && deployedThisTurn < 5) {
            // 優先出擊已回滿血 (>=75%) 的機庫單位，傷兵留在機庫繼續回血
            const readyIdx = HexWorld.enemyHangar.findIndex(hu => (hu.hp / Math.max(1, hu.maxHp)) >= 0.75);
            if (readyIdx < 0) break;
            const spSpot = findEnemySpawnSpot();
            if (!spSpot) break;
            const [spawned] = HexWorld.enemyHangar.splice(readyIdx, 1);
            spawned.col = spSpot.col;
            spawned.row = spSpot.row;
            spawned.moved = true;
            spawned.acted = true;
            spawned.justDeployed = true;
            spawned.spawnLock = true;
            HexWorld.units.push(spawned);
            deployedThisTurn++;
          }
          if (deployedThisTurn > 0) {
            const remPool = HexWorld.enemyHangar.length + (HexWorld.stageEnemyReinforcements ? HexWorld.stageEnemyReinforcements.length : 0);
            addHexLog(`🚨 敵方從後備梯隊派駐 ${deployedThisTurn} 支單位於主基地周圍出陣待機（敵方剩餘未上場後備：${remPool} 員）！`, 'text-rose-300');
          }
          while (HexWorld.enemyHangar.length < 7 && HexWorld.stageEnemyReinforcements && HexWorld.stageEnemyReinforcements.length > 0) {
            HexWorld.enemyHangar.push(HexWorld.stageEnemyReinforcements.shift());
          }
        } else {
          // 【標準/高難度經濟模式】：結算敵方每回合收入、升級科技、針對性反制招募與副基地波次增援
          const isHeroHighStageIncome = (HexWorld.gameMode === 'hero_story' && HexWorld.storyChapter >= 2);
          let enemyIncome = isHeroHighStageIncome ? 300 : 150;
          HexWorld.tiles.forEach(t => {
            if (t.owner === 'enemy') enemyIncome += (t.income || 0);
          });
          HexWorld.enemyGold = (HexWorld.enemyGold || 0) + enemyIncome;

          const maxCap = HexWorld.maxTechTierCap || 4;
          const eUpgradeCost = getTechUpgradeCost(HexWorld.enemyTechTier || 1);
          if ((HexWorld.enemyTechTier || 1) < maxCap && HexWorld.enemyGold >= eUpgradeCost + 800) {
            HexWorld.enemyGold -= eUpgradeCost;
            HexWorld.enemyTechTier = (HexWorld.enemyTechTier || 1) + 1;
            addHexLog(`🚨 【敵方科技突破】${FACTIONS[eFac].name} 投入 ${eUpgradeCost}G 將敵基地升至 Tier ${HexWorld.enemyTechTier}！`, 'text-rose-400 font-bold');
          }

          const isHeroHighStage = (HexWorld.gameMode === 'hero_story' && HexWorld.storyChapter >= 2);
          const maxEnemyOnMap = isHeroHighStage ? (HexWorld.storyChapter === 3 ? 28 : 22) : 16;
          const maxDeployPerTurn = isHeroHighStage ? 3 : 2;

          // 【V11.2 針對性反制招募】：依我方陣容補強砲兵/刺客/偵察或後勤載具
          const playerLive = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0);
          const playerTanks = playerLive.filter(u => u.role === 'cc').length;
          const playerArt = playerLive.filter(u => u.role === 'artillery').length;

          for (let rLoop = 0; rLoop < maxDeployPerTurn; rLoop++) {
            const currentEnemies = HexWorld.units.filter(u => u.team === 'enemy');
            const enemyVehCount = currentEnemies.filter(u => u.isVehicle).length + HexWorld.enemyHangar.filter(u => u.isVehicle).length;
            if (HexWorld.enemyHangar.length < 6 && currentEnemies.length + HexWorld.enemyHangar.length < maxEnemyOnMap + 4) {
              const unlockedSpecs = FACTIONS[eFac].roster.filter(r => r.tier <= (HexWorld.enemyTechTier || 1) && r.cost <= HexWorld.enemyGold);
              if (unlockedSpecs.length > 0) {
                unlockedSpecs.sort((a, b) => {
                  const scoreSpec = (sp) => {
                    let s = sp.tier * 100 + sp.cost * 0.08;
                    if (playerTanks >= 2 && (sp.role === 'artillery' || sp.role === 'assassin')) s += 85;
                    if (playerArt >= 2 && (sp.role === 'assassin' || sp.role === 'scout')) s += 75;
                    if (enemyVehCount < 1 && currentEnemies.length >= 4 && sp.isVehicle) s += 95;
                    return s;
                  };
                  return scoreSpec(b) - scoreSpec(a);
                });
                const pick = unlockedSpecs[Math.floor(Math.random() * Math.min(3, unlockedSpecs.length))];
                HexWorld.enemyGold -= pick.cost;
                HexWorld.enemyHangar.push(createHexUnitFromSpec(eFac, pick, ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 'enemy'));
              }
            }
          }

          let deployedThisTurn = 0;
          while (HexWorld.enemyHangar.length > 0 && deployedThisTurn < maxDeployPerTurn && HexWorld.units.filter(u => u.team === 'enemy').length < maxEnemyOnMap) {
            // 僅派駐血量 >= 75% 的健康單位出陣，殘血撤退傷兵留在機庫修滿！
            const readyIdx = HexWorld.enemyHangar.findIndex(hu => (hu.hp / Math.max(1, hu.maxHp)) >= 0.75);
            if (readyIdx < 0) break;
            const baseNeighbors = [ENEMY_BASE_POS, ...getNeighbors(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row)]
              .filter(h => !getUnitAt(h.col, h.row))
              .sort((a, b) => hexDistance(a, ALLY_BASE_POS) - hexDistance(b, ALLY_BASE_POS));
            if (baseNeighbors.length === 0) break;
            const sp = baseNeighbors[0];
            const [spawned] = HexWorld.enemyHangar.splice(readyIdx, 1);
            spawned.col = sp.col;
            spawned.row = sp.row;
            spawned.moved = true;
            spawned.acted = true;
            spawned.justDeployed = true;
            spawned.spawnLock = true;
            HexWorld.units.push(spawned);
            deployedThisTurn++;
            addHexLog(`🚨 敵方【${FACTIONS[eFac].name}】派駐 ${spawned.name} 於 (${sp.col},${sp.row}) 出陣待機（出擊當回合強制待機）！`, 'text-rose-300');
          }

          // 【V11.2 調整】移除副基地每 3 回合憑空刷兵，所有敵軍皆由主基地正規招募與機庫派駐
        }

        addHexLog(`🔴 【敵方回合開始】${FACTIONS[eFac].name} 共 ${HexWorld.enemyTurnQueue.length} 支敵軍部隊開始依序行動...`, 'text-rose-400 font-bold');
        updateEnemyTurnBanner(`🔴 敵方回合開始：共 ${HexWorld.enemyTurnQueue.length} 支部隊準備依序行動...`);
        updateHexUi();

        scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 480);
      }

      function isUnitArtilleryPreferred(u) {
        return !!(u && u.canArtillery && (u.role === 'artillery' || u.isVehicle) && (u.mapShells === undefined || u.mapShells > 0));
      }

      function processNextEnemyUnitInTurn() {
        if (!HexWorld.isEnemyTurnRunning || HexWorld.victoryAchieved) return;
        if (HexWorld.pendingEngagement || GameState.isHexLinkedBattle) return;

        let eUnit = null;
        while (HexWorld.enemyTurnQueue && HexWorld.enemyTurnQueue.length > 0) {
          const nextUid = HexWorld.enemyTurnQueue.shift();
          const candidate = HexWorld.units.find(u => u.uid === nextUid && u.team === 'enemy' && u.hp > 0 && !u.acted && !u.justDeployed);
          if (candidate) {
            eUnit = candidate;
            break;
          }
        }

        // 【保底合圍開戰檢查】：全部敵軍走位完畢後，檢查貼鄰單位是否已達戰力比門檻（避免送頭，同時不漏掉合圍收割）
        if (!eUnit) {
          const liveAlliesForCheck = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0);
          const waitingAttackers = HexWorld.units.filter(u =>
            u.team === 'enemy' &&
            u.hp > 0 &&
            !u.justDeployed &&
            !isUnitArtilleryPreferred(u) &&
            !u.engagedIn25DThisTurn &&
            liveAlliesForCheck.some(a => hexDistance(u, a) === 1)
          );
          for (let wi = 0; wi < waitingAttackers.length; wi++) {
            const waitingAttacker = waitingAttackers[wi];
            const adjAllies = liveAlliesForCheck.filter(a => hexDistance(waitingAttacker, a) === 1);
            // 挑戰力比最高的鄰近目標
            let bestTarget = null;
            let bestDecision = null;
            adjAllies.forEach(a => {
              const dec = evaluateEnemyEngagementDecision(waitingAttacker, a);
              if (dec.shouldAttack && (!bestDecision || dec.ratio > bestDecision.ratio)) {
                bestDecision = dec;
                bestTarget = a;
              }
            });
            if (bestTarget && bestDecision) {
              waitingAttacker.waitingToEngageUid = null;
              waitingAttacker.engagedIn25DThisTurn = true;
              waitingAttacker.acted = true;
              const plan = buildSevenHexEngagement(waitingAttacker, bestTarget);
              if (plan.enemies) plan.enemies.forEach(eu => { eu.engagedIn25DThisTurn = true; eu.waitingToEngageUid = null; });
              HexWorld.pendingEngagement = plan;
              HexCamera.focusOnHex(bestTarget.col, bestTarget.row);
              const enemyCountInZone = plan.enemies ? plan.enemies.length : 1;
              const tacticTag = enemyCountInZone >= 2 ? `🕸️ ${enemyCountInZone}員砲火協同合圍` : `⚡ 包圍突襲`;
              updateEnemyTurnBanner(`🚨 敵軍【${waitingAttacker.name}】(${tacticTag}) 對我方【${bestTarget.name}】發起強制接戰！`);
              addHexLog(
                `🚨 【合圍突襲 (${tacticTag})！】敵方 ${waitingAttacker.name} 率領包圍網對我方 ${bestTarget.name} 發起強制接戰（參戰敵軍 ${enemyCountInZone} 員）！`,
                'text-rose-400 font-bold'
              );
              Sfx.play('burst');
              updateHexUi();
              renderEngagementPreview(plan, true);
              return;
            }
          }
          // 記錄本回合結束時所有敵軍血量，供下回合判斷是否「被白嫖掉血」
          HexWorld.units.forEach(u => { if (u.team === 'enemy' && u.hp > 0) u.lastTurnHp = u.hp; });
          finishEnemyTurnAndStartPlayerTurn();
          return;
        }

        HexWorld.currentActingEnemyUid = eUnit.uid;
        HexWorld.selectedCol = eUnit.col;
        HexWorld.selectedRow = eUnit.row;
        HexWorld.selectedUnit = eUnit;
        HexCamera.focusOnHex(eUnit.col, eUnit.row);
        const remainCount = HexWorld.enemyTurnQueue.length;
        updateEnemyTurnBanner(`🔴 敵方行動中：${eUnit.name} 於 (${eUnit.col},${eUnit.row}) 正在行動 (剩餘 ${remainCount} 員)...`);
        updateHexUi();

        const liveAllies = HexWorld.units.filter(u => u.team === 'ally' && u.hp > 0);
        const preferArtillery = isUnitArtilleryPreferred(eUnit);
        const stepsAllowed = eUnit.isVehicle ? Math.min(6, eUnit.moveRange || 6) : (eUnit.moveRange || 3);

        // 0. 載具回合初檢查：若車內有已回滿血 (>=80%) 的乘客，先卸載重返前線！
        if (eUnit.isVehicle && eUnit.cargo && eUnit.cargo.length > 0) {
          const unloadedCnt = tryEnemyVehicleUnloadHealedCargo(eUnit);
          if (unloadedCnt > 0) updateHexUi();
        }

        // A. 砲兵與武裝載具優先發動長程砲擊（未移動且射程內有目標時，原地開砲！）
        if (preferArtillery && !eUnit.moved) {
          const validArtTargets = liveAllies.filter(a => {
            const d = hexDistance(eUnit, a);
            return d >= eUnit.artilleryRange[0] && d <= eUnit.artilleryRange[1];
          });
          if (validArtTargets.length > 0) {
            validArtTargets.sort((a, b) => {
              const surA = HexWorld.units.filter(o => o.team === 'enemy' && o.hp > 0 && hexDistance(o, a) === 1).length;
              const surB = HexWorld.units.filter(o => o.team === 'enemy' && o.hp > 0 && hexDistance(o, b) === 1).length;
              return (surB - surA) || (a.hp - b.hp);
            });
            const targetInArtillery = validArtTargets[0];
            updateEnemyTurnBanner(`🎯 敵方${eUnit.isVehicle ? '武裝載具' : '砲兵'}【${eUnit.name}】鎖定我方【${targetInArtillery.name}】發動長程砲擊！`);
            scheduleEnemyTurnStep(() => {
              if (eUnit.hp > 0 && targetInArtillery.hp > 0) {
                executeMapArtillery(eUnit, targetInArtillery, null, () => {
                  scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 420);
                });
              } else {
                scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 220);
              }
            }, 380);
            return;
          }
          const distToAllyBase = hexDistance(eUnit, ALLY_BASE_POS);
          const allyBaseTile = getTileAt(ALLY_BASE_POS.col, ALLY_BASE_POS.row);
          if (allyBaseTile && allyBaseTile.hp > 0 && distToAllyBase >= eUnit.artilleryRange[0] && distToAllyBase <= eUnit.artilleryRange[1]) {
            updateEnemyTurnBanner(`🎯 敵方${eUnit.isVehicle ? '武裝載具' : '砲兵'}【${eUnit.name}】鎖定【${allyBaseTile.name}】發動攻城砲擊！`);
            scheduleEnemyTurnStep(() => {
              if (eUnit.hp > 0 && allyBaseTile.hp > 0) {
                executeMapArtillery(eUnit, null, allyBaseTile, () => {
                  scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 420);
                });
              } else {
                scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 220);
              }
            }, 380);
            return;
          }
        }

        // 若為鎮守後方之敵方 Boss，且尚在待機回合內且無我軍逼近，原地鎮守不出擊
        if (eUnit.bossHoldUntilTurn && HexWorld.turn < eUnit.bossHoldUntilTurn) {
          const allyBreached = liveAllies.some(a => a.col >= 15 || hexDistance(eUnit, a) <= 4);
          if (!allyBreached) {
            eUnit.acted = true;
            addHexLog(`👑🛡️ 【敵方四天王鎮守】${eUnit.name} 於後方陣地按兵不動（第 ${eUnit.bossHoldUntilTurn} 回合或我軍逼近後出擊）！`, 'text-slate-400');
            updateHexUi();
            scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 240);
            return;
          } else {
            eUnit.bossHoldUntilTurn = 0;
            addHexLog(`👑🚨 【敵方四天王迎擊】我軍逼近核心防線，${eUnit.name} 提前解除待機發動總攻！`, 'text-rose-400 font-bold');
          }
        }

        // 【V11.2 殘血撤退回血邏輯】：非載具單位 HP <= 35% 時，優先撤入可達友軍載具或敵方主基地機庫回血！
        const hpPct = eUnit.hp / Math.max(1, eUnit.maxHp);
        if (!eUnit.isVehicle && hpPct <= 0.35) {
          const reachMap = getReachableHexes(eUnit);
          // 1) 檢查可在本回合直接登車的友軍載具
          const friendlyVehs = HexWorld.units
            .filter(v => v.team === 'enemy' && v.hp > 0 && v.isVehicle && (v.cargo ? v.cargo.length : 0) < (v.maxCargo || 2))
            .sort((a, b) => hexDistance(eUnit, a) - hexDistance(eUnit, b));
          const boardableVeh = friendlyVehs.find(v => {
            const d = hexDistance(eUnit, v);
            if (d <= 1) return true;
            return reachMap.has(`${v.col},${v.row}`) || getNeighbors(v.col, v.row).some(nb => reachMap.has(`${nb.col},${nb.row}`) && !getUnitAt(nb.col, nb.row));
          });
          if (boardableVeh) {
            boardableVeh.cargo = boardableVeh.cargo || [];
            eUnit.boardedTurn = HexWorld.turn;
            eUnit.moved = true;
            eUnit.acted = true;
            boardableVeh.cargo.push(eUnit);
            HexWorld.units = HexWorld.units.filter(u => u.uid !== eUnit.uid);
            HexCamera.focusOnHex(boardableVeh.col, boardableVeh.row);
            const pVeh = hexToPixel(boardableVeh.col, boardableVeh.row);
            HexWorld.floatEffects.push({ x: pVeh.x, y: pVeh.y - 24, text: `🏥 登車回血!`, color: '#38bdf8', life: 100 });
            addHexLog(`🏥🚌 【敵軍殘血撤離】${eUnit.name} (HP:${eUnit.hp}/${eUnit.maxHp}) 撤入友軍載具【${boardableVeh.name}】進行車廂修復！`, 'text-cyan-300 font-bold');
            updateEnemyTurnBanner(`🏥 敵方殘血單位【${eUnit.name}】撤入載具回血！`);
            Sfx.play('shoot_light');
            updateHexUi();
            scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 360);
            return;
          }
          // 2) 檢查可在本回合直接進入敵方主基地機庫
          const enemyBaseTile = getTileAt(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row);
          const canEnterHangar = enemyBaseTile && enemyBaseTile.hp > 0 && HexWorld.enemyHangar.length < (HexWorld.maxHangar || 7) &&
            (hexDistance(eUnit, ENEMY_BASE_POS) <= 1 || reachMap.has(`${ENEMY_BASE_POS.col},${ENEMY_BASE_POS.row}`) ||
              getNeighbors(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row).some(nb => reachMap.has(`${nb.col},${nb.row}`) && !getUnitAt(nb.col, nb.row)));
          if (canEnterHangar) {
            eUnit.enteredBaseTurn = HexWorld.turn;
            eUnit.moved = true;
            eUnit.acted = true;
            HexWorld.enemyHangar.push(eUnit);
            HexWorld.units = HexWorld.units.filter(u => u.uid !== eUnit.uid);
            HexCamera.focusOnHex(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row);
            const pBase = hexToPixel(ENEMY_BASE_POS.col, ENEMY_BASE_POS.row);
            HexWorld.floatEffects.push({ x: pBase.x, y: pBase.y - 24, text: `🏥 進機庫修復!`, color: '#38bdf8', life: 100 });
            addHexLog(`🏥🏰 【敵軍殘血回防】${eUnit.name} (HP:${eUnit.hp}/${eUnit.maxHp}) 撤回敵方主基地機庫進行整補修復！`, 'text-cyan-300 font-bold');
            updateEnemyTurnBanner(`🏥 敵方殘血單位【${eUnit.name}】撤回主基地機庫回血！`);
            Sfx.play('shoot_light');
            updateHexUi();
            scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 360);
            return;
          }
          // 3) 距離載具或主基地 7 格內 → 全速往回血點撤退（使用單次 BFS，不晃動）
          const retreatAnchor = (friendlyVehs.length > 0 && hexDistance(eUnit, friendlyVehs[0]) <= 7)
            ? friendlyVehs[0]
            : (hexDistance(eUnit, ENEMY_BASE_POS) <= 7 ? ENEMY_BASE_POS : null);
          if (retreatAnchor) {
            const retreatPath = computeEnemyFullPath(eUnit, retreatAnchor.col, retreatAnchor.row, 1, stepsAllowed, { preferTerrain: true, avoidArtillery: true });
            if (retreatPath.length > 0) {
              runPlannedEnemyPath(eUnit, retreatPath, false);
              return;
            }
          }
        }

        // B. 砲兵/武裝載具被貼身時後撤至砲擊安全距離
        const alreadyAdjAlly = liveAllies.find(a => hexDistance(eUnit, a) === 1);
        if (preferArtillery && alreadyAdjAlly && (eUnit.artilleryRange[0] || 2) >= 2) {
          const retreatPath = computeEnemyFullPath(eUnit, ENEMY_BASE_POS.col, ENEMY_BASE_POS.row, 0, Math.min(2, stepsAllowed), { preferTerrain: true });
          const safeDest = retreatPath.find(h => hexDistance(h, alreadyAdjAlly) >= (eUnit.artilleryRange[0] || 2) && !getUnitAt(h.col, h.row));
          if (safeDest) {
            runPlannedEnemyPath(eUnit, [safeDest], false);
            return;
          }
        }

        // 若非砲兵單位已貼鄰我方，直接進入開戰/包圍判定（不亂走）
        if (alreadyAdjAlly && !preferArtillery) {
          finalizeEnemyUnitPostMove(eUnit);
          return;
        }

        // C. 決定本回合唯一目標與單次完整 BFS 路徑（杜絕逐步重算導致的左右晃動！）
        const neutralObjectives = HexWorld.tiles.filter(t => (t.type === 'sub_base' || t.type === 'facility') && t.owner !== 'enemy' && !getUnitAt(t.col, t.row));
        const comrades = HexWorld.units.filter(o => o.team === 'enemy' && o.uid !== eUnit.uid && o.hp > 0 && !o.isVehicle);

        let chosenPath = [];
        let allowMeleeAfterMove = true;

        // 載具若有空間且附近有殘血友軍（<=45% HP），優先開過去接應！
        if (eUnit.isVehicle && (eUnit.cargo ? eUnit.cargo.length : 0) < (eUnit.maxCargo || 2)) {
          const woundedComrade = HexWorld.units
            .filter(o => o.team === 'enemy' && o.uid !== eUnit.uid && !o.isVehicle && o.hp > 0 && (o.hp / Math.max(1, o.maxHp)) <= 0.45)
            .sort((a, b) => hexDistance(eUnit, a) - hexDistance(eUnit, b))[0];
          if (woundedComrade && hexDistance(eUnit, woundedComrade) <= 6) {
            chosenPath = computeEnemyFullPath(eUnit, woundedComrade.col, woundedComrade.row, 1, stepsAllowed, { preferTerrain: true });
            allowMeleeAfterMove = false;
          }
        }

        if (chosenPath.length === 0) {
          // 評分所有我方單位 + 設施 + 我方主基地
          let bestTarget = null;
          let bestScore = Infinity;
          let bestDesiredDist = 1;
          let bestShouldStageAt2 = false;

          liveAllies.forEach(a => {
            const d = hexDistance(eUnit, a);
            const aTile = getTileAt(a.col, a.row);
            const aTerrainPct = getTileTerrainDefPct(aTile);
            const hpPctA = a.hp / Math.max(1, a.maxHp);
            // 納入本回合可趕到合圍的友軍戰力做進攻推演
            const dec = evaluateEnemyEngagementDecision(eUnit, a, null, true);
            // 越容易吃下的目標（高戰力比 / 殘血 / 脆皮載具或砲兵 / 邊緣落單）分數越低（越優先）
            const inRangeBonus = d <= (stepsAllowed + 1) ? -2.8 : 0;
            const ratioBonus = Math.min(3.5, dec.ratio * 1.8);
            const lowHpBonus = (1 - hpPctA) * 2.5;
            const highGroundPenalty = aTerrainPct >= 0.20 ? 1.5 : (aTerrainPct >= 0.10 ? 0.5 : 0);
            const suicidePenalty = (!dec.shouldAttack && d <= stepsAllowed + 1) ? 2.2 : 0;
            const score = preferArtillery
              ? (Math.abs(d - (eUnit.artilleryRange[1] || 3)) + 1.2 + hpPctA * 1.5)
              : (d + inRangeBonus - ratioBonus - lowHpBonus + highGroundPenalty + suicidePenalty);

            if (score < bestScore) {
              bestScore = score;
              bestTarget = a;
              bestDesiredDist = preferArtillery ? (eUnit.artilleryRange[0] || 2) : 1;
              // 僅在「本回合摸得到目標，但連算上本回合可合圍隊友仍明顯會送頭，且沒連續龜縮」時，才改停 2 格集結
              bestShouldStageAt2 = (!preferArtillery && d <= stepsAllowed + 1 && !dec.shouldAttack && dec.nearbyReinforcements > 0 && !eUnit.stagedLastTurn);
            }
          });

          if (!eUnit.isVehicle && neutralObjectives.length > 0) {
            neutralObjectives.forEach(obj => {
              const d = hexDistance(eUnit, obj);
              const score = obj.type === 'sub_base' ? (d - 1.8) : (eUnit.role === 'scout' ? d - 2.0 : d + 0.1);
              if (score < bestScore) {
                bestScore = score;
                bestTarget = obj;
                bestDesiredDist = 0;
                bestShouldStageAt2 = false;
              }
            });
          }

          const distBase = hexDistance(eUnit, ALLY_BASE_POS);
          if (distBase - 0.4 < bestScore) {
            bestScore = distBase - 0.4;
            bestTarget = ALLY_BASE_POS;
            bestDesiredDist = preferArtillery ? (eUnit.artilleryRange[0] || 2) : 1;
            bestShouldStageAt2 = false;
          }

          if (bestTarget) {
            const curD = hexDistance(eUnit, bestTarget);
            if (preferArtillery && curD >= (eUnit.artilleryRange[0] || 2) && curD <= (eUnit.artilleryRange[1] || 3)) {
              finalizeEnemyUnitPostMove(eUnit);
              return;
            }
            if (bestShouldStageAt2) {
              // 戰力比不足且有友軍可集結 → 停在距離目標 2 格的「防禦地形＋靠攏隊友」集結位！
              chosenPath = computeEnemyFullPath(eUnit, bestTarget.col, bestTarget.row, 2, stepsAllowed, {
                preferTerrain: true,
                avoidArtillery: true,
                comrades
              });
              allowMeleeAfterMove = false;
            } else {
              chosenPath = computeEnemyFullPath(eUnit, bestTarget.col, bestTarget.row, bestDesiredDist, stepsAllowed, {
                preferTerrain: true
              });
            }
          }
        }

        if (chosenPath.length === 0) {
          finalizeEnemyUnitPostMove(eUnit);
          return;
        }
        runPlannedEnemyPath(eUnit, chosenPath, allowMeleeAfterMove);

        // 依單次計算完成的 BFS 路徑逐步呈現動畫（絕不重算、絕不左右回頭）
        function runPlannedEnemyPath(unit, pathArr, canMeleeAfter) {
          let idx = 0;
          function walkNext() {
            if (!HexWorld.isEnemyTurnRunning || unit.hp <= 0) {
              scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 220);
              return;
            }
            if (idx >= pathArr.length) {
              // 確保落腳處若為載具移動結束且有滿血乘客，可嘗試卸載
              if (unit.isVehicle && unit.cargo && unit.cargo.length > 0) {
                tryEnemyVehicleUnloadHealedCargo(unit);
              }
              finalizeEnemyUnitPostMove(unit, !canMeleeAfter);
              return;
            }
            const stepHex = pathArr[idx++];
            unit.col = stepHex.col;
            unit.row = stepHex.row;
            unit.moved = true;
            HexWorld.selectedCol = unit.col;
            HexWorld.selectedRow = unit.row;
            HexCamera.focusOnHex(unit.col, unit.row);
            Sfx.play('punch1');

            const tile = getTileAt(unit.col, unit.row);
            if (tile && (tile.type === 'facility' || tile.type === 'sub_base') && tile.owner !== 'enemy' && !unit.isVehicle) {
              // 只有當此格沒有其他單位重疊時才停下佔領
              const otherOcc = HexWorld.units.some(o => o.uid !== unit.uid && o.hp > 0 && o.col === tile.col && o.row === tile.row);
              if (!otherOcc) {
                tile.owner = 'enemy';
                unit.acted = true;
                const pCap = hexToPixel(tile.col, tile.row);
                HexWorld.floatEffects.push({ x: pCap.x, y: pCap.y - 24, text: `🚩${getFactionShortTag(HexWorld.enemyFaction)}佔領!`, color: '#fb7185', life: 110 });
                addHexLog(`⚠️ 敵方 ${unit.name} 推進至 (${tile.col},${tile.row}) 並佔領了【${tile.name}】！`, 'text-rose-400 font-bold');
                updateEnemyTurnBanner(`🚩 敵方【${unit.name}】佔領了【${tile.name}】！`);
                updateHexUi();
                scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 420);
                return;
              }
            }
            updateHexUi();
            scheduleEnemyTurnStep(walkNext, 220);
          }
          scheduleEnemyTurnStep(walkNext, 220);
        }

        function finalizeEnemyUnitPostMove(unit, stagingHold = false) {
          if (!unit || unit.hp <= 0) {
            scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 220);
            return;
          }
          // 若敵方砲兵/載具砲彈耗盡且位於敵基地或友方載具旁，自動補給砲彈
          if (unit.canArtillery && unit.mapShells <= 0 && unit.maxMapShells > 0) {
            const nearEnemyBase = hexDistance(unit, ENEMY_BASE_POS) <= 1;
            const nearEnemyVeh = HexWorld.units.some(o => o.team === 'enemy' && o.isVehicle && o.uid !== unit.uid && hexDistance(unit, o) <= 1);
            if (nearEnemyBase || nearEnemyVeh) {
              unit.mapShells = unit.maxMapShells;
              addHexLog(`📦 敵方 ${unit.name} 於後勤線補滿長程砲彈 (${unit.mapShells}/${unit.maxMapShells})！`, 'text-amber-300');
            }
          }

          if (stagingHold) {
            unit.acted = true;
            unit.stagedLastTurn = true;
            const pHold = hexToPixel(unit.col, unit.row);
            HexWorld.floatEffects.push({ x: pHold.x, y: pHold.y - 24, text: `🛡️ 集結卡位!`, color: '#38bdf8', life: 95 });
            addHexLog(`🛡️ 【敵軍戰術集結】${unit.name} 判斷單獨硬撞會送頭，於 (${unit.col},${unit.row}) 先行卡位等待下回合合圍！`, 'text-sky-300');
            updateHexUi();
            scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 280);
            return;
          }
          unit.stagedLastTurn = false;

          // C. 檢查移動結束後是否貼鄰我方單位或無駐軍主基地
          if (!unit.acted && !isUnitArtilleryPreferred(unit)) {
            const adjAllies = HexWorld.units.filter(a => a.team === 'ally' && a.hp > 0 && hexDistance(unit, a) === 1);
            if (adjAllies.length > 0) {
              // 挑選出戰力比最佳的貼鄰目標
              let chosenAlly = adjAllies[0];
              let chosenDec = evaluateEnemyEngagementDecision(unit, chosenAlly);
              for (let i = 1; i < adjAllies.length; i++) {
                const candDec = evaluateEnemyEngagementDecision(unit, adjAllies[i]);
                if (candDec.ratio > chosenDec.ratio) {
                  chosenAlly = adjAllies[i];
                  chosenDec = candDec;
                }
              }

              // 若戰力比仍未達門檻、且佇列裡還有本回合能趕來支援的近戰隊友 → 先卡位等隊友到齊再開團！
              if (!chosenDec.shouldAttack && Array.isArray(HexWorld.enemyTurnQueue) && HexWorld.enemyTurnQueue.length > 0) {
                const hasFollowUp = HexWorld.enemyTurnQueue.some(uid => {
                  const mate = HexWorld.units.find(u => u.uid === uid && u.team === 'enemy' && u.hp > 0 && !u.acted && !u.justDeployed && !isUnitArtilleryPreferred(u));
                  return mate && hexDistance(mate, chosenAlly) <= (mate.moveRange || 3) + 1;
                });
                if (hasFollowUp) {
                  unit.acted = true;
                  unit.waitingToEngageUid = chosenAlly.uid;
                  const pHold = hexToPixel(unit.col, unit.row);
                  HexWorld.floatEffects.push({ x: pHold.x, y: pHold.y - 24, text: `🕸️ 包圍待援!`, color: '#38bdf8', life: 95 });
                  addHexLog(`🕸️ 【敵軍戰術包圍網】${unit.name} 推進至 (${unit.col},${unit.row}) 先行卡位 ${chosenAlly.name}，等待後續友軍到齊再發動圍攻！`, 'text-sky-300 font-bold');
                  updateEnemyTurnBanner(`🕸️ 敵軍【${unit.name}】進入包圍位置，等待友軍合圍【${chosenAlly.name}】！`);
                  updateHexUi();
                  scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 300);
                  return;
                }
              }

              if (chosenDec.shouldAttack) {
                unit.acted = true;
                unit.waitingToEngageUid = null;
                unit.engagedIn25DThisTurn = true;
                const plan = buildSevenHexEngagement(unit, chosenAlly);
                if (plan.enemies) plan.enemies.forEach(eu => { eu.engagedIn25DThisTurn = true; eu.waitingToEngageUid = null; });
                HexWorld.pendingEngagement = plan;
                HexCamera.focusOnHex(chosenAlly.col, chosenAlly.row);
                const enemyCountInZone = plan.enemies ? plan.enemies.length : 1;
                const tacticTag = enemyCountInZone >= 2 ? `🕸️ ${enemyCountInZone}員合圍突襲` : `⚡ 強襲突破`;
                updateEnemyTurnBanner(`🚨 敵軍【${unit.name}】(${tacticTag}) 對我方【${chosenAlly.name}】發起強制接戰！`);
                addHexLog(
                  `🚨 【敵軍主動發起強制接戰 (${tacticTag})！】敵方 ${unit.name} 推進至 (${unit.col},${unit.row}) 對我方 ${chosenAlly.name} 發動突襲（參戰敵軍 ${enemyCountInZone} 員）！`,
                  'text-rose-400 font-bold'
                );
                Sfx.play('burst');
                updateHexUi();
                renderEngagementPreview(plan, true);
                return;
              }
            }

            const allyBaseTile = getTileAt(ALLY_BASE_POS.col, ALLY_BASE_POS.row);
            const occOnAllyBase = getUnitAt(ALLY_BASE_POS.col, ALLY_BASE_POS.row);
            if (allyBaseTile && allyBaseTile.hp > 0 && !occOnAllyBase && hexDistance(unit, ALLY_BASE_POS) === 1) {
              unit.acted = true;
              unit.engagedIn25DThisTurn = true;
              const plan = buildBaseSiegeEngagement(unit, allyBaseTile);
              HexWorld.pendingEngagement = plan;
              HexCamera.focusOnHex(ALLY_BASE_POS.col, ALLY_BASE_POS.row);
              updateEnemyTurnBanner(`🚨 敵軍【${unit.name}】猛攻【${allyBaseTile.name}】！（機庫守軍強制出擊協防）`);
              addHexLog(
                `🚨 【敵軍攻城強制接戰！】敵方 ${unit.name} 兵臨城下對【${allyBaseTile.name}】發起攻城戰！`,
                'text-rose-400 font-bold'
              );
              Sfx.play('burst');
              updateHexUi();
              renderEngagementPreview(plan, true);
              return;
            }
          }

          unit.acted = true;
          updateHexUi();
          scheduleEnemyTurnStep(processNextEnemyUnitInTurn, 260);
        }
      }

      setTimeout(() => {

        // 【V11.2 雙端自適應控制中樞】：虛擬圓形搖桿、技能圓鍵、手機資訊抽屜、全螢幕、雙人手機自動演武、PWA 註冊
        const isTouchDeviceV11 = () => (
          ('ontouchstart' in window) ||
          (navigator.maxTouchPoints > 0) ||
          window.matchMedia('(pointer: coarse)').matches ||
          window.innerWidth <= 1023 ||
          window.innerHeight <= 560
        );
        let mobileJoyPref = 'auto'; // 'auto' | 'on' | 'off'
        const mobileOverlay = document.getElementById('mobileTouchControlsOverlay');
        const joyBtnDrawer = document.getElementById('btnToggleMobileJoyDrawer');

        function syncMobileTouchOverlay() {
          if (!mobileOverlay) return;
          const shouldShow = (activeLayer === 'battle') && !GameState.isWaitingForStart && !GameState.isPaused && !GameState.isTimeUp &&
            (mobileJoyPref === 'on' || (mobileJoyPref === 'auto' && isTouchDeviceV11()));
          mobileOverlay.style.display = shouldShow ? 'block' : 'none';
          if (shouldShow) {
            const p = getPlayer();
            const sub3 = document.getElementById('mBtnSkill3Sub');
            const sub4 = document.getElementById('mBtnSkill4Sub');
            if (p && sub3) {
              sub3.textContent = (p.skillKCd > 0) ? `${(p.skillKCd / 60).toFixed(1)}s` : '特技';
            }
            if (p && sub4) {
              sub4.textContent = p.ultUsedInBattle ? '已用' : `彈:${p.ammo || 0}`;
            }
          }
        }
        window.__syncMobileTouchOverlay = syncMobileTouchOverlay;
        window.addEventListener('resize', syncMobileTouchOverlay);
        syncMobileTouchOverlay();

        if (joyBtnDrawer) {
          joyBtnDrawer.addEventListener('click', () => {
            mobileJoyPref = mobileJoyPref === 'auto' ? 'on' : (mobileJoyPref === 'on' ? 'off' : 'auto');
            joyBtnDrawer.textContent = `🕹️ 觸控搖桿: ${mobileJoyPref === 'auto' ? '自動' : (mobileJoyPref === 'on' ? '開啟' : '關閉')}`;
            syncMobileTouchOverlay();
          });
        }

        const toggleFullscreenV11 = () => {
          const docEl = document.documentElement;
          if (!document.fullscreenElement) {
            if (docEl.requestFullscreen) docEl.requestFullscreen().catch(() => {});
            else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
          } else {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
          }
        };
        document.getElementById('btnToggleFullscreenDrawer')?.addEventListener('click', () => {
          toggleFullscreenV11();
          document.getElementById('topSystemDrawer')?.classList.add('hidden');
        });
        document.getElementById('btnPortraitFullscreen')?.addEventListener('click', () => {
          document.getElementById('mobilePortraitPrompt')?.classList.add('portrait-dismissed');
          toggleFullscreenV11();
        });
        document.getElementById('btnDismissPortrait')?.addEventListener('click', () => {
          document.getElementById('mobilePortraitPrompt')?.classList.add('portrait-dismissed');
        });

        // 手機/平板棋盤資訊抽屜開關（支援左下鈕、抽屜內✕鈕、點任何外部區域自動關閉、與系統選單互斥）
        const infoDrawerBtn = document.getElementById('btnMobileInfoDrawerToggle');
        const closeDrawerBtn = document.getElementById('btnCloseMobileInfoDrawer');
        const hexAsideEl = document.querySelector('#hexMapView > aside');
        function setMobileInfoDrawer(open) {
          if (!hexAsideEl) return;
          const isOpen = !!open;
          hexAsideEl.classList.toggle('mobile-drawer-open', isOpen);
          if (isOpen) {
            hexAsideEl.classList.remove('hidden');
            // 互斥：開啟資訊欄時自動關閉系統下拉選單，絕不重疊
            document.getElementById('topSystemDrawer')?.classList.add('hidden');
          }
          if (infoDrawerBtn) infoDrawerBtn.textContent = isOpen ? '✕ 收起資訊' : 'ℹ️ 資訊/戰報';
        }
        window.__setMobileInfoDrawer = setMobileInfoDrawer;
        if (infoDrawerBtn && hexAsideEl) {
          infoDrawerBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const willOpen = !hexAsideEl.classList.contains('mobile-drawer-open');
            setMobileInfoDrawer(willOpen);
          });
        }
        if (closeDrawerBtn) {
          const doCloseDrawer = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            setMobileInfoDrawer(false);
          };
          closeDrawerBtn.addEventListener('click', doCloseDrawer);
          closeDrawerBtn.addEventListener('touchend', doCloseDrawer, { passive: false });
        }
        // 點擊系統選單鈕時，自動收起資訊抽屜避免重疊
        document.getElementById('btnToggleTopSystemDrawer')?.addEventListener('click', () => {
          if (hexAsideEl?.classList.contains('mobile-drawer-open')) {
            setMobileInfoDrawer(false);
          }
        });
        // 點擊畫面任意抽屜外部（包含棋盤與上下空白區）自動關閉資訊抽屜
        document.addEventListener('pointerdown', (ev) => {
          if (!hexAsideEl || !hexAsideEl.classList.contains('mobile-drawer-open')) return;
          if (hexAsideEl.contains(ev.target)) return;
          if (infoDrawerBtn && infoDrawerBtn.contains(ev.target)) return;
          const sideBtn = document.getElementById('btnToggleSidePanel');
          if (sideBtn && sideBtn.contains(ev.target)) return;
          setMobileInfoDrawer(false);
        }, true);

        // 左下角 360° 圓形虛擬搖桿多點觸控實作
        const joyBase = document.getElementById('mobileJoyBase');
        const joyKnob = document.getElementById('mobileJoyKnob');
        if (joyBase && joyKnob) {
          let joyTouchId = null;
          const maxR = 40;
          const deadR = 13;
          const resetJoy = () => {
            joyTouchId = null;
            joyKnob.style.transform = 'translate(0px, 0px)';
            Keys.left = false; Keys.right = false; Keys.up = false; Keys.down = false;
          };
          const updateJoyFromPoint = (clientX, clientY) => {
            const r = joyBase.getBoundingClientRect();
            const cx = r.left + r.width * 0.5;
            const cy = r.top + r.height * 0.5;
            let dx = clientX - cx;
            let dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
              dx = (dx / dist) * maxR;
              dy = (dy / dist) * maxR;
            }
            joyKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
            Keys.left = dx < -deadR;
            Keys.right = dx > deadR;
            Keys.up = dy < -deadR;
            Keys.down = dy > deadR;
          };
          joyBase.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (joyTouchId === null && e.changedTouches.length > 0) {
              const t = e.changedTouches[0];
              joyTouchId = t.identifier;
              updateJoyFromPoint(t.clientX, t.clientY);
            }
          }, { passive: false });
          joyBase.addEventListener('touchmove', (e) => {
            e.preventDefault();
            for (let i = 0; i < e.touches.length; i++) {
              if (e.touches[i].identifier === joyTouchId) {
                updateJoyFromPoint(e.touches[i].clientX, e.touches[i].clientY);
                break;
              }
            }
          }, { passive: false });
          joyBase.addEventListener('touchend', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === joyTouchId) { resetJoy(); break; }
            }
          });
          joyBase.addEventListener('touchcancel', resetJoy);
        }

        // 右下角 4 顆技能大圓鈕觸控綁定
        const bindMobileSkill = (btnId, fn) => {
          const el = document.getElementById(btnId);
          if (!el) return;
          const fire = (e) => {
            e.preventDefault();
            if (GameState.isWaitingForStart) { dismissBattleReadyOverlay(); return; }
            if (GameState.isPaused || GameState.isTimeUp) return;
            const p = getPlayer();
            if (p && !GameState.playerAutoAi) fn(p);
          };
          el.addEventListener('touchstart', fire, { passive: false });
          el.addEventListener('mousedown', fire);
        };
        bindMobileSkill('mBtnSkill1', triggerLightAttack);
        bindMobileSkill('mBtnSkill2', triggerLightRanged);
        bindMobileSkill('mBtnSkill3', triggerHeavyBurst);
        bindMobileSkill('mBtnSkill4', triggerHeavyRanged);

        // 手機版雙人熱座對戰進入 2.5D 時，自動切換為「2.5D 雙 AI 演武」（接手把或手動關閉託管仍可手操）
        const origDismissReady = dismissBattleReadyOverlay;
        window.__v11CheckMobilePvpAi = () => {
          if (HexWorld.gameMode === 'local_pvp' && isTouchDeviceV11() && !(navigator.getGamepads && Array.from(navigator.getGamepads()).some(Boolean))) {
            GameState.isLocal2P = false;
            if (typeof syncLocal2PButton === 'function') syncLocal2PButton();
          }
        };
        document.getElementById('btnStartBattleReady')?.addEventListener('click', () => {
          window.__v11CheckMobilePvpAi();
        });

        // PWA Service Worker 註冊（僅於 http/https 啟用，避免 PC 雙擊 file:// 報錯）
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
          const registerSw = () => {
            navigator.serviceWorker.register('./sw.js').then((reg) => {
              if (reg && reg.update) reg.update();
            }).catch(() => {});
          };
          if (document.readyState === 'complete') registerSw();
          else window.addEventListener('load', registerSw);
        }

      }, 0);

      const AUTOSAVE_STORAGE_KEY = 'magic_hex_autosave_v32';
      let _quickSaveFlashTimer = null;
      function flashQuickSaveBadge(turnNum) {
        const btn = document.getElementById('btnQuickSaveTop');
        const lbl = document.getElementById('quickSaveTopLabel');
        if (!btn || !lbl) return;
        lbl.textContent = `已存 T${turnNum || 1}`;
        btn.classList.add('border-emerald-300', 'bg-emerald-600/30');
        if (_quickSaveFlashTimer) clearTimeout(_quickSaveFlashTimer);
        _quickSaveFlashTimer = setTimeout(() => {
          lbl.textContent = '快存';
          btn.classList.remove('border-emerald-300', 'bg-emerald-600/30');
          _quickSaveFlashTimer = null;
        }, 1800);
      }
      function getSaveSlotKey(slotNum) {
        if (slotNum === 'auto') return AUTOSAVE_STORAGE_KEY;
        const s = Number(slotNum) || Number(document.getElementById('selTopSaveSlot')?.value) || 1;
        return `magic_hex_save_v32_slot${s}`;
      }
      function readRawAutosave() {
        try { return localStorage.getItem(AUTOSAVE_STORAGE_KEY); } catch (e) { return null; }
      }
      function saveTurnAutosave(silent = true, options = {}) {
        try {
          if (!options.force && HexWorld.autoSaveEnabled === false) return false;
          if (!HexWorld.hasActiveMatch || !HexWorld.tiles || HexWorld.tiles.length === 0) return false;
          HexWorld.units.forEach(u => {
            if (u.team === 'ally' && u.isHero) syncHeroProgressToCampaign(u);
            if (u.team === 'ally' && u.isVehicle && u.cargo) {
              u.cargo.forEach(p => { if (p.isHero) syncHeroProgressToCampaign(p); });
            }
          });
          HexWorld.hangar.forEach(u => { if (u.isHero) syncHeroProgressToCampaign(u); });
          const data = JSON.stringify({
            version: '3.2',
            slot: 'auto',
            savedAt: new Date().toLocaleString(),
            turn: HexWorld.turn,
            gameMode: HexWorld.gameMode || 'hero_story',
            activeTeam: HexWorld.activeTeam || 'ally',
            enemyBuildQueue: HexWorld.enemyBuildQueue || [],
            storyChapter: HexWorld.storyChapter || 1,
            mapTemplate: HexWorld.mapTemplate || 'classic',
            faction: HexWorld.faction,
            enemyFaction: HexWorld.enemyFaction || 'prefect',
            gold: HexWorld.gold,
            enemyGold: HexWorld.enemyGold || 1800,
            techTier: HexWorld.techTier,
            enemyTechTier: HexWorld.enemyTechTier || 2,
            noProductionMode: !!HexWorld.noProductionMode,
            maxTechTierCap: HexWorld.maxTechTierCap || 4,
            maxPop: HexWorld.maxPop || 30,
            maxHangar: HexWorld.maxHangar || 7,
            nextHexUnitUid,
            heroCampaign: HexWorld.heroCampaign || null,
            stageEnemyReinforcements: HexWorld.stageEnemyReinforcements || [],
            buildQueue: HexWorld.buildQueue,
            hangar: HexWorld.hangar,
            enemyHangar: HexWorld.enemyHangar,
            tiles: HexWorld.tiles,
            units: HexWorld.units
          });
          localStorage.setItem(AUTOSAVE_STORAGE_KEY, data);
          flashQuickSaveBadge(HexWorld.turn);
          if (!silent) {
            const msg = options.reason === 'manual_quick'
              ? `💾 【快速存檔】已保存第 ${HexWorld.turn} 回合進度至自動存檔槽！`
              : `⚡ 【回合自動存檔】已自動保存第 ${HexWorld.turn} 回合進度。`;
            addHexLog(msg, 'text-emerald-300');
          }
          if (typeof refreshTitleSaveSummary === 'function') refreshTitleSaveSummary();
          return true;
        } catch (e) {
          return false;
        }
      }
      function loadAutosave() {
        return loadGameFromSlot('auto');
      }

      function readRawSaveFromSlot(slotNum) {
        if (slotNum === 'auto') return readRawAutosave();
        const s = Number(slotNum) || 1;
        let raw = localStorage.getItem(`magic_hex_save_v32_slot${s}`);
        if (!raw && s === 1) {
          raw = localStorage.getItem('magic_hex_save_v30');
        }
        return raw;
      }

      function saveGameToSlot(slotNum) {
        try {
          const s = Number(slotNum) || Number(document.getElementById('selTopSaveSlot')?.value) || 1;
          const selEl = document.getElementById('selTopSaveSlot');
          if (selEl) selEl.value = String(s);

          HexWorld.units.forEach(u => {
            if (u.team === 'ally' && u.isHero) syncHeroProgressToCampaign(u);
            if (u.team === 'ally' && u.isVehicle && u.cargo) {
              u.cargo.forEach(p => { if (p.isHero) syncHeroProgressToCampaign(p); });
            }
          });
          HexWorld.hangar.forEach(u => { if (u.isHero) syncHeroProgressToCampaign(u); });

          const data = JSON.stringify({
            version: '3.2',
            slot: s,
            savedAt: new Date().toLocaleString(),
            turn: HexWorld.turn,
            gameMode: HexWorld.gameMode || 'hero_story',
          activeTeam: HexWorld.activeTeam || 'ally',
          enemyBuildQueue: HexWorld.enemyBuildQueue || [],
            storyChapter: HexWorld.storyChapter || 1,
            mapTemplate: HexWorld.mapTemplate || 'classic',
            faction: HexWorld.faction,
            enemyFaction: HexWorld.enemyFaction || 'prefect',
            gold: HexWorld.gold,
            enemyGold: HexWorld.enemyGold || 1800,
            techTier: HexWorld.techTier,
            enemyTechTier: HexWorld.enemyTechTier || 2,
            noProductionMode: !!HexWorld.noProductionMode,
            maxTechTierCap: HexWorld.maxTechTierCap || 4,
            maxPop: HexWorld.maxPop || 30,
            maxHangar: HexWorld.maxHangar || 7,
            nextHexUnitUid,
            heroCampaign: HexWorld.heroCampaign || null,
            stageEnemyReinforcements: HexWorld.stageEnemyReinforcements || [],
            buildQueue: HexWorld.buildQueue,
            hangar: HexWorld.hangar,
            enemyHangar: HexWorld.enemyHangar,
            tiles: HexWorld.tiles,
            units: HexWorld.units
          });
          localStorage.setItem(`magic_hex_save_v32_slot${s}`, data);
          if (s === 1) localStorage.setItem('magic_hex_save_v30', data);
          Sfx.play('shoot_light');
          refreshTitleSaveSummary();
          addHexLog(`💾 【存檔槽 ${s} 保存成功】已保存第 ${HexWorld.turn} 回合、敵我陣營、英雄跨關快照與全地圖部隊狀態！`, 'text-sky-300 font-bold');
        } catch (err) {
          addHexLog(`⚠️ 瀏覽器環境限制存檔，但記憶體狀態已保留。`, 'text-amber-300');
        }
      }

      function syncResumeCurrentGameBtn() {
        const btn = document.getElementById('btnResumeCurrentGame');
        if (btn) btn.classList.toggle('hidden', !HexWorld.hasActiveMatch);
      }

      function loadGameFromSlot(slotNum) {
        try {
          const s = slotNum === 'auto' ? 'auto' : (Number(slotNum) || Number(document.getElementById('selTopSaveSlot')?.value) || 1);
          const selEl = document.getElementById('selTopSaveSlot');
          if (selEl && s !== 'auto') selEl.value = String(s);
          const raw = readRawSaveFromSlot(s);
          if (!raw) {
            addHexLog(`⚠️ 存檔槽 ${s} 尚無紀錄，請先選擇有紀錄的槽位或點擊「💾 存檔」！`, 'text-rose-400');
            Sfx.play('clink');
            return false;
          }
          const parsed = JSON.parse(raw);
          clearEnemyTurnTimers();
          HexWorld.isEnemyTurnRunning = false;
          HexWorld.enemyTurnQueue = [];
          HexWorld.currentActingEnemyUid = null;
          HexWorld.pendingEngagement = null;
          HexWorld.victoryAchieved = false;
          HexWorld.defeatShown = false;
          HexWorld.commandMode = null;
          HexWorld.deployingUnitIdx = -1;
          HexWorld.unloadingPassengerUid = null;
          HexWorld.selectedUnit = null;
          HexWorld.artilleryShells = [];
          HexWorld.floatEffects = [];
          HexWorld.hasActiveMatch = true;
          syncResumeCurrentGameBtn();
          HexWorld.turn = parsed.turn || 1;
          HexWorld.gameMode = parsed.gameMode || 'story';
          HexWorld.activeTeam = parsed.activeTeam || 'ally';
          HexWorld.enemyBuildQueue = parsed.enemyBuildQueue || [];
          HexWorld.storyChapter = parsed.storyChapter || 1;
          HexWorld.mapTemplate = parsed.mapTemplate || 'classic';
          HexWorld.faction = parsed.faction || 'sports';
          HexWorld.enemyFaction = parsed.enemyFaction || 'prefect';
          HexWorld.gold = parsed.gold !== undefined ? parsed.gold : 1500;
          HexWorld.enemyGold = parsed.enemyGold !== undefined ? parsed.enemyGold : 1800;
          HexWorld.techTier = parsed.techTier || 2;
          HexWorld.enemyTechTier = parsed.enemyTechTier || 2;
          HexWorld.noProductionMode = !!parsed.noProductionMode;
          HexWorld.maxTechTierCap = parsed.maxTechTierCap || 4;
          HexWorld.maxPop = parsed.maxPop || 30;
          HexWorld.maxHangar = parsed.maxHangar || 7;
          if (parsed.nextHexUnitUid && parsed.nextHexUnitUid > nextHexUnitUid) {
            nextHexUnitUid = parsed.nextHexUnitUid;
          }
          HexWorld.heroCampaign = parsed.heroCampaign || null;
          HexWorld.stageEnemyReinforcements = parsed.stageEnemyReinforcements || [];
          HexWorld.buildQueue = parsed.buildQueue || [];
          HexWorld.hangar = parsed.hangar || [];
          HexWorld.enemyHangar = parsed.enemyHangar || [];
          HexWorld.tiles = parsed.tiles || HexWorld.tiles;
          HexWorld.units = parsed.units || HexWorld.units;

          GameState.isLocal2P = (HexWorld.gameMode === 'local_pvp');
          if (typeof syncLocal2PButton === 'function') syncLocal2PButton();

          ['victoryScreenModal', 'defeatScreenModal', 'engagementPreviewCard', 'deployModeBanner', 'inBoardBaseModal'].forEach(id => {
            document.getElementById(id)?.classList.add('hidden');
          });
          hideHexCommandMenu();
          setHexActionMode(null);

          const fBonusEl = document.getElementById('factionBonusText');
          if (fBonusEl && FACTIONS[HexWorld.faction] && FACTIONS[HexWorld.enemyFaction]) {
            fBonusEl.textContent = `當前我方：${FACTIONS[HexWorld.faction].name} vs 敵方：${FACTIONS[HexWorld.enemyFaction].name}`;
          }

          selectHex(ALLY_BASE_POS.col, ALLY_BASE_POS.row, false, true);
          Sfx.play('burst');
          addHexLog(`📂 【存檔槽 ${s} 讀取完成】已還原戰局存檔 (Turn ${HexWorld.turn}｜我方：${FACTIONS[HexWorld.faction].name} vs 敵方：${FACTIONS[HexWorld.enemyFaction].name})！`, 'text-emerald-300 font-bold');
          updateHexUi();
          renderBaseModalContent();
          return true;
        } catch (err) {
          addHexLog(`⚠️ 讀取存檔失敗。`, 'text-rose-400');
          return false;
        }
      }


      function formatSaveGameModeLabel(parsed) {
        if (!parsed || !parsed.gameMode) return '🏆 經典挑戰 (第1章)';
        if (parsed.gameMode === 'hero_story') return `🌟 英雄故事 (第${parsed.storyChapter || 1}關)`;
        if (parsed.gameMode === 'free') return '🗺️ 自由對戰';
        if (parsed.gameMode === 'local_pvp') return '⚔️ 本地雙人 PvP';
        return `🏆 經典挑戰 (第${parsed.storyChapter || 1}章)`;
      }

      function renderSaveManagerModal() {
        const box = document.getElementById('modalSaveManagerSlots');
        if (!box) return;
        const autoRaw = readRawAutosave();
        let autoCard = '';
        if (autoRaw) {
          try {
            const ap = JSON.parse(autoRaw);
            const af = FACTIONS[ap.faction] ? FACTIONS[ap.faction].name : (ap.faction || '豪體會');
            const aef = FACTIONS[ap.enemyFaction] ? FACTIONS[ap.enemyFaction].name : (ap.enemyFaction || '學生會');
            const amode = formatSaveGameModeLabel(ap);
            autoCard = `<div class="p-3.5 rounded-xl bg-emerald-950/60 border-2 border-emerald-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="text-emerald-300 font-black text-sm">⚡ 回合自動存檔 (Autosave) <span class="text-[10px] text-slate-400 font-normal">${ap.savedAt || ''}</span></div>
                <div class="text-amber-200 text-[11px]">🎮 ${amode} ｜ 📅 TURN ${ap.turn || 1}</div>
                <div class="text-sky-200 text-[11px]">🔵 ${af} (${ap.gold || 0}G) vs 🔴 ${aef}</div>
              </div>
              <button type="button" id="btnLoadAutosaveMgr" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow">📂 讀取自動存檔</button>
            </div>`;
          } catch (e) {}
        }
        const cards = [1, 2, 3].map(slotIdx => {
          const raw = readRawSaveFromSlot(slotIdx);
          if (!raw) {
            return `<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div class="font-black text-slate-400 text-sm">📁 存檔槽位 ${slotIdx} (空槽位)</div>
                <div class="text-[11px] text-slate-500 mt-0.5">尚無戰局紀錄</div>
              </div>
              <button type="button" data-mgr-save="${slotIdx}" class="btn-mgr-save px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow">💾 存入槽位 ${slotIdx}</button>
            </div>`;
          }
          const parsed = JSON.parse(raw);
          const fName = FACTIONS[parsed.faction] ? FACTIONS[parsed.faction].name : (parsed.faction || '豪體會');
          const efName = FACTIONS[parsed.enemyFaction] ? FACTIONS[parsed.enemyFaction].name : (parsed.enemyFaction || '學生會');
          const modeLabel = formatSaveGameModeLabel(parsed);
          const uCount = (parsed.units || []).filter(u => u.team === 'ally').length;
          const eCount = (parsed.units || []).filter(u => u.team === 'enemy').length;
          return `<div class="p-3.5 rounded-xl bg-slate-950 border border-amber-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="space-y-0.5">
              <div class="text-emerald-300 font-black text-sm">✅ 存檔槽位 ${slotIdx} <span class="text-[10px] text-slate-400 font-normal">${parsed.savedAt || ''}</span></div>
              <div class="text-amber-200 text-[11px]">🎮 ${modeLabel} ｜ 📅 TURN ${parsed.turn || 1}</div>
              <div class="text-pink-200 text-[11px]">🔵 ${fName}(${uCount}員/${parsed.gold || 0}G) vs 🔴 ${efName}(${eCount}員)</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <button type="button" data-mgr-save="${slotIdx}" class="btn-mgr-save px-3 py-1.5 rounded-lg bg-sky-600/35 hover:bg-sky-500/55 border border-sky-400 text-sky-100 font-bold text-xs">💾 覆蓋存檔</button>
              <button type="button" data-mgr-load="${slotIdx}" class="btn-mgr-load px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs shadow">📂 讀取此檔</button>
              <button type="button" data-mgr-del="${slotIdx}" class="btn-mgr-del px-2.5 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-800/70 border border-rose-500/40 text-rose-300 font-bold text-xs">🗑️</button>
            </div>
          </div>`;
        });
        box.innerHTML = autoCard + cards.join('');
        document.getElementById('btnLoadAutosaveMgr')?.addEventListener('click', () => {
          if (loadAutosave()) {
            document.getElementById('modalSaveManager')?.classList.add('hidden');
            switchLayer('hex');
          }
        });
        box.querySelectorAll('.btn-mgr-save').forEach(btn => {
          btn.addEventListener('click', () => {
            saveGameToSlot(Number(btn.getAttribute('data-mgr-save')) || 1);
            renderSaveManagerModal();
          });
        });
        box.querySelectorAll('.btn-mgr-load').forEach(btn => {
          btn.addEventListener('click', () => {
            if (loadGameFromSlot(Number(btn.getAttribute('data-mgr-load')) || 1)) {
              document.getElementById('modalSaveManager').classList.add('hidden');
              switchLayer('hex');
            }
          });
        });
        box.querySelectorAll('.btn-mgr-del').forEach(btn => {
          btn.addEventListener('click', () => {
            const sl = Number(btn.getAttribute('data-mgr-del')) || 1;
            if (window.confirm(`確定要刪除存檔槽位 ${sl} 的戰局紀錄嗎？`)) {
              localStorage.removeItem(`magic_hex_save_v32_slot${sl}`);
              if (sl === 1) localStorage.removeItem('magic_hex_save_v30');
              refreshTitleSaveSummary();
              renderSaveManagerModal();
            }
          });
        });
      }

      document.getElementById('btnToggleEnemyArtilleryTop')?.addEventListener('click', (e) => {
        HexWorld.showEnemyArtilleryOverlay = !HexWorld.showEnemyArtilleryOverlay;
        const btn = e.currentTarget;
        if (HexWorld.showEnemyArtilleryOverlay) {
          btn.textContent = '🎯 敵砲兵範圍: 開';
          btn.className = 'px-2.5 py-1.5 rounded-lg bg-rose-600 text-white border border-rose-300 text-xs font-black transition-all shadow';
        } else {
          btn.textContent = '🎯 敵砲兵範圍: 關';
          btn.className = 'px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-rose-500/40 text-xs font-bold text-rose-200 transition-all';
        }
        renderHexMap();
      });

      document.getElementById('btnOpenSaveManagerTop')?.addEventListener('click', () => {
        if (activeLayer === 'battle') {
          Sfx.play('clink');
          return;
        }
        renderSaveManagerModal();
        document.getElementById('modalSaveManager').classList.remove('hidden');
      });
      
      document.getElementById('btnExportAllSavesJson')?.addEventListener('click', () => {
        const bundle = { version: '3.8', exportedAt: new Date().toISOString(), autosave: null, clearBadges: null, slots: {} };
        const autoRaw = readRawAutosave();
        if (autoRaw) {
          try { bundle.autosave = JSON.parse(autoRaw); } catch (_) {}
        }
        try {
          const rawBadges = localStorage.getItem('magic_hex_clear_badges_v32');
          if (rawBadges) bundle.clearBadges = JSON.parse(rawBadges);
        } catch (_) {}
        [1, 2, 3].forEach(s => {
          const raw = readRawSaveFromSlot(s);
          if (raw) {
            try { bundle.slots[`slot${s}`] = JSON.parse(raw); } catch (_) {}
          }
        });
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `magic_academy_tactics_saves_${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        addHexLog('📤 已匯出全槽位（含自動存檔與稱霸徽章）離線存檔備份 (.json)！', 'text-emerald-300');
      });

      document.getElementById('btnImportAllSavesJson')?.addEventListener('click', () => {
        document.getElementById('inpImportSavesFile')?.click();
      });

      document.getElementById('inpImportSavesFile')?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            let importedCount = 0;
            if (parsed && parsed.autosave && typeof parsed.autosave === 'object') {
              localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(parsed.autosave));
              importedCount++;
            }
            if (parsed && parsed.clearBadges && typeof parsed.clearBadges === 'object') {
              const existingBadges = JSON.parse(localStorage.getItem('magic_hex_clear_badges_v32') || '{}');
              localStorage.setItem('magic_hex_clear_badges_v32', JSON.stringify({ ...existingBadges, ...parsed.clearBadges }));
            }
            if (parsed && parsed.slots) {
              [1, 2, 3].forEach(s => {
                const slotData = parsed.slots[`slot${s}`];
                if (slotData) {
                  localStorage.setItem(getSaveSlotKey(s), JSON.stringify(slotData));
                  if (s === 1) localStorage.setItem('magic_hex_save_v30', JSON.stringify(slotData));
                  importedCount++;
                }
              });
            }
            renderSaveManagerModal();
            if (typeof refreshTitleSaveSummary === 'function') refreshTitleSaveSummary();
            addHexLog(`📥 已成功匯入 ${importedCount} 筆存檔紀錄！`, 'text-cyan-300');
          } catch (err) {
            alert('存檔檔案格式錯誤，無法匯入！');
          }
          e.target.value = '';
        };
        reader.readAsText(file);
      });

      document.getElementById('btnCloseSaveManager')?.addEventListener('click', () => {
        document.getElementById('modalSaveManager').classList.add('hidden');
      });

      document.getElementById('btnQuickSaveTop')?.addEventListener('click', () => {
        if ((typeof activeLayer !== 'undefined' && activeLayer === 'battle') || (typeof isMandatoryEnemyEngagementActive === 'function' && isMandatoryEnemyEngagementActive())) {
          Sfx.play('clink');
          return;
        }
        const ok = saveTurnAutosave(false, { force: true, reason: 'manual_quick' });
        if (ok) Sfx.play('shoot_light');
        else Sfx.play('clink');
      });

      function toggleAutoSaveSetting() {
        HexWorld.autoSaveEnabled = (HexWorld.autoSaveEnabled === false);
        if (typeof syncAutoSaveButtons === 'function') syncAutoSaveButtons();
        if (typeof saveUserSettings === 'function') saveUserSettings();
        Sfx.play('shoot_light');
        if (HexWorld.hasActiveMatch) {
          addHexLog(HexWorld.autoSaveEnabled ? '⚡ 【自動存檔】已開啟（將於每回合開始與戰後自動保存）。' : '⏸️ 【自動存檔】已關閉（仍可點擊上方「💾 快存」或三槽位手動存檔）。', HexWorld.autoSaveEnabled ? 'text-emerald-300' : 'text-slate-400');
        }
      }
      document.getElementById('btnToggleAutoSaveTop')?.addEventListener('click', toggleAutoSaveSetting);
      document.getElementById('btnTitleSettingAutoSave')?.addEventListener('click', toggleAutoSaveSetting);

      const tryBackgroundAutosave = () => {
        if (typeof activeLayer !== 'undefined' && activeLayer === 'hex' && HexWorld.hasActiveMatch && !HexWorld.isEnemyTurnRunning && !HexWorld.pendingEngagement && !HexWorld.victoryAchieved) {
          saveTurnAutosave(true, { reason: 'background' });
        }
      };
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) tryBackgroundAutosave();
      });
      window.addEventListener('pagehide', tryBackgroundAutosave);
      window.addEventListener('beforeunload', (e) => {
        if (HexWorld.hasActiveMatch && !HexWorld.victoryAchieved) {
          tryBackgroundAutosave();
          e.preventDefault();
          e.returnValue = '';
        }
      });

      document.getElementById('btnSaveGame').addEventListener('click', () => saveGameToSlot());
      document.getElementById('btnLoadGame').addEventListener('click', () => loadGameFromSlot());

      document.getElementById('btnResetHexMap').addEventListener('click', () => {
        if (HexWorld.hasActiveMatch) {
          if (!window.confirm('確定要重置當前棋盤戰局嗎？未手動儲存的進度將重新開始。')) return;
        }
        initHexWorld();
        if (HexWorld.hasActiveMatch) saveTurnAutosave(false, { reason: 'turn_start' });
      });

      // 【V11.2 新增】全 8 種單位種類統一圖示與中文標籤（棋盤名牌、右方資訊欄、浮動選單共用）
      function getUnitRoleMeta(u) {
        const role = (u && u.role) ? u.role : (u && u.isVehicle ? 'vehicle' : 'melee');
        const map = {
          scout:     { icon: '👟', label: '斥候',   badgeCls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
          melee:     { icon: '⚔️', label: '近戰',   badgeCls: 'bg-rose-500/20 border-rose-400/50 text-rose-200' },
          ranged:    { icon: '🏹', label: '遠攻',   badgeCls: 'bg-sky-500/20 border-sky-400/50 text-sky-200' },
          cc:        { icon: '🛡️', label: '控場坦', badgeCls: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200' },
          artillery: { icon: '🎯', label: '砲兵',   badgeCls: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
          assassin:  { icon: '🗡️', label: '刺客',   badgeCls: 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200' },
          vehicle:   { icon: '🚌', label: '載具',   badgeCls: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' },
          ace:       { icon: '👑', label: '王牌',   badgeCls: 'bg-yellow-500/20 border-yellow-400/50 text-yellow-200' }
        };
        return map[role] || { icon: '⚔️', label: role || '單位', badgeCls: 'bg-slate-700/60 border-slate-500/50 text-slate-200' };
      }

      function updateHexUi() {
        const turnBadgeEl = document.getElementById('hexTurnBadge');
        if (turnBadgeEl) {
          if (HexWorld.gameMode === 'local_pvp') {
            turnBadgeEl.textContent = isLocalPvp2PTurn()
              ? `🔴 TURN ${HexWorld.turn} (2P 紅方行動)`
              : `🔵 TURN ${HexWorld.turn} (1P 藍方行動)`;
          } else {
            turnBadgeEl.textContent = HexWorld.isEnemyTurnRunning
              ? `🔴 TURN ${HexWorld.turn} (敵方行動中...)`
              : `TURN ${HexWorld.turn} (我方行動)`;
          }
        }
        const hudActiveTeam = getActivePlayerTeam();
        const hudActiveHangar = getActiveTeamHangar();
        const hudActiveTech = getActiveTeamTech();
        document.getElementById('hexGoldText').textContent = `${getActiveTeamGold()} G`;

        let income = 0;
        HexWorld.tiles.forEach(t => { if (t.owner === hudActiveTeam) income += t.income; });
        document.getElementById('hexIncomeText').textContent = `(+${income}/回)`;

        document.getElementById('hexPopText').textContent = `${getTotalActivePop()} / ${HexWorld.maxPop}`;
        document.getElementById('hexTechText').textContent = `Tier ${hudActiveTech}`;
        document.getElementById('topHangarBadge').textContent = `機庫:${hudActiveHangar.length}/${HexWorld.maxHangar}`;
        const topHangarEl = document.getElementById('hexTopHangarCount');
        if (topHangarEl) topHangarEl.textContent = `${hudActiveHangar.length} / ${HexWorld.maxHangar}`;
        const unactedCount = HexWorld.units.filter(u => u.team === hudActiveTeam && !u.acted).length;
        const unactedEl = document.getElementById('hexUnactedCountText');
        if (unactedEl) unactedEl.textContent = `${unactedCount} 員`;
        const enemyOnMap = HexWorld.units.filter(u => u.team === 'enemy' && u.hp > 0).length;
        const enemyReserve = (HexWorld.enemyHangar ? HexWorld.enemyHangar.length : 0) + (HexWorld.stageEnemyReinforcements ? HexWorld.stageEnemyReinforcements.length : 0);
        const enemyTotalEl = document.getElementById('hexEnemyTotalText');
        if (enemyTotalEl) {
          const bossHoldUnit = HexWorld.units.find(u => u.team === 'enemy' && u.bossHoldUntilTurn && HexWorld.turn < u.bossHoldUntilTurn);
          const bossTxt = bossHoldUnit ? `｜👑BOSS:${bossHoldUnit.bossHoldUntilTurn - HexWorld.turn}回` : '';
          enemyTotalEl.textContent = enemyReserve > 0
            ? `${enemyOnMap + enemyReserve} 員 (場${enemyOnMap}/備${enemyReserve})${bossTxt}`
            : `${enemyOnMap} 員${bossTxt}`;
        }
        const btnUndoTop = document.getElementById('btnUndoMoveTop');
        if (btnUndoTop) {
          const selU = HexWorld.selectedUnit;
          if (selU && selU.team === getActivePlayerTeam() && ((!selU.acted && selU.moved && selU.prevCol !== undefined) || selU.justDeployed)) {
            btnUndoTop.classList.remove('hidden');
          } else {
            btnUndoTop.classList.add('hidden');
          }
        }

        const btnUp = document.getElementById('btnUpgradeTech');
        const btnUpBase = document.getElementById('btnUpgradeTechInBase');
        if (HexWorld.techTier >= 4) {
          if (btnUp) btnUp.textContent = '✨ 已達最高 Tier 4';
          if (btnUpBase) {
            btnUpBase.textContent = '✨ 基地已達最高科技 Tier 4';
            btnUpBase.className = 'px-3 py-1.5 rounded-lg bg-slate-800 border border-amber-400/50 text-amber-300 text-xs font-black';
          }
        } else {
          const cost = getTechUpgradeCost(HexWorld.techTier);
          if (btnUp) btnUp.textContent = `⬆️ 升至 Tier ${HexWorld.techTier + 1} (${cost}G)`;
          if (btnUpBase) {
            btnUpBase.textContent = `⬆️ 升級基地至 Tier ${HexWorld.techTier + 1} (${cost}G)`;
            btnUpBase.className = 'btn-arcade px-3 py-1.5 rounded-lg bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 border border-fuchsia-300 text-white text-xs font-black shadow-lg';
          }
        }

        const tile = getTileAt(HexWorld.selectedCol, HexWorld.selectedRow);
        const unit = HexWorld.selectedUnit;
        document.getElementById('selectedHexCoord').textContent = `Hex (${HexWorld.selectedCol}, ${HexWorld.selectedRow})`;

        const card = document.getElementById('selectedUnitCard');
        const actBtns = document.getElementById('unitActionButtons');
        const btnUnload = document.getElementById('btnUnloadCargo');

        if (unit) {
          const effMove = getUnitEffectiveMove(unit);
          const reqExp = getExpRequiredForLevel(unit.level || 1);
          const lvLabel = unit.level >= MAX_UNIT_LEVEL ? 'LV.MAX (老兵滿級)' : `Lv.${unit.level || 1} (EXP:${unit.exp || 0}/${reqExp}・機庫免滿級轉職)`;
          const nextPromo = getNextTierPromotionSpec(unit);
          const promoText = nextPromo
            ? `可升階 → [${nextPromo.code}] ${nextPromo.name} (100%繼承 DEF+${unit.bonusDef || 0})`
            : '最高階 T4 / 專用載具';

          let cargoHtml = '';
          if (unit.isVehicle) {
            const cargoArr = unit.cargo || [];
            if (cargoArr.length === 0) {
              cargoHtml = `
                <div class="p-2 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-200 text-[11px]">
                  🚌 <strong>車廂搭載 (0/${unit.maxCargo})：</strong>無乘客（每回合車內回 50% HP 與補滿彈藥）
                </div>
              `;
            } else {
              const pCards = cargoArr.map((p, idx) => {
                const locked = (p.boardedTurn === HexWorld.turn);
                const isSelP = (HexWorld.unloadingPassengerUid === p.uid);
                const hpPct = Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp)) * 100)));
                const barCls = hpPct > 60 ? 'from-emerald-400 to-teal-500' : (hpPct > 30 ? 'from-amber-400 to-orange-500' : 'from-rose-500 to-red-600');
                const pSpKey = getUnitSpriteKey(p);
                const pThumb = (SPRITE_DATA[pSpKey] && SPRITE_DATA[pSpKey].idle) || '';
                return `<div class="p-2 rounded-lg bg-slate-900/95 border ${isSelP ? 'border-cyan-300 ring-1 ring-cyan-400' : 'border-slate-700'} space-y-1">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                      ${pThumb ? `<img src="${pThumb}" alt="${p.name}" class="w-9 h-9 object-contain rounded bg-slate-950 border border-slate-800 p-0.5 shrink-0" />` : ''}
                      <div class="min-w-0">
                        <div class="font-black text-[11px] text-white truncate">#${idx + 1} ${getUnitRoleMeta(p).icon} ${p.name} <span class="text-[9px] text-fuchsia-300 font-bold">(${getUnitRoleMeta(p).label})</span></div>
                        <div class="text-[10px] font-mono text-amber-300">Lv.${p.level || 1}｜ATK:${p.atk}｜DEF:${p.def}(+${p.bonusDef || 0})｜👟${p.moveRange}格</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" data-detail-uid="${p.uid}" class="btn-view-cargo-detail px-1.5 py-1 rounded bg-fuchsia-600/30 hover:bg-fuchsia-600/50 border border-fuchsia-400/60 text-fuchsia-200 text-[10px] font-bold">🔍詳情</button>
                      ${unit.team === getActivePlayerTeam() ? `<button type="button" data-unload-uid="${p.uid}" class="btn-pick-unload-passenger px-2 py-1 rounded border text-[10px] font-black transition-all ${
                        locked
                          ? 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed'
                          : (isSelP ? 'bg-cyan-400 text-slate-950 border-white shadow' : 'bg-cyan-600/40 hover:bg-cyan-500/60 border-cyan-300 text-cyan-100')
                      }">${locked ? '🔒剛上車' : '📤卸載'}</button>` : ''}
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="flex-1 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                      <div class="h-full bg-gradient-to-r ${barCls} rounded-full" style="width:${hpPct}%"></div>
                    </div>
                    <span class="font-mono text-[10px] text-emerald-300 font-bold shrink-0">❤️ ${p.hp}/${p.maxHp} (${hpPct}%)</span>
                  </div>
                  <div class="flex items-center justify-between text-[9px] font-mono text-slate-400">
                    <span class="truncate text-fuchsia-300">✨ ${p.kSkillName || '專屬特技'}</span>
                    <span>必殺彈:${p.ammo || 0}/${p.maxAmmo || 0}${p.canArtillery ? `｜砲彈:${p.mapShells}/${p.maxMapShells}` : ''}</span>
                  </div>
                </div>`;
              }).join('');
              cargoHtml = `
                <div class="p-2 rounded-xl bg-cyan-950/45 border border-cyan-500/50 text-cyan-200 text-[11px] space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span>🚌 <strong>車廂搭載成員 (${cargoArr.length}/${unit.maxCargo})：</strong></span>
                    <span class="text-[10px] text-emerald-300 font-mono">每回+50%HP・滿彈藥</span>
                  </div>
                  <div class="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">${pCards}</div>
                </div>
              `;
            }
          }

          const selSpKey = getUnitSpriteKey(unit);
          const selIdleUri = (SPRITE_DATA[selSpKey] && SPRITE_DATA[selSpKey].idle) || '';
          const selAtkUri = (SPRITE_DATA[selSpKey] && SPRITE_DATA[selSpKey].attack) || '';
          const selRoleMeta = getUnitRoleMeta(unit);
          card.innerHTML = `
            <div class="flex items-center gap-2.5">
              ${selIdleUri ? `<img src="${selIdleUri}" alt="${unit.name}" class="w-20 h-20 object-contain rounded-xl bg-slate-900 border border-slate-700 p-1 shrink-0 drop-shadow-md" />` : ''}
              ${selAtkUri ? `<img src="${selAtkUri}" alt="${unit.name} atk" class="w-20 h-20 object-contain rounded-xl bg-slate-900 border border-rose-500/40 p-1 shrink-0 drop-shadow-md" />` : ''}
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-black text-sm truncate ${unit.team === 'ally' ? 'text-sky-300' : 'text-rose-300'}">${selRoleMeta.icon} ${unit.name}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1 mt-0.5">
                  <span class="inline-block px-2 py-0.5 rounded border text-[10px] font-black ${selRoleMeta.badgeCls}">🏷️ ${selRoleMeta.label}</span>
                  <span class="inline-block px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold">${lvLabel}</span>
                </div>
              </div>
            </div>
            ${(() => {
              const mvU = getUnitMovesetInfo(unit);
              const st1U = getSkillRangeStyle(mvU.s1.rangeType, mvU.s1.available);
              const st2U = getSkillRangeStyle(mvU.s2.rangeType, mvU.s2.available);
              const st3U = getSkillRangeStyle(mvU.s3.rangeType, mvU.s3.available);
              return `<div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800 space-y-0.5 text-[10px]">
                <div class="flex items-center justify-between"><span class="${st1U.titleCls} font-bold">[1] ${mvU.s1.name}</span><span class="px-1 rounded border text-[9px] ${st1U.badgeCls}">${st1U.tag}</span></div>
                <div class="flex items-center justify-between"><span class="${st2U.titleCls} font-bold">[2] ${mvU.s2.name}</span><span class="px-1 rounded border text-[9px] ${st2U.badgeCls}">${st2U.tag}</span></div>
                <div class="flex items-center justify-between"><span class="${st3U.titleCls} font-black">[3] ${mvU.s3.name}</span><span class="px-1 rounded border text-[9px] ${st3U.badgeCls}">${st3U.tag}</span></div>
              </div>`;
            })()}
            <div class="grid grid-cols-3 gap-1 pt-1 font-mono text-[11px]">
              <div>❤️ HP: <span class="text-white font-bold">${unit.hp}/${unit.maxHp}</span></div>
              <div>⚔️ ATK: <span class="text-amber-300 font-bold">${unit.atk}</span></div>
              <div>🛡️ DEF: <span class="text-sky-300 font-bold">${unit.def}</span> <span class="text-emerald-400">(+${unit.bonusDef || 0})</span></div>
            </div>
            <div class="text-[11px] text-slate-300 pt-1 border-t border-slate-800/80 flex items-center justify-between">
              <span>👟 移動: <strong class="text-emerald-300">${effMove}格</strong>｜🏃跑速: <strong class="text-cyan-300">${unit.battleSpeed || 4.2}</strong> ${unit.acted ? '(已待機)' : ''}</span>
              <span>${unit.canArtillery ? `🎯 砲擊:${unit.artilleryRange[0]}~${unit.artilleryRange[1]}格 (${unit.mapShells}/${unit.maxMapShells}發)` : '🥊 2.5D 接戰型'}</span>
            </div>

            ${cargoHtml}
          `;

          if (unit.team === getActivePlayerTeam()) {
            actBtns.classList.remove('hidden');
            const btnEnterBase = document.getElementById('btnEnterBase');
            const ownBasePosCard = getActiveBasePos();
            if (btnEnterBase) {
              if (unit.col === ownBasePosCard.col && unit.row === ownBasePosCard.row && !unit.acted) {
                btnEnterBase.classList.remove('hidden');
              } else {
                btnEnterBase.classList.add('hidden');
              }
            }
            // 綁定車廂內個別乘客的詳情檢視按鈕
            card.querySelectorAll('.btn-view-cargo-detail').forEach(btn => {
              btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const uid = Number(btn.getAttribute('data-detail-uid'));
                const p = (unit.cargo || []).find(item => item.uid === uid);
                if (p) openUnitDetailModal(p, null);
              });
            });
            // 綁定車廂內個別乘客的快速卸載按鈕
            card.querySelectorAll('.btn-pick-unload-passenger').forEach(btn => {
              btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const uid = Number(btn.getAttribute('data-unload-uid'));
                const p = (unit.cargo || []).find(item => item.uid === uid);
                if (!p || p.boardedTurn === HexWorld.turn) {
                  addHexLog(`⚠️ 該乘客為本回合剛上車，需下回合才可卸載！`, 'text-rose-400');
                  return;
                }
                const targets = getUnloadTargets(unit);
                if (targets.length === 0) {
                  addHexLog(`⚠️ 載具周圍 1 格內無空地、主基地或可換乘載具，無法卸載！`, 'text-rose-400');
                  return;
                }
                HexWorld.unloadingPassengerUid = p.uid;
                setHexActionMode('unload', `📤 【指定卸載：${p.name}】請點擊載具周圍 1 格內的青色目標格卸載（點主基地可選進機庫或留外；不結束載具行動）！`);
                updateHexUi();
              });
            });

            if (unit.isVehicle && unit.cargo && unit.cargo.length > 0) {
              btnUnload.classList.remove('hidden');
              const eligible = unit.cargo.filter(p => p.boardedTurn !== HexWorld.turn);
              if (eligible.length > 0) {
                const chosenP = getSelectedUnloadPassenger(unit) || eligible[0];
                btnUnload.textContent = `📤 卸載指定乘客：${chosenP.name} (共 ${eligible.length} 員可卸載・不結束載具行動)`;
                btnUnload.className = 'w-full px-2.5 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/45 border border-cyan-400/60 text-cyan-200 text-xs font-black';
              } else {
                btnUnload.textContent = `🔒 卸載車內步兵 (本回合剛上車鎖定・下回合可卸載)`;
                btnUnload.className = 'w-full px-2.5 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-400 text-xs font-bold';
              }
            } else {
              btnUnload.classList.add('hidden');
            }
            const btnResupply = document.getElementById('btnResupplyShells');
            if (btnResupply) {
              if (unit.canArtillery) {
                btnResupply.classList.remove('hidden');
                btnResupply.textContent = `📦 補給地圖砲彈 (目前 ${unit.mapShells}/${unit.maxMapShells} 發)`;
              } else {
                btnResupply.classList.add('hidden');
              }
            }
          } else {
            actBtns.classList.add('hidden');
          }
        } else if (tile) {
          actBtns.classList.add('hidden');
          const isBase = tile.type === 'ally_base' || tile.type === 'enemy_base';
          const hangarArr = tile.type === 'ally_base' ? HexWorld.hangar : HexWorld.enemyHangar;
          const baseHpHtml = isBase
            ? `<div class="text-[11px] text-amber-300 font-mono">🛡️ 守城要塞 HP：${tile.hp}/${tile.maxHp} (DEF:${tile.def} | 追蹤砲ATK:${tile.atk} | 機庫待命:${hangarArr.length}/7)</div>
               <div class="text-[10px] text-cyan-300">💡 格上無駐軍時可對基地發動攻城戰（機庫單位強制出擊，守4優先vs攻3）；HP 歸 0 後方可佔領！</div>`
            : '';
          const ownerBadge = getTileOwnerFactionBadge(tile);
          card.innerHTML = `
            <div class="font-black text-sm text-indigo-300">${tile.name}</div>
            <div class="text-[11px] font-bold" style="color:${ownerBadge.textColor}">🚩 所屬勢力據點：${ownerBadge.fullText}</div>
            ${tile.impassable
              ? `<div class="text-[11px] text-rose-300 font-bold">⛔ 不可通行障礙地形（步兵與載具須繞道，長程砲擊可直接越過）</div>`
              : `<div class="text-[11px] text-emerald-300 font-mono">💰 每回合產出：+${tile.income} G | 🛡️ 地形防禦加成：+${Math.round(getTileTerrainDefPct(tile)*100)}% DEF</div>`
            }
            ${baseHpHtml}
          `;
        }
      }

      function drawHexPolygon(ctx2d, cx, cy, radius, fillStyle, strokeStyle, lineWidth = 2) {
        ctx2d.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          const vx = cx + radius * Math.cos(angle);
          const vy = cy + radius * Math.sin(angle);
          if (i === 0) ctx2d.moveTo(vx, vy);
          else ctx2d.lineTo(vx, vy);
        }
        ctx2d.closePath();
        if (fillStyle) {
          ctx2d.fillStyle = fillStyle;
          ctx2d.fill();
        }
        if (strokeStyle) {
          ctx2d.strokeStyle = strokeStyle;
          ctx2d.lineWidth = lineWidth;
          ctx2d.stroke();
        }
      }

      function renderHexMap() {
        if (HexCamera.edgeVx !== 0 || HexCamera.edgeVy !== 0) {
          HexCamera.camX += HexCamera.edgeVx;
          HexCamera.camY += HexCamera.edgeVy;
          HexCamera.clamp();
          if (!document.getElementById('hexCommandMenuOverlay').classList.contains('hidden')) {
            const pt = hexToPixel(HexWorld.selectedCol, HexWorld.selectedRow);
            const scr = HexCamera.worldToScreen(pt.x, pt.y);
            const rect = hexCanvas.getBoundingClientRect();
            const menu = document.getElementById('hexCommandMenuOverlay');
            const cssX = (scr.cx / HEX_W) * rect.width;
            const cssY = (scr.cy / HEX_H) * rect.height;
            menu.style.left = `${Math.max(10, Math.min(rect.width - 275, cssX + 28 * HexCamera.scale))}px`;
            menu.style.top = `${Math.max(10, Math.min(rect.height - 260, cssY - 45))}px`;
          }
        }

        hexCtx.clearRect(0, 0, HEX_W, HEX_H);

        if (!window.__hexBgGrad) {
          const g = hexCtx.createLinearGradient(0, 0, HEX_W, HEX_H);
          g.addColorStop(0, '#0f172a');
          g.addColorStop(1, '#1e1b4b');
          window.__hexBgGrad = g;
        }
        hexCtx.fillStyle = window.__hexBgGrad;
        hexCtx.fillRect(0, 0, HEX_W, HEX_H);

        hexCtx.save();
        hexCtx.translate(HEX_W * 0.5, HEX_H * 0.5);
        hexCtx.scale(HexCamera.scale, HexCamera.scale);
        hexCtx.translate(-HexCamera.camX, -HexCamera.camY);

        const sel = HexWorld.selectedUnit;
        const mode = HexWorld.commandMode;
        const pendingZone = HexWorld.pendingEngagement ? HexWorld.pendingEngagement.zoneHexes : [];
        const isDeploying = HexWorld.deployingUnitIdx >= 0;

        HexWorld.tiles.forEach(t => {
          const { x, y } = hexToPixel(t.col, t.row);

          let fill = '#1e293b';
          let stroke = '#334155';

          if (t.type === 'sakura') fill = '#2e1065';
          if (t.type === 'academy_bldg') fill = '#1e3a5f';
          if (t.type === 'shrine_hill') fill = '#3b1d5e';
          if (t.type === 'water') { fill = '#082f49'; stroke = '#0284c7'; }
          if (t.type === 'cliff') { fill = '#090d16'; stroke = '#475569'; }
          if (t.type === 'facility') {
            fill = t.owner === 'ally' ? '#064e3b' : (t.owner === 'enemy' ? '#4c0519' : '#334155');
            stroke = t.owner === 'ally' ? '#34d399' : (t.owner === 'enemy' ? '#fb7185' : '#94a3b8');
          }
          if (t.type === 'sub_base') {
            fill = t.owner === 'ally' ? '#0c4a6e' : (t.owner === 'enemy' ? '#7f1d1d' : '#1e293b');
            stroke = t.owner === 'ally' ? '#38bdf8' : (t.owner === 'enemy' ? '#f43f5e' : '#facc15');
          }
          if (t.type === 'ally_base') {
            fill = '#1e3a8a';
            stroke = '#38bdf8';
          }
          if (t.type === 'enemy_base') {
            fill = t.owner === 'ally' ? '#1e3a8a' : (t.hp <= 0 ? '#451a03' : '#7f1d1d');
            stroke = t.hp <= 0 ? '#facc15' : '#f43f5e';
          }

          drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 1.5, fill, stroke, 1.8);
          if (t.type === 'water' || t.type === 'cliff') {
            hexCtx.save();
            hexCtx.font = '700 18px "Noto Sans TC", sans-serif';
            hexCtx.textAlign = 'center';
            hexCtx.textBaseline = 'middle';
            hexCtx.globalAlpha = 0.85;
            hexCtx.fillText(t.type === 'water' ? '🌊' : '🪨', x, y + 1);
            hexCtx.restore();
          }

          const occ = getUnitAt(t.col, t.row);

          // 1. 機庫出陣模式高亮 (基地本格 + 周圍 6 格空地 或 未滿載具)
          if (isDeploying) {
            const activeBaseDraw = getActiveBasePos();
            const activeTeamDraw = getActivePlayerTeam();
            const distToBase = hexDistance(activeBaseDraw, t);
            if (distToBase <= 1 && (!occ || (occ.team === activeTeamDraw && occ.isVehicle && occ.cargo.length < occ.maxCargo))) {
              drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3, 'rgba(6, 182, 212, 0.42)', '#22d3ee', 3);
            }
          } else if (sel && sel.team !== getActivePlayerTeam()) {
            // 查詢敵方單位可移動範圍（橘色）與砲兵射程範圍（紅框）
            const enemyReachable = getReachableHexes(sel);
            if (enemyReachable.has(`${t.col},${t.row}`)) {
              drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3.5, 'rgba(249, 115, 22, 0.28)', '#fb923c', 2.4);
            }
            if (sel.canArtillery && sel.artilleryRange) {
              const eDist = hexDistance(sel, t);
              if (eDist >= sel.artilleryRange[0] && eDist <= sel.artilleryRange[1]) {
                drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 2, 'rgba(244, 63, 94, 0.24)', '#f43f5e', 2.6);
              }
            }
          } else if (sel && sel.team === getActivePlayerTeam()) {
            const dist = hexDistance(sel, t);
            const activeTeamDrawSel = getActivePlayerTeam();
            const oppTeamDrawSel = getActiveOpponentTeam();
            const oppBaseTypeDraw = isLocalPvp2PTurn() ? 'ally_base' : 'enemy_base';
            const ownBaseDrawSel = getActiveBasePos();
            const ownHangarDrawSel = getActiveTeamHangar();
            // 2. 移動模式高亮
            if (mode === 'move' && !sel.moved && !sel.acted) {
              const reachableMap = getReachableHexes(sel);
              if (reachableMap.has(`${t.col},${t.row}`)) {
                if (!occ) {
                  drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3.5, 'rgba(16, 185, 129, 0.34)', '#10b981', 2.8);
                } else if (!sel.isVehicle && occ.team === activeTeamDrawSel && occ.isVehicle && occ.cargo.length < occ.maxCargo) {
                  drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3.5, 'rgba(6, 182, 212, 0.40)', '#22d3ee', 3);
                }
              }
            }
            // 3. 攻擊模式高亮
            if (mode === 'attack' && !sel.acted && dist === 1) {
              if ((occ && occ.team === oppTeamDrawSel) || (!occ && t.type === oppBaseTypeDraw && t.owner === oppTeamDrawSel && t.hp > 0)) {
                drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3, 'rgba(244, 63, 94, 0.45)', '#f43f5e', 3.2);
              }
            }
            // 4. 砲擊模式高亮
            if (mode === 'artillery' && sel.canArtillery && !sel.moved && !sel.acted && dist >= sel.artilleryRange[0] && dist <= sel.artilleryRange[1]) {
              if ((occ && occ.team === oppTeamDrawSel) || (!occ && t.type === oppBaseTypeDraw && t.owner === oppTeamDrawSel && t.hp > 0)) {
                drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3, 'rgba(245, 158, 11, 0.42)', '#fbbf24', 3.2);
              }
            }
            // 5. 卸載模式高亮
            if (mode === 'unload' && sel.isVehicle && dist === 1) {
              const isOwnBaseUnloadOk = (t.col === ownBaseDrawSel.col && t.row === ownBaseDrawSel.row && (!occ || ownHangarDrawSel.length < HexWorld.maxHangar));
              if (isOwnBaseUnloadOk || !occ || (occ.team === activeTeamDrawSel && occ.isVehicle && occ.uid !== sel.uid && occ.cargo.length < occ.maxCargo)) {
                drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 3, 'rgba(6, 182, 212, 0.45)', '#22d3ee', 3.2);
              }
            }
          }

          if (HexWorld.showEnemyArtilleryOverlay) {
            const inEnemyArt = HexWorld.units.some(eu => {
              if (eu.team !== getActiveOpponentTeam() || eu.hp <= 0 || !eu.canArtillery || !eu.artilleryRange) return false;
              const d = hexDistance(eu, t);
              return d >= eu.artilleryRange[0] && d <= eu.artilleryRange[1];
            });
            if (inEnemyArt) {
              drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 4, 'rgba(244, 63, 94, 0.20)', '#fb7185', 2.0);
            }
          }

          if (pendingZone.some(h => h.col === t.col && h.row === t.row)) {
            drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 2.5, 'rgba(244, 63, 94, 0.28)', '#facc15', 3);
          }

          if (t.col === HexWorld.selectedCol && t.row === HexWorld.selectedRow) {
            drawHexPolygon(hexCtx, x, y, HEX_RADIUS - 1.5, null, '#ffffff', 2.8);
          }

          hexCtx.fillStyle = 'rgba(148, 163, 184, 0.42)';
          hexCtx.font = '700 8px monospace';
          hexCtx.textAlign = 'center';
          hexCtx.fillText(`${t.col},${t.row}`, x, y + 25);

          if (t.type === 'ally_base' || t.type === 'enemy_base') {
            hexCtx.font = '900 10px "Noto Sans TC", sans-serif';
            hexCtx.fillStyle = '#fef08a';
            const hCount = t.type === 'ally_base' ? HexWorld.hangar.length : HexWorld.enemyHangar.length;
            const facTag = t.type === 'ally_base' ? getFactionShortTag(HexWorld.faction) : getFactionShortTag(HexWorld.enemyFaction);
            const shortLabel = t.type === 'ally_base'
              ? `🏫${facTag}(機庫:${hCount}/7)`
              : (t.hp <= 0 ? '💥可佔領!' : `🏰${facTag}要塞(守:${hCount})`);
            hexCtx.fillText(shortLabel, x, y - 20);

            const bw = 38;
            const bh = 4;
            const ratio = Math.max(0, t.hp / t.maxHp);
            hexCtx.fillStyle = '#0f172a';
            hexCtx.fillRect(x - bw / 2 - 1, y - 16, bw + 2, bh + 2);
            hexCtx.fillStyle = t.type === 'ally_base' ? '#38bdf8' : (t.hp <= 0 ? '#facc15' : '#fb7185');
            hexCtx.fillRect(x - bw / 2, y - 15, bw * ratio, bh);
          } else if (t.type === 'sub_base' || t.type === 'facility') {
            hexCtx.font = '900 9.5px "Noto Sans TC", sans-serif';
            hexCtx.fillStyle = t.type === 'sub_base' ? '#22d3ee' : '#fef08a';
            hexCtx.fillText(t.type === 'sub_base' ? '🏯副基地+30%' : '🏪據點+15%', x, y - 19);

            // 【V2.4 新增】在每個佔領點與副基地上直接標示所屬勢力徽章（如 🔵我方[豪體會] / 🔴敵方[學生會] / ⚪中立未佔領）
            const ob = getTileOwnerFactionBadge(t);
            const tagW = 58;
            const tagH = 12;
            const tagY = occ ? (y + 26) : (y - 3);
            hexCtx.fillStyle = ob.badgeFill;
            hexCtx.fillRect(x - tagW / 2, tagY - 9, tagW, tagH);
            hexCtx.strokeStyle = ob.badgeStroke;
            hexCtx.lineWidth = 1.2;
            hexCtx.strokeRect(x - tagW / 2, tagY - 9, tagW, tagH);
            hexCtx.fillStyle = ob.textColor;
            hexCtx.font = '900 8.5px "Noto Sans TC", sans-serif';
            hexCtx.fillText(ob.shortTag, x, tagY);
          } else if (t.type === 'shrine_hill') {
            hexCtx.font = '900 9px "Noto Sans TC", sans-serif';
            hexCtx.fillStyle = '#f59e0b';
            hexCtx.fillText('⛩️+25%', x, y - 18);
          } else if (t.type === 'academy_bldg') {
            hexCtx.font = '900 9px "Noto Sans TC", sans-serif';
            hexCtx.fillStyle = '#93c5fd';
            hexCtx.fillText('🏛️+20%', x, y - 18);
          } else if (t.type === 'sakura') {
            hexCtx.font = '900 9px "Noto Sans TC", sans-serif';
            hexCtx.fillStyle = '#f472b6';
            hexCtx.fillText('🌸+10%', x, y - 18);
          }
        });

        // 【V11.2 視覺強化】點選敵方砲兵／武裝載具時，繪製紅色警戒射程圈！
        if (sel && sel.team !== getActivePlayerTeam() && sel.canArtillery && sel.artilleryRange && (sel.mapShells === undefined || sel.mapShells > 0)) {
          const [minR, maxR] = sel.artilleryRange;
          HexWorld.tiles.forEach(t => {
            const d = hexDistance(sel, t);
            if (d >= minR && d <= maxR) {
              const pt = hexToPixel(t.col, t.row);
              hexCtx.save();
              hexCtx.setLineDash([5, 4]);
              drawHexPolygon(hexCtx, pt.x, pt.y, (HEX_RADIUS - 1.5) - 2, 'rgba(244, 63, 94, 0.22)', 'rgba(251, 113, 133, 0.85)', 2);
              hexCtx.restore();
            }
          });
        }

        HexWorld.units.forEach(u => {
          const { x, y } = hexToPixel(u.col, u.row);
          hexCtx.save();

          const isActingEnemyNow = (HexWorld.isEnemyTurnRunning && HexWorld.currentActingEnemyUid === u.uid);
          const isUnactedActive = (u.team === getActivePlayerTeam() && !u.acted && !HexWorld.isEnemyTurnRunning);
          if (u.team === getActivePlayerTeam() && u.acted) {
            hexCtx.globalAlpha = 0.58;
          } else if (isUnactedActive) {
            hexCtx.save();
            hexCtx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
            hexCtx.lineWidth = 2.5;
            hexCtx.beginPath();
            hexCtx.arc(x, y + 3, u.isHero ? 29 : 27, 0, Math.PI * 2);
            hexCtx.stroke();
            hexCtx.restore();
          }
          if (isActingEnemyNow) {
            hexCtx.save();
            hexCtx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
            hexCtx.lineWidth = 10;
            hexCtx.beginPath();
            hexCtx.arc(x, y + 3, 30, 0, Math.PI * 2);
            hexCtx.stroke();
            hexCtx.strokeStyle = '#facc15';
            hexCtx.lineWidth = 4;
            hexCtx.beginPath();
            hexCtx.arc(x, y + 3, 30, 0, Math.PI * 2);
            hexCtx.stroke();
            hexCtx.restore();
          }
          hexCtx.fillStyle = u.isHero
            ? (u.team === 'ally' ? 'rgba(250, 204, 21, 0.38)' : 'rgba(244, 63, 94, 0.48)')
            : (u.team === 'ally' ? 'rgba(56, 189, 248, 0.35)' : (isActingEnemyNow ? 'rgba(251, 191, 36, 0.45)' : 'rgba(244, 63, 94, 0.35)'));
          hexCtx.strokeStyle = u.isHero
            ? (u.acted ? '#ca8a04' : '#fde047')
            : (u.team === 'ally' ? (u.acted ? '#64748b' : '#38bdf8') : (isActingEnemyNow ? '#facc15' : '#f43f5e'));
          hexCtx.lineWidth = (u.isHero || isActingEnemyNow) ? 3.2 : 2;
          hexCtx.beginPath();
          hexCtx.arc(x, y + 3, u.isHero ? 26 : 24, 0, Math.PI * 2);
          hexCtx.fill();
          hexCtx.stroke();

          const spKey = getUnitSpriteKey(u);
          const spImg = SPRITE_IMGS[spKey] && SPRITE_IMGS[spKey].idle;
          if (spImg && spImg.complete && spImg.naturalWidth > 0) {
            if (u.isVehicle) {
              // 【問題1修正】載具與巨型裝備不強制壓縮寬度，依真實長寬比自然呈現大魄力尺寸
              const vh = u.tier >= 4 ? 64 : (u.tier === 3 ? 60 : 56);
              const vw = Math.round(vh * (spImg.naturalWidth / Math.max(1, spImg.naturalHeight)));
              hexCtx.save();
              if (u.team === 'enemy') {
                hexCtx.translate(x, y);
                hexCtx.scale(-1, 1);
                hexCtx.drawImage(spImg, -vw / 2, -vh / 2 - 3, vw, vh);
              } else {
                hexCtx.drawImage(spImg, x - vw / 2, y - vh / 2 - 3, vw, vh);
              }
              hexCtx.restore();
              hexCtx.fillStyle = '#0891b2';
              hexCtx.fillRect(x + 4, y + 1, 22, 12);
              hexCtx.fillStyle = '#ffffff';
              hexCtx.font = '900 10px monospace';
              hexCtx.textAlign = 'center';
              hexCtx.fillText(`${(u.cargo || []).length}/${u.maxCargo}`, x + 15, y + 10);
            } else {
              // 【問題1修正】取消 Math.min(62, ...) 寬度裁切，讓風魔手裏劍、劍道竹刀、九尾狐尾與低音號保持真實長寬比與統一頭身！
              const normS = SPRITE_VISUAL_SCALES[spKey] || 1.04;
              const uh = Math.round(56 * normS);
              const uw = Math.round(uh * (spImg.naturalWidth / Math.max(1, spImg.naturalHeight)));
              hexCtx.save();
              if (u.team === 'enemy') {
                hexCtx.translate(x, y);
                hexCtx.scale(-1, 1);
                hexCtx.drawImage(spImg, -uw / 2, -uh / 2 - 4, uw, uh);
              } else {
                hexCtx.drawImage(spImg, x - uw / 2, y - uh / 2 - 4, uw, uh);
              }
              hexCtx.restore();
            }
          }

          const roleIcon = getUnitRoleMeta(u).icon;
          hexCtx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          hexCtx.fillRect(x - 32, y - 36, 64, 14);
          hexCtx.fillStyle = u.acted ? '#94a3b8' : (u.level >= MAX_UNIT_LEVEL ? '#facc15' : (u.canArtillery ? '#38bdf8' : '#ffffff'));
          hexCtx.font = '900 10.5px "Noto Sans TC", sans-serif';
          hexCtx.textAlign = 'center';
          hexCtx.fillText(`${roleIcon}${u.rawName ? u.rawName.slice(0, 4) : u.code}`, x, y - 25.5);

          const bw = 44;
          const bh = 5;
          const ratio = Math.max(0, u.hp / u.maxHp);
          hexCtx.fillStyle = '#0f172a';
          hexCtx.fillRect(x - bw / 2 - 1, y + 20, bw + 2, bh + 2);
          hexCtx.fillStyle = u.team === 'ally' ? '#34d399' : '#fb7185';
          hexCtx.fillRect(x - bw / 2, y + 21, bw * ratio, bh);

          hexCtx.restore();
        });

        for (let i = HexWorld.artilleryShells.length - 1; i >= 0; i--) {
          const s = HexWorld.artilleryShells[i];
          s.progress += 0.024;
          const curX = s.x1 + (s.x2 - s.x1) * s.progress;
          const curY = s.y1 + (s.y2 - s.y1) * s.progress - Math.sin(s.progress * Math.PI) * 54;

          hexCtx.save();
          hexCtx.fillStyle = s.color;
          hexCtx.globalAlpha = 0.28;
          hexCtx.beginPath();
          hexCtx.arc(curX, curY, 14, 0, Math.PI * 2);
          hexCtx.fill();
          hexCtx.globalAlpha = 1;
          hexCtx.beginPath();
          hexCtx.arc(curX, curY, 8, 0, Math.PI * 2);
          hexCtx.fill();
          hexCtx.restore();

          if (s.progress >= 1) HexWorld.artilleryShells.splice(i, 1);
        }

        for (let i = HexWorld.floatEffects.length - 1; i >= 0; i--) {
          const f = HexWorld.floatEffects[i];
          f.y -= 0.35;
          f.life--;
          hexCtx.save();
          hexCtx.font = '900 14px "Noto Sans TC", sans-serif';
          hexCtx.fillStyle = '#000000';
          hexCtx.textAlign = 'center';
          hexCtx.fillText(f.text, f.x + 1.5, f.y + 1.5);
          hexCtx.fillStyle = f.color;
          hexCtx.fillText(f.text, f.x, f.y);
          hexCtx.restore();
          if (f.life <= 0) HexWorld.floatEffects.splice(i, 1);
        }

        hexCtx.restore();
      }

      // =========================================================================
