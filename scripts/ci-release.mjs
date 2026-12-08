import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ci from 'miniprogram-ci'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function requiredEnv(name) {
  const value = (process.env[name] || '').trim()
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function maskSecret(secret) {
  for (const line of String(secret).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed) console.log(`::add-mask::${trimmed}`)
  }
}

async function postJson(url, token, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(payload?.message || `HTTP ${response.status} from ${url}`)
  }
  return payload?.data ?? payload
}

async function main() {
  const jobId = requiredEnv('MP_JOB_ID')
  const callbackBaseUrl = requiredEnv('MP_CALLBACK_BASE_URL').replace(/\/+$/, '')
  const claimToken = requiredEnv('MP_CLAIM_TOKEN')
  const githubRunId = (process.env.GITHUB_RUN_ID || '').trim() || undefined
  const githubRunUrl = (process.env.GITHUB_RUN_URL || '').trim() || undefined

  const claimUrl = `${callbackBaseUrl}/api/miniprogram-release/jobs/${encodeURIComponent(jobId)}/claim`
  const completeUrl = `${callbackBaseUrl}/api/miniprogram-release/jobs/${encodeURIComponent(jobId)}/complete`

  let tempKeyPath = ''
  let tempQrPath = ''
  try {
    console.log(`[ci-release] Claiming release job ${jobId}...`)
    const job = await postJson(claimUrl, claimToken, { githubRunId, githubRunUrl })
    if (!job?.appid || !job?.privateKey) {
      throw new Error('Claim response did not include appid and privateKey')
    }
    maskSecret(job.privateKey)

    const pkgVersion =
      JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version || '1.0.0'
    const action = job.action || process.env.MP_ACTION || 'preview'
    const version = job.version || process.env.MP_VERSION || pkgVersion
    const desc = job.description || process.env.MP_DESC || 'DinQorAI Cloud Release'
    const robot = Number(job.robot || process.env.MP_ROBOT || 1)

    console.log(`[ci-release] Building WeChat Mini Program (action=${action}, version=${version}, robot=${robot})...`)
    execFileSync('pnpm', ['run', 'build:weapp'], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: { ...process.env, TARO_APP_VERSION: version },
    })
    execFileSync('node', ['scripts/fix-weapp-ci-deps.mjs'], {
      cwd: rootDir,
      stdio: 'inherit',
    })

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dinqor-mp-ci-'))
    tempKeyPath = path.join(tmpDir, 'private.key')
    tempQrPath = path.join(tmpDir, 'preview.jpg')
    fs.writeFileSync(tempKeyPath, job.privateKey, { mode: 0o600 })

    const project = new ci.Project({
      appid: job.appid,
      type: 'miniProgram',
      projectPath: path.join(rootDir, 'dist'),
      privateKeyPath: tempKeyPath,
      ignores: ['node_modules/**/*', 'README.md'],
    })

    if (action === 'preview') {
      console.log(`[ci-release] Generating development preview QR code...`)
      await ci.preview({
        project,
        desc,
        robot,
        setting: { es6: true, minified: true, uploadWithSourceMap: false, urlCheck: false },
        qrcodeFormat: 'image',
        qrcodeOutputDest: tempQrPath,
      })
      const qrBytes = fs.readFileSync(tempQrPath)
      const qrcodeDataUrl = `data:image/jpeg;base64,${qrBytes.toString('base64')}`
      await postJson(completeUrl, claimToken, {
        status: 'SUCCEEDED',
        qrcodeDataUrl,
        summary: `开发预览二维码已生成（机器人 ${robot}），有效期约 25 分钟`,
        githubRunId,
        githubRunUrl,
      })
      console.log('[ci-release] Preview QR code uploaded to DinQorAI Admin.')
      return
    }

    if (action === 'upload') {
      console.log(`[ci-release] Uploading v${version} via robot ${robot}...`)
      await ci.upload({
        project,
        version,
        desc,
        robot,
        setting: { es6: true, minified: true, uploadWithSourceMap: false, urlCheck: false },
      })
      await postJson(completeUrl, claimToken, {
        status: 'SUCCEEDED',
        summary: `已上传 v${version}（机器人 ${robot}）；如已在微信后台将机器人 ${robot} 设为体验版，体验码将自动更新`,
        githubRunId,
        githubRunUrl,
      })
      console.log(`[ci-release] Upload v${version} succeeded.`)
      return
    }

    throw new Error(`Unsupported release action: ${action}`)
  } catch (error) {
    const safeMessage = String(error?.message || error || 'Mini program release failed').slice(0, 480)
    console.error(`[ci-release] Failed: ${safeMessage}`)
    try {
      await postJson(completeUrl, claimToken, {
        status: 'FAILED',
        summary: safeMessage,
        githubRunId,
        githubRunUrl,
      })
    } catch (reportError) {
      console.error('[ci-release] Failed to report failure status:', reportError?.message || reportError)
    }
    process.exitCode = 1
  } finally {
    for (const file of [tempKeyPath, tempQrPath]) {
      if (file) {
        try {
          fs.rmSync(file, { force: true })
        } catch {
          // Ignore cleanup errors on ephemeral runner
        }
      }
    }
  }
}

await main()
