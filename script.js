const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const tools = {
  color: document.getElementById('colorPicker'),
  size: document.getElementById('brushSize'),
  eraser: document.getElementById('eraser'),
  rect: document.getElementById('shapeRect'),
  circle: document.getElementById('shapeCircle'),
  triangle: document.getElementById('shapeTriangle'),
  text: document.getElementById('textTool'),
  gradient: document.getElementById('gradientTool'),
  undo: document.getElementById('undo'),
  redo: document.getElementById('redo'),
  clear: document.getElementById('clear'),
  export: document.getElementById('export'),
  bgUpload: document.getElementById('bgUpload'),
  save: document.getElementById('save'),
  load: document.getElementById('load'),
  zoomIn: document.getElementById('zoomIn'),
  zoomOut: document.getElementById('zoomOut'),
  grid: document.getElementById('toggleGrid'),
  filterGray: document.getElementById('filterGray'),
  filterInvert: document.getElementById('filterInvert'),
  filterBlur: document.getElementById('filterBlur'),
};

let drawing = false, isErasing = false, currentTool = 'brush';
let paths = [], undone = [], currentPath = [];
let zoom = 1, showGrid = false;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  redraw();
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

ctx.lineCap = 'round';
ctx.strokeStyle = tools.color.value;
ctx.lineWidth = tools.size.value;

tools.color.oninput = () => {
  if (!isErasing) ctx.strokeStyle = tools.color.value;
};
tools.size.oninput = () => ctx.lineWidth = tools.size.value;

tools.eraser.onclick = () => {
  isErasing = !isErasing;
  currentTool = 'brush';
  ctx.strokeStyle = isErasing ? '#000' : tools.color.value;
};

tools.rect.onclick = () => currentTool = 'rect';
tools.circle.onclick = () => currentTool = 'circle';
tools.triangle.onclick = () => currentTool = 'triangle';
tools.text.onclick = () => currentTool = 'text';
tools.gradient.onclick = () => currentTool = 'gradient';

tools.clear.onclick = () => {
  paths = []; undone = [];
  redraw();
};

tools.undo.onclick = () => {
  if (paths.length) undone.push(paths.pop());
  redraw();
};
tools.redo.onclick = () => {
  if (undone.length) paths.push(undone.pop());
  redraw();
};

tools.export.onclick = () => {
  const link = document.createElement('a');
  link.download = 'canvas.png';
  link.href = canvas.toDataURL();
  link.click();
};

tools.bgUpload.onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    paths.push([{ bg: true, image: img.src }]);
  };
  img.src = URL.createObjectURL(file);
};

tools.save.onclick = () => {
  localStorage.setItem('canvasPaths', JSON.stringify(paths));
  alert('Saved!');
};
tools.load.onclick = () => {
  const saved = localStorage.getItem('canvasPaths');
  if (saved) {
    paths = JSON.parse(saved);
    redraw();
  } else alert('No saved drawing found.');
};

tools.zoomIn.onclick = () => {
  zoom *= 1.2;
  ctx.scale(1.2, 1.2);
  redraw();
};
tools.zoomOut.onclick = () => {
  zoom /= 1.2;
  ctx.scale(1 / 1.2, 1 / 1.2);
  redraw();
};

tools.grid.onclick = () => {
  showGrid = !showGrid;
  redraw();
};

tools.filterGray.onclick = () => applyFilter('gray');
tools.filterInvert.onclick = () => applyFilter('invert');
tools.filterBlur.onclick = () => applyFilter('blur');

