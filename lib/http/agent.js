'use strict';

const EXEC = /delta|roblox|wininet|luau|codex|arceus|wave|fluxus|hydrogen|solara|xeno|trigon|swift|evon|atom|macsploit|potassium|synapse|krnl|script-ware|opiumware|electron|cheat|exploit/i;
const BROWSER = /mozilla|chrome|crios|safari|firefox|edg\/|opr\/|samsungbrowser|ucbrowser|headless/i;

function isExecutor(ua) {
  if (!ua) return false;
  if (EXEC.test(ua)) return true;
  if (BROWSER.test(ua)) return false;
  return false;
}

module.exports = { isExecutor };