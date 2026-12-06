'use strict';

const EXEC = /roblox|delta|wininet|luau|codex|arceus|wave|fluxus|hydrogen|solara|xeno|trigon|swift|evon|atom|macsploit|potassium|synapse|krnl|exploit/i;
const BROWSER = /mozilla|chrome|crios|safari|firefox|edg\/|opr\/|samsungbrowser|ucbrowser/i;

function isBrowser(req) {
  const h = req.headers;
  const ua = h['user-agent'] || '';
  if (h['sec-fetch-mode'] === 'navigate') return true;
  if (h['sec-fetch-dest'] === 'document') return true;
  if (!ua) return true;
  if (EXEC.test(ua)) return false;
  const accept = h['accept'] || '';
  if (/text\/html/i.test(accept)) return true;
  return BROWSER.test(ua);
}

module.exports = { isBrowser };