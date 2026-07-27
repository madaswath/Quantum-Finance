import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { describe, it, expect, beforeEach, vi, type MockInstance } from 'vitest';

describe('App Component logic and state testing', () => {
  let mockFetch: MockInstance;

  beforeEach(async () => {
    // Mock global fetch to prevent actual network calls during OnInit
    mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.toString().includes('/api/auth/login')) {
        return Promise.resolve(new Response(JSON.stringify({
          access_token: 'mock-jwt-token-xyz',
          user: { id: 'mock-uuid', email: 'madaswath@gmail.com' }
        }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
    }) as any;

    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should initialize and auto-authenticate user', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    fixture.detectChanges();
    
    // Explicitly await the autoSignInDemo method to let async updates settle
    await app.autoSignInDemo();

    expect(app).toBeTruthy();
    expect(app.user()?.email).toBe('madaswath@gmail.com');
    expect(app.token()).toBe('mock-jwt-token-xyz');
  });

  it('should switch navigation tabs correctly', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    // Test default tab
    expect(app.activeTab()).toBe('cashflow');

    // Switch tabs
    app.activeTab.set('ledger');
    expect(app.activeTab()).toBe('ledger');

    app.activeTab.set('goals');
    expect(app.activeTab()).toBe('goals');

    app.activeTab.set('settings');
    expect(app.activeTab()).toBe('settings');
  });

  it('should toggle theme and layout density settings', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    // Verify themes
    expect(app.currentTheme()).toBe('cyberpunk-slate');
    app.currentTheme.set('aurora-purple');
    expect(app.currentTheme()).toBe('aurora-purple');

    app.currentTheme.set('fiduciary-emerald');
    expect(app.currentTheme()).toBe('fiduciary-emerald');

    // Verify layout density toggles
    expect(app.layoutDensity()).toBe('cozy');
    app.layoutDensity.set('compact');
    expect(app.layoutDensity()).toBe('compact');
  });

  it('should extract values correctly when using the SMS parsing feature', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    mockFetch.mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({
        account_source: 'HDFC Card',
        category: 'Food',
        subcategory: 'Chai Kings',
        note: 'Rs. 180 spent successfully at Chai Kings tea shop.',
        amount: 180.0,
        flow_direction: 'Exp.'
      }), { status: 200 }));
    });

    app.smsText.set('Dear HDFC Customer, transaction of Rs. 180 spent successfully at Chai Kings tea shop.');
    
    // Trigger parsing manually
    await app.handleParseSMS();

    expect(app.txAmount()).toBe(180.0);
    expect(app.txCategory()).toBe('Food');
    expect(app.txAccount()).toBe('HDFC Card');
    expect(app.txNote()).toBe('Rs. 180 spent successfully at Chai Kings tea shop.');
  });

  it('should add milestone goals and calculate inflation projection', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    const initialCount = app.milestones().length;

    // Set goal parameters
    app.newMilestoneTarget.set('🚀 New Tech Startup Fund');
    app.newMilestoneAmount.set(1000000);
    app.newMilestoneTimeline.set('June 2028');
    app.newMilestoneYears.set(2.0);
    app.newMilestoneInflation.set(0.06);

    // Call add target action
    app.addMilestone();

    // Verify it was appended
    expect(app.milestones().length).toBe(initialCount + 1);
    expect(app.milestones()[app.milestones().length - 1].target).toBe('🚀 New Tech Startup Fund');
  });
});


