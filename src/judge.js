const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const RESULT_MARKER = '__CPP_PRACTICE_RESULT__';
const MAX_OUTPUT = 64 * 1024;

const PCH_HEADER = path.join(__dirname, 'judge_pch.hpp');

function buildHarness(userCode, problem) {
  const cases = problem.tests.map((test, i) => `
    case ${i}: {
      ${test.code}
      break;
    }`).join('\n');

  // judge_pch.hpp.gch se construye durante el Docker build. GCC lo reutiliza
  // automáticamente al incluir el header, evitando parsear STL en cada envío.
  return `#include "${PCH_HEADER.replace(/\\/g, '\\\\')}"

${userCode}

int main(int argc, char** argv) {
    if (argc != 2) return 90;
    int __case = -1;
    try { __case = stoi(argv[1]); } catch (...) { return 91; }
    string __answer;
    ostringstream __discard;
    streambuf* __old = cout.rdbuf(__discard.rdbuf());
    try {
        switch (__case) {
${cases}
            default: cout.rdbuf(__old); return 92;
        }
    } catch (...) {
        cout.rdbuf(__old);
        return 93;
    }
    cout.rdbuf(__old);
    cout << "${RESULT_MARKER}" << __answer;
    return 0;
}
`;
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
    else child.kill('SIGKILL');
  } catch (_) {
    try { child.kill('SIGKILL'); } catch (_) {}
  }
}

function runProcess(command, args, options = {}) {
  const timeoutMs = options.timeoutMs || 10000;
  const cwd = options.cwd;
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let overflow = false;
    let timedOut = false;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...result, stdout, stderr, timedOut, overflow, elapsedMs: Date.now() - started });
    };

    let child;
    try {
      child = spawn(command, args, {
        cwd,
        env: { ...process.env, PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' },
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      return resolve({ code: -1, stdout: '', stderr: err.message, timedOut: false, overflow: false, elapsedMs: Date.now() - started });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child);
      // No dependemos de que 'close' llegue para responder al navegador.
      setTimeout(() => finish({ code: -1, signal: 'SIGKILL' }), 150).unref();
    }, timeoutMs);

    const collect = (which) => (chunk) => {
      const text = chunk.toString('utf8');
      if (which === 'stdout') stdout += text;
      else stderr += text;
      if (stdout.length + stderr.length > MAX_OUTPUT && !overflow) {
        overflow = true;
        killProcessTree(child);
        setTimeout(() => finish({ code: -1, signal: 'SIGKILL' }), 150).unref();
      }
    };

    child.stdout.on('data', collect('stdout'));
    child.stderr.on('data', collect('stderr'));
    child.on('error', (err) => {
      stderr += `\n${err.message}`;
      finish({ code: -1 });
    });
    child.on('close', (code, signal) => finish({ code, signal }));
  });
}

// Las respuestas impresas toleran espacios y saltos de línea, pero no texto extra.
function normalizePrinted(value) {
  return String(value).trim().split(/\s+/).filter(Boolean).join(' ');
}

function readIntVector(value) {
  try {
    const a = JSON.parse(value);
    return Array.isArray(a) && a.every(Number.isSafeInteger) ? a : null;
  } catch (_) { return null; }
}

function sameMultiset(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  const counts = new Map();
  for (const x of b) counts.set(x, (counts.get(x) || 0) + 1);
  for (const x of a) {
    if (!counts.has(x)) return false;
    const remaining = counts.get(x) - 1;
    if (remaining === 0) counts.delete(x);
    else counts.set(x, remaining);
  }
  return counts.size === 0;
}

function validateAnswer(test, actual) {
  const rule = test.validation;
  if (!rule) return actual === String(test.expected).trimEnd();
  switch (rule.type) {
    case 'printed':
      return normalizePrinted(actual) === normalizePrinted(test.expected);
    case 'unorderedVector':
      return sameMultiset(readIntVector(actual), readIntVector(test.expected));
    case 'heap': {
      const a = readIntVector(actual);
      if (!sameMultiset(a, rule.values)) return false;
      for (let i = 1; i < a.length; i++) {
        if (a[Math.floor((i - 1) / 2)] < a[i]) return false;
      }
      return true;
    }
    case 'topological': {
      const text = normalizePrinted(actual);
      const tokens = text ? text.split(' ') : [];
      if (tokens.length !== rule.n || tokens.some(t => !/^\d+$/.test(t))) return false;
      const order = tokens.map(Number);
      if (order.some(v => !Number.isSafeInteger(v) || v < 0 || v >= rule.n) || new Set(order).size !== rule.n) return false;
      const pos = new Map(order.map((v, i) => [v, i]));
      return rule.edges.every(([u, v]) => pos.get(u) < pos.get(v));
    }
    default: throw new Error(`Validación desconocida: ${rule.type}`);
  }
}

