import type {
  CellData,
  ColumnFormat,
  EvaluatedCell,
  SpreadsheetColumn,
  SpreadsheetRow,
} from '../types/spreadsheet';

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letter: string): number {
  const clean = letter.toUpperCase().trim();
  let col = 0;
  for (let i = 0; i < clean.length; i++) {
    col = col * 26 + (clean.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function parseCellCoord(coord: string): { colLetter: string; rowNumber: number } | null {
  const match = coord.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  return {
    colLetter: match[1],
    rowNumber: parseInt(match[2], 10),
  };
}

export function formatValue(value: string | number, format: ColumnFormat): string {
  if (typeof value === 'string') {
    if (value.startsWith('#')) return value;
    const maybeNum = Number(value);
    if (value.trim() !== '' && !Number.isNaN(maybeNum) && (format === 'currency' || format === 'percent' || format === 'number')) {
      return formatNumberByType(maybeNum, format);
    }
    return value;
  }

  if (Number.isNaN(value) || !Number.isFinite(value)) {
    return '#VALUE!';
  }

  return formatNumberByType(value, format);
}

function formatNumberByType(num: number, format: ColumnFormat): string {
  if (format === 'currency') {
    const abs = Math.abs(Math.round(num));
    const formatted = abs.toLocaleString('en-IN');
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  }
  if (format === 'percent') {
    const rounded = Math.round(num * 10) / 10;
    return `${rounded}%`;
  }
  if (format === 'number') {
    return (Math.round(num * 100) / 100).toLocaleString('en-IN');
  }
  return String(num);
}

type CellGridMap = Map<string, { cell: CellData; format: ColumnFormat }>;

function expandRange(startRef: string, endRef: string): string[] {
  const start = parseCellCoord(startRef);
  const end = parseCellCoord(endRef);
  if (!start || !end) return [];

  const c1 = letterToColIndex(start.colLetter);
  const c2 = letterToColIndex(end.colLetter);
  const r1 = start.rowNumber;
  const r2 = end.rowNumber;

  const minC = Math.min(c1, c2);
  const maxC = Math.max(c1, c2);
  const minR = Math.min(r1, r2);
  const maxR = Math.max(r1, r2);

  const refs: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      refs.push(`${colIndexToLetter(c)}${r}`);
    }
  }
  return refs;
}

function toNumeric(val: string | number): number {
  if (typeof val === 'number') return val;
  const cleaned = val.replace(/[₹,\s%]/g, '');
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isNaN(n) ? 0 : n;
}

function isNumericLike(val: string | number): boolean {
  if (typeof val === 'number') return !Number.isNaN(val);
  const cleaned = val.replace(/[₹,\s%]/g, '');
  if (!cleaned) return false;
  return !Number.isNaN(Number(cleaned));
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let current = '';
  let depth = 0;
  let inQuotes = false;

  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (ch === '"' && argStr[i - 1] !== '\\') {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim() !== '') {
    args.push(current.trim());
  }
  return args;
}

function splitTopLevelOperator(expr: string, operators: string[]): { left: string; op: string; right: string } | null {
  let depth = 0;
  let inQuotes = false;
  // Scan right-to-left for left-associative binary operators
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    if (ch === '"' && expr[i - 1] !== '\\') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === ')') depth++;
    else if (ch === '(') depth--;
    else if (depth === 0) {
      for (const op of operators) {
        if (op.length === 2) {
          if (i >= 1 && expr.slice(i - 1, i + 1) === op) {
            const left = expr.slice(0, i - 1).trim();
            const right = expr.slice(i + 1).trim();
            if (left && right) return { left, op, right };
          }
        } else if (ch === op) {
          // Avoid treating unary +/- at start or after another operator as binary
          const before = expr.slice(0, i).trim();
          if (!before) continue;
          const lastBefore = before[before.length - 1];
          if (['+', '-', '*', '/', '(', '=', '<', '>', '&'].includes(lastBefore)) continue;
          const right = expr.slice(i + 1).trim();
          if (right) return { left: before, op, right };
        }
      }
    }
  }
  return null;
}

