/* Page "Présidentielle 2027": language switch, data loading, shared helpers (PE).
   The charts (chart-latest.js, chart-evolution.js) are drawn once the data are in. */

var PE = (function(){
  /* Estimates exported by poll_aggregator_2027.R at each update (local copy when previewing) */
  var DATA_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? 'estimates.local.json'
    : 'https://raw.githubusercontent.com/flavienganter/polls-2027-election/main/web/estimates.json';

  var frLocale = d3.timeFormatLocale({
    dateTime: '%A %e %B %Y à %X', date: '%d/%m/%Y', time: '%H:%M:%S', periods: ['AM', 'PM'],
    days: ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'],
    shortDays: ['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'],
    months: ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],
    shortMonths: ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.']
  });
  var enLocale = d3.timeFormatLocale({
    dateTime: '%a %b %e %X %Y', date: '%m/%d/%Y', time: '%H:%M:%S', periods: ['AM', 'PM'],
    days: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
    shortDays: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
    months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    shortMonths: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  });
  var parseDate = d3.timeParse('%Y-%m-%d');

  function lang(){ return document.documentElement.lang === 'en' ? 'en' : 'fr'; }
  function t(fr, en){ return lang() === 'en' ? en : fr; }
  /* 31.2 -> "31,2" (fr) / "31.2" (en) */
  function num(v){ var s = v.toFixed(1); return lang() === 'en' ? s : s.replace('.', ','); }
  /* 31.2 -> "31,2 %" (fr, narrow no-break space) / "31.2%" (en) */
  function pct(v){ return num(v) + (lang() === 'en' ? '%' : '\u202f%'); }
  function range(lo, hi){ return num(lo) + '–' + num(hi); }
  function fmt(spec){ return (lang() === 'en' ? enLocale : frLocale).format(spec); }
  function longDate(d){ return lang() === 'en' ? fmt('%B %-d, %Y')(d) : fmt('%-d %B %Y')(d).replace(/^1 /, '1er '); }

  /* Darker version of a party colour, legible as text (same rule as text_color() in the R script) */
  function textColor(col){
    var c = d3.rgb(col), l = (.2126 * c.r + .7152 * c.g + .0722 * c.b) / 255,
        k = l > .45 ? .62 : (l > .3 ? .85 : 1);
    return d3.rgb(c.r * k, c.g * k, c.b * k).formatHex();
  }
  /* Mix a colour with the paper colour (p = share of the original colour) */
  function tint(col, p){ return d3.interpolateRgb('#FCFBF7', col)(p); }

  /* Tooltip inside a figure, kept within the figure's width. It sits right of x (or left of x
     with side 'left'); xLeft, if given, is where it ends when there is no room on the right,
     so that it never covers the marks between xLeft and x */
  function tooltip(fig){
    var tip = d3.select(fig).selectAll('div.tip').data([0]).join('div').attr('class', 'tip');
    return {
      show: function(html, x, y, side, xLeft){
        tip.html(html).classed('on', true);
        var node = tip.node(), w = node.offsetWidth, W = fig.clientWidth,
            left = side === 'left' ? x - w - 14 : x + 14;
        if (left + w > W) left = (xLeft == null ? x : xLeft) - w - 14;
        if (left < 0) left = Math.min(Math.max(0, x - w / 2), W - w);
        tip.style('left', left + 'px').style('top', Math.max(0, y) + 'px');
      },
      hide: function(){ tip.classed('on', false); }
    };
  }

  /* Touch: a tap highlights, a tap outside the figure clears (pointerleave fires on lift);
     scrolling clears too, so that no tooltip is left behind */
  function onOutsideTap(fig, clear){
    document.addEventListener('pointerdown', function(e){ if (!fig.contains(e.target)) clear(); });
    window.addEventListener('scroll', clear, { passive: true });
  }

  function prepare(data){
    data.candidates.forEach(function(c){
      c.text = textColor(c.color);
      var s = c.series;
      c.points = s.date.map(function(d, i){
        return { date: parseDate(d), key: d, median: s.median[i], lo50: s.lo50[i], hi50: s.hi50[i],
                 lo80: s.lo80[i], hi80: s.hi80[i], lo90: s.lo90[i], hi90: s.hi90[i], lo95: s.lo95[i], hi95: s.hi95[i] };
      });
      c.byKey = new Map(c.points.map(function(p){ return [p.key, p]; }));
      c.last = c.points[c.points.length - 1];
    });
    data.lastPoll = parseDate(data.meta.last_poll);
    data.updated = parseDate(data.meta.updated);
    data.checked = parseDate(data.meta.checked || data.meta.updated);
    return data;
  }

  function fillMeta(data){
    d3.selectAll('[data-meta="last-poll"]').text(t('Dernier sondage : ', 'Last poll: ') + longDate(data.lastPoll));
    d3.select('#scenario-note').text(data.meta.scenario[lang()]);
    var houses = data.meta.houses, list = houses.slice(0, -1).join(', ') + t(' et ', ' and ') + houses[houses.length - 1];
    d3.select('#source-note').text(
      t('Source : enquêtes ', 'Source: polls by ') + list + '. ' +
      t('Dernière estimation du modèle : ', 'Model last estimated: ') + longDate(data.updated) + '. ' +
      t('Dernière vérification des sondages publiés : ', 'Last check for new polls: ') + longDate(data.checked) + '.');
  }

  var data = null;
  function render(){
    if (!data) return;
    fillMeta(data);
    drawLatest(document.getElementById('chart-latest'), data);
    drawEvolution(document.getElementById('chart-evolution'), data);
  }

  function setLanguage(l){
    document.documentElement.lang = l;
    try { localStorage.setItem('lang', l); } catch(e){}
    window.dispatchEvent(new Event('langchange'));
  }

  function boot(){
    document.querySelectorAll('.lang [data-l]').forEach(function(b){
      b.addEventListener('click', function(){ setLanguage(b.getAttribute('data-l')); });
    });
    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(json){
        data = prepare(json);
        render();
        var timer;
        window.addEventListener('resize', function(){ clearTimeout(timer); timer = setTimeout(render, 120); });
        window.addEventListener('langchange', render);
      })
      .catch(function(){
        d3.select('#data-status').attr('hidden', null).html(
          '<span class="fr">Les estimations n’ont pas pu être chargées. Réessayez plus tard, ou consultez les graphiques sur ' +
          '<a href="https://github.com/flavienganter/polls-2027-election">GitHub</a>.</span>' +
          '<span class="en">The estimates could not be loaded. Try again later, or see the charts on ' +
          '<a href="https://github.com/flavienganter/polls-2027-election">GitHub</a>.</span>');
        d3.selectAll('.chart-block:not(.method)').style('display', 'none');
      });
  }
  document.addEventListener('DOMContentLoaded', boot);

  return { lang: lang, t: t, num: num, pct: pct, range: range, fmt: fmt, longDate: longDate,
           tint: tint, tooltip: tooltip, onOutsideTap: onOutsideTap };
})();
