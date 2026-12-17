// D88 (user request): the dialogues — short exchanges over the radio between the handler and the hero during a job:
// the handler tells, the hero confirms or asks, the handler answers. Art: NEW/dialogue (the frame, two portraits →
// assets/ui/dialogue by tools/build-training-assets.py). Every line is a locale key (src/i18n/locales.js, all 10
// languages). A dialogue plays once per run; the game waits while it is open (ui/DialogueView.js).

/** The speakers: name (locale key), portrait, the side the portrait stands on. */
export const SPEAKERS = {
  handler: { nameKey: 'dlg.name.handler', portrait: 'assets/ui/dialogue/handler.webp', side: 'left' },
  hero: { nameKey: 'dlg.name.hero', portrait: 'assets/ui/dialogue/hero.webp', side: 'right' },
  // D148: Director Vance (the user's NEW/dialogue/Wance.png); D151: the port's dispatcher (NEW/dialogue/Dispatcher.png)
  vance: { nameKey: 'dlg.name.vance', portrait: 'assets/ui/dialogue/vance.webp', side: 'left' },
  dispatcher: { nameKey: 'dlg.name.dispatcher', portrait: 'assets/ui/dialogue/dispatcher.webp', side: 'left' },
  // D170: Corvin (the user's NEW/dialogue/Corvin.png)
  corvin: { nameKey: 'dlg.name.corvin', portrait: 'assets/ui/dialogue/corvin.webp', side: 'left' },
  // D177: Elliot on the trophy phone; D206: his own portrait (the user's NEW/dialogue/Elliot.png — on the phone)
  elliot: { nameKey: 'dlg.name.elliot', portrait: 'assets/ui/dialogue/elliot.webp', side: 'left' },
  // D198: Mirek (the user's NEW/dialogue/Mirek.png)
  mirek: { nameKey: 'dlg.name.mirek', portrait: 'assets/ui/dialogue/mirek.webp', side: 'left' },
  // D215: the strike team's commander — only on the air (a subtitle: no portrait)
  commander: { nameKey: 'dlg.name.commander', portrait: null, side: 'left' },
};

const H = (key) => ['handler', key], K = (key) => ['hero', key];
const V = (key) => ['vance', key], D = (key) => ['dispatcher', key]; // D148
const C = (key) => ['corvin', key]; // D170
const E = (key) => ['elliot', key]; // D177
const MI = (key) => ['mirek', key]; // D198

