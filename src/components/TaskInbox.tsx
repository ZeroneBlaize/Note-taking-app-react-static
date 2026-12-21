import { useState } from 'react';
import type { TaskEntry } from '../types';
import { InlineMarkdown } from './SafeMarkdown';

interface TaskInboxProps {
  tasks: TaskEntry[];
  onToggleTask: (noteId: string, lineIndex: number) => void;
  onOpenNote: (noteId: string) => void;
}

export function TaskInbox({ tasks, onToggleTask, onOpenNote }: TaskInboxProps) {
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('open');

  const filtered = tasks.filter((t) => {
    if (filter === 'open') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const openCount = tasks.filter((t) => !t.done).length;
  const doneCount = tasks.length - openCount;

  return (
    <section className="special-view" aria-label="Tasks across all notes">
      <div className="special-header">
        <div>
          <p className="eyebrow">CROSS-NOTE ROLL-UP</p>
          <h2>Tasks ({openCount} open)</h2>
        </div>
        <div className="segmented" role="group" aria-label="Filter tasks">
          {([
            ['open', `Open (${openCount})`],
            ['done', `Done (${doneCount})`],
            ['all', `All (${tasks.length})`],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`seg-btn${filter === value ? ' active' : ''}`}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="empty">
          {filter === 'open'
            ? 'All caught up! Add `- [ ] Task` in any note to see it here.'
            : 'No tasks match this filter yet.'}
        </p>
      ) : (
        <div className="task-list">
          {filtered.map((task) => (
            <div key={`${task.noteId}:${task.lineIndex}`} className={`task-row${task.done ? ' done' : ''}`}>
              <label className="task-row-check">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => onToggleTask(task.noteId, task.lineIndex)}
                />
                <span>
                  <InlineMarkdown text={task.text} />
                </span>
              </label>
              <button
                type="button"
                className="backlink-chip"
                onClick={() => onOpenNote(task.noteId)}
              >
                {task.noteTitle} · {task.folder}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
