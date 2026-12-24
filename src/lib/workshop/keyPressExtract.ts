type LooseRecord = Record<string, any>;

function splitMacroLines(text: unknown): string[] {
  return String(text || "")
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

function joinMacroLines(lines: string[]): string {
  return lines.filter(Boolean).join("\n");
}

function isMacroBlock(block: LooseRecord | null | undefined): boolean {
  return (block?.kind === "Action" || block?.kind === "Repeat") && block.text;
}

function findCommonLinePrefix(texts: string[]): string[] {
  if (!Array.isArray(texts) || texts.length < 2) {
    return [];
  }

  const lineLists = texts.map(splitMacroLines);
  const minLength = Math.min(...lineLists.map(lines => lines.length));
  let prefixLength = 0;

  for (let index = 0; index < minLength; index += 1) {
    const line = lineLists[0][index];
    if (lineLists.every(lines => lines[index] === line)) {
      prefixLength += 1;
    } else {
      break;
    }
  }

  return prefixLength > 0 ? lineLists[0].slice(0, prefixLength) : [];
}

function mergeKeyPress(...parts: unknown[]): string {
  const lines: string[] = [];
  const seen = new Set();

  for (const part of parts) {
    for (const line of splitMacroLines(part)) {
      if (seen.has(line)) {
        continue;
      }
      seen.add(line);
      lines.push(line);
    }
  }

  return joinMacroLines(lines);
}

/** The text of every step, in order. A Pause block is a step without text. */
function collectStepTexts(blocks: LooseRecord[], output: string[] = []): string[] {
  for (const block of blocks || []) {
    if (block?.kind === "Pause") {
      output.push("");
    } else if (isMacroBlock(block)) {
      output.push(block.text);
    }

    if (block?.children?.length) {
      collectStepTexts(block.children, output);
    }
  }

  return output;
}

function dropLeadingLines(blocks: LooseRecord[], count: number): LooseRecord[] {
  return (blocks || []).map(block => {
    if (isMacroBlock(block)) {
      return { ...block, text: joinMacroLines(splitMacroLines(block.text).slice(count)) };
    }
    return block?.children?.length ? { ...block, children: dropLeadingLines(block.children, count) } : block;
  });
}

/**
 * Moves the lines that every step starts with to Key Press, which runs in front of each step. Only there does the
 * move keep the order in which the game tries the lines of a step. A spell shared further down is what the step
 * falls back on, and in Key Press it would go first. Every step keeps at least one line.
 */
function extractKeyPressFromVersion(blocks: LooseRecord[]): { blocks: LooseRecord[]; keyPress: string; commonLineCount: number } {
  const texts = collectStepTexts(blocks);
  const spare = Math.min(...texts.map(text => splitMacroLines(text).length)) - 1;
  const leading = findCommonLinePrefix(texts).slice(0, Math.max(0, spare));

  if (!leading.length) {
    return { blocks, keyPress: "", commonLineCount: 0 };
  }

  return {
    blocks: dropLeadingLines(blocks, leading.length),
    keyPress: joinMacroLines(leading),
    commonLineCount: leading.length
  };
}

export {
  splitMacroLines,
  joinMacroLines,
  findCommonLinePrefix,
  extractKeyPressFromVersion,
  mergeKeyPress
};
