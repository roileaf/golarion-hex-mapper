// What the map window and the tools in it share.

// The browser window the map is in: Foundry's own, or that of the popped out map
export const mapDocument = () => mapState.panel?.ownerDocument ?? document;
export const isMakingScene = () => !!mapState.panel?.querySelector(".ghm-create")?.disabled;

// What the map window is showing. Only one can be open.
export const mapState = {
  mapWindow: null,   // the Foundry window, kept after closing so it opens in the same place again
  panel: null,   // the window's content
  map: null,
  resizeObserver: null,
  baseStyle: null,   // the map style used by the window
  lastFrame: null,   // the most recently placed scene frame
  searchCache: null,   // the loaded list of searchable places
  lastView: null,   // where the map was looking, kept while the window reopens with a new style
  making: null,   // the hex map that is being made
  globeView: "wiki",
  nearPole: false,
  rebuildWanted: false,   // a setting was changed while a scene was being made
};

export const windowState = { sceneBar: false, stylePanel: false, sceneName: "" };   // kept while the window reopens
