// ==UserScript==
// @name         Valentine Portals — Mansion & Basement
// @namespace    ValentinePortals
// @homepageURL  https://github.com/Senstinju/Valentine-Portals
// @supportURL   https://github.com/Senstinju/Valentine-Portals/issues
// @updateURL    https://raw.githubusercontent.com/Senstinju/Valentine-Portals/refs/heads/main/Valentine-Portals.user.js
// @downloadURL  https://raw.githubusercontent.com/Senstinju/Valentine-Portals/refs/heads/main/Valentine-Portals.user.js
// @version      0.4.2
// @description  Walk onto the configured Magic Marks to travel between Mansion Valentine~ and Valentine's Basement. Supports slow leave.
// @match        https://www.bondageprojects.elementfx.com/*
// @match        https://bondageprojects.elementfx.com/*
// @match        https://www.bondageprojects.com/*
// @match        https://bondageprojects.com/*
// @match        https://www.bondageeurope.com/*
// @match        https://bondageeurope.com/*
// @match        https://www.bondage-europe.com/*
// @match        https://bondage-europe.com/*
// @match        https://www.bondage-asia.com/*
// @match        https://bondage-asia.com/*
// @author       Luminas Valentine
// @license      MIT
// @grant        none
// @sandbox      raw
// @run-at       document-idle
// @noframes
// ==/UserScript==

