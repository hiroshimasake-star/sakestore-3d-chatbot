const openingParenthesis = /[（(]/;
const closingParenthesis = /[）)]/;

export function replySentenceEnd(text: string) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (openingParenthesis.test(character)) depth++;
    else if (closingParenthesis.test(character) && depth) depth--;
    else if (!depth && /[。．！？\n!?]/.test(character)) return i + 1;
  }
  return 0;
}

export function replyForSpeech(text: string) {
  let depth = 0;
  let spoken = "";
  for (const character of text) {
    if (openingParenthesis.test(character)) depth++;
    else if (closingParenthesis.test(character) && depth) depth--;
    else if (!depth) spoken += character;
  }
  return spoken.replace(/\s+([、。！？,.!?])/g, "$1").trim();
}