function applyFilter(type) {
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (type === 'gray') {
      const avg = (data[i] + data[i+1] + data[i+2]) / 3;
      data[i] = data[i+1] = data[i+2] = avg;
    } else if (type === 'invert') {
      data[i] = 255 - data[i];
      data[i+1] = 255 - data[i+1];
      data[i+2] = 255 - data[i+2];
    } else if (type === 'blur') {
      data[i] = (data[i] + data[i+4]) / 2;
      data[i+1] = (data[i+1] + data[i+5]) / 2;
      data[i+2] = (data[i+2] + data[i+6]) / 2;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function drawPath(path) {
  if (path[0].bg) {
    const img = new Image();
    img.src = path[0].image;
    img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return;
  }
  ctx.beginPath();
  ctx.strokeStyle = path[0].color;
  ctx.lineWidth = path[0].size;
  ctx.setLineDash(path[0].dash || []);
  ctx.shadowColor = path[0].shadow || 'transparent';
  ctx.shadowBlur = path[0].blur || 0;
  ctx.globalAlpha = path[0].alpha || 1;
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function redraw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
  for (const path of paths) drawPath(path);
  if (drawing) drawPath(currentPath);
  if (showGrid) drawGrid();
}

function drawGrid() {
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 0.5;
  for (let x = 0; x < canvas.width; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function startDraw(x, y) {
  drawing = true;
  if (currentTool === 'text') {
    const text = prompt('Enter text:');
    if (text) {
      ctx.font = `${tools.size.value * 5}px sans-serif`;
      ctx.fillStyle = tools.color.value;
      ctx.fillText(text, x, y);
      paths.push([{ text, x, y, font: ctx.font, color: ctx.fillStyle }]);
    }
    drawing = false;
    return;
  }
  if (currentTool === 'gradient') {
    const grad = ctx.createLinearGradient(x, y, x + 100, y + 100);
    grad.addColorStop(0, tools.color.value);
    grad.addColorStop(1, '#000');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 100, 100);
    paths.push([{ gradient: true, x, y, fill: grad }]);
    drawing = false;
    return;
  }
  currentPath = [{ x, y, color: ctx.strokeStyle, size: ctx.lineWidth }];
}

function continueDraw(x, y) {
  if (!drawing) return;
  if (['rect', 'circle', 'triangle'].includes(currentTool)) {
    redraw();
    ctx.beginPath();
    ctx.strokeStyle = ctx.strokeStyle;
    ctx.lineWidth = ctx.lineWidth;
    if (currentTool === 'rect') ctx.strokeRect(currentPath[0].x, currentPath[0].y, x - currentPath[0].x, y - currentPath[0].y);
    if (currentTool === 'circle') {
      const r = Math.hypot(x - currentPath[0].x, y - currentPath[0].y);
      ctx.arc(currentPath[0].x, currentPath[0].y, r, 0, Math.PI * 2);
      ctx.stroke();
        } else if (currentTool === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(currentPath[0].x, currentPath[0].y);
      ctx.lineTo(x, y);
      ctx.lineTo(currentPath[0].x - (x - currentPath[0].x), y);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    currentPath.push({ x, y, color: ctx.strokeStyle, size: ctx.lineWidth });
    redraw();
  }
}

function endDraw(x, y) {
  if (!drawing) return;
  if (['rect', 'circle', 'triangle'].includes(currentTool)) {
    paths.push([{ tool: currentTool, x1: currentPath[0].x, y1: currentPath[0].y, x2: x, y2: y, color: ctx.strokeStyle, size: ctx.lineWidth }]);
  } else {
    paths.push(currentPath);
  }
  currentPath = [];
  drawing = false;
  undone = [];
  redraw();
}

canvas.addEventListener('mousedown', e => {
  const rect = canvas.getBoundingClientRect();
  startDraw((e.clientX - rect.left) / zoom, (e.clientY - rect.top) / zoom);
});
canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  continueDraw((e.clientX - rect.left) / zoom, (e.clientY - rect.top) / zoom);
});
canvas.addEventListener('mouseup', e => {
  const rect = canvas.getBoundingClientRect();
  endDraw((e.clientX - rect.left) / zoom, (e.clientY - rect.top) / zoom);
});
canvas.addEventListener('mouseleave', () => {
  drawing = false;
});

canvas.addEventListener('touchstart', e => {
  const t = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  startDraw((t.clientX - rect.left) / zoom, (t.clientY - rect.top) / zoom);
});
canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  const t = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  continueDraw((t.clientX - rect.left) / zoom, (t.clientY - rect.top) / zoom);
});
canvas.addEventListener('touchend', e => {
  const rect = canvas.getBoundingClientRect();
  endDraw(0, 0); 
});

