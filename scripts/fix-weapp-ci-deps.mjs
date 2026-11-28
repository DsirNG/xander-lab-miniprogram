import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptPath = fileURLToPath(import.meta.url)
const defaultRoot = path.resolve(path.dirname(scriptPath), '..')

const log = (...a) => console.log('[fix-weapp-ci]', ...a)

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

function removeEntry(targetPath) {
  try {
    const st = fs.lstatSync(targetPath)
    if (st.isSymbolicLink() || st.isFile()) {
      fs.unlinkSync(targetPath)
    } else {
      fs.rmSync(targetPath, { recursive: true, force: true })
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
}

function findPkgDir(pnpmDir, dirPrefixes, pkgRelPath, pkgOk) {
  const prefixes = Array.isArray(dirPrefixes) ? dirPrefixes : [dirPrefixes]
  let found = null
  for (const d of fs.readdirSync(pnpmDir)) {
    if (!prefixes.some(prefix => d.startsWith(prefix))) continue
    const pkgDir = path.join(pnpmDir, d, 'node_modules', ...pkgRelPath.split('/'))
    try {
      const pkg = readJson(path.join(pkgDir, 'package.json'))
      if (pkgOk(pkg.version, pkg)) {
        found = pkgDir
        break
      }
    } catch {
      /* ignore */
    }
  }
  return found
}

function fixCompatData(pnpmDir) {
  const cdDir = findPkgDir(pnpmDir, '@babel+compat-data@8', '@babel/compat-data', v =>
    v.startsWith('8.'),
  )
  if (!cdDir) {
    log('skip compat-data: 8.x digest not found')
    return
  }
  const srcDir = findPkgDir(pnpmDir, '@babel+compat-data@7', '@babel/compat-data', () => true)
  if (!srcDir) {
    log('skip compat-data: no 7.x source found')
    return
  }
  for (const f of ['corejs2-built-ins.js', 'corejs3-shipped-proposals.js']) {
    const dest = path.join(cdDir, f)
    if (!fs.existsSync(dest)) {
      const src = path.join(srcDir, f)
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest)
        log('patched compat-data:', f)
      }
    }
  }
  fs.mkdirSync(path.join(cdDir, 'data'), { recursive: true })
  for (const f of ['corejs2-built-ins.json', 'corejs3-shipped-proposals.json']) {
    const dest = path.join(cdDir, 'data', f)
    if (fs.existsSync(dest)) continue
    const src = path.join(srcDir, 'data', f)
    if (!fs.existsSync(src)) continue
    fs.copyFileSync(src, dest)
    log('patched compat-data/data:', f)
  }
}

function ensureHoistedBabelPolyfill(pnpmDir, hoistedDir, pkgName, dirPrefixes, versionOk) {
  const hoisted = path.join(hoistedDir, pkgName)
  let cur = null
  try {
    cur = readJson(path.join(hoisted, 'package.json'))
  } catch {
    /* missing or broken link */
  }
  if (cur && versionOk(cur.version, cur) && cur.main) {
    log(`${pkgName} ok:`, cur.version)
    return
  }
  // Match both Linux 120-char store names (babel-plugin-polyfill-corejs3@0.6.0_...)
  // and Windows 60-char truncated store names (babel-plugin-polyfill-corej_<md5>).
  const target = findPkgDir(
    pnpmDir,
    dirPrefixes,
    pkgName,
    (v, pkg) => Boolean(pkg.main) && versionOk(v, pkg),
  )
  if (!target) {
    log(`skip ${pkgName}: no matching CJS 0.x digest found`)
    return
  }
  fs.mkdirSync(hoistedDir, { recursive: true })
  removeEntry(hoisted)
  const rel = path.relative(path.dirname(hoisted), target).replace(/\\/g, '/')
  try {
    fs.symlinkSync(rel, hoisted, 'dir')
  } catch (error) {
    // Windows 未开启开发者模式时目录符号链接会报 EPERM；复制依赖可保持同一解析结果。
    if (error?.code !== 'EPERM') throw error
    fs.cpSync(target, hoisted, { recursive: true })
  }
  log(`${pkgName} ->`, readJson(path.join(target, 'package.json')).version)
}

