import { Buffifier } from './buffifier.js'
import { App } from './objects.js'
import { ThreadMain, ThreadA, ThreadB, ThreadC } from './threads.js'

Buffifier.init({
  root: App,
  main: ThreadMain,
  threads: [
    ThreadA,
    ThreadB,
    [ThreadB, 2],
    [ThreadC, 'canvas1'],
    [ThreadC, 'canvas2'],
    [ThreadC, 'canvas3'],
    [ThreadC, 'canvas4'],
    [ThreadC, 'canvas5'],
    [ThreadC, 'canvas6'],
    [ThreadC, 'canvas7'],
    [ThreadC, 'canvas8'],
    [ThreadC, 'canvas9'],
    [ThreadC, 'canvas10'],
    [ThreadC, 'canvas11'],
    [ThreadC, 'canvas12'],
    [ThreadC, 'canvas13'],
    [ThreadC, 'canvas14'],
    [ThreadC, 'canvas15'],
    [ThreadC, 'canvas16']
  ]
})
