// Memory diagrams: step through a snippet and watch variables (left) and objects on the heap (right) change, with an
// arrow for every reference. Each step's state is defined in the activity and verified against a real run by
// site/verify.mjs, so the picture always matches what JavaScript does.
// Model: { lines: [...], steps: [{ line, vars: { name: primitiveText | { ref: "A" } }, heap: { A: "label" }, garbage?: ["B"], note }] }
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };

  function draw(svg, step, prev) {
    svg.replaceChildren();
    const defs = el("defs");
    const marker = el("marker", { id: `${svg.id}-arrow`, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" });
    marker.append(el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "currentColor" }));
    defs.append(marker);
    svg.append(defs);
    const vars = Object.entries(step.vars);
    const heap = Object.entries(step.heap);
    const rowH = 54;
    const height = Math.max(vars.length, heap.length, 1) * rowH + 50;
    svg.setAttribute("viewBox", `0 0 700 ${height}`);
    svg.append(el("text", { x: 20, y: 20, class: "mem-head" }, "Variables"), el("text", { x: 360, y: 20, class: "mem-head" }, "Objects (the heap)"));
    const heapY = {};
    const labelOf = (v) => (typeof v === "string" ? v : v.label);
    heap.forEach(([id, value], i) => { heapY[id] = 36 + i * rowH; });
    heap.forEach(([id, value], i) => {
      const label = labelOf(value);
      const y = heapY[id];
      const garbage = step.garbage?.includes(id);
      const changed = prev && prev.heap[id] !== undefined && labelOf(prev.heap[id]) !== label;
      const isNew = prev && prev.heap[id] === undefined;
      const g = el("g", { class: `mem-obj${garbage ? " garbage" : ""}${changed || isNew ? " changed" : ""}` });
      g.append(el("rect", { x: 360, y, width: 260, height: 38, rx: 8 }), el("text", { x: 372, y: y + 24 }, label));
      if (garbage) g.append(el("text", { x: 372, y: y + 52, class: "mem-note" }, "no references left: the garbage collector can reclaim it"));
      for (const target of value.to ?? []) {            // a reference held inside this object
        const ty = heapY[target] + 19;
        const bulge = 680 - (i % 2) * 18;
        g.append(el("path", { d: `M 620 ${y + 19} C ${bulge} ${y + 19}, ${bulge} ${ty}, 622 ${ty}`, class: "mem-arrow inner", "marker-end": `url(#${svg.id}-arrow)` }));
      }
      svg.append(g);
    });
    vars.forEach(([name, value], i) => {
      const y = 36 + i * rowH;
      const changed = prev && JSON.stringify(prev.vars[name]) !== JSON.stringify(value);
      const g = el("g", { class: `mem-var${changed ? " changed" : ""}` });
      g.append(el("text", { x: 20, y: y + 24, class: "mem-name" }, name), el("rect", { x: 110, y, width: 150, height: 38, rx: 6 }));
      if (typeof value === "object" && value.ref) {
        g.append(el("circle", { cx: 245, cy: y + 19, r: 5, class: "mem-dot" }));
        const ty = heapY[value.ref] + 19;
        g.append(el("path", { d: `M 250 ${y + 19} C 300 ${y + 19}, 310 ${ty}, 358 ${ty}`, class: "mem-arrow", "marker-end": `url(#${svg.id}-arrow)` }));
        g.append(el("text", { x: 122, y: y + 24, class: "mem-refnote" }, "reference →"));
      } else {
        g.append(el("text", { x: 122, y: y + 24 }, String(value)));
      }
      svg.append(g);
    });
  }

  function mount(card) {
    const model = JSON.parse(card.dataset.model);
    const svg = card.querySelector("svg");
    const lines = [...card.querySelectorAll(".mem-code li")];
    const note = card.querySelector(".mem-step-note");
    const counter = card.querySelector(".mem-counter");
    const prevBtn = card.querySelector("button.mem-prev");
    const nextBtn = card.querySelector("button.mem-next");
    const predict = card.querySelector("textarea.mem-predict");
    // What the learner predicted for the step now shown, displayed next to it so the two can be compared.
    const yours = document.createElement("p");
    yours.className = "mem-your-guess";
    yours.hidden = true;
    note.after(yours);
    const guesses = [];
    let i = -1;
    const show = () => {
      const guess = i >= 0 ? guesses[i] : "";
      yours.hidden = !guess;
      yours.textContent = guess ? `You predicted: ${guess}` : "";
      lines.forEach((li, k) => li.classList.toggle("current", i >= 0 && k === model.steps[i].line));
      if (i < 0) {
        svg.replaceChildren();
        note.textContent = "Nothing has run yet. Before each step, say (or type) what you expect to change, then press Next.";
      } else {
        draw(svg, model.steps[i], i > 0 ? model.steps[i - 1] : null);
        note.textContent = model.steps[i].note ?? "";
      }
      counter.textContent = `${Math.max(i + 1, 0)} / ${model.steps.length}`;
      prevBtn.disabled = i < 0;
      nextBtn.disabled = i >= model.steps.length - 1;
      if (i === model.steps.length - 1) {
        window.JsStore?.record(card.dataset.id, { done: true });
      }
    };
    nextBtn.addEventListener("click", () => {
      i++;
      if (predict) {
        guesses[i] = predict.value.trim();   // keep it to compare with what this step shows, then clear for the next
        predict.value = "";
      }
      show();
    });
    prevBtn.addEventListener("click", () => { i--; show(); });
    show();
  }
  window.JsMemory = { mount };
})();
