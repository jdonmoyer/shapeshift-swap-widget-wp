/* ShapeShift Swap Widget block editor - standalone (WordPress provides @wordpress/*, react, react-dom at runtime) */
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });

  // src/block-editor.jsx
  var import_blocks = __require("@wordpress/blocks");
  var import_block_editor = __require("@wordpress/block-editor");
  var import_components = __require("@wordpress/components");
  var import_i18n = __require("@wordpress/i18n");
  (0, import_blocks.registerBlockType)("shapeshift-swap-widget/swap", {
    edit: ({ attributes, setAttributes }) => {
      const blockProps = (0, import_block_editor.useBlockProps)();
      return /* @__PURE__ */ React.createElement("div", __spreadValues({}, blockProps), /* @__PURE__ */ React.createElement(
        import_components.Placeholder,
        {
          icon: /* @__PURE__ */ React.createElement(import_components.Icon, { icon: "repeat" }),
          label: (0, import_i18n.__)("ShapeShift Swap Widget", "shapeshift-swap-widget"),
          instructions: (0, import_i18n.__)(
            "Renders the ShapeShift multi-chain swap widget on the frontend. Configure the theme below; default buy/sell assets and locking are managed by the widget settings.",
            "shapeshift-swap-widget"
          )
        },
        /* @__PURE__ */ React.createElement(
          import_components.TextControl,
          {
            label: (0, import_i18n.__)("Theme", "shapeshift-swap-widget"),
            value: attributes.theme,
            onChange: (value) => setAttributes({ theme: value }),
            help: (0, import_i18n.__)(
              "Optional theme name applied to the swap widget.",
              "shapeshift-swap-widget"
            )
          }
        )
      ));
    },
    save: () => null
  });
})();
