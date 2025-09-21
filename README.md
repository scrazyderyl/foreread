# Foreread

An extension that helps readers pick out relevant information from web pages. The extension leverages AI to highlight potentially important information based on what the user deems to be important. Topic similarity, phrase length, and level of specificity are some of the factors taken into account. This extension augments the user's understanding of text while still encouraging the reading of the original text.

This extension is compatible with Chromium-based browsers.

## Installation
1. Clone the repository
2. Obtain a Gemini API key from https://aistudio.google.com/apikey
3. Set the environment variable `GEMINI_API_KEY` to your API key
4. Run `cd proxy` and `node server.js`
2. Enable developer mode for extensions through the manage extensions page
3. Click "Load unpacked" and select the repository folder

## Usage
Upon loading a page, the extension will highlight the element under the cursor. Click to select the element that contains the text to be read. Then, select any noteworthy text. The extension will begin predicting important text highlights after enough user highlights have been added.

## Team Members
Jason Ye - jay101@pitt.edu