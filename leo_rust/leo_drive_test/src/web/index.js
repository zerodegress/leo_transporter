/** @type {number} */
let resolution = 0
/** @type {[number, number]} */
let [ox, oy] = [0, 0]
let translation = [0, 0, 0]

setInterval(() => {
  fetch('/api/map').then(res => {
    res.json().then(data => {
      if (!('info' in data) || !('data' in data)) {
        return
      }
      /** @type {number} */
      resolution = data.info.resolution
      ;[ox, oy] = [data.info.origin.position.x, data.info.origin.position.y]

      /** @type {number[][]} */
      const grid = []
      for (let i = 0; i < data.info.height; i++) {
        grid.push(
          data.data.slice(
            0 + i * data.info.width,
            data.info.width + i * data.info.width,
          ),
        )
      }
      /** @type {HTMLCanvasElement} */
      const canvas = document.getElementById('render-place')

      canvas.width = data.info.width
      canvas.height = data.info.height
      grid.forEach((row, y) =>
        row.forEach((col, x) => {
          const ctx = canvas.getContext('2d')
          let color
          if (col == -1) {
            color = 'gray'
          } else if (col > 0) {
            color = 'black'
          } else {
            color = 'white'
          }
          ctx.fillStyle = color
          ctx.fillRect(x, y, 1, 1)
        }),
      )
      ctx.fillStyle = 'green'
      ctx.fillRect(
        data.info.width / 2.0 + (Math.floor(translation[0] / resolution) - 32),
        data.info.height / 2.0 + (Math.floor(translation[1] / resolution) - 32),
        data.info.width / 2.0 + (Math.floor(translation[0] / resolution) + 32),
        data.info.width / 2.0 + (Math.floor(translation[1] / resolution) + 32),
      )
    })
  })
  fetch('/api/base_link').then(res => {
    res.json().then(data => {
      ;[translation] = data
    })
  })
}, 5000)
