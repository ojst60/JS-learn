// Deliberately wrong. `node index.js` lints this file to show what each plugin catches.
import { useState } from "react";

var unused = 1;

export function Avatar({ user, size }) {
  if (size == "large") {
    const [open, setOpen] = useState(false); // hook called conditionally
  }
  return <img src={user.avatarUrl} onClick={() => setOpen(true)} />;
}
