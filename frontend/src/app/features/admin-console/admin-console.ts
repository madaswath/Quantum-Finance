import {Component, OnInit, inject, signal, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {AdminApi} from '../../core/api/admin.api';
import {WealthService} from '../../services/wealth.service';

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

export interface ProviderStatus {
  connected: boolean;
  source: string;
  message: string;
}

export interface UserEconomicsRow {
  user_id: string;
  email: string;
  subscription_tier: string;
  ai_sessions: number;
  total_tokens: number;
  llm_cost_usd: number;
  llm_cost_inr: number;
  revenue_inr: number;
  storage_bytes: number;
  net_margin_inr: number;
}

export interface PlatformEconomics {
  usd_to_inr: number;
  total_revenue_inr: number;
  actual_revenue_inr: number;
  simulated_revenue_inr: number;
  total_llm_cost_usd: number;
  total_llm_cost_inr: number;
  total_tokens: number;
  total_ai_sessions: number;
  database_bytes: number;
  providers: {
    groq: ProviderStatus;
    gcp: ProviderStatus;
    supabase: ProviderStatus;
  };
  users: UserEconomicsRow[];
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
          <h3 class="text-2xl font-bold text-rose-400 mt-1">₹{{ ((metrics()?.llm_cost || 0) * 83).toFixed(2) }}</h3>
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
        <button (click)="activeSubTab.set('economics')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'economics' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Platform Economics
        </button>
        <button (click)="activeSubTab.set('operations')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'operations' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Workspace Operations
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

        <!-- SUB-TAB 3: PLATFORM ECONOMICS -->
        <div *ngIf="activeSubTab() === 'economics'" class="p-6 space-y-6">
          <div class="border-b border-white/10 pb-4">
            <h3 class="text-base font-bold text-white font-display">Platform Operating Economics</h3>
            <p class="text-xs text-slate-400 font-sans mt-0.5">Internal unit economics & operational metrics — single question: <i>Is PocketFi economically healthy to operate?</i></p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4" *ngIf="economics()">
            <div class="glass-card p-4 border border-white/5 bg-slate-950/20 rounded-xl">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Revenue (INR)</span>
              <h4 class="text-xl font-bold text-emerald-400 mt-1">₹{{ economics()?.actual_revenue_inr?.toLocaleString('en-IN') }}</h4>
              <p class="text-[9px] text-slate-500 mt-1">Simulated Pro Tier: ₹{{ economics()?.simulated_revenue_inr?.toLocaleString('en-IN') }}</p>
            </div>
            <div class="glass-card p-4 border border-white/5 bg-slate-950/20 rounded-xl">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">AI Cost (Internal Log)</span>
              <h4 class="text-xl font-bold text-rose-400 mt-1">₹{{ economics()?.total_llm_cost_inr?.toFixed(2) }}</h4>
              <p class="text-[9px] text-slate-500 mt-1">\${{ economics()?.total_llm_cost_usd?.toFixed(5) }} · {{ economics()?.total_tokens?.toLocaleString() }} tokens</p>
            </div>
            <div class="glass-card p-4 border border-white/5 bg-slate-950/20 rounded-xl">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">DB Storage Footprint</span>
              <h4 class="text-xl font-bold text-white mt-1">{{ formatBytes(economics()?.database_bytes || 0) }}</h4>
              <p class="text-[9px] text-slate-500 mt-1">{{ economics()?.total_ai_sessions }} AI sessions logged</p>
            </div>
          </div>

          <!-- Provider Connection Statuses -->
          <div class="space-y-2">
            <h4 class="text-xs font-bold text-slate-400 uppercase font-mono tracking-wider">Provider Measurement & Billing Integrations</h4>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4" *ngIf="economics()?.providers">
              <div *ngFor="let provider of providerCards()" class="glass-card p-4 border border-white/5 bg-slate-950/20 rounded-xl space-y-2">
                <div class="flex items-center justify-between">
                  <h4 class="text-xs font-bold text-cyan-400 uppercase tracking-wider font-mono">{{ provider.label }}</h4>
                  <span [class]="provider.connected ? 'text-emerald-400' : 'text-amber-400'" class="text-[9px] font-mono font-bold">
                    {{ provider.connected ? '● LIVE (INTERNAL)' : '○ PENDING BILLING' }}
                  </span>
                </div>
                <p class="text-[10px] text-slate-300 leading-relaxed">{{ provider.message }}</p>
                <p class="text-[9px] text-slate-500 font-mono">Source: {{ provider.source }}</p>
              </div>
            </div>
          </div>

          <div class="overflow-x-auto" *ngIf="economics()?.users?.length">
            <h4 class="text-xs font-bold text-slate-400 uppercase font-mono tracking-wider mb-3">Per-User Unit Economics</h4>
            <table class="w-full text-left text-xs font-sans">
              <thead>
                <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                  <th class="p-3 pl-4">User</th>
                  <th class="p-3">Tier</th>
                  <th class="p-3">Sessions</th>
                  <th class="p-3">Tokens</th>
                  <th class="p-3">LLM Cost</th>
                  <th class="p-3">Revenue</th>
                  <th class="p-3">DB Footprint</th>
                  <th class="p-3 pr-4 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let row of economics()?.users" class="border-b border-white/5 hover:bg-white/[0.02]">
                  <td class="p-3 pl-4 font-mono text-slate-300">{{ row.email }}</td>
                  <td class="p-3 font-mono">{{ row.subscription_tier }}</td>
                  <td class="p-3 font-mono">{{ row.ai_sessions }}</td>
                  <td class="p-3 font-mono">{{ row.total_tokens.toLocaleString() }}</td>
                  <td class="p-3 font-mono text-rose-400">₹{{ row.llm_cost_inr.toFixed(2) }}</td>
                  <td class="p-3 font-mono text-emerald-400">₹{{ row.revenue_inr.toFixed(2) }}</td>
                  <td class="p-3 font-mono text-slate-400">{{ formatBytes(row.storage_bytes) }}</td>
                  <td class="p-3 pr-4 text-right font-mono" [class.text-emerald-400]="row.net_margin_inr >= 0" [class.text-rose-400]="row.net_margin_inr < 0">
                    ₹{{ row.net_margin_inr.toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p *ngIf="!economics()" class="text-center text-slate-500 font-mono text-xs py-8">Loading platform economics…</p>
        </div>

        <!-- SUB-TAB 4: WORKSPACE OPERATIONS -->
        <div *ngIf="activeSubTab() === 'operations'" class="p-6 space-y-6">
          <div class="border border-rose-500/20 rounded-2xl bg-rose-500/5 p-5 space-y-4">
            <h4 class="text-sm font-bold text-rose-400 font-sans">Danger Zone — Ledger Reset</h4>
            <p class="text-xs text-slate-400">Destructive operations moved from Settings. Clears accounts, goals, and category budgets for the selected user profile.</p>

            <div class="flex flex-col sm:flex-row sm:items-end gap-4 pt-2">
              <div class="flex-1">
                <label class="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">Target User</label>
                <select [(ngModel)]="resetTargetUserId" class="glass-input w-full mt-1 rounded-lg px-3 py-2 text-xs text-white bg-slate-900 border border-white/10">
                  <option value="">My admin account</option>
                  <option *ngFor="let u of users()" [value]="u.id">{{ u.email }}</option>
                </select>
              </div>
              <div class="flex items-center gap-2">
                @if (!confirmReset()) {
                  <button (click)="confirmReset.set(true)" class="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg font-bold border border-rose-500/25 transition-all cursor-pointer text-xs">
                    Reset Ledger
                  </button>
                } @else {
                  <div class="flex items-center gap-2">
                    <span class="text-[10px] text-rose-400 font-bold font-mono">Confirm reset?</span>
                    <button (click)="resetLedger()" class="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-lg font-bold transition-all cursor-pointer border-none text-xs">
                      Yes, Reset
                    </button>
                    <button (click)="confirmReset.set(false)" class="px-3 py-2 bg-white/5 text-slate-400 rounded-lg hover:text-white transition-all cursor-pointer border-none text-xs">
                      Cancel
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
})
export class AdminConsoleComponent implements OnInit {
  private adminApi = inject(AdminApi);
  private wealthService = inject(WealthService);

  activeSubTab = signal<'users' | 'tickets' | 'economics' | 'operations'>('users');
  
  metrics = signal<AdminMetrics | null>(null);
  economics = signal<PlatformEconomics | null>(null);
  users = signal<AdminUser[]>([]);
  tickets = signal<AdminTicket[]>([]);
  confirmReset = signal(false);
  resetTargetUserId = '';

  providerCards = computed(() => {
    const p = this.economics()?.providers;
    if (!p) return [];
    return [
      {label: 'Groq', ...p.groq},
      {label: 'GCP', ...p.gcp},
      {label: 'Supabase', ...p.supabase},
    ];
  });

  ngOnInit() {
    this.loadAdminData();
    this.loadEconomics();
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async loadEconomics() {
    try {
      const data = await this.adminApi.getPlatformEconomics();
      this.economics.set(data as unknown as PlatformEconomics);
    } catch (e) {
      console.error('Error fetching platform economics:', e);
    }
  }

  async loadAdminData() {
    try {
      const [metrics, users, tickets] = await Promise.all([
        this.adminApi.getMetrics(),
        this.adminApi.getUsers(),
        this.adminApi.getTickets(),
      ]);
      this.metrics.set(metrics as unknown as AdminMetrics);
      this.users.set(users as AdminUser[]);
      this.tickets.set(tickets as AdminTicket[]);
    } catch (e) {
      console.error('Error fetching admin workspace data:', e);
    }
  }

  async saveUserControls(user: AdminUser) {
    try {
      await this.adminApi.updateUser(user.id, {
        is_active: user.is_active,
        subscription_tier: user.subscription_tier,
      });
      alert(`Controls for user ${user.email} saved successfully!`);
      await this.loadAdminData();
    } catch (e) {
      console.error(e);
      alert('Failed to update user controls.');
    }
  }

  async saveTicketStatus(ticket: AdminTicket) {
    try {
      await this.adminApi.updateTicket(ticket.id, {status: ticket.status});
      alert('Ticket status updated successfully!');
      await this.loadAdminData();
    } catch (e) {
      console.error(e);
      alert('Failed to update ticket status.');
    }
  }

  async resetLedger() {
    try {
      const result = await this.adminApi.resetLedger(this.resetTargetUserId || undefined);
      this.confirmReset.set(false);
      await this.wealthService.loadUserProfile();
      alert(`${result.message} (${result.user_email})`);
      await this.loadEconomics();
    } catch (e) {
      console.error(e);
      alert('Failed to reset ledger.');
    }
  }
}
