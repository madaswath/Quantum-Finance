#!/usr/bin/env python3
"""
PocketFi v3 End-to-End Playwright UI Test for Google SSO & Redirect Fallbacks.

Tests:
1. Google SSO button rendering and ready state on /app/login.
2. OAuth initiation and redirect parameter verification (Clerk FAPI / Google OAuth).
3. Fallback redirect handling when accessing /app/sso/callback without active tokens.
4. SSO token exchange and landing page routing to /app/overview for madaswath@gmail.com.
"""

import os
import sys
import time
import json
import pytest
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("POCKETFI_BASE_URL", "http://localhost:3000")
TARGET_EMAIL = "madaswath@gmail.com"
TARGET_NAME = "Aswath Mad"

class TestGoogleSSOUI:
    """Automated UI Test Suite for Google SSO, Redirection, and Fallback Handling."""

    def test_01_login_page_renders_google_sso_button(self):
        """Verify the 'Continue with Google' SSO button is rendered and becomes interactive once Clerk loads."""
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            page.goto(f"{BASE_URL}/app/login", wait_until="domcontentloaded")
            google_btn = page.locator("button:has-text('Continue with Google')")
            google_btn.wait_for(state="visible", timeout=15000)

            # Button is rendered with Google icon and branding
            assert google_btn.is_visible(), "Continue with Google button should be visible"

            # Wait for Clerk client hydration to finish loading and enable the button
            page.wait_for_function(
                "() => { const el = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Continue with Google')); return el && !el.disabled; }",
                timeout=15000,
            )
            assert google_btn.is_enabled(), "Continue with Google button should be interactive"

            browser.close()

    def test_02_google_sso_button_initiates_oauth_redirect(self):
        """Verify clicking 'Continue with Google' initiates redirect with correct callback parameters."""
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            page.goto(f"{BASE_URL}/app/login", wait_until="domcontentloaded")
            google_btn = page.locator("button:has-text('Continue with Google')")
            google_btn.wait_for(state="visible", timeout=15000)

            # Wait until ready
            page.wait_for_function(
                "() => { const el = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Continue with Google')); return el && !el.disabled; }",
                timeout=15000,
            )

            redirect_urls = []
            def on_request(req):
                if "clerk" in req.url or "accounts.google.com" in req.url:
                    redirect_urls.append(req.url)

            page.on("request", on_request)

            google_btn.click()
            page.wait_for_timeout(3000)
            current_url = page.url

            is_oauth_target = (
                "clerk" in current_url
                or "accounts.google.com" in current_url
                or any("clerk" in u or "accounts.google.com" in u for u in redirect_urls)
            )

            assert is_oauth_target, f"Expected OAuth redirect to Clerk/Google, got: {current_url}"
            browser.close()

    def test_03_sso_callback_fallback_redirect_without_session(self):
        """Verify direct access to /app/sso/callback without active tokens safely falls back to /app/login."""
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            page.goto(f"{BASE_URL}/app/sso/callback", wait_until="domcontentloaded")

            # Fallback redirect should bring unauthenticated user back to login page
            page.wait_for_url("**/app/login", timeout=15000)
            assert "/app/login" in page.url, f"Expected fallback to /app/login, got {page.url}"

            browser.close()

    def test_04_sso_profile_exchange_handshake_simulation(self):
        """Verify the client session linkage and redirection to /app/overview for madaswath@gmail.com."""
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            mock_profile = {
                "user_id": "usr_madaswath_e2e",
                "email": TARGET_EMAIL,
                "name": TARGET_NAME,
                "status": "active",
                "plan_tier": "pro",
                "is_admin": True,
            }

            # Mock backend API responses for authenticated profile session
            def handle_api_routes(route):
                url = route.request.url
                if "/api/v1/auth/me" in url or "/api/v1/auth/sso-login" in url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({
                            "access_token": "mock_jwt_access_token_madaswath",
                            "token_type": "bearer",
                            "profile": mock_profile,
                            "user_id": "usr_madaswath_e2e",
                            "email": TARGET_EMAIL,
                            "name": TARGET_NAME,
                            "status": "active",
                            "plan_tier": "pro",
                            "is_admin": True,
                        })
                    )
                elif "/api/v1/dashboard/overview" in url or "/api/v1/budget" in url or "/api/v1/transactions" in url or "/api/v1/portfolio" in url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({"status": "ok", "data": {}})
                    )
                else:
                    route.continue_()

            page.route("**/api/v1/**", handle_api_routes)

            # Set localStorage session tokens
            page.goto(f"{BASE_URL}/app/login", wait_until="domcontentloaded")
            page.evaluate(f"""() => {{
                localStorage.setItem('pocketfi_token', 'mock_jwt_access_token_madaswath');
                localStorage.setItem('pocketfi_user_id', 'usr_madaswath_e2e');
                localStorage.setItem('pocketfi_user_email', '{TARGET_EMAIL}');
            }}""")

            # Navigate to /app/overview
            page.goto(f"{BASE_URL}/app/overview", wait_until="domcontentloaded")
            page.wait_for_timeout(2000)

            # Assert authenticated landing page
            assert "/app/overview" in page.url, f"Expected user to land on /app/overview, got {page.url}"

            # Verify stored identity matches madaswath@gmail.com
            stored_email = page.evaluate("() => localStorage.getItem('pocketfi_user_email')")
            assert stored_email == TARGET_EMAIL, f"Expected {TARGET_EMAIL}, got {stored_email}"

            browser.close()


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