function fixBabelPolyfills(pnpmDir, hoistedDir) {
  // Prefer 0.6.x for corejs3 first (exact peer version of miniprogram-ci's transform-runtime),
  // falling back to any 0.x CJS release if 0.6.x is absent.
  const corejs3Target06 = findPkgDir(
    pnpmDir,
    ['babel-plugin-polyfill-corejs3@', 'babel-plugin-polyfill-corej_'],
    'babel-plugin-polyfill-corejs3',
    (v, pkg) => Boolean(pkg.main) && v.startsWith('0.6'),
  )
  ensureHoistedBabelPolyfill(
    pnpmDir,
    hoistedDir,
    'babel-plugin-polyfill-corejs3',
    ['babel-plugin-polyfill-corejs3@', 'babel-plugin-polyfill-corej_'],
    v => (corejs3Target06 ? v.startsWith('0.6') : v.startsWith('0.')),
  )
  ensureHoistedBabelPolyfill(
    pnpmDir,
    hoistedDir,
    'babel-plugin-polyfill-corejs2',
    ['babel-plugin-polyfill-corejs2@', 'babel-plugin-polyfill-corej_'],
    v => v.startsWith('0.'),
  )
  ensureHoistedBabelPolyfill(
    pnpmDir,
    hoistedDir,
    'babel-plugin-polyfill-regenerator',
    ['babel-plugin-polyfill-regenerator@', 'babel-plugin-polyfill-regen_'],
    v => v.startsWith('0.'),
  )
}

function patchCjsExports(pkgDir) {
  for (const f of ['index.js', 'index.min.js']) {
    const file = path.join(pkgDir, 'dist', 'commonjs', f)
    if (!fs.existsSync(file)) continue
    let content = fs.readFileSync(file, 'utf8')
    if (/module\.exports\s*=\s*[A-Za-z_$]/.test(content)) continue
    const m = content.match(/exports\.LRUCache\s*=\s*([A-Za-z_$][\w$]*);/)
    const name = m ? m[1] : 'LRUCache'
    content =
      content.replace(/\/\/# sourceMappingURL=.*$/g, '') +
      `\nmodule.exports = ${name}; module.exports.LRUCache = ${name}; module.exports.default = ${name};\n`
    fs.writeFileSync(file, content)
    log('patched lru-cache CJS exports:', f, '(var', name + ')')
  }
}

function fixLruCache(pnpmDir, hoistedDir) {
  const hoisted = path.join(hoistedDir, 'lru-cache')
  let cur = null
  try {
    cur = readJson(path.join(hoisted, 'package.json'))
  } catch {
    /* not a dir */
  }
  if (!cur || cur.version !== '11.5.2') {
    const src = findPkgDir(pnpmDir, 'lru-cache@11.5.2', 'lru-cache', v => v === '11.5.2')
    if (!src) {
      log('skip lru-cache: no 11.5.2 digest found')
      return
    }
    fs.mkdirSync(hoistedDir, { recursive: true })
    if (fs.existsSync(hoisted)) {
      const backup = path.join(hoistedDir, `lru-cache.bak-${(cur && cur.version) || 'old'}`)
      removeEntry(backup)
      fs.renameSync(hoisted, backup)
    } else {
      removeEntry(hoisted)
    }
    fs.cpSync(src, hoisted, { recursive: true })
    log('lru-cache -> 11.5.2')
  }
  patchCjsExports(hoisted)
}

function cleanupRootResidue(root) {
  const p = path.join(root, 'node_modules', 'lru-cache')
  if (fs.existsSync(p)) {
    const st = fs.lstatSync(p)
    if (!st.isSymbolicLink()) {
      fs.rmSync(p, { recursive: true, force: true })
      log('removed root node_modules/lru-cache residue')
    }
  }
}

export function fixWeappCiDeps(root = defaultRoot) {
  const pnpmDir = path.join(root, 'node_modules', '.pnpm')
  if (!fs.existsSync(pnpmDir)) {
    log('skip: node_modules/.pnpm not found')
    return
  }
  const hoistedDir = path.join(pnpmDir, 'node_modules')
  fixCompatData(pnpmDir)
  fixBabelPolyfills(pnpmDir, hoistedDir)
  fixLruCache(pnpmDir, hoistedDir)
  cleanupRootResidue(root)
  log('done.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  try {
    fixWeappCiDeps()
  } catch (e) {
    console.error('[fix-weapp-ci] FAILED:', e)
    process.exit(1)
  }
}