/** id → lines [speaker, locale key]. */
export const DIALOGUES = {
  // ---- D110 (user: a story chain): the recruitment call before the training ground, the briefing before the office.
  // D128: every dialogue plays once per player (read or skipped — the profile keeps it) until the progress is reset.
  // D129 (user: all the lines rewritten — the desktop's dialogs.txt, tools/export-dialogs.mjs)
  'story.recruit': [H('dlg.sr.1'), K('dlg.sr.2'), H('dlg.sr.3'), K('dlg.sr.4'), H('dlg.sr.5'), K('dlg.sr.6'), H('dlg.sr.7'), K('dlg.sr.8')],
  'story.office': [H('dlg.so.1'), K('dlg.so.2'), H('dlg.so.3')],
  // ---- office · mission (story.office + office.start play as one conversation)
  'office.start': [K('dlg.os.1'), H('dlg.os.2'), H('dlg.os.park'), H('dlg.os.3'), H('dlg.os.4')], // D145: + the way in
  'office.keycard': [K('dlg.ok.1'), H('dlg.ok.2')],
  'office.drive': [H('dlg.od.1'), K('dlg.od.2')],
  'office.search': [H('dlg.osr.1')],
  'office.alarm': [H('dlg.oal.1')],    // D146: spotted, the alarm rings — where to cut it
  'office.alarmOff': [H('dlg.oal.2')], // D146: cut                            // D143 (user): in the security room — where to look
  'office.download': [K('dlg.odl.1')], // D143 (user): the download started (D193: Lyra's answer is her call below)
  'office.incoming': [H('dlg.oin.1')], // D193 (user): Lyra's call 1 s before the first of them comes in
  // ---- D148: Marseille level 2 — the safe flat (STORY_DESIGN_D133.md §6)
  'flat.start': [K('dlg.fs.1'), H('dlg.fs.2')],
  'flat.moro': [K('dlg.fm.1'), H('dlg.fm.2')],           // [СЦЕНА] the body
  'flat.laptop': [K('dlg.fl.1'), K('dlg.fl.2'), H('dlg.fl.3')], // [СЦЕНА] the drive: a file on Kane himself
  'flat.call': [V('dlg.fc.1'), K('dlg.fc.2'), V('dlg.fc.3'), H('dlg.fc.4')], // [ЗВОНОК] Vance; Lyra on the second line
  'flat.stash': [K('dlg.fst.1'), H('dlg.fst.2')],         // the stash taken — the cleaners are in the stairwell
  'flat.street': [H('dlg.fsr.1')],                        // the stairwell clear — the police at the front door
  'flat.heli': [H('dlg.fh.1'), H('dlg.fh.2')],            // on the roofs — the helicopter, their leader
  'flat.order': [K('dlg.fo.1'), H('dlg.fo.2'), K('dlg.fo.3')], // the liquidation order (the level's key moment)
  // ---- D148: Marseille level 3 — the container terminal
  'term.start': [H('dlg.ts.1'), H('dlg.ts.2'), K('dlg.ts.3')],
  'term.alarm': [H('dlg.tal.1')],
  'term.alarmOff': [H('dlg.tal.2')],
  // [ДОПРОС] D174 (user: a real interrogation): the denial, the pressure, the ship, the cargo, the men from Paris (Lyra:
  // Eclipse), the radio call to the ship (the gangway the crew lowers next), the gate
  'term.talk': [K('dlg.tt.1'), D('dlg.tt.2'), K('dlg.tt.3'), D('dlg.tt.4'), K('dlg.tt.5'), D('dlg.tt.6'), K('dlg.tt.7'), D('dlg.tt.8'),
    H('dlg.tt.9'), K('dlg.tt.10'), D('dlg.tt.11'), H('dlg.tt.12')],
  'term.sniper': [H('dlg.tsn.1')],
  'term.cover': [H('dlg.tc.1')],
  'term.board': [H('dlg.tb.1'), K('dlg.tb.2'), H('dlg.tb.3')], // the gangway down — Lyra's line (the key moment)
  // ---- D169: Eastern Europe level 4 — Corvin's plant
  'fac.start': [H('dlg.ffs.1'), K('dlg.ffs.2'), H('dlg.ffs.3')],
  'fac.hall': [H('dlg.ffh.1')],                                     // in the hall: the photo from by the deal (D173)
  'fac.photo': [K('dlg.ffp.1'), H('dlg.ffp.2'), H('dlg.ffp.3')],    // the photo taken — the key moment; the charges
  'fac.escape': [H('dlg.ffe.1')],                                   // the charges set — 45 s
  'fac.out': [H('dlg.ffo.1'), K('dlg.ffo.2')],                      // out through the checkpoint
  // ---- D170: Eastern Europe level 5 — Corvin's mansion
  'man.start': [H('dlg.ms.1'), K('dlg.ms.2'), H('dlg.ms.3')],
  'man.vault': [H('dlg.mv.1')],                                              // in the house: the strong room
  'man.talk': [K('dlg.mt.1'), C('dlg.mt.2'), K('dlg.mt.3'), C('dlg.mt.4')],  // [ДОПРОС]
  'man.token': [K('dlg.mk.1'), H('dlg.mk.2'), H('dlg.mk.3')],                // the lights back: the token (the key moment)
  'man.garage': [K('dlg.mg.1'), H('dlg.mg.2')],                              // the phone and the ledger found
  'man.out': [H('dlg.mo.1'), K('dlg.mo.2')],                                 // out through the driveway's gate
  // ---- D176: Istanbul level 6 — the Grand Bazaar and the cistern (after the call Lyra is off the line: Kane alone)
  'bz.start': [H('dlg.bz.1'), K('dlg.bz.2'), H('dlg.bz.3'), H('dlg.bz.14')], // (QA D176: the rule taught — freeze when he turns)               // at the gate: Sokol ahead
  'bz.down': [H('dlg.bz.4')],                                               // he went down the stairs
  'bz.dark': [K('dlg.bz.5'), H('dlg.bz.6')],                                // the cistern: the water
  'bz.token': [K('dlg.bz.7'), K('dlg.bz.8')],                               // [СЦЕНА] his body, the token
  'bz.phone': [K('dlg.bz.9')],                                              // his phone: a department line
  'bz.call': [K('dlg.bz.10'), H('dlg.bz.11'), K('dlg.bz.12')],              // [ЗВОНОК] Kane cuts Lyra off
  'bz.ambush': [K('dlg.bz.13')],                                            // [ЗАСАДА] torches in the dark
  // ---- D177: Istanbul level 8 — the Bosphorus chase (Lyra back: she drives)
  // ---- D185: Istanbul level 7 — the station (Kane alone: Lyra off his line since the cistern; she waits at the end)
  'st.start': [K('dlg.st.1'), K('dlg.st.2')],                              // the front street: our own people — no kills, the cameras
  'st.inside': [K('dlg.st.3')],                                            // inside: the password on a desk
  'st.password': [K('dlg.st.4')],                                          // found: upstairs
  'st.log': [K('dlg.st.5'), K('dlg.st.6')],                                // [СЦЕНА] the access log — Vance
  'st.safe': [K('dlg.st.7')],                                              // the safe: the photo — Elliot
  'st.alarm': [K('dlg.st.8'), K('dlg.st.9')],                              // the safe's alarm: out unseen
  'st.lyra': [H('dlg.st.10'), K('dlg.st.11'), H('dlg.st.12')],             // the back street: Lyra's car (the key moment)
  // D199 (user): at the start Lyra's hints — the car speeds up by itself, only the wheel is his; the nitro, the hand brake,
  // the brake (the phone: its buttons); her line about the black SUVs on the waterfront is gone
  'ch.start': [H('dlg.ch.1'), K('dlg.ch.2'), H('dlg.ch.drive'), H('dlg.ch.keys'), H('dlg.ch.hand')], // out of the residence's gate
  'ch.start.touch': [H('dlg.ch.1'), K('dlg.ch.2'), H('dlg.ch.drive'), H('dlg.ch.keys.touch')],
  'ch.elliot': [E('dlg.ch.4'), H('dlg.ch.5'), E('dlg.ch.6'), K('dlg.ch.7')], // the bridge: Elliot on Sokol's phone
  'ch.ferry': [H('dlg.ch.8')],                                              // the pier: the ferry leaving
  'ch.jump': [K('dlg.ch.9'), H('dlg.ch.10')],                               // the jump onto the ferry
  // ---- D197: the Alps, level 9 — the villa White Pass (STORY_DESIGN_D133.md §7)
  'vl.start': [H('dlg.vl.1'), K('dlg.vl.2'), H('dlg.vl.3')],                // the road below the villa: the pass, the uniform
  'vl.pass': [K('dlg.vl.4')],                                              // the post's guard down: the pass
  'vl.uniform': [K('dlg.vl.5')],                                           // the uniform on
  'vl.dressed': [H('dlg.vl.6')],                                           // the staff lift; how a guard behaves
  'vl.reception': [H('dlg.vl.7')],                                         // upstairs: three bugs
  'vl.bugged': [H('dlg.vl.8'), K('dlg.vl.9')],                             // the bugs work: the chief's key
  'vl.key': [H('dlg.vl.10')],                                              // the key: to the gallery
  'vl.seller': [H('dlg.vl.11'), K('dlg.vl.12'), H('dlg.vl.13')],           // [СЦЕНА] the seller is Vance (the key moment)
  'vl.down': [K('dlg.vl.14'), H('dlg.vl.15')],                             // to the private lift
  // ---- D198: the Alps, level 10 — the lab and the fire (STORY_DESIGN_D133.md §7)
  'lb.start': [H('dlg.lb.1'), K('dlg.lb.2'), H('dlg.lb.3')],                // the lab: its systems; Mirek behind the airlock
  'lb.airlock': [H('dlg.lb.4')],                                           // past the beams: the airlock's reader, the turrets
  'lb.mirek': [MI('dlg.lb.5'), K('dlg.lb.6'), MI('dlg.lb.7')],             // the cell open: Mirek
  'lb.monitors': [V('dlg.lb.8'), E('dlg.lb.9'), H('dlg.lb.10'), E('dlg.lb.11'), H('dlg.lb.12')], // [СЦЕНА] Elliot shoots Vance, sets the fire
  'lb.up': [K('dlg.lb.13')],                                               // to the lift with Mirek
  'lb.fire': [H('dlg.lb.14')],                                             // upstairs: the villa on fire
  'lb.pad': [H('dlg.lb.15')],                                              // the terrace: the helipad held
  'lb.end': [E('dlg.lb.16'), H('dlg.lb.17'), MI('dlg.lb.18')],             // the key moment: Elliot to Lyra; Mirek
  // ---- D212: the oil platform, levels 11–12 (STORY_DESIGN_D133.md §6) — the rest of their words go on the air without a
  // pause (the objectives' `say`: Elliot on the loudspeakers, Lyra)
  'pf.start': [H('dlg.pf.1'), K('dlg.pf.2'), H('dlg.pf.3'), K('dlg.pf.4')],   // the trap: the mined legs, the team in the air
  'qt.start': [H('dlg.qt.1'), K('dlg.qt.2'), H('dlg.qt.3'), K('dlg.qt.4')],   // the team pinned in the mess hall: loud
  'qt.diary': [K('dlg.qt.5'), H('dlg.qt.6'), K('dlg.qt.7'), H('dlg.qt.8'), K('dlg.qt.9'), H('dlg.qt.10')], // the key moment: Lyra reads his diary with Kane
  // ---- D213: Skerry lighthouse, level 13 — its briefing (Mirek on the line too)
  'lh.start': [H('dlg.lh.1'), MI('dlg.lh.2'), MI('dlg.lh.3'), K('dlg.lh.4'), H('dlg.lh.5')],
  // ---- office · stealth
  'stealth.start': [H('dlg.ss.1'), K('dlg.ss.2'), H('dlg.ss.3'), H('dlg.ss.4'), K('dlg.ss.5')],
  'stealth.keycard': [K('dlg.sk.1'), H('dlg.sk.2')],
  'stealth.copy': [H('dlg.sc.1'), K('dlg.sc.2')],
  // ---- office · survival
  'survival.start': [H('dlg.sv.1'), K('dlg.sv.2')],
  // ---- the training ground (one per lesson that needs words; data/tutorial.js)
  'tut.start': [H('dlg.t.start.1'), K('dlg.t.start.2'), H('dlg.t.start.3')],
  'tut.range': [H('dlg.t.range.1')],
  'tut.switch': [H('dlg.t.switch.1')],
  'tut.rifle': [H('dlg.t.rifle.1')], // D143 (user): after the SMG's six — the M4A1's turn
  'tut.reload': [H('dlg.t.reload.1')],
  'tut.cover': [H('dlg.t.cover.1')],
  'tut.loot': [H('dlg.t.loot.1')],
  'tut.stealth': [H('dlg.t.stealth.1'), K('dlg.t.stealth.2')],
  'tut.spotted': [H('dlg.t.spotted.1')], // (not played anywhere now)
  'tut.grenade': [H('dlg.t.grenade.1')],
  'tut.roll': [H('dlg.t.roll.1'), K('dlg.t.roll.2'), H('dlg.t.roll.3')],
  'tut.ambush': [H('dlg.t.ambush.1'), K('dlg.t.ambush.2'), H('dlg.t.ambush.3')], // (D128: .3 — the wounds heal in cover)
  'tut.wounded': [H('dlg.t.wounded.1')], // D130: badly hurt in the ambush — into cover to heal
  // D93: the phone's variants ('<id>.touch', DialogueView picks it on touch): the lesson's lines + the controls in Lira's
  // words (D129: the phone hears the same lesson lines, then its own)
  'tut.start.touch': [H('dlg.t.start.1'), K('dlg.t.start.2'), H('dlg.t.start.3'), H('dlg.tt.move')],
  'tut.range.touch': [H('dlg.t.range.1'), H('dlg.tt.aim')],
  'tut.switch.touch': [H('dlg.t.switch.1'), H('dlg.tt.switch')],
  'tut.cover.touch': [H('dlg.t.cover.1'), H('dlg.tt.cover'), H('dlg.tt.peek')],
  'tut.stealth.touch': [H('dlg.t.stealth.1'), K('dlg.t.stealth.2'), H('dlg.tt.stealth')],
  'tut.grenade.touch': [H('dlg.t.grenade.1'), H('dlg.tt.grenade')],
  'tut.roll.touch': [H('dlg.t.roll.1'), K('dlg.t.roll.2'), H('dlg.t.roll.3'), H('dlg.tt.roll')],
};

