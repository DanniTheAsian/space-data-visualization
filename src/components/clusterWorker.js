// Runs Supercluster's indexing and queries off the main thread. Per Mapbox's
// own Supercluster writeup, clustering (even for large datasets) happens in a
// Web Worker so the initial index build never blocks map rendering.
import Supercluster from 'supercluster';

let index = null;

self.onmessage = (event) => {
  const { type, id, payload } = event.data;
  try {
    let result;
    switch (type) {
      case 'load':
        index = new Supercluster(payload.options).load(payload.points);
        result = true;
        break;
      case 'getClusters':
        result = index ? index.getClusters(payload.bbox, payload.zoom) : [];
        break;
      case 'getClusterExpansionZoom':
        result = index ? index.getClusterExpansionZoom(payload.clusterId) : 0;
        break;
      case 'getLeaves':
        result = index ? index.getLeaves(payload.clusterId, payload.limit ?? Infinity) : [];
        break;
      default:
        throw new Error(`Unknown cluster worker message type: ${type}`);
    }
    self.postMessage({ id, payload: result });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
