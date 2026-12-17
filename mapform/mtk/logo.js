var MapToolkitLogo = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../tmp/mtklogo/package/dist/maplibre-logo-control.js
  var maplibre_logo_control_exports = {};
  __export(maplibre_logo_control_exports, {
    LogoControl: () => n,
    defaultLogoControlOptions: () => e
  });
  var e = { variant: "org" };
  var t = {
    org: {
      href: "https://maptoolkit.org/",
      title: "Maptoolkit Logo"
    },
    com: {
      href: "https://maptoolkit.com/",
      title: "Maptoolkit Logo"
    }
  };
  var n = class {
    options;
    _container;
    constructor(t2) {
      this.options = Object.assign({}, e, t2);
    }
    getDefaultPosition() {
      return "bottom-left";
    }
    onAdd(e2) {
      this._container = document.createElement("div"), this._container.classList.add("maplibregl-ctrl", "maplibre-maptoolkit-logo-control", `maplibre-maptoolkit-logo-control--${this.options.variant}`);
      let { href: n2, title: r } = t[this.options.variant], i = document.createElement("a");
      return i.title = r, i.href = n2, i.target = "_blank", i.rel = "noopener noreferrer", this._container.appendChild(i), this._container;
    }
    onRemove() {
      this._container?.parentNode && this._container.parentNode.removeChild(this._container);
    }
  };
  return __toCommonJS(maplibre_logo_control_exports);
})();
