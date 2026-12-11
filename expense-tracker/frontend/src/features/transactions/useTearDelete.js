import { useCallback, useEffect, useRef, useState } from 'react';
import { tearOut } from '../../lib/tearOut';
import { effectsAllowed } from '../../lib/celebrate';

const UNDO_MS = 5000;

/**
 * Delete with Undo: the row tears out (or just goes, with effects off or reduced motion) and the
 * delete is only sent once the Undo toast has been up for 5 s, or sooner if another row is deleted
 * or the page closes. `mutate(id, { onError })` sends it.
 */
export function useTearDelete(mutate) {
  const [hidden, setHidden] = useState(() => new Set());
  const [toast, setToast] = useState(null); // { id, text }
  const [backId, setBackId] = useState(null);
  const pending = useRef(null); // { id, el, timer, torn }
  const mutateRef = useRef(mutate);
  useEffect(() => {
    mutateRef.current = mutate;
  });

  const setHiddenId = useCallback((id, on) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const send = useCallback(
    (id) => mutateRef.current(id, { onError: () => setHiddenId(id, false) }),
    [setHiddenId],
  );

  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    clearTimeout(p.timer);
    setHiddenId(p.id, true);
    setToast(null);
    send(p.id);
  }, [send, setHiddenId]);

  const tear = useCallback(
    (id, el, text) => {
      flush();
      const p = { id, el, torn: false };
      p.timer = setTimeout(() => {
        if (pending.current === p) flush();
      }, UNDO_MS);
      pending.current = p;
      setBackId(null);
      setToast({ id, text });
      tearOut(el, { animate: effectsAllowed() }).then(() => {
        p.torn = true;
        if (pending.current === p) setHiddenId(id, true);
      });
    },
    [flush, setHiddenId],
  );

  const undo = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    clearTimeout(p.timer);
    setToast(null);
    if (p.torn) {
      setHiddenId(p.id, false);
      setBackId(p.id);
    } else if (p.el) {
      // Undo before the gap closed: put the same row straight back.
      p.el.getAnimations().forEach((a) => a.cancel());
      p.el.style.visibility = '';
    }
  }, [setHiddenId]);

  // Leaving the page sends a delete that is still waiting.
  useEffect(() => flush, [flush]);

  return { hidden, toast, backId, tear, undo };
}
