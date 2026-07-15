import { normalizeExcludedDomains } from "../shared/core.js";
import { sendRuntimeMessage } from "../shared/runtime.js";

const form = document.querySelector("#settings-form");
const saveButton = document.querySelector("#save");
const saveStatus = document.querySelector("#save-status");
const clearHistoryButton = document.querySelector("#clear-history");
const historyStatus = document.querySelector("#history-status");

const fieldIds = [
  "autoRescueEnabled",
  "autoRescueNetworkErrors",
  "autoRescueNotFound",
  "autoRescueLegalUnavailable",
  "autoRescueServerErrors",
  "skipLocalAddresses",
  "historyEnabled",
  "preferredSearchEngine",
  "excludedDomains"
];

void loadSettings();

async function loadSettings() {
  try {
    const settings = await sendRuntimeMessage({ type: "GET_SETTINGS" });
    for (const id of fieldIds) {
      const field = document.querySelector(`#${id}`);
      if (field.type === "checkbox") field.checked = Boolean(settings[id]);
      else if (id === "excludedDomains") field.value = settings.excludedDomains.join("\n");
      else field.value = settings[id];
    }
  } catch (error) {
    setSaveStatus(error instanceof Error ? error.message : String(error), "error");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  setSaveStatus("Saving…");

  const settings = {
    autoRescueEnabled: document.querySelector("#autoRescueEnabled").checked,
    autoRescueNetworkErrors: document.querySelector("#autoRescueNetworkErrors").checked,
    autoRescueNotFound: document.querySelector("#autoRescueNotFound").checked,
    autoRescueLegalUnavailable: document.querySelector("#autoRescueLegalUnavailable").checked,
    autoRescueServerErrors: document.querySelector("#autoRescueServerErrors").checked,
    skipLocalAddresses: document.querySelector("#skipLocalAddresses").checked,
    historyEnabled: document.querySelector("#historyEnabled").checked,
    preferredSearchEngine: document.querySelector("#preferredSearchEngine").value,
    excludedDomains: normalizeExcludedDomains(document.querySelector("#excludedDomains").value)
  };

  try {
    const saved = await sendRuntimeMessage({ type: "SAVE_SETTINGS", settings });
    document.querySelector("#excludedDomains").value = saved.excludedDomains.join("\n");
    setSaveStatus("Settings saved.", "success");
  } catch (error) {
    setSaveStatus(error instanceof Error ? error.message : String(error), "error");
  } finally {
    saveButton.disabled = false;
  }
});

clearHistoryButton.addEventListener("click", async () => {
  clearHistoryButton.disabled = true;
  historyStatus.textContent = "Clearing…";
  historyStatus.className = "status";

  try {
    await sendRuntimeMessage({ type: "CLEAR_HISTORY" });
    historyStatus.textContent = "Local history cleared.";
    historyStatus.className = "status success";
  } catch (error) {
    historyStatus.textContent = error instanceof Error ? error.message : String(error);
    historyStatus.className = "status error";
  } finally {
    clearHistoryButton.disabled = false;
  }
});

function setSaveStatus(message, kind = "") {
  saveStatus.textContent = message;
  saveStatus.className = `status${kind ? ` ${kind}` : ""}`;
}
