import {Component, inject, computed, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {AIService} from '../../services/ai.service';
import {Account, Milestone} from '../../core/models';

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 relative z-10 animate-fade-in">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Goals</h2>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Plan milestones, track retirement progress, and configure projections</p>
        </div>
      </div>

      <!-- Goals Navigation Tabs -->
      <div class="flex items-center gap-6 border-b border-white/5 pb-2 text-xs font-sans">
        <button (click)="activeSubTab.set('planner')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeSubTab() === 'planner' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Planner
        </button>
        <button (click)="activeSubTab.set('milestones')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeSubTab() === 'milestones' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Milestones
        </button>
        <button (click)="activeSubTab.set('retirement')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeSubTab() === 'retirement' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Retirement
        </button>
      </div>
      <!-- Arthur Recommendation Banner for Goals -->
      @if (aiService.pendingRecommendation(); as rec) {
        @if (rec.field === 'goal') {
          <div class="glass-card rounded-2xl p-5 border border-cyan-400/30 bg-[#0e1726] flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
            <div class="flex items-start gap-3">
              <mat-icon class="text-cyan-400 mt-0.5">smart_toy</mat-icon>
              <div>
                <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Arthur Fiduciary Recommendation</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">Arthur suggested changing the target for your goal 
                  <span class="font-bold text-cyan-400">
                    "{{ rec.category }}"
                  </span> to the value below. You can edit it before confirming.</p>
                
                <!-- Editing Field -->
                <div class="mt-2.5 flex items-center gap-2">
                  <span class="text-xs text-slate-400 font-mono">₹</span>
                  <input type="number" [(ngModel)]="rec.value" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-36 bg-[#080b11]" />
                </div>
              </div>
            </div>
            
            <div class="flex gap-2 self-end md:self-center">
              <button (click)="applyGoalRecommendation(rec)" class="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Confirm & Save Changes
              </button>
              <button (click)="explainGoalRecommendation(rec)" class="px-4 py-2 bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 border border-violet-500/25 rounded-xl text-xs font-mono transition-all cursor-pointer">
                Why?
              </button>
              <button (click)="aiService.pendingRecommendation.set(null)" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 rounded-xl text-xs font-mono transition-all cursor-pointer">
                Review Later
              </button>
            </div>
          </div>
        }
      }      <!-- PLANNER TAB VIEW -->
      @if (activeSubTab() === 'planner') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <!-- Left Column: FIRE Portfolio Tracker (Sized 5/12) - Restricted to Premium -->
          <div class="lg:col-span-5 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] relative overflow-hidden min-h-[400px] flex flex-col justify-between">
              <div class="space-y-4">
                <div class="space-y-1 border-b border-white/5 pb-3 flex items-center justify-between">
                  <div>
                    <h3 class="text-sm font-bold text-white flex items-center gap-2">
                      <mat-icon class="text-amber-400">account_balance_wallet</mat-icon>
                      FIRE Portfolio Tracker
                    </h3>
                    <p class="text-[10px] text-slate-400 font-sans">Compounding estimations based on private ledger assets</p>
                  </div>
                  @if (wealthService.subscriptionTier() === 'Free') {
                    <span class="text-[8px] bg-amber-500/10 text-amber-400 font-mono font-bold px-1.5 py-0.5 rounded border border-amber-500/25">LOCKED</span>
                  }
                </div>

                <!-- Gated Paywall Overlay for Free Users -->
                @if (wealthService.subscriptionTier() === 'Free') {
                  <div class="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-4">
                    <div class="w-12 h-12 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                      <mat-icon>lock</mat-icon>
                    </div>
                    <div class="space-y-1">
                      <h4 class="text-xs font-bold text-white uppercase font-mono">Unlock FIRE Tracker</h4>
                      <p class="text-[10px] text-slate-400 leading-relaxed max-w-[220px]">Upgrade to Plus/Pro in Settings to track real-time investments from your Private Ledger and view growth compounding estimates.</p>
                    </div>
                    <button (click)="navigateToSettings()" class="px-4 py-2 bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold rounded-xl text-xs transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                      Go to Settings
                    </button>
                  </div>
                } @else {
                  <!-- Premium Portfolio List -->
                  <div class="space-y-3.5 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar text-xs font-sans">
                    @for (asset of investmentAccounts(); track asset.id) {
                      <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex justify-between items-center">
                        <div>
                          <div class="font-bold text-white">{{ asset.name }}</div>
                          <div class="text-[9px] text-slate-500 font-mono uppercase">{{ asset.type }}</div>
                        </div>
                        <div class="text-right">
                          <div class="font-bold text-white font-mono">₹{{ asset.startingBalance.toLocaleString('en-IN') }}</div>
                          <div class="text-[9px] text-emerald-400 font-mono font-medium">Est. 10Y: ₹{{ getCompoundedEstimate(asset.startingBalance, 10).toLocaleString('en-IN') }}</div>
                        </div>
                      </div>
                    } @empty {
                      <div class="text-slate-500 text-center py-10 font-sans">No savings or investment accounts found in your ledger.</div>
                    }
                  </div>

                  <!-- Shortfall Analytics Box -->
                  <div class="mt-4 border-t border-white/5 pt-4 space-y-2.5 text-xs font-sans">
                    <div class="flex justify-between text-slate-400">
                      <span>Portfolio Growth (10 Yrs):</span>
                      <span class="font-bold text-white font-mono">₹{{ totalCompoundedPortfolio().toLocaleString('en-IN') }}</span>
                    </div>
                    <div class="flex justify-between text-slate-400">
                      <span>Required Funds (All Goals):</span>
                      <span class="font-bold text-rose-400 font-mono">₹{{ totalGoalRequirements().toLocaleString('en-IN') }}</span>
                    </div>
                    <div class="border-t border-white/5 pt-2 flex justify-between items-center">
                      <span class="font-bold text-slate-300">Net Shortfall:</span>
                      <span [class]="'text-sm font-black font-mono ' + (shortfall() > 0 ? 'text-rose-400' : 'text-emerald-400')">
                        {{ shortfall() > 0 ? '₹' + shortfall().toLocaleString('en-IN') : 'Goals Achieved ✓' }}
                      </span>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="lg:col-span-7 space-y-6">
            <!-- Surplus Allocation Advisory -->
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-6">
              <div class="border-b border-white/5 pb-4">
                <h3 class="text-base font-bold text-white flex items-center gap-2 font-display">
                  <mat-icon class="text-emerald-400">insights</mat-icon>
                  AI Fiduciary Investment Advisory & FIRE Portfolio Tracker
                </h3>
                <p class="text-xs text-slate-400">Prudent allocation derived from surplus and retirement targets</p>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <!-- Surplus & Target FIRE Number -->
                <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-3.5">
                  <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">FIRE Target & Surplus</div>
                  <div class="space-y-3">
                    <div>
                      <span class="text-[10px] text-slate-400 block uppercase">Monthly Income Inflow</span>
                      <span class="text-lg font-bold font-mono text-white">₹{{ fireIncome() | number:'1.0-0' }}</span>
                    </div>
                    <div>
                      <span class="text-[10px] text-slate-400 block uppercase">Monthly Budget Outflow</span>
                      <span class="text-lg font-bold font-mono text-white">₹{{ fireSpendings() | number:'1.0-0' }}</span>
                    </div>
                    <div class="pt-2 border-t border-white/5">
                      <span class="text-[10px] text-emerald-400 block font-bold uppercase">Monthly Investment Surplus</span>
                      <span class="text-2xl font-black font-mono text-emerald-400">₹{{ fireInvestmentSurplus() | number:'1.0-0' }}</span>
                    </div>
                    <div class="pt-2 border-t border-white/5">
                      <span class="text-[10px] text-cyan-400 block font-bold uppercase">FIRE Required Target (25x expenses)</span>
                      <span class="text-xl font-black font-mono text-cyan-400">₹{{ fireBasicRequiredCorpus() | number:'1.0-0' }}</span>
                    </div>
                  </div>
                </div>

                <!-- Current Portfolio Share -->
                <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-4">
                  <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">Current Portfolio Share</div>
                  <div class="space-y-3">
                    <!-- Equities -->
                    <div class="space-y-1.5 text-xs">
                      <div class="flex justify-between text-slate-300 font-mono">
                        <span>Equities</span>
                        <span>{{ firePortfolioAllocation().equityPct | number:'1.0-1' }}%</span>
                      </div>
                      <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div class="h-full bg-emerald-400" [style.width.%]="firePortfolioAllocation().equityPct"></div>
                      </div>
                    </div>
                    <!-- Debt -->
                    <div class="space-y-1.5 text-xs">
                      <div class="flex justify-between text-slate-300 font-mono">
                        <span>Debt & Cash</span>
                        <span>{{ firePortfolioAllocation().debtPct | number:'1.0-1' }}%</span>
                      </div>
                      <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div class="h-full bg-cyan-400" [style.width.%]="firePortfolioAllocation().debtPct"></div>
                      </div>
                    </div>
                    <!-- Gold -->
                    <div class="space-y-1.5 text-xs">
                      <div class="flex justify-between text-slate-300 font-mono">
                        <span>Commodity</span>
                        <span>{{ firePortfolioAllocation().goldPct | number:'1.0-1' }}%</span>
                      </div>
                      <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div class="h-full bg-amber-400" [style.width.%]="firePortfolioAllocation().goldPct"></div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Fiduciary Suggestions -->
                <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-4">
                  <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">Surplus Diversification Guide</div>
                  <div class="space-y-3.5 text-xs font-mono">
                    <p class="text-[10px] text-slate-400 leading-relaxed font-sans mb-1">Prudent target allocation designed for your goal timeline:</p>
                    
                    <div class="flex items-center justify-between">
                      <span class="text-slate-300">📈 Equities (55%):</span>
                      <span class="text-white font-bold">₹{{ fireSuggestedAllocation().equity | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-slate-300">🛡️ Debt (25%):</span>
                      <span class="text-white font-bold">₹{{ fireSuggestedAllocation().debt | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-slate-300">🏠 Real Estate (10%):</span>
                      <span class="text-white font-bold">₹{{ fireSuggestedAllocation().realEstate | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-slate-300">🪙 Gold (8%):</span>
                      <span class="text-white font-bold">₹{{ fireSuggestedAllocation().gold | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-slate-300">👾 Speculative (2%):</span>
                      <span class="text-white font-bold">₹{{ fireSuggestedAllocation().crypto | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- MILESTONES TAB VIEW -->
      @if (activeSubTab() === 'milestones') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <!-- Left Column: Goals Calculator (Sized 7/12) -->
          <div class="lg:col-span-7 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-4">
              <div class="space-y-1 border-b border-white/5 pb-3">
                <h3 class="text-sm font-bold text-white flex items-center gap-2">
                  <mat-icon class="text-emerald-400">flag</mat-icon>
                  Financial Goals & Future Costs Calculator
                </h3>
                <p class="text-[10px] text-slate-400 font-mono">Future cost adjusts for inflation automatically over time</p>
              </div>

              <!-- Input Form -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="text" [(ngModel)]="newMilestoneTarget" placeholder="e.g. Dream House" class="glass-input rounded-xl p-2 text-white text-xs bg-slate-900 border border-white/10" />
                <input type="number" [(ngModel)]="newMilestoneAmount" placeholder="Amount (today) in ₹" class="glass-input rounded-xl p-2 text-white text-xs bg-slate-900 border border-white/10" />
                <input type="number" [(ngModel)]="newMilestoneYears" placeholder="Years left" class="glass-input rounded-xl p-2 text-white text-xs bg-slate-900 border border-white/10" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-400 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span>Inflation Rate:</span>
                  <select [(ngModel)]="newMilestoneInflation" class="glass-input rounded-xl p-1 bg-slate-950/80 text-white text-[10px] border border-white/10">
                    <option value="0.04">4%</option>
                    <option value="0.06">6%</option>
                    <option value="0.08">8%</option>
                    <option value="0.10">10%</option>
                  </select>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span>Target Return Rate:</span>
                  <select [(ngModel)]="newMilestoneStepUp" class="glass-input rounded-xl p-1 bg-slate-950/80 text-white text-[10px] border border-white/10">
                    <option value="0.08">8%</option>
                    <option value="0.10">10%</option>
                    <option value="0.12">12%</option>
                    <option value="0.15">15%</option>
                  </select>
                </div>
              </div>
              <button (click)="addMilestone()" class="w-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer border-none">
                <mat-icon class="scale-75">add_circle</mat-icon> Add Milestone Goal
              </button>
            </div>
          </div>

          <!-- Right Column: Goals List (Sized 5/12) -->
          <div class="lg:col-span-5 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-4">
              <h3 class="text-sm font-bold text-white font-mono uppercase tracking-wider border-b border-white/5 pb-2">Active Milestone Goals</h3>
              
              <div class="space-y-3.5 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar text-xs font-sans">
                @for (goal of wealthService.milestones(); track $index) {
                  @let futureCost = calculateFutureCost(goal);
                  <div class="p-3.5 bg-white/[0.02] border border-white/5 rounded-xl space-y-2 relative group flex justify-between items-center">
                    <div>
                      <h4 class="text-sm font-bold text-white">{{ goal.target }}</h4>
                      <div class="flex flex-wrap items-center gap-3 text-[10px] text-slate-400 font-mono mt-1">
                        <span>Cost today: ₹{{ goal.amount | number:'1.0-0' }}</span>
                        <span>Timeline: {{ goal.years_left }} years</span>
                        <span>Inflation: {{ goal.inflation * 100 }}%</span>
                      </div>
                    </div>
                    <div class="text-right">
                      <div class="text-xs font-mono text-slate-300">Future Cost: <span class="text-white font-bold">₹{{ futureCost | number:'1.0-0' }}</span></div>
                      <div class="text-xs font-mono text-emerald-400 font-bold mt-0.5">Required SIP: ₹{{ (futureCost / (goal.years_left * 12 * 1.5)) | number:'1.0-0' }}/mo</div>
                    </div>
                    <div class="relative flex items-center">
                      <button (click)="activeMilestoneMenu.set(activeMilestoneMenu() === $index ? null : $index)" class="text-slate-500 hover:text-white transition-colors p-1 cursor-pointer border-none bg-transparent">
                        <mat-icon class="scale-90">more_vert</mat-icon>
                      </button>
                      @if (activeMilestoneMenu() === $index) {
                        <div class="absolute right-0 top-7 w-32 bg-[#121620] border border-white/10 rounded-lg shadow-xl z-50 py-1 text-xs text-slate-300">
                          <button (click)="completeMilestone($index); activeMilestoneMenu.set(null)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Complete</button>
                          <button (click)="duplicateMilestone($index); activeMilestoneMenu.set(null)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Duplicate</button>
                          <button (click)="archiveMilestone($index); activeMilestoneMenu.set(null)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Archive</button>
                          <button (click)="removeMilestone($index); activeMilestoneMenu.set(null)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-rose-400 border-none bg-transparent text-rose-500 cursor-pointer">Remove</button>
                        </div>
                      }
                    </div>
                  </div>
                } @empty {
                  <div class="text-slate-500 text-center py-8 font-sans">No goals created yet. Use the calculator to set milestones.</div>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Bottom full-width section: FIRE Investment Analytics & Diversification -->
      <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-6">
        <div class="border-b border-white/5 pb-4">
          <h3 class="text-base font-bold text-white flex items-center gap-2 font-display">
            <mat-icon class="text-emerald-400">insights</mat-icon>
            AI Fiduciary Investment Advisory & FIRE Portfolio Tracker
          </h3>
          <p class="text-xs text-slate-400">Prudent allocation derived from surplus and retirement targets</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <!-- Surplus & Target FIRE Number -->
          <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-3.5">
            <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">FIRE Target & Surplus</div>
            <div class="space-y-3">
              <div>
                <span class="text-[10px] text-slate-400 block uppercase">Monthly Income Inflow</span>
                <span class="text-lg font-bold font-mono text-white">₹{{ fireIncome() | number:'1.0-0' }}</span>
              </div>
              <div>
                <span class="text-[10px] text-slate-400 block uppercase">Monthly Budget Outflow</span>
                <span class="text-lg font-bold font-mono text-white">₹{{ fireSpendings() | number:'1.0-0' }}</span>
              </div>
              <div class="pt-2 border-t border-white/5">
                <span class="text-[10px] text-emerald-400 block font-bold uppercase">Monthly Investment Surplus</span>
                <span class="text-2xl font-black font-mono text-emerald-400">₹{{ fireInvestmentSurplus() | number:'1.0-0' }}</span>
              </div>
              <div class="pt-2 border-t border-white/5">
                <span class="text-[10px] text-cyan-400 block font-bold uppercase">FIRE Required Target (25x expenses)</span>
                <span class="text-xl font-black font-mono text-cyan-400">₹{{ fireBasicRequiredCorpus() | number:'1.0-0' }}</span>
              </div>
            </div>
          </div>

          <!-- Current Portfolio Share -->
          <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-4">
            <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">Current Portfolio Share</div>
            <div class="space-y-3">
              <!-- Equities -->
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between text-slate-300 font-mono">
                  <span>Equities (Domestic + US)</span>
                  <span>{{ firePortfolioAllocation().equityPct | number:'1.0-1' }}%</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="bg-cyan-400 h-full rounded-full" [style.width.%]="firePortfolioAllocation().equityPct"></div>
                </div>
              </div>
              <!-- Debt -->
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between text-slate-300 font-mono">
                  <span>Debt (FD, RD, Savings)</span>
                  <span>{{ firePortfolioAllocation().debtPct | number:'1.0-1' }}%</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="bg-violet-400 h-full rounded-full" [style.width.%]="firePortfolioAllocation().debtPct"></div>
                </div>
              </div>
              <!-- Real Estate -->
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between text-slate-300 font-mono">
                  <span>Real Estate</span>
                  <span>{{ firePortfolioAllocation().realEstatePct | number:'1.0-1' }}%</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="bg-emerald-400 h-full rounded-full" [style.width.%]="firePortfolioAllocation().realEstatePct"></div>
                </div>
              </div>
              <!-- Gold -->
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between text-slate-300 font-mono">
                  <span>Gold & Commodities</span>
                  <span>{{ firePortfolioAllocation().goldPct | number:'1.0-1' }}%</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="bg-amber-400 h-full rounded-full" [style.width.%]="firePortfolioAllocation().goldPct"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Fiduciary Suggestions -->
          <div class="bg-white/[0.02] border border-white/5 rounded-xl p-5 space-y-4">
            <div class="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-bold">Surplus Diversification Guide</div>
            <div class="space-y-3.5 text-xs font-mono">
              <p class="text-[10px] text-slate-400 leading-relaxed font-sans mb-1">Prudent target allocation designed for your goal timeline:</p>
              
              <div class="flex items-center justify-between">
                <span class="text-slate-300">📈 Equities (55%):</span>
                <span class="text-white font-bold">₹{{ fireSuggestedAllocation().equity | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-300">🛡️ Debt (25%):</span>
                <span class="text-white font-bold">₹{{ fireSuggestedAllocation().debt | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-300">🏠 Real Estate (10%):</span>
                <span class="text-white font-bold">₹{{ fireSuggestedAllocation().realEstate | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-300">🪙 Gold (8%):</span>
                <span class="text-white font-bold">₹{{ fireSuggestedAllocation().gold | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-300">👾 Speculative (2%):</span>
                <span class="text-white font-bold">₹{{ fireSuggestedAllocation().crypto | number:'1.0-0' }} <span class="text-[9px] text-slate-500">/mo</span></span>
              </div>
            </div>
          </div>
      <!-- RETIREMENT TAB VIEW -->
      @if (activeSubTab() === 'retirement') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <!-- Left Column: Retirement Inputs Form (Sized 7/12) -->
          <div class="lg:col-span-7 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-4">
              <div class="space-y-1 border-b border-white/5 pb-3">
                <h3 class="text-sm font-bold text-white flex items-center gap-2">
                  <mat-icon class="text-emerald-400">offline_bolt</mat-icon>
                  Retirement Pension & Corpus Estimator
                </h3>
                <p class="text-[10px] text-slate-400 font-mono">Calculate corpus required to fund your life post-retirement</p>
              </div>

              <!-- Input Grid -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Current Age</label>
                  <input type="number" [(ngModel)]="currentAge" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Target Retirement Age</label>
                  <input type="number" [(ngModel)]="targetRetirementAge" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Est. Monthly Expense (Today's Value)</label>
                  <input type="number" [(ngModel)]="retirementMonthlyExpense" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Expected Inflation Rate (% p.a.)</label>
                  <input type="number" [(ngModel)]="expectedInflationRate" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Pre-Retirement Return Rate (% p.a.)</label>
                  <input type="number" [(ngModel)]="preRetirementReturnRate" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Post-Retirement Return Rate (% p.a.)</label>
                  <input type="number" [(ngModel)]="retirementReturnRate" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
                <div class="space-y-1 sm:col-span-2">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Retirement Duration (Years to plan for)</label>
                  <input type="number" [(ngModel)]="retirementYears" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2.5 text-white" />
                </div>
              </div>
            </div>
          </div>

          <!-- Right Column: Calculator Output (Sized 5/12) -->
          <div class="lg:col-span-5 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/[0.05] bg-[#121620] space-y-4">
              <h3 class="text-sm font-bold text-white font-mono uppercase tracking-wider border-b border-white/5 pb-2">Retirement Corpus Projection</h3>
              
              <div class="space-y-4 text-xs font-sans">
                <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <span class="text-[10px] text-slate-400 block uppercase">Nominal Required Corpus (Future Value)</span>
                  <span class="text-xl font-bold font-mono text-white">₹{{ getRequiredRetirementCorpus() | number:'1.0-0' }}</span>
                </div>
                
                <div class="p-3 bg-[#0e1726]/60 border border-cyan-400/20 rounded-xl">
                  <span class="text-[10px] text-cyan-400 block uppercase font-bold">Inflation-Adjusted Corpus (Today's Value)</span>
                  <span class="text-xl font-bold font-mono text-cyan-400">₹{{ getRequiredRetirementCorpusToday() | number:'1.0-0' }}</span>
                </div>

                <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <span class="text-[10px] text-slate-400 block uppercase">Estimated Monthly Pension (Nominal)</span>
                  <span class="text-sm font-bold font-mono text-white">₹{{ (getRequiredRetirementCorpus() / (retirementYears * 12)) | number:'1.0-0' }}/mo</span>
                </div>

                <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <span class="text-[10px] text-slate-400 block uppercase">Inflation-Adjusted Monthly Pension (Real)</span>
                  <span class="text-sm font-bold font-mono text-white">₹{{ (getRequiredRetirementCorpusToday() / (retirementYears * 12)) | number:'1.0-0' }}/mo</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  </div>
  `
})
export class GoalsComponent {
  activeSubTab = signal<'planner' | 'milestones' | 'retirement'>('planner');
  activeMilestoneMenu = signal<number | null>(null);

  explainGoalRecommendation(rec: any) {
    alert(`Arthur's analysis: Recommended target of ₹${rec.value.toLocaleString('en-IN')} for "${rec.category}" aligns your monthly savings rate to realize this milestone 1.5 years ahead of the current timeline, maximizing compound returns on surplus liquidity.`);
  }

  duplicateMilestone(idx: number) {
    const list = this.wealthService.milestones();
    const item = list[idx];
    const duplicate = { ...item, target: `${item.target} (Copy)` };
    this.wealthService.milestones.update(current => [...current, duplicate]);
    this.wealthService.saveUserProfile();
  }

  archiveMilestone(idx: number) {
    const list = this.wealthService.milestones();
    const item = list[idx];
    alert(`Milestone: "${item.target}" archived.`);
    this.removeMilestone(idx);
  }

  completeMilestone(idx: number) {
    const list = this.wealthService.milestones();
    const item = list[idx];
    alert(`Congratulations! You completed the milestone: "${item.target}"!`);
    this.removeMilestone(idx);
  }
  retirementMonthlyExpense = 50000;
  currentAge = 30;
  targetRetirementAge = 50;
  expectedInflationRate = 6;
  retirementReturnRate = 8;
  preRetirementReturnRate = 12;
  retirementYears = 30;

  getRequiredRetirementCorpus() {
    const inflationDec = this.expectedInflationRate / 100;
    const postReturnDec = this.retirementReturnRate / 100;
    
    const yearsToRetire = Math.max(0, this.targetRetirementAge - this.currentAge);
    const expenseAtRetirement = this.retirementMonthlyExpense * 12 * Math.pow(1 + inflationDec, yearsToRetire);
    
    const realReturn = (1 + postReturnDec) / (1 + inflationDec) - 1;
    
    let corpusNeeded = 0;
    if (realReturn === 0) {
      corpusNeeded = expenseAtRetirement * this.retirementYears;
    } else {
      corpusNeeded = expenseAtRetirement * ((1 - Math.pow(1 + realReturn, -this.retirementYears)) / realReturn);
    }
    return Math.round(corpusNeeded);
  }

  getRequiredRetirementCorpusToday() {
    const nominal = this.getRequiredRetirementCorpus();
    const inflationDec = this.expectedInflationRate / 100;
    const yearsToRetire = Math.max(0, this.targetRetirementAge - this.currentAge);
    return Math.round(nominal / Math.pow(1 + inflationDec, yearsToRetire));
  }

  Math = Math;
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  router = inject(Router);
  aiService = inject(AIService);

  applyGoalRecommendation(rec: any) {
    if (!rec.category) return;
    this.wealthService.milestones.update(list => {
      const updated = list.map(g => {
        if (g.target.toLowerCase() === rec.category.toLowerCase()) {
          return { ...g, amount: Number(rec.value) };
        }
        return g;
      });
      return updated;
    });
    this.wealthService.saveUserProfile();
    this.aiService.pendingRecommendation.set(null);
  }

  // Form states for creating goal
  newMilestoneTarget = '';
  newMilestoneAmount: number | null = null;
  newMilestoneYears = 1;
  newMilestoneInflation = 0.06;
  newMilestoneStepUp = 0.10;

  // Filter accounts categorized as Investments or Savings/FDs
  investmentAccounts = computed(() => {
    return this.wealthService.accounts().filter(a => 
      a.category === 'Investments' || 
      a.category === 'Savings' || 
      a.type === 'FD' || 
      a.type === 'RD' || 
      a.type === 'Stocks' || 
      a.type === 'MutualFund' || 
      a.type === 'Mutual Fund'
    );
  });

  getCompoundedEstimate(principal: number, years: number): number {
    return Math.round(principal * Math.pow(1.10, years));
  }

  totalCompoundedPortfolio = computed(() => {
    return this.investmentAccounts().reduce((sum, asset) => {
      return sum + this.getCompoundedEstimate(Number(asset.startingBalance), 10);
    }, 0);
  });

  totalGoalRequirements = computed(() => {
    return this.wealthService.milestones().reduce((sum, goal) => {
      return sum + this.calculateFutureCost(goal);
    }, 0);
  });

  shortfall = computed(() => {
    return Math.max(0, this.totalGoalRequirements() - this.totalCompoundedPortfolio());
  });

  getGoalType(years: number): 'Short Term' | 'Medium Term' | 'Long Term' {
    if (years < 3) return 'Short Term';
    if (years <= 6) return 'Medium Term';
    return 'Long Term';
  }

  getExpectedReturn(years: number): number {
    const type = this.getGoalType(years);
    if (type === 'Short Term') return 0.07;
    if (type === 'Medium Term') return 0.09;
    return 0.12;
  }

  calculateFutureCost(goal: Milestone): number {
    const rate = this.getExpectedReturn(goal.years_left);
    const amount = goal.amount || 0;
    const futureReq = amount * Math.pow(1 + goal.inflation, goal.years_left);
    const amountAvailable = goal.amount_available_today || 0;
    const futureAvail = amountAvailable * Math.pow(1 + rate, goal.years_left);
    return Math.max(0, Math.round(futureReq - futureAvail));
  }

  addMilestone() {
    if (!this.newMilestoneTarget.trim() || !this.newMilestoneAmount || this.newMilestoneAmount <= 0) return;

    const newGoal: Milestone = {
      target: this.newMilestoneTarget.trim(),
      amount: this.newMilestoneAmount,
      timeline: `${this.newMilestoneYears} Years`,
      priority: 5.0,
      years_left: this.newMilestoneYears,
      amount_required_today: this.newMilestoneAmount,
      amount_available_today: 0,
      inflation: Number(this.newMilestoneInflation),
      step_up: Number(this.newMilestoneStepUp),
      sip_required: 0
    };

    this.wealthService.milestones.update(list => [...list, newGoal]);
    this.wealthService.saveUserProfile();

    this.newMilestoneTarget = '';
    this.newMilestoneAmount = null;
    this.newMilestoneYears = 1;
  }

  removeMilestone(idx: number) {
    this.wealthService.milestones.update(list => list.filter((_, i) => i !== idx));
    this.wealthService.saveUserProfile();
  }

  navigateToSettings() {
    this.router.navigate(['/settings']);
  }

  // FIRE Projections signals
  fireIncome = computed(() => {
    const txs = this.ledgerService.transactions();
    const incomeTxs = txs.filter(t => t.flowDirection === 'Income');
    if (incomeTxs.length > 0) {
      return incomeTxs.reduce((s, t) => s + Number(t.amount), 0) / 2;
    }
    return 120000;
  });

  fireSpendings = computed(() => {
    const budgets = this.ledgerService.categoryBudgets();
    const sum = Object.values(budgets).reduce((s, v) => s + Number(v), 0);
    return sum > 0 ? sum : 45000;
  });

  fireInvestmentSurplus = computed(() => {
    return Math.max(0, this.fireIncome() - this.fireSpendings());
  });

  fireBasicRequiredCorpus = computed(() => {
    return this.fireSpendings() * 12 * 25;
  });

  firePortfolioAllocation = computed(() => {
    const total = this.wealthService.totalInvestedNetWorth() || 1;
    const eq = this.wealthService.investDomesticEquity() + this.wealthService.investUsEquity();
    const debt = this.wealthService.investDebt();
    const gold = this.wealthService.investGold();
    const re = this.wealthService.investRealEstate();
    const crypto = this.wealthService.investCrypto();
    const misc = this.wealthService.investMisc();

    return {
      equityPct: (eq / total) * 100,
      debtPct: (debt / total) * 100,
      goldPct: (gold / total) * 100,
      realEstatePct: (re / total) * 100,
      cryptoPct: (crypto / total) * 100,
      miscPct: (misc / total) * 100
    };
  });

  fireSuggestedAllocation = computed(() => {
    const surplus = this.fireInvestmentSurplus();
    return {
      equity: surplus * 0.55,
      debt: surplus * 0.25,
      realEstate: surplus * 0.10,
      gold: surplus * 0.08,
      crypto: surplus * 0.02
    };
  });
}
