// data-codex.js — the game's ledger. Every scale number on the cover is a
// real table in this file: 12 named lighthouses, 6 named storm fronts,
// 24 named refits, 18 named feats, and 36 sorties built as 12 coasts x 3.
(function (root) {
  'use strict';

  // ---- 12 lighthouses, south to north along the night coast -------------
  // y: metres north of the home strip. lamp: tower height. character: the
  // one-line note the route map shows when you select the coast.
  var LIGHTHOUSES = [
    { id: 'vesper',   name: 'Vesper Point',    coast: 'Vesper Reach',   y: 1500,  lamp: 42, hue: '#ffd166', note: 'First dark tower north of home. A gentle debt.' },
    { id: 'cinder',   name: 'Cinder Shoal',    coast: 'Cinder Banks',   y: 3400,  lamp: 38, hue: '#ffb703', note: 'Shallows glitter where the lamp should be.' },
    { id: 'widow',    name: 'Widow Rock',      coast: 'Widow Coast',    y: 5300,  lamp: 51, hue: '#ffe29a', note: 'She counted ships home for ninety years.' },
    { id: 'salt',     name: 'Salt Chapel',     coast: 'Chapel Strand',  y: 7200,  lamp: 44, hue: '#ffd166', note: 'The bell still rings. The light does not.' },
    { id: 'gull',     name: 'Gull\'s Ledger',  coast: 'Ledger Cliffs',  y: 9100,  lamp: 47, hue: '#ffc94d', note: 'Every gull here is owed one bright night.' },
    { id: 'iron',     name: 'Iron Mother',     coast: 'Ironmere',       y: 11000, lamp: 58, hue: '#ffe29a', note: 'Riveted by hand. Dark by arithmetic.' },
    { id: 'pale',     name: 'Pale Confessor',  coast: 'Confessor Bay',  y: 12900, lamp: 40, hue: '#ffd166', note: 'Ships confess their headings to her beam.' },
    { id: 'thief',    name: 'Thief\'s Lantern', coast: 'Lantern Reach', y: 14800, lamp: 45, hue: '#ffb703', note: 'Named for the keeper who borrowed light.' },
    { id: 'brine',    name: 'Brine Cathedral', coast: 'Cathedral Shore', y: 16700, lamp: 62, hue: '#ffe9b0', note: 'Tallest tower on the coast. Deepest shadow.' },
    { id: 'moth',     name: 'Moth Harbor',     coast: 'Mothwater',      y: 18600, lamp: 39, hue: '#ffc94d', note: 'The harbor moths are waiting for a reason.' },
    { id: 'last',     name: 'Last Account',    coast: 'Account Head',   y: 20500, lamp: 54, hue: '#ffd166', note: 'Where the coast keeps its final column.' },
    { id: 'north',    name: 'North Creditor',  coast: 'Creditor Cape',  y: 22400, lamp: 66, hue: '#fff3c4', note: 'He collects every lumen the sea is owed.' }
  ];

  // ---- 6 storm fronts ----------------------------------------------------
  // wind: steady crosswind m/s, gust: turbulence amplitude, rain: 0..1.
  var STORM_FRONTS = [
    { id: 'squall',  name: 'The Polite Squall', wind: 4,  gust: 0.35, rain: 0.35, note: 'Knocks first. Then shoves.' },
    { id: 'ledger',  name: 'Ledger Gale',       wind: 7,  gust: 0.55, rain: 0.55, note: 'Balances your wings against the sea.' },
    { id: 'widow2',  name: 'Widow\'s Breath',   wind: 9,  gust: 0.7,  rain: 0.65, note: 'Cold air falling off the cliffs.' },
    { id: 'cathedral', name: 'Cathedral Rain',  wind: 11, gust: 0.85, rain: 0.85, note: 'Vertical water, horizontal opinions.' },
    { id: 'creditor', name: 'Creditor\'s Front', wind: 13, gust: 1.0, rain: 0.95, note: 'Comes to collect. Bring light.' },
    { id: 'black',   name: 'The Black Audit',   wind: 16, gust: 1.25, rain: 1.0,  note: 'Every instrument is cross-examined.' }
  ];

  // ---- 24 refits ---------------------------------------------------------
  // Each refit is bought once with light-credits and stays fitted.
  // mods keys are aggregated by main.js and consumed by flight-model.js:
  //   drain    multiplier on cockpit light stolen per beacon
  //   recharge multiplier on sea-skim recharge rate
  //   floor    minimum cockpit % the debt can never take
  //   engine   added top speed m/s
  //   gyro     turbulence resistance 0..1
  //   hull     crash tolerance bonus (sink rate m/s forgiven)
  //   chain    extra seconds of chain window per link
  var REFITS = [
    { id: 'r01', name: 'Copper Bus Bar',       cost: 40,  mods: { drain: 0.94 },          note: 'Steals 6% less light per beacon.' },
    { id: 'r02', name: 'Sea-Skim Scoops',      cost: 40,  mods: { recharge: 1.35 },       note: 'Skim the sea, drink 35% faster.' },
    { id: 'r03', name: 'Candle Reserve',       cost: 60,  mods: { floor: 6 },             note: 'Cockpit never falls below 6%.' },
    { id: 'r04', name: 'Long-Throw Prop',      cost: 70,  mods: { engine: 6 },            note: '+6 m/s at full throttle.' },
    { id: 'r05', name: 'Brass Gyro',           cost: 80,  mods: { gyro: 0.25 },           note: 'Turbulence shakes you 25% less.' },
    { id: 'r06', name: 'Keel Skids',           cost: 80,  mods: { hull: 1.2 },            note: 'Forgives a harder arrival.' },
    { id: 'r07', name: 'Chain Chronometer',    cost: 90,  mods: { chain: 6 },             note: '+6 s to keep a chain alive.' },
    { id: 'r08', name: 'Silvered Reflectors',  cost: 110, mods: { drain: 0.9 },           note: 'Steals 10% less light per beacon.' },
    { id: 'r09', name: 'Brine Radiator',       cost: 110, mods: { recharge: 1.5 },        note: 'Sea-skim recharge +50%.' },
    { id: 'r10', name: 'Oil Lamp Locker',      cost: 130, mods: { floor: 12 },            note: 'Cockpit never falls below 12%.' },
    { id: 'r11', name: 'Turbo Wastegate',      cost: 150, mods: { engine: 9 },            note: '+9 m/s at full throttle.' },
    { id: 'r12', name: 'Twin Gyro Cage',       cost: 160, mods: { gyro: 0.4 },            note: 'Turbulence shakes you 40% less.' },
    { id: 'r13', name: 'Harbor Fenders',       cost: 170, mods: { hull: 2.2 },            note: 'Bounce once, apologize later.' },
    { id: 'r14', name: 'Debt Ledger Glass',    cost: 190, mods: { drain: 0.86, chain: 4 }, note: '14% less theft, +4 s chains.' },
    { id: 'r15', name: 'Moonlight Panels',     cost: 210, mods: { recharge: 1.8 },        note: 'Sea-skim recharge +80%.' },
    { id: 'r16', name: 'Saint\'s Nightlight',  cost: 240, mods: { floor: 20 },            note: 'Cockpit never falls below 20%.' },
    { id: 'r17', name: 'Creditor\'s Engine',   cost: 270, mods: { engine: 13 },           note: '+13 m/s. He will want it back.' },
    { id: 'r18', name: 'Storm Vanes',          cost: 300, mods: { gyro: 0.55 },           note: 'Turbulence shakes you 55% less.' },
    { id: 'r19', name: 'Iron Mother Plating',  cost: 330, mods: { hull: 3.4 },            note: 'Arrive like a rumor, survive.' },
    { id: 'r20', name: 'Golden Bus Bar',       cost: 380, mods: { drain: 0.78 },          note: 'Steals 22% less light per beacon.' },
    { id: 'r21', name: 'Tidal Dynamo',         cost: 430, mods: { recharge: 2.3 },        note: 'Sea-skim recharge +130%.' },
    { id: 'r22', name: 'Aurora Capacitor',     cost: 490, mods: { floor: 30, drain: 0.92 }, note: 'Floor 30%, theft −8%.' },
    { id: 'r23', name: 'North Creditor\'s Due', cost: 560, mods: { engine: 18, gyro: 0.3 }, note: '+18 m/s and a steadier hand.' },
    { id: 'r24', name: 'The Settled Account',  cost: 700, mods: { drain: 0.65, floor: 40 }, note: 'The debt, mostly, forgiven.' }
  ];

  // ---- 18 feats ----------------------------------------------------------
  // check: key into the counters object main.js maintains.
  var FEATS = [
    { id: 'f01', name: 'First Lumen',        note: 'Light your first beacon.',              check: 'beacons',    goal: 1 },
    { id: 'f02', name: 'Chain of Three',     note: 'Light 3 beacons in one chain.',         check: 'maxChain',   goal: 3 },
    { id: 'f03', name: 'Chain of Five',      note: 'Light 5 beacons in one chain.',         check: 'maxChain',   goal: 5 },
    { id: 'f04', name: 'Fly Darker',         note: 'Land with cockpit at 25% or below.',    check: 'darkLanding', goal: 25 },
    { id: 'f05', name: 'Almost Blind',       note: 'Land with cockpit at 10% or below.',    check: 'darkLanding', goal: 10 },
    { id: 'f06', name: 'Storm Postman',      note: 'Land during any storm front.',          check: 'stormLandings', goal: 1 },
    { id: 'f07', name: 'Audit Survivor',     note: 'Land inside The Black Audit.',          check: 'auditLandings', goal: 1 },
    { id: 'f08', name: 'Sea Drinker',        note: 'Skim-recharge for 60 seconds total.',   check: 'skimSeconds', goal: 60 },
    { id: 'f09', name: 'Silk Arrival',       note: 'Earn an S landing grade.',              check: 'sGrades',    goal: 1 },
    { id: 'f10', name: 'Ten Silk Arrivals',  note: 'Earn 10 S landing grades.',             check: 'sGrades',    goal: 10 },
    { id: 'f11', name: 'Coast Accountant',   note: 'Complete 12 sorties.',                  check: 'sortiesDone', goal: 12 },
    { id: 'f12', name: 'The Whole Ledger',   note: 'Complete all 36 sorties.',              check: 'sortiesDone', goal: 36 },
    { id: 'f13', name: 'Hundred Lumens',     note: 'Light 100 beacons in total.',           check: 'beacons',    goal: 100 },
    { id: 'f14', name: 'Unbroken Streak',    note: 'Finish 8 sorties without a crash.',     check: 'cleanStreak', goal: 8 },
    { id: 'f15', name: 'Crash Investigator', note: 'Read 3 WHAT HAPPENED reports.',         check: 'reportsRead', goal: 3 },
    { id: 'f16', name: 'Refit Regular',      note: 'Own 8 refits.',                         check: 'refitsOwned', goal: 8 },
    { id: 'f17', name: 'Fully Fitted',       note: 'Own all 24 refits.',                    check: 'refitsOwned', goal: 24 },
    { id: 'f18', name: 'North Creditor Paid', note: 'Light the North Creditor beacon.',     check: 'northLit',   goal: 1 }
  ];

  // ---- 36 sorties: 12 coasts x 3 watches --------------------------------
  // Watch I is a calm introduction, II adds a storm front and crosswind,
  // III is the deep-night audit run. Beacon sets reach further north as
  // the coast index grows, so later sorties are longer debts.
  var WATCHES = [
    { name: 'First Watch',  storm: -1, wind: 2,  drain: 14, beacons: 2 },
    { name: 'Second Watch', storm: 0,  wind: 5,  drain: 16, beacons: 3 },
    { name: 'Third Watch',  storm: 2,  wind: 8,  drain: 18, beacons: 4 }
  ];

  function buildSorties() {
    var out = [];
    for (var c = 0; c < LIGHTHOUSES.length; c++) {
      for (var w = 0; w < WATCHES.length; w++) {
        var watch = WATCHES[w];
        var count = Math.min(watch.beacons + (c >= 8 ? 1 : 0), 5);
        var targets = [];
        var offsets = [0, 1, -1, 2, -2, 3, -3];
        for (var k = 0; k < offsets.length && targets.length < count; k++) {
          // Spread targets around this coast's own lighthouse, staying
          // inside the coast so edge sorties keep their full beacon count.
          var idx = c + offsets[k];
          if (idx >= 0 && idx < LIGHTHOUSES.length) targets.push(idx);
        }
        targets.sort(function (a, b) { return a - b; });
        var stormIdx = watch.storm < 0 ? -1
          : Math.min(STORM_FRONTS.length - 1, watch.storm + Math.floor(c / 3));
        out.push({
          id: c * 3 + w + 1,
          coast: c,
          watch: w,
          name: 'Sortie ' + (c * 3 + w + 1) + ' — ' + LIGHTHOUSES[c].coast + ', ' + watch.name,
          targets: targets,
          storm: stormIdx,
          crosswind: watch.wind + Math.floor(c / 4),
          drainPerBeacon: watch.drain,
          reward: 30 + c * 8 + w * 25 + targets.length * 12
        });
      }
    }
    return out;
  }

  var SORTIES = buildSorties();

  var CODEX = {
    lighthouses: LIGHTHOUSES,
    stormFronts: STORM_FRONTS,
    refits: REFITS,
    feats: FEATS,
    sorties: SORTIES,
    counts: {
      sorties: SORTIES.length,
      lighthouses: LIGHTHOUSES.length,
      refits: REFITS.length,
      feats: FEATS.length,
      stormFronts: STORM_FRONTS.length
    },
    scaleLine: SORTIES.length + ' sorties · ' + LIGHTHOUSES.length +
      ' lighthouses · ' + REFITS.length + ' refits · ' + FEATS.length +
      ' feats · ' + STORM_FRONTS.length + ' storm fronts'
  };

  root.BD = root.BD || {};
  root.BD.codex = CODEX;
  if (typeof module !== 'undefined' && module.exports) module.exports = CODEX;
})(typeof window !== 'undefined' ? window : globalThis);
