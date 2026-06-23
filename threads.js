export class ThreadMain {
  init = (rootObj, canvas) => {
    console.log('ThreadMain.init()', rootObj, canvas)
  }
}
export class ThreadA {
  init = (rootObj, canvas) => {
    console.log('ThreadA.init()', rootObj, canvas)
  }
}
export class ThreadB {
  init = (rootObj, canvas) => {
    console.log('ThreadB.init()', rootObj, canvas)
  }
}
export class ThreadC {
  init = (rootObj, canvas) => {
    console.log('ThreadC.init()', rootObj, canvas)
    this.w = canvas.width
    this.h = canvas.height
    this.ctx = canvas.getContext('2d')
    this.ctx.fillStyle = 'white'
    this.draw()
  }
  draw = () => {
    const { ctx, w, h, draw } = this
    const { floor, random } = Math
    ctx.fillRect(floor(random() * w), floor(random() * h), 1, 1)
    requestAnimationFrame(draw)
  }
}
