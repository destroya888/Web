'use strict';

const EXEC = /delta|roblox|wininet|luau|codex|arceus|wave|fluxus|hydrogen|solara|xeno|trigon|swift|evon|atom|macsploit|potassium|synapse|krnl|script-ware|opiumware|electron|exploit/i;
const BROWSER = /mozilla|chrome|crios|safari|firefox|edg\/|opr\/|samsungbrowser|ucbrowser/i;

function isExecutorRequest(req) {
  const h = req.headers;
  const ua = h['user-agent'] || '';
  if (!ua) return false;
  if (!EXEC.test(ua)) return false;
  if (BROWSER.test(ua) && !/roblox|delta/i.test(ua)) return false;
  if (h['sec-fetch-mode'] === 'navigate') return false;
  if (h['sec-fetch-dest'] === 'document') return false;
  const accept = h['accept'] || '';
  if (/text\/html/i.test(accept)) return false;
  if (/^image\//i.test(accept)) return false;
  return true;
}

module.exports = { isExecutorRequest };