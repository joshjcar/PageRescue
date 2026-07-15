export function sendRuntimeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      if (!response?.ok) {
        reject(new Error(response?.error || "The extension could not complete the request."));
        return;
      }
      resolve(response.data);
    });
  });
}

export function openExternalUrl(url) {
  return chrome.tabs.create({ url });
}
