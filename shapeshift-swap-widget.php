<?php
/**
 * Plugin Name:       ShapeShift Swap Widget
 * Plugin URI:        https://www.transmutableexplorations.com
 * Description:       Exposes the ShapeShift swap widget (@shapeshiftoss/swap-widget) on multiple placements (shortcode, Gutenberg block) with per-instance options.
 * Version:           0.1.7
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Transmutable Explorations
 * License:           GPL-2.0-or-later
 * Text Domain:       shapeshift-swap-widget
 *
 * @package shapeshift_swap_widget
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit; // No direct access.
}

define( 'SSW_PLUGIN_FILE', __FILE__ );
define( 'SSW_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'SSW_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'SSW_VERSION', '0.1.7' );

/**
 * Main plugin controller.
 */
final class ShapeShift_Swap_Widget {

    const OPTION_KEY = 'shapeshift_swap_widget_settings';

    /** @var self|null */
    private static $instance = null;

    /** @var array Placements that were actually rendered this request. */
    private $active_placements = array();

    /** @var int Monotonic container counter for unique ids. */
    private $container_counter = 0;

    public static function instance() {
        if ( null === self::$instance ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    private function __construct() {
        add_action( 'admin_menu', array( $this, 'register_settings_page' ) );
        add_action( 'admin_init', array( $this, 'register_settings' ) );
        add_shortcode( 'shapeshift_swap', array( $this, 'render_shortcode' ) );
        add_action( 'init', array( $this, 'register_block' ) );
        add_action( 'wp_enqueue_scripts', array( $this, 'maybe_enqueue_assets' ), 99 );
        add_action( 'wp_footer', array( $this, 'localize_assets' ), 5 );
        add_action( 'wp_footer', array( $this, 'print_process_shim' ), 0 );
    }

    /**
     * Print a tiny global process shim BEFORE the module bundle.
     *
     * The swap widget's web3 dependencies (viem/wagmi/@reown) reference Node
     * globals at module load (process.env, process.nextTick, process.versions).
     * Browsers don't define `process`, so the bundle crashes with
     * "ReferenceError: process is not defined" unless a shim is present first.
     * Hooked at wp_footer priority 0 so it prints before the enqueued module.
     */
    public function print_process_shim() {
        if ( is_admin() || empty( $this->active_placements ) ) {
            return;
        }
        echo '<script>window.process=window.process||{env:{NODE_ENV:"production"},nextTick:function(c){setTimeout(c,0)},versions:{node:""},browser:true};</script>' . "\n";
    }

    /* ------------------------------------------------------------------
     * Settings
     * ------------------------------------------------------------------ */

    /** Default option values. */
    private function defaults() {
        return array(
            // Multi-tenant safety: the WalletConnect project id and affiliate
            // partner code are REQUIRED installer config, NOT shipped defaults.
            // The plugin renders nothing until the installer sets these on the
            // Settings page. Do not hard-code a tenant's real values here.
            'walletConnectProjectId' => '',
            'partnerCode'            => '',
            'theme'                  => 'dark',
        );
    }

    public function get_settings() {
        $saved = get_option( self::OPTION_KEY, array() );
        return wp_parse_args( is_array( $saved ) ? $saved : array(), $this->defaults() );
    }

    public function register_settings_page() {
        add_options_page(
            __( 'ShapeShift Swap Widget', 'shapeshift-swap-widget' ),
            __( 'ShapeShift Swap', 'shapeshift-swap-widget' ),
            'manage_options',
            'shapeshift-swap-widget',
            array( $this, 'render_settings_page' )
        );
    }

    public function register_settings() {
        register_setting(
            'shapeshift_swap_widget_group',
            self::OPTION_KEY,
            array(
                'type'              => 'array',
                'sanitize_callback' => array( $this, 'sanitize_settings' ),
                'default'           => $this->defaults(),
            )
        );
    }

    public function sanitize_settings( $input ) {
        $defaults = $this->defaults();
        $input    = is_array( $input ) ? $input : array();

        $clean = array(
            'walletConnectProjectId' => isset( $input['walletConnectProjectId'] )
                ? sanitize_text_field( $input['walletConnectProjectId'] )
                : $defaults['walletConnectProjectId'],
            'partnerCode'            => isset( $input['partnerCode'] )
                ? sanitize_text_field( $input['partnerCode'] )
                : $defaults['partnerCode'],
            'theme'                  => isset( $input['theme'] )
                ? sanitize_key( $input['theme'] )
                : $defaults['theme'],
        );

        if ( '' === $clean['walletConnectProjectId'] ) {
            $clean['walletConnectProjectId'] = $defaults['walletConnectProjectId'];
        }
        if ( ! in_array( $clean['theme'], array( 'dark', 'light', 'system' ), true ) ) {
            $clean['theme'] = $defaults['theme'];
        }

        return $clean;
    }

    public function render_settings_page() {
        $settings = $this->get_settings();
        ?>
        <div class="wrap">
            <h1><?php esc_html_e( 'ShapeShift Swap Widget', 'shapeshift-swap-widget' ); ?></h1>
            <form method="post" action="options.php">
                <?php settings_fields( 'shapeshift_swap_widget_group' ); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="ssw-project-id"><?php esc_html_e( 'WalletConnect / Reown Project ID', 'shapeshift-swap-widget' ); ?></label></th>
                        <td>
                            <input type="text" id="ssw-project-id" class="regular-text"
                                name="<?php echo esc_attr( self::OPTION_KEY ); ?>[walletConnectProjectId]"
                                value="<?php echo esc_attr( $settings['walletConnectProjectId'] ); ?>" />
                            <p class="description"><?php esc_html_e( 'Required by the widget to power wallet connection. Get one free at dashboard.reown.com.', 'shapeshift-swap-widget' ); ?></p>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ssw-partner-code"><?php esc_html_e( 'Affiliate Partner Code', 'shapeshift-swap-widget' ); ?></label></th>
                        <td>
                            <input type="text" id="ssw-partner-code" class="regular-text"
                                name="<?php echo esc_attr( self::OPTION_KEY ); ?>[partnerCode]"
                                value="<?php echo esc_attr( $settings['partnerCode'] ); ?>" />
                            <p class="description"><?php esc_html_e( 'Optional ShapeShift affiliate code that attributes swap volume to you.', 'shapeshift-swap-widget' ); ?></p>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ssw-theme"><?php esc_html_e( 'Default Theme', 'shapeshift-swap-widget' ); ?></label></th>
                        <td>
                            <select id="ssw-theme" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[theme]">
                                <option value="dark"  <?php selected( $settings['theme'], 'dark' ); ?>><?php esc_html_e( 'Dark', 'shapeshift-swap-widget' ); ?></option>
                                <option value="light" <?php selected( $settings['theme'], 'light' ); ?>><?php esc_html_e( 'Light', 'shapeshift-swap-widget' ); ?></option>
                                <option value="system"<?php selected( $settings['theme'], 'system' ); ?>><?php esc_html_e( 'System', 'shapeshift-swap-widget' ); ?></option>
                            </select>
                        </td>
                    </tr>
                </table>
                <?php submit_button(); ?>
            </form>
            <hr />
            <div class="ssw-brand" style="margin-top:16px;opacity:.85;">
                <p style="margin:0 0 4px;">
                    <?php esc_html_e( 'Built by', 'shapeshift-swap-widget' ); ?>
                    <a href="https://www.transmutableexplorations.com/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Transmutable Explorations', 'shapeshift-swap-widget' ); ?></a>
                </p>
                <p style="margin:0;">
                    <a href="https://github.com/jdonmoyer/shapeshift-swap-widget-wp" target="_blank" rel="noopener noreferrer">
                        <?php esc_html_e( 'Source, issues &amp; releases on GitHub', 'shapeshift-swap-widget' ); ?>
                    </a>
                </p>
            </div>
        </div>
        <?php
    }

    /* ------------------------------------------------------------------
     * Placements
     * ------------------------------------------------------------------ */

    /** Normalize a shortcode/block attribute bag into widget options. */
    private function normalize_options( $raw ) {
        $settings = $this->get_settings();
        $raw      = is_array( $raw ) ? $raw : array();

        $options = array(
            'walletConnectProjectId' => ! empty( $raw['walletConnectProjectId'] )
                ? sanitize_text_field( $raw['walletConnectProjectId'] )
                : $settings['walletConnectProjectId'],
            'partnerCode'            => ! empty( $raw['partnerCode'] )
                ? sanitize_text_field( $raw['partnerCode'] )
                : $settings['partnerCode'],
            'theme'                  => ! empty( $raw['theme'] )
                ? sanitize_key( $raw['theme'] )
                : $settings['theme'],
            'class'                  => ! empty( $raw['class'] )
                ? sanitize_html_class( $raw['class'] )
                : '',
        );

        // theme whitelist (allow theme override at placement level too).
        if ( ! in_array( $options['theme'], array( 'dark', 'light', 'system' ), true ) ) {
            $options['theme'] = $settings['theme'];
        }

        foreach ( array( 'defaultSellAsset', 'defaultBuyAsset' ) as $k ) {
            if ( ! empty( $raw[ $k ] ) ) {
                $options[ $k ] = sanitize_text_field( $raw[ $k ] );
            }
        }

        if ( isset( $raw['buyLocked'] ) && in_array( strtolower( (string) $raw['buyLocked'] ), array( '1', 'true', 'yes', 'on' ), true ) ) {
            $options['isBuyAssetLocked'] = true;
        }

        return $options;
    }

    /**
     * Render the shortcode.
     *
     * @param array|string $atts
     * @return string HTML placeholder.
     */
    public function render_shortcode( $atts ) {
        $atts = shortcode_atts(
            array(
                'theme'             => '',
                'default_sell'      => '',
                'default_buy'       => '',
                'buy_locked'        => '',
                'class'             => '',
            ),
            $atts,
            'shapeshift_swap'
        );

        $options = $this->normalize_options(
            array(
                'theme'           => $atts['theme'],
                'defaultSellAsset' => $atts['default_sell'],
                'defaultBuyAsset'  => $atts['default_buy'],
                'buyLocked'        => $atts['buy_locked'],
                'class'            => $atts['class'],
            )
        );

        return $this->emit_container( $options );
    }

    /** Emit a unique mount container, track placement, and return HTML. */
    private function emit_container( $options ) {
        $this->container_counter++;
        $container_id = 'shapeshift-swap-' . $this->container_counter;

        $cls = 'shapeshift-swap-wrap';
        if ( ! empty( $options['class'] ) ) {
            $cls .= ' ' . $options['class'];
        }

        $this->active_placements[ $container_id ] = $options;

        // Classic themes render content after wp_enqueue_scripts has fired.
        if ( did_action( 'wp_enqueue_scripts' ) ) {
            $this->maybe_enqueue_assets();
        }

        return sprintf(
            '<div id="%1$s" class="%2$s" data-ssw-container="%3$s" data-ssw-options="%4$s"></div>',
            esc_attr( $container_id ),
            esc_attr( $cls ),
            esc_attr( $container_id ),
            esc_attr( wp_json_encode( $options ) )
        );
    }

    /* ------------------------------------------------------------------
     * Gutenberg block
     * ------------------------------------------------------------------ */

    public function register_block() {
        if ( ! function_exists( 'register_block_type' ) ) {
            return;
        }
        register_block_type(
            SSW_PLUGIN_DIR . 'block.json',
            array(
                'render_callback' => array( $this, 'render_block' ),
            )
        );
    }

    /**
     * Server-side render for the block.
     *
     * @param array $attributes
     * @return string
     */
    public function render_block( $attributes ) {
        $attributes = is_array( $attributes ) ? $attributes : array();

        $options = $this->normalize_options(
            array(
                'theme'             => isset( $attributes['theme'] ) ? $attributes['theme'] : '',
                'defaultSellAsset'  => isset( $attributes['defaultSellAsset'] ) ? $attributes['defaultSellAsset'] : '',
                'defaultBuyAsset'   => isset( $attributes['defaultBuyAsset'] ) ? $attributes['defaultBuyAsset'] : '',
                'buyLocked'         => ! empty( $attributes['buyLocked'] ),
                'class'             => isset( $attributes['className'] ) ? $attributes['className'] : '',
            )
        );

        return $this->emit_container( $options );
    }

    /* ------------------------------------------------------------------
     * Assets
     * ------------------------------------------------------------------ */

    /** Build file URL/version helpers. */
    private function asset_info( $rel_path, $version_suffix ) {
        $abs = SSW_PLUGIN_DIR . $rel_path;
        $ver = SSW_VERSION;
        if ( file_exists( $abs ) ) {
            $ver = SSW_VERSION . '.' . (string) filemtime( $abs );
        }
        return array(
            'url' => SSW_PLUGIN_URL . $rel_path,
            'ver' => $ver,
        );
    }

    /**
     * Enqueue the bundle + css only when a placement was rendered.
     * Footer / deferred (module = inherently deferred) / versioned / admin-guarded.
     *
     * The bundle is ESM output, so it must load as type="module".
     * wp_enqueue_script_module() (WP 6.5+) emits <script type="module"> and
     * supports wp_localize_script() for config injection.
     */
    public function maybe_enqueue_assets() {
        if ( is_admin() ) {
            return;
        }
        if ( empty( $this->active_placements ) ) {
            return;
        }

        $js  = $this->asset_info( 'frontend/dist/shapeshift-swap.js', '.js' );
        $css = $this->asset_info( 'frontend/dist/shapeshift-swap.css', '.css' );

        wp_enqueue_style(
            'shapeshift-swap-widget',
            $css['url'],
            array(),
            $css['ver']
        );

        $js_handle = 'shapeshift-swap-widget';

        if ( function_exists( 'wp_enqueue_script_module' ) ) {
            // WP 6.5+: proper module script, automatically deferred.
            wp_enqueue_script_module( $js_handle, $js['url'], array(), $js['ver'] );
        } else {
            // Fallback: enqueue as classic script and tag it type=module.
            wp_enqueue_script( $js_handle, $js['url'], array(), $js['ver'], true );
            add_filter(
                'script_loader_tag',
                function ( $tag, $handle ) use ( $js_handle ) {
                    if ( $handle === $js_handle && false === strpos( $tag, 'type="module"' ) ) {
                        $tag = str_replace( ' src=', ' type="module" src=', $tag );
                    }
                    return $tag;
                },
                10,
                2
            );
        }
    }

    /** Pass config + per-instance options to the bundle (runs after enqueue in footer). */
    public function localize_assets() {
        if ( is_admin() || empty( $this->active_placements ) ) {
            return;
        }

        $settings = $this->get_settings();
        wp_localize_script(
            'shapeshift-swap-widget',
            'ShapeShiftSwapConfig',
            array(
                'pluginUrl'  => SSW_PLUGIN_URL,
                // Global defaults: used when a placement doesn't override a field.
                'global'     => array(
                    'walletConnectProjectId' => $settings['walletConnectProjectId'],
                    'partnerCode'            => $settings['partnerCode'],
                    'theme'                  => $settings['theme'],
                ),
                // Per-instance options, keyed by container id.
                'placements' => $this->active_placements,
            )
        );
    }

}

ShapeShift_Swap_Widget::instance();