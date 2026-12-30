#!/usr/bin/env node
import { gzipSync } from 'node:zlib'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const budgetKb = Number(process.env.BUNDLE_BUDGET_KB ?? 200)
const dist = resolve('dist')
const html = readFileSync(resolve(dist, 'index.html'), 'utf8')
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((match) => match[1])
let total = 0
const rows = []
for (const asset of new Set(assets)) {
  const file = resolve(dist, `.${asset}`)
  if (!existsSync(file)) continue
  const gz = gzipSync(readFileSync(file), { level: 9 }).length
  total += gz
  rows.push({ asset, gz })
}
rows.sort((a, b) => b.gz - a.gz)
for (const row of rows) console.log(`${row.asset.padEnd(52)} ${(row.gz / 1024).toFixed(1).padStart(6)} kB gz`)
const totalKb = total / 1024
console.log(`Initial JS: ${totalKb.toFixed(1)} kB gzip (budget ${budgetKb} kB, ${rows.length} chunks)`)
if (totalKb > budgetKb) {
  console.error(`Bundle budget exceeded by ${(totalKb - budgetKb).toFixed(1)} kB`)
  process.exit(1)
}
