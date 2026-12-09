import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// §13 Portals: render children into a DOM node OUTSIDE the parent's DOM tree
// (escapes overflow:hidden and z-index stacking), while React events still bubble through the React tree.
export function Modal({ open, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  const container = document.getElementById("modal-root") ?? document.body;

  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="modal" onClick={e => e.stopPropagation()}>
        {children}
        <button onClick={onClose}>close</button>
      </div>
    </div>,
    container
  );
}

export function ModalDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(true)}>open modal</button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <h3>Portal content</h3>
        <p>Rendered into #modal-root, outside this component's DOM.</p>
      </Modal>
    </div>
  );
}
