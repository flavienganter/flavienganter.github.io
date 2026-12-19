/* Current estimate: one row per candidate, median and 50/80/90/95% credible intervals.
   Hovering (or tapping) a row fades the others and shows the values. */

var LEVELS = [ { k: 95, p: .22 }, { k: 90, p: .40 }, { k: 80, p: .60 }, { k: 50, p: .85 } ];

function drawLatest(fig, data){
  var W = fig.clientWidth, narrow = W < 520,
      nameW = narrow ? 100 : 124, valueW = narrow ? 52 : 60,
      rowH = narrow ? 28 : 31, bandH = narrow ? 10 : 12,
      cands = data.candidates, rowsH = cands.length * rowH,
      x0 = nameW, x1 = W - valueW,
      xmax = Math.max(10, Math.ceil(d3.max(cands, function(c){ return c.last.hi95; }) / 5) * 5),
      x = d3.scaleLinear().domain([0, xmax]).range([x0, x1]),
      step = narrow ? 10 : 5, ticks = d3.range(0, xmax + .001, step),
      keyY = rowsH + 46, H = keyY + 34;

  var svg = d3.select(fig).selectAll('svg').data([0]).join('svg');
  svg.selectAll('*').remove();
  svg.attr('width', W).attr('height', H).attr('viewBox', [0, 0, W, H]);

  /* vertical grid and its labels */
  var grid = svg.append('g').attr('class', 'grid');
  grid.selectAll('line').data(ticks).join('line')
    .attr('class', function(d){ return d === 0 ? 'zero' : null; })
    .attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', rowsH + 4);
  svg.append('g').attr('class', 'axis').selectAll('text').data(ticks).join('text')
    .attr('x', x).attr('y', rowsH + 20).attr('text-anchor', 'middle')
    .text(function(d, i){ return i === ticks.length - 1 ? PE.pct(d).replace(/[.,]0/, '') : d; });

  /* rows */
  var rows = svg.append('g').selectAll('g.row').data(cands).join('g')
    .attr('class', 'row').attr('transform', function(d, i){ return 'translate(0,' + (i * rowH) + ')'; });
  LEVELS.forEach(function(L){
    rows.append('rect')
      .attr('x', function(d){ return x(d.last['lo' + L.k]); })
      .attr('width', function(d){ return Math.max(1, x(d.last['hi' + L.k]) - x(d.last['lo' + L.k])); })
      .attr('y', (rowH - bandH) / 2).attr('height', bandH)
      .attr('fill', function(d){ return PE.tint(d.color, L.p); });
  });
  rows.append('circle').attr('cx', function(d){ return x(d.last.median); }).attr('cy', rowH / 2)
    .attr('r', narrow ? 4 : 4.5).attr('fill', function(d){ return d.color; })
    .attr('stroke', '#FCFBF7').attr('stroke-width', 1.5);
  rows.append('text').attr('class', 'name').attr('x', nameW - 12).attr('y', rowH / 2).attr('dy', '.35em')
    .attr('text-anchor', 'end').text(function(d){ return narrow ? d.short : d.name; });
  rows.append('text').attr('class', 'value').attr('x', W).attr('y', rowH / 2).attr('dy', '.35em')
    .attr('text-anchor', 'end').attr('fill', function(d){ return d.text; })
    .text(function(d){ return PE.pct(d.last.median); });
  /* hit area: the whole row */
  rows.append('rect').attr('width', W).attr('height', rowH).attr('fill', 'transparent');

  /* key: the four intervals, below the axis, right-aligned on the plotting area */
  var sw = narrow ? 26 : 32, gap = 3,
      key = svg.append('g').attr('class', 'key')
        .attr('transform', 'translate(' + (x1 - LEVELS.length * (sw + gap) + gap) + ',' + keyY + ')');
  LEVELS.forEach(function(L, i){
    key.append('rect').attr('x', i * (sw + gap)).attr('width', sw).attr('height', 8)
      .attr('fill', PE.tint('#1A1A1A', L.p * .8));
    key.append('text').attr('x', i * (sw + gap) + sw / 2).attr('y', 22).attr('text-anchor', 'middle')
      .text(PE.lang() === 'en' ? L.k + '%' : L.k + '\u202f%');
  });
  key.append('text').attr('x', -10).attr('y', 8).attr('text-anchor', 'end')
    .text(PE.t('Intervalles de crédibilité', 'Credible intervals'));

  /* interaction */
  var tip = PE.tooltip(fig);
  function html(d){
    return '<div class="hd"><span class="dot" style="background:' + d.color + '"></span>' + d.name + '</div>' +
      '<table><tr class="hl"><td>' + PE.t('Médiane', 'Median') + '</td><td class="n">' + PE.pct(d.last.median) + '</td></tr>' +
      '<tr class="sub"><td>' + PE.t('Intervalle à 95\u202f%', '95% interval') + '</td><td class="n">' +
      PE.range(d.last.lo95, d.last.hi95) + '</td></tr></table>';
  }
  function highlight(e, d){
    var i = cands.indexOf(d);
    rows.classed('dim', function(o){ return o !== d; });
    /* right of the 95% interval, or left of it when there is no room: never on the point */
    tip.show(html(d), x(d.last.hi95), i * rowH - 4, 'right', x(d.last.lo95));
  }
  function clear(){ rows.classed('dim', false); tip.hide(); }
  rows.on('pointerenter pointerdown', highlight);
  svg.on('pointerleave', function(e){ if (e.pointerType !== 'touch') clear(); });
  if (!fig._outside){ fig._outside = true; PE.onOutsideTap(fig, function(){ fig._clear && fig._clear(); }); }
  fig._clear = clear;
}
