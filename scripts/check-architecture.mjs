import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'

const root = process.cwd()
const src = join(root, 'src')
const errors = []

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const files = walk(src).filter((file) => /\.(ts|tsx)$/.test(file))
const importPattern = /(?:from\s+|import\s*\(\s*)['"](@\/[^'"]+)['"]/g

function layerOf(path) {
  const rel = relative(src, path).replaceAll('\\', '/')
  const parts = rel.split('/')
  if (parts[0] === 'libs') return { kind: 'lib', name: parts[1] }
  if (parts[0] === 'features') return { kind: 'feature', name: parts[1] }
  if (parts[0] === 'shared-features') return { kind: 'shared-feature', name: parts[1] }
  if (parts[0] === 'app') return { kind: 'app', name: 'app' }
  return { kind: 'root', name: parts[0] }
}

function targetOf(specifier) {
  const parts = specifier.slice(2).split('/')
  if (parts[0] === 'libs') return { kind: 'lib', name: parts[1], rest: parts.slice(2) }
  if (parts[0] === 'features') return { kind: 'feature', name: parts[1], rest: parts.slice(2) }
  if (parts[0] === 'shared-features') return { kind: 'shared-feature', name: parts[1], rest: parts.slice(2) }
  if (parts[0] === 'app') return { kind: 'app', name: 'app', rest: parts.slice(1) }
  return { kind: 'root', name: parts[0], rest: parts.slice(1) }
}

for (const file of files) {
  const rel = relative(src, file).replaceAll('\\', '/')
  const base = basename(file).replace(/\.[^.]+$/, '')
  if (!/^[a-z0-9.-]+$/.test(base)) {
    errors.push(`${rel}: filename must be kebab-case`)
  }

  const source = readFileSync(file, 'utf8')
  const from = layerOf(file)
  for (const match of source.matchAll(importPattern)) {
    const target = targetOf(match[1])
    if (from.kind === 'lib') {
      if (from.name === 'ui' && ['feature', 'shared-feature', 'app'].includes(target.kind)) {
        errors.push(`${rel}: libs/ui must not import ${match[1]}`)
      }
      if (from.name === 'ui' && target.kind === 'lib' && ['domain', 'api'].includes(target.name)) {
        errors.push(`${rel}: libs/ui must not depend on libs/${target.name}`)
      }
      if (from.name === 'domain' && ['feature', 'shared-feature', 'app'].includes(target.kind)) {
        errors.push(`${rel}: libs/domain must not import ${match[1]}`)
      }
      if (from.name === 'domain' && target.kind === 'lib' && ['ui', 'api'].includes(target.name)) {
        errors.push(`${rel}: libs/domain must not depend on libs/${target.name}`)
      }
      if (from.name === 'api' && ['feature', 'shared-feature', 'app'].includes(target.kind)) {
        errors.push(`${rel}: libs/api must not import ${match[1]}`)
      }
      if (from.name === 'api' && target.kind === 'lib' && target.name === 'ui') {
        errors.push(`${rel}: libs/api must not depend on libs/ui`)
      }
    }

    if (from.kind === 'shared-feature' && ['feature', 'app'].includes(target.kind)) {
      errors.push(`${rel}: shared-features must not import ${match[1]}`)
    }

    if (from.kind === 'feature') {
      if (target.kind === 'app') errors.push(`${rel}: features must not import app code`)
      if (target.kind === 'feature' && target.name !== from.name && target.rest.length > 0) {
        errors.push(`${rel}: import features through their public barrel, not ${match[1]}`)
      }
    }
  }
}

if (errors.length) {
  console.error(`Architecture check failed (${errors.length}):`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(`Architecture check passed (${files.length} files).`)
