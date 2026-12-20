// crash-report.js — the investigator. Every sortie ends with a
// WHAT HAPPENED page: a flight-data summary, the probable cause in
// plain language, and one honest recommendation. Crashes get the full
// inquest; clean landings get the same page with better news.
(function (root) {
  'use strict';

  // log: the sortie record main.js keeps (beacons, chain, minCockpit,
  // maxAlt, skimSeconds, stormName, crashKind, touchdown, grade...)
  function investigate(log) {
    var findings = [];
    var cause, recommendation;

    if (log.crashKind === 'sea') {
      cause = 'Controlled flight into the sea. The water was where the ' +
        'instruments said it was; the pilot was looking at the coast.';
      recommendation = 'Skim to recharge earlier, and climb before the ' +
        'cockpit falls under 20% — a dark plane sinks on its own.';
    } else if (log.crashKind === 'terrain') {
      cause = 'Terrain won the argument. The headland does not negotiate ' +
        'and the altimeter was telling the truth.';
      recommendation = 'Cross the coast higher. The debt is in light, ' +
        'not in altitude — spend altitude freely.';
    } else if (log.crashKind === 'stall') {
      cause = 'Stall at low altitude with no height left to trade for ' +
        'speed. The wing simply stopped signing the paperwork.';
      recommendation = 'Keep 70 kt or better in the turn, and let the ' +
        'nose fall before the wing makes you.';
    } else if (log.crashKind === 'runway') {
      cause = 'Arrival exceeded what the airframe could forgive: too ' +
        'much sink, too much speed, or too little strip.';
      recommendation = 'Stabilize by 300 ft: on speed, on centreline, ' +
        'sink under 2 m/s. Go around is always cheaper than this page.';
    } else if (log.grade && (log.grade.letter === 'S' || log.grade.letter === 'A')) {
      cause = 'No accident. The coast is brighter than the cockpit, ' +
        'which is the entire business model.';
      recommendation = 'File under: debt serviced beautifully. The next ' +
        'watch is darker.';
    } else {
      cause = 'Sortie completed and aircraft recovered. The ledger ' +
        'balances, if you squint.';
      recommendation = 'Chain beacons tighter for bonus credits, and ' +
        'land darker for the darkness bonus.';
    }

    findings.push({ label: 'Beacons relit', value: log.beaconsLit + ' / ' + log.beaconsTotal });
    findings.push({ label: 'Best chain', value: '×' + Math.max(1, log.maxChain) });
    findings.push({ label: 'Darkest cockpit', value: Math.round(log.minCockpit) + '%' });
    findings.push({ label: 'Highest altitude', value: Math.round(log.maxAlt * 3.281) + ' ft' });
    findings.push({ label: 'Sea-skim recharge', value: log.skimSeconds.toFixed(0) + ' s' });
    findings.push({ label: 'Storm front', value: log.stormName || 'none — a polite night' });
    findings.push({ label: 'Flight time', value: formatTime(log.flightSeconds) });
    if (log.grade) {
      findings.push({ label: 'Landing grade', value: log.grade.letter + ' · ' + log.grade.score + ' pts' });
    }

    return {
      headline: log.crashKind ? 'WHAT HAPPENED' : 'FLIGHT REPORT',
      subhead: log.crashKind ? 'Coast Authority · Accident Investigation' :
               'Coast Authority · Sortie Debrief',
      cause: cause,
      recommendation: recommendation,
      findings: findings
    };
  }

  function formatTime(s) {
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m + ':' + ('0' + sec).slice(-2);
  }

  root.BD = root.BD || {};
  root.BD.report = { investigate: investigate, formatTime: formatTime };
})(typeof window !== 'undefined' ? window : globalThis);
