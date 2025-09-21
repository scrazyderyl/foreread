//
// Gemini functions
//
async function suggestHighlights(textToAnalyze, userHighlights) {
  try {
    const data = {
      systemInstruction: {
        parts: [
          {
            text: "You are given two lists of text elements. The first list is the full text to be analyzed, and the second is the list of text the user has highlighted. Each item has the following properties: path (xpath to the element), text, startOffset (start index of the selected text within the element), and endOffset (end index of the selected text within the element). Your task is to analyze the user highlights from the second list and predict which highlights the user would select from the first list based on patterns like but not limited to scope, length, and level of detail. The text will be fragmented as a result of varying HTML structures, so figure out what pieces make up a sentence or paragraph based on the path. There will be overlaps between the two lists, as the user highlights are a subset of the full text. Make sure the suggestions do not overlap with the user highlights. Also, make sure the startOffset and endOffset is within bounds."
          }
        ]
      },
      contents: [
        {
          parts: [
            {
              text: JSON.stringify({ textToAnalyze, userHighlights })
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              path: { type: "STRING" },
              startOffset: { type: "INTEGER" },
              endOffset: { type: "INTEGER" }
            }
          }
        }
      }
    };

    const res = await fetch("http://localhost:3000/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    
    const rawData = await res.json();
    return JSON.parse(rawData.candidates[0].content.parts[0].text);
  } catch (e) {
    console.log(e);
    return null;
  }
}

async function populateSuggestions() {
  const suggestions = await suggestHighlights(textToAnalyze, userHighlights);
  
  for (let suggestion of suggestions) {
    try {
      const element = getElementByXPath(suggestion.path);
      const range = new Range();
      range.selectNodeContents(element);
      range.setStart(element, suggestion.startOffset);
      highlightRange(range);
    } catch (e) {
      console.log("Failed to add highlight", suggestion, e);
    }
  }
}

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

// Calculate the total length of text
function totalLength(items) {
  var sum = 0;

  for (let item of items) {
    let letterCount = item.endOffset - item.startOffset;
    sum += letterCount;
  }

  return sum;
}

function handleSelection(selection) {
  const ranges = splitRange(selection);
  const elementsWithText = [];

  // Extract text
  for (let range of ranges) {
    let element = range.startContainer;
    let trimmed = element.textContent.trim();

    if (trimmed != "") {
      elementsWithText.push({
        path: generateXPath(element.parentElement),
        text: element.textContent,
        startOffset: range.startOffset,
        endOffset: range.endOffset
      });
    }
  }

  // Add to existing highlights
  userHighlights.push(...elementsWithText);

  // Check if over threshold to generate suggestions
  if (totalLength(userHighlights) > 300) {
    populateSuggestions();
  }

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

function walkElementTreeHelper(elementsWithText, el) {
  for (let child of el.childNodes) {
    if (child.nodeType == Node.TEXT_NODE) {
      let trimmed = child.textContent.trim();

      if (trimmed != "") {
        // Text directly part of parent
        elementsWithText.push({
          path: generateXPath(child.parentElement),
          text: child.textContent,
          startOffset: 0,
          endOffset: child.textContent.length
        });
      }

    } else if (child.nodeType == Node.ELEMENT_NODE) {
      walkElementTreeHelper(elementsWithText, child);
    }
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
  textToAnalyze.push(...textElements);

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

const userHighlights = [];
const textToAnalyze = [];