/**
 * Which dialogue a level / mode plays on which event of the run (not the tutorial — its lessons ask for theirs):
 * start (the level began), keycard / drive (picked up), copy (ORPHEUS copied). A list plays its dialogues in order.
 */
export const LEVEL_DIALOGUES = {
  training: { tutorial: { start: ['story.recruit'] } }, // D110: the lessons' own dialogues queue after it
  office: {
    mission: { start: ['story.office', 'office.start'], keycard: 'office.keycard', drive: 'office.drive' },
    stealth: { start: 'stealth.start', keycard: 'stealth.keycard', copy: 'stealth.copy' },
    survival: { start: 'survival.start' },
  },
  // D148: by the run's events (the start, a story item / fact picked up)
  flat: { mission: { start: 'flat.start', stash: 'flat.stash', order: 'flat.order' } },
  terminal: { mission: { start: 'term.start', gangway: 'term.board' } },
  factory: { mission: { start: 'fac.start' } }, // D169
  mansion: { mission: { start: 'man.start' } }, // D170
  bazaar: { mission: { start: 'bz.start' } }, // D176
  station: { mission: { start: 'st.start' } }, // D185
  chase: { mission: { start: 'ch.start' } }, // D177
  villa: { mission: { start: 'vl.start' } }, // D197
  lab: { mission: { start: 'lb.start' } }, // D198
  platform: { mission: { start: 'pf.start' } }, quarters: { mission: { start: 'qt.start' } }, // D212
  lighthouse: { mission: { start: 'lh.start' } }, // D213
};

/** Letters per second of the typed text (fast — the user asked for a quick typewriter). */
export const DIALOGUE_CPS = 55;
