/* Evolution since February 2026: one median line per candidate.
   A vertical rule follows the pointer and lists the day's values; the curve closest to the
   pointer (or the label under it) is highlighted with its 95% credible interval, the others turn grey. */

function drawEvolution(fig, data){
  var W = fig.clientWidth, narrow = W < 520,
      H = narrow ? 380 : Math.round(Math.max(380, Math.min(480, W * .62))),
      m = { top: 12, right: narrow ? 124 : 148, bottom: 40, left: 30 },
      cands = data.candidates,
      start = d3.min(cands, function(c){ return c.points[0].date; }),
      /* the axis runs a little past the last poll: the series is not over */
      end = d3.timeDay.offset(data.lastPoll, Math.round(Math.max(10, d3.timeDay.count(start, data.lastPoll) * .05))),
      x = d3.scaleTime().domain([start, end]).range([m.left, W - m.right]),
      ymax = Math.ceil(d3.max(cands, function(c){ return d3.max(c.points, function(p){ return p.median; }); }) / 5) * 5,
      y = d3.scaleLinear().domain([0, ymax]).range([H - m.bottom, m.top]),
      GREY = '#D3CFC6';

  var svg = d3.select(fig).selectAll('svg').data([0]).join('svg');
  svg.selectAll('*').remove();
  svg.attr('width', W).attr('height', H).attr('viewBox', [0, 0, W, H]);
  svg.append('clipPath').attr('id', 'evo-clip').append('rect')
    .attr('x', m.left).attr('y', m.top).attr('width', W - m.left - m.right).attr('height', H - m.top - m.bottom);

  /* horizontal grid, every 5 points */
  var yt = d3.range(0, ymax + .001, 5);
  svg.append('g').attr('class', 'grid').selectAll('line').data(yt).join('line')
    .attr('class', function(d){ return d === 0 ? 'zero' : null; })
    .attr('x1', m.left).attr('x2', W - m.right).attr('y1', y).attr('y2', y);
  svg.append('g').attr('class', 'axis').selectAll('text').data(yt).join('text')
    .attr('x', m.left - 8).attr('y', y).attr('dy', '.35em').attr('text-anchor', 'end')
    .text(function(d, i){ return i === yt.length - 1 ? PE.pct(d).replace(/[.,]0/, '') : d; });

  /* months, with the year on the first month and on January */
  var months = d3.timeMonth.range(d3.timeMonth.ceil(start), end, narrow ? 2 : 1),
      mfmt = PE.fmt('%b'), yfmt = PE.fmt('%Y');
  var mt = svg.append('g').attr('class', 'axis').selectAll('text').data(months).join('text')
    .attr('x', x).attr('y', H - m.bottom + 18).attr('text-anchor', 'middle');
  mt.append('tspan').text(function(d){ return mfmt(d).replace(/\.$/, ''); });
  mt.filter(function(d, i){ return i === 0 || d.getMonth() === 0; }).append('tspan')
    .attr('x', x).attr('dy', '1.2em').text(yfmt);
  svg.append('g').attr('class', 'grid').selectAll('line').data(months).join('line')
    .attr('x1', x).attr('x2', x).attr('y1', H - m.bottom).attr('y2', H - m.bottom + 4);

  /* last poll: dashed vertical line */
  svg.append('line').attr('class', 'last-poll')
    .attr('x1', x(data.lastPoll)).attr('x2', x(data.lastPoll)).attr('y1', m.top).attr('y2', H - m.bottom);

  /* lines (leaders drawn last, on top) and their hidden 95% bands */
  var line = d3.line().x(function(p){ return x(p.date); }).y(function(p){ return y(p.median); }),
      area = d3.area().x(function(p){ return x(p.date); }).y0(function(p){ return y(p.lo95); }).y1(function(p){ return y(p.hi95); });
  var series = svg.append('g').attr('clip-path', 'url(#evo-clip)')
    .selectAll('g.series').data(cands.slice().reverse()).join('g').attr('class', 'series');
  series.append('path').attr('class', 'band').attr('d', function(c){ return area(c.points); })
    .attr('fill', function(c){ return c.color; }).attr('opacity', 0);
  series.append('path').attr('class', 'line').attr('d', function(c){ return line(c.points); })
    .attr('fill', 'none').attr('stroke', function(c){ return c.color; })
    .attr('stroke-width', narrow ? 1.6 : 1.9).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');

  /* end labels, spread vertically so that they do not overlap */
  var gap = narrow ? 14 : 15.5,
      labels = cands.map(function(c){ return { c: c, y: y(c.last.median) }; }).sort(function(a, b){ return a.y - b.y; });
  for (var it = 0; it < 200; it++){
    var moved = false;
    for (var i = 1; i < labels.length; i++){
      var d = labels[i].y - labels[i - 1].y;
      if (d < gap){ var s = (gap - d) / 2; labels[i - 1].y -= s; labels[i].y += s; moved = true; }
    }
    labels.forEach(function(l){ l.y = Math.min(H - m.bottom, Math.max(m.top, l.y)); });
    if (!moved) break;
  }
  var lab = svg.append('g').selectAll('text.end-label').data(labels).join('text').attr('class', 'end-label')
    .attr('x', W - m.right + 8).attr('y', function(l){ return l.y; }).attr('dy', '.35em');
  lab.append('tspan').attr('fill', function(l){ return l.c.text; }).attr('font-weight', 500).text(function(l){ return l.c.short; });
  lab.append('tspan').attr('class', 'v').text(function(l){ return ' ' + PE.pct(l.c.last.median); });

  /* hover layer */
  var rule = svg.append('line').attr('class', 'rule').attr('y1', m.top).attr('y2', H - m.bottom).attr('opacity', 0),
      dots = svg.append('g'),
      overlay = svg.append('rect').attr('x', m.left).attr('y', 0).attr('width', W - m.left - m.right)
        .attr('height', H - m.bottom).attr('fill', 'transparent'),
      tip = PE.tooltip(fig), keyOf = d3.timeFormat('%Y-%m-%d');

  function emphasize(hl){
    series.select('path.line').attr('stroke', function(c){ return !hl || c === hl ? c.color : GREY; });
    series.select('path.band').attr('opacity', function(c){ return c === hl ? .16 : 0; });
    if (hl) series.filter(function(c){ return c === hl; }).raise();
    lab.classed('dim', function(l){ return hl && l.c !== hl; });
  }
  function clear(){
    emphasize(null); rule.attr('opacity', 0); dots.selectAll('*').remove(); tip.hide();
    series.sort(function(a, b){ return cands.indexOf(b) - cands.indexOf(a); });
  }
  function move(e){
    var p = d3.pointer(e, svg.node()),
        date = d3.timeDay.round(x.invert(p[0]));
    if (date < start) date = start;
    if (date > data.lastPoll) date = data.lastPoll;
    var key = keyOf(date), xd = x(date),
        today = cands.map(function(c){ return { c: c, p: c.byKey.get(key) }; })
          .filter(function(o){ return o.p; }).sort(function(a, b){ return b.p.median - a.p.median; }),
        near = d3.least(today, function(o){ return Math.abs(y(o.p.median) - p[1]); }),
        hl = near && Math.abs(y(near.p.median) - p[1]) < 24 ? near.c : null;
    emphasize(hl);
    rule.attr('x1', xd).attr('x2', xd).attr('opacity', 1);
    dots.selectAll('circle').data(today).join('circle')
      .attr('cx', xd).attr('cy', function(o){ return y(o.p.median); }).attr('r', function(o){ return o.c === hl ? 4 : 2.6; })
      .attr('fill', function(o){ return !hl || o.c === hl ? o.c.color : GREY; })
      .attr('stroke', '#FCFBF7').attr('stroke-width', 1);
    var rows = today.map(function(o){
      var r = '<tr' + (o.c === hl ? ' class="hl"' : '') + '><td><span class="dot" style="background:' + o.c.color + '"></span>' +
        o.c.short + '</td><td class="n">' + PE.pct(o.p.median) + '</td></tr>';
      if (o.c === hl) r += '<tr class="sub"><td>' + PE.t('Intervalle à 95\u202f%', '95% interval') + '</td><td class="n">' +
        PE.range(o.p.lo95, o.p.hi95) + '</td></tr>';
      return r;
    }).join('');
    tip.show('<div class="hd">' + PE.longDate(date) + '</div><table>' + rows + '</table>', xd, m.top,
             xd > (m.left + W - m.right) / 2 ? 'left' : 'right');
  }
  overlay.on('pointermove pointerdown', move);
  overlay.on('pointerleave', function(e){ if (e.pointerType !== 'touch') clear(); });
  lab.on('pointerenter pointerdown', function(e, l){ emphasize(l.c); })
     .on('pointerleave', function(e){ if (e.pointerType !== 'touch') clear(); })
     .style('cursor', 'default');
  if (!fig._outside){ fig._outside = true; PE.onOutsideTap(fig, function(){ fig._clear && fig._clear(); }); }
  fig._clear = clear;
}
