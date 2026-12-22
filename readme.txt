=== Shanuman Visual Annotation ===
Contributors: shanuman
Tags: visual feedback, website feedback, client feedback, annotation, bug tracking
Requires at least: 6.0
Tested up to: 7.2
Stable tag: 1.1.3
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Visual website feedback, client review & bug reporting for WordPress. Pin frontend comments onto any element with threaded replies & priority flags.

== Description ==

**Shanuman Visual Annotation** is a self-hosted **visual website feedback, client review, and frontend bug reporting** plugin for WordPress. Built for agencies, freelancers, web designers, and site owners, it turns your live or staging WordPress site into an interactive feedback canvas — with zero external SaaS accounts and zero per-seat fees.

Stop wrestling with messy spreadsheets, vague emails, and confusing annotated screenshots. With Shanuman Visual Annotation, logged-in editors and reviewers simply click any element on a page, drop a visual pin, and discuss changes right where they belong.

### Features
* **Element-Anchored Frontend Pins:** Click anywhere on the page to drop a visual pin anchored to the underlying HTML element using semantic XPath and relative coordinates — compatible with Gutenberg, Elementor, Divi, Bricks, Beaver Builder, and custom themes.
* **Auto-Captured Viewport & Browser Context:** Every new pin automatically records the reviewer's device type, viewport dimensions, browser, and OS (`Desktop · 1440×900 · Chrome`) — visible right on the pin popup and dashboard card, and searchable via the dashboard search bar.
* **Floating Open Pin Counter & Quick-Jump:** See how many open pins live on the current page at a glance and click to smoothly scroll straight to any pin on long layouts.
* **1-Click Pin Deep-Linking:** Copy a direct pin link from either the frontend popup or the WP Admin dashboard card to jump teammates straight to the exact element.
* **Power-User Keyboard Shortcuts:** Press `N` to drop a pin, `Shift+H` to toggle annotations, `F` for Focus Mode, `Esc` to close, and `Ctrl/Cmd+Enter` to submit comments or replies.
* **Live Threaded Discussions & Priority Workflow:** Reply inline, edit or delete your own replies, cycle 3-level priority flags (`High`, `Medium`, `Low`), and Approve or Reopen feedback threads while preserving priority history for your audit trail.
* **Focus Mode Dimming:** Spotlight active visual pins and threads on busy page layouts with one click.
* **Centralised Dashboard, Instant Search & WP Dashboard Widget:** Review open threads right from your WordPress Dashboard homepage widget or jump into the full Annotations dashboard to filter by KPI or page, search across comments/replies/authors/devices, mark items read cleanly, bulk-delete (Administrators), and review actions in the paginated Activity Log.
* **Zero-Load Modular Dashboard (`Annotations → Modules`):** Switch optional modules such as the WP Dashboard Widget and Activity Log on or off anytime. Disabled modules load zero hooks or scripts so your site stays fast and lightweight.

### Need Client Access Without WordPress Logins?
The Free Core plugin includes unlimited pins, pages, and sites for your logged-in WordPress team (`edit_posts`). For agencies working with external clients, the optional **Shanuman Visual Annotation Pro** add-on (a separate plugin) unlocks passwordless **Magic Links**, **White-Label Agency Branding**, custom colours and typography/pin sizing, **Lost & Found** orphaned pin recovery, one-click UTF-8 **CSV Audit Exports**, password-protected page support, and the optional **Push-to-Talk Voice Dictation** add-on for mobile and desktop reviewers.

### Zero Bloat & 100% Self-Hosted
Every annotation stays privately inside your own WordPress database — never routed through third-party SaaS servers. The plugin is built with pure, native Vanilla JS and the native WordPress `wp.element` library, with zero heavy build tools, no Webpack, and no jQuery dependencies.

**Developer Note on Source Code:** The JavaScript in this plugin (frontend-overlay.js and admin-dashboard.js) is written entirely in native Vanilla JS utilising the native WordPress wp.element library directly. No build tools, Webpack, NPM, or minification processes are used. Development and raw source code can be found at: https://github.com/shanuman/shanuman-visual-annotation

== Installation ==

1. Upload the `shanuman-visual-annotation` folder to the `/wp-content/plugins/` directory, or install directly through the WordPress plugins screen.
2. Activate the plugin through the 'Plugins' screen in WordPress.
3. Log in as an Administrator or Editor.
4. Visit the frontend of your website and click the "Add Comment" button in the bottom right corner (or press `N`) to begin leaving visual feedback!

== Frequently Asked Questions ==

= Who can see and leave annotations? =
Only users who are logged in and have the `edit_posts` capability (Administrators and Editors) can see the annotation interface and leave feedback. Your regular website visitors will never see the pins, and zero frontend overlay scripts are loaded for logged-out visitors.

= Does it work with Elementor, Divi, Bricks, Gutenberg, and other page builders? =
Yes! Pins anchor to rendered DOM elements using semantic XPath and relative coordinates, so they work smoothly across Gutenberg, Elementor, Divi, Bricks, Beaver Builder, Oxygen, and custom themes. The overlay also automatically suppresses itself inside live visual builder previews so it never interferes with page editing.

= Is all feedback stored locally in my WordPress database? =
Yes — 100% self-hosted. All pins, threaded replies, priority flags, and Activity Log entries are stored natively in your WordPress database as private custom post data, giving you full privacy and zero external SaaS fees.

