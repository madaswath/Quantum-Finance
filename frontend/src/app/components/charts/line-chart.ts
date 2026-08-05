/* eslint-disable @typescript-eslint/no-explicit-any */
import {Component, ElementRef, Input, OnChanges, ViewChild, HostListener} from '@angular/core';
import * as d3 from 'd3';

export interface LineChartPoint {
  label: string;
  value: number;
}

@Component({
  selector: 'app-line-chart',
  standalone: true,
  template: `<div class="relative w-full h-48" #container></div>`,
})
export class LineChartComponent implements OnChanges {
  @ViewChild('container', { static: true }) container!: ElementRef;
  @Input() data: LineChartPoint[] = [];
  @Input() color = '#22d3ee';

  private svg: any;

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

    this.svg = d3.select(el).append('svg').attr('width', width).attr('height', height);
    const g = this.svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint<string>().domain(this.data.map(d => d.label)).range([0, innerW]).padding(0.5);
    const yMax = d3.max(this.data, d => d.value) || 1;
    const yMin = Math.min(0, d3.min(this.data, d => d.value) || 0);
    const y = d3.scaleLinear().domain([yMin, yMax * 1.08]).range([innerH, 0]);

    const gradient = this.svg.append('defs').append('linearGradient')
      .attr('id', 'lineGrad').attr('x1', '0%').attr('y1', '0%').attr('x2', '0%').attr('y2', '100%');
    gradient.append('stop').attr('offset', '0%').attr('stop-color', this.color).attr('stop-opacity', 0.35);
    gradient.append('stop').attr('offset', '100%').attr('stop-color', this.color).attr('stop-opacity', 0);

    const area = d3.area<LineChartPoint>()
      .x(d => x(d.label)!)
      .y0(innerH)
      .y1(d => y(d.value))
      .curve(d3.curveMonotoneX);

    const line = d3.line<LineChartPoint>()
      .x(d => x(d.label)!)
      .y(d => y(d.value))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(this.data).attr('fill', 'url(#lineGrad)').attr('d', area);
    g.append('path').datum(this.data).attr('fill', 'none').attr('stroke', this.color)
      .attr('stroke-width', 2.5).attr('d', line);

    g.selectAll('.dot')
      .data(this.data)
      .enter()
      .append('circle')
      .attr('cx', (d: LineChartPoint) => x(d.label)!)
      .attr('cy', (d: LineChartPoint) => y(d.value))
      .attr('r', 4)
      .attr('fill', this.color)
      .attr('stroke', '#020617')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .append('title')
      .text((d: LineChartPoint) => `${d.label}: ₹${d.value.toLocaleString('en-IN')}`);

    g.selectAll('.x-label')
      .data(this.data)
      .enter()
      .append('text')
      .attr('x', (d: LineChartPoint) => x(d.label)!)
      .attr('y', innerH + 18)
      .attr('text-anchor', 'middle')
      .attr('fill', 'rgba(148,163,184,0.8)')
      .attr('font-size', '10px')
      .text((d: LineChartPoint) => d.label);
  }
}
