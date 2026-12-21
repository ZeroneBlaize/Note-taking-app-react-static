export interface TextEditResult {
  body: string;
  selectionStart: number;
  selectionEnd: number;
}

export interface AutocompleteTrigger {
  kind: 'wikilink' | 'tag';
  query: string;
  start: number;
  end: number;
}

/**
 * Continues Markdown lists, task lists, numbered lists, and blockquotes on Enter,
 * or exits cleanly when Enter is pressed on an empty list item.
 */
export function handleSmartEnter(
  body: string,
  selectionStart: number,
  selectionEnd: number,
): TextEditResult | null {
  if (selectionStart !== selectionEnd) return null;

  const lineStart = body.lastIndexOf('\n', selectionStart - 1) + 1;
  const lineEndIdx = body.indexOf('\n', selectionStart);
  const lineEnd = lineEndIdx === -1 ? body.length : lineEndIdx;
  const beforeCaret = body.slice(lineStart, selectionStart);
  const fullLine = body.slice(lineStart, lineEnd);

  // Inside a fenced code block? Leave Enter alone.
  const fenceCount = (body.slice(0, lineStart).match(/^```/gm) ?? []).length;
  if (fenceCount % 2 === 1) return null;

  // Task list: - [ ] item or - [x] item
  const taskMatch = /^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/.exec(beforeCaret);
  if (taskMatch) {
    const [, prefix, , content] = taskMatch;
    if (!content.trim() && fullLine.trim() === beforeCaret.trim()) {
      const next = `${body.slice(0, lineStart)}${body.slice(lineEnd)}`;
      return { body: next, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `\n${prefix}[ ] `;
    const next = `${body.slice(0, selectionStart)}${insert}${body.slice(selectionEnd)}`;
    const caret = selectionStart + insert.length;
    return { body: next, selectionStart: caret, selectionEnd: caret };
  }

  // Ordered list: 1. item
  const olMatch = /^(\s*)(\d+)\.\s+(.*)$/.exec(beforeCaret);
  if (olMatch) {
    const [, indent, numStr, content] = olMatch;
    if (!content.trim() && fullLine.trim() === beforeCaret.trim()) {
      const next = `${body.slice(0, lineStart)}${body.slice(lineEnd)}`;
      return { body: next, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `\n${indent}${Number(numStr) + 1}. `;
    const next = `${body.slice(0, selectionStart)}${insert}${body.slice(selectionEnd)}`;
    const caret = selectionStart + insert.length;
    return { body: next, selectionStart: caret, selectionEnd: caret };
  }

  // Bullet list: - item or * item
  const ulMatch = /^(\s*[-*]\s+)(.*)$/.exec(beforeCaret);
  if (ulMatch) {
    const [, prefix, content] = ulMatch;
    if (!content.trim() && fullLine.trim() === beforeCaret.trim()) {
      const next = `${body.slice(0, lineStart)}${body.slice(lineEnd)}`;
      return { body: next, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `\n${prefix}`;
    const next = `${body.slice(0, selectionStart)}${insert}${body.slice(selectionEnd)}`;
    const caret = selectionStart + insert.length;
    return { body: next, selectionStart: caret, selectionEnd: caret };
  }

  // Blockquote: > quote
  const quoteMatch = /^(\s*>\s+)(.*)$/.exec(beforeCaret);
  if (quoteMatch) {
    const [, prefix, content] = quoteMatch;
    if (!content.trim() && fullLine.trim() === beforeCaret.trim()) {
      const next = `${body.slice(0, lineStart)}${body.slice(lineEnd)}`;
      return { body: next, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `\n${prefix}`;
    const next = `${body.slice(0, selectionStart)}${insert}${body.slice(selectionEnd)}`;
    const caret = selectionStart + insert.length;
    return { body: next, selectionStart: caret, selectionEnd: caret };
  }

  return null;
}

/**
 * Indents or outdents selected lines by 2 spaces with Tab / Shift+Tab.
 */
export function handleSmartTab(
  body: string,
  selectionStart: number,
  selectionEnd: number,
  shiftKey: boolean,
): TextEditResult {
  const indent = '  ';
  if (selectionStart === selectionEnd && !shiftKey) {
    const next = `${body.slice(0, selectionStart)}${indent}${body.slice(selectionEnd)}`;
    return { body: next, selectionStart: selectionStart + 2, selectionEnd: selectionStart + 2 };
  }

  const lineStart = body.lastIndexOf('\n', selectionStart - 1) + 1;
  const lineEndIdx = body.indexOf('\n', selectionEnd);
  const lineEnd = lineEndIdx === -1 ? body.length : lineEndIdx;
  const block = body.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  let deltaFirst = 0;
  let deltaTotal = 0;
  const updated = lines.map((line, i) => {
    if (shiftKey) {
      if (line.startsWith(indent)) {
        if (i === 0) deltaFirst = -2;
        deltaTotal -= 2;
        return line.slice(2);
      }
      if (line.startsWith(' ')) {
        if (i === 0) deltaFirst = -1;
        deltaTotal -= 1;
        return line.slice(1);
      }
      return line;
    }
    if (i === 0) deltaFirst = 2;
    deltaTotal += 2;
    return `${indent}${line}`;
  });

  const next = `${body.slice(0, lineStart)}${updated.join('\n')}${body.slice(lineEnd)}`;
  return {
    body: next,
    selectionStart: Math.max(lineStart, selectionStart + deltaFirst),
    selectionEnd: Math.max(lineStart, selectionEnd + deltaTotal),
  };
}

/**
 * Detects an active `[[wikilink` or `#tag` trigger directly before the caret.
 */
export function detectAutocompleteTrigger(body: string, caret: number): AutocompleteTrigger | null {
  const prefix = body.slice(0, caret);

  // Skip inside fenced code blocks
  const fenceCount = (prefix.match(/^```/gm) ?? []).length;
  if (fenceCount % 2 === 1) return null;

  // Check [[wikilink trigger
  const openBracket = prefix.lastIndexOf('[[');
  if (openBracket !== -1) {
    const after = prefix.slice(openBracket + 2);
    if (!after.includes(']]') && !after.includes('\n') && !after.includes('|') && after.length <= 64) {
      return {
        kind: 'wikilink',
        query: after,
        start: openBracket,
        end: caret,
      };
    }
  }

  // Check #tag trigger (must be after start-of-string or whitespace/punctuation)
  const tagMatch = /(?:^|[\s([,;])#([a-zA-Z0-9_-]{0,31})$/.exec(prefix);
  if (tagMatch) {
    const rawQuery = tagMatch[1];
    const hashPos = prefix.lastIndexOf('#');
    return {
      kind: 'tag',
      query: rawQuery,
      start: hashPos,
      end: caret,
    };
  }

  return null;
}

/**
 * Applies a chosen autocomplete suggestion and positions the caret right after it.
 */
export function applyAutocompleteSuggestion(
  body: string,
  trigger: AutocompleteTrigger,
  value: string,
): TextEditResult {
  const tail = body.slice(trigger.end);
  if (trigger.kind === 'wikilink') {
    const closingAlready = tail.startsWith(']]');
    const replacement = `[[${value}]]`;
    const next = `${body.slice(0, trigger.start)}${replacement}${closingAlready ? tail.slice(2) : tail}`;
    const caret = trigger.start + replacement.length;
    return { body: next, selectionStart: caret, selectionEnd: caret };
  }
  const needsSpace = !tail || !/^\s/.test(tail);
  const replacement = `#${value}${needsSpace ? ' ' : ''}`;
  const next = `${body.slice(0, trigger.start)}${replacement}${tail}`;
  const caret = trigger.start + replacement.length;
  return { body: next, selectionStart: caret, selectionEnd: caret };
}
