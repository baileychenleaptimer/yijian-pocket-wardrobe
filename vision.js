/* On-device silhouette matching. A low-quality mask or an ambiguous shape goes to review. */
(function (root, loadLibrary) {
  'use strict';

  var columns = 8,
    rows = 10;
  function quantile(sorted, fraction) {
    return sorted[Math.floor((sorted.length - 1) * fraction)];
  }

  function colorName(r, g, b) {
    var max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    var delta = max - min,
      saturation = max ? delta / max : 0;
    if (max < 56) return '黑色';
    if (saturation < 0.085)
      return max > 212 ? '白色' : max < 77 ? '黑色' : '灰色';
    var h =
      max === r
        ? (g - b) / delta
        : max === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
    h = (h * 60 + 360) % 360;
    if ((h < 62 || h > 337) && saturation < 0.3 && max > 145 && r >= b) {
      return (h < 17 || h > 337) && r - g > 16 ? '粉色' : '米色';
    }
    if (h < 18 || h > 337)
      return max > 165 && saturation < 0.53
        ? '粉色'
        : max < 122
          ? '棕色'
          : '红色';
    if (h < 47) return max < 163 || saturation < 0.54 ? '棕色' : '橙色';
    if (h < 67) return saturation < 0.34 ? '米色' : '黄色';
    if (h < 168) return '绿色';
    if (h < 258) return '蓝色';
    if (h < 312) return '紫色';
    return '粉色';
  }

  function describePixels(rgba, width, height) {
    if (!rgba || width < 8 || height < 8 || rgba.length < width * height * 4)
      return null;
    var scale = Math.min(1, 88 / Math.max(width, height));
    var w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (w < 6 || h < 6) return null;
    var n = w * h,
      image = new Uint8Array(n * 3);
    var border = [],
      channels = [[], [], []];
    for (var y = 0; y < h; y++)
      for (var x = 0; x < w; x++) {
        var p = y * w + x;
        var offset =
          (Math.min(height - 1, Math.floor(((y + 0.5) * height) / h)) * width +
            Math.min(width - 1, Math.floor(((x + 0.5) * width) / w))) *
          4;
        var alpha = rgba[offset + 3] / 255;
        var edge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
        if (edge) border.push(p);
        for (var c = 0; c < 3; c++) {
          var v = Math.round(rgba[offset + c] * alpha + 255 * (1 - alpha));
          image[p * 3 + c] = v;
          if (edge) channels[c].push(v);
        }
      }
    var background = channels.map(function (values) {
      return quantile(
        values.sort(function (a, b) {
          return a - b;
        }),
        0.5,
      );
    });
    function difference(p) {
      return Math.max(
        Math.abs(image[p * 3] - background[0]),
        Math.abs(image[p * 3 + 1] - background[1]),
        Math.abs(image[p * 3 + 2] - background[2]),
      );
    }
    var spread = quantile(
      border.map(difference).sort(function (a, b) {
        return a - b;
      }),
      0.75,
    );
    var threshold = Math.max(19, Math.min(65, spread + 15));
    var mask = new Uint8Array(n);
    for (var i = 0; i < n; i++) if (difference(i) >= threshold) mask[i] = 1;
    // Keep coherent foreground areas, including a separated second shoe.
    var queue = new Int32Array(n),
      components = [];
    for (i = 0; i < n; i++) {
      if (mask[i] !== 1) continue;
      var length = 1;
      mask[i] = 2;
      queue[0] = i;
      for (var j = 0; j < length; j++) {
        p = queue[j];
        x = p % w;
        if (x && mask[p - 1] === 1) {
          mask[p - 1] = 2;
          queue[length++] = p - 1;
        }
        if (x < w - 1 && mask[p + 1] === 1) {
          mask[p + 1] = 2;
          queue[length++] = p + 1;
        }
        if (p >= w && mask[p - w] === 1) {
          mask[p - w] = 2;
          queue[length++] = p - w;
        }
        if (p < n - w && mask[p + w] === 1) {
          mask[p + w] = 2;
          queue[length++] = p + w;
        }
      }
      if (length >= n * 0.008) components.push(queue.slice(0, length));
    }
    if (!components.length) return null;
    components.sort(function (a, b) {
      return b.length - a.length;
    });
    var keep = components.slice(0, 4).filter(function (a) {
      return a.length >= components[0].length * 0.075;
    });
    var left = w,
      right = 0,
      top = h,
      bottom = 0;
    var count = 0,
      nearEdge = 0,
      votes = {},
      pixels = [];
    for (var group of keep)
      for (p of group) {
        x = p % w;
        y = Math.floor(p / w);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) nearEdge++;
        pixels.push(p);
        count++;
        var color = colorName(image[p * 3], image[p * 3 + 1], image[p * 3 + 2]);
        votes[color] = (votes[color] || 0) + 1;
      }
    var fill = count / n;
    if (fill < 0.035 || fill > 0.88) return null;
    var boxW = right - left + 1,
      boxH = bottom - top + 1;
    var bins = new Array(columns * rows).fill(0);
    var totals = new Array(columns * rows).fill(0);
    function bin(x, y) {
      return (
        Math.min(rows - 1, Math.floor(((y - top + 0.5) * rows) / boxH)) *
          columns +
        Math.min(columns - 1, Math.floor(((x - left + 0.5) * columns) / boxW))
      );
    }
    for (y = top; y <= bottom; y++)
      for (x = left; x <= right; x++) totals[bin(x, y)]++;
    for (p of pixels) bins[bin(p % w, Math.floor(p / w))]++;
    var grid = bins
      .map(function (used, k) {
        return totals[k] ? Math.round((9 * used) / totals[k]) : 0;
      })
      .join('');
    var rankedColors = Object.keys(votes).sort(function (a, b) {
      return votes[b] - votes[a];
    });
    var main = rankedColors[0],
      colorShare = votes[main] / count;
    return {
      grid: grid,
      aspect: boxW / boxH,
      color: colorShare < 0.32 ? '多色' : main,
      usable:
        spread < 41 &&
        nearEdge / count < 0.1 &&
        fill >= 0.055 &&
        fill < 0.8 &&
        Math.min(boxW, boxH) > 10,
    };
  }

  function shapeDistance(shape, example) {
    var normal = 0,
      mirror = 0;
    for (var i = 0; i < shape.grid.length; i++) {
      var reflected = i - (i % columns) + columns - 1 - (i % columns);
      normal += Math.abs(shape.grid.charCodeAt(i) - example.grid.charCodeAt(i));
      mirror += Math.abs(
        shape.grid.charCodeAt(i) - example.grid.charCodeAt(reflected),
      );
    }
    return (
      Math.min(normal, mirror) / (9 * columns * rows) +
      0.13 * Math.abs(Math.log(shape.aspect / example.aspect))
    );
  }

  function analyzePixels(data, width, height) {
    var shape = describePixels(data, width, height);
    var result = {
      category: '',
      color: shape ? shape.color : '',
      name: '',
      confident: false,
    };
    if (!shape || !shape.usable) return result;
    var scores = {};
    for (var sample of loadLibrary()) {
      var distance = shapeDistance(shape, sample);
      if (
        scores[sample.category] === undefined ||
        distance < scores[sample.category]
      )
        scores[sample.category] = distance;
    }
    var ranked = Object.keys(scores).sort(function (a, b) {
      return scores[a] - scores[b];
    });
    if (ranked.length < 2) return result;
    var first = scores[ranked[0]],
      gap = scores[ranked[1]] - first;
    // Flat shirts, jackets and dresses can have the same outline. Ask for a
    // category unless these shapes are a particularly close match.
    var category = ranked[0];
    var limit = category === '鞋履' ? 0.17 : category === '下装' ? 0.12 : 0.055;
    if (first <= limit && gap >= (first > 0.12 ? 0.078 : 0.028)) {
      result.category = ranked[0];
      result.name = result.color + result.category;
      result.confident = true;
    }
    return result;
  }

  var api = { analyzePixels: analyzePixels, describePixels: describePixels };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WardrobeVisual = api;
})(typeof window !== 'undefined' ? window : this, function () {
  return typeof module === 'object' && module.exports
    ? require('./garment_shapes.js')
    : window.WardrobeGarmentShapes;
});