function stripOuterParens(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) return trimmed;
  let depth = 0;
  let inQuotes = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '"' && trimmed[i - 1] !== '\\') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0 && i < trimmed.length - 1) {
        return trimmed;
      }
    }
  }
  return trimmed.slice(1, -1).trim();
}

export function evaluateSheet(
  columns: SpreadsheetColumn[],
  rows: SpreadsheetRow[]
): Map<string, EvaluatedCell> {
  const gridMap: CellGridMap = new Map();

  for (const row of rows) {
    for (const col of columns) {
      const coord = `${col.letter}${row.rowNumber}`;
      const cell = row.cells[col.key] ?? { raw: '' };
      gridMap.set(coord, { cell, format: col.format });
    }
  }

  const cache = new Map<string, EvaluatedCell>();

  function evalCell(coord: string, visiting: Set<string>): EvaluatedCell {
    const upperCoord = coord.toUpperCase();
    if (cache.has(upperCoord)) {
      return cache.get(upperCoord)!;
    }

    const entry = gridMap.get(upperCoord);
    if (!entry) {
      return {
        raw: '',
        value: '',
        displayValue: '',
        isCalculated: false,
      };
    }

    const { cell, format } = entry;
    const rawStr = typeof cell.raw === 'string' ? cell.raw.trim() : '';
    const formula = cell.formula ?? (rawStr.startsWith('=') ? rawStr : undefined);

    if (!formula) {
      const numericRaw =
        typeof cell.raw === 'number'
          ? cell.raw
          : isNumericLike(rawStr) && (format === 'currency' || format === 'percent' || format === 'number')
            ? toNumeric(rawStr)
            : cell.raw;

      const evaluated: EvaluatedCell = {
        raw: cell.raw,
        value: numericRaw,
        displayValue: formatValue(numericRaw, format),
        isCalculated: false,
      };
      cache.set(upperCoord, evaluated);
      return evaluated;
    }

    if (visiting.has(upperCoord)) {
      const cycleErr: EvaluatedCell = {
        raw: cell.raw,
        formula,
        value: '#CYCLE!',
        displayValue: '#CYCLE!',
        error: 'Circular formula reference detected',
        isCalculated: true,
      };
      cache.set(upperCoord, cycleErr);
      return cycleErr;
    }

    visiting.add(upperCoord);
    try {
      const expr = formula.startsWith('=') ? formula.slice(1).trim() : formula.trim();
      const val = evalExpression(expr, visiting);
      const evaluated: EvaluatedCell = {
        raw: cell.raw,
        formula,
        value: val,
        displayValue: formatValue(val, format),
        error: typeof val === 'string' && val.startsWith('#') ? val : undefined,
        isCalculated: true,
      };
      cache.set(upperCoord, evaluated);
      visiting.delete(upperCoord);
      return evaluated;
    } catch {
      visiting.delete(upperCoord);
      const errCell: EvaluatedCell = {
        raw: cell.raw,
        formula,
        value: '#ERROR!',
        displayValue: '#ERROR!',
        error: 'Unable to parse Excel formula',
        isCalculated: true,
      };
      cache.set(upperCoord, errCell);
      return errCell;
    }
  }

  function evalExpression(rawExpr: string, visiting: Set<string>): string | number {
    let expr = stripOuterParens(rawExpr);
    while (expr !== stripOuterParens(expr)) {
      expr = stripOuterParens(expr);
    }

    if (!expr) return '';

    // String literal
    if (expr.startsWith('"') && expr.endsWith('"') && expr.length >= 2) {
      // Make sure there are no unescaped quotes inside splitting an expression
      let isSingleLiteral = true;
      for (let i = 1; i < expr.length - 1; i++) {
        if (expr[i] === '"' && expr[i - 1] !== '\\') {
          isSingleLiteral = false;
          break;
        }
      }
      if (isSingleLiteral) {
        return expr.slice(1, -1);
      }
    }

    // String concatenation &
    const concatSplit = splitTopLevelOperator(expr, ['&']);
    if (concatSplit) {
      const l = evalExpression(concatSplit.left, visiting);
      const r = evalExpression(concatSplit.right, visiting);
      return `${l}${r}`;
    }

    // Comparison operators (lowest precedence after &)
    const cmpSplit = splitTopLevelOperator(expr, ['>=', '<=', '<>', '=', '>', '<']);
    if (cmpSplit) {
      const l = evalExpression(cmpSplit.left, visiting);
      const r = evalExpression(cmpSplit.right, visiting);
      const bothNumeric = isNumericLike(l) && isNumericLike(r);
      const ln = bothNumeric ? toNumeric(l) : String(l).toLowerCase();
      const rn = bothNumeric ? toNumeric(r) : String(r).toLowerCase();
      let boolResult = false;
      switch (cmpSplit.op) {
        case '>':
          boolResult = ln > rn;
          break;
        case '<':
          boolResult = ln < rn;
          break;
        case '>=':
          boolResult = ln >= rn;
          break;
        case '<=':
          boolResult = ln <= rn;
          break;
        case '=':
          boolResult = ln === rn;
          break;
        case '<>':
          boolResult = ln !== rn;
          break;
      }
      return boolResult ? 1 : 0;
    }

    // Addition / Subtraction
    const addSplit = splitTopLevelOperator(expr, ['+', '-']);
    if (addSplit) {
      const l = toNumeric(evalExpression(addSplit.left, visiting));
      const r = toNumeric(evalExpression(addSplit.right, visiting));
      return addSplit.op === '+' ? l + r : l - r;
    }

    // Multiplication / Division
    const mulSplit = splitTopLevelOperator(expr, ['*', '/']);
    if (mulSplit) {
      const l = toNumeric(evalExpression(mulSplit.left, visiting));
      const r = toNumeric(evalExpression(mulSplit.right, visiting));
      if (mulSplit.op === '/') {
        if (r === 0) return '#DIV/0!';
        return l / r;
      }
      return l * r;
    }

    // Unary minus / plus
    if (expr.startsWith('-')) {
      return -toNumeric(evalExpression(expr.slice(1), visiting));
    }
    if (expr.startsWith('+')) {
      return toNumeric(evalExpression(expr.slice(1), visiting));
    }

    // Percentage literal e.g. 18%
    if (expr.endsWith('%')) {
      const inner = expr.slice(0, -1).trim();
      if (isNumericLike(inner)) {
        return toNumeric(inner) / 100;
      }
    }

    // Plain number
    if (/^\d+(\.\d+)?$/.test(expr)) {
      return Number(expr);
    }

    // Function call e.g. SUM(D2:D9)
    const fnMatch = expr.match(/^([A-Z_][A-Z0-9_]*)\(([\s\S]*)\)$/i);
    if (fnMatch) {
      const fnName = fnMatch[1].toUpperCase();
      const args = splitTopLevelArgs(fnMatch[2]);
      return evalFunction(fnName, args, visiting);
    }

    // Cell reference e.g. D2
    if (/^[A-Z]+\d+$/i.test(expr)) {
      const res = evalCell(expr, visiting);
      return res.value;
    }

    return expr;
  }

  function collectRangeValues(arg: string, visiting: Set<string>): (string | number)[] {
    const rangeMatch = arg.trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
    if (rangeMatch) {
      const coords = expandRange(rangeMatch[1], rangeMatch[2]);
      return coords.map((c) => evalCell(c, visiting).value);
    }
    return [evalExpression(arg, visiting)];
  }

  function matchesCriteria(val: string | number, criteriaRaw: string | number): boolean {
    const crit = String(criteriaRaw).trim();
    if (crit.startsWith('>=')) return toNumeric(val) >= toNumeric(crit.slice(2));
    if (crit.startsWith('<=')) return toNumeric(val) <= toNumeric(crit.slice(2));
    if (crit.startsWith('<>')) return String(val).toLowerCase() !== crit.slice(2).trim().toLowerCase();
    if (crit.startsWith('>')) return toNumeric(val) > toNumeric(crit.slice(1));
    if (crit.startsWith('<')) return toNumeric(val) < toNumeric(crit.slice(1));
    if (crit.startsWith('=')) return String(val).toLowerCase() === crit.slice(1).trim().toLowerCase();
    return String(val).trim().toLowerCase() === crit.toLowerCase();
  }

  function evalFunction(fnName: string, args: string[], visiting: Set<string>): string | number {
    switch (fnName) {
      case 'SUM': {
        let total = 0;
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (isNumericLike(v)) total += toNumeric(v);
          }
        }
        return total;
      }
      case 'AVERAGE':
      case 'AVG': {
        const nums: number[] = [];
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (isNumericLike(v)) nums.push(toNumeric(v));
          }
        }
        return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
      }
      case 'MIN': {
        const nums: number[] = [];
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (isNumericLike(v)) nums.push(toNumeric(v));
          }
        }
        return nums.length ? Math.min(...nums) : 0;
      }
      case 'MAX': {
        const nums: number[] = [];
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (isNumericLike(v)) nums.push(toNumeric(v));
          }
        }
        return nums.length ? Math.max(...nums) : 0;
      }
      case 'COUNT': {
        let count = 0;
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (isNumericLike(v)) count++;
          }
        }
        return count;
      }
      case 'COUNTA': {
        let count = 0;
        for (const arg of args) {
          for (const v of collectRangeValues(arg, visiting)) {
            if (String(v).trim() !== '') count++;
          }
        }
        return count;
      }
      case 'COUNTIF': {
        if (args.length < 2) return 0;
        const vals = collectRangeValues(args[0], visiting);
        const criteria = evalExpression(args[1], visiting);
        return vals.filter((v) => matchesCriteria(v, criteria)).length;
      }
      case 'SUMIF': {
        if (args.length < 2) return 0;
        const criteriaVals = collectRangeValues(args[0], visiting);
        const criteria = evalExpression(args[1], visiting);
        const sumVals = args.length >= 3 ? collectRangeValues(args[2], visiting) : criteriaVals;
        let total = 0;
        for (let i = 0; i < criteriaVals.length; i++) {
          if (matchesCriteria(criteriaVals[i], criteria)) {
            total += toNumeric(sumVals[i] ?? 0);
          }
        }
        return total;
      }
      case 'ROUND': {
        if (args.length < 1) return 0;
        const num = toNumeric(evalExpression(args[0], visiting));
        const digits = args.length >= 2 ? toNumeric(evalExpression(args[1], visiting)) : 0;
        const factor = Math.pow(10, digits);
        return Math.round(num * factor) / factor;
      }
      case 'ABS': {
        if (args.length < 1) return 0;
        return Math.abs(toNumeric(evalExpression(args[0], visiting)));
      }
      case 'IF': {
        if (args.length < 2) return '';
        const cond = evalExpression(args[0], visiting);
        const truthy = typeof cond === 'number' ? cond !== 0 : Boolean(cond && cond !== 'FALSE' && cond !== '0');
        if (truthy) {
          return evalExpression(args[1], visiting);
        }
        return args.length >= 3 ? evalExpression(args[2], visiting) : '';
      }
      default:
        return `#NAME?`;
    }
  }

  for (const row of rows) {
    for (const col of columns) {
      evalCell(`${col.letter}${row.rowNumber}`, new Set());
    }
  }

  return cache;
}

