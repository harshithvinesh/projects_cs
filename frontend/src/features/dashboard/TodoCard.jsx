import { useState } from 'react';
import { Check, ListChecks, Plus, X } from 'lucide-react';
import Card from '../../components/ui/Card';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { errorMessage } from '../../api/client';
import { daysUntil, formatDay } from '../../lib/dates';
import { useTaskMutations, useTasks } from './useDues';

// PRD F19: a small to-do list. Open tasks first; tasks ticked off in the last 2 days stay (struck
// through) so a mis-tap is easy to undo.
const RECENT_DONE_MS = 2 * 24 * 60 * 60 * 1000;
const SHOW = 8;

function DueTag({ iso }) {
  const d = daysUntil(iso);
  if (d === 0) return <span className="todo__today">TODAY</span>;
  if (d < 0) return <span className="todo__late">{-d}D LATE</span>;
  return <span className="mono">{formatDay(iso)}</span>;
}

export default function TodoCard() {
  const tasks = useTasks();
  const { create, remove, toggle } = useTaskMutations();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');

  const [now] = useState(() => Date.now()); // fixed at mount; enough for "done in the last 2 days"
  const list = (tasks.data || []).filter((t) => !t.done || (t.doneAt && now - new Date(t.doneAt) < RECENT_DONE_MS));
  const open = (tasks.data || []).filter((t) => !t.done).length;

  function add(e) {
    e.preventDefault();
    if (!title.trim()) return;
    create.mutate({ title: title.trim() }, { onSuccess: () => setTitle('') });
  }

  return (
    <Card
      className="ov-todo"
      title={
        <>
          To <em>do</em>
        </>
      }
      icon={ListChecks}
      action={
        <>
          {tasks.data && <span className="mono">{open} left</span>}
          <button type="button" className="icon-btn icon-btn--sm" onClick={() => setAdding((a) => !a)} aria-label="Add a task" aria-expanded={adding}>
            <Plus size={16} />
          </button>
        </>
      }
    >
      {adding && (
        <form className="todo__add" onSubmit={add}>
          <label className="visually-hidden" htmlFor="new-task">
            New task
          </label>
          <input
            id="new-task"
            className="input"
            placeholder="e.g. Send invoice to Meera"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            autoFocus
          />
          <button type="submit" className="mini-btn mini-btn--ink" disabled={create.isPending}>
            ADD
          </button>
        </form>
      )}
      {create.isError && (
        <p className="field__error" role="alert">
          {errorMessage(create.error)}
        </p>
      )}

      {tasks.isPending ? (
        <Skeleton height={120} radius={12} />
      ) : tasks.isError ? (
        <ErrorState compact error={tasks.error} onRetry={tasks.refetch} />
      ) : list.length === 0 ? (
        <p className="dues__empty">
          Nothing to do. Enjoy it, or{' '}
          <button type="button" className="link-btn" onClick={() => setAdding(true)}>
            add a task
          </button>
          .
        </p>
      ) : (
        <ul className="todo">
          {list.slice(0, SHOW).map((t) => (
            <li key={t.id} className={`todo__item ${t.done ? 'is-done' : ''}`}>
              <button
                type="button"
                role="checkbox"
                aria-checked={t.done}
                className="todo__check"
                onClick={() => toggle.mutate({ id: t.id, done: !t.done })}
                aria-label={`${t.done ? 'Not done' : 'Done'}: ${t.title}`}
              >
                {t.done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
              </button>
              <div className="todo__body">
                <p className="todo__title">{t.title}</p>
                {t.client && <p className="mono">{t.client.name}</p>}
              </div>
              {t.dueDate && !t.done && <DueTag iso={t.dueDate} />}
              <button type="button" className="todo__remove" onClick={() => remove.mutate(t.id)} aria-label={`Remove ${t.title}`} title="Remove">
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
