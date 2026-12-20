// landing-grader.js — judges every arrival. A touchdown is scored on
// sink rate, centreline discipline, heading alignment, touchdown speed,
// and how much light you had left to do it with. Flying home darker
// earns more: the debt, repaid in style.
(function (root) {
  'use strict';
  var R = root.BD.rng;

  // td: { sinkRate (m/s, + down), centreline (m off), headingErr (rad),
  //       speed (m/s), cockpit (%), crosswind (m/s), onRunway }
  function grade(td) {
    var lines = [];
    var score = 100;

    var sinkPts = R.clamp((td.sinkRate - 0.6) * 9, 0, 46);
    score -= sinkPts;
    lines.push({
      label: 'Touchdown sink',
      value: td.sinkRate.toFixed(1) + ' m/s',
      verdict: td.sinkRate < 1.2 ? 'silk' : td.sinkRate < 2.6 ? 'firm' :
               td.sinkRate < 4.2 ? 'heavy' : 'arrival by gravity'
    });

    var centrePts = R.clamp(td.centreline * 1.15, 0, 24);
    score -= centrePts;
    lines.push({
      label: 'Centreline',
      value: td.centreline.toFixed(0) + ' m off',
      verdict: td.centreline < 4 ? 'painted on' : td.centreline < 10 ? 'close' :
               td.centreline < 19 ? 'on the strip' : 'in the parish'
    });

    var headDeg = Math.abs(R.deg(td.headingErr));
    var headPts = R.clamp((headDeg - 3) * 0.9, 0, 18);
    score -= headPts;
    lines.push({
      label: 'Heading alignment',
      value: headDeg.toFixed(0) + '° off strip',
      verdict: headDeg < 5 ? 'true' : headDeg < 14 ? 'crabbed in' : 'sideways, somehow'
    });

    var speedPts = td.speed > 52 ? R.clamp((td.speed - 52) * 0.8, 0, 16) : 0;
    score -= speedPts;
    lines.push({
      label: 'Touchdown speed',
      value: Math.round(td.speed * 1.944) + ' kt',
      verdict: td.speed < 40 ? 'gentle' : td.speed < 52 ? 'brisk' : 'still flying, technically'
    });

    // The darkness bonus: landing blind is the whole point of the game.
    var darkBonus = Math.round((100 - td.cockpit) * 0.22);
    score += darkBonus;
    lines.push({
      label: 'Cockpit light left',
      value: Math.round(td.cockpit) + '%',
      verdict: td.cockpit > 70 ? 'barely owed anything' :
               td.cockpit > 35 ? 'properly in debt' :
               td.cockpit > 12 ? 'flew darker' : 'landed by memory'
    });

    if (td.crosswind >= 6) {
      var windBonus = Math.round(td.crosswind * 0.8);
      score += windBonus;
      lines.push({
        label: 'Crosswind',
        value: td.crosswind.toFixed(0) + ' m/s',
        verdict: 'pushed back'
      });
    }

    score = Math.round(R.clamp(score, 0, 130));
    var letter = score >= 108 ? 'S' : score >= 92 ? 'A' : score >= 76 ? 'B' :
                 score >= 58 ? 'C' : score >= 40 ? 'D' : 'E';
    var title = {
      S: 'SILK ARRIVAL', A: 'CLEAN ACCOUNT', B: 'SETTLED',
      C: 'PAID IN FULL, ROUGHLY', D: 'THE STRIP FORGIVES YOU', E: 'WALKED AWAY'
    }[letter];

    return { score: score, letter: letter, title: title, lines: lines, darkBonus: darkBonus };
  }

  root.BD = root.BD || {};
  root.BD.grader = { grade: grade };
})(typeof window !== 'undefined' ? window : globalThis);
