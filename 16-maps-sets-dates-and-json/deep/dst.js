// Run by index.js with TZ=Europe/London: node deep/dst.js
// Daylight saving time in the UK: clocks go forward at 01:00 on 2024-03-31 and back at 02:00 on 2024-10-27.
const fmt = (d) => d.toString().slice(0, 33);
const out = {};
out.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const beforeSpring = new Date(2024, 2, 30, 12, 0);          // 30 March 12:00 local
out["start (local)"] = fmt(beforeSpring);
out["+ 24 hours of milliseconds"] = fmt(new Date(beforeSpring.getTime() + 24 * 3600 * 1000));
const plusOneDay = new Date(beforeSpring); plusOneDay.setDate(plusOneDay.getDate() + 1);
out["setDate(+1) (calendar day)"] = fmt(plusOneDay);

out["local 01:30 on 31 March (does not exist)"] = fmt(new Date(2024, 2, 31, 1, 30));
out["local 01:30 on 27 October (happens twice)"] = fmt(new Date(2024, 9, 27, 1, 30));
out["length of 31 March in hours"] = (new Date(2024, 3, 1) - new Date(2024, 2, 31)) / 3600000;
out["length of 27 October in hours"] = (new Date(2024, 9, 28) - new Date(2024, 9, 27)) / 3600000;
out["getTimezoneOffset in January (minutes)"] = new Date(2024, 0, 15).getTimezoneOffset();
out["getTimezoneOffset in July (minutes)"] = new Date(2024, 6, 15).getTimezoneOffset();
console.log(JSON.stringify(out, null, 1));
