'use strict';
// 街機音效合成器 (Web Audio API)、自動驗證追蹤器與雙層視圖切換器
      // =========================================================================
      const SETTINGS_STORAGE_KEY = 'magic_hex_settings_v122';
      function loadUserSettings() {
        try {
          const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
          if (!raw) return null;
          return JSON.parse(raw);
        } catch (e) { return null; }
      }
      function saveUserSettings() {
        try {
          const payload = {
            bgmEnabled: !!(typeof Bgm !== 'undefined' && Bgm.enabled),
            sfxEnabled: !!(typeof Sfx !== 'undefined' && Sfx.enabled),
            bgmVolume: typeof Bgm !== 'undefined' ? Bgm.volume : 0.42,
            sfxVolume: typeof Sfx !== 'undefined' ? Sfx.volume : 1.0,
            srwAutoClose: typeof srwAutoClose !== 'undefined' ? !!srwAutoClose : false,
            fastBuildMode: typeof HexWorld !== 'undefined' ? !!HexWorld.fastBuildMode : false,
            loopStageEnabled: typeof GameState !== 'undefined' ? !!GameState.loopStageEnabled : true,
            autoSaveEnabled: typeof HexWorld !== 'undefined' ? HexWorld.autoSaveEnabled !== false : true
          };
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
        } catch (e) {}
      }

      const Sfx = {
        enabled: true,
        volume: 1.0,
        ctx: null,
        masterGain: null,
        init() {
          if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new Ctx();
          }
        },
        play(type) {
          if (!this.enabled) return;
          try {
            this.init();
            if (!this.ctx) return;
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            if (!this.masterGain) {
              this.masterGain = this.ctx.createGain();
              this.masterGain.connect(this.ctx.destination);
            }
            this.masterGain.gain.setValueAtTime(Math.max(0, Math.min(1.5, this.volume)), now);
            osc.connect(gain);
            gain.connect(this.masterGain);

            if (type === 'punch1') {
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(190, now);
              osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
              gain.gain.setValueAtTime(0.18, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
              osc.start(now);
              osc.stop(now + 0.08);
            } else if (type === 'punch3') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(150, now);
              osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
              gain.gain.setValueAtTime(0.24, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
              osc.start(now);
              osc.stop(now + 0.16);
            } else if (type === 'shoot_light') {
              osc.type = 'sine';
              osc.frequency.setValueAtTime(520, now);
              osc.frequency.exponentialRampToValueAtTime(220, now + 0.1);
              gain.gain.setValueAtTime(0.14, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
              osc.start(now);
              osc.stop(now + 0.1);
            } else if (type === 'shoot_heavy' || type === 'artillery') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(240, now);
              osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
              gain.gain.setValueAtTime(0.26, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
              osc.start(now);
              osc.stop(now + 0.28);
            } else if (type === 'burst') {
              osc.type = 'square';
              osc.frequency.setValueAtTime(320, now);
              osc.frequency.exponentialRampToValueAtTime(85, now + 0.24);
              gain.gain.setValueAtTime(0.22, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);
              osc.start(now);
              osc.stop(now + 0.24);
            } else if (type === 'bounce') {
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(120, now);
              osc.frequency.exponentialRampToValueAtTime(260, now + 0.12);
              gain.gain.setValueAtTime(0.2, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
              osc.start(now);
              osc.stop(now + 0.12);
            } else if (type === 'sword_wave') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(920, now);
              osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
              gain.gain.setValueAtTime(0.15, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
              osc.start(now);
              osc.stop(now + 0.14);
            } else if (type === 'arrow') {
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(1150, now);
              osc.frequency.exponentialRampToValueAtTime(380, now + 0.09);
              gain.gain.setValueAtTime(0.13, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
              osc.start(now);
              osc.stop(now + 0.09);
            } else if (type === 'magic') {
              osc.type = 'sine';
              osc.frequency.setValueAtTime(660, now);
              osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
              gain.gain.setValueAtTime(0.13, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
              osc.start(now);
              osc.stop(now + 0.12);
            } else if (type === 'laser') {
              osc.type = 'square';
              osc.frequency.setValueAtTime(880, now);
              osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);
              gain.gain.setValueAtTime(0.12, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.13);
              osc.start(now);
              osc.stop(now + 0.13);
            } else if (type === 'note') {
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(523.25, now);
              osc.frequency.setValueAtTime(659.25, now + 0.05);
              gain.gain.setValueAtTime(0.13, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
              osc.start(now);
              osc.stop(now + 0.14);
            } else {
              osc.type = 'sine';
              osc.frequency.setValueAtTime(440, now);
              osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
              gain.gain.setValueAtTime(0.12, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
              osc.start(now);
              osc.stop(now + 0.08);
            }
          } catch (e) {}
        }
      };

      // =========================================================================
      // 【V3.2 新增】雙曲風合成背景音樂引擎 (Bgm：預設關閉 enabled = false，支援手動開關)
      // =========================================================================

      function playUnitRangedSfx(unit) {
        if (!unit) { Sfx.play('shoot_light'); return; }
        const sk = unit.spriteKey || '';
        if (['kendo_princess', 'iaido_swordswoman', 'student_council', 'takarazuka_fencer'].includes(sk)) Sfx.play('sword_wave');
        else if (['shrine_miko', 'archery_artillery', 'divine_archer', 'ninja_trainee', 'kunoichi_ninja', 'fuma_shuriken'].includes(sk)) Sfx.play('arrow');
        else if (['junior_magigirl', 'magical_girl_ace', 'talisman_miko', 'broom_miko', 'white_fox_scout', 'shrine_fox_ace'].includes(sk)) Sfx.play('magic');
        else if (['tesla_artillery', 'skater_drone_girl', 'otaku_sniper', 'cardboard_mecha', 'vtuber_director'].includes(sk)) Sfx.play('laser');
        else if (['choir_diva', 'rock_guitarist', 'sousaphone_artillery', 'timpani_artillery', 'symphony_conductor', 'goth_lolita_cello'].includes(sk)) Sfx.play('note');
        else if (unit.role === 'artillery' || unit.isVehicle) Sfx.play('shoot_heavy');
        else Sfx.play('shoot_light');
      }

      const Bgm = {
        enabled: false, // 嚴格預設關閉！
        volume: 0.42,
        mapAudio: null,
        battleAudio: null,
        currentTrack: null,
        setVolume(v) {
          this.volume = Math.max(0, Math.min(1, Number(v) || 0));
          if (this.mapAudio) this.mapAudio.volume = this.volume;
          if (this.battleAudio) this.battleAudio.volume = Math.min(1, this.volume * 1.05);
          saveUserSettings();
        },
        initTracks() {
          if (!this.mapAudio && typeof Audio !== 'undefined') {
            this.mapAudio = new Audio('assets/bgm/ost_academy_tactics_map.mp3');
            this.mapAudio.loop = true;
            this.mapAudio.volume = this.volume;
          }
          if (!this.battleAudio && typeof Audio !== 'undefined') {
            this.battleAudio = new Audio('assets/bgm/ost_academy_battle_fury.mp3');
            this.battleAudio.loop = true;
            this.battleAudio.volume = Math.min(1, this.volume * 1.05);
          }
        },
        start() {
          if (!this.enabled) { this.stop(); return; }
          try {
            this.initTracks();
            const isBattle = (typeof activeLayer !== 'undefined' && activeLayer === 'battle');
            const targetKey = isBattle ? 'battle' : 'hex';
            if (this.currentTrack === targetKey) {
              const activeA = isBattle ? this.battleAudio : this.mapAudio;
              if (activeA && activeA.paused) activeA.play().catch(() => {});
              return;
            }
            const playA = isBattle ? this.battleAudio : this.mapAudio;
            const pauseA = isBattle ? this.mapAudio : this.battleAudio;
            if (pauseA) pauseA.pause();
            if (playA) {
              playA.currentTime = 0;
              playA.play().catch(() => {});
            }
            this.currentTrack = targetKey;
          } catch (e) {}
        },
        stop() {
          try {
            if (this.mapAudio) this.mapAudio.pause();
            if (this.battleAudio) this.battleAudio.pause();
          } catch (e) {}
          this.currentTrack = null;
        },
        toggle() {
          this.enabled = !this.enabled;
          if (this.enabled) this.start();
          else this.stop();
          syncAllAudioBgmButtons();
          saveUserSettings();
        }
      };

      function syncAllAudioBgmButtons() {
        const btnBgmTop = document.getElementById('btnToggleBgmTop');
        if (btnBgmTop) {
          btnBgmTop.textContent = Bgm.enabled ? '🎵 BGM: 開' : '🎵 BGM: 關';
          btnBgmTop.className = Bgm.enabled
            ? 'px-2.5 py-2 rounded-xl bg-fuchsia-600/35 hover:bg-fuchsia-600/50 border border-fuchsia-400 text-xs font-black text-fuchsia-200'
            : 'px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-400';
        }
        const btnSetBgm = document.getElementById('btnTitleSettingBgm');
        if (btnSetBgm) {
          btnSetBgm.textContent = Bgm.enabled ? '開啟中' : '已關閉';
          btnSetBgm.className = Bgm.enabled
            ? 'px-3 py-1.5 rounded-lg bg-fuchsia-600 text-white font-black'
            : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
        }
        const btnSfxTop = document.getElementById('btnToggleSfxTop');
        if (btnSfxTop) {
          btnSfxTop.textContent = Sfx.enabled ? '🔊 音效: 開' : '🔇 音效: 關';
          btnSfxTop.className = Sfx.enabled
            ? 'px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-emerald-500/40 text-xs font-bold text-emerald-300'
            : 'px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-500';
        }
        const aIcon = document.getElementById('audioIcon');
        const aText = document.getElementById('audioText');
        if (aIcon) aIcon.textContent = Sfx.enabled ? '🔊' : '🔇';
        if (aText) aText.textContent = Sfx.enabled ? '街機音效: 開' : '街機音效: 關';
        const btnSetAudio = document.getElementById('btnTitleSettingAudio');
        if (btnSetAudio) {
          btnSetAudio.textContent = Sfx.enabled ? '開啟中' : '已關閉';
          btnSetAudio.className = Sfx.enabled
            ? 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black'
            : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
        }
      }

      function syncAutoSaveButtons() {
        const enabled = typeof HexWorld === 'undefined' ? true : (HexWorld.autoSaveEnabled !== false);
        const btnTop = document.getElementById('btnToggleAutoSaveTop');
        if (btnTop) {
          btnTop.textContent = enabled ? '⚡ 自動存檔: 開' : '⚡ 自動存檔: 關';
          btnTop.className = enabled
            ? 'w-full px-3 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-500/35 border border-emerald-400/60 text-xs font-black text-emerald-200 text-left'
            : 'w-full px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-400 text-left';
        }
        const btnSet = document.getElementById('btnTitleSettingAutoSave');
        if (btnSet) {
          btnSet.textContent = enabled ? '開啟中' : '已關閉';
          btnSet.className = enabled
            ? 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black'
            : 'px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold';
        }
      }

      const VerifyState = {
        done: new Set(),
        map: {
          v1_move: 'vItem1',
          v2_combo: 'vItem2',
          v3_burst: 'vItem3',
          v4_ranged: 'vItem4',
          v5_otg: 'vItem5'
        },
        mark(key) {
          if (this.done.has(key)) return;
          this.done.add(key);
          const elId = this.map[key];
          const el = elId ? document.getElementById(elId) : null;
          if (el) {
            el.className = 'p-2 rounded-lg bg-emerald-950/50 border border-emerald-500/60 flex items-start gap-2 text-emerald-200';
          }
          const badge = document.getElementById('verifyProgressCount');
          if (badge) badge.textContent = `${this.done.size}/5`;
        }
      };

      let activeLayer = 'hex';
      function syncBattleCheatPanelVisibility() {
        const isRealBattle = !!GameState.isHexLinkedBattle;
        const cheatBox = document.getElementById('battleCheatSandboxPanel');
        const verifyBox = document.getElementById('battleVerifyPanelCard');
        const backBtn = document.getElementById('btnBackHexQuick');
        const floatBackBtn = document.getElementById('btnBackHexFloating');
        const battleAside = document.querySelector('#battleSandboxView aside');
        const battleSection = document.getElementById('battleStageSection');
        if (cheatBox) cheatBox.classList.toggle('hidden', isRealBattle);
        if (verifyBox) verifyBox.classList.toggle('hidden', isRealBattle);
        if (battleAside) battleAside.classList.toggle('hidden', isRealBattle);
        if (battleSection) {
          battleSection.style.gridColumn = isRealBattle ? '1 / -1' : '';
        }
        const isCodexTryout = !!GameState.returnToEncyclopediaOnBack;
        if (floatBackBtn) {
          // 【V11.7 修正】實戰中隱藏浮動「結算返回」鈕（避免形同無代價取消戰鬥），僅於圖鑑試玩顯示「📖 返回圖鑑」
          floatBackBtn.classList.toggle('hidden', !isCodexTryout);
          floatBackBtn.textContent = '📖 返回圖鑑';
        }
        if (backBtn) {
          backBtn.textContent = isCodexTryout
            ? '📖 試玩完畢返回圖鑑'
            : (isRealBattle ? '🏳️ 戰術撤退返回地圖' : '🗺️ 返回六角地圖');
        }
        const settleBackBtn = document.getElementById('btnReturnHexFromBattle');
        if (settleBackBtn) {
          settleBackBtn.textContent = isCodexTryout
            ? '📖 試玩完畢返回圖鑑'
            : '🗺️ 確認戰果並返回六角戰略地圖';
        }
        const pauseBackBtn = document.getElementById('btnBackHexFromPause');
        if (pauseBackBtn) {
          if (isCodexTryout) {
            pauseBackBtn.textContent = '📖 結束試玩返回圖鑑';
            pauseBackBtn.className = 'w-full py-2 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400 text-cyan-200 font-black text-xs';
          } else if (isRealBattle) {
            pauseBackBtn.textContent = '🤖 交給 AI 託管打完此戰（不可中斷撤退）';
            pauseBackBtn.className = 'w-full py-2 rounded-xl bg-emerald-600/35 hover:bg-emerald-600/55 border border-emerald-400 text-emerald-100 font-black text-xs';
          } else {
            pauseBackBtn.textContent = '🗺️ 返回六角地圖';
            pauseBackBtn.className = 'w-full py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-400 text-emerald-200 font-black text-xs';
          }
        }
        if (typeof resizeCanvas === 'function') setTimeout(resizeCanvas, 20);
      }

      function syncTopBarBattleLock() {
        const inBattle = activeLayer === 'battle';
        const inMandatoryAmbush = typeof isMandatoryEnemyEngagementActive === 'function' && isMandatoryEnemyEngagementActive();
        const lockStrategic = inBattle || inMandatoryAmbush;
        const inLinkedBattle = inBattle && !!GameState.isHexLinkedBattle;
        const lockAlwaysInBattle = [
          'btnOpenBaseModalTop',
          'btnQuickSaveTop',
          'btnUndoMoveTop',
          'btnEndTurn',
          'btnOpenSaveManagerTop',
          'btnBoardQuickBase',
          'btnBoardQuickEndTurn'
        ];
        lockAlwaysInBattle.forEach(id => {
          const el = document.getElementById(id);
          if (!el) return;
          el.disabled = lockStrategic;
          el.style.opacity = lockStrategic ? '0.38' : '';
          el.style.pointerEvents = lockStrategic ? 'none' : '';
          el.style.filter = lockStrategic ? 'grayscale(0.75)' : '';
          if (lockStrategic) {
            if (!el.hasAttribute('data-prev-title')) el.setAttribute('data-prev-title', el.getAttribute('title') || '');
            el.title = inMandatoryAmbush
              ? '🚨 敵軍突襲強制接戰中，請先點擊迎擊進入 2.5D 戰鬥！'
              : '⚔️ 2.5D 戰鬥進行中，已鎖定此操作，請先完成戰鬥結算！';
          } else if (el.hasAttribute('data-prev-title')) {
            el.title = el.getAttribute('data-prev-title') || '';
          }
        });
        ['btnViewHexMap', 'btnOpenEncyclopediaTop'].forEach(id => {
          const el = document.getElementById(id);
          if (!el) return;
          el.disabled = inLinkedBattle;
          el.style.opacity = inLinkedBattle ? '0.38' : '';
          el.style.pointerEvents = inLinkedBattle ? 'none' : '';
          el.style.filter = inLinkedBattle ? 'grayscale(0.75)' : '';
          if (inLinkedBattle) {
            el.title = '⚔️ 六角聯動戰鬥進行中，請先完成戰鬥結算或撤退返回六角地圖！';
          } else if (id === 'btnViewHexMap') {
            el.title = '切換至六角戰棋戰略視圖';
          } else {
            el.title = '開啟 68 單位圖鑑與試打沙盒';
          }
        });
      }

      function switchLayer(layer) {
        activeLayer = layer === 'battle' ? 'battle' : 'hex';
        if (activeLayer === 'battle') syncBattleCheatPanelVisibility();
        const hexView = document.getElementById('hexMapView');
        const battleView = document.getElementById('battleSandboxView');
        const btnHex = document.getElementById('btnViewHexMap');
        const btnBattle = document.getElementById('btnViewBattle');

        if (activeLayer === 'hex') {
          if (typeof clearBattleScheduledActions === 'function') clearBattleScheduledActions();
          if (hexView) hexView.classList.remove('hidden');
          if (battleView) battleView.classList.add('hidden');
          if (btnHex) btnHex.className = 'px-2.5 py-1 rounded-md text-xs font-black bg-indigo-600 text-white shadow';
          if (btnBattle) btnBattle.className = 'px-2.5 py-1 rounded-md text-xs font-black text-slate-400 hover:text-white';
          if (typeof renderHexMap === 'function') renderHexMap();
        } else {
          if (hexView) hexView.classList.add('hidden');
          if (battleView) battleView.classList.remove('hidden');
          if (btnBattle) btnBattle.className = 'px-2.5 py-1 rounded-md text-xs font-black bg-rose-600 text-white shadow';
          if (btnHex) btnHex.className = 'px-2.5 py-1 rounded-md text-xs font-black text-slate-400 hover:text-white';
          if (typeof resizeCanvas === 'function') resizeCanvas();
        }
        syncTopBarBattleLock();
        if (typeof window.__syncMobileTouchOverlay === 'function') window.__syncMobileTouchOverlay();
        if (typeof Bgm !== 'undefined' && Bgm.enabled) Bgm.start();
      }

      document.getElementById('btnViewHexMap').addEventListener('click', () => {
        if (activeLayer === 'battle' && GameState.isHexLinkedBattle) {
          Sfx.play('clink');
          return;
        }
        switchLayer('hex');
      });
      document.getElementById('btnViewBattle').addEventListener('click', () => switchLayer('battle'));

      // =========================================================================
