(function (root) {
  'use strict';

  var DEFAULT_ARM_MS = 4000;
  var DEFAULT_HIGHLIGHT_MS = 2200;
  var DEFAULT_HIGHLIGHT_CLASS = 'is-jump-highlight';

  var armTimers = typeof WeakMap === 'function' ? new WeakMap() : null;
  var jumpTimers = typeof WeakMap === 'function' ? new WeakMap() : null;

  function resolveRecallFn(opts) {
    if (opts && typeof opts.recall === 'function') return opts.recall;
    if (root && root.RtApi && typeof root.RtApi.recallLocalMessage === 'function') {
      return root.RtApi.recallLocalMessage.bind(root.RtApi);
    }
    if (root && root.RT_API && typeof root.RT_API.recallLocalMessage === 'function') {
      return root.RT_API.recallLocalMessage.bind(root.RT_API);
    }
    if (root && typeof root.recallLocalMessage === 'function') {
      return root.recallLocalMessage;
    }
    return null;
  }

  function recallMessage(idOrKey, opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    var toast = typeof o.toast === 'function' ? o.toast : null;
    var refresh = typeof o.refresh === 'function' ? o.refresh : null;
    var fn = resolveRecallFn(o);

    if (!fn) {
      if (toast) toast('未找到可撤回的本地消息');
      return { ok: false, reason: 'recall_unavailable' };
    }

    var raw = fn(idOrKey);
    var res = raw && typeof raw === 'object' ? raw : { ok: !!raw };

    if (res.ok) {
      if (refresh) refresh();
      if (toast) toast('已撤回本地消息');
      return { ok: true, removed: res.removed !== undefined ? res.removed : res };
    }

    if (toast) toast('未找到可撤回的本地消息');
    return { ok: false, reason: res.reason || 'not_found' };
  }

  function clearArmTimer(btn) {
    var tid = armTimers ? armTimers.get(btn) : btn._rtArmTimer;
    if (tid) {
      clearTimeout(tid);
      if (armTimers) armTimers.delete(btn);
      else delete btn._rtArmTimer;
    }
  }

  function setArmTimer(btn, tid) {
    if (armTimers) armTimers.set(btn, tid);
    else btn._rtArmTimer = tid;
  }

  function resetConfirmBtn(btn) {
    clearArmTimer(btn);
    if (!btn.dataset) btn.dataset = {};
    if (Object.prototype.hasOwnProperty.call(btn.dataset, 'origLabel')) {
      btn.textContent = btn.dataset.origLabel;
      delete btn.dataset.origLabel;
    }
    delete btn.dataset.confirmArmed;
    if (btn.classList && typeof btn.classList.remove === 'function') {
      btn.classList.remove('is-armed');
    }
  }

  function confirmClearLocal(btn, onConfirm, opts) {
    if (!btn) return { armed: false, confirmed: false };
    var o = opts && typeof opts === 'object' ? opts : {};
    if (!btn.dataset) btn.dataset = {};

    if (btn.dataset.confirmArmed === '1') {
      resetConfirmBtn(btn);
      if (typeof onConfirm === 'function') onConfirm();
      return { armed: false, confirmed: true };
    }

    clearArmTimer(btn);
    btn.dataset.origLabel = typeof btn.textContent === 'string' ? btn.textContent : '';
    btn.dataset.confirmArmed = '1';
    btn.textContent = o.armedLabel || '确认清空？';
    if (btn.classList && typeof btn.classList.add === 'function') {
      btn.classList.add('is-armed');
    }

    var timeoutMs = typeof o.timeoutMs === 'number' && o.timeoutMs > 0 ? o.timeoutMs : DEFAULT_ARM_MS;
    var tid = setTimeout(function () {
      resetConfirmBtn(btn);
    }, timeoutMs);
    setArmTimer(btn, tid);

    return { armed: true, confirmed: false };
  }

  function findBySeq(container, seq) {
    if (!container || typeof container.querySelector !== 'function') return null;
    var escSeq = String(seq).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return container.querySelector('[data-seq="' + escSeq + '"]');
  }

  function jumpToSeq(seq, ctx) {
    if (seq === undefined || seq === null || String(seq) === '') {
      return { ok: false, target: null };
    }
    var c = ctx && typeof ctx === 'object' ? ctx : {};
    var cls = c.highlightClass || DEFAULT_HIGHLIGHT_CLASS;
    var stream = c.stream || (typeof document !== 'undefined' ? document : null);
    var target = findBySeq(stream, seq);

    if (!target && typeof c.ensureVisible === 'function') {
      c.ensureVisible(seq);
      target = findBySeq(c.stream || stream, seq);
    }

    if (!target) return { ok: false, target: null };

    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (target.classList && typeof target.classList.remove === 'function') {
      target.classList.remove(cls);
    }
    void target.offsetWidth;
    if (target.classList && typeof target.classList.add === 'function') {
      target.classList.add(cls);
    }

    var prevTid = jumpTimers ? jumpTimers.get(target) : target._rtJumpTimer;
    if (prevTid) clearTimeout(prevTid);

    var highlightMs = typeof c.highlightMs === 'number' && c.highlightMs > 0 ? c.highlightMs : DEFAULT_HIGHLIGHT_MS;
    var tid = setTimeout(function () {
      if (target.classList && typeof target.classList.remove === 'function') {
        target.classList.remove(cls);
      }
      if (jumpTimers) jumpTimers.delete(target);
      else delete target._rtJumpTimer;
    }, highlightMs);

    if (jumpTimers) jumpTimers.set(target, tid);
    else target._rtJumpTimer = tid;

    return { ok: true, target: target };
  }

  root.AiTownRoundtableActions = {
    recallMessage: recallMessage,
    confirmClearLocal: confirmClearLocal,
    jumpToSeq: jumpToSeq
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
