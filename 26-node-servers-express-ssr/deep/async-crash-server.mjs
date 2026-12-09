// Child process for deep/express5.mjs: an async handler that rejects, with NO asyncHandler wrapper.
// argv[2] = "express" (4.x) or "express5". Prints the port, then serves until it dies.
const express = (await import(process.argv[2])).default;
const app = express();
app.get("/async-boom", async () => { throw new Error("rejected inside an async handler"); });
app.get("/timer-boom", () => { setTimeout(() => { throw new Error("thrown inside a setTimeout callback"); }, 0); });
app.use((err, req, res, next) => res.status(500).json({ handledBy: "error middleware", message: err.message }));
const server = app.listen(0, () => console.log(`PORT ${server.address().port}`));
