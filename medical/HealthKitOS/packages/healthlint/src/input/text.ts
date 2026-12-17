import { HealthLintInputError } from './error.js';

export interface ParsedText {
  value: unknown;
  lines?: number[];
  headers?: string[];
}

function parseJsonValue(
  text: string,
  code: 'INVALID_JSON' | 'INVALID_NDJSON',
  path = '',
  line?: number,
): unknown {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    throw new HealthLintInputError(code, 'Malformed JSON input.', path, line);
  }
  // JSON.parse alone silently overwrites duplicate object member names. Scan the
  // already-validated token stream to reject that information loss, including escapes.
  const stack: (Set<string> | null)[] = [];
  for (const match of text.matchAll(/"(?:\\[\s\S]|[^"\\])*"|[{}:]|\[|\]/g)) {
    const token = match[0];
    if (token === '{') stack.push(new Set());
    else if (token === '[') stack.push(null);
    else if (token === '}' || token === ']') stack.pop();
    else if (token.startsWith('"')) {
      let position = (match.index ?? 0) + token.length;
      while (/\s/.test(text[position] ?? '')) position += 1;
      if (text[position] !== ':') continue;
      const names = stack[stack.length - 1];
      const name = JSON.parse(token) as string;
      if (names?.has(name)) {
        throw new HealthLintInputError(code, 'Duplicate JSON object member name.', path, line);
      }
      names?.add(name);
    }
  }
  return value;
}

export function parseJson(text: string): ParsedText {
  return { value: parseJsonValue(text, 'INVALID_JSON') };
}

export function parseNdjson(text: string): ParsedText {
  const value: unknown[] = [];
  const lines: number[] = [];
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    if (!raw.trim()) continue;
    const item = parseJsonValue(raw, 'INVALID_NDJSON', `/${value.length}`, index + 1);
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      throw new HealthLintInputError(
        'INVALID_NDJSON',
        'Expected one JSON object per line.',
        `/${value.length}`,
        index + 1,
      );
    }
    value.push(item);
    lines.push(index + 1);
  }
  return { value, lines };
}

// CSV with a mandatory header, doubled quote escaping and quoted multiline fields.
export function parseCsv(text: string, delimiter: string): ParsedText {
  const rows: { fields: string[]; line: number }[] = [];
  let fields: string[] = [];
  let field = '';
  let state: 'start' | 'bare' | 'quoted' | 'closed' = 'start';
  let line = 1;
  let rowLine = 1;
  function endField(): void {
    fields.push(field);
    field = '';
    state = 'start';
  }
  function endRow(): void {
    endField();
    rows.push({ fields, line: rowLine });
    fields = [];
  }
  function fail(message: string): never {
    throw new HealthLintInputError('INVALID_CSV', message, '', line);
  }
  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    if (character === undefined) break;
    if (state === 'quoted') {
      if (character === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else state = 'closed';
      } else {
        field += character;
        if (character === '\n' || (character === '\r' && text[i + 1] !== '\n')) line += 1;
      }
      continue;
    }
    if (character === delimiter) {
      endField();
    } else if (character === '\n' || character === '\r') {
      endRow();
      if (character === '\r' && text[i + 1] === '\n') i += 1;
      line += 1;
      rowLine = line;
    } else if (character === '"' && state === 'start') {
      state = 'quoted';
    } else if (character === '"' || state === 'closed') {
      fail('Unexpected character in CSV field.');
    } else {
      field += character;
      state = 'bare';
    }
  }
  if (state === 'quoted') fail('Unclosed quoted CSV field.');
  if (state !== 'start' || fields.length > 0) endRow();
  const header = rows.shift();
  if (
    !header ||
    header.fields.some((name) => !name.trim()) ||
    new Set(header.fields).size !== header.fields.length
  ) {
    throw new HealthLintInputError(
      'INVALID_CSV',
      'CSV requires unique nonblank header names.',
      '',
      1,
    );
  }
  const value: Record<string, string>[] = [];
  const lines: number[] = [];
  for (const row of rows) {
    if (row.fields.length !== header.fields.length) {
      throw new HealthLintInputError(
        'INVALID_CSV',
        'CSV row width differs from header.',
        `/${value.length}`,
        row.line,
      );
    }
    const entries = header.fields.map((name, index) => [name, row.fields[index] ?? ''] as const);
    value.push(Object.fromEntries(entries));
    lines.push(row.line);
  }
  return { value, lines, headers: header.fields };
}
