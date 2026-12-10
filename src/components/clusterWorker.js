// Runs Supercluster's indexing and queries off the main thread. Per Mapbox's
// own Supercluster writeup, clustering (even for large datasets) happens in a
// Web Worker so the initial index build never blocks map rendering.
import Supercluster from 'supercluster';

let index = null;

// Supercluster uses one pixel radius for every zoom. This variant takes a
// radius per zoom level (options.radiusByZoom: { zoom: px }), so zoomed-in
// views can merge more and show fewer clusters. Zooms without an entry use
// the nearest one listed. The radius is swapped in for exactly the two
// places Supercluster reads it: building a zoom level, and finding a
// cluster's children again (which must use the radius it was built with).
class ZoomRadiusSupercluster extends Supercluster {
  constructor(options) {
    const { radiusByZoom, ...rest } = options;
    super(rest);
    const zooms = Object.keys(radiusByZoom ?? {}).map(Number).sort((a, b) => a - b);
    this._radiusAt = (zoom) => {
      if (!zooms.length) return this._baseRadius;
      const z = zooms.reduce((best, k) => (Math.abs(k - zoom) < Math.abs(best - zoom) ? k : best));
      return radiusByZoom[z];
    };
    this._baseRadius = this.options.radius;
  }

  _withRadius(zoom, fn) {
    this.options.radius = this._radiusAt(zoom);
    try {
      return fn();
    } finally {
      this.options.radius = this._baseRadius;
    }
  }

  _cluster(data, numItems, zoom, out) {
    return this._withRadius(zoom, () => super._cluster(data, numItems, zoom, out));
  }

  getChildren(clusterId) {
    return this._withRadius(this._getOriginZoom(clusterId) - 1, () => super.getChildren(clusterId));
  }
}

// Every cluster also carries the bounding box of all its sightings
// (minLat/maxLat/minLng/maxLng), so the map can draw a ring that covers the
// area the cluster really spans. Functions can't be posted to a worker, so
// they live here and are switched on with options.extent.
const extentOptions = {
  map: (p) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    return { minLat: lat, maxLat: lat, minLng: lng, maxLng: lng };
  },
  reduce: (acc, p) => {
    acc.minLat = Math.min(acc.minLat, p.minLat);
    acc.maxLat = Math.max(acc.maxLat, p.maxLat);
    acc.minLng = Math.min(acc.minLng, p.minLng);
    acc.maxLng = Math.max(acc.maxLng, p.maxLng);
  },
};

// The first zoom level at which at least one of the cluster's sightings is
// shown as its own point (not inside a smaller cluster), and where that point
// is. Walks the cluster tree one zoom level at a time, the same way
// Supercluster's getClusterExpansionZoom does. Sightings that were split off
// as outliers at `viewZoom` (see splitOutliers) are skipped: they are already
// shown on their own, often far away, and flying there would zoom far out.
function firstPointZoom(clusterId, viewZoom) {
  const split = outlierCache.get(`${viewZoom}:${clusterId}`);
  const outliers = new Set((split?.outliers ?? []).map((f) => f.properties));
  let level = [clusterId];
  let zoom = index._getOriginZoom(clusterId) - 1;
  while (level.length && zoom <= index.options.maxZoom) {
    zoom++;
    const next = [];
    for (const id of level) {
      for (const child of index.getChildren(id)) {
        if (!child.properties.cluster) {
          if (outliers.has(child.properties)) continue;
          const [lng, lat] = child.geometry.coordinates;
          return { zoom, lat, lng };
        }
        next.push(child.properties.cluster_id);
      }
    }
    level = next;
  }
  return { zoom: index.options.maxZoom + 1, lat: null, lng: null };
}

// ---------- Outliers ----------
// Supercluster merges clusters step by step, so a cluster can end up holding
// sightings far from where its ring is drawn. Those outliers are taken out
// of the cluster and returned as individual points instead.
// A sighting is an outlier when it lies further from the cluster's centre
// than OUTLIER_SPREAD x the median distance of its sightings (but at least
// OUTLIER_MIN_PX), or further than the cluster radius itself.
const OUTLIER_SPREAD = 4;
const OUTLIER_MIN_PX = 100;
let outlierCache = new Map();

// Web Mercator pixel position at a zoom level (256px tiles)
function toPixel(lng, lat, zoom) {
  const scale = 256 * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  const y = 0.5 - (0.25 * Math.log((1 + sin) / (1 - sin))) / Math.PI;
  return [((lng + 180) / 360) * scale, Math.min(Math.max(y, 0), 1) * scale];
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

// Split one cluster into the sightings that belong to it and the outliers.
function splitOutliers(cluster, zoom) {
  const key = `${zoom}:${cluster.properties.cluster_id}`;
  if (outlierCache.has(key)) return outlierCache.get(key);

  const leaves = index.getLeaves(cluster.properties.cluster_id, Infinity);
  const [cx, cy] = toPixel(...cluster.geometry.coordinates, zoom);
  const dist = leaves.map((leaf) => {
    const [x, y] = toPixel(...leaf.geometry.coordinates, zoom);
    return Math.hypot(x - cx, y - cy);
  });
  const limit = Math.min(
    index._radiusAt(zoom),
    Math.max(OUTLIER_MIN_PX, OUTLIER_SPREAD * median(dist))
  );
  const kept = [];
  const outliers = [];
  leaves.forEach((leaf, i) => (dist[i] > limit ? outliers : kept).push(leaf));

  const result = { kept, outliers };
  outlierCache.set(key, result);
  return result;
}

// getClusters, with outliers moved out of their clusters. A cluster left with
// fewer than minPoints sightings is dissolved into individual points.
function getClustersWithoutOutliers(bbox, zoom) {
  const features = index.getClusters(bbox, zoom);
  if (zoom > index.options.maxZoom) return features;
  const out = [];
  for (const feature of features) {
    if (!feature.properties.cluster) { out.push(feature); continue; }
    const { kept, outliers } = splitOutliers(feature, zoom);
    if (!outliers.length) { out.push(feature); continue; }
    if (kept.length < index.options.minPoints) { out.push(...kept, ...outliers); continue; }

    // Re-centre the cluster and its extent on the sightings it keeps.
    let sumLng = 0, sumLat = 0;
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const leaf of kept) {
      const [lng, lat] = leaf.geometry.coordinates;
      sumLng += lng; sumLat += lat;
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
    }
    out.push({
      ...feature,
      geometry: { type: 'Point', coordinates: [sumLng / kept.length, sumLat / kept.length] },
      properties: {
        ...feature.properties,
        point_count: kept.length,
        point_count_abbreviated: kept.length,
        minLat, maxLat, minLng, maxLng,
      },
    });
    out.push(...outliers);
  }
  return out;
}

self.onmessage = (event) => {
  const { type, id, payload } = event.data;
  try {
    let result;
    switch (type) {
      case 'load':
        {
          const { extent, ...options } = payload.options ?? {};
          outlierCache = new Map();
          index = new ZoomRadiusSupercluster(extent ? { ...options, ...extentOptions } : options)
            .load(payload.points);
        }
        result = true;
        break;
      case 'getClusters':
        result = index ? getClustersWithoutOutliers(payload.bbox, payload.zoom) : [];
        break;
      case 'getClusterExpansionZoom':
        result = index ? index.getClusterExpansionZoom(payload.clusterId) : 0;
        break;
      case 'getFirstPointZoom':
        result = index ? firstPointZoom(payload.clusterId, payload.zoom) : null;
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
