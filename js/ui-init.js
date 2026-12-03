'use strict';
// 📖 V2.3 新增：64 單位特性與技能大全 (Unit & Skill Trait Encyclopedia)
      // =====================================================================
      const EncFilter = {
        faction: 'all',
        tier: 0,
        trait: 'all',
        search: '',
        tryoutEnemyKey: 'random'
      };

      function openEncDetailModal(fKey, spec, spKey) {
        const modal = document.getElementById('encDetailModal');
        const titleEl = document.getElementById('encDetailTitle');
        const bodyEl = document.getElementById('encDetailBody');
        if (!modal || !titleEl || !bodyEl) return;
        const fac = FACTIONS[fKey];
        const poses = SPRITE_DATA[spKey] || {};
        const mv = getUnitMovesetInfo({ ...spec, factionKey: fKey });
        const st1 = getSkillRangeStyle(mv.s1.rangeType, mv.s1.available);
        const st2 = getSkillRangeStyle(mv.s2.rangeType, mv.s2.available);
        const st3 = getSkillRangeStyle(mv.s3.rangeType, mv.s3.available);
        const st4 = getSkillRangeStyle(mv.s4.rangeType, mv.s4.available);

        titleEl.textContent = `[${spec.code}] ${spec.name} · ${fac.name} (💰${spec.cost}G)`;
        const poseStrip = ['idle', 'attack', 'hurt', 'ko']
          .filter(p => poses[p])
          .map(p => `
            <div class="flex flex-col items-center bg-slate-950 border border-slate-800 rounded-xl p-2">
              <img src="${poses[p]}" alt="${p}" class="h-24 sm:h-28 object-contain drop-shadow-md" />
              <span class="text-[10px] font-mono text-slate-400 font-bold mt-1">${p.toUpperCase()}</span>
            </div>
          `).join('');

        bodyEl.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(${poses.attack ? 4 : 1}, minmax(0,1fr)); gap:8px;">
            ${poseStrip}
          </div>
          <div style="display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:6px;" class="bg-slate-950 p-2.5 rounded-xl border border-slate-800 font-mono text-center">
            <div><span class="text-slate-400 block text-[10px]">HP</span><strong class="text-emerald-300 text-sm">${spec.hp}</strong></div>
            <div><span class="text-slate-400 block text-[10px]">ATK</span><strong class="text-amber-300 text-sm">${spec.atk}</strong></div>
            <div><span class="text-slate-400 block text-[10px]">DEF</span><strong class="text-sky-300 text-sm">${spec.def}</strong></div>
            <div><span class="text-slate-400 block text-[10px]">移動</span><strong class="text-cyan-300 text-sm">${spec.move}格</strong></div>
            <div><span class="text-slate-400 block text-[10px]">建造</span><strong class="text-amber-200 text-sm">${spec.buildTurns}回</strong></div>
          </div>
          <div class="text-[10px] font-mono text-slate-400">📜 2.5D 招式表（實際傷害 = (ATK + 威力 - 有效防禦) × 0.65）</div>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8px;">
            <div class="p-2 rounded-lg border ${st1.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st1.titleCls}">[1] ${mv.s1.name}</span><span class="px-1 rounded border text-[10px] font-black ${st1.badgeCls}">${st1.tag}</span></div><div class="text-[11px] text-slate-300 mt-0.5">${mv.s1.power}</div></div>
            <div class="p-2 rounded-lg border ${st2.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st2.titleCls}">[2] ${mv.s2.name}</span><span class="px-1 rounded border text-[10px] font-black ${st2.badgeCls}">${st2.tag}</span></div><div class="text-[11px] text-slate-300 mt-0.5">${mv.s2.power}</div></div>
            <div class="p-2 rounded-lg border ${st3.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st3.titleCls}">[3] ${mv.s3.name}</span><span class="px-1 rounded border text-[10px] font-black ${st3.badgeCls}">${st3.tag}</span></div><div class="text-[11px] text-slate-300 mt-0.5">${mv.s3.power}</div></div>
            <div class="p-2 rounded-lg border ${st4.cardCls}"><div class="flex items-center justify-between gap-1"><span class="font-black ${st4.titleCls}">[4] ${mv.s4.name}</span><span class="px-1 rounded border text-[10px] font-black ${st4.badgeCls}">${st4.ultTag}</span></div><div class="text-[11px] text-slate-300 mt-0.5">${mv.s4.power}</div></div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-2 rounded-xl border border-rose-500/40">
            <span class="text-xs font-bold text-rose-300">🎯 試玩敵方單位（預設隨機・無友軍）：</span>
            <select id="selEncDetailTryoutEnemy" class="bg-slate-900 border border-rose-500/60 rounded px-2 py-1 text-xs text-rose-200 font-bold flex-1 min-w-[180px]">
              ${buildCodexEnemyOptionsHtml(EncFilter.tryoutEnemyKey || 'random')}
            </select>
          </div>
          <button id="btnEncDetailTryout" type="button" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-black text-xs shadow">
            ⚔️ 進入 2.5D 沙盒試打此單位（單挑模式）
          </button>
        `;
        const detEnemySel = bodyEl.querySelector('#selEncDetailTryoutEnemy');
        if (detEnemySel) {
          detEnemySel.addEventListener('change', () => {
            EncFilter.tryoutEnemyKey = detEnemySel.value || 'random';
            const topSel = document.getElementById('selEncTryoutEnemy');
            if (topSel) topSel.value = EncFilter.tryoutEnemyKey;
          });
        }
        bodyEl.querySelector('#btnEncDetailTryout')?.addEventListener('click', () => {
          const chosenEnemy = detEnemySel ? (detEnemySel.value || 'random') : (EncFilter.tryoutEnemyKey || 'random');
          EncFilter.tryoutEnemyKey = chosenEnemy;
          modal.classList.add('hidden');
          const startM = document.getElementById('startMenuModal');
          if (startM && !startM.classList.contains('hidden')) {
            GameState.reopenStartMenuAfterEnc = true;
            startM.classList.add('hidden');
          }
          GameState.returnToEncyclopediaOnBack = true;
          document.getElementById('modalEncyclopedia').classList.add('hidden');
          switchLayer('battle');
          const selEl = document.getElementById('selSandboxSpriteCharacter');
          if (selEl) selEl.value = spKey;
          initEntities(spKey, { includeAlly: false, enemySpriteKey: chosenEnemy });
          syncBattleCheatPanelVisibility();
        });
        const closeBtn = document.getElementById('btnCloseEncDetail');
        if (closeBtn) closeBtn.onclick = () => modal.classList.add('hidden');
        modal.onclick = (ev) => {
          if (ev.target === modal) modal.classList.add('hidden');
        };
        modal.classList.remove('hidden');
      }

      function renderEncyclopediaGrid() {
        const enemySel = document.getElementById('selEncTryoutEnemy');
        if (enemySel && enemySel.options.length <= 1) {
          enemySel.innerHTML = buildCodexEnemyOptionsHtml(EncFilter.tryoutEnemyKey || 'random');
          enemySel.addEventListener('change', () => {
            EncFilter.tryoutEnemyKey = enemySel.value || 'random';
          });
        } else if (enemySel) {
          enemySel.value = EncFilter.tryoutEnemyKey || 'random';
        }
        const grid = document.getElementById('encyclopediaGrid');
        if (!grid) return;
        grid.innerHTML = '';

        const roleLabel = {
          scout: '斥候', melee: '近戰', ranged: '遠攻', cc: '控場坦',
          vehicle: '載具', ace: '王牌', assassin: '刺客', artillery: '砲兵'
        };
        const facOrder = ['sports', 'shrine', 'mech', 'prefect'];
        facOrder.forEach(fKey => {
          if (EncFilter.faction !== 'all' && EncFilter.faction !== fKey) return;
          const fac = FACTIONS[fKey];
          const facShort = fac.name.split('・')[1] || fac.name;
          fac.roster.forEach(spec => {
            if (EncFilter.tier !== 0 && spec.tier !== EncFilter.tier) return;
            if (EncFilter.trait !== 'all' && spec.skillTrait !== EncFilter.trait) return;
            if (EncFilter.search) {
              const q = EncFilter.search.toLowerCase();
              const hay = `${spec.code} ${spec.name} ${fac.name} ${spec.kSkillName || ''}`.toLowerCase();
              if (!hay.includes(q)) return;
            }

            const spKey = getUnitSpriteKey({ factionKey: fKey, ...spec, isVehicle: spec.role === 'vehicle' });
            const poses = SPRITE_DATA[spKey] || {};
            const idleSrc = poses.idle || '';

            const card = document.createElement('div');
            card.className = 'p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-400/70 flex flex-col justify-between gap-2 shadow transition-all';
            card.innerHTML = `
              <div style="display:flex; align-items:center; gap:10px;">
                <div style="width:72px; height:78px; flex-shrink:0;" class="bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-center p-1 overflow-hidden">
                  <img src="${idleSrc}" alt="${spec.name}" style="max-height:70px; max-width:68px; object-fit:contain;" />
                </div>
                <div style="min-width:0; flex:1;" class="space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[10px] font-bold text-indigo-300 truncate">${facShort}·${spec.code}</span>
                    <span class="text-[10px] font-mono font-black text-amber-300 shrink-0">${spec.cost}G</span>
                  </div>
                  <div class="font-black text-xs text-white truncate">${spec.name}</div>
                  <div class="flex items-center gap-1 text-[10px] font-mono text-slate-300">
                    <span class="px-1 rounded bg-slate-800 text-cyan-200">${roleLabel[spec.role] || spec.role}</span>
                    <span>移${spec.move}</span>
                    <span class="text-emerald-300">建${spec.buildTurns}回</span>
                    ${spec.artRange ? `<span class="text-amber-300">砲${spec.artRange[0]}-${spec.artRange[1]}</span>` : ''}
                  </div>
                  <div class="text-[10px] font-mono text-slate-400 truncate">
                    HP:${spec.hp} A:${spec.atk} D:${spec.def}
                  </div>
                </div>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                <button type="button" class="btn-enc-detail py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px]">
                  🔍 四態/招式
                </button>
                <button type="button" class="btn-try-in-sandbox py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/60 text-cyan-100 font-black text-[11px]">
                  ⚔️ 試打
                </button>
              </div>
            `;

            card.querySelector('.btn-enc-detail').addEventListener('click', () => {
              openEncDetailModal(fKey, spec, spKey);
            });
            card.querySelector('.btn-try-in-sandbox').addEventListener('click', () => {
              const startM = document.getElementById('startMenuModal');
              if (startM && !startM.classList.contains('hidden')) {
                GameState.reopenStartMenuAfterEnc = true;
                startM.classList.add('hidden');
              }
              GameState.returnToEncyclopediaOnBack = true;
              document.getElementById('modalEncyclopedia').classList.add('hidden');
              switchLayer('battle');
              const selEl = document.getElementById('selSandboxSpriteCharacter');
              if (selEl) selEl.value = spKey;
              initEntities(spKey, { includeAlly: false, enemySpriteKey: EncFilter.tryoutEnemyKey || 'random' });
              syncBattleCheatPanelVisibility();
            });

            grid.appendChild(card);
          });
        });
      }

      document.getElementById('btnOpenEncyclopediaTop').addEventListener('click', () => {
        if (activeLayer === 'battle' && GameState.isHexLinkedBattle) {
          Sfx.play('clink');
          return;
        }
        renderEncyclopediaGrid();
        document.getElementById('modalEncyclopedia').classList.remove('hidden');
      });
      document.getElementById('btnCloseEncyclopedia').addEventListener('click', () => {
        document.getElementById('modalEncyclopedia').classList.add('hidden');
        if (GameState.reopenStartMenuAfterEnc || !HexWorld.hasActiveMatch) {
          GameState.reopenStartMenuAfterEnc = false;
          document.getElementById('startMenuModal')?.classList.remove('hidden');
          syncResumeCurrentGameBtn();
        }
      });

      document.querySelectorAll('.enc-fac-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          EncFilter.faction = btn.getAttribute('data-enc-fac') || 'all';
          document.querySelectorAll('.enc-fac-btn').forEach(b => {
            b.className = b.getAttribute('data-enc-fac') === EncFilter.faction
              ? 'enc-fac-btn px-2 py-1 rounded bg-cyan-600 text-white font-black'
              : 'enc-fac-btn px-2 py-1 rounded bg-slate-800 text-slate-300 font-bold';
          });
          renderEncyclopediaGrid();
        });
      });

      document.querySelectorAll('.enc-tier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          EncFilter.tier = parseInt(btn.getAttribute('data-enc-tier'), 10) || 0;
          document.querySelectorAll('.enc-tier-btn').forEach(b => {
            b.className = (parseInt(b.getAttribute('data-enc-tier'), 10) || 0) === EncFilter.tier
              ? 'enc-tier-btn px-2 py-1 rounded bg-indigo-600 text-white font-black'
              : 'enc-tier-btn px-2 py-1 rounded bg-slate-800 text-slate-300 font-bold';
          });
          renderEncyclopediaGrid();
        });
      });

      document.getElementById('selEncTraitFilter').addEventListener('change', (e) => {
        EncFilter.trait = e.target.value;
        renderEncyclopediaGrid();
      });

      document.getElementById('inpEncSearch').addEventListener('input', (e) => {
        EncFilter.search = e.target.value.trim();
        renderEncyclopediaGrid();
      });

      let rafId = null;
      const FIXED_STEP_MS = 1000 / 60;
      let _lastFrameTs = 0;
      let _frameAccum = 0;
      let _lastLoopLayer = '';
      let _lastHexRenderTs = 0;
      let _lastMobileSyncTs = 0;
      function gameLoop(now) {
        const ts = typeof now === 'number' ? now : performance.now();
        if (document.hidden) {
          _lastFrameTs = ts;
          _frameAccum = 0;
          rafId = requestAnimationFrame(gameLoop);
          return;
        }
        if (activeLayer !== _lastLoopLayer) {
          _lastLoopLayer = activeLayer;
          _lastFrameTs = ts;
          _frameAccum = 0;
          _lastHexRenderTs = 0;
        }
        if (activeLayer === 'hex') {
          const isHexAnimating =
            (typeof HexCamera !== 'undefined' && (HexCamera.edgeVx !== 0 || HexCamera.edgeVy !== 0)) ||
            (typeof HexWorld !== 'undefined' && ((HexWorld.artilleryShells && HexWorld.artilleryShells.length > 0) || (HexWorld.floatEffects && HexWorld.floatEffects.length > 0) || !!HexWorld.isEnemyTurnRunning));
          if (isHexAnimating || (ts - _lastHexRenderTs >= 66)) {
            renderHexMap();
            _lastHexRenderTs = ts;
          }
        } else {
          if (!_lastFrameTs) _lastFrameTs = ts;
          const delta = Math.min(100, Math.max(0, ts - _lastFrameTs));
          _lastFrameTs = ts;
          _frameAccum += delta;
          let steps = 0;
          while (_frameAccum >= FIXED_STEP_MS && steps < 4) {
            updateFrame();
            _frameAccum -= FIXED_STEP_MS;
            steps++;
          }
          if (steps >= 4) _frameAccum = 0;
          renderScene();
          if (ts - _lastMobileSyncTs >= 120 && typeof window.__syncMobileTouchOverlay === 'function') {
            window.__syncMobileTouchOverlay();
            _lastMobileSyncTs = ts;
          }
        }
        rafId = requestAnimationFrame(gameLoop);
      }

      // =====================================================================
      // 【V2.8 新增】主選單 (自由模式 / 劇情戰役模式) 與場景背景圖綁定
      // =====================================================================
      const TITLE_HERO_META = {
        student_president: {
          club: '👑 學生會・星耀演藝聯盟',
          name: '[T4-1] 首席學生會長',
          quote: '「在學園星耀棋盤上，以王權與交響巨砲見證真正的戰略吧！」'
        },
        empress_brawler: {
          club: '🥊 體育聯校・豪體會',
          name: '[T4-1] 豪體會女帝總長',
          quote: '「燃燒汗水與毅力！豪體會的鐵壁防線與閃電快攻絕不退縮！」'
        },
        shrine_fox_ace: {
          club: '🦊 傳統和風・神樂組',
          name: '[T4-1] 神樂九尾總長',
          quote: '「百步穿楊破魔矢，縮地暗殺與九尾紅蓮將淨化整座學園戰場！」'
        },
        magical_girl_ace: {
          club: '✨ 極限 Cosplay 研',
          name: '[T4-1] 終極反差・滅世魔法少女',
          quote: '「重裝機甲準備完畢！接下這發星杖霸體・重粒子裂地魔導砲吧！」'
        }
      };

      function setTitleHeroPortrait(heroKey) {
        const meta = TITLE_HERO_META[heroKey] || TITLE_HERO_META.student_president;
        const imgEl = document.getElementById('titleHeroPortraitImg');
        const clubEl = document.getElementById('titlePortraitClubBadge');
        const nameEl = document.getElementById('titleHeroPortraitName');
        const quoteEl = document.getElementById('titleHeroPortraitQuote');
        if (imgEl && SPRITE_DATA[heroKey]) {
          imgEl.src = SPRITE_DATA[heroKey].attack || SPRITE_DATA[heroKey].idle || '';
        }
        if (clubEl) clubEl.textContent = meta.club;
        if (nameEl) nameEl.textContent = meta.name;
        if (quoteEl) quoteEl.textContent = meta.quote;
        document.querySelectorAll('.title-hero-btn').forEach(btn => {
          if (btn.getAttribute('data-hero-key') === heroKey) {
            btn.className = 'title-hero-btn py-1.5 px-1 rounded-lg bg-indigo-600 text-white font-black border border-indigo-300 truncate';
          } else {
            btn.className = 'title-hero-btn py-1.5 px-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 font-bold border border-slate-700 truncate';
          }
        });
      }

      function refreshTitleSaveSummary() {
        const badgeRow = document.getElementById('titleClearBadgesRow');
        if (badgeRow) {
          try {
            const badges = JSON.parse(localStorage.getItem('magic_hex_clear_badges_v32') || '{}');
            const badgeMeta = [
              { k: 'sports', label: '🥊豪體會稱霸' },
              { k: 'shrine', label: '⛩️神樂組稱霸' },
              { k: 'mech', label: '✨Cos研稱霸' },
              { k: 'prefect', label: '👑學生會稱霸' }
            ];
            badgeRow.innerHTML = badgeMeta.map(b => `<span class="px-2 py-0.5 rounded border text-[10px] font-bold ${
              badges[b.k]
                ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }">${badges[b.k] ? '🏆 ' : '🔒 '}${b.label}</span>`).join('');
          } catch (e) {}
        }

        const box = document.getElementById('titleSaveFileSummary');
        if (!box) return;
        try {
          const autoRawT = readRawAutosave();
          let autoCardT = '';
          if (autoRawT) {
            try {
              const ap = JSON.parse(autoRawT);
              const af = FACTIONS[ap.faction] ? FACTIONS[ap.faction].name : (ap.faction || '豪體會');
              const aef = FACTIONS[ap.enemyFaction] ? FACTIONS[ap.enemyFaction].name : (ap.enemyFaction || '學生會');
              autoCardT = `<div class="p-3 rounded-xl bg-emerald-950/60 border border-emerald-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="space-y-0.5">
                  <div class="text-emerald-300 font-black">⚡ 回合自動存檔 <span class="text-[10px] text-slate-400 font-normal">${ap.savedAt || ''}</span></div>
                  <div class="text-amber-200 text-[11px]">📅 TURN ${ap.turn || 1} ｜ 🔵 ${af} vs 🔴 ${aef}</div>
                </div>
                <button type="button" id="btnTitleLoadAutosave" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shrink-0">⚡ 繼續自動存檔</button>
              </div>`;
            } catch (e) {}
          }
          const cards = [1, 2, 3].map(slotIdx => {
            const raw = readRawSaveFromSlot(slotIdx);
            if (!raw) {
              return `<div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div class="font-black text-slate-400">📁 存檔槽位 ${slotIdx} (空槽位)</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">尚無存檔紀錄，可將當前進行中戰局存入此槽位</div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-save-slot="${slotIdx}" class="btn-slot-save px-3 py-1.5 rounded-lg bg-sky-600/30 hover:bg-sky-600/50 border border-sky-400 text-sky-200 font-bold text-xs">💾 存入槽位 ${slotIdx}</button>
                </div>
              </div>`;
            }
            const parsed = JSON.parse(raw);
            const fName = FACTIONS[parsed.faction] ? FACTIONS[parsed.faction].name : (parsed.faction || '豪體會');
            const efName = FACTIONS[parsed.enemyFaction] ? FACTIONS[parsed.enemyFaction].name : (parsed.enemyFaction || '學生會');
            const modeLabel = typeof formatSaveGameModeLabel === 'function'
              ? formatSaveGameModeLabel(parsed)
              : (parsed.gameMode === 'hero_story'
                ? `🌟 英雄故事 (第${parsed.storyChapter || 1}關)`
                : (parsed.gameMode === 'free' ? '🗺️ 自由對戰' : (parsed.gameMode === 'local_pvp' ? '⚔️ 本地雙人 PvP' : `🏆 經典挑戰 (第${parsed.storyChapter || 1}章)`)));
            const uCount = (parsed.units || []).filter(u => u.team === 'ally').length;
            const eCount = (parsed.units || []).filter(u => u.team === 'enemy').length;
            return `<div class="p-3 rounded-xl bg-slate-900 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="text-emerald-300 font-black">✅ 存檔槽位 ${slotIdx} <span class="text-[10px] text-slate-400 font-normal">${parsed.savedAt || ''}</span></div>
                <div class="text-amber-200 text-[11px]">🎮 ${modeLabel} ｜ 📅 TURN ${parsed.turn || 1}</div>
                <div class="text-pink-200 text-[11px]">🔵 ${fName}(${uCount}員/${parsed.gold || 0}G) vs 🔴 ${efName}(${eCount}員)</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-save-slot="${slotIdx}" class="btn-slot-save px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-sky-400/50 text-sky-200 font-bold text-xs">💾 覆蓋</button>
                <button type="button" data-load-slot="${slotIdx}" class="btn-slot-load px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs shadow">📂 讀取槽位 ${slotIdx}</button>
              </div>
            </div>`;
          });
          box.innerHTML = autoCardT + cards.join('');
          document.getElementById('btnTitleLoadAutosave')?.addEventListener('click', () => {
            if (loadAutosave()) {
              document.getElementById('startMenuModal')?.classList.add('hidden');
              switchLayer('hex');
            }
          });
          box.querySelectorAll('.btn-slot-save').forEach(btn => {
            btn.addEventListener('click', () => {
              const sl = Number(btn.getAttribute('data-save-slot')) || 1;
              saveGameToSlot(sl);
            });
          });
          box.querySelectorAll('.btn-slot-load').forEach(btn => {
            btn.addEventListener('click', () => {
              const sl = Number(btn.getAttribute('data-load-slot')) || 1;
              if (loadGameFromSlot(sl)) {
                document.getElementById('startMenuModal').classList.add('hidden');
                switchLayer('hex');
              }
            });
          });
        } catch (e) {
          box.textContent = '讀取存檔資訊時發生錯誤。';
        }
      }

      function syncTitleSettingsButtons() {
        const btnSetAudio = document.getElementById('btnTitleSettingAudio');
        if (btnSetAudio) {
          btnSetAudio.textContent = Sfx.enabled ? '開啟中' : '已關閉';
          btnSetAudio.className = Sfx.enabled ? 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black' : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
        }
        const btnSetSrw = document.getElementById('btnTitleSettingSrw');
        if (btnSetSrw) {
          btnSetSrw.textContent = srwAutoClose ? '自動關閉(4.5s)' : '停留檢視';
        }
        const btnSetFast = document.getElementById('btnTitleSettingFastBuild');
        if (btnSetFast) {
          btnSetFast.textContent = HexWorld.fastBuildMode ? '沙盒秒完工' : '標準週期';
          btnSetFast.className = HexWorld.fastBuildMode ? 'px-3 py-1.5 rounded-lg bg-amber-600 text-white font-black' : 'px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 font-bold';
        }
        const btnSetLoop = document.getElementById('btnTitleSettingLoop');
        if (btnSetLoop) {
          btnSetLoop.textContent = GameState.loopStageEnabled ? '開啟中' : '固定邊界';
          btnSetLoop.className = GameState.loopStageEnabled ? 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black' : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
        }
        if (typeof syncAutoSaveButtons === 'function') syncAutoSaveButtons();
      }

      function switchTitleSection(sec) {
        const sMode = document.getElementById('titleSectionMode');
        const sLoad = document.getElementById('titleSectionLoad');
        const sSet = document.getElementById('titleSectionSettings');
        if (sMode) sMode.classList.toggle('hidden', sec !== 'mode');
        if (sLoad) sLoad.classList.toggle('hidden', sec !== 'load');
        if (sSet) sSet.classList.toggle('hidden', sec !== 'settings');

        const navMode = document.getElementById('titleNavMode');
        const navLoad = document.getElementById('titleNavLoad');
        const navSet = document.getElementById('titleNavSettings');
        if (navMode) {
          navMode.className = sec === 'mode'
            ? 'btn-arcade py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-black text-xs sm:text-sm border-2 border-pink-300 shadow-lg flex items-center justify-center gap-1.5'
            : 'btn-arcade py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-black text-xs sm:text-sm border border-slate-700 flex items-center justify-center gap-1.5';
        }
        if (navLoad) {
          navLoad.className = sec === 'load'
            ? 'btn-arcade py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-white font-black text-xs sm:text-sm border-2 border-amber-300 shadow-lg flex items-center justify-center gap-1.5'
            : 'btn-arcade py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs sm:text-sm border border-amber-500/50 flex items-center justify-center gap-1.5';
        }
        if (navSet) {
          navSet.className = sec === 'settings'
            ? 'btn-arcade py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-xs sm:text-sm border-2 border-emerald-300 shadow-lg flex items-center justify-center gap-1.5'
            : 'btn-arcade py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-300 font-black text-xs sm:text-sm border border-emerald-500/50 flex items-center justify-center gap-1.5';
        }
        if (sec === 'load') refreshTitleSaveSummary();
        if (sec === 'settings') syncTitleSettingsButtons();
      }

      function initSceneBackgroundBanners() {
        const baseHero = document.getElementById('baseSceneHeroBanner');
        if (baseHero && SCENE_BG_DATA.baseHangar) {
          baseHero.style.backgroundImage = `url('${SCENE_BG_DATA.baseHangar}')`;
        }
        const startHero = document.getElementById('startMenuHeroBg');
        if (startHero && SCENE_BG_DATA.battleStage) {
          startHero.style.backgroundImage = `url('${SCENE_BG_DATA.battleStage}')`;
        }
        setTitleHeroPortrait('student_president');
        document.querySelectorAll('.title-hero-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            setTitleHeroPortrait(btn.getAttribute('data-hero-key'));
          });
        });

        const navMode = document.getElementById('titleNavMode');
        const navLoad = document.getElementById('titleNavLoad');
        const navEnc = document.getElementById('titleNavEncyclopedia');
        const navSet = document.getElementById('titleNavSettings');
        if (navMode) navMode.addEventListener('click', () => switchTitleSection('mode'));
        if (navLoad) navLoad.addEventListener('click', () => switchTitleSection('load'));
        if (navEnc) navEnc.addEventListener('click', () => {
          renderEncyclopediaGrid();
          document.getElementById('modalEncyclopedia').classList.remove('hidden');
        });
        if (navSet) navSet.addEventListener('click', () => switchTitleSection('settings'));

        const btnTitleLoadConfirm = document.getElementById('btnTitleLoadConfirm');
        if (btnTitleLoadConfirm) {
          btnTitleLoadConfirm.addEventListener('click', () => {
            const slotToLoad = ['auto', 1, 2, 3].find(s => !!readRawSaveFromSlot(s)) || 1;
            if (loadGameFromSlot(slotToLoad)) {
              document.getElementById('startMenuModal').classList.add('hidden');
              switchLayer('hex');
            } else {
              refreshTitleSaveSummary();
            }
          });
        }

        // Title & Top Bar BGM / SFX buttons (BGM strictly defaults to OFF!)
        const btnBgmTop = document.getElementById('btnToggleBgmTop');
        if (btnBgmTop) btnBgmTop.addEventListener('click', () => Bgm.toggle());
        const btnSetBgm = document.getElementById('btnTitleSettingBgm');
        if (btnSetBgm) btnSetBgm.addEventListener('click', () => Bgm.toggle());

        const btnSfxTop = document.getElementById('btnToggleSfxTop');
        if (btnSfxTop) {
          btnSfxTop.addEventListener('click', () => {
            Sfx.enabled = !Sfx.enabled;
            syncAllAudioBgmButtons();
          });
        }
        const btnSetAudio = document.getElementById('btnTitleSettingAudio');
        if (btnSetAudio) {
          btnSetAudio.addEventListener('click', () => {
            Sfx.enabled = !Sfx.enabled;
            syncAllAudioBgmButtons();
          });
        }
        refreshTitleSaveSummary();
        syncAllAudioBgmButtons();
        const btnSetSrw = document.getElementById('btnTitleSettingSrw');
        if (btnSetSrw) {
          btnSetSrw.addEventListener('click', () => {
            document.getElementById('btnToggleSrwAutoClose').click();
            btnSetSrw.textContent = srwAutoClose ? '自動關閉(4.5s)' : '停留檢視';
          });
        }
        const btnSetFast = document.getElementById('btnTitleSettingFastBuild');
        if (btnSetFast) {
          btnSetFast.addEventListener('click', () => {
            document.getElementById('btnToggleFastBuild').click();
            btnSetFast.textContent = HexWorld.fastBuildMode ? '沙盒秒完工' : '標準週期';
            btnSetFast.className = HexWorld.fastBuildMode ? 'px-3 py-1.5 rounded-lg bg-amber-600 text-white font-black' : 'px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 font-bold';
          });
        }
        const btnSetLoop = document.getElementById('btnTitleSettingLoop');
        if (btnSetLoop) {
          btnSetLoop.addEventListener('click', () => {
            document.getElementById('btnToggleLoopStage').click();
            btnSetLoop.textContent = GameState.loopStageEnabled ? '開啟中' : '固定邊界';
            btnSetLoop.className = GameState.loopStageEnabled ? 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black' : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
          });
        }

        // Board quick floating bar buttons
        const qMenu = document.getElementById('btnBoardQuickMenu');
        if (qMenu) qMenu.addEventListener('click', () => document.getElementById('btnOpenStartMenuTop').click());
        const qBase = document.getElementById('btnBoardQuickBase');
        if (qBase) qBase.addEventListener('click', () => document.getElementById('btnOpenBaseModalTop').click());
        const qEnd = document.getElementById('btnBoardQuickEndTurn');
        if (qEnd) qEnd.addEventListener('click', () => document.getElementById('btnEndTurn').click());

        // Test Add Gold button
        const btnTestGold = document.getElementById('btnTestAddGold');
        if (btnTestGold) {
          btnTestGold.addEventListener('click', () => {
            HexWorld.gold += 5000;
            Sfx.play('burst');
            addHexLog('🧪 【測試工具】已增加 +5000G 測試資金！', 'text-emerald-300 font-bold');
            updateHexUi();
            renderBaseModalContent();
          });
        }
      }

      const startModal = document.getElementById('startMenuModal');
      const tabHeroStory = document.getElementById('tabBtnHeroStoryMode');
      const tabFree = document.getElementById('tabBtnFreeMode');
      const tabStory = document.getElementById('tabBtnStoryMode');
      const panelHeroStory = document.getElementById('panelHeroStoryMode');
      const panelFree = document.getElementById('panelFreeMode');
      const panelStory = document.getElementById('panelStoryMode');

      let selectedHeroRouteFaction = 'sports';
      function renderHeroRouteSelectUI(routeKey) {
        selectedHeroRouteFaction = routeKey || 'sports';
        const routeCfg = HERO_CAMPAIGN_ROUTES[selectedHeroRouteFaction] || HERO_CAMPAIGN_ROUTES.sports;
        document.querySelectorAll('.btn-hero-route-fac').forEach(btn => {
          const rk = btn.getAttribute('data-hero-route');
          btn.className = rk === selectedHeroRouteFaction
            ? 'btn-hero-route-fac py-2 px-2 rounded-xl bg-gradient-to-r from-pink-600 to-amber-600 text-white font-black border-2 border-amber-200 shadow text-xs'
            : 'btn-hero-route-fac py-2 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold border border-slate-700 text-xs';
        });
        const previewEl = document.getElementById('heroRouteRosterPreview');
        if (previewEl) {
          const roleLabels = { ace: '👑近戰皇牌', assassin: '🗡️破甲刺客(近)', cc: '🛡️鐵壁重坦(近)', artillery: '🎯破甲重砲(遠)' };
          previewEl.innerHTML = `<div class="text-amber-300 font-bold mb-1">✨ 【${routeCfg.name}】專屬四英雄（3近1遠・1.2倍同階能力・跨關繼承等級）：</div>` +
            `<div class="grid grid-cols-1 sm:grid-cols-2 gap-1">` +
            routeCfg.heroes.map(h => `<div class="px-2 py-1 rounded bg-slate-950 border border-slate-800 flex items-center justify-between">
              <span class="text-white font-bold">★ ${h.title}・${h.heroName}</span>
              <span class="text-cyan-300 text-[10px]">${roleLabels[h.role] || h.role}</span>
            </div>`).join('') +
            `</div>`;
        }
        const t1 = document.getElementById('heroStage1Title');
        const t2 = document.getElementById('heroStage2Title');
        const t3 = document.getElementById('heroStage3Title');
        if (t1) t1.textContent = routeCfg.stageTitles[0];
        if (t2) t2.textContent = routeCfg.stageTitles[1];
        if (t3) t3.textContent = routeCfg.stageTitles[2];
      }

      document.querySelectorAll('.btn-hero-route-fac').forEach(btn => {
        btn.addEventListener('click', () => {
          renderHeroRouteSelectUI(btn.getAttribute('data-hero-route'));
          Sfx.play('clink');
        });
      });
      renderHeroRouteSelectUI('sports');

      document.querySelectorAll('.btn-start-hero-stage').forEach(btn => {
        btn.addEventListener('click', () => {
          const stNum = parseInt(btn.getAttribute('data-hero-stage'), 10) || 1;
          const hasRouteProgress = HexWorld.heroCampaign &&
            HexWorld.heroCampaign.routeFaction === selectedHeroRouteFaction &&
            ((HexWorld.heroCampaign.unlockedStage || 1) > 1 || Object.values(HexWorld.heroCampaign.heroes || {}).some(h => (h.level || 1) > 1 || (h.exp || 0) > 0));

          if (stNum === 1 && hasRouteProgress) {
            const ok = window.confirm('⚠️ 目前此路線已有推進進度與英雄等級紀錄！\n點擊確定將「重置該路線英雄等級至 Lv.1」從第一關重新開始（不影響 localStorage 舊存檔）。確定要重開第一關嗎？');
            if (!ok) return;
          }

          const keepExistingHeroes = (HexWorld.heroCampaign && HexWorld.heroCampaign.routeFaction === selectedHeroRouteFaction && stNum > 1);
          initHexWorld({
            mode: 'hero_story',
            chapter: stNum,
            allyFaction: selectedHeroRouteFaction,
            resetHeroCampaign: !keepExistingHeroes
          });
          HexWorld.hasActiveMatch = true;
          syncResumeCurrentGameBtn();
          switchLayer('hex');
          startModal.classList.add('hidden');
          saveTurnAutosave(false, { reason: 'turn_start' });
          Sfx.play('burst');
        });
      });

      const switchModeSubTab = (sub) => {
        const inactiveCls = 'px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs sm:text-sm border border-slate-700';
        if (tabHeroStory) tabHeroStory.className = sub === 'hero' ? 'px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-pink-600 text-white font-black text-xs sm:text-sm border border-amber-200 shadow' : inactiveCls;
        if (tabStory) tabStory.className = sub === 'story' ? 'px-3.5 py-1.5 rounded-xl bg-fuchsia-600 text-white font-black text-xs sm:text-sm border border-fuchsia-300 shadow' : inactiveCls;
        if (tabFree) tabFree.className = sub === 'free' ? 'px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-xs sm:text-sm border border-indigo-300 shadow' : inactiveCls;
        if (panelHeroStory) panelHeroStory.classList.toggle('hidden', sub !== 'hero');
        if (panelStory) panelStory.classList.toggle('hidden', sub !== 'story');
        if (panelFree) panelFree.classList.toggle('hidden', sub !== 'free');
      };

      if (tabHeroStory) tabHeroStory.addEventListener('click', () => switchModeSubTab('hero'));
      if (tabStory) tabStory.addEventListener('click', () => switchModeSubTab('story'));
      if (tabFree) tabFree.addEventListener('click', () => switchModeSubTab('free'));

      const btnOpenStartTop = document.getElementById('btnOpenStartMenuTop');
      if (btnOpenStartTop && startModal) {
        btnOpenStartTop.addEventListener('click', () => {
          if (GameState.returnToEncyclopediaOnBack) {
            GameState.returnToEncyclopediaOnBack = false;
            GameState.isWaitingForStart = false;
            document.getElementById('battleReadyStartOverlay')?.classList.add('hidden');
          }
          syncResumeCurrentGameBtn();
          startModal.classList.remove('hidden');
        });
      }
      const btnResumeGame = document.getElementById('btnResumeCurrentGame');
      if (btnResumeGame && startModal) {
        btnResumeGame.addEventListener('click', () => {
          if (!HexWorld.hasActiveMatch) return;
          startModal.classList.add('hidden');
        });
      }

      document.getElementById('btnStartLocalPvpHex')?.addEventListener('click', () => {
        const allyFaction = document.getElementById('selFreeAllyFaction').value || 'sports';
        const enemyFaction = document.getElementById('selFreeEnemyFaction').value || 'prefect';
        const allyGold = parseInt(document.getElementById('selFreeAllyGold').value, 10) || 1600;
        const enemyGold = parseInt(document.getElementById('selFreeEnemyGold').value, 10) || 1600;
        const allyTech = parseInt(document.getElementById('selFreeAllyTech').value, 10) || 1;
        const enemyTech = parseInt(document.getElementById('selFreeEnemyTech').value, 10) || 1;

        const mapTemplate = document.getElementById('selFreeMapTemplate')?.value || 'classic';
        initHexWorld({
          mode: 'local_pvp',
          allyFaction,
          enemyFaction,
          allyGold,
          enemyGold,
          allyTech,
          enemyTech,
          mapTemplate
        });
        GameState.isLocal2P = true;
        if (typeof syncLocal2PButton === 'function') syncLocal2PButton();
        HexWorld.hasActiveMatch = true;
        syncResumeCurrentGameBtn();
        switchLayer('hex');
        startModal.classList.add('hidden');
        saveTurnAutosave(false, { reason: 'turn_start' });
        Sfx.play('burst');
        addHexLog('👥 【雙人玩家熱座對戰開始！】1P 藍方先攻，按結束回合後切換至 2P 紅方，接戰自動進入雙人同屏 2.5D 對打！', 'text-amber-300 font-black');
      });

      const btnStartFree = document.getElementById('btnStartFreeGame');
      if (btnStartFree) {
        btnStartFree.addEventListener('click', () => {
          const allyFaction = document.getElementById('selFreeAllyFaction').value || 'sports';
          const enemyFaction = document.getElementById('selFreeEnemyFaction').value || 'prefect';
          const allyGold = parseInt(document.getElementById('selFreeAllyGold').value, 10) || 1600;
          const enemyGold = parseInt(document.getElementById('selFreeEnemyGold').value, 10) || 1600;
          const allyTech = parseInt(document.getElementById('selFreeAllyTech').value, 10) || 1;
          const enemyTech = parseInt(document.getElementById('selFreeEnemyTech').value, 10) || 1;

          const mapTemplate = document.getElementById('selFreeMapTemplate')?.value || 'classic';
          initHexWorld({
            mode: 'free',
            allyFaction,
            enemyFaction,
            allyGold,
            enemyGold,
            allyTech,
            enemyTech,
            mapTemplate
          });
          HexWorld.hasActiveMatch = true;
          syncResumeCurrentGameBtn();
          switchLayer('hex');
          startModal.classList.add('hidden');
          saveTurnAutosave(false, { reason: 'turn_start' });
          Sfx.play('burst');
        });
      }

      document.querySelectorAll('.btn-start-story').forEach(btn => {
        btn.addEventListener('click', () => {
          const ch = parseInt(btn.getAttribute('data-story-chapter'), 10) || 1;
          const presets = {
            1: { mode: 'story', chapter: 1, allyFaction: 'sports', enemyFaction: 'shrine', allyGold: 1600, enemyGold: 2000, allyTech: 2, enemyTech: 2 },
            2: { mode: 'story', chapter: 2, allyFaction: 'shrine', enemyFaction: 'mech', allyGold: 2600, enemyGold: 3600, allyTech: 2, enemyTech: 3 },
            3: { mode: 'story', chapter: 3, allyFaction: 'sports', enemyFaction: 'prefect', allyGold: 3600, enemyGold: 5200, allyTech: 2, enemyTech: 3 }
          };
          initHexWorld(presets[ch] || presets[1]);
          HexWorld.hasActiveMatch = true;
          syncResumeCurrentGameBtn();
          switchLayer('hex');
          startModal.classList.add('hidden');
          saveTurnAutosave(false, { reason: 'turn_start' });
          Sfx.play('burst');
        });
      });

      window.onload = function () {
        preloadAllSprites();
        initSceneBackgroundBanners();
        initHexWorld();
        HexWorld.hasActiveMatch = false;
        syncResumeCurrentGameBtn();
        initEntities();
        switchLayer('hex');
        if (rafId) cancelAnimationFrame(rafId);
        gameLoop();
      };
  
      // v11.2 UI/UX Refactor Listeners
      (function initV70UiControls() {
        const drawerBtn = document.getElementById('btnToggleTopSystemDrawer');
        const drawer = document.getElementById('topSystemDrawer');
        if (drawerBtn && drawer) {
          drawerBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            drawer.classList.toggle('hidden');
          });
          document.addEventListener('click', (ev) => {
            if (!drawer.classList.contains('hidden') && !drawer.contains(ev.target) && ev.target !== drawerBtn) {
              drawer.classList.add('hidden');
            }
          });
          ['btnOpenEncyclopediaTop', 'btnOpenSaveManagerTop', 'btnOpenControlsTop'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => drawer.classList.add('hidden'));
          });
        }
        const vpadBtn = document.getElementById('btnToggleVirtualPad');
        const vpadBody = document.getElementById('virtualControlsBody');
        if (vpadBtn && vpadBody) {
          vpadBtn.addEventListener('click', () => {
            const isHidden = vpadBody.classList.toggle('hidden');
            vpadBtn.textContent = isHidden ? '⌨️ 展開觸控按鍵 ▾' : '⌨️ 收合觸控按鍵 ▴';
          });
        }
        document.getElementById('btnBackHexFloating')?.addEventListener('click', () => {
          document.getElementById('btnBackHexQuick')?.click();
        });
        document.getElementById('btnBackHexFromPause')?.addEventListener('click', () => {
          if (GameState.isHexLinkedBattle && !GameState.returnToEncyclopediaOnBack && !GameState.isTimeUp) {
            // 【V11.8 修正】實戰禁止中途撤退/取消，改為直接開啟 AI 託管並繼續戰鬥至分出勝負或時間到
            GameState.playerAutoAi = true;
            if (typeof syncBattleAutoAiBtn === 'function') syncBattleAutoAiBtn();
            GameState.isPaused = false;
            document.getElementById('battlePauseOverlay')?.classList.add('hidden');
            const pauseBtn = document.getElementById('btnBattlePause');
            if (pauseBtn) pauseBtn.textContent = '⏸ 暫停(P)';
            return;
          }
          document.getElementById('battlePauseOverlay')?.classList.add('hidden');
          GameState.isPaused = false;
          document.getElementById('btnBackHexQuick')?.click();
        });
      })();

      // =========================================================================
      // 【v12.2 修正與新增功能】設定記憶、音量滑桿、規則速查卡、下一隻未行動(Tab)
      // =========================================================================
      (function initV122Enhancements() {
        // 1. 載入儲存的環境設定 (BGM/SFX/音量/SRW/快建/循環卷軸)
        const saved = loadUserSettings();
        if (saved) {
          if (typeof saved.bgmVolume === 'number') Bgm.volume = saved.bgmVolume;
          if (typeof saved.sfxVolume === 'number') Sfx.volume = saved.sfxVolume;
          if (typeof saved.sfxEnabled === 'boolean') Sfx.enabled = saved.sfxEnabled;
          if (typeof saved.bgmEnabled === 'boolean') Bgm.enabled = saved.bgmEnabled;
          if (typeof saved.srwAutoClose === 'boolean') srwAutoClose = saved.srwAutoClose;
          if (typeof saved.fastBuildMode === 'boolean') HexWorld.fastBuildMode = saved.fastBuildMode;
          if (typeof saved.loopStageEnabled === 'boolean') GameState.loopStageEnabled = saved.loopStageEnabled;
          else if (typeof saved.stageLoopEnabled === 'boolean') GameState.loopStageEnabled = saved.stageLoopEnabled;
          if (typeof saved.autoSaveEnabled === 'boolean') HexWorld.autoSaveEnabled = saved.autoSaveEnabled;
        }
        const rngBgm = document.getElementById('rngBgmVolume');
        const lblBgm = document.getElementById('lblBgmVol');
        const rngSfx = document.getElementById('rngSfxVolume');
        const lblSfx = document.getElementById('lblSfxVol');
        if (rngBgm && lblBgm) {
          rngBgm.value = String(Math.round(Bgm.volume * 100));
          lblBgm.textContent = `${Math.round(Bgm.volume * 100)}%`;
          rngBgm.addEventListener('input', () => {
            const pct = Number(rngBgm.value) || 0;
            lblBgm.textContent = `${pct}%`;
            Bgm.setVolume(pct / 100);
          });
        }
        if (rngSfx && lblSfx) {
          rngSfx.value = String(Math.round(Sfx.volume * 100));
          lblSfx.textContent = `${Math.round(Sfx.volume * 100)}%`;
          rngSfx.addEventListener('input', () => {
            const pct = Number(rngSfx.value) || 0;
            lblSfx.textContent = `${pct}%`;
            Sfx.volume = pct / 100;
            saveUserSettings();
          });
          rngSfx.addEventListener('change', () => Sfx.play('shoot_light'));
        }
        // Hook existing setting buttons to persist on click
        ['btnTitleSettingAudio', 'btnTitleSettingSrw', 'btnTitleSettingFastBuild', 'btnTitleSettingLoop', 'btnToggleSfxTop', 'btnToggleAudio', 'btnToggleSrwAutoClose', 'btnToggleFastBuild', 'btnToggleLoopStage'].forEach(id => {
          document.getElementById(id)?.addEventListener('click', () => setTimeout(saveUserSettings, 0));
        });
        if (typeof syncAllAudioBgmButtons === 'function') syncAllAudioBgmButtons();
        if (typeof syncAutoSaveButtons === 'function') syncAutoSaveButtons();
        if (typeof syncTitleSettingsButtons === 'function') syncTitleSettingsButtons();

        // 2. 規則速查卡 Modal 綁定
        const modalRules = document.getElementById('modalRulesCard');
        const openRules = () => {
          document.getElementById('topSystemDrawer')?.classList.add('hidden');
          modalRules?.classList.remove('hidden');
        };
        const closeRules = () => modalRules?.classList.add('hidden');
        document.getElementById('btnOpenRulesFromTitle')?.addEventListener('click', openRules);
        document.getElementById('btnOpenRulesTop')?.addEventListener('click', openRules);
        document.getElementById('btnCloseRulesCard')?.addEventListener('click', closeRules);
        modalRules?.addEventListener('click', (e) => { if (e.target === modalRules) closeRules(); });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && modalRules && !modalRules.classList.contains('hidden')) {
            closeRules();
          }
        });

        // 3. 下一隻未行動單位 (按鈕 + Tab 快捷鍵)
        let lastCycledUnitUid = null;
        function getUnactedActiveUnits() {
          const team = typeof getActivePlayerTeam === 'function' ? getActivePlayerTeam() : 'ally';
          return (HexWorld.units || []).filter(u => u.team === team && !u.acted && u.hp > 0);
        }
        function updateNextUnactedButton() {
          const btn = document.getElementById('btnNextUnactedUnit');
          const endBtn = document.getElementById('btnBoardQuickEndTurn');
          if (!btn) return;
          const list = getUnactedActiveUnits();
          if (list.length > 0) {
            btn.textContent = `⏭️ 未行動 (${list.length})`;
            btn.classList.remove('opacity-60');
            endBtn?.classList.remove('endturn-ready-pulse');
          } else {
            btn.textContent = '✅ 全員待機';
            btn.classList.add('opacity-60');
            if (HexWorld.hasActiveMatch && !HexWorld.isEnemyTurnRunning) {
              endBtn?.classList.add('endturn-ready-pulse');
            }
          }
        }
        function cycleNextUnactedUnit() {
          if (typeof activeLayer !== 'undefined' && activeLayer !== 'hex') return;
          if (HexWorld.isEnemyTurnRunning || HexWorld.pendingEngagement) return;
          const actingUnit = (HexWorld.units || []).find(u => u.team === (typeof getActivePlayerTeam === 'function' ? getActivePlayerTeam() : 'ally') && u.moved && !u.acted);
          if (actingUnit) {
            selectHex(actingUnit.col, actingUnit.row, true, true);
            addHexLog(`⚠️ ${actingUnit.name} 已移動尚未待機，請先完成指令或悔棋！`, 'text-amber-300 font-bold');
            return;
          }
          const list = getUnactedActiveUnits();
          if (list.length === 0) {
            addHexLog('✅ 本回合所有部隊皆已行動完畢，可點擊「🌙 結束回合」！', 'text-emerald-300 font-bold');
            Sfx.play('clink');
            updateNextUnactedButton();
            return;
          }
          list.sort((a, b) => (a.col - b.col) || (a.row - b.row) || (a.uid - b.uid));
          let idx = list.findIndex(u => u.uid === lastCycledUnitUid);
          const nextU = list[(idx + 1) % list.length];
          lastCycledUnitUid = nextU.uid;
          // Center camera smoothly on the unit if zoomed in
          if (typeof HexCamera !== 'undefined' && HexCamera.scale > 1.05 && typeof HexCamera.focusOnHex === 'function') {
            HexCamera.focusOnHex(nextU.col, nextU.row);
          }
          selectHex(nextU.col, nextU.row, true, true);
          Sfx.play('shoot_light');
          updateNextUnactedButton();
        }
        document.getElementById('btnNextUnactedUnit')?.addEventListener('click', cycleNextUnactedUnit);
        document.addEventListener('keydown', (e) => {
          if (e.key !== 'Tab') return;
          if (typeof activeLayer !== 'undefined' && activeLayer !== 'hex') return;
          // Do not intercept Tab when a modal is open
          const blockingModals = ['startMenuModal', 'inBoardBaseModal', 'modalEncyclopedia', 'modalSaveManager', 'modalControlSettings', 'modalRulesCard', 'storyIntroModal', 'victoryScreenModal', 'defeatScreenModal'];
          if (blockingModals.some(id => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); })) return;
          e.preventDefault();
          cycleNextUnactedUnit();
        });
        // Keep badge synced automatically with updateHexUi
        if (typeof updateHexUi === 'function') {
          const _origUpdateHexUi = updateHexUi;
          updateHexUi = function() {
            const r = _origUpdateHexUi.apply(this, arguments);
            updateNextUnactedButton();
            return r;
          };
          updateNextUnactedButton();
        }
      })();

      // =========================================================================
      // 【v12.2 UI升級】主選單「大分支 → 細分支」、基地雙分頁、職階篩選、戰報摺疊
      // =========================================================================
      (function initV122UiPolish() {
        const hubView = document.getElementById('titleHubView');
        const backBar = document.getElementById('titleDetailBackBar');
        const breadcrumb = document.getElementById('titleDetailBreadcrumb');
        const secMode = document.getElementById('titleSectionMode');
        const secLoad = document.getElementById('titleSectionLoad');
        const secSet = document.getElementById('titleSectionSettings');
        const pHero = document.getElementById('panelHeroStoryMode');
        const pClassic = document.getElementById('panelStoryMode');
        const pFree = document.getElementById('panelFreeMode');

        function showTitleHub() {
          hubView?.classList.remove('hidden');
          backBar?.classList.add('hidden');
          secMode?.classList.add('hidden');
          secLoad?.classList.add('hidden');
          secSet?.classList.add('hidden');
        }

        function openTitleBranch(branch) {
          hubView?.classList.add('hidden');
          backBar?.classList.remove('hidden');
          secMode?.classList.add('hidden');
          secLoad?.classList.add('hidden');
          secSet?.classList.add('hidden');
          pHero?.classList.add('hidden');
          pClassic?.classList.add('hidden');
          pFree?.classList.add('hidden');

          if (branch === 'hero') {
            if (breadcrumb) breadcrumb.textContent = '🌟 英雄故事模式（4 大社團 × 3 關硬核戰役）';
            secMode?.classList.remove('hidden');
            pHero?.classList.remove('hidden');
          } else if (branch === 'free') {
            if (breadcrumb) breadcrumb.textContent = '🗺️ 自由對戰 / 本地雙人 (Free Skirmish)';
            secMode?.classList.remove('hidden');
            pFree?.classList.remove('hidden');
          } else if (branch === 'classic') {
            if (breadcrumb) breadcrumb.textContent = '🏆 經典挑戰關卡（原版 3 章戰役）';
            secMode?.classList.remove('hidden');
            pClassic?.classList.remove('hidden');
          } else if (branch === 'load') {
            if (breadcrumb) breadcrumb.textContent = '📂 讀取存檔 / 回合自動存檔';
            secLoad?.classList.remove('hidden');
            if (typeof refreshTitleSaveSummary === 'function') refreshTitleSaveSummary();
          } else if (branch === 'settings') {
            if (breadcrumb) breadcrumb.textContent = '⚙️ 遊戲環境與音量設定';
            secSet?.classList.remove('hidden');
            if (typeof syncTitleSettingsButtons === 'function') syncTitleSettingsButtons();
          }
          if (typeof Sfx !== 'undefined') Sfx.play('shoot_light');
        }

        document.getElementById('btnHubHeroStory')?.addEventListener('click', () => openTitleBranch('hero'));
        document.getElementById('btnHubFreeMode')?.addEventListener('click', () => openTitleBranch('free'));
        document.getElementById('btnHubClassicStory')?.addEventListener('click', () => openTitleBranch('classic'));
        document.getElementById('btnHubLoadSave')?.addEventListener('click', () => openTitleBranch('load'));
        document.getElementById('btnTitleBackToHub')?.addEventListener('click', () => {
          showTitleHub();
          if (typeof Sfx !== 'undefined') Sfx.play('clink');
        });
        // Override top Settings pill to enter clean Settings branch with Back bar
        document.getElementById('titleNavSettings')?.addEventListener('click', () => openTitleBranch('settings'));
        // Reset to clean Hub whenever opening Start Menu from top bar
        document.getElementById('btnOpenStartMenuTop')?.addEventListener('click', () => showTitleHub());
        document.getElementById('btnVictoryOpenStartMenu')?.addEventListener('click', () => showTitleHub());
        document.getElementById('btnDefeatBackMenu')?.addEventListener('click', () => showTitleHub());
        showTitleHub();

        // 2. 基地指揮所雙分頁切換 + 職階篩選
        const tabRecruit = document.getElementById('btnBaseTabRecruit');
        const tabHangar = document.getElementById('btnBaseTabHangar');
        const panelRecruit = document.getElementById('basePanelRecruit');
        const panelHangar = document.getElementById('basePanelHangar');
        function setBaseTab(which) {
          const isHangar = which === 'hangar';
          panelRecruit?.classList.toggle('hidden', isHangar);
          panelHangar?.classList.toggle('hidden', !isHangar);
          tabRecruit?.classList.toggle('ui-base-tab-active', !isHangar);
          tabHangar?.classList.toggle('ui-base-tab-active', isHangar);
        }
        tabRecruit?.addEventListener('click', () => setBaseTab('recruit'));
        tabHangar?.addEventListener('click', () => setBaseTab('hangar'));

        document.querySelectorAll('.role-filter-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            HexWorld.catalogFilterRole = btn.getAttribute('data-role') || 'all';
            document.querySelectorAll('.role-filter-btn').forEach(b => {
              b.classList.toggle('ui-role-pill-active', b === btn);
            });
            if (typeof renderBaseModalContent === 'function') renderBaseModalContent();
          });
        });

        // 3. 戰場即時快訊 2 行摺疊 / 展開切換
        const logBox = document.getElementById('hexBattleLog');
        const logToggle = document.getElementById('btnToggleBattleLog');
        if (logBox && logToggle) {
          let expanded = false;
          logToggle.addEventListener('click', () => {
            expanded = !expanded;
            logBox.classList.toggle('ui-log-collapsed', !expanded);
            logBox.classList.toggle('ui-log-expanded', expanded);
            logToggle.textContent = expanded ? '收合戰報 ▴' : '展開完整戰報 ▾';
          });
        }
      })();

