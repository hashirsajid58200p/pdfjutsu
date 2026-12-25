import { browser } from "wxt/browser";

const MENU_ID = "pdfjutsu-edit-pdf";

function openStudioTab(sourceUrl?: string) {
  const base = browser.runtime.getURL("/studio.html");
  const target = sourceUrl ? `${base}?sourceUrl=${encodeURIComponent(sourceUrl)}` : base;
  void browser.tabs.create({ url: target });
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    try {
      browser.contextMenus.removeAll(() => {
        browser.contextMenus.create({
          id: MENU_ID,
          title: "Edit with PDFJutsu (Offline)",
          contexts: ["link", "page"],
        });
      });
    } catch {
      // Ignore duplicate menu registration during hot reload
    }
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID) return;
    const candidate = info.linkUrl || info.pageUrl || tab?.url || "";
    const looksLikePdf = /\.pdf(\?|#|$)/i.test(candidate);
    openStudioTab(looksLikePdf ? candidate : undefined);
  });

  browser.commands.onCommand.addListener((command) => {
    if (command === "open-studio") {
      openStudioTab();
    }
  });
});
