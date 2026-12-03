// Whether first-run setup has been finished or set aside on this computer.
// Read by the router before the first screen (not a React store), so plain
// functions; storage that is unavailable counts as "not done" for the session.

const KEY = 'evidra.setup';
let doneThisSession = false;

export const isSetupDone = () => {
  if (doneThisSession) return true;
  try {
    return localStorage.getItem(KEY) === 'done';
  } catch {
    return false;
  }
};

export const markSetupDone = () => {
  doneThisSession = true;
  try {
    localStorage.setItem(KEY, 'done');
  } catch {
    // not persisted; the session flag keeps it from asking again until restart
  }
};
