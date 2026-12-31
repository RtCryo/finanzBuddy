import { expect, it } from 'vitest'
import nginx from '../nginx.conf?raw'

// What the running proxy does was checked with containers; this keeps the rules that make it so.
const config = nginx.replace(/\r/g, '').replace(/#.*$/gm, '')

it('looks every upstream up again, because a restarted container can get another address', () => {
  const targets = [...config.matchAll(/proxy_pass +([^;]+);/g)].map(match => match[1])
  expect(targets.length).toBeGreaterThan(1)
  for (const target of targets) expect(target).toMatch(/^\$\w+$/)
  expect(config).toMatch(/resolver 127\.0\.0\.11 valid=10s/)
})

it('sets every upstream before a rewrite ends the rewrite directives', () => {
  const rewritten = [...config.matchAll(/^ {4}location .*?\{(.*?)^ {4}\}/gms)].map(match => match[1]).filter(body => body.includes('break;'))
  expect(rewritten).toHaveLength(2)
  for (const body of rewritten) expect(body.indexOf('set $')).toBeLessThan(body.indexOf('rewrite '))
})
