// Functions to update selected content elements
function updateSelectedContentElements(elements) {
  chrome.storage.local.set({ selectedElements: elements });
}

// Handle tab connections
const tabs = new Map();

function getCleanURL(url) {
  var fragmentIndex = url.indexOf("#");

  if (fragmentIndex != -1) {
    return url.substring(0, fragmentIndex);
  } else {
    return url;
  }
}

function addTab(port) {
  // Add tab to list
  var cleanUrl = getCleanURL(port.sender.url);
  var tabsWithUrl = tabs.get(cleanUrl);

  if (!tabsWithUrl) {
    tabsWithUrl = new Map();
    tabs.set(cleanUrl, tabsWithUrl);
  }

  tabsWithUrl.set(port.sender.tab.id, port);
}

function removeTab(port) {
  var cleanUrl = getCleanURL(port.sender.url);
  var tabsWithUrl = tabs.get(cleanUrl);

  if (tabsWithUrl) {
    tabsWithUrl.delete(port.sender.tab.id);
  }
}

function tabPort(port) {
  // Add tab
  addTab(port);

  // Register listeners for tab
  port.onMessage.addListener(function (msg) {
    switch (msg.type) {
      case "ELEMENT_SELECTED":
        updateSelectedContentElements(msg.data);
        break;
    }
  });

  port.onDisconnect.addListener(function () {
    removeTab(port);
  });
}

// Page functions

// Handle popup connection
function popupPort(port) {
  port.onMessage.addListener(function (msg) {
    switch (msg.type) {
      
    }
  });

  port.onDisconnect.addListener(function () {
    popupPort = null;
  });
}

// Add messaging listeners
chrome.runtime.onConnect.addListener(function (port) {
  switch (port.name) {
    case "popup":
      popupPort(port);
      break;
    default:
      // Tabs
      tabPort(port);
      break;
  }
});