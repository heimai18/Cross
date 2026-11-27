import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

async function git(directory, ...args) {
  const { stdout } = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", ...args], {
    cwd: directory,
    encoding: "utf8",
    timeout: 10000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  return stdout;
}

function parseStatus(output) {
  const state = {
    branch: "", head: "", upstream: "", ahead: 0, behind: 0, stash: 0,
    untracked: [], unstaged: [], staged: [], conflicts: [],
  };
  const records = output.split("\0");
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    if (record.startsWith("# ")) {
      const space = record.indexOf(" ", 2);
      const key = record.slice(2, space);
      const value = record.slice(space + 1);
      if (key === "branch.head") state.branch = value === "(detached)" ? "" : value;
      if (key === "branch.oid") state.head = value === "(initial)" ? "" : value;
      if (key === "branch.upstream") state.upstream = value;
      if (key === "branch.ab") [state.ahead, state.behind] = value.split(" ").map((count) => Math.abs(Number(count)));
      if (key === "stash") state.stash = Number(value);
      continue;
    }
    if (record.startsWith("? ")) {
      state.untracked.push({ path: record.slice(2), code: "?" });
      continue;
    }
    const ordinary = record.match(/^1 (..) (?:\S+ ){6}([\s\S]+)$/);
    const moved = record.match(/^2 (..) (?:\S+ ){7}([\s\S]+)$/);
    const conflict = record.match(/^u (..) (?:\S+ ){8}([\s\S]+)$/);
    if (conflict) {
      state.conflicts.push({ path: conflict[2], code: conflict[1] });
      continue;
    }
    const change = ordinary ?? moved;
    if (!change) continue;
    const [, [index, worktree], path] = change;
    const from = moved ? records[++i] : "";
    if (index !== ".") state.staged.push({ path, from, code: index });
    if (worktree !== ".") state.unstaged.push({ path, code: worktree });
  }
  return state;
}

async function hasMarker(directory, name) {
  try {
    await access(join(directory, name));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function readOperation(directory) {
  const markers = [
    ["rebase-merge", "正在变基（rebase）"],
    ["rebase-apply", "正在变基或应用补丁"],
    ["MERGE_HEAD", "正在合并（merge）"],
    ["CHERRY_PICK_HEAD", "正在拣选提交（cherry-pick）"],
    ["REVERT_HEAD", "正在撤销提交（revert）"],
    ["BISECT_START", "正在二分排查（bisect）"],
    ["sequencer", "正在处理一组提交"],
  ];
  const present = await Promise.all(markers.map(([name]) => hasMarker(directory, name)));
  return markers[present.indexOf(true)]?.[1] ?? "";
}

async function readCommits(directory, head) {
  if (!head) return [];
  const output = await git(directory, "log", "-10", "-z", "--format=%h%x00%aI%x00%s", head, "--");
  const fields = output.split("\0");
  const commits = [];
  for (let i = 0; i + 2 < fields.length; i += 3) {
    const [hash, date, subject] = fields.slice(i, i + 3);
    commits.push({ hash, date, subject });
  }
  return commits;
}

async function readBranches(directory) {
  const output = await git(directory, "for-each-ref", "--sort=refname",
    "--format=%(refname:lstrip=2)%00%(objectname:short)", "refs/heads");
  return output.trimEnd().split("\n").filter(Boolean).map((line) => {
    const [name, hash] = line.split("\0");
    return { name, hash };
  });
}

export async function readGitState(directory) {
  const output = await git(directory, "status", "--porcelain=v2", "--branch", "--ahead-behind",
    "--show-stash", "--untracked-files=all", "-z");
  const status = parseStatus(output);
  const [commits, branches, operation] = await Promise.all([
    readCommits(directory, status.head),
    readBranches(directory),
    git(directory, "rev-parse", "--absolute-git-dir").then((path) => readOperation(path.trimEnd())),
  ]);
  return { ...status, commits, branches, operation };
}
