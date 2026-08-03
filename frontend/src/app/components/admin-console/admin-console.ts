import {Component, OnInit, inject, signal, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {AuthService} from '../../services/auth.service';

export interface AdminMetrics {
  total_users: number;
  active_users: number;
  total_revenue: number;
  total_tickets: number;
  llm_tokens: number;
  llm_cost: number;
}

export interface AdminUser {
  id: string;
  email: string;
  is_active: boolean;
  is_admin: boolean;
  subscription_tier: string;
}

export interface AdminTicket {
  id: string;
  user_email: string;
  subject: string;
  category: string;
  message: string;
  status: string;
}

@Component({
  selector: 'app-admin-console',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 animate-fade-in font-sans">
      <!-- Header -->
      <div>
        <h2 class="text-2xl font-bold font-display text-white">Administrator Console</h2>
        <p class="text-xs text-slate-400">Maintain customer profiles, monitor subscriptions, update feedback tickets, and track AI operating costs</p>
      </div>

      <!-- Stats Summary -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4" *ngIf="metrics()">
        <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
          <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Customers</span>
          <h3 class="text-2xl font-bold text-white mt-1">{{ metrics()?.total_users }}</h3>
          <p class="text-[9px] text-emerald-400 mt-1">● {{ metrics()?.active_users }} active profiles</p>
        </div>
        
        <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
          <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Simulated Revenue</span>
          <h3 class="text-2xl font-bold text-emerald-400 mt-1">₹{{ metrics()?.total_revenue?.toLocaleString('en-IN') }}</h3>
          <p class="text-[9px] text-slate-500 mt-1">Based on Pro active subs</p>
        </div>

        <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
          <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Support Tickets</span>
          <h3 class="text-2xl font-bold text-white mt-1">{{ metrics()?.total_tickets }}</h3>
          <p class="text-[9px] text-amber-400 mt-1">Awaiting review/action</p>
        </div>

        <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
          <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">AI LLM Costs</span>
          <h3 class="text-2xl font-bold text-rose-400 mt-1">₹{{ (metrics()?.llm_cost || 0 * 83).toFixed(2) }}</h3>
          <p class="text-[9px] text-slate-500 mt-1">{{ metrics()?.llm_tokens?.toLocaleString() }} tokens consumed</p>
        </div>
      </div>

      <!-- Toggles & Navigation -->
      <div class="flex items-center gap-2 p-1 rounded-xl bg-white/5 w-fit">
        <button (click)="activeSubTab.set('users')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'users' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Users & Controls
        </button>
        <button (click)="activeSubTab.set('tickets')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'tickets' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Support Tickets
        </button>
        <button (click)="activeSubTab.set('ai')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'ai' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          AI & Groq Stats
        </button>
      </div>

      <!-- Content Area -->
      <div class="glass-card rounded-2xl border border-white/10 bg-[#121620] overflow-hidden">
        
        <!-- SUB-TAB 1: USERS -->
        <div *ngIf="activeSubTab() === 'users'" class="overflow-x-auto">
          <table class="w-full text-left text-xs font-sans">
            <thead>
              <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                <th class="p-4 pl-6">Email Address</th>
                <th class="p-4">Status</th>
                <th class="p-4">Subscription Tier</th>
                <th class="p-4">Privileges</th>
                <th class="p-4 text-right pr-6">Save Controls</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let u of users()" class="border-b border-white/5 hover:bg-white/[0.02]">
                <td class="p-4 pl-6 font-mono text-slate-300">{{ u.email }}</td>
                <td class="p-4">
                  <select [(ngModel)]="u.is_active" class="glass-input rounded-lg px-2.5 py-1 text-xs text-white bg-slate-900 border border-white/10">
                    <option [ngValue]="true">Active (Allowed)</option>
                    <option [ngValue]="false">Blocked (Suspended)</option>
                  </select>
                </td>
                <td class="p-4 font-mono">
                  <select [(ngModel)]="u.subscription_tier" class="glass-input rounded-lg px-2.5 py-1 text-xs text-white bg-slate-900 border border-white/10">
                    <option value="Free">Free Account</option>
                    <option value="Pro">Pro Subscription</option>
                  </select>
                </td>
                <td class="p-4 text-slate-400 font-mono">
                  <span *ngIf="u.is_admin" class="px-2 py-0.5 rounded bg-cyan-400/10 text-cyan-400 font-bold text-[9px]">ADMIN</span>
                  <span *ngIf="!u.is_admin" class="px-2 py-0.5 rounded bg-slate-400/10 text-slate-400 text-[9px]">CUSTOMER</span>
                </td>
                <td class="p-4 text-right pr-6">
                  <button (click)="saveUserControls(u)" class="px-3 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-lg text-[10px] font-mono cursor-pointer transition-colors">
                    Save Changes
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- SUB-TAB 2: TICKETS -->
        <div *ngIf="activeSubTab() === 'tickets'" class="overflow-x-auto">
          <table class="w-full text-left text-xs font-sans">
            <thead>
              <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                <th class="p-4 pl-6">Category & Email</th>
                <th class="p-4">Subject</th>
                <th class="p-4">Message</th>
                <th class="p-4">Status</th>
                <th class="p-4 text-right pr-6">Save</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of tickets()" class="border-b border-white/5 hover:bg-white/[0.02]">
                <td class="p-4 pl-6">
                  <div class="font-bold text-white font-mono uppercase text-[9px]">{{ t.category }}</div>
                  <div class="text-[10px] text-slate-400 mt-0.5 font-mono">{{ t.user_email }}</div>
                </td>
                <td class="p-4 text-slate-300 font-semibold max-w-[200px] truncate" [title]="t.subject">{{ t.subject }}</td>
                <td class="p-4 text-slate-400 max-w-[300px] truncate" [title]="t.message">{{ t.message }}</td>
                <td class="p-4">
                  <select [(ngModel)]="t.status" class="glass-input rounded-lg px-2.5 py-1 text-xs text-white bg-slate-900 border border-white/10">
                    <option value="open">Open</option>
                    <option value="in-progress">In-Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </td>
                <td class="p-4 text-right pr-6">
                  <button (click)="saveTicketStatus(t)" class="px-3 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-lg text-[10px] font-mono cursor-pointer transition-colors">
                    Update Status
                  </button>
                </td>
              </tr>
              <tr *ngIf="tickets().length === 0">
                <td colspan="5" class="p-8 text-center text-slate-500 font-mono">No support tickets or feedback submitted yet.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- SUB-TAB 3: AI STATS -->
        <div *ngIf="activeSubTab() === 'ai'" class="p-6 space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="glass-card p-5 border border-white/5 bg-slate-950/20 rounded-xl space-y-4">
              <h4 class="text-xs font-bold text-cyan-400 uppercase tracking-wider font-mono border-b border-white/5 pb-2">LLM Provider Metrics</h4>
              <div class="space-y-3.5 text-xs font-sans">
                <div class="flex justify-between">
                  <span class="text-slate-400">Total API Cost (USD)</span>
                  <span class="text-white font-mono font-bold">\${{ metrics()?.llm_cost?.toFixed(5) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Total API Cost (INR)</span>
                  <span class="text-rose-400 font-mono font-bold">₹{{ ((metrics()?.llm_cost || 0) * 83).toFixed(2) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Prompt Tokens Consumed</span>
                  <span class="text-white font-mono">{{ Math.round((metrics()?.llm_tokens || 0) * 0.7).toLocaleString() }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Completion Tokens Consumed</span>
                  <span class="text-white font-mono">{{ Math.round((metrics()?.llm_tokens || 0) * 0.3).toLocaleString() }}</span>
                </div>
              </div>
            </div>

            <div class="glass-card p-5 border border-white/5 bg-slate-950/20 rounded-xl space-y-4">
              <h4 class="text-xs font-bold text-amber-400 uppercase tracking-wider font-mono border-b border-white/5 pb-2">Groq Operating Rates</h4>
              <div class="space-y-3.5 text-xs font-sans">
                <div class="flex justify-between">
                  <span class="text-slate-400">Operating Margin</span>
                  <span class="text-emerald-400 font-bold">98.2%</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Simulated Server Cost</span>
                  <span class="text-white font-mono">₹42.00 / month</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Average Response Latency</span>
                  <span class="text-white font-mono">312ms</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
})
export class AdminConsoleComponent implements OnInit {
  authService = inject(AuthService);
  Math = Math;

  activeSubTab = signal<'users' | 'tickets' | 'ai'>('users');
  
  metrics = signal<AdminMetrics | null>(null);
  users = signal<AdminUser[]>([]);
  tickets = signal<AdminTicket[]>([]);

  ngOnInit() {
    this.loadAdminData();
  }

  getApiUrl(path: string): string {
    return this.authService.getApiUrl(path);
  }

  async loadAdminData() {
    const token = this.authService.token();
    if (!token) return;

    try {
      // 1. Fetch metrics
      const resM = await fetch(this.getApiUrl('/api/admin/metrics'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resM.ok) {
        this.metrics.set(await resM.json());
      }

      // 2. Fetch users
      const resU = await fetch(this.getApiUrl('/api/admin/users'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resU.ok) {
        this.users.set(await resU.json());
      }

      // 3. Fetch tickets
      const resT = await fetch(this.getApiUrl('/api/admin/tickets'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resT.ok) {
        this.tickets.set(await resT.json());
      }
    } catch (e) {
      console.error('Error fetching admin workspace data:', e);
    }
  }

  async saveUserControls(user: AdminUser) {
    const token = this.authService.token();
    if (!token) return;

    try {
      const res = await fetch(this.getApiUrl(`/api/admin/users/${user.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          is_active: user.is_active,
          subscription_tier: user.subscription_tier
        })
      });
      if (res.ok) {
        alert(`Controls for user ${user.email} saved successfully!`);
        this.loadAdminData();
      } else {
        alert('Failed to update user controls.');
      }
    } catch (e) {
      console.error(e);
    }
  }

  async saveTicketStatus(ticket: AdminTicket) {
    const token = this.authService.token();
    if (!token) return;

    try {
      const res = await fetch(this.getApiUrl(`/api/admin/tickets/${ticket.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: ticket.status
        })
      });
      if (res.ok) {
        alert('Ticket status updated successfully!');
        this.loadAdminData();
      } else {
        alert('Failed to update ticket status.');
      }
    } catch (e) {
      console.error(e);
    }
  }
}
