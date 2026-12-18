//@ts-nocheck
import BaseTileLayer from '@arcgis/core/layers/BaseTileLayer';
import esriRequest from '@arcgis/core/request';

const intensityBank = {};
const getScalePowFunc = (exp) => {
  // y = m * x ^ k + b
  const domain = [0, 256];
  const range = [0, 256];
  const b = range[0] - domain[0];
  const m = (range[1] - b) / Math.pow(domain[1], exp);

  return (x) => {
    return Math.pow(x, exp) * m + b;
  };
};
for (let z = 1; z < 21; z++) {
  //each zoom level on the map
  intensityBank[z] = [];
  const exp = z < 11 ? 0.3 + (z - 3) / 20 : 1;
  const lMoney = getScalePowFunc(exp);
  for (let f = 0; f < 256; f++) {
    //each potential intensity value
    intensityBank[z][f] = [];
    intensityBank[z][f].push(151);
    intensityBank[z][f].push(189);
    intensityBank[z][f].push(61);
    intensityBank[z][f].push(z ? lMoney(f) * 0.8 : f * 0.8);
  }
}

/**
 * Makes pure black (0,0,0) pixels transparent at any alpha, in place.
 * GFW marks no-data with opaque black (0,0,0,255); Global Nature Watch's tile decoder
 * (layer-manager decoded-layer shader) discards that exact value. On lower zoom levels the
 * mask is blended during downsampling into semi-transparent black, which that exact match
 * misses, so any alpha is cleared here. No color in this layer's ramp is black, so no data
 * values are hidden.
 * @param data - RGBA pixel array from the tile canvas
 */
function clearMaskPixels(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const isBlack = data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 0;
    if (isBlack) {
      data[i + 3] = 0;
    }
  }
}

export const createForestCarbonRemovals = async () => {
  return BaseTileLayer.createSubclass({
    properties: {
      threshold: 30,
    },

    getTileUrl: function (level: number, row: number, column: number) {
      return this.urlTemplate
        .replace('{z}', level)
        .replace('{x}', column)
        .replace('{y}', row)
        .replace('{thresh}', this.threshold);
    },

    fetchTile: function (level: number, row: number, column: number) {
      // call getTileUrl() method to construct the URL to tiles
      // for a given level, row and col provided by the LayerView
      const url = this.getTileUrl(level, row, column);
      // request for tiles based on the generated url
      // set allowImageDataAccess to true to allow
      // cross-domain access to create WebGL textures for 3D.
      return esriRequest(url, {
        responseType: 'image',
        allowImageDataAccess: true,
      }).then(
        function (response) {
          // when esri request resolves successfully
          // get the image from the response
          const image = response.data;
          const width = this.tileInfo.size[0];
          const height = this.tileInfo.size[0];

          // create a canvas with 2D rendering context
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.width = width;
          canvas.height = height;

          // Draw the blended image onto the canvas.
          context.drawImage(image, 0, 0, width, height);
          const imageData = context.getImageData(0, 0, width, height);
          clearMaskPixels(imageData.data);
          context.putImageData(imageData, 0, 0);

          return canvas;
        }.bind(this)
      );
    },
  });
};
