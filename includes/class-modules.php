<?php
/**
 * Modular Dashboard & Zero-Load Module Registry for Shanuman Visual Annotation.
 *
 * @package Shanuman_Visual_Annotation
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Shanuman_VA_Modules {

	const MODULES_OPTION = 'shanuman_va_enabled_modules';

	/**
	 * Returns all registered Core and add-on modules for the Modular Dashboard.
	 * Standalone add-ons register or upgrade cards via `shanuman_va_registered_modules`.
	 *
	 * @return array<string, array<string, mixed>>
	 */
	public static function get_registered_modules() {
		$pro_active   = class_exists( 'Shanuman_Visual_Annotation_Pro' );
		$pro_licensed = false;
		if ( $pro_active && method_exists( 'Shanuman_Visual_Annotation_Pro', 'get_instance' ) ) {
			$pro_inst     = Shanuman_Visual_Annotation_Pro::get_instance();
			$pro_licensed = method_exists( $pro_inst, 'is_license_active' ) && (bool) $pro_inst->is_license_active();
		}

		$modules = [
			'visual_pinning' => [
				'id'           => 'visual_pinning',
				'title'        => 'Visual Pinning & Replies',
				'description'  => 'Pin feedback directly onto any frontend element with threaded replies, priority flags, and orphan pin recovery.',
				'category'     => 'core',
				'icon'         => 'dashicons-location',
				'installed'    => true,
				'locked_on'    => true,
				'default'      => true,
				'settings_url' => admin_url( 'admin.php?page=shanuman-visual-annotations' ),
				'learn_url'    => '',
			],
			'dashboard_widget' => [
				'id'           => 'dashboard_widget',
				'title'        => 'WP Dashboard Widget',
				'description'  => 'Displays a live summary of pending, unread, flagged, and approved visual pins right on the main WordPress Dashboard.',
				'category'     => 'core',
				'icon'         => 'dashicons-dashboard',
				'installed'    => true,
				'locked_on'    => false,
				'default'      => true,
				'settings_url' => admin_url( 'index.php' ),
				'learn_url'    => '',
			],
			'activity_log' => [
				'id'           => 'activity_log',
				'title'        => $pro_active ? 'Activity Audit Log' : 'Activity Log',
				'description'  => $pro_active
					? 'Records every pin creation, status approval, reply, and deletion with one-click UTF-8 CSV Export available inside your Annotations dashboard.'
					: 'View-only paginated activity trail recording every pin creation, status approval, reply, and deletion inside your Annotations dashboard.',
				'category'     => 'core',
				'icon'         => 'dashicons-list-view',
				'installed'    => true,
				'locked_on'    => false,
				'default'      => true,
				'settings_url' => admin_url( 'admin.php?page=shanuman-visual-annotations' ),
				'learn_url'    => '',
			],
			'pro_agency_suite' => [
				'id'           => 'pro_agency_suite',
				'title'        => 'Pro Agency Suite',
				'description'  => 'Passwordless client Magic Links, full White-Label branding, custom colour themes, and one-click UTF-8 CSV audit exports.',
				'category'     => 'agency',
				'icon'         => 'dashicons-awards',
				'installed'    => $pro_active,
				'locked_on'    => $pro_active,
				'default'      => $pro_active,
				'settings_url' => $pro_active ? admin_url( 'admin.php?page=shanuman-va-pro-settings' ) : '',
				'learn_url'    => 'https://www.shanumanlabs.com/visual-annotation/pricing/',
			],
			'voice_directives' => [
				'id'           => 'voice_directives',
				'title'        => 'Push-to-Talk Voice Dictation',
				'description'  => $pro_licensed
					? 'Included with your Pro licence! Download the lightweight Push-to-Talk Voice add-on ZIP from your account to enable mobile & desktop dictation.'
					: 'Ultra-light, reliable mobile & desktop tap-to-speak dictation for pin comments and replies—included with Shanuman Visual Annotation Pro.',
				'category'     => 'voice_ai',
				'icon'         => 'dashicons-microphone',
				'installed'    => false,
				'locked_on'    => false,
				'default'      => false,
				'badge_label'  => $pro_licensed ? 'Included with Pro' : 'Pro Add-On',
				'learn_label'  => $pro_licensed ? 'Download in Account' : 'Learn More',
				'addon_hint'   => $pro_licensed ? 'Free Pro Download' : 'Separate Plugin',
				'settings_url' => '',
				'learn_url'    => $pro_licensed ? 'https://www.shanumanlabs.com/account/' : 'https://www.shanumanlabs.com/visual-annotation/pricing/',
			],
			'mcp_bridge' => [
				'id'           => 'mcp_bridge',
				'title'        => 'WordPress MCP AI Bridge',
				'description'  => $pro_licensed
					? 'Connect Antigravity, Claude, or Cursor directly to your live visual annotations over authenticated MCP JSON-RPC 2.0. Download the lightweight add-on ZIP from your account.'
					: 'Authenticated MCP JSON-RPC 2.0 server letting agency developers in AI IDEs read, triage, reply to, and approve client pins directly—available with Pro.',
				'category'     => 'voice_ai',
				'icon'         => 'dashicons-rest-api',
				'installed'    => false,
				'locked_on'    => false,
				'default'      => false,
				'badge_label'  => $pro_licensed ? 'Included with Pro' : 'Pro Add-On',
				'learn_label'  => $pro_licensed ? 'Download in Account' : 'Learn More',
				'addon_hint'   => $pro_licensed ? 'Pro Add-On Download' : 'Separate Plugin',
				'settings_url' => '',
				'learn_url'    => $pro_licensed ? 'https://www.shanumanlabs.com/account/' : 'https://www.shanumanlabs.com/visual-annotation/pricing/',
			],
			'webhooks_team_sync' => [
				'id'           => 'webhooks_team_sync',
				'title'        => 'Webhooks & Team Sync',
				'description'  => 'Route live pin alerts and status updates to Slack, Microsoft Teams, Jira, ClickUp, Asana, and Custom Signed Webhooks (Make, Zapier, n8n)—with individual per-platform switches inside one lightweight add-on.',
				'category'     => 'agency',
				'icon'         => 'dashicons-share',
				'installed'    => false,
				'locked_on'    => false,
				'default'      => false,
				'badge_label'  => 'Coming Soon',
				'learn_label'  => 'Learn More',
				'addon_hint'   => 'Upcoming Add-On',
				'settings_url' => '',
				'learn_url'    => 'https://www.shanumanlabs.com/visual-annotation/pricing/',
			],
		];

		$modules = apply_filters( 'shanuman_va_registered_modules', $modules );
		return is_array( $modules ) ? $modules : [];
	}

	/**
	 * Checks whether a module is currently enabled. Disabled or uninstalled modules return false
	 * so their hooks and assets are never loaded.
	 *
	 * @param string $module_id Module identifier.
	 * @return bool
	 */
	public static function is_module_enabled( $module_id ) {
		$modules = self::get_registered_modules();
		if ( ! isset( $modules[ $module_id ] ) || ! is_array( $modules[ $module_id ] ) ) {
			return false;
		}
		$mod = $modules[ $module_id ];
		if ( empty( $mod['installed'] ) ) {
			return false;
		}
		if ( ! empty( $mod['locked_on'] ) ) {
			return true;
		}
		$saved = get_option( self::MODULES_OPTION, [] );
		if ( is_array( $saved ) && array_key_exists( $module_id, $saved ) ) {
			return (bool) $saved[ $module_id ];
		}
		return ! empty( $mod['default'] );
	}

	/**
	 * Handles POST /shanuman-va/v1/modules/toggle for administrators.
	 *
	 * @param \WP_REST_Request             $request REST request.
	 * @param \Shanuman_Visual_Annotation  $core    Core plugin instance.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public static function handle_toggle_request( $request, $core ) {
		$module_id = sanitize_key( (string) $request->get_param( 'module_id' ) );
		$modules   = self::get_registered_modules();
		if ( '' === $module_id || ! isset( $modules[ $module_id ] ) ) {
			return new \WP_Error( 'invalid_module', 'Unknown module identifier.', [ 'status' => 400 ] );
		}
		$mod = $modules[ $module_id ];
		if ( empty( $mod['installed'] ) ) {
			return new \WP_Error( 'module_not_installed', 'This add-on module must be installed before it can be toggled.', [ 'status' => 400 ] );
		}
		if ( ! empty( $mod['locked_on'] ) ) {
			return new \WP_Error( 'module_locked', 'This core module is always active and cannot be disabled.', [ 'status' => 400 ] );
		}

		$enabled = rest_sanitize_boolean( $request->get_param( 'enabled' ) );
		$saved   = get_option( self::MODULES_OPTION, [] );
		if ( ! is_array( $saved ) ) {
			$saved = [];
		}
		$saved[ $module_id ] = (bool) $enabled;
		update_option( self::MODULES_OPTION, $saved, true );

		do_action( 'shanuman_va_module_toggled', $module_id, (bool) $enabled );

		$user  = wp_get_current_user();
		$actor = ( $user && $user->ID ) ? ( $user->display_name ?: $user->user_login ) : 'Administrator';
		$state = $enabled ? 'enabled' : 'disabled';
		$title = isset( $mod['title'] ) ? (string) $mod['title'] : $module_id;
		if ( $core && method_exists( $core, 'log_action' ) ) {
			$core->log_action( "Module '{$title}' {$state} by {$actor}." );
		}

		return rest_ensure_response( [
			'success'   => true,
			'module_id' => $module_id,
			'enabled'   => (bool) $enabled,
		] );
	}

	/**
	 * Renders the Rank Math-style Modules management screen.
	 */
	public static function render_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$modules      = self::get_registered_modules();
		$hide_upsells = (bool) apply_filters( 'shanuman_va_hide_upsells', false );
		$heading      = (string) apply_filters( 'shanuman_va_menu_page_title', 'Shanuman Visual Annotation' );
		$rest_toggle  = esc_url_raw( rest_url( 'shanuman-va/v1/modules/toggle' ) );
		$rest_nonce   = wp_create_nonce( 'wp_rest' );
		$active_count = 0;

		foreach ( $modules as $id => $mod ) {
			if ( self::is_module_enabled( $id ) ) {
				$active_count++;
			}
		}
		?>
		<div class="wrap shanuman-va-admin-wrap shanuman-va-modules-wrap">
			<div class="shanuman-va-page-header">
				<div class="shanuman-va-header-brand">
					<span class="shanuman-va-header-pin" aria-hidden="true"></span>
					<div>
						<h1 class="sva-modules-title"><?php echo esc_html( $heading ); ?> &mdash; Modules</h1>
						<p class="sva-modules-subtitle">
							Switch modules on or off anytime. Disabled modules load zero PHP hooks or frontend scripts so your site stays razor-light.
						</p>
					</div>
				</div>
				<div class="sva-modules-meta">
					<span class="sva-modules-active-pill" data-sva-active-count><?php echo (int) $active_count; ?> Active</span>
				</div>
			</div>

			<div class="sva-modules-filters" role="tablist" aria-label="Filter modules by category">
				<button type="button" class="sva-mod-filter is-active" data-sva-mod-filter="all" role="tab" aria-selected="true">All Modules</button>
				<button type="button" class="sva-mod-filter" data-sva-mod-filter="core" role="tab" aria-selected="false">Core</button>
				<button type="button" class="sva-mod-filter" data-sva-mod-filter="agency" role="tab" aria-selected="false">Agency &amp; Pro</button>
				<button type="button" class="sva-mod-filter" data-sva-mod-filter="voice_ai" role="tab" aria-selected="false">Voice &amp; AI</button>
			</div>

			<div class="sva-modules-toast" data-sva-modules-toast role="status" aria-live="polite" hidden></div>

			<div class="sva-modules-grid">
				<?php foreach ( $modules as $id => $mod ) :
					$installed = ! empty( $mod['installed'] );
					if ( ! $installed && $hide_upsells ) {
						continue;
					}
					$locked_on    = ! empty( $mod['locked_on'] );
					$enabled      = self::is_module_enabled( $id );
					$category     = sanitize_key( (string) ( $mod['category'] ?? 'core' ) );
					$icon         = sanitize_html_class( (string) ( $mod['icon'] ?? 'dashicons-admin-plugins' ) );
					$title        = (string) ( $mod['title'] ?? $id );
					$description  = (string) ( $mod['description'] ?? '' );
					$settings_url = ! empty( $mod['settings_url'] ) ? (string) $mod['settings_url'] : '';
					$learn_url    = ! empty( $mod['learn_url'] ) ? (string) $mod['learn_url'] : '';
					$badge_label  = ! empty( $mod['badge_label'] ) ? (string) $mod['badge_label'] : 'Add-On';
					$learn_label  = ! empty( $mod['learn_label'] ) ? (string) $mod['learn_label'] : 'Learn More';
					$addon_hint   = ! empty( $mod['addon_hint'] ) ? (string) $mod['addon_hint'] : 'Separate Plugin';

					$card_classes = 'sva-module-card';
					if ( $enabled ) {
						$card_classes .= ' is-enabled';
					} elseif ( ! $installed ) {
						$card_classes .= ' is-addon';
					}
				?>
					<article class="<?php echo esc_attr( $card_classes ); ?>" data-sva-module-card="<?php echo esc_attr( $id ); ?>" data-sva-module-cat="<?php echo esc_attr( $category ); ?>">
						<div class="sva-module-top">
							<span class="sva-module-icon" aria-hidden="true">
								<span class="dashicons <?php echo esc_attr( $icon ); ?>"></span>
							</span>
							<div class="sva-module-badges">
								<?php if ( ! $installed ) : ?>
									<span class="sva-mod-badge sva-mod-badge-addon"><?php echo esc_html( $badge_label ); ?></span>
								<?php elseif ( $locked_on ) : ?>
									<span class="sva-mod-badge sva-mod-badge-core">Always Active</span>
								<?php else : ?>
									<span class="sva-mod-badge <?php echo $enabled ? 'sva-mod-badge-on' : 'sva-mod-badge-off'; ?>" data-sva-mod-status>
										<?php echo $enabled ? 'Active' : 'Inactive'; ?>
									</span>
								<?php endif; ?>
							</div>
						</div>

						<div class="sva-module-body">
							<h3><?php echo esc_html( $title ); ?></h3>
							<p><?php echo esc_html( $description ); ?></p>
						</div>

						<div class="sva-module-foot">
							<div class="sva-module-links">
								<?php if ( $installed && '' !== $settings_url ) : ?>
									<a href="<?php echo esc_url( $settings_url ); ?>" class="sva-mod-link">Open &rarr;</a>
								<?php elseif ( ! $installed && '' !== $learn_url ) : ?>
									<a href="<?php echo esc_url( $learn_url ); ?>" class="sva-mod-link sva-mod-link-ext" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $learn_label ); ?> &rarr;</a>
								<?php endif; ?>
							</div>

							<div class="sva-module-control">
								<?php if ( $installed && ! $locked_on ) : ?>
									<label class="sva-switch" title="<?php echo esc_attr( 'Toggle ' . $title ); ?>">
										<input
											type="checkbox"
											class="sva-switch-input"
											data-sva-module-toggle="<?php echo esc_attr( $id ); ?>"
											data-sva-module-title="<?php echo esc_attr( $title ); ?>"
											<?php checked( $enabled ); ?>
										/>
										<span class="sva-switch-slider" aria-hidden="true"></span>
									</label>
								<?php elseif ( $locked_on ) : ?>
									<span class="sva-mod-locked-label">Core</span>
								<?php else : ?>
									<span class="sva-mod-addon-hint"><?php echo esc_html( $addon_hint ); ?></span>
								<?php endif; ?>
							</div>
						</div>
					</article>
				<?php endforeach; ?>
			</div>
		</div>

		<script>
		(function () {
			var toggleEndpoint = <?php echo wp_json_encode( $rest_toggle ); ?>;
			var restNonce = <?php echo wp_json_encode( $rest_nonce ); ?>;
			var toastEl = document.querySelector('[data-sva-modules-toast]');
			var activeCountEl = document.querySelector('[data-sva-active-count]');
			var toastTimer = null;

			function showToast(msg, isError) {
				if (!toastEl) return;
				toastEl.textContent = msg;
				toastEl.className = 'sva-modules-toast' + (isError ? ' is-error' : ' is-success');
				toastEl.hidden = false;
				clearTimeout(toastTimer);
				toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3200);
			}

			function refreshActiveCount() {
				if (!activeCountEl) return;
				var total = document.querySelectorAll('.sva-module-card.is-enabled').length;
				activeCountEl.textContent = total + ' Active';
			}

			document.querySelectorAll('[data-sva-mod-filter]').forEach(function (btn) {
				btn.addEventListener('click', function () {
					var cat = btn.getAttribute('data-sva-mod-filter');
					document.querySelectorAll('[data-sva-mod-filter]').forEach(function (b) {
						var active = (b === btn);
						b.classList.toggle('is-active', active);
						b.setAttribute('aria-selected', active ? 'true' : 'false');
					});
					document.querySelectorAll('[data-sva-module-card]').forEach(function (card) {
						var match = (cat === 'all' || card.getAttribute('data-sva-module-cat') === cat);
						card.style.display = match ? '' : 'none';
					});
				});
			});

			document.querySelectorAll('[data-sva-module-toggle]').forEach(function (input) {
				input.addEventListener('change', function () {
					var moduleId = input.getAttribute('data-sva-module-toggle');
					var title = input.getAttribute('data-sva-module-title') || moduleId;
					var nextState = !!input.checked;
					var card = input.closest('[data-sva-module-card]');
					var badge = card ? card.querySelector('[data-sva-mod-status]') : null;

					input.disabled = true;
					fetch(toggleEndpoint, {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
							'X-WP-Nonce': restNonce
						},
						body: JSON.stringify({ module_id: moduleId, enabled: nextState })
					})
						.then(function (r) {
							return r.json().then(function (data) { return { ok: r.ok, data: data }; });
						})
						.then(function (res) {
							input.disabled = false;
							if (!res.ok || !res.data || !res.data.success) {
								input.checked = !nextState;
								showToast((res.data && res.data.message) ? res.data.message : 'Could not save module state.', true);
								return;
							}
							if (card) card.classList.toggle('is-enabled', nextState);
							if (badge) {
								badge.textContent = nextState ? 'Active' : 'Inactive';
								badge.className = 'sva-mod-badge ' + (nextState ? 'sva-mod-badge-on' : 'sva-mod-badge-off');
							}
							refreshActiveCount();
							showToast(title + ' ' + (nextState ? 'enabled.' : 'disabled.'), false);
						})
						.catch(function () {
							input.disabled = false;
							input.checked = !nextState;
							showToast('Network error while saving module state.', true);
						});
				});
			});
		})();
		</script>
		<?php
	}
}