/*
MIT License
Copyright (c) 2026 Luminas Valentine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

(() => {
  'use strict';
  if (window.ValentinePortals) return;

  // Public version: works for the locally logged-in player, without an account allowlist.
  const PORTALS = [
    { room: 'Mansion Valentine~', x: 6, y: 10, objectID: 394, target: "Valentine's Basement" },
    { room: "Valentine's Basement", x: 20, y: 35, objectID: 394, target: 'Mansion Valentine~' }
  ];
  const POLL_MS = 250;
  const STAND_MS = 650;
  const ROOM_GRACE_MS = 1500;
  let paused = false, busy = false, closed = false;
  let lastRoom = '', roomSince = 0, armed = false, enteredAt = null;
  let retryTarget = null, accountAtStart = null;
  let ui = null, info = null, pauseButton = null, retryButton = null, closeButton = null;
  let lastText = 'Waiting for the game…';
  let removeDragHandlers = () => {};
  let uiAccount = null;
  const positionKey = () => 'ValentinePortals.position.'+player()?.MemberNumber;

  function player() { return typeof Player === 'undefined' ? null : Player; }
  function roomData() { return typeof ChatRoomData === 'undefined' ? null : ChatRoomData; }
  function roomKey() {
    const room = roomData();
    return room ? JSON.stringify([room.Name, room.Space]) : '';
  }
  function say(text) {
    lastText = text;
    if (info) info.textContent = text;
  }
  function controls() {
    if (!pauseButton) return;
    pauseButton.disabled = busy;
    closeButton.disabled = busy;
    pauseButton.textContent = paused ? 'Enable' : 'Pause';
    retryButton.hidden = !retryTarget;
    retryButton.disabled = busy || !!roomData();
  }
  function makeDraggable(panel, handle) {
    let drag = null;
    const storageKey = positionKey();
    handle.style.cssText = 'display:block;cursor:grab;user-select:none;touch-action:none;padding:3px 0';
    handle.title = 'Drag to move this window';
    panel.style.maxWidth = 'min(330px, calc(100vw - 32px))';
    panel.style.maxHeight = 'calc(100vh - 32px)';
    panel.style.overflow = 'auto';
    function place(x, y) {
      const rect = panel.getBoundingClientRect();
      const left = Math.max(0, Math.min(x, Math.max(0, window.innerWidth-rect.width)));
      const top = Math.max(0, Math.min(y, Math.max(0, window.innerHeight-rect.height)));
      panel.style.right = 'auto'; panel.style.bottom = 'auto';
      panel.style.left = left+'px'; panel.style.top = top+'px';
    }
    function save() {
      const rect = panel.getBoundingClientRect();
      try { localStorage.setItem(storageKey, JSON.stringify({x:rect.left,y:rect.top})); } catch {}
    }
    function fit() {
      if (panel.hidden) return;
      const rect = panel.getBoundingClientRect();
      place(rect.left, rect.top);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) place(saved.x,saved.y);
    } catch {}
    const down = event => {
      if (event.button !== 0 || event.isPrimary === false) return;
      const rect = panel.getBoundingClientRect();
      drag = {id:event.pointerId,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
      handle.setPointerCapture(event.pointerId);
      handle.style.cursor = 'grabbing';
      event.preventDefault(); event.stopPropagation();
    };
    const move = event => {
      if (!drag || drag.id !== event.pointerId) return;
      place(event.clientX-drag.dx,event.clientY-drag.dy);
      event.preventDefault(); event.stopPropagation();
    };
    const end = event => {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null; handle.style.cursor = 'grab';
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      save(); event.stopPropagation();
    };
    const lost = () => {
      if (!drag) return;
      drag = null; handle.style.cursor = 'grab'; save();
    };
    handle.addEventListener('pointerdown',down);
    handle.addEventListener('pointermove',move);
    handle.addEventListener('pointerup',end);
    handle.addEventListener('pointercancel',end);
    handle.addEventListener('lostpointercapture',lost);
    window.addEventListener('resize',fit);
    // Status text can change the panel's height; keep its heading on screen.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    observer?.observe(panel);
    return () => {
      window.removeEventListener('resize',fit);
      observer?.disconnect();
      for (const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',lost]]) {
        handle.removeEventListener(name,fn);
      }
    };
  }
  function mount() {
    if (ui || !document.body || !sameAccount()) return;
    ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483646;background:#21151b;color:#fff;padding:12px;border:2px solid #c84963;border-radius:8px;font:14px sans-serif;max-width:330px';
    const title = document.createElement('b');
    title.textContent = 'Valentine Portals';
    info = document.createElement('p');
    info.textContent = lastText;
    const button = (text, action) => {
      const b = document.createElement('button');
      b.textContent = text; b.style.margin = '3px'; b.onclick = action; ui.append(b); return b;
    };
    ui.append(title, info);
    pauseButton = button('Pause', () => {
      if (busy) return;
      paused = !paused; armed = false; enteredAt = null;
      say(paused ? 'Paused.' : 'Enabled. Walk off the portal, then step onto it again.');
      controls();
    });
    retryButton = button('Retry destination', () => {
      if (!busy && retryTarget && !roomData()) void transfer(null, retryTarget);
    });
    closeButton = button('Close', close);
    document.body.append(ui);
    removeDragHandlers = makeDraggable(ui, title);
    controls();
  }
  function requiredAPIs() {
    return typeof ServerRoomJoin === 'function' && typeof ChatRoomCanLeave === 'function' &&
      typeof ChatRoomAttemptLeave === 'function' && typeof ChatRoomSlowLeaveCancel === 'function' &&
      typeof MapManager !== 'undefined' && typeof MapManager.Map?.getObject === 'function';
  }
  function inChat() {
    if (typeof CommonGetScreen !== 'function') return false;
    const screen = CommonGetScreen();
    return screen?.[0] === 'Online' && screen?.[1] === 'ChatRoom';
  }
  function sameAccount() {
    const id = player()?.MemberNumber;
    return Number.isSafeInteger(id) && id > 0 &&
      (accountAtStart === null || id === accountAtStart);
  }
  function atPortal(portal) {
    const pos = player()?.MapData?.Pos;
    return pos?.X === portal.x && pos?.Y === portal.y;
  }
  function blockedReason() {
    if (typeof ChatRoomMapViewEditMode !== 'undefined' && ChatRoomMapViewEditMode) return 'Exit map editing first.';
    if (!ChatRoomCanLeave()) return 'The game does not currently allow you to leave this room.';
    if (typeof ChatRoomSlowtimer !== 'undefined' && ChatRoomSlowtimer !== 0) return 'A leave attempt is already running. Finish or cancel it first.';
    if (typeof ServerIsLoggedIn === 'function' && !ServerIsLoggedIn()) return 'Not connected to the game server.';
    return null;
  }
  function errorText(error) {
    return error?.message || error?.name || String(error ?? 'Unknown error');
  }
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function leaveThroughGame(portal) {
    const source = roomKey();
    // Let the game start its normal fast/slow leave. Never replace its timer.
    ChatRoomAttemptLeave();
    const ownedTimer = typeof ChatRoomSlowtimer === 'number' ? ChatRoomSlowtimer : 0;
    const remaining = ownedTimer && typeof CurrentTime === 'number' ? Math.max(0, ownedTimer-CurrentTime) : 0;
    const deadline = Date.now()+Math.max(30000, remaining+20000);
    try {
      while (roomData()) {
        if (!sameAccount()) throw Error('Account changed.');
        if (roomKey() !== source) throw Error('You entered another room. Portal cancelled.');
        if (!ownedTimer || ChatRoomSlowtimer !== ownedTimer ||
            (typeof ChatRoomSlowStop !== 'undefined' && ChatRoomSlowStop)) {
          throw Error('Leaving was cancelled or interrupted. Step off the portal to retry.');
        }
        if (!atPortal(portal)) throw Error('You left the portal field. Teleport cancelled.');
        if (!ChatRoomCanLeave()) throw Error('Leaving is now blocked. Teleport cancelled.');
        if (Date.now() >= deadline) throw Error('Leaving timed out. No room switch was forced.');
        const seconds = typeof CurrentTime === 'number' ? Math.max(0,Math.ceil((ownedTimer-CurrentTime)/1000)) : null;
        say('Leaving normally'+(seconds === null ? '' : ' — '+seconds+'s remaining')+'. Waiting to travel to '+portal.target+'…');
        await delay(200);
      }
      // ChatRoomLeave clears the room before the game's screen change finishes.
      const lobbyDeadline = Date.now()+10000;
      while (!inSearch()) {
        if (!sameAccount()) throw Error('Account changed.');
        if (roomData()) throw Error('Another room is already active.');
        if (Date.now() >= lobbyDeadline) throw Error('Room selection did not finish loading.');
        await delay(100);
      }
    } catch (error) {
      // Cancel only the attempt this portal started, and only in its original room.
      if (sameAccount() && roomKey() === source && ownedTimer && ChatRoomSlowtimer === ownedTimer) {
        ChatRoomSlowLeaveCancel();
      }
      throw error;
    }
  }
  async function waitForRoom(name) {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      if (!sameAccount()) throw Error('Account changed.');
      if (roomData()?.Name === name && player()?.MapData?.Pos && inChat()) return;
      if (roomData() && roomData().Name !== name) throw Error('You entered a different room.');
      await delay(200);
    }
    throw Error('The destination map did not finish loading.');
  }
  async function transfer(portal, target) {
    if (closed || busy || !sameAccount() || !requiredAPIs()) return;
    if (portal) {
      if (paused || !inChat() || roomData()?.Name !== portal.room || !atPortal(portal)) return;
      if (MapManager.Map.getObject(portal.x, portal.y)?.ID !== portal.objectID) return;
      const reason = blockedReason();
      if (reason) { armed = false; enteredAt = null; say(reason+' Step off to retry.'); return; }
    } else if (roomData() || !inSearch()) return;

    busy = true; armed = false; enteredAt = null;
    retryTarget = null; accountAtStart = player().MemberNumber;
    controls();
    try {
      say('Travelling to '+target+'…');
      if (portal) {
        await leaveThroughGame(portal);
      }
      if (!sameAccount() || player().MemberNumber !== accountAtStart) throw Error('Account changed.');
      if (roomData()) throw Error('A room is already active. Join cancelled.');
      if (!inSearch()) throw Error('The room selection screen is not ready.');
      const result = await ServerRoomJoin(target);
      if (!result || typeof result.ok !== 'function' || !result.ok()) {
        throw Error(errorText(result?.error));
      }
      await waitForRoom(target);
      say('Arrived in '+target+'. Portals rearm after you walk off the portal field.');
    } catch (error) {
      console.error('[Valentine Portals]', error);
      // Never repeatedly leave/join, create rooms, or redirect from another room.
      retryTarget = !roomData() && sameAccount() ? target : null;
      say('Portal failed: '+errorText(error)+(retryTarget ? ' You can retry from room selection or join manually.' : ''));
    } finally {
      busy = false; accountAtStart = null; armed = false; enteredAt = null;
      lastRoom = roomKey(); roomSince = Date.now();
      controls();
    }
  }
  function inSearch() {
    if (typeof CommonGetScreen !== 'function') return false;
    const screen = CommonGetScreen();
    return screen?.[0] === 'Online' && screen?.[1] === 'ChatSearch';
  }
  function tick() {
    if (closed) return;
    if (!sameAccount()) {
      armed = false; enteredAt = null; lastRoom = '';
      if (ui) ui.hidden = true;
      return;
    }
    if (uiAccount !== player().MemberNumber) {
      // A login change in the same tab must not reuse the previous account's UI or retry target.
      removeDragHandlers(); ui?.remove();
      ui = info = pauseButton = retryButton = closeButton = null;
      uiAccount = player().MemberNumber;
      retryTarget = null; paused = false; lastRoom = ''; armed = false; enteredAt = null;
      lastText = 'Walk off the portal field, then step onto it to travel.';
    }
    mount();
    if (ui) ui.hidden = false;
    controls();
    if (busy) return;
    if (!requiredAPIs()) { say('Waiting for the required game functions…'); return; }
    const key = roomKey();
    if (key !== lastRoom) {
      lastRoom = key; roomSince = Date.now(); armed = false; enteredAt = null;
      if (key) { retryTarget = null; say('Walk off the portal field, then step onto it to travel.'); }
    }
    if (paused || !inChat() || !key || Date.now()-roomSince < ROOM_GRACE_MS) return;
    const portal = PORTALS.find(p => p.room === roomData().Name);
    if (!portal) { armed = false; enteredAt = null; say('No portal configured for this room.'); return; }
    if (!atPortal(portal)) { armed = true; enteredAt = null; return; }
    // On installation / arrival on the portal, require an off-field observation first.
    if (!armed) return;
    if (typeof ChatRoomMapViewEditMode !== 'undefined' && ChatRoomMapViewEditMode) return;
    if (MapManager.Map.getObject(portal.x, portal.y)?.ID !== portal.objectID) {
      armed = false; enteredAt = null;
      say('Expected Magic Mark (394) is missing at ('+portal.x+', '+portal.y+').'); return;
    }
    if (enteredAt === null) enteredAt = Date.now();
    if (Date.now()-enteredAt >= STAND_MS) void transfer(portal, portal.target);
  }
  function safeTick() {
    try { tick(); }
    catch (error) { paused = true; armed = false; say('Paused: '+errorText(error)); console.error('[Valentine Portals]',error); controls(); }
  }
  function close() {
    if (busy) return;
    closed = true; clearInterval(timer); removeDragHandlers(); ui?.remove(); delete window.ValentinePortals;
  }
  const timer = setInterval(safeTick, POLL_MS);
  window.ValentinePortals = { close };
  safeTick();
})();
