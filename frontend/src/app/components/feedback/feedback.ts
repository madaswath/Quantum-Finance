import {Component, OnInit, inject, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {AuthService} from '../../services/auth.service';

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: string;
  created_at: string;
}

@Component({
  selector: 'app-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 animate-fade-in font-sans">
      <!-- Title -->
      <div>
        <h2 class="text-2xl font-bold font-display text-white">Feedback & Support Desk</h2>
        <p class="text-xs text-slate-400">Submit feature requests, report bugs, and view status of active support tickets</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Ticket Submission Form -->
        <div class="lg:col-span-1 glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
          <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2">Submit New Request</h3>

          @if (errorMessage()) {
            <div class="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-400">
              {{ errorMessage() }}
            </div>
          }

          <div class="space-y-4 text-xs">
            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category</label>
              <select [(ngModel)]="category" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                <option value="General Inquiry">General Inquiry</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Feature Request">Feature Request</option>
                <option value="Account/Billing">Account/Billing</option>
              </select>
            </div>

            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Subject Summary</label>
              <input type="text" [(ngModel)]="subject" placeholder="e.g. Transaction sync latency" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
            </div>

            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Detailed Description</label>
              <textarea rows="4" [(ngModel)]="message" placeholder="Please describe your query or report details..." class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10 resize-none"></textarea>
            </div>

            <!-- System Info Toggle -->
            <div class="flex items-center justify-between p-3 bg-white/[0.02] border border-white/5 rounded-xl text-slate-300">
              <div class="flex flex-col gap-0.5">
                <span class="font-bold">Attach System Info</span>
                <span class="text-[9px] text-slate-500 font-mono">App version, browser, device type, screen size</span>
              </div>
              <input type="checkbox" [(ngModel)]="includeSystemInfo" class="rounded border-white/10 bg-slate-900 text-cyan-400 focus:ring-0 cursor-pointer scale-110" />
            </div>

            <button (click)="onSubmit()" [disabled]="isSubmitting()" class="w-full py-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer font-mono shadow-md shadow-cyan-400/10 disabled:opacity-50">
              {{ isSubmitting() ? 'Raising Ticket...' : 'Submit Support Request' }}
            </button>
          </div>
        </div>

        <!-- Support Tickets List -->
        <div class="lg:col-span-2 glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] flex flex-col min-h-[300px]">
          <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2 mb-4">Your Support Tickets</h3>

          @if (isLoading()) {
            <div class="flex-1 flex flex-col items-center justify-center text-xs text-slate-400 font-mono">
              <span class="animate-spin border-2 border-cyan-400 border-t-transparent rounded-full h-5 w-5 mb-2"></span>
              Loading tickets...
            </div>
          } @else if (tickets().length === 0) {
            <div class="flex-1 flex flex-col items-center justify-center text-center p-8">
              <mat-icon class="scale-125 text-slate-500 mb-2">inbox</mat-icon>
              <h4 class="text-xs font-bold text-slate-300">No raised tickets yet</h4>
              <p class="text-[10px] text-slate-500 mt-0.5">Your submitted feedback and support requests will be visible here.</p>
            </div>
          } @else {
            <div class="overflow-x-auto w-full">
              <table class="w-full text-xs font-sans text-slate-300 border-collapse">
                <thead>
                  <tr class="border-b border-white/5 text-[10px] text-slate-500 uppercase tracking-wider text-left">
                    <th class="py-2.5 px-2">Ticket ID</th>
                    <th class="py-2.5 px-2">Category</th>
                    <th class="py-2.5 px-2">Subject</th>
                    <th class="py-2.5 px-2">Created At</th>
                    <th class="py-2.5 px-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of tickets(); track t.id) {
                    <tr class="border-b border-white/5 hover:bg-white/[0.01] transition-colors">
                      <td class="py-3 px-2 font-mono text-[10px] text-slate-400">{{ t.id.substring(0, 8) }}...</td>
                      <td class="py-3 px-2">
                        <span class="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-[10px]">
                          {{ t.category }}
                        </span>
                      </td>
                      <td class="py-3 px-2 max-w-[180px] truncate" [title]="t.subject">{{ t.subject }}</td>
                      <td class="py-3 px-2 text-slate-400 text-[10px] font-mono">{{ t.created_at | date:'short' }}</td>
                      <td class="py-3 px-2 text-right">
                        <span [class]="'px-2 py-0.5 rounded text-[10px] font-bold font-mono border ' + 
                          (t.status === 'open' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400')">
                          {{ t.status | uppercase }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class FeedbackComponent implements OnInit {
  authService = inject(AuthService);

  category = 'General Inquiry';
  subject = '';
  message = '';
  includeSystemInfo = true;
  tickets = signal<SupportTicket[]>([]);

  isLoading = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  errorMessage = signal<string>('');
  selectedScreenshotName = signal<string>('');

  onScreenshotSelected(event: any) {
    const file = event.target.files?.[0];
    if (file) {
      this.selectedScreenshotName.set(file.name);
    }
  }

  ngOnInit() {
    this.loadTickets();
  }

  async loadTickets() {
    const token = this.authService.token();
    if (!token) return;
    this.isLoading.set(true);
    try {
      const res = await fetch(this.authService.getApiUrl('/api/feedback/tickets'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        this.tickets.set(list);
      }
    } catch (e) {
      console.error('Failed to load tickets', e);
    } finally {
      this.isLoading.set(false);
    }
  }

  async onSubmit() {
    if (!this.subject.trim() || !this.message.trim()) {
      this.errorMessage.set('Please fill in all subject and description fields.');
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set('');
    let finalMessage = this.message;
    if (this.includeSystemInfo) {
      const browser = navigator.userAgent;
      const platform = navigator.platform;
      const screenSize = `${window.screen.width}x${window.screen.height}`;
      finalMessage += `\n\n--- System Diagnostics ---\nApp Version: 1.2.0-cyberpunk\nBrowser: ${browser}\nDevice: ${platform}\nScreen Size: ${screenSize}`;
    }
    const token = this.authService.token();
    try {
      const res = await fetch(this.authService.getApiUrl('/api/feedback'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          category: this.category,
          subject: this.subject,
          message: finalMessage
        })
      });
      if (res.ok) {
        this.subject = '';
        this.message = '';
        this.category = 'General Inquiry';
        alert('Support request ticket raised successfully!');
        await this.loadTickets();
      } else {
        const err = await res.json();
        this.errorMessage.set(err.detail || 'Failed to submit request.');
      }
    } catch (e: any) {
      this.errorMessage.set(e.message || 'Connection error.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
