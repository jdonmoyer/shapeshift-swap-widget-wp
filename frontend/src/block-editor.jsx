/**
 * ShapeShift Swap Widget - Gutenberg block editor script.
 *
 * The block is server-rendered (dynamic): PHP's render_callback outputs the
 * swap widget, so `save()` returns null and this edit() only provides an
 * editor-time placeholder + lightweight controls.
 *
 * All @wordpress/* packages plus react/react-dom are marked EXTERNAL at build
 * time (they are provided by the WordPress runtime), so they are never bundled
 * into build/block.js.
 */
import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps } from '@wordpress/block-editor';
import { Placeholder, TextControl, Icon } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

registerBlockType( 'shapeshift-swap-widget/swap', {
    edit: ( { attributes, setAttributes } ) => {
        const blockProps = useBlockProps();
        return (
            <div { ...blockProps }>
                <Placeholder
                    icon={ <Icon icon="repeat" /> }
                    label={ __( 'ShapeShift Swap Widget', 'shapeshift-swap-widget' ) }
                    instructions={ __(
                        'Renders the ShapeShift multi-chain swap widget on the frontend. Configure the theme below; default buy/sell assets and locking are managed by the widget settings.',
                        'shapeshift-swap-widget'
                    ) }
                >
                    <TextControl
                        label={ __( 'Theme', 'shapeshift-swap-widget' ) }
                        value={ attributes.theme }
                        onChange={ ( value ) => setAttributes( { theme: value } ) }
                        help={ __(
                            'Optional theme name applied to the swap widget.',
                            'shapeshift-swap-widget'
                        ) }
                    />
                </Placeholder>
            </div>
        );
    },
    save: () => null,
} );