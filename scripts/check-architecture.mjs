import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'

const root = process.cwd()
const src = join(root, 'src')
const errors = []

for (const forbidden of ['libs', 'shared', 'shared-features']) {
  if (existsSync(join(src, forbidden))) errors.push(`src/${forbidden}: forbidden folder; keep a pure feature-based structure`)
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const files = walk(src)
const codeFiles = files.filter((file) => /\.(ts|tsx)$/.test(file))
const importPattern = /(?:from\s+|import\s*\(\s*)['"](@\/[^'"]+)['"]/g

function layerOf(path) {
  const rel = relative(src, path).replaceAll('\\', '/')
  const parts = rel.split('/')
  if (parts[0] === 'features') return { kind: 'feature', name: parts[1] }
  if (parts[0] === 'components') return { kind: 'component', name: parts[1] === 'ui' ? 'ui' : 'component' }
  if (parts[0] === 'services') return { kind: 'service', name: parts[1] }
  if (parts[0] === 'types') return { kind: 'type', name: 'types' }
  if (parts[0] === 'utils') return { kind: 'util', name: parts[1] }
  if (parts[0] === 'app') return { kind: 'app', name: 'app' }
  return { kind: 'root', name: parts[0] }
}

function targetOf(specifier) {
  const parts = specifier.slice(2).split('/')
  if (parts[0] === 'features') return { kind: 'feature', name: parts[1], rest: parts.slice(2) }
  if (parts[0] === 'components') return { kind: 'component', name: parts[1] === 'ui' ? 'ui' : 'component' }
  if (parts[0] === 'services') return { kind: 'service', name: parts[1] }
  if (parts[0] === 'types') return { kind: 'type', name: 'types' }
  if (parts[0] === 'utils') return { kind: 'util', name: parts[1] }
  if (parts[0] === 'app') return { kind: 'app', name: 'app' }
  return { kind: 'root', name: parts[0] }
}

for (const file of files) {
  const rel = relative(src, file).replaceAll('\\', '/')
  if (file.endsWith('.css') && rel !== 'index.css') {
    errors.push(`${rel}: only src/index.css (the Tailwind entry) may be a CSS file`)
  }
}

for (const file of codeFiles) {
  const rel = relative(src, file).replaceAll('\\', '/')
  const base = basename(file).replace(/\.[^.]+$/, '')
  if (!/^[a-z0-9.-]+$/.test(base)) errors.push(`${rel}: filename must be kebab-case`)

  const source = readFileSync(file, 'utf8')
  const from = layerOf(file)
  for (const match of source.matchAll(importPattern)) {
    const spec = match[1]
    const target = targetOf(spec)

    if (from.kind === 'component' && from.name === 'ui') {
      if (target.kind !== 'util' || target.name !== 'cn') {
        if (target.kind === 'component' && target.name === 'ui') continue
        if (target.kind !== 'root') errors.push(`${rel}: components/ui may only import ui primitives or utils/cn (${spec})`)
      }
    }

    if (from.kind === 'type' && ['feature', 'component', 'service', 'app'].includes(target.kind)) {
      errors.push(`${rel}: types must stay pure (${spec})`)
    }

    if (from.kind === 'util' && ['feature', 'component', 'service', 'app'].includes(target.kind)) {
      errors.push(`${rel}: utils must stay pure (${spec})`)
    }

    if (from.kind === 'service' && ['feature', 'component', 'app'].includes(target.kind)) {
      errors.push(`${rel}: services must not import ${spec}`)
    }

    if (from.kind === 'component' && from.name !== 'ui' && ['feature', 'service', 'app'].includes(target.kind)) {
      errors.push(`${rel}: generic components must not import ${spec}`)
    }

    if (from.kind === 'feature') {
      if (target.kind === 'app') errors.push(`${rel}: features must not import app code`)
      if (target.kind === 'feature' && target.name !== from.name && target.rest.length > 0) {
        errors.push(`${rel}: import features through their public barrel, not ${spec}`)
      }
    }
  }
}

if (errors.length) {
  console.error(`Architecture check failed (${errors.length}):`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(`Architecture check passed (${codeFiles.length} files).`)