= Where do I manage all the feedback? =
View a live KPI summary and your latest open threads right on the main WordPress Dashboard widget, or click **Annotations** in your WordPress admin sidebar to access the full centralised management dashboard.

= Does this work on mobile? =
Yes! The annotation overlay, Quick-Jump list, and floating toolbars are fully responsive and work seamlessly on mobile and tablet devices.

== Screenshots ==

1. Frontend annotation overlay with element-anchored visual pins, priority badges, and floating toolbars.
2. Centralised WP Admin dashboard with personalised greeting, clickable KPI filters, instant search, page badges, and 3-level priority flags.
3. Live threaded discussion popup with aligned element highlighting, priority flag cycling, Approve, Copy Link, and Dashboard deep-link.
4. Focus Mode dimming to spotlight active visual pins and threads on busy page layouts.
5. Full-text paginated Activity Log recording every pin, reply, edit, and approval with full author attribution.
6. Zero-load Modular Dashboard (Annotations → Modules) with instant REST switches for Core widgets, Activity Log, Voice Dictation, and MCP AI Bridge.

== Changelog ==

= 1.1.3 =
* Standardised plugin header metadata (`Requires at least: 6.0`, `Plugin URI`, `Author: Shanuman Labs`, and open-source GitHub `Author URI`) and asset cache-busting versions for full suite parity with Shanuman Suite Pro.

= 1.1.2 =
* Added a native WordPress admin sidebar notification count bubble next to **Annotations** showing the live count of pending/unresolved annotation pins at a glance across wp-admin (fully compatible with Pro White-Label Agency Branding).
* Added `Requires at least` and `Requires PHP` plugin header metadata for WordPress.org compliance.

= 1.1.1 =
* Harmonised WP Admin page header, badge typography, and Modular Dashboard card styling across the Shanuman Labs plugin suite.
* Updated Modular Dashboard informational links to the unified `www.shanumanlabs.com` documentation and account portal.
* Improved frontend overlay pinning stability, REST guest-session handling, and WordPress 7.2 compatibility.

= 1.1.0 =
* Added the **Modules** dashboard (`Annotations → Modules`) with a zero-load module registry (`includes/class-modules.php`) and instant REST toggle switches (`POST /shanuman-va/v1/modules/toggle`).
* Made the **WP Dashboard Widget** and **Activity Audit Log** toggleable modules—when disabled, they stop recording and skip loading completely so your site stays razor-light.
* Added `shanuman_va_registered_modules`, `shanuman_va_after_enqueue_frontend`, `shanuman_va_module_toggled`, and `shanuman_va_hide_upsells` extensibility hooks for standalone add-ons such as Push-to-Talk Voice Dictation and Pro White-Label Mode.

= 1.0.7 =
* Forwarded `X-Shanuman-Guest-Session` fallback header natively on frontend REST requests for bulletproof Magic Link guest compatibility on managed Varnish/EasyWP hosting.
* Added extensible admin header, menu, and dashboard widget title filters for White-Label Agency Branding integrations.
* Refined responsive floating toolbar layout (`541px–820px`) to stay cleanly on a single row in split-screen and tablet viewports.

= 1.0.6 =
* Added native WordPress Admin Dashboard widget with clickable KPI tiles (Pending, Unread, Flagged, Approved) and a live list of the latest open threads.
* Added automatic device, viewport, browser, and OS context capture on new pins (displayed as context pills in frontend popups and dashboard cards, and searchable in the dashboard).
* Added floating Open Pin Counter & Quick-Jump popover on the frontend toolbar, 1-click Copy Link buttons on dashboard cards, and power-user keyboard shortcuts (`N`, `Shift+H`, `F`, `Esc`, `Ctrl/Cmd+Enter`).
* Redesigned admin dashboard with scoped CSS, personalised greeting, instant search bar, clickable KPI filters, aligned 2-row feedback cards, flush inline Post Reply composer, explicit Mark Read controls, branded confirmation modals, and page dropdown filtering.
* Added 3-level priority flag cycling (High, Medium, Low, Clear) with archived read-only priority badges on Approved pins and active-only Flagged KPI counts.
* Added same-tab bi-directional deep-linking between frontend pins (including Lost & Found drawer) and highlighted backend cards for Editors and Administrators.
* Renamed dimming control to Focus Mode On / Focus Mode Off (auto-disabling when adding comments), fixed bounding-box offset on relative-body themes, preserved reply drafts during syncs, and switched Activity Log entries to full untruncated text with real user display names.
* Security hardening: disabled public `/wp/v2/shanuman_pin` REST exposure, enforced server-side delete authorisation, bounded Activity Log storage (`1,500` entries), and added maximum feedback text length validation (`5,000` characters).

= 1.0.5 =
* Pin deep linking
* Add ESC keyboard shortcut to close window

= 1.0.4 =
* Remove client's ability to reset plugin
* Added lost pin warning if element is deleted.
* Modified alert to unread items to include new comments instead of just unread replies.

= 1.0.3 =
* Minor bug fixes.
* Added font-size injection from pro add-on.

= 1.0.2 =
* Minor bug fixes.
* Make front-end form element responsive.

= 1.0.1 =
* Minor bug fixes.

= 1.0.0 =
* Initial public release.