import 'core-js/features/url'
import 'core-js/features/url-search-params'
import 'core-js/features/object'
import 'whatwg-fetch'
import { createServer } from './server.ts'

const options: {
  proxy?: string
} = {}

const argv = process.argv.slice()

console.log(argv)

while (argv.length > 0) {
  const arg = argv.shift()
  console.log(`arg: ${arg}`)
  if (!arg) {
    break
  }
  switch (arg) {
    case '-p':
    case '--proxy': {
      const proxy = argv.shift()
      if (!proxy) {
        throw new Error('proxy option presents but value unspecified.')
      }
      options.proxy = proxy
      console.log(`proxy: ${proxy}`)
      break
    }
  }
}

createServer(options)
