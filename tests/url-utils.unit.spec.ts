import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { getPathDirectory, getUrlRelativePath, isSameUrl } from '../lib/utils/url.ts'

const getUrlRelativePathShort = (src: string, current: string) => getUrlRelativePath(new URL(src), new URL(current))

test.describe('getPathDirectory utility functions', () => {
  test('should return / on empty path', () => {
    assert.equal(getPathDirectory(''), '/')
  })
  test('should return / on a root file path', () => {
    assert.equal(getPathDirectory('/test'), '/')
  })
  test('should return a full directory path as it is', () => {
    assert.equal(getPathDirectory('/test/'), '/test/')
  })
  test('should return a directory path from a file path', () => {
    assert.equal(getPathDirectory('/test/test'), '/test/')
  })
})

test.describe('getUrlRelativePath utility function', () => {
  test('should return a relative path when the base directory it the same', () => {
    assert.equal(getUrlRelativePathShort('http://te.st/test/', 'http://te.st/test/test'), 'test')
    assert.equal(getUrlRelativePathShort('http://te.st/test/test1', 'http://te.st/test/test2'), 'test2')
  })
  test('should return a full path when the origin is the same but not base directory', () => {
    assert.equal(getUrlRelativePathShort('http://te.st/test1/test', 'http://te.st/test2/test'), '/test2/test')
  })
})

test.describe('isSameUrl utility function', () => {
  const url = 'http://te.st/table?city_in=%22A%22%2C%22B%22&at=2026-12-16T08%3A31%3A23Z&q=a+b'
  test('should ignore the order of the params and the way they are encoded', () => {
    assert.ok(isSameUrl(url, url))
    assert.ok(isSameUrl(url, 'http://te.st/table?at=2026-12-16T08:31:23Z&q=a%20b&city_in=%22A%22,%22B%22'))
  })
  test('should see a different value, param, path or hash', () => {
    assert.ok(!isSameUrl(url, url.replace('%2C%22B%22', '')))
    assert.ok(!isSameUrl(url, url + '&page=2'))
    assert.ok(!isSameUrl(url, url.replace('/table', '/map')))
    assert.ok(!isSameUrl(url, url + '#section'))
    // an encoded "+" is not a space
    assert.ok(!isSameUrl('http://te.st/?q=a%2Bb', 'http://te.st/?q=a+b'))
  })
  test('should keep the order of the values of a repeated param', () => {
    assert.ok(isSameUrl('http://te.st/?a=1&b=3&a=2', 'http://te.st/?a=1&a=2&b=3'))
    assert.ok(!isSameUrl('http://te.st/?a=1&a=2', 'http://te.st/?a=2&a=1'))
  })
})
