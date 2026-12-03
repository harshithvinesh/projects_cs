import { Plus } from 'lucide-react';
import { missingWidgets } from './layout';
import { WIDGETS } from './widgets';

// Widgets not on the board yet; clicking one adds it at the top.
export default function WidgetLibrary({ layout, onAdd }) {
  const ids = missingWidgets(layout);
  return (
    <section className="widget-lib" aria-label="Widget library">
      <p className="mono widget-lib__label">Widget library · click to add</p>
      {ids.length ? (
        <div className="widget-lib__grid">
          {ids.map((id) => (
            <button key={id} type="button" className="widget-lib__item" onClick={() => onAdd(id)}>
              <Plus size={16} aria-hidden="true" />
              <span>
                <strong>{WIDGETS[id].title}</strong>
                <small>{WIDGETS[id].hint}</small>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="widget-lib__empty">Every widget is on your board.</p>
      )}
    </section>
  );
}
