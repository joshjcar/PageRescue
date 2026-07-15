import { hostnameFromUrl, isHttpUrl, safeDisplayUrl } from "../shared/core.js";
import { sendRuntimeMessage } from "../shared/runtime.js";

const host = document.querySelector("#page-host");
const urlText = document.querySelector("#page-url");
const rescueButton = document.querySelector("#rescue-current");
const status = document.querySelector("#page-status");
const autoRescue = document.querySelector("#auto-rescue");
const optionsButton = document.querySelector("#open-options");

let activeTab = null;

void initialize();

async function initialize() {
  try {
    const [tabs, settings] = await Promise.all([
      chrome.tabs.query({ active: true, currentWindow: true }),
      sendRuntimeMessage({ type: "GET_SETTINGS" })
    ]);

    activeTab = tabs[0] || null;
    autoRescue.checked = settings.autoRescueEnabled;
    renderActiveTab();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : String(error);
    rescueButton.disabled = true;
  }
}

function renderActiveTab() {
  if (!activeTab || !isHttpUrl(activeTab.url)) {
    host.textContent = "Unsupported page";
    urlText.textContent = "PageRescue works on HTTP and HTTPS webpages.";
    rescueButton.disabled = true;
    return;
  }

  host.textContent = hostnameFromUrl(activeTab.url);
  urlText.textContent = safeDisplayUrl(activeTab.url, 150);
  urlText.title = activeTab.url;
}

rescueButton.addEventListener("click", async () => {
  if (!activeTab?.id || !isHttpUrl(activeTab.url)) return;
  rescueButton.disabled = true;
  status.textContent = "Opening recovery tools…";

  try {
    await sendRuntimeMessage({
      type: "CREATE_RESCUE",
      tabId: activeTab.id,
      originalUrl: activeTab.url,
      title: activeTab.title || "",
      source: "popup"
    });
    window.close();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : String(error);
    rescueButton.disabled = false;
  }
});

autoRescue.addEventListener("change", async () => {
  autoRescue.disabled = true;
  try {
    await sendRuntimeMessage({
      type: "PATCH_SETTINGS",
      patch: { autoRescueEnabled: autoRescue.checked }
    });
  } catch (error) {
    autoRescue.checked = !autoRescue.checked;
    status.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    autoRescue.disabled = false;
  }
});

optionsButton.addEventListener("click", async () => {
  await sendRuntimeMessage({ type: "OPEN_OPTIONS" });
  window.close();
});
