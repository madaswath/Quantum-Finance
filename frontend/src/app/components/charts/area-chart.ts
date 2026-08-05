/* eslint-disable @typescript-eslint/no-explicit-any */
import {Component, ElementRef, Input, OnChanges, ViewChild, HostListener} from '@angular/core';
import * as d3 from 'd3';

export interface AreaChartPoint {
  label: string;
  income: number;
  expense: number;
}

@Component({
  selector: 'app-area-chart',
  standalone: true,
  template: `<div class="relative w-full h-48" #container></div>`,
})
export class AreaChartComponent implements OnChanges {
  @ViewChild('container', { static: true }) container!: ElementRef;
  @Input() data: AreaChartPoint[] = [];

  ngOnChanges() {
    this.render();
  }

  @HostListener('window:resize')
  onResize() {
    this.render();
  }

  private render() {
    const el = this.container.nativeElement;
    d3.select(el).selectAll('*').remove();
    if (!this.data?.length) return;

    const width = el.clientWidth || 320;
    const height = el.clientHeight || 192;
    const margin = { top: 12, right: 12, bottom: 28, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(el).append('svg').attr('width', width).attr('height', height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint<string>().domain(this.data.map(d => d.label)).range([0, innerW]).padding(0.5);
    const yMax = d3.max(this.data, d => Math.max(d.income, d.expense)) || 1;
    const y = d3.scaleLinear().domain([0, yMax * 1.1]).range([innerH, 0]);

    const drawArea = (key: 'income' | 'expense', color: string, opacity: number) => {
      const area = d3.area<AreaChartPoint>()
        .x(d => x(d.label)!)
        .y0(innerH)
        .y1(d => y(d[key]))
        .curve(d3.curveMonotoneX);
      g.append('path').datum(this.data).attr('fill', color).attr('opacity', opacity).attr('d', area);
      const line = d3.line<AreaChartPoint>()
        .x(d => x(d.label)!)
        .y(d => y(d[key]))
        .curve(d3.curveMonotoneX);
      g.append('path').datum(this.data).attr('fill', 'none').attr('stroke', color)
        .attr('stroke-width', 2).attr('d', line);
    };

    drawArea('income', '#10b981', 0.25);
    drawArea('expense', '#f43f5e', 0.2);

    g.selectAll('.x-label')
      .data(this.data)
      .enter()
      .append('text')
      .attr('x', d => x(d.label)!)
      .attr('y', innerH + 18)
      .attr('text-anchor', 'middle')
      .attr('fill', 'rgba(148,163,184,0.8)')
      .attr('font-size', '10px')
      .text(d => d.label);
  }
}
