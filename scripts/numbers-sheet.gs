/**
 * Google Apps Script for the group's numbers sheet ("Kanalen simulator: numbers to fill in").
 * Every 10 minutes it checks whether a value, a source or a code has changed, and if so asks Vercel to rebuild the
 * live site, which reads the sheet while it builds. Who entered a number (column F) is not looked at.
 *
 * One-time setup (about 5 minutes):
 *  1. Vercel: the kanalen-sim project › Settings › Git › Deploy Hooks. Name it "Numbers sheet", branch "production",
 *     and copy the address it gives you.
 *  2. The sheet: Extensions › Apps Script. Replace what is there with this file and save.
 *  3. In Apps Script: Project Settings (the gear) › Script properties › Add script property.
 *     Property: DEPLOY_HOOK_URL, value: the address from step 1. Save.
 *  4. Back in the editor, choose "install" in the function list and press Run. Accept the permissions it asks for.
 *     From then on it runs by itself. To test it at once, choose "deployNow" and press Run.
 *
 * The hook address can rebuild the site, so it lives in the script properties, not in the sheet.
 */

const TAB = 'Numbers';

/** What the site reads: values and sources (D:E) and codes (K), from row 6 down. */
function watchedHash_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(TAB);
  const last = sheet.getLastRow();
  if (last < 6) return '';
  const valuesAndSources = sheet.getRange(6, 4, last - 5, 2).getValues();
  const codes = sheet.getRange(6, 11, last - 5, 1).getValues();
  const data = JSON.stringify([valuesAndSources, codes]);
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, data));
}

function hookUrl_() {
  const url = PropertiesService.getScriptProperties().getProperty('DEPLOY_HOOK_URL');
  if (!url) throw new Error('Set DEPLOY_HOOK_URL under Project Settings › Script properties (see the top of this file).');
  return url;
}

/** Asks Vercel to rebuild the live site once. */
function deployNow() {
  UrlFetchApp.fetch(hookUrl_(), { method: 'post' });
}

/** Runs every 10 minutes: rebuilds the live site if the values, sources or codes changed since last time. */
function checkForChanges() {
  const props = PropertiesService.getScriptProperties();
  const hash = watchedHash_();
  if (hash === props.getProperty('lastHash')) return;
  deployNow();
  props.setProperty('lastHash', hash);
}

/** Run once: starts the 10-minute check, and remembers the sheet as it is now so nothing is rebuilt straight away. */
function install() {
  hookUrl_();
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'checkForChanges') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('checkForChanges').timeBased().everyMinutes(10).create();
  PropertiesService.getScriptProperties().setProperty('lastHash', watchedHash_());
}
