import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error ESM build helper script without TypeScript declarations
import { fixWeappCiDeps } from '../../scripts/fix-weapp-ci-deps.mjs'

function writePkg(dir: string, pkgJson: Record<string, unknown>, cjsSource?: string) {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkgJson, null, 2))
  if (cjsSource) {
    const libDir = path.join(dir, 'lib')
    fs.mkdirSync(libDir, { recursive: true })
    fs.writeFileSync(path.join(libDir, 'index.js'), cjsSource)
  }
}

describe('fixWeappCiDeps', () => {
  it('replaces hoisted ESM-only 1.0.0 polyfill with CJS 0.6.x on Linux long .pnpm folder names', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'weapp-ci-deps-linux-'))
    try {
      const pnpmDir = path.join(tmpRoot, 'node_modules', '.pnpm')
      const hoistedDir = path.join(pnpmDir, 'node_modules')

      // Linux pnpm virtualStoreDirMaxLength=120 keeps the full package@version_peers directory name.
      const linux060 = path.join(
        pnpmDir,
        'babel-plugin-polyfill-corejs3@0.6.0_@babel+core@7.21.4_supports-color@8.1.1',
        'node_modules',
        'babel-plugin-polyfill-corejs3',
      )
      writePkg(
        linux060,
        { name: 'babel-plugin-polyfill-corejs3', version: '0.6.0', main: 'lib/index.js' },
        'module.exports = { version: "0.6.0" }\n',
      )

      const linux100 = path.join(
        pnpmDir,
        'babel-plugin-polyfill-corejs3@1.0.0_@babel+core@8.0.0',
        'node_modules',
        'babel-plugin-polyfill-corejs3',
      )
      writePkg(linux100, {
        name: 'babel-plugin-polyfill-corejs3',
        version: '1.0.0',
        type: 'module',
        exports: { '.': './lib/index.js' },
      })

      // Simulate pnpm hoisting 1.0.0 into .pnpm/node_modules/babel-plugin-polyfill-corejs3.
      fs.mkdirSync(hoistedDir, { recursive: true })
      fs.cpSync(linux100, path.join(hoistedDir, 'babel-plugin-polyfill-corejs3'), {
        recursive: true,
      })

      fixWeappCiDeps(tmpRoot)

      const req = createRequire(import.meta.url)
      const resolved = req(path.join(hoistedDir, 'babel-plugin-polyfill-corejs3'))
      expect(resolved).toEqual({ version: '0.6.0' })
      // Original 1.0.0 store entry remains untouched.
      expect(JSON.parse(fs.readFileSync(path.join(linux100, 'package.json'), 'utf8')).version).toBe(
        '1.0.0',
      )
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
  })
})