export function explainFormulaInPlainEnglish(
  formula: string,
  columns: SpreadsheetColumn[],
  evaluatedMap: Map<string, EvaluatedCell>
): string {
  const clean = formula.trim();
  if (!clean.startsWith('=')) {
    return 'Static value entered directly into this cell. Double-click to edit.';
  }

  const colMap = new Map(columns.map((c) => [c.letter, c.header]));
  const describeRef = (ref: string): string => {
    const parsed = parseCellCoord(ref);
    if (!parsed) return ref;
    const header = colMap.get(parsed.colLetter);
    const val = evaluatedMap.get(ref.toUpperCase())?.displayValue;
    if (header && val !== undefined && val !== '') {
      return `${header} in ${ref.toUpperCase()} (${val})`;
    }
    return header ? `${header} (${ref.toUpperCase()})` : ref.toUpperCase();
  };

  // Pattern: =D2-E2
  const simpleDiff = clean.match(/^=([A-Z]+\d+)\s*-\s*([A-Z]+\d+)$/i);
  if (simpleDiff) {
    return `Subtracts ${describeRef(simpleDiff[2])} from ${describeRef(simpleDiff[1])} to calculate the remaining variance. Negative values indicate overspending.`;
  }

  // Pattern: =SUM(D2:D9)
  const sumMatch = clean.match(/^=SUM\(([A-Z]+\d+):([A-Z]+\d+)\)$/i);
  if (sumMatch) {
    const start = parseCellCoord(sumMatch[1]);
    const end = parseCellCoord(sumMatch[2]);
    const header = start ? colMap.get(start.colLetter) : undefined;
    const count = start && end ? Math.abs(end.rowNumber - start.rowNumber) + 1 : 0;
    return `Adds all ${header ?? 'values'} from ${sumMatch[1].toUpperCase()} through ${sumMatch[2].toUpperCase()} (${count} rows) to compute the column total.`;
  }

  // Pattern: =AVERAGE(D2:D9)
  const avgMatch = clean.match(/^=AVERAGE\(([A-Z]+\d+):([A-Z]+\d+)\)$/i);
  if (avgMatch) {
    const start = parseCellCoord(avgMatch[1]);
    const header = start ? colMap.get(start.colLetter) : undefined;
    return `Computes the arithmetic mean of ${header ?? 'cells'} across ${avgMatch[1].toUpperCase()}:${avgMatch[2].toUpperCase()}.`;
  }

  // Pattern: =COUNTIF(G2:G9,"Verified")
  const countIfMatch = clean.match(/^=COUNTIF\(([A-Z]+\d+):([A-Z]+\d+)\s*,\s*"([^"]+)"\)/i);
  if (countIfMatch) {
    const start = parseCellCoord(countIfMatch[1]);
    const header = start ? colMap.get(start.colLetter) : undefined;
    return `Counts how many rows in ${header ?? countIfMatch[1]} (${countIfMatch[1].toUpperCase()}:${countIfMatch[2].toUpperCase()}) match "${countIfMatch[3]}".`;
  }

  // Pattern: =ROUND((D2-E2)/D2*100, 1)
  if (/ROUND/i.test(clean) && /\/[A-Z]+\d+\s*\*\s*100/i.test(clean)) {
    const refs = Array.from(new Set(clean.match(/[A-Z]+\d+/gi) ?? [])).slice(0, 3);
    const described = refs.map(describeRef).join(' and ');
    return `Divides the variance by the baseline (${described}), converts it into a percentage (*100), and rounds to 1 decimal place for clean comparison.`;
  }

  // Pattern: GST / tax multiplier e.g. =ROUND(E2*0.18, 0)
  const pctMul = clean.match(/([A-Z]+\d+)\s*\*\s*(0?\.\d+)/i);
  if (pctMul) {
    const pct = Math.round(parseFloat(pctMul[2]) * 100);
    return `Multiplies ${describeRef(pctMul[1])} by ${pct}% (${pctMul[2]}) to compute the proportional tax/rate amount.`;
  }

  // Pattern: =IF(...)
  if (/^=IF\(/i.test(clean)) {
    const refs = Array.from(new Set(clean.match(/[A-Z]+\d+/gi) ?? [])).slice(0, 2);
    const described = refs.map(describeRef).join(' vs. ');
    return `Evaluates a conditional check comparing ${described || 'cell values'}, returning the first branch when true and the fallback branch when false.`;
  }

  // Generic formula fallback mentioning referenced cells
  const refs = Array.from(new Set(clean.match(/[A-Z]+\d+/gi) ?? [])).slice(0, 4);
  if (refs.length > 0) {
    return `Calculates this cell dynamically using ${refs.map(describeRef).join(', ')}. Changes to any referenced cell recalculate this output automatically.`;
  }

  return `Evaluates Excel expression ${clean.slice(1)} dynamically whenever sheet values change.`;
}
