<?php
/**
 * Plugin Name: Shanuman Visual Annotation
 * Plugin URI: https://www.shanumanlabs.com/visual-annotation/
 * Description: Visual website feedback, client review & bug reporting for WordPress. Pin frontend comments onto any element with threaded replies & priority flags.
 * Version: 1.1.3
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: Shanuman Labs
 * Author URI: https://github.com/Shanuman/shanuman-visual-annotation
 * Text Domain: shanuman-visual-annotation
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once plugin_dir_path( __FILE__ ) . 'includes/class-modules.php';

class Shanuman_Visual_Annotation {

    private static $instance = null;

    const MAX_ACTIVITY_LOG_ENTRIES = 1500;
    const MAX_TEXT_LENGTH          = 5000;
    const MAX_XPATH_LENGTH         = 1000;
    const MAX_URL_LENGTH           = 500;
    const MAX_TITLE_LENGTH         = 300;
    const MODULES_OPTION           = Shanuman_VA_Modules::MODULES_OPTION;

    public static function get_registered_modules() {
        return Shanuman_VA_Modules::get_registered_modules();
    }

    public static function is_module_enabled( $module_id ) {
        return Shanuman_VA_Modules::is_module_enabled( $module_id );
    }

    public static function get_instance() {
        if ( null === self::$instance ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    private function __construct() {
        add_action( 'init', [ $this, 'register_cpt_and_meta' ] );
        add_action( 'wp_enqueue_scripts', [ $this, 'enqueue_frontend_assets' ] );
        add_action( 'rest_api_init', [ $this, 'register_api_endpoints' ] );
        add_action( 'admin_menu', [ $this, 'register_admin_menu' ] );
        add_action( 'admin_menu', [ $this, 'inject_pending_menu_bubble' ], 99 );
        add_action( 'wp_dashboard_setup', [ $this, 'register_wp_dashboard_widget' ] );
        add_action( 'admin_enqueue_scripts', [ $this, 'enqueue_admin_assets' ] );
        add_action( 'admin_init', [ $this, 'handle_reset_action' ] );
        add_action( 'transition_post_status', [ $this, 'log_post_status_change' ], 10, 3 );
        add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), [ $this, 'add_plugin_action_links' ] );
        add_filter( 'rest_post_dispatch', [ $this, 'add_rest_nocache_headers' ], 10, 3 );
        add_filter( 'script_loader_tag', [ $this, 'protect_script_tags_from_optimizers' ], 10, 2 );
    }

    public function add_rest_nocache_headers( $result, $server, $request ) {
        if ( $request instanceof \WP_REST_Request && 0 === strpos( (string) $request->get_route(), '/shanuman-va/v1' ) ) {
            if ( $result instanceof \WP_REST_Response ) {
                $result->header( 'Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0, private' );
                $result->header( 'Pragma', 'no-cache' );
                $result->header( 'X-LiteSpeed-Cache-Control', 'no-cache' );
            }
        }
        return $result;
    }

    public function protect_script_tags_from_optimizers( $tag, $handle ) {
        if ( in_array( $handle, [ 'shanuman-va-frontend', 'shanuman-va-admin-js' ], true ) && false === strpos( $tag, 'data-cfasync=' ) ) {
            $tag = preg_replace(
                '/<script\b/i',
                '<script data-cfasync="false" data-no-optimize="1" data-no-defer="1" data-pagespeed-no-defer',
                $tag,
                1
            );
        }
        return $tag;
    }

    public static function normalize_relative_url( $raw_url ) {
        $raw = trim( (string) $raw_url );
        if ( '' === $raw ) {
            return '/';
        }
        // Strip any scheme/host (including protocol-relative //evil.host) and keep only the relative path.
        if ( 0 === strpos( $raw, '//' ) ) {
            $parsed = wp_parse_url( 'https:' . $raw, PHP_URL_PATH );
            $path   = is_string( $parsed ) ? $parsed : '/';
        } elseif ( preg_match( '/^[a-zA-Z][a-zA-Z0-9+.-]*:/', $raw ) ) {
            $parsed = wp_parse_url( $raw, PHP_URL_PATH );
            $path   = is_string( $parsed ) ? $parsed : '/';
        } else {
            $parsed = wp_parse_url( $raw, PHP_URL_PATH );
            $path   = is_string( $parsed ) ? $parsed : $raw;
        }
        $path = rawurldecode( $path );
        $path = '/' . ltrim( preg_replace( '#/+#', '/', $path ), '/' );
        if ( '/' !== $path ) {
            $path = rtrim( $path, '/' ) . '/';
        }
        return $path;
    }

    public function add_plugin_action_links( $links ) {
        $custom_links = [
            '<a href="' . admin_url( 'admin.php?page=shanuman-visual-annotations' ) . '">Dashboard</a>',
            '<a href="' . admin_url( 'admin.php?page=shanuman-va-modules' ) . '">Modules</a>',
        ];
        return array_merge( $custom_links, $links );
    }

    private function format_user_display_name( $user ) {
        if ( ! $user || empty( $user->ID ) ) {
            return '';
        }
        $first = trim( (string) $user->first_name );
        $last  = trim( (string) $user->last_name );
        $full  = trim( $first . ' ' . $last );
        if ( '' !== $full ) {
            return $full;
        }
        if ( ! empty( $user->display_name ) ) {
            return (string) $user->display_name;
        }
        if ( ! empty( $user->nickname ) ) {
            return (string) $user->nickname;
        }
        return (string) $user->user_login;
    }

    private function get_current_actor_name( $request = null ) {
        $current_user = wp_get_current_user();
        if ( $current_user && $current_user->ID ) {
            return $this->format_user_display_name( $current_user );
        }
        return apply_filters( 'shanuman_va_guest_author_name', 'Guest Reviewer', $request );
    }

    private function format_log_text( $text ) {
        return trim( (string) preg_replace( '/\s+/', ' ', (string) $text ) );
    }

    private function text_length( $text ) {
        return function_exists( 'mb_strlen' ) ? mb_strlen( $text, 'UTF-8' ) : strlen( $text );
    }

    private function truncate_text( $text, $max_len ) {
        if ( $this->text_length( $text ) <= $max_len ) {
            return $text;
        }
        return function_exists( 'mb_substr' ) ? mb_substr( $text, 0, $max_len, 'UTF-8' ) : substr( $text, 0, $max_len );
    }

    public function log_action( $message ) {
        if ( ! self::is_module_enabled( 'activity_log' ) ) {
            return;
        }
        $logs = get_option( 'shanuman_va_activity_log', [] );
        if ( ! is_array( $logs ) ) {
            $logs = [];
        }
        $timestamp = current_time( 'Y-m-d H:i:s' );
        array_unshift( $logs, "[{$timestamp}] {$message}" );
        if ( count( $logs ) > self::MAX_ACTIVITY_LOG_ENTRIES ) {
            $logs = array_slice( $logs, 0, self::MAX_ACTIVITY_LOG_ENTRIES );
        }
        update_option( 'shanuman_va_activity_log', $logs, false );
    }

    public function log_post_status_change( $new_status, $old_status, $post ) {
        if ( $post->post_type !== 'shanuman_pin' ) return;
        if ( $old_status === 'publish' && $new_status === 'trash' ) {
            $actor = $this->get_current_actor_name();
            $this->log_action( "Feedback thread trashed (#{$post->ID}) by {$actor}." );
        }
    }

    public function handle_reset_action() {
        if ( isset( $_POST['shanuman_va_reset_plugin_submit'] ) ) {
            if ( ! isset( $_POST['shanuman_va_reset_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['shanuman_va_reset_nonce'] ) ), 'shanuman_va_reset_action_nonce' ) ) {
                return;
            }
            if ( current_user_can( 'manage_options' ) ) {
                $annotations = get_posts( [
                    'post_type'      => 'shanuman_pin',
                    'posts_per_page' => -1,
                    'post_status'    => 'any',
                ] );
                foreach ( $annotations as $ann ) {
                    wp_delete_post( $ann->ID, true );
                }
                update_option( 'shanuman_va_activity_log', [], false );
                do_action( 'shanuman_va_after_plugin_reset' );

                $actor = $this->get_current_actor_name();
                $this->log_action( "Plugin data wiped and factory reset executed by {$actor}." );
                add_settings_error( 'shanuman_va_messages', 'shanuman_va_reset_success', 'All annotations, settings, and feedback threads have been permanently wiped.', 'updated' );
            }
        }
    }

    public function render_admin_dashboard_content() {
        if ( ! current_user_can( 'edit_posts' ) ) return;
        settings_errors( 'shanuman_va_messages' );
        
        $show_activity_log = self::is_module_enabled( 'activity_log' );
        $activity_logs     = $show_activity_log ? get_option( 'shanuman_va_activity_log', [] ) : [];
        if ( ! is_array( $activity_logs ) ) {
            $activity_logs = [];
        }
        $per_page      = 20;
        $total_logs    = count( $activity_logs );
        $total_pages   = max( 1, ceil( $total_logs / $per_page ) );
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended
        $current_page  = isset( $_GET['log_page'] ) ? max( 1, min( $total_pages, absint( $_GET['log_page'] ) ) ) : 1;
        $offset        = ( $current_page - 1 ) * $per_page;
        $paged_logs    = $show_activity_log ? array_slice( $activity_logs, $offset, $per_page ) : [];
        $current_user  = wp_get_current_user();
        $first_name    = ! empty( $current_user->first_name )
            ? $current_user->first_name
            : ( ! empty( $current_user->display_name ) ? explode( ' ', trim( $current_user->display_name ) )[0] : '' );
        $header_logo_html = apply_filters(
            'shanuman_va_header_brand_logo_html',
            '<span class="shanuman-va-header-pin" aria-hidden="true"></span>'
        );
        $default_badge = 'Core v1.1.3' . ( class_exists( 'Shanuman_Visual_Annotation_Pro' ) ? ' + Pro Active' : '' );
        $version_badge = apply_filters( 'shanuman_va_header_version_badge', $default_badge );
        $dashboard_sub = apply_filters( 'shanuman_va_dashboard_subtitle', 'Here are your items for today.' );
        ?>
        <div class="wrap shanuman-va-admin-wrap">
            <div class="shanuman-va-page-header">
                <div class="shanuman-va-header-brand">
                    <?php echo wp_kses_post( $header_logo_html ); ?>
                    <div>
                        <h1><?php echo $first_name ? 'Hello, ' . esc_html( $first_name ) . '!' : 'Welcome back!'; ?></h1>
                        <p><?php echo esc_html( $dashboard_sub ); ?></p>
                    </div>
                </div>
                <?php if ( '' !== trim( (string) $version_badge ) ) : ?>
                    <span class="shanuman-va-version-pill">
                        <span class="shanuman-va-version-dot"></span>
                        <?php echo esc_html( $version_badge ); ?>
                    </span>
                <?php endif; ?>
            </div>

            <div id="shanuman-va-admin-app"><p>Loading dashboard...</p></div>

            <?php if ( $show_activity_log ) : ?>
            <div class="shanuman-va-section-card">
                <div class="shanuman-va-section-head">
                    <h2><?php echo esc_html( apply_filters( 'shanuman_va_activity_log_heading', class_exists( 'Shanuman_Visual_Annotation_Pro' ) ? 'Activity Audit Log (CSV Export Available)' : 'Activity Log (View-Only)' ) ); ?></h2>
                    <?php do_action( 'shanuman_va_activity_log_header' ); ?>
                </div>
                <div class="shanuman-va-log-box">
                    <?php if ( empty( $paged_logs ) ) : ?>
                        <span style="color: #64748b;">No activity logged yet.</span>
                    <?php else : ?>
                        <?php foreach ( $paged_logs as $log ) : ?>
                            <div class="shanuman-va-log-entry"><?php echo esc_html( $log ); ?></div>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </div>

                <?php if ( $total_pages > 1 ) : ?>
                    <div class="tablenav bottom shanuman-va-log-pagination" style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px; height: auto;">
                        <div class="displaying-num" style="color: #64748b; font-size: 12px;">
                            <?php echo esc_html( sprintf( 'Showing %d–%d of %d entries', $offset + 1, min( $offset + $per_page, $total_logs ), $total_logs ) ); ?>
                        </div>
                        <div class="tablenav-pages" style="display: flex; gap: 6px; align-items: center;">
                            <?php if ( $current_page > 1 ) : ?>
                                <a class="shanuman-va-btn shanuman-va-btn-sm" href="<?php echo esc_url( add_query_arg( 'log_page', $current_page - 1 ) ); ?>">&laquo; Previous</a>
                            <?php endif; ?>
                            <span style="font-size: 12px; padding: 0 6px; color: #475569;">
                                Page <?php echo esc_html( $current_page ); ?> of <?php echo esc_html( $total_pages ); ?>
                            </span>
                            <?php if ( $current_page < $total_pages ) : ?>
                                <a class="shanuman-va-btn shanuman-va-btn-sm" href="<?php echo esc_url( add_query_arg( 'log_page', $current_page + 1 ) ); ?>">Next &raquo;</a>
                            <?php endif; ?>
                        </div>
                    </div>
                <?php endif; ?>
            </div>
            <?php endif; ?>

            <?php if ( current_user_can( 'manage_options' ) ) : ?>
                <div class="shanuman-va-section-card shanuman-va-danger-card">
                    <div class="shanuman-va-section-head" style="margin-bottom: 8px;">
                        <h2 style="color: #991b1b !important;">Danger Zone / Reset Plugin</h2>
                    </div>
                    <p style="margin: 0 0 14px; color: #64748b; font-size: 13px;">Permanently delete all annotation records, activity logs, and Pro settings. This action cannot be undone.</p>
                    <form id="shanuman-va-reset-form" method="post" action="">
                        <?php wp_nonce_field( 'shanuman_va_reset_action_nonce', 'shanuman_va_reset_nonce' ); ?>
                        <input type="hidden" name="shanuman_va_reset_plugin_submit" value="true" />
                        <button type="submit" name="shanuman_va_reset_btn" class="shanuman-va-btn shanuman-va-btn-danger">Delete All Data &amp; Reset Plugin</button>
                    </form>
                </div>

                <div id="shanuman-va-reset-modal" class="shanuman-va-modal-backdrop" style="display: none;" role="dialog" aria-modal="true" aria-labelledby="shanuman-va-reset-modal-title">
                    <div class="shanuman-va-modal-card">
                        <div class="shanuman-va-modal-head">
                            <span class="shanuman-va-modal-icon" aria-hidden="true">!</span>
                            <h3 id="shanuman-va-reset-modal-title">Reset Plugin &amp; Wipe All Data?</h3>
                        </div>
                        <p class="shanuman-va-modal-msg">Are you absolutely sure you want to permanently wipe all annotation records, replies, activity logs, and Pro settings? This action cannot be undone.</p>
                        <div class="shanuman-va-modal-actions">
                            <button type="button" id="shanuman-va-reset-cancel" class="shanuman-va-btn">Cancel</button>
                            <button type="button" id="shanuman-va-reset-confirm" class="shanuman-va-btn shanuman-va-btn-danger">Delete All Data</button>
                        </div>
                    </div>
                </div>
                <script>
                ( function() {
                    var form = document.getElementById( 'shanuman-va-reset-form' );
                    var modal = document.getElementById( 'shanuman-va-reset-modal' );
                    var cancelBtn = document.getElementById( 'shanuman-va-reset-cancel' );
                    var confirmBtn = document.getElementById( 'shanuman-va-reset-confirm' );
                    if ( ! form || ! modal ) {
                        return;
                    }
                    function closeModal() {
                        modal.style.display = 'none';
                    }
                    form.addEventListener( 'submit', function( e ) {
                        if ( form.dataset.confirmed === '1' ) {
                            return;
                        }
                        e.preventDefault();
                        modal.style.display = 'flex';
                    } );
                    if ( cancelBtn ) {
                        cancelBtn.addEventListener( 'click', closeModal );
                    }
                    if ( confirmBtn ) {
                        confirmBtn.addEventListener( 'click', function() {
                            form.dataset.confirmed = '1';
                            form.submit();
                        } );
                    }
                    modal.addEventListener( 'click', function( e ) {
                        if ( e.target === modal ) {
                            closeModal();
                        }
                    } );
                    document.addEventListener( 'keydown', function( e ) {
                        if ( e.key === 'Escape' && modal.style.display === 'flex' ) {
                            closeModal();
                        }
                    } );
                } )();
                </script>
            <?php endif; ?>
        </div>
        <?php
    }

    public function register_cpt_and_meta() {
        register_post_type( 'shanuman_pin', [
            'label'               => 'Annotations',
            'public'              => false,
            'show_ui'             => false,
            'exclude_from_search' => true,
            'publicly_queryable'  => false,
            'supports'            => [ 'title', 'editor', 'author' ],
            'show_in_rest'        => false,
        ] );

        $meta_keys = apply_filters( 'shanuman_va_registered_meta_keys', [
            '_shanuman_va_coord_x'      => 'number',
            '_shanuman_va_coord_y'      => 'number',
            '_shanuman_va_rel_x'        => 'number',
            '_shanuman_va_rel_y'        => 'number',
            '_shanuman_va_target_xpath' => 'string',
            '_shanuman_va_url'          => 'string',
            '_shanuman_va_page_title'   => 'string',
            '_shanuman_va_status'       => 'string',
            '_shanuman_va_flagged'      => 'string',
        ] );

        foreach ( $meta_keys as $key => $type ) {
            register_post_meta( 'shanuman_pin', $key, [
                'type'         => $type,
                'single'       => true,
                'show_in_rest' => false,
            ] );
        }
    }

    public function api_permission_check( $request ) {
        $has_access = apply_filters( 'shanuman_va_api_permission', current_user_can( 'edit_posts' ), $request );
        if ( is_wp_error( $has_access ) ) {
            return $has_access;
        }
        if ( ! $has_access ) return false;

        $pin_id = $request->get_param( 'id' );
        if ( $pin_id ) {
            $post = get_post( $pin_id );
            if ( ! $post || $post->post_type !== 'shanuman_pin' ) return false;
        }
        return true;
    }

    public function register_api_endpoints() {
        $namespace = 'shanuman-va/v1';
        $route     = '/annotations';

        register_rest_route( $namespace, $route, [
            [
                'methods'             => \WP_REST_Server::READABLE,
                'callback'            => [ $this, 'get_annotations' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'create_annotation' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)', [
            [
                'methods'             => \WP_REST_Server::DELETABLE,
                'callback'            => [ $this, 'delete_annotation' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/replies', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'add_annotation_reply' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/approve', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'approve_annotation' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/reopen', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'reopen_annotation' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/flag', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'toggle_flag' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/replies/(?P<reply_id>[a-zA-Z0-9_-]+)', [
            [
                'methods'             => \WP_REST_Server::EDITABLE,
                'callback'            => [ $this, 'update_annotation_reply' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
            [
                'methods'             => \WP_REST_Server::DELETABLE,
                'callback'            => [ $this, 'delete_annotation_reply' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );

        register_rest_route( $namespace, $route . '/(?P<id>\d+)/replies/(?P<reply_id>[a-zA-Z0-9_-]+)/seen', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'mark_reply_seen' ],
                'permission_callback' => [ $this, 'api_permission_check' ],
            ],
        ] );
		// Endpoint for marking the parent pin (and optionally all replies) as seen
		register_rest_route( $namespace, $route . '/(?P<id>\d+)/seen', [
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'mark_pin_seen' ],
				'permission_callback' => [ $this, 'api_permission_check' ],
			],
		] );

        // Atomic bulk-delete endpoint for admins (avoids parallel request bursts with WAFs like Defender Pro)
        register_rest_route( $namespace, $route . '/bulk-delete', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'bulk_delete_annotations' ],
                'permission_callback' => function () {
                    return current_user_can( 'manage_options' );
                },
            ],
        ] );

        // Modular Dashboard toggle endpoint (admins only)
        register_rest_route( $namespace, '/modules/toggle', [
            [
                'methods'             => \WP_REST_Server::CREATABLE,
                'callback'            => [ $this, 'toggle_module' ],
                'permission_callback' => function () {
                    return current_user_can( 'manage_options' );
                },
            ],
        ] );

        do_action( 'shanuman_va_register_rest_routes', $namespace, $route, $this );
    }

    public function toggle_module( $request ) {
        return Shanuman_VA_Modules::handle_toggle_request( $request, $this );
    }

    public static function normalize_priority( $raw ) {
        $val = strtolower( trim( (string) $raw ) );
        if ( 'true' === $val || 'high' === $val ) {
            return 'high';
        }
        if ( 'medium' === $val ) {
            return 'medium';
        }
        if ( 'low' === $val ) {
            return 'low';
        }
        return 'none';
    }

    public function get_annotations( $request ) {
        $meta_query    = [];
        $show_resolved = $request->get_param( 'show_resolved' ) === 'true';

        if ( $request->get_param( 'context' ) !== 'admin' && ! $show_resolved ) {
            $meta_query[] = [
                'relation' => 'OR',
                [ 'key' => '_shanuman_va_status', 'compare' => 'NOT EXISTS' ],
                [ 'key' => '_shanuman_va_status', 'value' => 'approved', 'compare' => '!=' ],
            ];
        }

        $requested_url = $request->get_param( 'url' );
        if ( ! empty( $requested_url ) ) {
            $sanitized_raw = sanitize_text_field( (string) $requested_url );
            $normalized    = self::normalize_relative_url( $sanitized_raw );
            $unslashed     = '/' === $normalized ? '/' : rtrim( $normalized, '/' );
            $url_variants  = array_values( array_unique( array_filter( [ $sanitized_raw, $normalized, $unslashed ] ) ) );
            $meta_query[]  = [
                'key'     => '_shanuman_va_url',
                'value'   => $url_variants,
                'compare' => 'IN',
            ];
        }

        $args = [
            'post_type'      => 'shanuman_pin',
            'posts_per_page' => -1,
            'post_status'    => 'any',
        ];

        if ( ! empty( $meta_query ) ) {
            // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Scoped to relative page URL meta lookup.
            $args['meta_query'] = $meta_query;
        }

        $annotations = get_posts( $args );
        $data        = [];

		foreach ( $annotations as $post ) {
			$replies = get_post_meta( $post->ID, '_shanuman_va_replies', true ) ?: [];
			if ( is_array( $replies ) ) {
				foreach ( $replies as $idx => $rep ) {
					$rep_uid = isset( $rep['user_id'] ) ? (int) $rep['user_id'] : 0;
					if ( $rep_uid > 0 ) {
						$rep_user = get_userdata( $rep_uid );
						if ( $rep_user ) {
							$replies[ $idx ]['author_name'] = $this->format_user_display_name( $rep_user );
						}
					}
					if ( isset( $rep['content'] ) ) {
						$replies[ $idx ]['content'] = html_entity_decode( (string) $rep['content'], ENT_QUOTES | ENT_HTML5, 'UTF-8' );
					}
				}
			}
			$author = get_userdata( $post->post_author );

			$guest_name = get_post_meta( $post->ID, '_shanuman_va_guest_name', true );
			if ( empty( $guest_name ) ) {
				$guest_name = 'Guest Reviewer';
			}

			$author_name = $author ? $this->format_user_display_name( $author ) : $guest_name;

			$item = [
				'id'          => $post->ID,
				'author_id'   => (int) $post->post_author,
				'author_name' => $author_name,
				'date'        => mysql2date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $post->post_date ),
				'comment'     => html_entity_decode( (string) $post->post_content, ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
				'replies'     => $replies,
				'seen_by'     => get_post_meta( $post->ID, '_shanuman_va_seen_by', true ) ?: [], // <-- NEW
				'xpath'       => get_post_meta( $post->ID, '_shanuman_va_target_xpath', true ),
				'percentX'    => get_post_meta( $post->ID, '_shanuman_va_rel_x', true ),
				'percentY'    => get_post_meta( $post->ID, '_shanuman_va_rel_y', true ),
				'url'         => get_post_meta( $post->ID, '_shanuman_va_url', true ),
				'page_title'  => get_post_meta( $post->ID, '_shanuman_va_page_title', true ),
				'status'      => get_post_meta( $post->ID, '_shanuman_va_status', true ),
				'priority'    => self::normalize_priority( get_post_meta( $post->ID, '_shanuman_va_flagged', true ) ),
				'flagged'     => 'none' !== self::normalize_priority( get_post_meta( $post->ID, '_shanuman_va_flagged', true ) ),
				'env'         => get_post_meta( $post->ID, '_shanuman_va_env_meta', true ) ?: null,
			];

			$data[] = apply_filters( 'shanuman_va_annotation_response_item', $item, $post );
		}

        return rest_ensure_response( $data );
    }

    public function create_annotation( $request ) {
        $comment    = sanitize_textarea_field( (string) $request->get_param( 'comment' ) );
        $xpath      = $this->truncate_text( sanitize_text_field( (string) $request->get_param( 'xpath' ) ), self::MAX_XPATH_LENGTH );
        $percentX   = floatval( $request->get_param( 'percentX' ) );
        $percentY   = floatval( $request->get_param( 'percentY' ) );
        $url        = $this->truncate_text( self::normalize_relative_url( sanitize_text_field( (string) $request->get_param( 'url' ) ) ), self::MAX_URL_LENGTH );
        $page_title = $this->truncate_text( sanitize_text_field( (string) $request->get_param( 'page_title' ) ), self::MAX_TITLE_LENGTH );

        if ( '' === trim( $comment ) ) {
            return new \WP_Error( 'empty_comment', 'Feedback comment cannot be empty.', [ 'status' => 400 ] );
        }
        if ( $this->text_length( $comment ) > self::MAX_TEXT_LENGTH ) {
            return new \WP_Error( 'comment_too_long', 'Feedback comment cannot exceed 5,000 characters.', [ 'status' => 400 ] );
        }

        $post_id = wp_insert_post( [
            'post_title'   => 'Pin on ' . wp_date( 'M j, Y H:i' ),
            'post_content' => $comment,
            'post_type'    => 'shanuman_pin',
            'post_status'  => 'publish',
            'post_author'  => get_current_user_id(),
        ] );

        if ( is_wp_error( $post_id ) || $post_id === 0 ) {
            return new \WP_Error( 'db_insert_error', 'Could not save annotation.', [ 'status' => 500 ] );
        }

        update_post_meta( $post_id, '_shanuman_va_target_xpath', $xpath );
        update_post_meta( $post_id, '_shanuman_va_rel_x', $percentX );
        update_post_meta( $post_id, '_shanuman_va_rel_y', $percentY );
        update_post_meta( $post_id, '_shanuman_va_url', $url );
        update_post_meta( $post_id, '_shanuman_va_page_title', $page_title );
        update_post_meta( $post_id, '_shanuman_va_status', 'saved' );
        update_post_meta( $post_id, '_shanuman_va_flagged', 'false' );
		update_post_meta( $post_id, '_shanuman_va_seen_by', [ get_current_user_id() ] ); // NEW

        $raw_env = $request->get_param( 'env' );
        if ( is_array( $raw_env ) ) {
            $env_meta = [
                'device'   => $this->truncate_text( sanitize_text_field( (string) ( $raw_env['device'] ?? '' ) ), 16 ),
                'viewport' => $this->truncate_text( sanitize_text_field( (string) ( $raw_env['viewport'] ?? '' ) ), 24 ),
                'browser'  => $this->truncate_text( sanitize_text_field( (string) ( $raw_env['browser'] ?? '' ) ), 24 ),
                'os'       => $this->truncate_text( sanitize_text_field( (string) ( $raw_env['os'] ?? '' ) ), 24 ),
            ];
            if ( '' !== $env_meta['viewport'] || '' !== $env_meta['browser'] ) {
                update_post_meta( $post_id, '_shanuman_va_env_meta', $env_meta );
            }
        }

        do_action( 'shanuman_va_after_create_annotation', $post_id, $request );

        $actor        = $this->get_current_actor_name( $request );
        $full_comment = $this->format_log_text( $comment );
        $page_ref     = $url ? " on {$url}" : '';
        $this->log_action( "New feedback thread created (#{$post_id}) by {$actor}{$page_ref}: \"{$full_comment}\"" );
        do_action( 'shanuman_va_event', 'pin_created', $post_id, [
            'actor'      => $actor,
            'comment'    => $comment,
            'url'        => $url,
            'page_title' => $page_title,
            'priority'   => 'none',
            'status'     => 'saved',
        ] );

        return rest_ensure_response( [ 'success' => true, 'id' => $post_id ] );
    }

    public function approve_annotation( $request ) {
        $post_id = absint( $request->get_param( 'id' ) );
        update_post_meta( $post_id, '_shanuman_va_status', 'approved' );
        $actor = $this->get_current_actor_name( $request );
        $this->log_action( "Pin #{$post_id} approved by {$actor}." );
        do_action( 'shanuman_va_event', 'pin_status_changed', $post_id, [
            'actor'  => $actor,
            'status' => 'approved',
        ] );
        return rest_ensure_response( [ 'success' => true ] );
    }

    public function reopen_annotation( $request ) {
        $post_id = absint( $request->get_param( 'id' ) );
        update_post_meta( $post_id, '_shanuman_va_status', 'reopened' );
        $actor = $this->get_current_actor_name( $request );
        $this->log_action( "Pin #{$post_id} reopened by {$actor}." );
        do_action( 'shanuman_va_event', 'pin_status_changed', $post_id, [
            'actor'  => $actor,
            'status' => 'reopened',
        ] );
        return rest_ensure_response( [ 'success' => true ] );
    }

    public function toggle_flag( $request ) {
        $post_id = absint( $request->get_param( 'id' ) );
        $post    = get_post( $post_id );
        if ( ! $post || $post->post_type !== 'shanuman_pin' ) {
            return new \WP_Error( 'invalid_id', 'Invalid ID.', [ 'status' => 404 ] );
        }

        $current = self::normalize_priority( get_post_meta( $post_id, '_shanuman_va_flagged', true ) );
        $cycle   = [
            'none'   => 'high',
            'high'   => 'medium',
            'medium' => 'low',
            'low'    => 'none',
        ];
        $next    = isset( $cycle[ $current ] ) ? $cycle[ $current ] : 'none';
        update_post_meta( $post_id, '_shanuman_va_flagged', $next );
        do_action( 'shanuman_va_event', 'pin_priority_changed', $post_id, [
            'actor'    => $this->get_current_actor_name( $request ),
            'priority' => $next,
        ] );

        return rest_ensure_response( [
            'success'  => true,
            'priority' => $next,
            'flagged'  => 'none' !== $next,
        ] );
    }

    public function add_annotation_reply( $request ) {
        $pin_id     = (int) $request['id'];
        $reply_text = sanitize_textarea_field( (string) $request->get_param( 'reply' ) );
        if ( '' === trim( $reply_text ) ) {
            return new \WP_Error( 'empty_reply', 'Reply cannot be empty.', [ 'status' => 400 ] );
        }
        if ( $this->text_length( $reply_text ) > self::MAX_TEXT_LENGTH ) {
            return new \WP_Error( 'reply_too_long', 'Reply cannot exceed 5,000 characters.', [ 'status' => 400 ] );
        }
        $current_user = wp_get_current_user();
        $author_name  = $current_user->ID ? $this->format_user_display_name( $current_user ) : apply_filters( 'shanuman_va_guest_author_name', 'Guest Reviewer', $request );

        $replies   = get_post_meta( $pin_id, '_shanuman_va_replies', true ) ?: [];
        $new_reply = [
            'id'          => uniqid( 'reply_' ),
            'author_name' => $author_name,
            'user_id'     => (int) $current_user->ID,
            'content'     => $reply_text,
            'date'        => mysql2date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), current_time( 'mysql' ) ),
            'seen_by'     => [ (int) $current_user->ID ],
        ];
        $replies[] = $new_reply;
        update_post_meta( $pin_id, '_shanuman_va_replies', $replies );

        $full_reply = $this->format_log_text( $reply_text );
        $this->log_action( "Reply added to pin #{$pin_id} by {$author_name}: \"{$full_reply}\"" );
        do_action( 'shanuman_va_event', 'pin_replied', $pin_id, [
            'actor' => $author_name,
            'reply' => $reply_text,
        ] );

        return rest_ensure_response( [ 'success' => true, 'replies' => $replies ] );
    }

    public function update_annotation_reply( $request ) {
        $pin_id   = (int) $request->get_param( 'id' );
        $reply_id = sanitize_text_field( trim( (string) $request->get_param( 'reply_id' ) ) );
        $new_text = sanitize_textarea_field( (string) $request->get_param( 'reply' ) );
        if ( '' === trim( $new_text ) ) {
            return new \WP_Error( 'empty_reply', 'Reply cannot be empty.', [ 'status' => 400 ] );
        }
        if ( $this->text_length( $new_text ) > self::MAX_TEXT_LENGTH ) {
            return new \WP_Error( 'reply_too_long', 'Reply cannot exceed 5,000 characters.', [ 'status' => 400 ] );
        }
        $replies         = get_post_meta( $pin_id, '_shanuman_va_replies', true ) ?: [];
        $current_user_id = get_current_user_id();

        foreach ( $replies as $index => $reply ) {
            if ( isset( $reply['id'] ) && trim( $reply['id'] ) === $reply_id ) {
                if ( $current_user_id <= 0 || (int) $reply['user_id'] !== $current_user_id ) {
                    return new \WP_Error( 'forbidden', 'Only your own replies.', [ 'status' => 403 ] );
                }
                if ( empty( $reply['is_edited'] ) ) {
                    $replies[ $index ]['original_content'] = $reply['content'];
                }
                $replies[ $index ]['content']   = $new_text;
                $replies[ $index ]['is_edited'] = true;
                $replies[ $index ]['seen_by']   = [ $current_user_id ];
                update_post_meta( $pin_id, '_shanuman_va_replies', $replies );
                $actor      = $this->get_current_actor_name( $request );
                $full_reply = $this->format_log_text( $new_text );
                $this->log_action( "Reply edited on pin #{$pin_id} by {$actor}: \"{$full_reply}\"" );
                return rest_ensure_response( [ 'success' => true, 'replies' => $replies ] );
            }
        }
        return new \WP_Error( 'not_found', 'Reply not found.', [ 'status' => 404 ] );
    }

    public function delete_annotation_reply( $request ) {
        $pin_id          = (int) $request->get_param( 'id' );
        $reply_id        = sanitize_text_field( trim( $request->get_param( 'reply_id' ) ) );
        $replies         = get_post_meta( $pin_id, '_shanuman_va_replies', true ) ?: [];
        $current_user_id = get_current_user_id();
        $is_admin        = current_user_can( 'manage_options' );

        $updated_replies = [];
        $deleted         = false;
        foreach ( $replies as $reply ) {
            if ( isset( $reply['id'] ) && trim( $reply['id'] ) === $reply_id ) {
                if ( ! $is_admin && ( $current_user_id <= 0 || (int) $reply['user_id'] !== $current_user_id ) ) {
                    return new \WP_Error( 'forbidden', 'Only your own replies can be deleted.', [ 'status' => 403 ] );
                }
                $deleted = true;
                continue;
            }
            $updated_replies[] = $reply;
        }

        if ( ! $deleted ) return new \WP_Error( 'not_found', 'Reply not found.', [ 'status' => 404 ] );

        update_post_meta( $pin_id, '_shanuman_va_replies', $updated_replies );
        $actor = $this->get_current_actor_name( $request );
        $this->log_action( "Reply deleted on pin #{$pin_id} by {$actor}." );
        return rest_ensure_response( [ 'success' => true, 'replies' => $updated_replies ] );
    }
	
	public function mark_pin_seen( $request ) {
        $pin_id          = (int) $request->get_param( 'id' );
        $user_id         = get_current_user_id();
        $include_replies = filter_var( $request->get_param( 'include_replies' ), FILTER_VALIDATE_BOOLEAN );
        $seen_by         = get_post_meta( $pin_id, '_shanuman_va_seen_by', true ) ?: [];
        
        if ( ! is_array( $seen_by ) ) {
            $seen_by = [];
        }
        
        if ( ! in_array( $user_id, $seen_by, true ) ) {
            $seen_by[] = $user_id;
            update_post_meta( $pin_id, '_shanuman_va_seen_by', $seen_by );
        }

        if ( $include_replies ) {
            $replies = get_post_meta( $pin_id, '_shanuman_va_replies', true );
            if ( is_array( $replies ) && ! empty( $replies ) ) {
                $changed = false;
                foreach ( $replies as $idx => $reply ) {
                    $r_seen = isset( $reply['seen_by'] ) && is_array( $reply['seen_by'] ) ? $reply['seen_by'] : [];
                    if ( ! in_array( $user_id, $r_seen, true ) ) {
                        $r_seen[]                  = $user_id;
                        $replies[ $idx ]['seen_by'] = $r_seen;
                        $changed                   = true;
                    }
                }
                if ( $changed ) {
                    update_post_meta( $pin_id, '_shanuman_va_replies', $replies );
                }
            }
        }
        return rest_ensure_response( [ 'success' => true ] );
    }

    public function mark_reply_seen( $request ) {
        $pin_id   = (int) $request->get_param( 'id' );
        $reply_id = sanitize_text_field( trim( $request->get_param( 'reply_id' ) ) );
        $user_id  = get_current_user_id();
        $replies  = get_post_meta( $pin_id, '_shanuman_va_replies', true ) ?: [];

        foreach ( $replies as $index => $reply ) {
            if ( isset( $reply['id'] ) && trim( $reply['id'] ) === $reply_id ) {
                $seen_by = isset( $reply['seen_by'] ) && is_array( $reply['seen_by'] ) ? $reply['seen_by'] : [];
                if ( ! in_array( $user_id, $seen_by, true ) ) {
                    $seen_by[]                    = $user_id;
                    $replies[ $index ]['seen_by'] = $seen_by;
                    update_post_meta( $pin_id, '_shanuman_va_replies', $replies );
                }
                break;
            }
        }
        return rest_ensure_response( [ 'success' => true ] );
    }

    public function delete_annotation( $request ) {
        $post_id = absint( $request->get_param( 'id' ) );
        $post    = get_post( $post_id );
        if ( ! $post || 'shanuman_pin' !== $post->post_type ) {
            return new \WP_Error( 'not_found', 'Annotation not found.', [ 'status' => 404 ] );
        }
        $current_user_id = get_current_user_id();
        if ( ! current_user_can( 'manage_options' ) && ( $current_user_id <= 0 || (int) $post->post_author !== $current_user_id ) ) {
            return new \WP_Error( 'forbidden', 'Only administrators or the pin author can delete this thread.', [ 'status' => 403 ] );
        }
        wp_delete_post( $post_id, true );
        $actor = $this->get_current_actor_name( $request );
        $this->log_action( "Feedback thread deleted (#{$post_id}) by {$actor}." );
        return rest_ensure_response( [ 'success' => true ] );
    }

    public function bulk_delete_annotations( $request ) {
        $raw_ids = $request->get_param( 'ids' );
        if ( ! is_array( $raw_ids ) || empty( $raw_ids ) ) {
            return new \WP_Error( 'invalid_ids', 'No pin IDs provided.', [ 'status' => 400 ] );
        }
        $ids     = array_slice( array_values( array_unique( array_filter( array_map( 'absint', $raw_ids ) ) ) ), 0, 200 );
        $deleted = [];
        foreach ( $ids as $post_id ) {
            $post = get_post( $post_id );
            if ( $post && 'shanuman_pin' === $post->post_type ) {
                wp_delete_post( $post_id, true );
                $deleted[] = $post_id;
            }
        }
        if ( ! empty( $deleted ) ) {
            $actor = $this->get_current_actor_name( $request );
            $count = count( $deleted );
            $this->log_action( "Bulk deleted {$count} feedback thread(s) by {$actor}." );
        }
        return rest_ensure_response( [
            'success' => true,
            'deleted' => $deleted,
        ] );
    }

    public function register_admin_menu() {
        $page_title = (string) apply_filters( 'shanuman_va_menu_page_title', 'Shanuman Annotations' );
        $menu_title = (string) apply_filters( 'shanuman_va_menu_title', 'Annotations' );
        add_menu_page(
            $page_title,
            $menu_title,
            'edit_posts',
            'shanuman-visual-annotations',
            [ $this, 'render_admin_dashboard_content' ],
            'dashicons-format-chat',
            30
        );

        add_submenu_page(
            'shanuman-visual-annotations',
            $page_title . ' — Modules',
            'Modules',
            'manage_options',
            'shanuman-va-modules',
            [ $this, 'render_modules_page' ]
        );
    }

    /**
     * Counts all non-approved (pending/open) visual annotation pins.
     */
    public function get_pending_pin_count() {
        $ids = get_posts( [
            'post_type'      => 'shanuman_pin',
            'post_status'    => 'any',
            'posts_per_page' => -1,
            'fields'         => 'ids',
            // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Scoped to lightweight shanuman_pin CPT ID count.
            'meta_query'     => [
                'relation' => 'OR',
                [ 'key' => '_shanuman_va_status', 'compare' => 'NOT EXISTS' ],
                [ 'key' => '_shanuman_va_status', 'value' => 'approved', 'compare' => '!=' ],
            ],
        ] );
        return is_array( $ids ) ? count( $ids ) : 0;
    }

    /**
     * Appends a native WordPress count bubble next to "Annotations" in the left
     * admin sidebar whenever there are pending/unresolved annotation pins.
     */
    public function inject_pending_menu_bubble() {
        if ( ! current_user_can( 'edit_posts' ) ) {
            return;
        }
        $pending = $this->get_pending_pin_count();
        if ( $pending < 1 ) {
            return;
        }
        global $menu;
        if ( ! is_array( $menu ) ) {
            return;
        }
        foreach ( $menu as $idx => $item ) {
            if ( isset( $item[2] ) && 'shanuman-visual-annotations' === $item[2] ) {
                $bubble           = ' <span class="update-plugins count-' . (int) $pending . '" title="' . esc_attr( sprintf( '%d pending annotation pin(s)', $pending ) ) . '"><span class="plugin-count">' . (int) $pending . '</span></span>';
                $menu[ $idx ][0] .= $bubble; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
                break;
            }
        }
    }

    public function render_modules_page() {
        Shanuman_VA_Modules::render_page();
    }

    public function register_wp_dashboard_widget() {
        if ( ! current_user_can( 'edit_posts' ) || ! self::is_module_enabled( 'dashboard_widget' ) ) {
            return;
        }
        $widget_title = (string) apply_filters( 'shanuman_va_dashboard_widget_title', 'Shanuman Visual Annotation' );
        wp_add_dashboard_widget(
            'shanuman_va_dashboard_widget',
            $widget_title,
            [ $this, 'render_wp_dashboard_widget' ]
        );
    }

    public function render_wp_dashboard_widget() {
        if ( ! current_user_can( 'edit_posts' ) ) {
            return;
        }

        $palette = apply_filters( 'shanuman_va_admin_config', [
            'buttonColor'    => '#2271b1',
            'accentColor'    => '#46b450',
            'reopenColor'    => '#f56e28',
            'attentionColor' => '#d63638',
        ] );
        $primary = esc_attr( $palette['buttonColor'] ?? '#2271b1' );
        $accent  = esc_attr( $palette['accentColor'] ?? '#46b450' );
        $reopen  = esc_attr( $palette['reopenColor'] ?? '#f56e28' );
        $alert   = esc_attr( $palette['attentionColor'] ?? '#d63638' );

        $current_user_id = get_current_user_id();
        $pins            = get_posts( [
            'post_type'      => 'shanuman_pin',
            'posts_per_page' => -1,
            'post_status'    => 'any',
            'orderby'        => 'date',
            'order'          => 'DESC',
        ] );

        $pending  = 0;
        $approved = 0;
        $unread   = 0;
        $flagged  = 0;
        $recent   = [];

        foreach ( $pins as $post ) {
            $status   = (string) get_post_meta( $post->ID, '_shanuman_va_status', true );
            $priority = self::normalize_priority( get_post_meta( $post->ID, '_shanuman_va_flagged', true ) );
            $seen_by  = get_post_meta( $post->ID, '_shanuman_va_seen_by', true );
            $seen_by  = is_array( $seen_by ) ? array_map( 'intval', $seen_by ) : [];
            $replies  = get_post_meta( $post->ID, '_shanuman_va_replies', true );
            $replies  = is_array( $replies ) ? $replies : [];

            $is_approved = ( 'approved' === $status );
            if ( $is_approved ) {
                $approved++;
            } else {
                $pending++;
            }

            if ( ! $is_approved && 'none' !== $priority ) {
                $flagged++;
            }

            $pin_unread = ( (int) $post->post_author !== $current_user_id )
                && ! in_array( $current_user_id, $seen_by, true )
                && ( 'saved' === $status );

            $reply_unread_count = 0;
            foreach ( $replies as $r ) {
                $r_uid  = isset( $r['user_id'] ) ? (int) $r['user_id'] : 0;
                $r_seen = isset( $r['seen_by'] ) && is_array( $r['seen_by'] ) ? array_map( 'intval', $r['seen_by'] ) : [];
                if ( $r_uid !== $current_user_id && ! in_array( $current_user_id, $r_seen, true ) ) {
                    $reply_unread_count++;
                }
            }

            $item_unread = $pin_unread || $reply_unread_count > 0;
            if ( $pin_unread ) {
                $unread++;
            }
            $unread += $reply_unread_count;

            if ( ! $is_approved && count( $recent ) < 5 ) {
                $author      = get_userdata( $post->post_author );
                $guest_name  = get_post_meta( $post->ID, '_shanuman_va_guest_name', true ) ?: 'Guest Reviewer';
                $author_name = $author ? $this->format_user_display_name( $author ) : $guest_name;
                $url         = (string) get_post_meta( $post->ID, '_shanuman_va_url', true );
                $page_title  = (string) get_post_meta( $post->ID, '_shanuman_va_page_title', true );
                if ( '' !== trim( $page_title ) ) {
                    $page_label = preg_split( '/\s[–—|]\s/u', trim( $page_title ) )[0];
                } elseif ( '' === $url || '/' === $url ) {
                    $page_label = 'Home Page';
                } else {
                    $page_label = ucwords( str_replace( [ '/', '-' ], ' ', trim( $url, '/' ) ) );
                }
                $comment_plain = html_entity_decode( (string) $post->post_content, ENT_QUOTES | ENT_HTML5, 'UTF-8' );

                $recent[] = [
                    'id'          => $post->ID,
                    'author_name' => $author_name,
                    'page_label'  => $page_label,
                    'comment'     => $this->format_log_text( $comment_plain ),
                    'priority'    => $priority,
                    'unread'      => $item_unread,
                ];
            }
        }

        $dashboard_url = admin_url( 'admin.php?page=shanuman-visual-annotations' );
        ?>
        <style>
            .sva-dw-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:14px;}
            .sva-dw-kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 8px;text-align:center;text-decoration:none;display:block;transition:border-color .15s ease,background .15s ease;}
            .sva-dw-kpi:hover{border-color:#94a3b8;background:#ffffff;}
            .sva-dw-kpi strong{display:block;font-size:20px;line-height:1.15;font-weight:700;}
            .sva-dw-kpi span{display:block;font-size:11px;font-weight:600;color:#64748b;margin-top:2px;}
            .sva-dw-list{border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;background:#ffffff;margin-bottom:12px;}
            .sva-dw-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 11px;border-bottom:1px solid #f1f5f9;text-decoration:none;color:inherit;transition:background .12s ease;}
            .sva-dw-row:last-child{border-bottom:none;}
            .sva-dw-row:hover{background:#f8fafc;}
            .sva-dw-row-main{min-width:0;flex:1;}
            .sva-dw-row-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:#64748b;margin-bottom:2px;}
            .sva-dw-row-meta strong{color:#0f172a;}
            .sva-dw-pill{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:600;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;}
            .sva-dw-dot{width:7px;height:7px;border-radius:50%;display:inline-block;flex-shrink:0;}
            .sva-dw-snippet{font-size:12.5px;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            .sva-dw-go{font-size:12px;font-weight:600;white-space:nowrap;flex-shrink:0;}
            .sva-dw-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;}
        </style>
        <div class="sva-dw-wrap">
            <div class="sva-dw-grid">
                <a class="sva-dw-kpi" href="<?php echo esc_url( add_query_arg( 'tab', 'pending', $dashboard_url ) ); ?>">
                    <strong style="color:<?php echo esc_attr( $primary ); ?>;"><?php echo (int) $pending; ?></strong>
                    <span>Pending</span>
                </a>
                <a class="sva-dw-kpi" href="<?php echo esc_url( add_query_arg( 'tab', 'unread', $dashboard_url ) ); ?>">
                    <strong style="color:<?php echo esc_attr( $unread > 0 ? $alert : '#0f172a' ); ?>;"><?php echo (int) $unread; ?></strong>
                    <span>Unread</span>
                </a>
                <a class="sva-dw-kpi" href="<?php echo esc_url( add_query_arg( 'tab', 'flagged', $dashboard_url ) ); ?>">
                    <strong style="color:<?php echo esc_attr( $flagged > 0 ? $alert : '#0f172a' ); ?>;"><?php echo (int) $flagged; ?></strong>
                    <span>Flagged</span>
                </a>
                <a class="sva-dw-kpi" href="<?php echo esc_url( add_query_arg( 'tab', 'resolved', $dashboard_url ) ); ?>">
                    <strong style="color:<?php echo esc_attr( $accent ); ?>;"><?php echo (int) $approved; ?></strong>
                    <span>Approved</span>
                </a>
            </div>

            <?php if ( empty( $recent ) ) : ?>
                <p style="margin:0 0 12px;padding:14px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;text-align:center;color:#64748b;font-size:12.5px;">
                    All caught up &mdash; no open visual annotations right now.
                </p>
            <?php else : ?>
                <div class="sva-dw-list">
                    <?php foreach ( $recent as $item ) :
                        $pri_color = 'high' === $item['priority'] ? $alert : ( 'medium' === $item['priority'] ? $reopen : ( 'low' === $item['priority'] ? $accent : '' ) );
                        $item_url  = add_query_arg( 'highlight_pin', $item['id'], $dashboard_url );
                    ?>
                        <a class="sva-dw-row" href="<?php echo esc_url( $item_url ); ?>">
                            <div class="sva-dw-row-main">
                                <div class="sva-dw-row-meta">
                                    <?php if ( $pri_color ) : ?>
                                        <span class="sva-dw-dot" style="background:<?php echo esc_attr( $pri_color ); ?>;" title="<?php echo esc_attr( ucfirst( $item['priority'] ) . ' Priority' ); ?>"></span>
                                    <?php endif; ?>
                                    <strong>#<?php echo (int) $item['id']; ?></strong>
                                    <span class="sva-dw-pill"><?php echo esc_html( $item['page_label'] ); ?></span>
                                    <span><?php echo esc_html( $item['author_name'] ); ?></span>
                                    <?php if ( $item['unread'] ) : ?>
                                        <span style="background:<?php echo esc_attr( $alert ); ?>;color:#ffffff;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;">New</span>
                                    <?php endif; ?>
                                </div>
                                <div class="sva-dw-snippet"><?php echo esc_html( $item['comment'] ); ?></div>
                            </div>
                            <span class="sva-dw-go" style="color:<?php echo esc_attr( $primary ); ?>;">Open &rarr;</span>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>

            <div class="sva-dw-foot">
                <a href="<?php echo esc_url( $dashboard_url ); ?>" class="button button-primary">Open Annotations Dashboard</a>
                <span style="font-size:11.5px;color:#64748b;"><?php echo (int) count( $pins ); ?> total <?php echo 1 === count( $pins ) ? 'pin' : 'pins'; ?> across site</span>
            </div>
        </div>
        <?php
    }

    public function enqueue_admin_assets( $hook ) {
        $is_main_dashboard = ( 'toplevel_page_shanuman-visual-annotations' === $hook );
        $is_plugin_subpage = ( false !== strpos( (string) $hook, 'shanuman-va-' ) );

        if ( ! $is_main_dashboard && ! $is_plugin_subpage ) {
            return;
        }

        $admin_config = apply_filters( 'shanuman_va_admin_config', [
            'restUrl'        => esc_url_raw( rest_url() ),
            'nonce'          => wp_create_nonce( 'wp_rest' ),
            'currentUserId'  => get_current_user_id(),
            'isAdmin'        => current_user_can( 'manage_options' ),
            'buttonColor'    => '#2271b1',
            'accentColor'    => '#46b450',
            'reopenColor'    => '#f56e28',
            'attentionColor' => '#d63638',
            'baseFontSize'   => 13,
        ] );

        $css_ver = '1.1.3.' . filemtime( plugin_dir_path( __FILE__ ) . 'assets/css/admin-dashboard.css' );
        wp_enqueue_style(
            'shanuman-va-admin-css',
            plugin_dir_url( __FILE__ ) . 'assets/css/admin-dashboard.css',
            [],
            $css_ver
        );

        $card_font  = max( 11, min( 18, absint( $admin_config['baseFontSize'] ?? 13 ) ) );
        $reply_font = max( 11, $card_font - 1 );
        $inline_vars = sprintf(
            '.shanuman-va-admin-wrap{--sva-primary:%s;--sva-approved:%s;--sva-reopen:%s;--sva-alert:%s;--sva-card-font:%dpx;--sva-reply-font:%dpx;}',
            esc_attr( $admin_config['buttonColor'] ),
            esc_attr( $admin_config['accentColor'] ),
            esc_attr( $admin_config['reopenColor'] ),
            esc_attr( $admin_config['attentionColor'] ),
            $card_font + 1,
            $reply_font + 1
        );
        wp_add_inline_style( 'shanuman-va-admin-css', $inline_vars );

        if ( ! $is_main_dashboard ) {
            return;
        }

        $js_ver = '1.1.3.' . filemtime( plugin_dir_path( __FILE__ ) . 'assets/js/admin-dashboard.js' );
        wp_enqueue_script( 'shanuman-va-admin-js', plugin_dir_url( __FILE__ ) . 'assets/js/admin-dashboard.js', [ 'wp-element', 'wp-components', 'wp-api-fetch' ], $js_ver, true );
        wp_localize_script( 'shanuman-va-admin-js', 'shanumanVaConfig', $admin_config );
        wp_enqueue_style( 'wp-components' );
    }

   /**
     * Enqueues frontend overlay scripts and dynamic configuration settings.
     */
    public function enqueue_frontend_assets() {
        $can_load = apply_filters( 'shanuman_va_can_load_frontend', current_user_can( 'edit_posts' ) );
        if ( ! $can_load ) {
            return;
        }
        if ( is_archive() || is_search() || ( is_home() && ! is_front_page() ) ) {
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- Read-only inspection of third-party page builder preview parameters.
        if (
            isset( $_GET['elementor-preview'] ) ||
            ( isset( $_GET['action'] ) && sanitize_text_field( wp_unslash( $_GET['action'] ) ) === 'elementor' ) ||
            isset( $_GET['et_fb'] ) ||
            isset( $_GET['fl_builder'] ) ||
            isset( $_GET['bricks'] ) ||
            isset( $_GET['ct_builder'] ) ||
            isset( $_GET['oxygen_iframe'] ) ||
            isset( $_GET['vcv-action'] ) ||
            isset( $_GET['vc_editable'] ) ||
            isset( $_GET['kubio-preview'] ) ||
            isset( $_GET['breakdance_iframe'] ) ||
            isset( $_GET['brizy-edit'] ) ||
            isset( $_GET['siteorigin_panels_live_editor'] ) ||
            ( function_exists( 'is_customize_preview' ) && is_customize_preview() )
        ) {
            return;
        }
        // phpcs:enable WordPress.Security.NonceVerification.Recommended

        $fe_ver = '1.1.3.' . filemtime( plugin_dir_path( __FILE__ ) . 'assets/js/frontend-overlay.js' );
        wp_enqueue_script( 'shanuman-va-frontend', plugin_dir_url( __FILE__ ) . 'assets/js/frontend-overlay.js', [], $fe_ver, true );

        $frontend_config = apply_filters( 'shanuman_va_frontend_config', [
            'restUrl'        => esc_url_raw( rest_url() ),
            'nonce'          => wp_create_nonce( 'wp_rest' ),
            'currentUserId'  => get_current_user_id(),
            'isAdmin'        => current_user_can( 'manage_options' ),
            'dashboardUrl'   => current_user_can( 'edit_posts' ) ? esc_url_raw( admin_url( 'admin.php?page=shanuman-visual-annotations' ) ) : '',
            'buttonColor'    => '#2271b1',
            'accentColor'    => '#46b450',
            'reopenColor'    => '#f56e28',
            'attentionColor' => '#d63638',
            'dimColor'       => '#000000',
            'dimOpacity'     => 0.7,
            'formWidth'      => 420,
            'baseFontSize'   => 13,
            'pinSize'        => 24,
        ] );

        wp_localize_script( 'shanuman-va-frontend', 'shanumanVaConfig', $frontend_config );

        do_action( 'shanuman_va_after_enqueue_frontend', $frontend_config );
    }
}

Shanuman_Visual_Annotation::get_instance();