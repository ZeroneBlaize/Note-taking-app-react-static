import React from 'react';
import { isSafeUrl } from '../lib/notesUtils';

interface SafeMarkdownProps {
  text: string;
  onToggleTask?: (lineIndex: number) => void;
  onOpenWikiLink?: (target: string) => void;
  onSelectTag?: (tag: string) => void;
  resolvedTitles?: ReadonlySet<string>;
}

const INLINE_RE = /(\[\[[^\]\n]+\]\]|\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|(?:^|[\s([,;])#[a-zA-Z][a-zA-Z0-9_-]{0,31}\b)/g;

function renderInline(
  line: string,
  opts: Omit<SafeMarkdownProps, 'text'>,
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  INLINE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = INLINE_RE.exec(line)) !== null) {
    const token = match[0];
    const start = match.index;
    if (start > lastIndex) {
      nodes.push(
        <React.Fragment key={`t-${keyCounter++}`}>{line.slice(lastIndex, start)}</React.Fragment>,
      );
    }

    if (token.startsWith('[[') && token.endsWith(']]')) {
      const inner = token.slice(2, -2);
      const [rawTarget, rawAlias] = inner.split('|');
      const target = rawTarget.trim();
      const label = (rawAlias ?? rawTarget).trim();
      const exists = opts.resolvedTitles?.has(target.toLowerCase()) ?? false;
      if (opts.onOpenWikiLink && target) {
        nodes.push(
          <button
            key={`w-${keyCounter++}`}
            type="button"
            className={`md-wikilink${exists ? '' : ' unresolved'}`}
            title={exists ? `Open "${target}"` : `Create "${target}"`}
            onClick={() => opts.onOpenWikiLink?.(target)}
          >
            {label}
          </button>,
        );
      } else {
        nodes.push(<span key={`w-${keyCounter++}`} className="md-wikilink">{label}</span>);
      }
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const sep = token.indexOf('](');
      const label = token.slice(1, sep);
      const url = token.slice(sep + 2, -1);
      if (isSafeUrl(url)) {
        nodes.push(
          <a
            key={`a-${keyCounter++}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="md-link"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(<React.Fragment key={`a-${keyCounter++}`}>{token}</React.Fragment>);
      }
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(<strong key={`b-${keyCounter++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(<em key={`i-${keyCounter++}`}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(<code key={`c-${keyCounter++}`}>{token.slice(1, -1)}</code>);
    } else {
      const hashIdx = token.indexOf('#');
      if (hashIdx >= 0) {
        const leading = token.slice(0, hashIdx);
        const tag = token.slice(hashIdx + 1);
        if (leading) {
          nodes.push(<React.Fragment key={`p-${keyCounter++}`}>{leading}</React.Fragment>);
        }
        if (opts.onSelectTag) {
          nodes.push(
            <button
              key={`tag-${keyCounter++}`}
              type="button"
              className="md-tag"
              onClick={() => opts.onSelectTag?.(tag.toLowerCase())}
            >
              #{tag}
            </button>,
          );
        } else {
          nodes.push(<span key={`tag-${keyCounter++}`} className="md-tag">#{tag}</span>);
        }
      } else {
        nodes.push(<React.Fragment key={`r-${keyCounter++}`}>{token}</React.Fragment>);
      }
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(<React.Fragment key={`e-${keyCounter++}`}>{line.slice(lastIndex)}</React.Fragment>);
  }
  return nodes;
}

export function InlineMarkdown({
  text,
  onOpenWikiLink,
  onSelectTag,
  resolvedTitles,
}: {
  text: string;
  onOpenWikiLink?: (target: string) => void;
  onSelectTag?: (tag: string) => void;
  resolvedTitles?: ReadonlySet<string>;
}) {
  return <>{renderInline(text, { onOpenWikiLink, onSelectTag, resolvedTitles })}</>;
}

export function SafeMarkdown({
  text,
  onToggleTask,
  onOpenWikiLink,
  onSelectTag,
  resolvedTitles,
}: SafeMarkdownProps) {
  const inlineOpts = { onToggleTask, onOpenWikiLink, onSelectTag, resolvedTitles };
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith('```')) {
        codeLines.push(lines[j]);
        j += 1;
      }
      blocks.push(
        <pre key={`code-${i}`} className="md-codeblock" tabIndex={0} role="region" aria-label={lang ? `${lang} code block` : 'Code block'}>
          {lang && <span className="md-code-lang">{lang}</span>}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      i = j;
      continue;
    }

    if (!trimmed) {
      blocks.push(<div key={`g-${i}`} className="md-gap" />);
      continue;
    }

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="md-hr" />);
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(<h4 key={`h4-${i}`}>{renderInline(trimmed.slice(4), inlineOpts)}</h4>);
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push(<h3 key={`h3-${i}`}>{renderInline(trimmed.slice(3), inlineOpts)}</h3>);
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push(<h2 key={`h2-${i}`}>{renderInline(trimmed.slice(2), inlineOpts)}</h2>);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      blocks.push(
        <blockquote key={`q-${i}`} className="md-quote">
          {renderInline(trimmed.slice(2), inlineOpts)}
        </blockquote>,
      );
      continue;
    }

    const taskMatch = /^[-*]\s+\[([ xX])\](?:\s+(.*))?$/.exec(trimmed);
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === 'x';
      const taskText = taskMatch[2] ?? '';
      const lineIdx = i;
      blocks.push(
        <label key={`task-${i}`} className={`md-task${checked ? ' done' : ''}`}>
          <input
            type="checkbox"
            checked={checked}
            disabled={!onToggleTask}
            onChange={() => onToggleTask?.(lineIdx)}
          />
          <span>{renderInline(taskText, inlineOpts)}</span>
        </label>,
      );
      continue;
    }

    const orderedMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed);
    if (orderedMatch) {
      blocks.push(
        <div key={`ol-${i}`} className="md-bullet">
          <span className="md-marker">{orderedMatch[1]}.</span>
          <span>{renderInline(orderedMatch[2], inlineOpts)}</span>
        </div>,
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push(
        <div key={`ul-${i}`} className="md-bullet">
          <span className="md-marker" aria-hidden="true">•</span>
          <span>{renderInline(trimmed.slice(2), inlineOpts)}</span>
        </div>,
      );
      continue;
    }

    blocks.push(<p key={`p-${i}`}>{renderInline(line, inlineOpts)}</p>);
  }

  return <div className="md-body">{blocks}</div>;
}
