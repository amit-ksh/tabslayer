export default defineBackground(() => {
  // Open the side panel when the toolbar icon is clicked. Game state lives in the panel, not here.
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.error('setPanelBehavior failed', error));
});
