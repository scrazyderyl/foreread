async function enableElementSelection() {
  isCurrentlySelectingElement = true;

  const { statusCode } = await chrome.runtime.sendMessage({
    type: "ENABLE_ELEMENT_SELECTION"
  });
}

async function disableElementSelection() {
  isCurrentlySelectingElement = false;
  
  const { statusCode } = await chrome.runtime.sendMessage({
    type: "DISABLE_ELEMENT_SELECTION"
  });
}

function selectElementClicked() {
  if (isCurrentlySelectingElement) {
    disableElementSelection();
  } else {
    enableElementSelection();
  }
}

// UI Elements
const selectElementButton = document.getElementById("select-element-button");
selectElementButton.addEventListener("click", selectElementClicked);

// UI State
var isCurrentlySelectingElement = false;

// Setup
const backgroundPort = chrome.runtime.connect({ name: "popup" });