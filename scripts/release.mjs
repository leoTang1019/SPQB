import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const tarPath =
  process.platform === 'win32'
    ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
    : 'tar'

const wavStems = [
  'strike',
  'parry',
  'tap',
  'hire',
  'summon',
  'guard',
  'star',
  'skill',
  'burst',
  'win',
  'lose',
]
const artPattern =
  /^(?:plate[01]\.jpg|title\.png|harbor\.mp3|march\.mp3|(?:strike|parry|tap|hire|summon|guard|star|skill|burst|win|lose)\.wav)$/
const imageNames = ['plate0.jpg', 'plate1.jpg', 'title.png']
const audioNames = ['harbor.mp3', 'march.mp3', ...wavStems.map(stem => `${stem}.wav`)]
const artNames = [...imageNames, ...audioNames]

if (
  wavStems.length !== 11 ||
  new Set(wavStems).size !== wavStems.length ||
  imageNames.length !== 3 ||
  audioNames.length !== 13 ||
  artNames.length !== 16 ||
  new Set(artNames).size !== artNames.length ||
  artNames.some(name => !artPattern.test(name))
) {
  throw new Error('Invalid art allowlist')
}

const comparePaths = (left, right) => (left < right ? -1 : left > right ? 1 : 0)

const baseEntries = [
  'README.md',
  'index.html',
  'wechat/game.js',
  'wechat/game.json',
  'wechat/project.config.json',
]
const entries = [...baseEntries, ...artNames.map(name => `wechat/art/${name}`)].sort(comparePaths)

if (new Set(entries).size !== entries.length || entries.length !== 21) {
  throw new Error('Duplicate or unexpected release entry')
}

function localPathFor(entry) {
  if (!entries.includes(entry)) throw new Error(`Path outside release allowlist: ${entry}`)
  const fullPath = resolve(root, ...entry.split('/'))
  const relativePath = relative(root, fullPath)
  if (!relativePath || relativePath.startsWith('..') || isAbsolute(relativePath)) {
    throw new Error(`Release path escapes project root: ${entry}`)
  }
  return fullPath
}

function requireRegularFile(path, label = path) {
  let stats
  try {
    stats = lstatSync(path)
  } catch (error) {
    throw new Error(`Missing release file ${label}: ${error.message}`, { cause: error })
  }
  if (!stats.isFile()) throw new Error(`Release path is not a regular file: ${label}`)
  return stats
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function runTar(args, { encoding = 'buffer', maxBuffer = 32 * 1024 * 1024 } = {}) {
  const result = spawnSync(tarPath, args, {
    cwd: root,
    encoding,
    maxBuffer,
    timeout: 120_000,
    windowsHide: true,
  })

  if (result.error) {
    throw new Error(`Unable to run ${tarPath}: ${result.error.message}`, { cause: result.error })
  }

  if (result.status !== 0) {
    const stderr = Buffer.isBuffer(result.stderr)
      ? result.stderr.toString('utf8')
      : result.stderr
    const detail = String(stderr || '').trim()
    const outcome = result.signal || result.status
    throw new Error(`tar ${args[0]} failed (${outcome})${detail ? `: ${detail}` : ''}`)
  }

  return result.stdout
}

function csvCell(value) {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function validateWechatPackage() {
  let projectConfig
  let gameConfig
  try {
    projectConfig = JSON.parse(readFileSync(localPathFor('wechat/project.config.json'), 'utf8'))
    gameConfig = JSON.parse(readFileSync(localPathFor('wechat/game.json'), 'utf8'))
  } catch (error) {
    throw new Error(`Invalid WeChat JSON configuration: ${error.message}`, { cause: error })
  }

  if (
    !projectConfig ||
    projectConfig.compileType !== 'game' ||
    typeof projectConfig.appid !== 'string' ||
    projectConfig.appid.trim() === '' ||
    typeof projectConfig.projectname !== 'string' ||
    projectConfig.projectname.trim() === '' ||
    !projectConfig.setting ||
    typeof projectConfig.setting !== 'object'
  ) {
    throw new Error('Invalid WeChat project.config.json: expected game project metadata')
  }
  if (
    !gameConfig ||
    typeof gameConfig !== 'object' ||
    gameConfig.deviceOrientation !== 'landscape'
  ) {
    throw new Error('Invalid WeChat game.json: expected landscape deviceOrientation')
  }

  const entryStats = requireRegularFile(localPathFor('wechat/game.js'), 'wechat/game.js')
  if (entryStats.size === 0) throw new Error('WeChat entry game.js is empty')

  const wechatEntries = entries.filter(entry => entry.startsWith('wechat/'))
  const packageBytes = wechatEntries.reduce(
    (total, entry) => total + requireRegularFile(localPathFor(entry), entry).size,
    0,
  )
  const mainPackageLimit = 4 * 1024 * 1024
  if (packageBytes > mainPackageLimit) {
    throw new Error(
      `WeChat main package is ${packageBytes} bytes, exceeding the ${mainPackageLimit}-byte limit`,
    )
  }

  console.log(
    `WeChat preflight: ${wechatEntries.length} files, ${packageBytes} bytes (${(packageBytes / 1024 / 1024).toFixed(2)} MiB), game.js entry ${entryStats.size} bytes`,
  )
}

function assertZipContainer(bytes) {
  const localHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04])
  const endOfCentralDirectory = Buffer.from([0x50, 0x4b, 0x05, 0x06])
  if (
    bytes.length < 22 ||
    !bytes.subarray(0, 4).equals(localHeader) ||
    !bytes.subarray(Math.max(0, bytes.length - 65_557)).includes(endOfCentralDirectory)
  ) {
    throw new Error('Temporary archive is not a valid non-empty ZIP container')
  }
}

