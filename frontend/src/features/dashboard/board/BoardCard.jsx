import { forwardRef } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

// One widget on the board. In edit mode its content is inert (nothing inside can be clicked or
// focused) and a grip layer on top takes the pointer for dragging.
const BoardCard = forwardRef(function BoardCard(
  { title, editing, live, style, resizable, onGripDown, onKeyDown, onRemove, onMove, children },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`board-card ${editing ? 'is-editing' : ''} ${live ? 'is-live' : ''}`}
      style={style}
      tabIndex={editing ? 0 : undefined}
      role={editing ? 'group' : undefined}
      aria-label={editing ? title : undefined}
      onKeyDown={editing ? onKeyDown : undefined}
    >
      <div className="widget" inert={editing || undefined}>
        {children}
      </div>
      {editing && (
        <>
          <div className="board-card__grip" onPointerDown={(e) => onGripDown?.(e, 'move')} aria-hidden="true" />
          <div className="board-card__tools">
            {onMove && (
              <>
                <button type="button" className="board-card__tool" aria-label={`Move ${title} up`} onClick={() => onMove(-1)}>
                  <ArrowUp size={14} aria-hidden="true" />
                </button>
                <button type="button" className="board-card__tool" aria-label={`Move ${title} down`} onClick={() => onMove(1)}>
                  <ArrowDown size={14} aria-hidden="true" />
                </button>
              </>
            )}
            <button type="button" className="board-card__tool" aria-label={`Remove ${title}`} onClick={onRemove}>
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          {resizable && (
            <div className="board-card__resize" onPointerDown={(e) => onGripDown?.(e, 'resize')} aria-hidden="true" title="Resize" />
          )}
        </>
      )}
    </div>
  );
});

export default BoardCard;
