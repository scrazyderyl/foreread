//
// Utility functions
//
// Determine what index the element is among its siblings with the same tag name
function getXPathIndex(element) {
  var index = 1;
  var sibling = element.previousElementSibling;

  while (sibling) {
    if (sibling.tagName == element.tagName) {
      index++;
    }

    sibling = sibling.previousElementSibling;
  }

  return index;
}

// Unoptimized absolute xpath generator
function generateXPath(element) {
  var path = "";
  var current = element;

  while (current) {
    var index = getXPathIndex(current);
    path = `/${current.tagName}[${index}]` + path;
    current = current.parentElement;
  }

  return path;
}

function getElementByXPath(path) {
  return document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}

//
// Functions for populating highlights
//
function highlightRange(range) {
  const highlight = document.createElement("div");
  highlight.classList.add("highlight");
  range.surroundContents(highlight);
}

function setHighlight(path, start, end) {
  const element = getElementByXPath(path);

  if (!element) {
    return;
  };

  // Create range
  const range = new Range();
  range.setStart(element, start);
  range.setEnd(element, end);

  // Highlight
  highlightRange(range);
}

// Splits selection into ranges that don't cross element boundaries
function splitRange(range) {
  const ancestor = range.commonAncestorContainer;
  const newRanges = new Set();

  if (range.startContainer == range.endContainer) {
    newRanges.add(range);
  } else {
    splitRangeHelper(range, newRanges, ancestor);
  }

  return newRanges;
}

function splitRangeHelper(originalRange, newRanges, element) {
  for (let child of element.childNodes) {
    if (originalRange.intersectsNode(child)) {
      if (child.nodeType == Node.TEXT_NODE) {
        // Create range for text node
        let newRange = new Range();

        if (child == originalRange.startContainer) {
          newRange.selectNodeContents(child);
          newRange.setStart(child, originalRange.startOffset);
        } else if (child == originalRange.endContainer) {
          newRange.selectNodeContents(child);
          newRange.setEnd(child, originalRange.endOffset);
        } else {
          newRange.selectNode(child);
          newRanges.add(newRange);
        }

        newRanges.add(newRange);
      } else if (child.nodeType == Node.ELEMENT_NODE) {
        splitRangeHelper(originalRange, newRanges, child);
      }
    }
  }
}

function handleSelection(selection) {
  const ranges = splitRange(selection);

  // Extract text


  // Highlight ranges
  for (let range of ranges) {
    highlightRange(range);
  }

  // Deselect
  window.getSelection().removeAllRanges();
}

function handleSelectionChange() {
  const selection = window.getSelection();

  if (selection == null) {
    return;
  }

  if (selection.rangeCount > 1) {
    console.error("Your browser is not supported");
  }

  if (selection.isCollapsed) {
    // Deselect or empty selection
  } else {
    // Nonempty seleection
    handleSelection(selection.getRangeAt(0));
  }
}

//
// Functions for discovering text
//

// Look for text within tree of selected element
function walkElementTree(el) {
  const elementsWithText = [];

  walkElementTreeHelper(elementsWithText, el);

  return elementsWithText;
}

const excludedTags = new Set(["LI", "TD"]);

function walkElementTreeHelper(elementsWithText, el) {
  var text = "";

  for (let child of el.childNodes) {
    if (child.nodeType == Node.TEXT_NODE) {
      // Text directly part of parent
      text += child.textContent;
    } else if (child.nodeType == Node.ELEMENT_NODE) {
      // Determine if child element is purely text
      var subText = getIfText(child);

      if (excludedTags.has(child.tagName) || typeof subText !== 'string') {
        // Continue walking tree
        walkElementTreeHelper(elementsWithText, child);
        // Reset cumulative text for remaining child nodes
        text = "";
      } else {
        // Append text
        text += subText;
      }
    }
  }

  text = text.trim();

  // Ignore if text content is blank or purely whitespace
  if (text !== "") {
    elementsWithText.push({
      node: el,
      text
    });
  }
}

// Returns text if element is purely text (i.e. every node in child tree contain one node, ending at a text node)
function getIfText(el) {
  var current = el;

  while (true) {
    if (current.childNodes.length == 0) {
      // Empty
      return "";
    } else if (current.childNodes.length == 1) {
      var child = current.childNodes[0];

      if (child.nodeType == Node.TEXT_NODE) {
        return child.textContent;
      }
    } else {
      return current;
    }

    current = current.childNodes[0];
  }
}

//
// Logic for selecting element using cursor
//

// Indicator for hovered element
var elementSelector = elementSelector();
document.body.appendChild(elementSelector);

var elementSelectionEnabled = false;
var hovered = null;

function elementSelector() {
  var elementSelector = document.createElement("div");
  elementSelector.classList.add("foreread-element-selector");
  elementSelector.classList.add("hidden");
  return elementSelector;
}

function highlightHoveredElement(el) {
  // Skip if not changed  
  if (el == hovered) {
    return;
  }

  hovered = el;

  // Hide highlight if no element hovered
  if (!hovered) {
    elementSelector.classList.add("hidden");
    return;
  }

  // Highlight element
  const boundingBox = el.getBoundingClientRect();

  elementSelector.style.width = boundingBox.width + "px";
  elementSelector.style.height = boundingBox.height + "px";
  elementSelector.style.left = boundingBox.x + "px";
  elementSelector.style.top = boundingBox.y + "px";

  elementSelector.classList.remove("hidden");
}

function onMouseMove(e) {
  highlightHoveredElement(e.target);
}

function onElementSelect() {
  if (!hovered) {
    return;
  }

  // Disable selection
  disableElementSelection();
  elementSelector.classList.add("hidden");

  // Find text elements within hovered element
  const textElements = walkElementTree(hovered);

  // Enable highlighting
  document.addEventListener('mouseup', handleSelectionChange);
}

function enableElementSelection() {
  if (elementSelectionEnabled) {
    return;
  }

  elementSelectionEnabled = true;

  document.addEventListener("click", onElementSelect);
  document.addEventListener("mousemove", onMouseMove);
}

function disableElementSelection() {
  if (!elementSelectionEnabled) {
    return;
  }

  elementSelectionEnabled = false;

  document.removeEventListener("mousemove", onMouseMove);
  document.removeEventListener("click", onElementSelect);
  elementSelector.classList.add("hidden");
}

// Initiate connection to service worker
var backgroundPort = chrome.runtime.connect();
var popupPort = null;

backgroundPort.onDisconnect.addListener(function () {
  backgroundPort = null;
});

// // Wait for messages
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  switch (msg.type) {
    case "ENABLE_ELEMENT_SELECTION":
      enableElementSelection();
      break;
    case "DISABLE_ELEMENT_SELECTION":
      disableElementSelection();
      break;
  }
});
enableElementSelection();