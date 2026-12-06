import fs from "node:fs";
import path from "node:path";

// Age is a fallback only when no valid owner PID is available.
export const STALE_AFTER_MS = 10 * 60 * 1000;

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM means the process exists but belongs to someone else.
    return error.code === "EPERM";
  }
}

function readLock(file) {
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {}
  try {
    const info = JSON.parse(text);
    // Legacy lock files contain only the pid, which is itself valid JSON.
    if (typeof info === "number") return { pid: info, createdAt: NaN };
    return { pid: Number(info?.pid), createdAt: Number(info?.createdAt) };
  } catch {
    return { pid: Number.parseInt(text, 10), createdAt: NaN };
  }
}

export function isStale(file, now = Date.now()) {
  const { pid, createdAt } = readLock(file);
  if (Number.isInteger(pid) && pid > 0) return !isProcessAlive(pid);
  let started = createdAt;
  if (!Number.isFinite(started)) {
    try {
      started = fs.statSync(file).mtimeMs;
    } catch {
      return true;
    }
  }
  return now - started > STALE_AFTER_MS;
}

function acquire(file) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let fd;
    try {
      fd = fs.openSync(file, "wx");
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAt: Date.now() }));
      return fd;
    } catch (error) {
      if (fd !== undefined) {
        fs.closeSync(fd);
        fs.unlinkSync(file);
        throw error;
      }
      if (error.code !== "EEXIST") throw error;
      if (attempt === 0 && isStale(file)) {
        const recovery = file + ".recovery";
        try {
          fs.mkdirSync(recovery);
        } catch (err) {
          if (err.code === "EEXIST")
            throw Error(
              `Lock recovery already holds ${recovery}. If no writer is active, remove that directory and retry.`,
            );
          throw err;
        }
        try {
          if (fs.existsSync(file) && isStale(file)) fs.unlinkSync(file);
        } finally {
          fs.rmdirSync(recovery);
        }
        continue;
      }
      const { pid } = readLock(file);
      throw new Error(
        `Another write is in progress (lock ${file}, pid ${Number.isInteger(pid) ? pid : "unknown"}). ` +
          `If no other uiux/motion command is running, delete the lock file and retry.`,
      );
    }
  }
}

// Runs fn while holding <dir>/.write.lock. Reclaim dead owners or old locks without a valid PID.
export function withLock(dir, fn) {
  fs.mkdirSync(dir, { recursive: true });
  if (fs.lstatSync(dir).isSymbolicLink()) throw new Error("Refuse symlinked " + path.basename(dir));
  const file = path.join(dir, ".write.lock");
  const fd = acquire(file);
  try {
    return fn();
  } finally {
    fs.closeSync(fd);
    try {
      fs.unlinkSync(file);
    } catch {}
  }
}
