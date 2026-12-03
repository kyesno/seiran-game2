'use strict';
// --- 0. 第一批 AI 生成 + Python 自動去背切幀 4 姿勢透明貼圖庫 ---
      const SPRITE_DATA = {"archery_artillery": {"attack": "assets/sprites/archery_artillery_attack.png", "hurt": "assets/sprites/archery_artillery_hurt.png", "idle": "assets/sprites/archery_artillery_idle.png", "ko": "assets/sprites/archery_artillery_ko.png"}, "baseball_artillery": {"attack": "assets/sprites/baseball_artillery_attack.png", "hurt": "assets/sprites/baseball_artillery_hurt.png", "idle": "assets/sprites/baseball_artillery_idle.png", "ko": "assets/sprites/baseball_artillery_ko.png"}, "baseball_slugger": {"attack": "assets/sprites/baseball_slugger_attack.png", "hurt": "assets/sprites/baseball_slugger_hurt.png", "idle": "assets/sprites/baseball_slugger_idle.png", "ko": "assets/sprites/baseball_slugger_ko.png"}, "broom_miko": {"attack": "assets/sprites/broom_miko_attack.png", "hurt": "assets/sprites/broom_miko_hurt.png", "idle": "assets/sprites/broom_miko_idle.png", "ko": "assets/sprites/broom_miko_ko.png"}, "cardboard_mecha": {"attack": "assets/sprites/cardboard_mecha_attack.png", "hurt": "assets/sprites/cardboard_mecha_hurt.png", "idle": "assets/sprites/cardboard_mecha_idle.png", "ko": "assets/sprites/cardboard_mecha_ko.png"}, "chem_rocket_artillery": {"attack": "assets/sprites/chem_rocket_artillery_attack.png", "hurt": "assets/sprites/chem_rocket_artillery_hurt.png", "idle": "assets/sprites/chem_rocket_artillery_idle.png", "ko": "assets/sprites/chem_rocket_artillery_ko.png"}, "choir_diva": {"attack": "assets/sprites/choir_diva_attack.png", "hurt": "assets/sprites/choir_diva_hurt.png", "idle": "assets/sprites/choir_diva_idle.png", "ko": "assets/sprites/choir_diva_ko.png"}, "coach_commander": {"attack": "assets/sprites/coach_commander_attack.png", "hurt": "assets/sprites/coach_commander_hurt.png", "idle": "assets/sprites/coach_commander_idle.png", "ko": "assets/sprites/coach_commander_ko.png"}, "combat_maid": {"attack": "assets/sprites/combat_maid_attack.png", "hurt": "assets/sprites/combat_maid_hurt.png", "idle": "assets/sprites/combat_maid_idle.png", "ko": "assets/sprites/combat_maid_ko.png"}, "council_secretary": {"attack": "assets/sprites/council_secretary_attack.png", "hurt": "assets/sprites/council_secretary_hurt.png", "idle": "assets/sprites/council_secretary_idle.png", "ko": "assets/sprites/council_secretary_ko.png"}, "discipline_chief": {"attack": "assets/sprites/discipline_chief_attack.png", "hurt": "assets/sprites/discipline_chief_hurt.png", "idle": "assets/sprites/discipline_chief_idle.png", "ko": "assets/sprites/discipline_chief_ko.png"}, "divine_archer": {"attack": "assets/sprites/divine_archer_attack.png", "hurt": "assets/sprites/divine_archer_hurt.png", "idle": "assets/sprites/divine_archer_idle.png", "ko": "assets/sprites/divine_archer_ko.png"}, "doujin_cannon_girl": {"attack": "assets/sprites/doujin_cannon_girl_attack.png", "hurt": "assets/sprites/doujin_cannon_girl_hurt.png", "idle": "assets/sprites/doujin_cannon_girl_idle.png", "ko": "assets/sprites/doujin_cannon_girl_ko.png"}, "drama_director": {"attack": "assets/sprites/drama_director_attack.png", "hurt": "assets/sprites/drama_director_hurt.png", "idle": "assets/sprites/drama_director_idle.png", "ko": "assets/sprites/drama_director_ko.png"}, "empress_brawler": {"attack": "assets/sprites/empress_brawler_attack.png", "hurt": "assets/sprites/empress_brawler_hurt.png", "idle": "assets/sprites/empress_brawler_idle.png", "ko": "assets/sprites/empress_brawler_ko.png"}, "fuma_shuriken": {"attack": "assets/sprites/fuma_shuriken_attack.png", "hurt": "assets/sprites/fuma_shuriken_hurt.png", "idle": "assets/sprites/fuma_shuriken_idle.png", "ko": "assets/sprites/fuma_shuriken_ko.png"}, "funnel_valkyrie": {"attack": "assets/sprites/funnel_valkyrie_attack.png", "hurt": "assets/sprites/funnel_valkyrie_hurt.png", "idle": "assets/sprites/funnel_valkyrie_idle.png", "ko": "assets/sprites/funnel_valkyrie_ko.png"}, "goth_lolita_cello": {"attack": "assets/sprites/goth_lolita_cello_attack.png", "hurt": "assets/sprites/goth_lolita_cello_hurt.png", "idle": "assets/sprites/goth_lolita_cello_idle.png", "ko": "assets/sprites/goth_lolita_cello_ko.png"}, "iaido_swordswoman": {"attack": "assets/sprites/iaido_swordswoman_attack.png", "hurt": "assets/sprites/iaido_swordswoman_hurt.png", "idle": "assets/sprites/iaido_swordswoman_idle.png", "ko": "assets/sprites/iaido_swordswoman_ko.png"}, "idol_cheerleader": {"attack": "assets/sprites/idol_cheerleader_attack.png", "hurt": "assets/sprites/idol_cheerleader_hurt.png", "idle": "assets/sprites/idol_cheerleader_idle.png", "ko": "assets/sprites/idol_cheerleader_ko.png"}, "judo_champion": {"attack": "assets/sprites/judo_champion_attack.png", "hurt": "assets/sprites/judo_champion_hurt.png", "idle": "assets/sprites/judo_champion_idle.png", "ko": "assets/sprites/judo_champion_ko.png"}, "junior_magigirl": {"attack": "assets/sprites/junior_magigirl_attack.png", "hurt": "assets/sprites/junior_magigirl_hurt.png", "idle": "assets/sprites/junior_magigirl_idle.png", "ko": "assets/sprites/junior_magigirl_ko.png"}, "kendo_princess": {"attack": "assets/sprites/kendo_princess_attack.png", "hurt": "assets/sprites/kendo_princess_hurt.png", "idle": "assets/sprites/kendo_princess_idle.png", "ko": "assets/sprites/kendo_princess_ko.png"}, "koto_onmyoji": {"attack": "assets/sprites/koto_onmyoji_attack.png", "hurt": "assets/sprites/koto_onmyoji_hurt.png", "idle": "assets/sprites/koto_onmyoji_idle.png", "ko": "assets/sprites/koto_onmyoji_ko.png"}, "kunoichi_ninja": {"attack": "assets/sprites/kunoichi_ninja_attack.png", "hurt": "assets/sprites/kunoichi_ninja_hurt.png", "idle": "assets/sprites/kunoichi_ninja_idle.png", "ko": "assets/sprites/kunoichi_ninja_ko.png"}, "legend_pitcher": {"attack": "assets/sprites/legend_pitcher_attack.png", "hurt": "assets/sprites/legend_pitcher_hurt.png", "idle": "assets/sprites/legend_pitcher_idle.png", "ko": "assets/sprites/legend_pitcher_ko.png"}, "light_music_drummer": {"attack": "assets/sprites/light_music_drummer_attack.png", "hurt": "assets/sprites/light_music_drummer_hurt.png", "idle": "assets/sprites/light_music_drummer_idle.png", "ko": "assets/sprites/light_music_drummer_ko.png"}, "magical_girl_ace": {"attack": "assets/sprites/magical_girl_ace_attack.png", "hurt": "assets/sprites/magical_girl_ace_hurt.png", "idle": "assets/sprites/magical_girl_ace_idle.png", "ko": "assets/sprites/magical_girl_ace_ko.png"}, "manga_runner": {"attack": "assets/sprites/manga_runner_attack.png", "hurt": "assets/sprites/manga_runner_hurt.png", "idle": "assets/sprites/manga_runner_idle.png", "ko": "assets/sprites/manga_runner_ko.png"}, "neko_maid": {"attack": "assets/sprites/neko_maid_attack.png", "hurt": "assets/sprites/neko_maid_hurt.png", "idle": "assets/sprites/neko_maid_idle.png", "ko": "assets/sprites/neko_maid_ko.png"}, "ninja_trainee": {"attack": "assets/sprites/ninja_trainee_attack.png", "hurt": "assets/sprites/ninja_trainee_hurt.png", "idle": "assets/sprites/ninja_trainee_idle.png", "ko": "assets/sprites/ninja_trainee_ko.png"}, "otaku_sniper": {"attack": "assets/sprites/otaku_sniper_attack.png", "hurt": "assets/sprites/otaku_sniper_hurt.png", "idle": "assets/sprites/otaku_sniper_idle.png", "ko": "assets/sprites/otaku_sniper_ko.png"}, "press_assassin": {"attack": "assets/sprites/press_assassin_attack.png", "hurt": "assets/sprites/press_assassin_hurt.png", "idle": "assets/sprites/press_assassin_idle.png", "ko": "assets/sprites/press_assassin_ko.png"}, "rock_guitarist": {"attack": "assets/sprites/rock_guitarist_attack.png", "hurt": "assets/sprites/rock_guitarist_hurt.png", "idle": "assets/sprites/rock_guitarist_idle.png", "ko": "assets/sprites/rock_guitarist_ko.png"}, "shrine_fox_ace": {"attack": "assets/sprites/shrine_fox_ace_attack.png", "hurt": "assets/sprites/shrine_fox_ace_hurt.png", "idle": "assets/sprites/shrine_fox_ace_idle.png", "ko": "assets/sprites/shrine_fox_ace_ko.png"}, "shrine_miko": {"attack": "assets/sprites/shrine_miko_attack.png", "hurt": "assets/sprites/shrine_miko_hurt.png", "idle": "assets/sprites/shrine_miko_idle.png", "ko": "assets/sprites/shrine_miko_ko.png"}, "skater_drone_girl": {"attack": "assets/sprites/skater_drone_girl_attack.png", "hurt": "assets/sprites/skater_drone_girl_hurt.png", "idle": "assets/sprites/skater_drone_girl_idle.png", "ko": "assets/sprites/skater_drone_girl_ko.png"}, "soccer_captain": {"attack": "assets/sprites/soccer_captain_attack.png", "hurt": "assets/sprites/soccer_captain_hurt.png", "idle": "assets/sprites/soccer_captain_idle.png", "ko": "assets/sprites/soccer_captain_ko.png"}, "soccer_libero_artillery": {"attack": "assets/sprites/soccer_libero_artillery_attack.png", "hurt": "assets/sprites/soccer_libero_artillery_hurt.png", "idle": "assets/sprites/soccer_libero_artillery_idle.png", "ko": "assets/sprites/soccer_libero_artillery_ko.png"}, "soccer_striker": {"attack": "assets/sprites/soccer_striker_attack.png", "hurt": "assets/sprites/soccer_striker_hurt.png", "idle": "assets/sprites/soccer_striker_idle.png", "ko": "assets/sprites/soccer_striker_ko.png"}, "sousaphone_artillery": {"attack": "assets/sprites/sousaphone_artillery_attack.png", "hurt": "assets/sprites/sousaphone_artillery_hurt.png", "idle": "assets/sprites/sousaphone_artillery_idle.png", "ko": "assets/sprites/sousaphone_artillery_ko.png"}, "student_council": {"attack": "assets/sprites/student_council_attack.png", "hurt": "assets/sprites/student_council_hurt.png", "idle": "assets/sprites/student_council_idle.png", "ko": "assets/sprites/student_council_ko.png"}, "student_president": {"attack": "assets/sprites/student_president_attack.png", "hurt": "assets/sprites/student_president_hurt.png", "idle": "assets/sprites/student_president_idle.png", "ko": "assets/sprites/student_president_ko.png"}, "symphony_conductor": {"attack": "assets/sprites/symphony_conductor_attack.png", "hurt": "assets/sprites/symphony_conductor_hurt.png", "idle": "assets/sprites/symphony_conductor_idle.png", "ko": "assets/sprites/symphony_conductor_ko.png"}, "takarazuka_fencer": {"attack": "assets/sprites/takarazuka_fencer_attack.png", "hurt": "assets/sprites/takarazuka_fencer_hurt.png", "idle": "assets/sprites/takarazuka_fencer_idle.png", "ko": "assets/sprites/takarazuka_fencer_ko.png"}, "talisman_miko": {"attack": "assets/sprites/talisman_miko_attack.png", "hurt": "assets/sprites/talisman_miko_hurt.png", "idle": "assets/sprites/talisman_miko_idle.png", "ko": "assets/sprites/talisman_miko_ko.png"}, "tea_master_cc": {"attack": "assets/sprites/tea_master_cc_attack.png", "hurt": "assets/sprites/tea_master_cc_hurt.png", "idle": "assets/sprites/tea_master_cc_idle.png", "ko": "assets/sprites/tea_master_cc_ko.png"}, "tennis_shooter": {"attack": "assets/sprites/tennis_shooter_attack.png", "hurt": "assets/sprites/tennis_shooter_hurt.png", "idle": "assets/sprites/tennis_shooter_idle.png", "ko": "assets/sprites/tennis_shooter_ko.png"}, "tesla_artillery": {"attack": "assets/sprites/tesla_artillery_attack.png", "hurt": "assets/sprites/tesla_artillery_hurt.png", "idle": "assets/sprites/tesla_artillery_idle.png", "ko": "assets/sprites/tesla_artillery_ko.png"}, "timpani_artillery": {"attack": "assets/sprites/timpani_artillery_attack.png", "hurt": "assets/sprites/timpani_artillery_hurt.png", "idle": "assets/sprites/timpani_artillery_idle.png", "ko": "assets/sprites/timpani_artillery_ko.png"}, "track_runner": {"attack": "assets/sprites/track_runner_attack.png", "hurt": "assets/sprites/track_runner_hurt.png", "idle": "assets/sprites/track_runner_idle.png", "ko": "assets/sprites/track_runner_ko.png"}, "vehicle_mech_fortress": {"idle": "assets/sprites/vehicle_mech_fortress.png"}, "vehicle_mech_itasha": {"idle": "assets/sprites/vehicle_mech_itasha.png"}, "vehicle_mech_workshop": {"idle": "assets/sprites/vehicle_mech_workshop.png"}, "vehicle_prefect_opera": {"idle": "assets/sprites/vehicle_prefect_opera.png"}, "vehicle_prefect_prop": {"idle": "assets/sprites/vehicle_prefect_prop.png"}, "vehicle_prefect_stage": {"idle": "assets/sprites/vehicle_prefect_stage.png"}, "vehicle_shrine_mikoshi": {"idle": "assets/sprites/vehicle_shrine_mikoshi.png"}, "vehicle_shrine_palace": {"idle": "assets/sprites/vehicle_shrine_palace.png"}, "vehicle_shrine_palanquin": {"idle": "assets/sprites/vehicle_shrine_palanquin.png"}, "vehicle_sports_bus": {"idle": "assets/sprites/vehicle_sports_bus.png"}, "vehicle_sports_pickup": {"idle": "assets/sprites/vehicle_sports_pickup.png"}, "vehicle_sports_stadium": {"idle": "assets/sprites/vehicle_sports_stadium.png"}, "volleyball_ace": {"attack": "assets/sprites/volleyball_ace_attack.png", "hurt": "assets/sprites/volleyball_ace_hurt.png", "idle": "assets/sprites/volleyball_ace_idle.png", "ko": "assets/sprites/volleyball_ace_ko.png"}, "volleyball_blocker": {"attack": "assets/sprites/volleyball_blocker_attack.png", "hurt": "assets/sprites/volleyball_blocker_hurt.png", "idle": "assets/sprites/volleyball_blocker_idle.png", "ko": "assets/sprites/volleyball_blocker_ko.png"}, "volleyball_libero": {"attack": "assets/sprites/volleyball_libero_attack.png", "hurt": "assets/sprites/volleyball_libero_hurt.png", "idle": "assets/sprites/volleyball_libero_idle.png", "ko": "assets/sprites/volleyball_libero_ko.png"}, "vtuber_director": {"attack": "assets/sprites/vtuber_director_attack.png", "hurt": "assets/sprites/vtuber_director_hurt.png", "idle": "assets/sprites/vtuber_director_idle.png", "ko": "assets/sprites/vtuber_director_ko.png"}, "white_fox_scout": {"attack": "assets/sprites/white_fox_scout_attack.png", "hurt": "assets/sprites/white_fox_scout_hurt.png", "idle": "assets/sprites/white_fox_scout_idle.png", "ko": "assets/sprites/white_fox_scout_ko.png"}};
      const SPRITE_IMGS = {};
      const VFX_SPRITE_DATA = {"vfx_slash_crimson": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0iY2ciIGN4PSI1NSUiIGN5PSI1MCUiIHI9IjUwJSI+IDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZmZiZWIiIHN0b3Atb3BhY2l0eT0iMSIvPiA8c3RvcCBvZmZzZXQ9IjM1JSIgc3RvcC1jb2xvcj0iI2ZiYmYyNCIgc3RvcC1vcGFjaXR5PSIwLjk1Ii8+IDxzdG9wIG9mZnNldD0iNzAlIiBzdG9wLWNvbG9yPSIjZWY0NDQ0IiBzdG9wLW9wYWNpdHk9IjAuODUiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjN2YxZDFkIiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9yYWRpYWxHcmFkaWVudD4gPC9kZWZzPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjExMCIgZmlsbD0idXJsKCNjZykiIG9wYWNpdHk9IjAuNDUiLz4gPHBhdGggZD0iTSAzOCA0MiBDIDEzOCAxOCwgMjI2IDc4LCAyMzIgMTMyIEMgMjI2IDE4NiwgMTM4IDIzOCwgMzggMjE0IEMgMTE4IDE5MiwgMTc4IDE1OCwgMTgwIDEyOCBDIDE3OCA5OCwgMTE4IDY0LCAzOCA0MiBaIiBmaWxsPSIjZWY0NDQ0IiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNCIvPiA8cGF0aCBkPSJNIDYyIDU4IEMgMTQyIDQyLCAyMDYgODYsIDIxMiAxMjggQyAyMDYgMTcwLCAxNDIgMjE0LCA2MiAxOTggQyAxMjYgMTc4LCAxNjggMTUyLCAxNzAgMTI4IEMgMTY4IDEwNCwgMTI2IDc4LCA2MiA1OCBaIiBmaWxsPSIjZmVmMDhhIi8+IDxwYXRoIGQ9Ik0gMjQgMTI4IEwgMjQ0IDEyOCIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgb3BhY2l0eT0iMC44NSIvPiA8L3N2Zz4=", "vfx_slash_sakura": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxsaW5lYXJHcmFkaWVudCBpZD0ic2ciIHgxPSIwJSIgeTE9IjAlIiB4Mj0iMTAwJSIgeTI9IjEwMCUiPiA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjZjQ3MmI2Ii8+IDxzdG9wIG9mZnNldD0iNTAlIiBzdG9wLWNvbG9yPSIjZTg3OWY5Ii8+IDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iIzM4YmRmOCIvPiA8L2xpbmVhckdyYWRpZW50PiA8L2RlZnM+IDxwYXRoIGQ9Ik0gMzAgNTIgQyAxNDQgMTYsIDIzMCA3NCwgMjM2IDEyOCBDIDIzMCAxODIsIDE0NCAyNDAsIDMwIDIwNCBDIDExOCAxODQsIDE4MiAxNTQsIDE4NCAxMjggQyAxODIgMTAyLCAxMTggNzIsIDMwIDUyIFoiIGZpbGw9InVybCgjc2cpIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMyIvPiA8cGF0aCBkPSJNIDcwIDcyIEMgMTQ4IDUyLCAyMDQgOTIsIDIwOCAxMjggQyAyMDQgMTY0LCAxNDggMjA0LCA3MCAxODQgQyAxMzIgMTY4LCAxNzIgMTQ2LCAxNzQgMTI4IEMgMTcyIDExMCwgMTMyIDg4LCA3MCA3MiBaIiBmaWxsPSIjZmRmNGZmIi8+IDxnIGZpbGw9IiNmYmNmZTgiIHN0cm9rZT0iI2Y0M2Y1ZSIgc3Ryb2tlLXdpZHRoPSIxLjUiPiA8ZWxsaXBzZSBjeD0iNzYiIGN5PSI1MiIgcng9IjEwIiByeT0iNSIgdHJhbnNmb3JtPSJyb3RhdGUoLTI1IDc2IDUyKSIvPiA8ZWxsaXBzZSBjeD0iMTg4IiBjeT0iNDgiIHJ4PSI5IiByeT0iNC41IiB0cmFuc2Zvcm09InJvdGF0ZSgzNSAxODggNDgpIi8+IDxlbGxpcHNlIGN4PSIyMTIiIGN5PSIxODYiIHJ4PSIxMSIgcnk9IjUiIHRyYW5zZm9ybT0icm90YXRlKC00MCAyMTIgMTg2KSIvPiA8ZWxsaXBzZSBjeD0iOTIiIGN5PSIyMDQiIHJ4PSI5IiByeT0iNC41IiB0cmFuc2Zvcm09InJvdGF0ZSgyMCA5MiAyMDQpIi8+IDwvZz4gPC9zdmc+", "vfx_slash_royal": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0icmciIGN4PSI1MCUiIGN5PSI1MCUiIHI9IjUwJSI+IDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZmZmZmYiLz4gPHN0b3Agb2Zmc2V0PSI0MCUiIHN0b3AtY29sb3I9IiNmZGUwNDciLz4gPHN0b3Agb2Zmc2V0PSI4MCUiIHN0b3AtY29sb3I9IiNmNDNmNWUiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjODgxMzM3IiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9yYWRpYWxHcmFkaWVudD4gPC9kZWZzPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjEwOCIgZmlsbD0idXJsKCNyZykiIG9wYWNpdHk9IjAuNSIvPiA8cG9seWdvbiBwb2ludHM9IjEyOCwxMiAxNDQsMTA0IDI0NCwxMjggMTQ0LDE1MiAxMjgsMjQ0IDExMiwxNTIgMTIsMTI4IDExMiwxMDQiIGZpbGw9IiNmZGUwNDciIHN0cm9rZT0iI2Y0M2Y1ZSIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwb2x5Z29uIHBvaW50cz0iNDQsNDQgMTE4LDEwOCAyMTIsNDQgMTQ4LDExOCAyMTIsMjEyIDEzOCwxNDggNDQsMjEyIDEwOCwxMzgiIGZpbGw9IiNmZmZmZmYiIG9wYWNpdHk9IjAuOSIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjI0IiBmaWxsPSIjZmZmZmZmIiBzdHJva2U9IiNmNTllMGIiIHN0cm9rZS13aWR0aD0iNCIvPiA8L3N2Zz4=", "vfx_magic_star": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0ibWciIGN4PSI1MCUiIGN5PSI1MCUiIHI9IjUwJSI+IDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZmZmZmYiLz4gPHN0b3Agb2Zmc2V0PSI0NSUiIHN0b3AtY29sb3I9IiNlODc5ZjkiLz4gPHN0b3Agb2Zmc2V0PSI4MCUiIHN0b3AtY29sb3I9IiM2MzY2ZjEiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjMzEyZTgxIiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9yYWRpYWxHcmFkaWVudD4gPC9kZWZzPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjExMiIgZmlsbD0idXJsKCNtZykiIG9wYWNpdHk9IjAuNiIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9Ijk2IiBmaWxsPSJub25lIiBzdHJva2U9IiNmMGFiZmMiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWRhc2hhcnJheT0iMTIgNiIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9Ijc4IiBmaWxsPSJub25lIiBzdHJva2U9IiMzOGJkZjgiIHN0cm9rZS13aWR0aD0iMyIvPiA8cG9seWdvbiBwb2ludHM9IjEyOCwyOCAyMTQsMTc4IDQyLDE3OCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmRlMDQ3IiBzdHJva2Utd2lkdGg9IjQiLz4gPHBvbHlnb24gcG9pbnRzPSIxMjgsMjI4IDIxNCw3OCA0Miw3OCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZjQ3MmI2IiBzdHJva2Utd2lkdGg9IjQiLz4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIyNiIgZmlsbD0iI2ZmZmZmZiIgc3Ryb2tlPSIjZTg3OWY5IiBzdHJva2Utd2lkdGg9IjUiLz4gPC9zdmc+", "vfx_explosion_heavy": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0iZWciIGN4PSI1MCUiIGN5PSI1MCUiIHI9IjUwJSI+IDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZmZmZmYiLz4gPHN0b3Agb2Zmc2V0PSIzMCUiIHN0b3AtY29sb3I9IiNmZWYwOGEiLz4gPHN0b3Agb2Zmc2V0PSI2MCUiIHN0b3AtY29sb3I9IiNmOTczMTYiLz4gPHN0b3Agb2Zmc2V0PSI4NSUiIHN0b3AtY29sb3I9IiNkYzI2MjYiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjNDUwYTBhIiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9yYWRpYWxHcmFkaWVudD4gPC9kZWZzPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjExOCIgZmlsbD0idXJsKCNlZykiLz4gPHBvbHlnb24gcG9pbnRzPSIxMjgsOCAxNTQsNjIgMjEyLDMyIDE4OCw4OCAyNDgsMTA4IDE5NCwxNDIgMjMyLDE5OCAxNzIsMTg0IDE1NiwyNDYgMTI4LDE5NCA5OCwyNDYgODQsMTg0IDI0LDE5OCA2MiwxNDIgOCwxMDggNjgsODggNDQsMzIgMTAyLDYyIiBmaWxsPSIjZjU5ZTBiIiBzdHJva2U9IiNmZWYwOGEiIHN0cm9rZS13aWR0aD0iMyIgb3BhY2l0eT0iMC45Ii8+IDxjaXJjbGUgY3g9IjEyOCIgY3k9IjEyOCIgcj0iNTQiIGZpbGw9IiNmZmZmZmYiIG9wYWNpdHk9IjAuOTIiLz4gPGVsbGlwc2UgY3g9IjEyOCIgY3k9IjEyOCIgcng9IjExMiIgcnk9IjM4IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNSIvPiA8L3N2Zz4=", "vfx_shield_dome": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0ic2hnIiBjeD0iNTAlIiBjeT0iNTAlIiByPSI1MCUiPiA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjMTBiOTgxIiBzdG9wLW9wYWNpdHk9IjAuMTUiLz4gPHN0b3Agb2Zmc2V0PSI3MCUiIHN0b3AtY29sb3I9IiMzNGQzOTkiIHN0b3Atb3BhY2l0eT0iMC41NSIvPiA8c3RvcCBvZmZzZXQ9IjkyJSIgc3RvcC1jb2xvcj0iIzZlZTdiNyIgc3RvcC1vcGFjaXR5PSIwLjk1Ii8+IDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iI2VjZmRmNSIgc3RvcC1vcGFjaXR5PSIwIi8+IDwvcmFkaWFsR3JhZGllbnQ+IDwvZGVmcz4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIxMTAiIGZpbGw9InVybCgjc2hnKSIgc3Ryb2tlPSIjYTdmM2QwIiBzdHJva2Utd2lkdGg9IjQiLz4gPHBvbHlnb24gcG9pbnRzPSIxMjgsMjQgMjE4LDc2IDIxOCwxODAgMTI4LDIzMiAzOCwxODAgMzgsNzYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzM0ZDM5OSIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtZGFzaGFycmF5PSIxNCA2Ii8+IDxwb2x5Z29uIHBvaW50cz0iMTI4LDU2IDE5MCw5MiAxOTAsMTY0IDEyOCwyMDAgNjYsMTY0IDY2LDkyIiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMyIgb3BhY2l0eT0iMC44Ii8+IDwvc3ZnPg==", "vfx_lightning_cross": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0ibGciIGN4PSI1MCUiIGN5PSI1MCUiIHI9IjUwJSI+IDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZmZmZmYiLz4gPHN0b3Agb2Zmc2V0PSI0NSUiIHN0b3AtY29sb3I9IiMzOGJkZjgiLz4gPHN0b3Agb2Zmc2V0PSI4MCUiIHN0b3AtY29sb3I9IiM4MThjZjgiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjMWUxYjRiIiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9yYWRpYWxHcmFkaWVudD4gPC9kZWZzPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjExMiIgZmlsbD0idXJsKCNsZykiIG9wYWNpdHk9IjAuNjUiLz4gPHBvbHlsaW5lIHBvaW50cz0iMTI4LDggMTA4LDcyIDE0Niw5NiAxMTIsMTUyIDE0NCwxNzggMTIyLDI0OCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPiA8cG9seWxpbmUgcG9pbnRzPSI4LDEyOCA3MiwxMTAgOTgsMTQ0IDE1NiwxMTIgMTg0LDE0MiAyNDgsMTI0IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+IDxwb2x5bGluZSBwb2ludHM9IjM2LDM2IDk2LDg4IDgyLDExOCAxNjgsMTQyIDE1NCwxNzIgMjIwLDIyMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMzhiZGY4IiBzdHJva2Utd2lkdGg9IjUiLz4gPC9zdmc+", "vfx_sonic_symphony": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIxMDYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2MwODRmYyIgc3Ryb2tlLXdpZHRoPSI1IiBzdHJva2UtZGFzaGFycmF5PSIyMiAxMCIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjgyIiBmaWxsPSJub25lIiBzdHJva2U9IiMzOGJkZjgiIHN0cm9rZS13aWR0aD0iNCIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjU2IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWRhc2hhcnJheT0iMTIgOCIvPiA8Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjI4IiBmaWxsPSIjZjQ3MmI2IiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iNCIvPiA8dGV4dCB4PSIxMjgiIHk9IjE0MiIgZm9udC1zaXplPSI0NCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2ZmZmZmZiIgZm9udC1mYW1pbHk9InNlcmlmIiBmb250LXdlaWdodD0iYm9sZCI+4pmqPC90ZXh0PiA8dGV4dCB4PSI2NCIgeT0iNzgiIGZvbnQtc2l6ZT0iMjgiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiNmZGUwNDciIGZvbnQtZmFtaWx5PSJzZXJpZiI+4pmrPC90ZXh0PiA8dGV4dCB4PSIxOTQiIHk9IjE5NCIgZm9udC1zaXplPSIyOCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzM4YmRmOCIgZm9udC1mYW1pbHk9InNlcmlmIj7imaw8L3RleHQ+IDwvc3ZnPg==", "vfx_fox_fire": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0iZmZnIiBjeD0iNTAlIiBjeT0iNTUlIiByPSI1MCUiPiA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjZmZmZmZmIi8+IDxzdG9wIG9mZnNldD0iMzUlIiBzdG9wLWNvbG9yPSIjZmRlMDQ3Ii8+IDxzdG9wIG9mZnNldD0iNzAlIiBzdG9wLWNvbG9yPSIjZjQzZjVlIi8+IDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iI2JlMTIzYyIgc3RvcC1vcGFjaXR5PSIwIi8+IDwvcmFkaWFsR3JhZGllbnQ+IDwvZGVmcz4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTM2IiByPSIxMDIiIGZpbGw9InVybCgjZmZnKSIvPiA8cGF0aCBkPSJNIDEyOCAyMCBDIDE3NiA2OCwgMjEyIDExOCwgMTk2IDE3MiBDIDE4NCAyMTQsIDE1MiAyMzYsIDEyOCAyMzYgQyAxMDQgMjM2LCA3MiAyMTQsIDYwIDE3MiBDIDQ0IDExOCwgODAgNjgsIDEyOCAyMCBaIiBmaWxsPSIjZjQzZjVlIiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNCIgb3BhY2l0eT0iMC45Ii8+IDxwYXRoIGQ9Ik0gMTI4IDU4IEMgMTU4IDk2LCAxNzYgMTMyLCAxNjYgMTcyIEMgMTU4IDIwMCwgMTQyIDIxNiwgMTI4IDIxNiBDIDExNCAyMTYsIDk4IDIwMCwgOTAgMTcyIEMgODAgMTMyLCA5OCA5NiwgMTI4IDU4IFoiIGZpbGw9IiNmZWYwOGEiLz4gPHJlY3QgeD0iMTEwIiB5PSI5NiIgd2lkdGg9IjM2IiBoZWlnaHQ9IjY0IiByeD0iNCIgZmlsbD0iI2ZlZjA4YSIgc3Ryb2tlPSIjZGMyNjI2IiBzdHJva2Utd2lkdGg9IjMiLz4gPC9zdmc+", "vfx_gravity_vortex": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxyYWRpYWxHcmFkaWVudCBpZD0iZ3ZnIiBjeD0iNTAlIiBjeT0iNTAlIiByPSI1MCUiPiA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjMDkwZDE2Ii8+IDxzdG9wIG9mZnNldD0iMzglIiBzdG9wLWNvbG9yPSIjM2IwNzY0Ii8+IDxzdG9wIG9mZnNldD0iNzIlIiBzdG9wLWNvbG9yPSIjYTg1NWY3Ii8+IDxzdG9wIG9mZnNldD0iOTIlIiBzdG9wLWNvbG9yPSIjZTg3OWY5Ii8+IDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iIzA5MGQxNiIgc3RvcC1vcGFjaXR5PSIwIi8+IDwvcmFkaWFsR3JhZGllbnQ+IDwvZGVmcz4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIxMTQiIGZpbGw9InVybCgjZ3ZnKSIvPiA8ZWxsaXBzZSBjeD0iMTI4IiBjeT0iMTI4IiByeD0iOTgiIHJ5PSI0NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZjBhYmZjIiBzdHJva2Utd2lkdGg9IjQiIHRyYW5zZm9ybT0icm90YXRlKDI1IDEyOCAxMjgpIi8+IDxlbGxpcHNlIGN4PSIxMjgiIGN5PSIxMjgiIHJ4PSI5OCIgcnk9IjQ0IiBmaWxsPSJub25lIiBzdHJva2U9IiMzOGJkZjgiIHN0cm9rZS13aWR0aD0iMy41IiB0cmFuc2Zvcm09InJvdGF0ZSgtMzUgMTI4IDEyOCkiLz4gPGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIzMiIgZmlsbD0iIzAyMDYxNyIgc3Ryb2tlPSIjZTg3OWY5IiBzdHJva2Utd2lkdGg9IjQiLz4gPC9zdmc+", "vfx_boost_aura": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPGRlZnM+IDxsaW5lYXJHcmFkaWVudCBpZD0iYmFnIiB4MT0iNTAlIiB5MT0iMTAwJSIgeDI9IjUwJSIgeTI9IjAlIj4gPHN0b3Agb2Zmc2V0PSIwJSIgc3RvcC1jb2xvcj0iI2Y1OWUwYiIgc3RvcC1vcGFjaXR5PSIwLjk1Ii8+IDxzdG9wIG9mZnNldD0iNTAlIiBzdG9wLWNvbG9yPSIjZmRlMDQ3IiBzdG9wLW9wYWNpdHk9IjAuNzUiLz4gPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjMzhiZGY4IiBzdG9wLW9wYWNpdHk9IjAiLz4gPC9saW5lYXJHcmFkaWVudD4gPC9kZWZzPiA8ZWxsaXBzZSBjeD0iMTI4IiBjeT0iMjI0IiByeD0iOTYiIHJ5PSIyMiIgZmlsbD0iI2ZkZTA0NyIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjQiLz4gPHBvbHlnb24gcG9pbnRzPSI0MiwyMjQgNzIsMjQgMTg0LDI0IDIxNCwyMjQiIGZpbGw9InVybCgjYmFnKSIvPiA8bGluZSB4MT0iODgiIHkxPSIyMTYiIHgyPSI4OCIgeTI9IjQ0IiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+IDxsaW5lIHgxPSIxMjgiIHkxPSIyMjAiIHgyPSIxMjgiIHkyPSIyMCIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPiA8bGluZSB4MT0iMTY4IiB5MT0iMjE2IiB4Mj0iMTY4IiB5Mj0iNDQiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4gPC9zdmc+", "vfx_hit_starburst": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij4gPHBvbHlnb24gcG9pbnRzPSIxMjgsNiAxNDgsODggMjI0LDMyIDE2OCwxMDggMjUwLDEyOCAxNjgsMTQ4IDIyNCwyMjQgMTQ4LDE2OCAxMjgsMjUwIDEwOCwxNjggMzIsMjI0IDg4LDE0OCA2LDEyOCA4OCwxMDggMzIsMzIgMTA4LDg4IiBmaWxsPSIjZmRlMDQ3IiBzdHJva2U9IiNmOTczMTYiIHN0cm9rZS13aWR0aD0iNCIvPiA8cG9seWdvbiBwb2ludHM9IjEyOCwzOCAxNDIsMTAwIDE5OCw1OCAxNTYsMTE0IDIxOCwxMjggMTU2LDE0MiAxOTgsMTk4IDE0MiwxNTYgMTI4LDIxOCAxMTQsMTU2IDU4LDE5OCAxMDAsMTQyIDM4LDEyOCAxMDAsMTE0IDU4LDU4IDExNCwxMDAiIGZpbGw9IiNmZmZmZmYiLz4gPC9zdmc+", "proj_baseball": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGRlZnM+PHJhZGlhbEdyYWRpZW50IGlkPSJiYmciIGN4PSI0NSUiIGN5PSI0NSUiIHI9IjUwJSI+PHN0b3Agb2Zmc2V0PSIwJSIgc3RvcC1jb2xvcj0iI2ZmZmZmZiIvPjxzdG9wIG9mZnNldD0iNjUlIiBzdG9wLWNvbG9yPSIjZjhmYWZjIi8+PHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjY2JkNWUxIi8+PC9yYWRpYWxHcmFkaWVudD48L2RlZnM+IDxjaXJjbGUgY3g9IjY0IiBjeT0iNjQiIHI9IjU0IiBmaWxsPSIjZjk3MzE2IiBvcGFjaXR5PSIwLjM1Ii8+IDxjaXJjbGUgY3g9IjY0IiBjeT0iNjQiIHI9IjQwIiBmaWxsPSJ1cmwoI2JiZykiIHN0cm9rZT0iI2VmNDQ0NCIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwYXRoIGQ9Ik0gMzggMzQgUSA1NiA2NCAzOCA5NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZGMyNjI2IiBzdHJva2Utd2lkdGg9IjUiIHN0cm9rZS1kYXNoYXJyYXk9IjYgNCIvPiA8cGF0aCBkPSJNIDkwIDM0IFEgNzIgNjQgOTAgOTQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RjMjYyNiIgc3Ryb2tlLXdpZHRoPSI1IiBzdHJva2UtZGFzaGFycmF5PSI2IDQiLz4gPC9zdmc+", "proj_volleyball": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTIiIGZpbGw9IiMzOGJkZjgiIG9wYWNpdHk9IjAuMjgiLz4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNDAiIGZpbGw9IiNmZWYwOGEiIHN0cm9rZT0iIzFlM2E4YSIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwYXRoIGQ9Ik0gMjggNTAgUSA2NCAyNiAxMDAgNTAgUSA4MiA5MCA2NCAxMDIgUSA0NiA5MCAyOCA1MCBaIiBmaWxsPSIjMjU2M2ViIiBvcGFjaXR5PSIwLjg1Ii8+IDxwYXRoIGQ9Ik0gMjQgNjQgUSA2NCA2NCAxMDQgNjQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDwvc3ZnPg==", "proj_tennis": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTIiIGZpbGw9IiNhM2U2MzUiIG9wYWNpdHk9IjAuMyIvPiA8Y2lyY2xlIGN4PSI2NCIgY3k9IjY0IiByPSIzOCIgZmlsbD0iI2JlZjI2NCIgc3Ryb2tlPSIjMzY1MzE0IiBzdHJva2Utd2lkdGg9IjQiLz4gPHBhdGggZD0iTSAzNiAzNiBRIDY0IDY0IDM2IDkyIiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iNSIvPiA8cGF0aCBkPSJNIDkyIDM2IFEgNjQgNjQgOTIgOTIiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSI1Ii8+IDwvc3ZnPg==", "proj_soccer": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTIiIGZpbGw9IiNmNDNmNWUiIG9wYWNpdHk9IjAuMjgiLz4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNDAiIGZpbGw9IiNmZmZmZmYiIHN0cm9rZT0iIzBmMTcyYSIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwb2x5Z29uIHBvaW50cz0iNjQsNDIgODIsNTYgNzUsNzggNTMsNzggNDYsNTYiIGZpbGw9IiMwZjE3MmEiLz4gPHBvbHlnb24gcG9pbnRzPSI2NCwyNCA3NCwzNCA1NCwzNCIgZmlsbD0iIzBmMTcyYSIvPiA8cG9seWdvbiBwb2ludHM9IjI4LDYwIDQwLDU2IDM2LDc0IiBmaWxsPSIjMGYxNzJhIi8+IDxwb2x5Z29uIHBvaW50cz0iMTAwLDYwIDg4LDU2IDkyLDc0IiBmaWxsPSIjMGYxNzJhIi8+IDwvc3ZnPg==", "proj_arrow": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPHBvbHlnb24gcG9pbnRzPSIxMjIsNjQgODIsNDIgOTAsNTggMTAsNTggMTAsNzAgOTAsNzAgODIsODYiIGZpbGw9IiNmZGUwNDciIHN0cm9rZT0iI2RjMjYyNiIgc3Ryb2tlLXdpZHRoPSIzIi8+IDxwb2x5Z29uIHBvaW50cz0iMjQsNTggNiw0MiAxOCw2NCA2LDg2IDI0LDcwIiBmaWxsPSIjZjQzZjVlIi8+IDxsaW5lIHgxPSIyMiIgeTE9IjY0IiB4Mj0iMTA4IiB5Mj0iNjQiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSIzIi8+IDwvc3ZnPg==", "proj_shuriken": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTIiIGZpbGw9IiNhODU1ZjciIG9wYWNpdHk9IjAuMjUiLz4gPHBvbHlnb24gcG9pbnRzPSI2NCw4IDc4LDQ4IDEyMCw2NCA3OCw4MCA2NCwxMjAgNTAsODAgOCw2NCA1MCw0OCIgZmlsbD0iI2UyZThmMCIgc3Ryb2tlPSIjN2UyMmNlIiBzdHJva2Utd2lkdGg9IjQiLz4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iMTIiIGZpbGw9IiMwZjE3MmEiIHN0cm9rZT0iI2YwYWJmYyIgc3Ryb2tlLXdpZHRoPSIzIi8+IDwvc3ZnPg==", "proj_talisman": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPHJlY3QgeD0iMjAiIHk9IjM4IiB3aWR0aD0iODgiIGhlaWdodD0iNTIiIHJ4PSI2IiBmaWxsPSIjZmVmMDhhIiBzdHJva2U9IiNkYzI2MjYiIHN0cm9rZS13aWR0aD0iNSIvPiA8cGF0aCBkPSJNIDM4IDY0IEwgOTAgNjQgTSA1NiA0OCBMIDU2IDgwIE0gNzQgNDggTCA3NCA4MCIgc3Ryb2tlPSIjZGMyNjI2IiBzdHJva2Utd2lkdGg9IjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPiA8Y2lyY2xlIGN4PSI5NiIgY3k9IjY0IiByPSI4IiBmaWxsPSIjZjQzZjVlIi8+IDwvc3ZnPg==", "proj_heart": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTQiIGZpbGw9IiNmNDcyYjYiIG9wYWNpdHk9IjAuMyIvPiA8cGF0aCBkPSJNIDY0IDEwMiBDIDIwIDc0LCAxNCAzNiwgNDAgMjYgQyA1NCAyMCwgNjQgMzQsIDY0IDQyIEMgNjQgMzQsIDc0IDIwLCA4OCAyNiBDIDExNCAzNiwgMTA4IDc0LCA2NCAxMDIgWiIgZmlsbD0iI2VjNDg5OSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjQiLz4gPHBvbHlnb24gcG9pbnRzPSI2NCw0NCA3MCw1OCA4NCw2MCA3Myw2OSA3Niw4MiA2NCw3NSA1Miw4MiA1NSw2OSA0NCw2MCA1OCw1OCIgZmlsbD0iI2ZkZTA0NyIvPiA8L3N2Zz4=", "proj_rocket": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPHBvbHlnb24gcG9pbnRzPSI4LDY0IDM0LDQ2IDM0LDgyIiBmaWxsPSIjZjk3MzE2Ii8+IDxyZWN0IHg9IjMwIiB5PSI0MiIgd2lkdGg9IjY2IiBoZWlnaHQ9IjQ0IiByeD0iMTQiIGZpbGw9IiNkYzI2MjYiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwb2x5Z29uIHBvaW50cz0iOTQsNDYgMTIyLDY0IDk0LDgyIiBmaWxsPSIjZmFjYzE1IiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMyIvPiA8cmVjdCB4PSI0NCIgeT0iNTQiIHdpZHRoPSIzOCIgaGVpZ2h0PSIyMCIgcng9IjQiIGZpbGw9IiNmZmZmZmYiLz4gPC9zdmc+", "proj_book": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPHJlY3QgeD0iMjQiIHk9IjIyIiB3aWR0aD0iODAiIGhlaWdodD0iODQiIHJ4PSI4IiBmaWxsPSIjNmQyOGQ5IiBzdHJva2U9IiNmMGFiZmMiIHN0cm9rZS13aWR0aD0iNCIvPiA8cmVjdCB4PSIzNCIgeT0iMjIiIHdpZHRoPSIxMCIgaGVpZ2h0PSI4NCIgZmlsbD0iI2Y0NzJiNiIvPiA8cG9seWdvbiBwb2ludHM9IjcyLDQ0IDc4LDU4IDkyLDYwIDgyLDY5IDg0LDg0IDcyLDc2IDYwLDg0IDYyLDY5IDUyLDYwIDY2LDU4IiBmaWxsPSIjZmRlMDQ3Ii8+IDwvc3ZnPg==", "proj_plasma": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTIiIGZpbGw9IiMzOGJkZjgiIG9wYWNpdHk9IjAuMzUiLz4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iMzQiIGZpbGw9IiMwMjg0YzciIHN0cm9rZT0iI2UwZjJmZSIgc3Ryb2tlLXdpZHRoPSI0Ii8+IDxwb2x5bGluZSBwb2ludHM9IjIyLDY0IDQ2LDQ4IDYyLDc0IDgyLDQ0IDEwNiw2NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjUiLz4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iMTQiIGZpbGw9IiNmZmZmZmYiLz4gPC9zdmc+", "proj_note": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iNTAiIGZpbGw9IiNhODU1ZjciIG9wYWNpdHk9IjAuMjgiLz4gPHBhdGggZD0iTSA1MiA4NCBMIDUyIDI4IEwgOTYgMjAgTCA5NiA3NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmRlMDQ3IiBzdHJva2Utd2lkdGg9IjEwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4gPGVsbGlwc2UgY3g9IjQyIiBjeT0iODgiIHJ4PSIxNiIgcnk9IjEyIiBmaWxsPSIjZjQ3MmI2IiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMyIvPiA8ZWxsaXBzZSBjeD0iODYiIGN5PSI3OCIgcng9IjE2IiByeT0iMTIiIGZpbGw9IiMzOGJkZjgiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSIzIi8+IDwvc3ZnPg==", "proj_rose": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4gPHBhdGggZD0iTSAxOCAyOCBDIDcyIDE4LCAxMTQgNDQsIDExOCA2NCBDIDExNCA4NCwgNzIgMTEwLCAxOCAxMDAgQyA2MCA4NiwgODYgNzQsIDg4IDY0IEMgODYgNTQsIDYwIDQyLCAxOCAyOCBaIiBmaWxsPSIjZjQzZjVlIiBzdHJva2U9IiNmZGUwNDciIHN0cm9rZS13aWR0aD0iNCIvPiA8Y2lyY2xlIGN4PSI1MiIgY3k9IjY0IiByPSIxNCIgZmlsbD0iI2ZmZTRlNiIgc3Ryb2tlPSIjYmUxMjNjIiBzdHJva2Utd2lkdGg9IjMiLz4gPC9zdmc+", "proj_sword_wave": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5NiA5NiI+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9InN3ZyIgeDE9IjAlIiB5MT0iMCUiIHgyPSIxMDAlIiB5Mj0iMTAwJSI+CiAgICAgIDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNlMGYyZmUiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSI1MCUiIHN0b3AtY29sb3I9IiMzOGJkZjgiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjNjM2NmYxIi8+CiAgICA8L2xpbmVhckdyYWRpZW50PgogIDwvZGVmcz4KICA8cGF0aCBkPSJNMjIsMTIgQzY2LDIwIDgyLDQ4IDgyLDQ4IEM4Miw0OCA2Niw3NiAyMiw4NCBDNDQsNjQgNTAsNTIgNTAsNDggQzUwLDQ0IDQ0LDMyIDIyLDEyIFoiIGZpbGw9InVybCgjc3dnKSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjMiLz4KICA8cGF0aCBkPSJNMzYsMjIgQzYyLDMyIDcwLDQ4IDcwLDQ4IEM3MCw0OCA2Miw2NCAzNiw3NCBDNTAsNTggNTQsNTAgNTQsNDggQzU0LDQ2IDUwLDM4IDM2LDIyIFoiIGZpbGw9IiNmZmZmZmYiIG9wYWNpdHk9IjAuNzIiLz4KPC9zdmc+", "vfx_fist_crimson": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2Ij48ZGVmcz48cmFkaWFsR3JhZGllbnQgaWQ9ImZnIiBjeD0iNTAlIiBjeT0iNTAlIiByPSI1MCUiPjxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmZWYwOGEiLz48c3RvcCBvZmZzZXQ9IjQ1JSIgc3RvcC1jb2xvcj0iI2Y0M2Y1ZSIvPjxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iIzlmMTIzOSIgc3RvcC1vcGFjaXR5PSIwIi8+PC9yYWRpYWxHcmFkaWVudD48L2RlZnM+PGNpcmNsZSBjeD0iMTI4IiBjeT0iMTI4IiByPSIxMTgiIGZpbGw9InVybCgjZmcpIi8+PHBhdGggZD0iTTUyIDEzOCBDNTIgOTYgODQgNjggMTM0IDY4IEwxNzggNjggQzE5NiA2OCAyMDggODIgMjA4IDEwMCBMMjA4IDE0OCBDMjA4IDE3NCAxODYgMTkyIDE1NCAxOTIgTDk4IDE5MiBDNzAgMTkyIDUyIDE3MCA1MiAxMzggWiIgZmlsbD0iI2ZiNzE4NSIgc3Ryb2tlPSIjZmVmMDhhIiBzdHJva2Utd2lkdGg9IjEwIi8+PHBhdGggZD0iTTExMCA4MCBMMTEwIDEyOCBNMTQyIDc2IEwxNDIgMTI4IE0xNzQgODIgTDE3NCAxMjgiIHN0cm9rZT0iIzlmMTIzOSIgc3Ryb2tlLXdpZHRoPSI5IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48cGF0aCBkPSJNMjQgMTI4IEw2NiAxMTIgTDU4IDE0NCBaIE0yMTYgOTYgTDI0NiA4NCBMMjI4IDExOCBaIE0yMTYgMTU2IEwyNDYgMTY4IEwyMjggMTM4IFoiIGZpbGw9IiNmZGUwNDciLz48L3N2Zz4="};
      const VFX_SPRITE_IMGS = {};

      function preloadAllSprites() {
        for (const [vk, vUri] of Object.entries(VFX_SPRITE_DATA)) {
          const vImg = new Image();
          vImg.src = vUri;
          VFX_SPRITE_IMGS[vk] = vImg;
        }
        Object.entries(SPRITE_DATA).forEach(([unitKey, poses]) => {
          SPRITE_IMGS[unitKey] = {};
          Object.entries(poses).forEach(([poseName, imgPath]) => {
            const img = new Image();
            img.decoding = 'async';
            img.src = imgPath;
            SPRITE_IMGS[unitKey][poseName] = img;
          });
        });
        const galleryGrid = document.getElementById('spriteGalleryGrid');
        if (galleryGrid) {
          const labels = {
          volleyball_ace: '🏐 [豪體會 T3-1] 排球部重扣主將 (運動短褲)',
          soccer_striker: '⚽ [豪體會 T1-4] 足球邊鋒學妹 (球衣短褲)',
          track_runner: '🏃‍♀️ [豪體會 T1-1] 田徑長跑學妹 (田徑短褲)',
          baseball_artillery: '⚾ [豪體會 T3-3] 甲子園皇牌第4棒 (重裝護具)',
          tennis_shooter: '🎾 [豪體會 T2-2] 網球特等截擊手 (運動褲裙)',
          coach_commander: '📣 [豪體會 T4-2] 魔鬼女教練 (運動長褲)',
          empress_brawler: '🥊 [豪體會 T4-1] 豪體會女帝總長 (運動長褲)',
          judo_champion: '🥋 [豪體會 T4-5] 無雙黑帶柔道大關 (攻緩霸體重擊)',
          koto_onmyoji: '🪕 [神樂組 T4-5] 雅樂鎮魂古箏陰陽師 (遠程控場定身)',
          funnel_valkyrie: '🛸 [極限Cos研 T4-5] 全裝甲浮游砲機娘 (高防血重裝遠攻)',
          press_assassin: '📸 [學生會 T4-5] 學園新聞部閃光特派員 (夏季水手服安全褲・T4刺客)',
          legend_pitcher: '⚡ [豪體會 T4-3] 170km傳說投手 (棒球長褲)',
          baseball_slugger: '🏏 [豪體會 T1-2] 棒球近戰學妹 (棒球長褲)',
          soccer_captain: '🔥 [豪體會 T3-2] 足球部王牌隊長 (足球短褲)',
          volleyball_blocker: '🛡️ [豪體會 T2-1] 排球攔網鐵壁手 (運動短褲)',
          volleyball_libero: '🏐 [豪體會 T1-3] 排球救球學妹 (側麻花辮短褲)',
          soccer_libero_artillery: '🌀 [豪體會 T2-3] 足球皇牌自由人 (香蕉球砲兵)',
          shrine_miko: '⛩️ [神樂組 T2-2] 弓道部特等射手 (破魔弓)',
          kunoichi_ninja: '🥷 [神樂組 T3-1] 暗部影踏上忍 (雙苦無)',
          iaido_swordswoman: '🗡️ [神樂組 T3-2] 居合拔刀名家學姐 (居合太刀)',
          shrine_fox_ace: '🦊 [神樂組 T4-1] 神樂九尾總長 (九尾金扇)',
          archery_artillery: '🏹 [神樂組 T2-3] 弓道百步穿楊手 (和服袴)',
          tea_master_cc: '🍵 [神樂組 T4-2] 茶道部宗師學姐 (振袖)',
          kendo_princess: '🎋 [神樂組 T2-1] 劍道部竹刀先鋒 (劍道胴袴)',
          fuma_shuriken: '✴️ [神樂組 T3-3] 爆破風魔手裏劍手 (忍裝)',
          broom_miko: '🧹 [神樂組 T1-2] 神社掃除長髮巫女 (竹掃帚)',
          white_fox_scout: '🐾 [神樂組 T1-4] 巡邏式神白狐使 (白狐靈爪)',
          divine_archer: '🌸 [神樂組 T4-3] 神代大弓傳承者 (神聖大弓)',
          ninja_trainee: '🪵 [神樂組 T1-1] 忍研長髮見習生 (苦無替身木)',
          talisman_miko: '📿 [神樂組 T1-3] 基礎符咒巫女 (御幣破魔符)',
          cardboard_mecha: '📦 [極限Cos研 T2-1] 紙箱機甲長髮娘 (Cosplay)',
          combat_maid: '☕ [極限Cos研 T3-1] 特等戰鬥女僕長 (完整白圍裙)',
          goth_lolita_cello: '🎻 [極限Cos研 T3-2] 哥德黑蘿莉琴魔 (大提琴音波)',
          chem_rocket_artillery: '🧪 [極限Cos研 T2-3] 化學曼陀珠火箭娘 (白大褂)',
          magical_girl_ace: '✨ [極限Cos研 T4-1] 滅世魔法少女 (重粒子星杖)',
          otaku_sniper: '🎮 [極限Cos研 T2-2] 射擊電競長髮宅女 (連帽衫)',
          tesla_artillery: '⚡ [極限Cos研 T4-3] 特斯拉人工雷暴娘 (電磁砲)',
          neko_maid: '🐱 [極限Cos研 T1-2] 貓耳長髮小女僕 (銀盤紅茶)',
          vtuber_director: '💡 [極限Cos研 T4-2] VTuber企劃總監 (環形燈腳架)',
          skater_drone_girl: '🛹 [極限Cos研 T1-4] 痛車滑板遙控娘 (滑板無人機)',
          doujin_cannon_girl: '📚 [極限Cos研 T3-3] 同人誌壓縮加農姬 (磚頭本砲)',
          manga_runner: '✒️ [極限Cos研 T1-1] 漫研趕稿跑腿妹 (雙麻花辮)',
          junior_magigirl: '💖 [極限Cos研 T1-3] 初階魔法少女妹 (愛心魔杖)',
          student_council: '⚖️ [學生會 T2-2] 風紀執行委員射手 (袖章竹刀)',
          sousaphone_artillery: '🎺 [學生會 T2-3] 管樂巨大低音號手 (吹奏部)',
          rock_guitarist: '🎸 [學生會 T3-2] 輕音部搖滾吉他手 (電吉他音波)',
          student_president: '👑 [學生會 T4-1] 首席學生會長 (完整大劍)',
          takarazuka_fencer: '🤺 [學生會 T2-1] 寶塚西洋劍首席 (軍裝長褲)',
          timpani_artillery: '🥁 [學生會 T3-3] 定音鼓雙槌加農姬 (禮服)',
          idol_cheerleader: '🌟 [學生會 T1-4] 偶像應援啦啦隊長 (雙彩球)',
          drama_director: '🎬 [學生會 T4-2] 演劇部總導演 (修身長褲)',
          choir_diva: '🎵 [學生會 T1-3] 合唱團天籟部長 (金色聖袍)',
          discipline_chief: '⚔️ [學生會 T3-1] 風紀委員會紀律部長 (修身軍褲)',
          symphony_conductor: '🎼 [學生會 T4-3] 管樂團總譜指揮大師 (禮服長褲)',
          council_secretary: '📋 [學生會 T1-1] 學生會傳令書記生 (鋼製板夾)',
          light_music_drummer: '🥁 [學生會 T1-2] 輕音部雙槌鼓手妹 (小軍鼓雙槌)',
          vehicle_sports_pickup: '🛻 [豪體會 T2-4] 器材巡迴小皮卡 (載2人)',
          vehicle_sports_bus: '🚌 [豪體會 T3-4] 武裝校隊大巴 (載4人)',
          vehicle_sports_stadium: '🏟️ [豪體會 T4-4] 移動體育館旗艦 (載6人)',
          vehicle_shrine_mikoshi: '⛩️ [神樂組 T2-4] 祭典神輿輕型車 (載2人)',
          vehicle_shrine_palanquin: '🥁 [神樂組 T3-4] 祭典太鼓宮車 (載4人)',
          vehicle_shrine_palace: '🏯 [神樂組 T4-4] 移動文化祭宮殿 (載6人)',
          vehicle_mech_itasha: '🚐 [極限Cos研 T2-4] 漫研痛車露營車 (載2人)',
          vehicle_mech_workshop: '🛠️ [極限Cos研 T3-4] 行動模型改造工房車 (載4人)',
          vehicle_mech_fortress: '🤖 [極限Cos研 T4-4] 終極痛車機動要塞 (載6人)',
          vehicle_prefect_prop: '🎭 [學生會 T2-4] 巡迴演出道具箱車 (載2人)',
          vehicle_prefect_stage: '🎤 [學生會 T3-4] 巡迴演唱會舞台車 (載4人)',
          vehicle_prefect_opera: '🏛️ [學生會 T4-4] 皇家移動歌劇院 (載6人)'
        };
          galleryGrid.innerHTML = '';
          Object.entries(SPRITE_DATA).forEach(([k, poses]) => {
            const box = document.createElement('div');
            box.className = 'p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1';
            const imgsHtml = Object.entries(poses).map(([pName, uri]) => `
              <div class="flex flex-col items-center bg-slate-800/70 p-1 rounded">
                <img src="${uri}" alt="${pName}" class="h-20 object-contain drop-shadow" />
                <span class="text-[9px] text-slate-400 font-mono mt-0.5">${pName.toUpperCase()}</span>
              </div>
            `).join('');
            box.innerHTML = `
              <div class="font-bold text-pink-300">${labels[k] || k}</div>
              <div class="grid grid-cols-4 gap-1">${imgsHtml}</div>
            `;
            galleryGrid.appendChild(box);
          });
        }
      }

      function int_or_ratio(img, w) { return Math.round(w * (img.naturalHeight / Math.max(1, img.naturalWidth))); }
      function getUnitSpriteKey(u) {
        if (!u) return 'volleyball_ace';
        if (u.spriteKey && SPRITE_IMGS[u.spriteKey]) return u.spriteKey;

        const name = u.name || '';
        const code = u.code || u.templateId || '';
        const fac = (u.factionKey || u.faction || '').toLowerCase();
        const roleUpper = (u.role || '').toUpperCase();
        const isVeh = u.typeKey === 'VEHICLE' || roleUpper === 'VEHICLE' || u.isVehicle;

        // 1. 12 Faction-Specific Vehicles (100% 1-to-1 match!)
        if (isVeh) {
          if (name.includes('小皮卡') || (fac === 'sports' && code === 'T2-4')) return 'vehicle_sports_pickup';
          if (name.includes('校隊大巴') || (fac === 'sports' && code === 'T3-4')) return 'vehicle_sports_bus';
          if (name.includes('體育館旗艦') || (fac === 'sports' && code === 'T4-4')) return 'vehicle_sports_stadium';
          if (name.includes('神輿輕型車') || (fac === 'shrine' && code === 'T2-4')) return 'vehicle_shrine_mikoshi';
          if (name.includes('太鼓宮車') || (fac === 'shrine' && code === 'T3-4')) return 'vehicle_shrine_palanquin';
          if (name.includes('文化祭宮殿') || (fac === 'shrine' && code === 'T4-4')) return 'vehicle_shrine_palace';
          if (name.includes('痛車露營車') || (fac === 'mech' && code === 'T2-4')) return 'vehicle_mech_itasha';
          if (name.includes('模型改造工房') || (fac === 'mech' && code === 'T3-4')) return 'vehicle_mech_workshop';
          if (name.includes('痛車機動要塞') || (fac === 'mech' && code === 'T4-4')) return 'vehicle_mech_fortress';
          if (name.includes('道具箱車') || (fac === 'prefect' && code === 'T2-4')) return 'vehicle_prefect_prop';
          if (name.includes('演唱會舞台車') || (fac === 'prefect' && code === 'T3-4')) return 'vehicle_prefect_stage';
          if (name.includes('移動歌劇院') || (fac === 'prefect' && code === 'T4-4')) return 'vehicle_prefect_opera';
          if (fac === 'shrine' || fac === 'enemy') return 'vehicle_shrine_palanquin';
          if (fac === 'mech' || fac === 'trickster') return 'vehicle_mech_itasha';
          if (fac === 'prefect' || fac === 'ally') return 'vehicle_prefect_opera';
          return 'vehicle_sports_bus';
        }

        // 2. Direct 1-to-1 (factionKey + code) lookup table for all 48 human units in FACTIONS
        const exactMap = {
          'sports:T1-1': 'track_runner',
          'sports:T1-2': 'baseball_slugger',
          'sports:T1-3': 'volleyball_libero',
          'sports:T1-4': 'soccer_striker',
          'sports:T2-1': 'volleyball_blocker',
          'sports:T2-2': 'tennis_shooter',
          'sports:T2-3': 'soccer_libero_artillery',
          'sports:T3-1': 'volleyball_ace',
          'sports:T3-2': 'soccer_captain',
          'sports:T3-3': 'baseball_artillery',
          'sports:T4-1': 'empress_brawler',
          'sports:T4-2': 'coach_commander',
          'sports:T4-3': 'legend_pitcher',
          'sports:T4-5': 'judo_champion',

          'shrine:T1-1': 'ninja_trainee',
          'shrine:T1-2': 'broom_miko',
          'shrine:T1-3': 'talisman_miko',
          'shrine:T1-4': 'white_fox_scout',
          'shrine:T2-1': 'kendo_princess',
          'shrine:T2-2': 'shrine_miko',
          'shrine:T2-3': 'archery_artillery',
          'shrine:T3-1': 'kunoichi_ninja',
          'shrine:T3-2': 'iaido_swordswoman',
          'shrine:T3-3': 'fuma_shuriken',
          'shrine:T4-1': 'shrine_fox_ace',
          'shrine:T4-2': 'tea_master_cc',
          'shrine:T4-3': 'divine_archer',
          'shrine:T4-5': 'koto_onmyoji',

          'mech:T1-1': 'manga_runner',
          'mech:T1-2': 'neko_maid',
          'mech:T1-3': 'junior_magigirl',
          'mech:T1-4': 'skater_drone_girl',
          'mech:T2-1': 'cardboard_mecha',
          'mech:T2-2': 'otaku_sniper',
          'mech:T2-3': 'chem_rocket_artillery',
          'mech:T3-1': 'combat_maid',
          'mech:T3-2': 'goth_lolita_cello',
          'mech:T3-3': 'doujin_cannon_girl',
          'mech:T4-1': 'magical_girl_ace',
          'mech:T4-2': 'vtuber_director',
          'mech:T4-3': 'tesla_artillery',
          'mech:T4-5': 'funnel_valkyrie',

          'prefect:T1-1': 'council_secretary',
          'prefect:T1-2': 'light_music_drummer',
          'prefect:T1-3': 'choir_diva',
          'prefect:T1-4': 'idol_cheerleader',
          'prefect:T2-1': 'takarazuka_fencer',
          'prefect:T2-2': 'student_council',
          'prefect:T2-3': 'sousaphone_artillery',
          'prefect:T3-1': 'discipline_chief',
          'prefect:T3-2': 'rock_guitarist',
          'prefect:T3-3': 'timpani_artillery',
          'prefect:T4-1': 'student_president',
          'prefect:T4-2': 'drama_director',
          'prefect:T4-3': 'symphony_conductor',
          'prefect:T4-5': 'press_assassin'
        };
        if (fac && code && exactMap[`${fac}:${code}`]) {
          return exactMap[`${fac}:${code}`];
        }

        // 3. Name-based matching for Sandbox & custom units
        if (name.includes('救球學妹')) return 'volleyball_libero';
        if (name.includes('皇牌自由人')) return 'soccer_libero_artillery';
        if (name.includes('女帝') || name.includes('豪體會總長')) return 'empress_brawler';
        if (name.includes('柔道大關') || name.includes('無雙黑帶')) return 'judo_champion';
        if (name.includes('古箏陰陽師') || name.includes('雅樂鎮魂')) return 'koto_onmyoji';
        if (name.includes('浮游砲機娘') || name.includes('全裝甲浮游')) return 'funnel_valkyrie';
        if (name.includes('閃光暗影特派員') || name.includes('新聞部')) return 'press_assassin';
        if (name.includes('投手') || name.includes('170km')) return 'legend_pitcher';
        if (name.includes('教練')) return 'coach_commander';
        if (name.includes('網球')) return 'tennis_shooter';
        if (name.includes('棒球近戰')) return 'baseball_slugger';
        if (name.includes('足球隊長') || name.includes('倒掛金鉤')) return 'soccer_captain';
        if (name.includes('攔網') || name.includes('鐵壁')) return 'volleyball_blocker';
        if (name.includes('排球')) return 'volleyball_ace';
        if (name.includes('足球')) return 'soccer_striker';
        if (name.includes('田徑') || name.includes('飛毛腿')) return 'track_runner';
        if (name.includes('捕手') || name.includes('甲子園') || name.includes('4棒')) return 'baseball_artillery';

        if (name.includes('見習生')) return 'ninja_trainee';
        if (name.includes('符咒巫女')) return 'talisman_miko';
        if (name.includes('神代大弓') || name.includes('傳承者')) return 'divine_archer';
        if (name.includes('掃除') || name.includes('掃帚')) return 'broom_miko';
        if (name.includes('白狐') || name.includes('式神')) return 'white_fox_scout';
        if (name.includes('劍道') || name.includes('竹刀姬')) return 'kendo_princess';
        if (name.includes('風魔') || name.includes('手裏劍')) return 'fuma_shuriken';
        if (name.includes('茶道') || name.includes('大師姐')) return 'tea_master_cc';
        if (name.includes('百步穿楊')) return 'archery_artillery';
        if (name.includes('九尾') || name.includes('神樂總長')) return 'shrine_fox_ace';
        if (name.includes('拔刀') || name.includes('劍豪') || name.includes('居合')) return 'iaido_swordswoman';
        if (name.includes('上忍') || name.includes('影踏') || name.includes('女忍')) return 'kunoichi_ninja';
        if (name.includes('弓道') || name.includes('巫女')) return 'shrine_miko';

        if (name.includes('初階魔法少女')) return 'junior_magigirl';
        if (name.includes('漫研') || name.includes('趕稿') || name.includes('跑腿')) return 'manga_runner';
        if (name.includes('滑板') || name.includes('遙控')) return 'skater_drone_girl';
        if (name.includes('同人誌') || name.includes('加農姬')) return 'doujin_cannon_girl';
        if (name.includes('貓耳') || name.includes('小女僕')) return 'neko_maid';
        if (name.includes('VTuber') || name.includes('企劃總監')) return 'vtuber_director';
        if (name.includes('特斯拉') || name.includes('雷暴')) return 'tesla_artillery';
        if (name.includes('電競') || name.includes('宅女')) return 'otaku_sniper';
        if (name.includes('魔法少女')) return 'magical_girl_ace';
        if (name.includes('女僕')) return 'combat_maid';
        if (name.includes('大提琴') || name.includes('哥德') || name.includes('琴魔')) return 'goth_lolita_cello';
        if (name.includes('火箭') || name.includes('化學') || name.includes('曼陀珠')) return 'chem_rocket_artillery';
        if (name.includes('紙箱') || name.includes('鋼彈') || name.includes('機甲')) return 'cardboard_mecha';

        if (name.includes('書記生') || name.includes('傳令')) return 'council_secretary';
        if (name.includes('鼓手')) return 'light_music_drummer';
        if (name.includes('總譜指揮') || name.includes('指揮大師')) return 'symphony_conductor';
        if (name.includes('合唱') || name.includes('天籟')) return 'choir_diva';
        if (name.includes('紀律部長') || name.includes('戒律斬')) return 'discipline_chief';
        if (name.includes('啦啦隊') || name.includes('偶像應援')) return 'idol_cheerleader';
        if (name.includes('演劇') || name.includes('總導演')) return 'drama_director';
        if (name.includes('寶塚') || name.includes('西洋劍')) return 'takarazuka_fencer';
        if (name.includes('定音鼓')) return 'timpani_artillery';
        if (name.includes('會長') || name.includes('黑崎')) return 'student_president';
        if (name.includes('蘇沙號') || name.includes('低音號')) return 'sousaphone_artillery';
        if (name.includes('吉他') || name.includes('輕音') || name.includes('搖滾')) return 'rock_guitarist';
        if (name.includes('風紀') || name.includes('學生會')) return 'student_council';

        return 'volleyball_ace';
      }

      // =========================================================================