async function judge(problem, userCode, mode = 'submit', log = () => {}) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cpp-judge-'));
  const sourcePath = path.join(tempDir, 'solution.cpp');
  const binaryPath = path.join(tempDir, 'solution');

  try {
    log(`directorio temporal ${tempDir}`);
    await fs.writeFile(sourcePath, buildHarness(userCode, problem), 'utf8');

    log('iniciando g++');
    const compile = await runProcess('g++', [
      sourcePath, '-std=c++17', '-O0', '-pipe', '-w', '-o', binaryPath
    ], { cwd: tempDir, timeoutMs: 45000 });
    log(`g++ terminó code=${compile.code} timeout=${compile.timedOut} en ${compile.elapsedMs} ms`);

    if (compile.timedOut) {
      return { status: 'Compile Timeout', compileError: 'La compilación excedió 45 segundos.', results: [] };
    }
    if (compile.overflow) {
      return { status: 'Compile Error', compileError: 'La salida del compilador excedió el límite permitido.', results: [] };
    }
    if (compile.code !== 0) {
      return { status: 'Compile Error', compileError: compile.stderr.slice(0, 16000) || 'g++ terminó con error.', results: [] };
    }

    const indexedTests = problem.tests.map((test, index) => ({ test, index }));
    const selected = mode === 'run'
      ? indexedTests.filter(({ test }) => !test.hidden)
      : indexedTests;

    const results = [];
    let overall = 'Accepted';

    for (const { test, index } of selected) {
      log(`test ${index + 1} iniciado`);
      // Ejecutamos el binario directamente. En Render el wrapper anterior
      // (bash + timeout + ulimit) terminaba con código 125 antes de ejecutar
      // correctamente el programa. runProcess ya impone timeout, mata el
      // grupo de procesos y limita stdout/stderr, por lo que no necesitamos
      // esa capa adicional para este juez de práctica.
      const run = await runProcess(binaryPath, [String(index)], {
        cwd: tempDir,
        timeoutMs: 3500
      });
      log(`test ${index + 1} terminó code=${run.code} signal=${run.signal || '-'} timeout=${run.timedOut} en ${run.elapsedMs} ms`);
      if (run.code !== 0 || run.stderr) {
        const detail = (run.stderr || '').replace(/\s+/g, ' ').trim().slice(0, 500);
        if (detail) log(`test ${index + 1} stderr: ${detail}`);
      }

      let status = 'Accepted';
      let actual = '';

      if (run.overflow) {
        status = 'Output Limit Exceeded';
      } else if (run.timedOut || run.signal === 'SIGKILL') {
        status = 'Time Limit Exceeded';
      } else if (run.code !== 0) {
        status = 'Runtime Error';
      } else {
        const pos = run.stdout.lastIndexOf(RESULT_MARKER);
        if (pos < 0) {
          status = 'Runtime Error';
        } else {
          actual = run.stdout.slice(pos + RESULT_MARKER.length).trimEnd();
          if (!validateAnswer(test, actual)) status = 'Wrong Answer';
        }
      }

      if (status !== 'Accepted' && overall === 'Accepted') overall = status;
      results.push({
        index: index + 1,
        hidden: !!test.hidden,
        input: test.hidden ? 'Caso oculto' : test.input,
        expected: test.hidden ? undefined : (test.publicExpected ?? test.expected),
        actual: test.hidden ? undefined : actual,
        status,
        elapsedMs: run.elapsedMs,
        runtimeError: status === 'Runtime Error' ? run.stderr.slice(0, 4000) : undefined
      });

      if (status === 'Time Limit Exceeded' || status === 'Runtime Error' || status === 'Output Limit Exceeded') break;
    }

    return { status: overall, compileError: null, results };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function compilerDiagnostic() {
  const version = await runProcess('g++', ['--version'], { timeoutMs: 5000 });
  let pchExists = false;
  try { await fs.access(`${PCH_HEADER}.gch`); pchExists = true; } catch (_) {}

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cpp-diag-'));
  try {
    const sourcePath = path.join(tempDir, 'diag.cpp');
    const binaryPath = path.join(tempDir, 'diag');
    await fs.writeFile(sourcePath, `#include "${PCH_HEADER.replace(/\\/g, '\\\\')}"\nint main(){ vector<int> v{1,2,3}; return v.size()==3 ? 0 : 1; }\n`, 'utf8');
    const compile = await runProcess('g++', [sourcePath, '-std=c++17', '-O0', '-pipe', '-w', '-o', binaryPath], {
      cwd: tempDir,
      timeoutMs: 45000
    });
    return {
      ok: version.code === 0 && !version.timedOut && compile.code === 0 && !compile.timedOut,
      compiler: (version.stdout || version.stderr).split('\n')[0].slice(0, 300),
      versionElapsedMs: version.elapsedMs,
      pchExists,
      compileCode: compile.code,
      compileTimedOut: compile.timedOut,
      compileElapsedMs: compile.elapsedMs,
      compileError: compile.code === 0 ? null : compile.stderr.slice(0, 2000)
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = { judge, compilerDiagnostic };
