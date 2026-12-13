export function normalizeVector(x, y) {
  const m = Math.hypot(x, y);
  return m > 1 ? { x: x / m, y: y / m } : { x, y };
}
export function shapeStick(x, y, dead = 0.16, curve = 2) {
  const raw = Math.hypot(x, y);
  if (raw <= dead) return { x: 0, y: 0 };
  const magnitude = Math.min(1, (raw - dead) / (1 - dead)) ** curve,
    scale = magnitude / raw;
  return { x: x * scale, y: y * scale };
}
export function smoothAxis(current, target, dt, response = 30) {
  return (
    current + (target - current) * (1 - Math.exp(-response * Math.max(0, dt)))
  );
}
export function dragVector(dx, dy, radius = 52, deadzone = .08) {
  return shapeStick(dx / radius, dy / radius, deadzone, 1.2);
}
export function createInput(root, host = globalThis, options = {}) {
  const state = {
      x: 0,
      y: 0,
      attack: false,
      tool: false,
      spell: false,
      dodge: false,
      jump: false,
      interact: false,
      potion: false,
      menu: false,
      pause: false,
      map: false,
      journal: false,
      preset: false,
      build: false,
      spell3: false, // release 874: slot C
      utility: false, // release 874: the fixed utility button; 2026-11-15: save slot d, shown as slot A
      oculus: false, // 2026-11-15: the Oculus's own button under the compass
    },
    target = { x: 0, y: 0 },
    keys = new Set(),
    latch = new Set(),
    heldButtons = new Set(),
    drags = {}, dragOut = { x: 0, y: 0 }, // RIFT_AIM_PLAY: a held button's pointer (aimDrag)
    canvas = root.querySelector("#game");
  let movementPointer = null;
  const pointers = new Map();
  // Hold-or-tap buttons (Tim, 2026-12-12: hold Pack to talk to the spider; holdOrTap below). While a hold's `active()` says yes,
  // its button no longer latches on the press: a release under `ms` latches the button's own action (the tap, made on the
  // release), a press held `ms` latches `hold` instead (made in update() the frame it falls due, or on a late release). One record
  // per action, reused; the press's closures are made once a press, never a frame. While `active()` says no, nothing changes.
  const holds = {};
  const holdEnd = (H) => { H.id = null; H.key = null; H.el?.classList?.remove("holding"); };
  const holdFire = (H) => { H.fired = true; H.el?.classList?.remove("holding"); latch.add(H.hold); try { H.buzz?.(); } catch { /* no buzz */ } };
  const holdFor = (a) => { const H = a && holds[a]; return H && H.active() ? H : null; };
  const actions = {
    j: "attack",
    q: "tool",
    r: "tool",
    // 2026-11-15: the slot keys follow the on-screen letters (spell-slots.ts SLOT_LABELS) as F, G and C followed A, B and C
    // before: F presses slot A (the utility place), G slot B, C slot C, and B (the utility's old key) slot D.
    f: "utility",
    g: "spell",
    " ": "dodge",
    k: "jump",
    e: "interact",
    h: "potion",
    p: "pause",
    escape: "pause",
    m: "map",
    i: "menu",
    l: "journal",
    t: "preset",
    c: "spell2",
    b: "spell3",
    o: "oculus", // 2026-11-15: the Oculus button (it had no key of its own; B reached it while it was on the utility button)
  };
  function clearPointer() {
    movementPointer = null;
    pointers.clear();
    target.x = target.y = 0;
  }
  function reset() {
    keys.clear();
    latch.clear();
    heldButtons.clear();
    for (const k in drags) drags[k].on = false;
    for (const k in holds) { holds[k].seq++; holdEnd(holds[k]); } // a press under way makes nothing (its later release is ignored)
    clearPointer();
    state.x = state.y = 0;
    for (const k in state) if (k !== "x" && k !== "y") state[k] = false;
  }
  function keydown(e) {
    // A key typed into a text field (the spider's Talk box, a name) is the field's, never a game action or a step (2026-12-12:
    // typing "i" into the Talk panel opened the Pack over it, and Escape there resumed the game under it).
    if (typing(e.target)) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (actions[k] && !e.repeat) {
      const H = holdFor(actions[k]);
      if (!H) latch.add(actions[k]);
      else if (H.id === null && H.key === null) { H.seq++; H.key = k; H.at = performance.now(); H.fired = false; H.el = H.button; H.el?.classList?.add("holding"); }
    }
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))
      e.preventDefault();
  }
  function move(e) {
    const record = pointers.get(e.pointerId);
    if (!record) return;
    const dx = e.clientX - record.x,
      dy = e.clientY - record.y;
    if (Math.hypot(dx, dy) > 10) record.moved = true;
    if (movementPointer !== e.pointerId) return;
    const sensitivity = Math.max(.7, Math.min(1.8, Number(options.controlSensitivity) || 1)),
      v = dragVector(dx * sensitivity, dy * sensitivity, 52, Math.max(0, Math.min(.3, Number(options.controlDeadzone) || .08)));
    target.x = v.x;
    target.y = v.y;
  }
  canvas.onpointerdown = (e) => {
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      moved: false,
      started: performance.now(),
    });
    if (movementPointer === null) movementPointer = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
  };
  canvas.onpointermove = move;
  const release = (e) => {
    const record = pointers.get(e.pointerId);
    if (!record) return;
    const tap = !record.moved && performance.now() - record.started < 450,
      detail = {
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
      };
    pointers.delete(e.pointerId);
    if (movementPointer === e.pointerId) {
      movementPointer = null;
      target.x = target.y = 0;
    }
    if (tap) canvas.dispatchEvent(new CustomEvent("worldtap", { detail }));
  };
  canvas.onpointerup = release;
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    if (movementPointer === e.pointerId) {
      movementPointer = null;
      target.x = target.y = 0;
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (pointers.has(e.pointerId)) canvas.onpointercancel(e);
  };
  // Android Chrome's long press (Tim, 2026-11-25: "Android keeps recognising long presses as Chrome prompts"): a held action
  // button or a finger resting on the game opens no context menu, callout, selection or drag; text fields keep theirs. With
  // styles.css (touch-action, user-select, -webkit-touch-callout, -webkit-user-drag none) the charge keeps its pointer.
  const textField = (t) => !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable === true);
  const NOT_TYPED = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "color", "file", "image"]);
  const typing = (t) => textField(t) && !(t.tagName === "INPUT" && NOT_TYPED.has(String(t.type || "").toLowerCase())); // a box that takes typed text
  const noMenu = (e) => { if (!textField(e.target)) e.preventDefault(); };
  root.addEventListener?.("contextmenu", noMenu);
  root.addEventListener?.("dragstart", noMenu);
  canvas.oncontextmenu = (e) => e.preventDefault();
  host.addEventListener?.("keydown", keydown);
  host.addEventListener?.("keyup", (e) => {
    const k = e.key.toLowerCase(); keys.delete(k);
    for (const a in holds) { const H = holds[a]; if (H.key !== k) continue; const fired = H.fired; holdEnd(H); if (fired) continue; if (performance.now() - H.at >= H.ms) holdFire(H); else latch.add(a); }
  });
  host.addEventListener?.("blur", reset);
  root.addEventListener?.("visibilitychange", () => {
    if (root.hidden) reset();
  });
  // Release 126: action buttons fire on pointerdown, so an overlay (Pack, Map, Journal) can open under the finger
  // before the tap ends. The browser then delivers that same tap's click to whatever button now lies beneath it
  // (the Arcanum, Increase, Equip, Salvage...). Swallow the click that belongs to the action button's own gesture.
  let actionTap = null;
  const HOLD_ENDS = ["pointerup", "pointercancel"];
  const press = (b, e) => {
    const H = holdFor(b.dataset.action);
    if (H) return pressHold(H, b, e);
    e.preventDefault();
    actionTap = { button: b, pointerId: e.pointerId, until: performance.now() + 1500 };
    latch.add(b.dataset.action);
    heldButtons.add(b.dataset.action);
    // Release 281 (Tim: "We just want the button to be more responsive"): the button lights the instant it is touched.
    b.classList?.add("pressed"); clearTimeout(b.pressedTimer); b.pressedTimer = setTimeout(() => b.classList?.remove("pressed"), 160);
    // The release arrives where the press landed: the button itself, or the cluster for a press in a gap (release 181).
    // Reliable holds (Tim, 2026-11-25: "it's weirdly like a charge function that doesn't work reliably"): the press keeps its
    // pointer (an explicit capture, as touch already has), and the hold ends only on that pointer's own pointerup or
    // pointercancel, heard on the button and on the window alike, so a capture the browser drops (lostpointercapture) or a
    // thumb that drifts off the button mid-charge (pointerleave) no longer lets the charge go. A pointercancel (the browser
    // took the finger) ends the hold as a release, so the charge still fires rather than vanishing or sticking held.
    const source = e.currentTarget || b, id = e.pointerId;
    if (id != null) try { source.setPointerCapture?.(id); } catch { /* a pointer the browser no longer tracks */ }
    // RIFT_AIM_PLAY / CLONE_AIM (2026-12-02): the held button's pointer is followed while it is down, so a drag from the button can
    // aim (aimDrag below). One record per action, reused; only the press's own pointer moves it.
    const act = b.dataset.action, D = drags[act] || (drags[act] = { id: null, x0: 0, y0: 0, x: 0, y: 0, on: false });
    D.id = id; D.x0 = D.x = Number(e.clientX) || 0; D.y0 = D.y = Number(e.clientY) || 0; D.on = true;
    const drag = (q) => { if (!D.on || (q?.pointerId != null && id != null && q.pointerId !== id)) return; D.x = Number(q.clientX) || D.x; D.y = Number(q.clientY) || D.y; };
    const up = (q) => { if (q?.pointerId != null && id != null && q.pointerId !== id) return; heldButtons.delete(b.dataset.action); if (D.id === id) D.on = false; for (const t of HOLD_ENDS) { source.removeEventListener(t, up); host.removeEventListener?.(t, up); } source.removeEventListener("pointermove", drag); host.removeEventListener?.("pointermove", drag); };
    for (const t of HOLD_ENDS) { source.addEventListener(t, up); host.addEventListener?.(t, up); }
    source.addEventListener("pointermove", drag); host.addEventListener?.("pointermove", drag);
  };
  // A hold-or-tap press: one pointer at a time (a second finger on the same button does nothing: no double open); the press keeps
  // its pointer, and a finger that slides off the button (past `slop` px of its edge) cancels it, tap and hold alike, as does a
  // pointercancel. Other fingers (the stick, other buttons) are never looked at.
  const pressHold = (H, b, e) => {
    e.preventDefault?.();
    if (H.id !== null || H.key !== null) return;
    const source = e.currentTarget || b, id = e.pointerId ?? "pointer", seq = ++H.seq, r = b.getBoundingClientRect?.();
    if (e.pointerId != null) try { source.setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    H.id = id; H.at = performance.now(); H.fired = false; H.el = b;
    const box = r && r.width > 0 ? { l: r.left - H.slop, r: r.right + H.slop, t: r.top - H.slop, b: r.bottom + H.slop } : null;
    b.classList?.add("pressed"); clearTimeout(b.pressedTimer); b.pressedTimer = setTimeout(() => b.classList?.remove("pressed"), 160);
    b.classList?.add("holding");
    const mine = (q) => H.seq === seq && H.id === id && (q?.pointerId == null || q.pointerId === e.pointerId);
    const off = () => { for (const t of HOLD_ENDS) { source.removeEventListener(t, end); host.removeEventListener?.(t, end); } source.removeEventListener("pointermove", slide); host.removeEventListener?.("pointermove", slide); };
    const slide = (q) => { if (!mine(q) || !box) return; const x = Number(q.clientX), y = Number(q.clientY); if (x < box.l || x > box.r || y < box.t || y > box.b) { off(); holdEnd(H); } };
    const end = (q) => {
      if (H.seq !== seq || H.id !== id) { off(); return; } // reset, or slid off: nothing
      if (!mine(q)) return; // another finger's release
      off(); const fired = H.fired; holdEnd(H);
      if (fired || q.type === "pointercancel") return; // the hold already made its own; the browser took the finger: nothing
      if (performance.now() - H.at >= H.ms) holdFire(H); // a busy frame let the release beat update(): still the hold
      else latch.add(b.dataset.action); // the tap, on the release
    };
    for (const t of HOLD_ENDS) { source.addEventListener(t, end); host.addEventListener?.(t, end); }
    source.addEventListener("pointermove", slide); host.addEventListener?.("pointermove", slide);
  };
  root.querySelectorAll("[data-action]").forEach((b) => (b.onpointerdown = (e) => press(b, e)));
  // Release 179 (Tim's probe, 2026-10-18): a thumb that lands in the gap between action buttons pressed nothing; his
  // Dodge presses landed just off Dodge's lower-left curve. A press on the cluster itself goes to the button whose edge
  // is nearest, within GAP_REACH pixels, and Dodge (the action that has to land at once) wins ties by GAP_PRIORITY.
  const GAP_REACH = 24, GAP_PRIORITY = { dodge: 16, jump: -18 }; // release 281: wider, and Dodge wins any near tie (Tim: "Dodge needs to be incredibly sensitive"); release 501: Jump yields a gap press to the buttons round it
  root.querySelectorAll?.(".action-diamond").forEach((d) => (d.onpointerdown = (e) => {
    if (e.target !== d) return;
    let best = null, bestGap = GAP_REACH;
    for (const b of d.querySelectorAll("[data-action]")) {
      const r = b.getBoundingClientRect?.();
      if (!r || !r.width || b.hidden) continue;
      const gap = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) - Math.min(r.width, r.height) / 2 - (GAP_PRIORITY[b.dataset.action] || 0);
      if (gap < bestGap) { bestGap = gap; best = b; }
    }
    if (best) press(best, e);
  }));
  root.addEventListener?.("click", (e) => {
    const tap = actionTap;
    actionTap = null;
    if (!tap || performance.now() > tap.until || tap.button.contains(e.target)) return;
    if (e.pointerId != null && e.pointerId >= 0 && e.pointerId !== tap.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  return {
    state,
    reset,
    update(dt = 1 / 60) {
      if (movementPointer === null) {
        const v = normalizeVector(
          (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
            (keys.has("a") || keys.has("arrowleft") ? 1 : 0),
          (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
            (keys.has("w") || keys.has("arrowup") ? 1 : 0),
        );
        target.x = v.x;
        target.y = v.y;
      }
      const response = Math.max(10, Math.min(60, Number(options.controlSmoothing) || 30));
      state.x = smoothAxis(state.x, target.x, dt, response);
      state.y = smoothAxis(state.y, target.y, dt, response);
      for (const a in holds) { const H = holds[a]; if ((H.id !== null || H.key !== null) && !H.fired && performance.now() - H.at >= H.ms) holdFire(H); }
      for (const a of latch) state[a] = true;
      latch.clear();
    },
    // Makes `action`'s button (and its key) a hold-or-tap while `spec.active()` is true: { hold: the action a hold latches,
    // ms, slop (CSS px past the button's edge before a slide cancels), active(), buzz() (called once when a hold is made) }.
    // The button wears the class "holding" while a press that could become the hold is under way.
    holdOrTap(action, spec) {
      if (!(spec?.hold in state)) state[spec.hold] = false;
      holds[action] = { hold: spec.hold, ms: Math.max(1, Number(spec.ms) || 450), slop: Math.max(0, Number(spec.slop) || 0), active: spec.active || (() => false), buzz: spec.buzz || null,
        button: root.querySelector?.(`[data-action="${action}"]`) || null, el: null, id: null, key: null, at: 0, fired: false, seq: 0 };
    },
    // True while a hold-or-tap press of `action` is under way (pointer or key), not yet made.
    holding(action) { const H = holds[action]; return !!H && (H.id !== null || H.key !== null) && !H.fired; },
    // Look mode's pinch (close-view.ts mountCloseViewControls): a finger that began on the joystick and is then joined by a
    // second for a pinch stops moving the Wayfarer; its later moves and its release are ignored (no step, no world tap).
    releasePointer(id) {
      if (!pointers.has(id)) return false;
      pointers.delete(id);
      if (movementPointer === id) { movementPointer = null; target.x = target.y = 0; }
      return true;
    },
    // True while an action's key or on-screen button is held down (release 158: hold Act to leave the skiff).
    held(a) {
      if (heldButtons.has(a)) return true;
      for (const k in actions) if (actions[k] === a && keys.has(k)) return true;
      return false;
    },
    // RIFT_AIM_PLAY / CLONE_AIM: how far (CSS px, y down) the pointer holding action `a`'s button has moved since the press, or
    // null when no pointer holds it (a key has no drag). One object, reused.
    aimDrag(a) {
      const D = drags[a]; if (!D || !D.on || !heldButtons.has(a)) return null;
      dragOut.x = D.x - D.x0; dragOut.y = D.y - D.y0; return dragOut;
    },
    consume(k) {
      const v = state[k];
      state[k] = false;
      return v;
    },
  };
}
