// download.js — saves a plan's calendar file in the browser.
//
// This is page code, so it lives outside engine/: the engine only builds the
// .ics text (buildIcs, icsFileName), and this file hands it to the browser.
// It puts the text in a "Blob" (a file held in memory), makes a temporary
// link to it, clicks the link so the browser saves the file, then tidies up.
// Needs engine/ics.js loaded first. Used by index.html and plan-check.html.

function downloadIcs(plan, now = new Date()) {
  const blob = new Blob([buildIcs(plan, now)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = icsFileName(plan);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);   // free the memory afterwards
}