const unique = `${process.pid}-${randomBytes(8).toString('hex')}`
const tempZipName = `.spqb-release-${unique}.tmp.zip`
const tempZipPath = join(root, tempZipName)
const tempZipBackupPath = join(root, `.spqb-release-${unique}.backup.zip`)
const finalZipPath = join(root, 'SPQB-playtest.zip')
const manifestDir = join(root, 'reports', 'longroad')
const manifestPath = join(manifestDir, 'manifest.csv')
const tempManifestPath = join(manifestDir, `.manifest-${unique}.tmp`)
const manifestBackupPath = join(manifestDir, `.manifest-${unique}.backup`)

let zipBackedUp = false
let manifestBackedUp = false
let zipPublished = false
let manifestPublished = false
let committed = false

try {
  for (const entry of entries) {
    requireRegularFile(localPathFor(entry), entry)
  }
  validateWechatPackage()

  runTar(['-a', '-cf', tempZipName, ...entries], { encoding: 'utf8' })

  const archiveStats = requireRegularFile(tempZipPath, 'temporary ZIP archive')
  if (archiveStats.size === 0) throw new Error('Temporary archive was not created')

  const archiveBytes = readFileSync(tempZipPath)
  if (archiveBytes.length !== archiveStats.size) {
    throw new Error('Temporary archive changed while being verified')
  }
  assertZipContainer(archiveBytes)
  const archiveSha256 = sha256(archiveBytes)

  const rawListing = runTar(['-tf', tempZipName], { encoding: 'utf8' })
  if (typeof rawListing !== 'string') {
    throw new Error('Unexpected archive listing output')
  }

  const listedEntries = rawListing.split(/\r?\n/)
  if (listedEntries[listedEntries.length - 1] === '') listedEntries.pop()
  listedEntries.sort(comparePaths)

  if (
    listedEntries.length !== entries.length ||
    listedEntries.some((entry, index) => entry !== entries[index])
  ) {
    throw new Error(
      `Archive entries do not match the allowlist: expected ${JSON.stringify(entries)}, got ${JSON.stringify(listedEntries)}`,
    )
  }

  const rows = []
  for (const entry of entries) {
    const sourceBytes = readFileSync(localPathFor(entry))
    const extractedBytes = runTar(['-xOf', tempZipName, entry], {
      maxBuffer: Math.max(32 * 1024 * 1024, sourceBytes.length + 1024 * 1024),
    })

    if (
      !Buffer.isBuffer(extractedBytes) ||
      extractedBytes.length !== sourceBytes.length ||
      !extractedBytes.equals(sourceBytes)
    ) {
      throw new Error(`Archive verification failed for ${entry}`)
    }

    rows.push({
      path: entry,
      size: extractedBytes.length,
      sha256: sha256(extractedBytes),
    })
  }

  rows.sort((left, right) => comparePaths(left.path, right.path))
  if (rows.length !== entries.length || new Set(rows.map(row => row.path)).size !== entries.length) {
    throw new Error('Manifest rows do not match the release allowlist')
  }

  const manifestText = [
    'path,size,sha256',
    ...rows.map(row => `${csvCell(row.path)},${row.size},${row.sha256}`),
  ].join('\n') + '\n'

  mkdirSync(manifestDir, { recursive: true })
  writeFileSync(tempManifestPath, manifestText, { encoding: 'utf8', flag: 'wx' })
  if (readFileSync(tempManifestPath, 'utf8') !== manifestText) {
    throw new Error('Temporary manifest failed read-back verification')
  }

  // Do not publish a mixed snapshot if a source changed while tar/manifest checks ran.
  for (const row of rows) {
    const currentBytes = readFileSync(localPathFor(row.path))
    if (currentBytes.length !== row.size || sha256(currentBytes) !== row.sha256) {
      throw new Error(`Release input changed during packaging: ${row.path}`)
    }
  }

  // Refuse to replace directories, symlinks, or other non-regular outputs.
  for (const path of [finalZipPath, manifestPath]) {
    try {
      requireRegularFile(path, path)
    } catch (error) {
      if (error.cause?.code !== 'ENOENT') throw error
    }
  }

  // Stage both outputs, back up existing outputs, then publish as one rollback-safe pair.
  try {
    if (lstatSync(finalZipPath).isFile()) {
      renameSync(finalZipPath, tempZipBackupPath)
      zipBackedUp = true
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  try {
    if (lstatSync(manifestPath).isFile()) {
      renameSync(manifestPath, manifestBackupPath)
      manifestBackedUp = true
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  renameSync(tempZipPath, finalZipPath)
  zipPublished = true
  renameSync(tempManifestPath, manifestPath)
  manifestPublished = true

  const publishedZip = requireRegularFile(finalZipPath, 'SPQB-playtest.zip')
  if (publishedZip.size !== archiveBytes.length || sha256(readFileSync(finalZipPath)) !== archiveSha256) {
    throw new Error('Published ZIP failed read-back verification')
  }
  if (readFileSync(manifestPath, 'utf8') !== manifestText) {
    throw new Error('Published manifest failed read-back verification')
  }

  committed = true
  console.log(
    `Released SPQB-playtest.zip with ${entries.length} verified entries (${publishedZip.size} bytes, sha256 ${archiveSha256})`,
  )
  console.log(
    `Updated reports/longroad/manifest.csv with ${rows.length} rows (sha256 ${sha256(Buffer.from(manifestText))})`,
  )
} catch (error) {
  const rollbackFailures = []

  if (manifestBackedUp) {
    try {
      renameSync(manifestBackupPath, manifestPath)
      manifestBackedUp = false
      manifestPublished = false
    } catch (rollbackError) {
      rollbackFailures.push(`manifest restore: ${rollbackError.message}`)
    }
  } else if (manifestPublished) {
    try {
      rmSync(manifestPath, { force: true })
      manifestPublished = false
    } catch (rollbackError) {
      rollbackFailures.push(`manifest removal: ${rollbackError.message}`)
    }
  }

  if (zipBackedUp) {
    try {
      renameSync(tempZipBackupPath, finalZipPath)
      zipBackedUp = false
      zipPublished = false
    } catch (rollbackError) {
      rollbackFailures.push(`ZIP restore: ${rollbackError.message}`)
    }
  } else if (zipPublished) {
    try {
      rmSync(finalZipPath, { force: true })
      zipPublished = false
    } catch (rollbackError) {
      rollbackFailures.push(`ZIP removal: ${rollbackError.message}`)
    }
  }

  if (rollbackFailures.length > 0) {
    throw new Error(
      `Release failed: ${error.message}; rollback incomplete: ${rollbackFailures.join('; ')}. Backups retained: ${zipBackedUp ? tempZipBackupPath : '(none)'}, ${manifestBackedUp ? manifestBackupPath : '(none)'}`,
      { cause: error },
    )
  }
  throw error
} finally {
  try {
    rmSync(tempZipPath, { force: true })
  } catch {}
  try {
    rmSync(tempManifestPath, { force: true })
  } catch {}
  if (committed) {
    if (zipBackedUp) {
      try {
        rmSync(tempZipBackupPath, { force: true })
      } catch {}
    }
    if (manifestBackedUp) {
      try {
        rmSync(manifestBackupPath, { force: true })
      } catch {}
    }
  }
}
