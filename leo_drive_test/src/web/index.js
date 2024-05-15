setInterval(() => {
  fetch("/api/map").then((res) => {
    res.json().then((data) => {
      if (!("info" in data) || !("data" in data)) {
        return;
      }
      /** @type {number[][]} */
      const grid = [];
      for (let i = 0; i < data.info.height; i++) {
        grid.push(
          data.data.slice(
            0 + i * data.info.width,
            data.info.width + i * data.info.width
          )
        );
      }
      /** @type {HTMLCanvasElement} */
      const canvas = document.getElementById("render-place");

      canvas.width = data.info.width;
      canvas.height = data.info.height;
      grid.forEach((row, y) =>
        row.forEach((col, x) => {
          const ctx = canvas.getContext("2d");
          let color;
          if (col == -1) {
            color = "gray";
          } else if (col > 0) {
            color = "black";
          } else {
            color = "white";
          }
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        })
      );
    });
  });
}, 1000);
