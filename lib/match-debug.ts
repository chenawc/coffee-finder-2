export type MatchDebug = string[];

export function formatCause(cause: unknown) {
  if (!(cause instanceof Error)) {
    return String(cause);
  }

  const nested = (cause as { cause?: { code?: string; message?: string } })
    .cause;
  if (nested?.code) {
    return `${cause.message} (${nested.code})`;
  }
  return cause.message;
}

export function debugNote(debug: MatchDebug, service: string, detail: string) {
  debug.push(`${service}: ${detail}`);
}

export function withDebug(message: string, debug: MatchDebug) {
  if (debug.length === 0) {
    return message;
  }
  return `${message}\n\n[debug]\n${debug.join("\n")}`;
}

export function logMatchSection(title: string, lines: string[]) {
  console.log(`\n[match debug] ${title} (${lines.length})`);
  if (lines.length === 0) {
    console.log("  (none)");
    return;
  }
  for (const [index, line] of lines.entries()) {
    console.log(`  ${index + 1}. ${line}`);
  }
}
